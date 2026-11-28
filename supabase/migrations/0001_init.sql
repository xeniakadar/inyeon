-- =====================================================================
-- Inyeon: database setup (v1)
--
-- How to run: Supabase dashboard > SQL Editor > New query > paste this
-- whole file > Run. Run it once, on a fresh project.
--
-- What it creates:
--   1. Tables          profiles, friendships, blocks, boards, board_members,
--                      pins, pin_comments, poll_votes, notifications, reports
--   2. Helper checks   "is this person on this board?", "are they friends?" ...
--   3. Automatic steps a personal board for every new profile, ownership
--                      hand-over when a creator leaves, notifications
--   4. Access rules    who can read and change each row (row level security)
--   5. Actions         move_pin(), delete_my_account()
--   6. File storage    "media" (private: photos, voice, video) and
--                      "avatars" (public: profile pictures)
--
-- The rules, in plain words:
--   * You only see boards you are on, and only their members can pin.
--   * Anyone on a board can move any pin (move_pin).
--   * Only the person who posted a pin, or the board's creator, can edit
--     or delete it.
--   * The creator adds and removes people, and can only add their friends.
--     Anyone can leave. If the creator leaves, the longest-standing member
--     takes over; if nobody is left the board is deleted.
--   * Blocking ends the friendship and hides each other's pins and comments.
--   * A two-person board becomes read-only if the two are no longer friends.
--   * Deleting an account removes that person's profile, pins, comments,
--     votes and friendships.
-- =====================================================================


-- ---------------------------------------------------------------------
-- 1. TABLES
-- ---------------------------------------------------------------------

-- One row per account. The id is the same id Supabase Auth gives the user.
create table public.profiles (
  id                uuid primary key references auth.users (id) on delete cascade,
  name              text not null check (char_length(name) between 1 and 40),
  username          text not null unique check (username ~ '^[a-z0-9._]{2,20}$'),
  avatar_path       text,                       -- file in the "avatars" bucket
  color             text,                       -- fallback avatar colour
  place             text check (char_length(place) <= 60),
  tz                text check (char_length(tz) <= 60),   -- e.g. 'Europe/Lisbon'
  purposes          text[] not null default '{}',
  is_13_or_older    boolean not null check (is_13_or_older),
  terms_accepted_at timestamptz not null default now(),
  created_at        timestamptz not null default now()
);

-- A friend request (pending) or a friendship (accepted). One row per pair.
create table public.friendships (
  requester_id uuid not null references public.profiles (id) on delete cascade,
  addressee_id uuid not null references public.profiles (id) on delete cascade,
  status       text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at   timestamptz not null default now(),
  accepted_at  timestamptz,
  primary key (requester_id, addressee_id),
  check (requester_id <> addressee_id)
);
-- Stops A->B and B->A existing at the same time.
create unique index friendships_one_per_pair
  on public.friendships (least(requester_id, addressee_id), greatest(requester_id, addressee_id));
create index friendships_addressee on public.friendships (addressee_id);

create table public.blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index blocks_blocked on public.blocks (blocked_id);

-- owner_id is the board's admin: the creator, until they leave.
create table public.boards (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null references public.profiles (id),
  title      text check (char_length(title) <= 60),
  hue        text not null default 'pink',
  is_solo    boolean not null default false,    -- the personal board
  created_at timestamptz not null default now()
);
create index boards_owner on public.boards (owner_id);
-- Each person has exactly one personal board.
create unique index boards_one_solo_each on public.boards (owner_id) where is_solo;

create table public.board_members (
  board_id  uuid not null references public.boards (id) on delete cascade,
  user_id   uuid not null references public.profiles (id) on delete cascade,
  added_by  uuid default auth.uid() references public.profiles (id) on delete set null,
  joined_at timestamptz not null default now(),
  primary key (board_id, user_id)
);
create index board_members_user on public.board_members (user_id);

-- Everything on a board: notes, photos, voice notes, videos, stickers,
-- tickets, polls ... `type` says which, and `data` holds whatever that type
-- needs (note text and colour, ticket details, poll question and options).
-- Files live in storage; `media_path` points at them.
create table public.pins (
  id         uuid primary key default gen_random_uuid(),
  board_id   uuid not null references public.boards (id) on delete cascade,
  created_by uuid not null references public.profiles (id) on delete cascade,
  type       text not null check (char_length(type) between 1 and 30),
  x          real not null default 0,
  y          real not null default 0,
  rot        real not null default 0,
  scale      real not null default 1 check (scale > 0 and scale <= 10),
  data       jsonb not null default '{}'::jsonb
             check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 20000),
  media_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index pins_board_time on public.pins (board_id, created_at);
create index pins_author on public.pins (created_by);

create table public.pin_comments (
  id         uuid primary key default gen_random_uuid(),
  pin_id     uuid not null references public.pins (id) on delete cascade,
  author_id  uuid not null references public.profiles (id) on delete cascade,
  text       text not null check (char_length(text) between 1 and 500),
  created_at timestamptz not null default now()
);
create index pin_comments_pin on public.pin_comments (pin_id, created_at);

-- One vote per person per poll. `choice` is the position of the option (0, 1, ...).
create table public.poll_votes (
  pin_id     uuid not null references public.pins (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  choice     smallint not null check (choice >= 0),
  created_at timestamptz not null default now(),
  primary key (pin_id, user_id)
);

-- Filled in automatically (see section 3). type is one of:
-- 'pin', 'comment', 'friend_request', 'friend_accepted', 'board_added'
create table public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,  -- who it is for
  actor_id   uuid references public.profiles (id) on delete cascade,           -- who did it
  type       text not null,
  board_id   uuid references public.boards (id) on delete cascade,
  pin_id     uuid references public.pins (id) on delete cascade,
  created_at timestamptz not null default now(),
  read_at    timestamptz
);
create index notifications_inbox on public.notifications (user_id, created_at desc);

-- Reports are read by you in the Supabase dashboard (Table Editor > reports).
create table public.reports (
  id               uuid primary key default gen_random_uuid(),
  reporter_id      uuid references public.profiles (id) on delete set null,
  target_type      text not null check (target_type in ('pin', 'comment', 'profile', 'board')),
  target_id        uuid not null,
  reported_user_id uuid references public.profiles (id) on delete set null,
  reason           text not null check (char_length(reason) between 1 and 60),
  details          text check (char_length(details) <= 1000),
  status           text not null default 'open' check (status in ('open', 'reviewed', 'actioned')),
  created_at       timestamptz not null default now()
);
create index reports_open on public.reports (status, created_at);


-- ---------------------------------------------------------------------
-- 2. HELPER CHECKS
-- These live in a "private" schema so the app cannot call them directly;
-- only the access rules below use them.
-- ---------------------------------------------------------------------

create schema if not exists private;

create function private.is_friend(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.friendships f
    where f.status = 'accepted'
      and ((f.requester_id = a and f.addressee_id = b)
        or (f.requester_id = b and f.addressee_id = a))
  );
$$;

-- True if either one has blocked the other.
create function private.is_blocked(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.blocks k
    where (k.blocker_id = a and k.blocked_id = b)
       or (k.blocker_id = b and k.blocked_id = a)
  );
$$;

create function private.is_member(b uuid, u uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.board_members m where m.board_id = b and m.user_id = u);
$$;

create function private.is_owner(b uuid, u uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.boards x where x.id = b and x.owner_id = u);
$$;

create function private.is_solo(b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select x.is_solo from public.boards x where x.id = b), false);
$$;

-- Can this person add things to this board? They must be a member, and a
-- two-person board is read-only once the two are no longer friends.
create function private.can_write(b uuid, u uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_member(b, u)
     and not exists (
       select 1 from public.board_members m
       where m.board_id = b
         and m.user_id <> u
         and (select count(*) from public.board_members c where c.board_id = b) = 2
         and not private.is_friend(u, m.user_id)
     );
$$;

create function private.pin_board(p uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select x.board_id from public.pins x where x.id = p;
$$;

create function private.can_see_pin(p uuid, u uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.pins x
    where x.id = p
      and private.is_member(x.board_id, u)
      and not private.is_blocked(u, x.created_by)
  );
$$;

-- Turns text into an id, or nothing if the text is not an id. Used on file paths.
create function private.try_uuid(t text) returns uuid
language plpgsql immutable set search_path = '' as $$
begin
  return t::uuid;
exception when others then
  return null;
end $$;


-- ---------------------------------------------------------------------
-- 3. AUTOMATIC STEPS (triggers)
-- ---------------------------------------------------------------------

-- New profile -> create their personal board.
create function private.on_profile_created() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.boards (owner_id, is_solo, hue) values (new.id, true, 'pink');
  return new;
end $$;
create trigger profile_created after insert on public.profiles
  for each row execute function private.on_profile_created();

-- New board -> its creator is the first member.
create function private.on_board_created() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.board_members (board_id, user_id, added_by)
  values (new.id, new.owner_id, new.owner_id);
  return new;
end $$;
create trigger board_created after insert on public.boards
  for each row execute function private.on_board_created();

-- Someone leaves or is removed -> hand the board to the longest-standing
-- member if the creator left, or delete it if nobody is left.
create function private.on_member_removed() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_owner uuid;
  v_next  uuid;
begin
  select owner_id into v_owner from public.boards where id = old.board_id;
  if not found then
    return old;                       -- the whole board is being deleted
  end if;
  select user_id into v_next from public.board_members
   where board_id = old.board_id
   order by joined_at, user_id
   limit 1;
  if v_next is null then
    delete from public.boards where id = old.board_id;
  elsif v_owner = old.user_id then
    update public.boards set owner_id = v_next where id = old.board_id;
  end if;
  return old;
end $$;
create trigger member_removed after delete on public.board_members
  for each row execute function private.on_member_removed();

-- Account deleted -> leave every board first, so the step above hands over
-- or removes each board before the profile disappears.
create function private.on_profile_deleting() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.board_members where user_id = old.id;
  return old;
end $$;
create trigger profile_deleting before delete on public.profiles
  for each row execute function private.on_profile_deleting();

-- Block -> the friendship (or pending request) ends.
create function private.on_block_created() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.friendships
   where (requester_id = new.blocker_id and addressee_id = new.blocked_id)
      or (requester_id = new.blocked_id and addressee_id = new.blocker_id);
  return new;
end $$;
create trigger block_created after insert on public.blocks
  for each row execute function private.on_block_created();

-- Stamp the time a request is accepted.
create function private.on_friendship_updating() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.status = 'accepted' and old.status = 'pending' then
    new.accepted_at := now();
  end if;
  return new;
end $$;
create trigger friendship_updating before update on public.friendships
  for each row execute function private.on_friendship_updating();

-- Stamp the time a pin last changed.
create function private.on_pin_updating() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;
create trigger pin_updating before update on public.pins
  for each row execute function private.on_pin_updating();

-- Notifications --------------------------------------------------------

create function private.notify_pin() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.notifications (user_id, actor_id, type, board_id, pin_id)
  select m.user_id, new.created_by, 'pin', new.board_id, new.id
    from public.board_members m
   where m.board_id = new.board_id
     and m.user_id <> new.created_by
     and not private.is_blocked(m.user_id, new.created_by);
  return new;
end $$;
create trigger pin_notify after insert on public.pins
  for each row execute function private.notify_pin();

create function private.notify_comment() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_pin public.pins%rowtype;
begin
  select * into v_pin from public.pins where id = new.pin_id;
  if v_pin.created_by <> new.author_id
     and not private.is_blocked(v_pin.created_by, new.author_id) then
    insert into public.notifications (user_id, actor_id, type, board_id, pin_id)
    values (v_pin.created_by, new.author_id, 'comment', v_pin.board_id, v_pin.id);
  end if;
  return new;
end $$;
create trigger comment_notify after insert on public.pin_comments
  for each row execute function private.notify_comment();

create function private.notify_friendship() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into public.notifications (user_id, actor_id, type)
    values (new.addressee_id, new.requester_id, 'friend_request');
  elsif new.status = 'accepted' and old.status = 'pending' then
    insert into public.notifications (user_id, actor_id, type)
    values (new.requester_id, new.addressee_id, 'friend_accepted');
  end if;
  return new;
end $$;
create trigger friendship_notify after insert or update on public.friendships
  for each row execute function private.notify_friendship();

create function private.notify_board_added() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.added_by is not null and new.added_by <> new.user_id then
    insert into public.notifications (user_id, actor_id, type, board_id)
    values (new.user_id, new.added_by, 'board_added', new.board_id);
  end if;
  return new;
end $$;
create trigger board_added_notify after insert on public.board_members
  for each row execute function private.notify_board_added();


-- ---------------------------------------------------------------------
-- 4. ACCESS RULES (row level security)
-- Nothing is readable or writable unless a rule below allows it.
-- Only signed-in users ("authenticated") get any access at all.
-- ---------------------------------------------------------------------

alter table public.profiles      enable row level security;
alter table public.friendships   enable row level security;
alter table public.blocks        enable row level security;
alter table public.boards        enable row level security;
alter table public.board_members enable row level security;
alter table public.pins          enable row level security;
alter table public.pin_comments  enable row level security;
alter table public.poll_votes    enable row level security;
alter table public.notifications enable row level security;
alter table public.reports       enable row level security;

revoke all on public.profiles, public.friendships, public.blocks, public.boards,
  public.board_members, public.pins, public.pin_comments, public.poll_votes,
  public.notifications, public.reports
  from anon, authenticated;

grant all on public.profiles, public.friendships, public.blocks, public.boards,
  public.board_members, public.pins, public.pin_comments, public.poll_votes,
  public.notifications, public.reports
  to service_role;

grant usage on schema private to authenticated;
revoke execute on all functions in schema private from public;
grant execute on all functions in schema private to authenticated;

-- profiles: any signed-in user can look people up (needed for Find friends),
-- except people they have blocked or been blocked by. You edit only your own.
grant select on public.profiles to authenticated;
grant insert (id, name, username, avatar_path, color, place, tz, purposes, is_13_or_older)
  on public.profiles to authenticated;
grant update (name, username, avatar_path, color, place, tz, purposes)
  on public.profiles to authenticated;

create policy "see profiles unless blocked" on public.profiles
  for select to authenticated
  using (not private.is_blocked(id, (select auth.uid())));
create policy "create own profile" on public.profiles
  for insert to authenticated
  with check (id = (select auth.uid()));
create policy "edit own profile" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- friendships: you see your own. You send requests as yourself; only the
-- person asked can accept; either side can cancel, decline or unfriend.
grant select, delete on public.friendships to authenticated;
grant insert (requester_id, addressee_id) on public.friendships to authenticated;
grant update (status) on public.friendships to authenticated;

create policy "see own friendships" on public.friendships
  for select to authenticated
  using ((select auth.uid()) in (requester_id, addressee_id));
create policy "send friend request" on public.friendships
  for insert to authenticated
  with check (requester_id = (select auth.uid())
              and not private.is_blocked(requester_id, addressee_id));
create policy "accept friend request" on public.friendships
  for update to authenticated
  using (addressee_id = (select auth.uid()) and status = 'pending')
  with check (addressee_id = (select auth.uid()) and status = 'accepted');
create policy "remove friendship or request" on public.friendships
  for delete to authenticated
  using ((select auth.uid()) in (requester_id, addressee_id));

-- blocks: private to the person who blocked.
grant select, delete on public.blocks to authenticated;
grant insert (blocker_id, blocked_id) on public.blocks to authenticated;

create policy "see own blocks" on public.blocks
  for select to authenticated using (blocker_id = (select auth.uid()));
create policy "block someone" on public.blocks
  for insert to authenticated with check (blocker_id = (select auth.uid()));
create policy "unblock" on public.blocks
  for delete to authenticated using (blocker_id = (select auth.uid()));

-- boards: members see them; the creator renames, recolours or deletes them.
-- Personal boards are created automatically and cannot be deleted here.
grant select, delete on public.boards to authenticated;
grant insert (owner_id, title, hue) on public.boards to authenticated;
grant update (title, hue) on public.boards to authenticated;

create policy "see own boards" on public.boards
  for select to authenticated
  using (owner_id = (select auth.uid()) or private.is_member(id, (select auth.uid())));
create policy "create board" on public.boards
  for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy "creator edits board" on public.boards
  for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));
create policy "creator deletes board" on public.boards
  for delete to authenticated
  using (owner_id = (select auth.uid()) and not is_solo);

-- board_members: members see who else is on the board. The creator adds
-- their own friends and removes anyone; anyone can leave.
grant select, delete on public.board_members to authenticated;
grant insert (board_id, user_id) on public.board_members to authenticated;

create policy "see fellow members" on public.board_members
  for select to authenticated
  using (private.is_member(board_id, (select auth.uid())));
create policy "creator adds friends" on public.board_members
  for insert to authenticated
  with check (private.is_owner(board_id, (select auth.uid()))
              and not private.is_solo(board_id)
              and private.is_friend((select auth.uid()), user_id));
create policy "leave or be removed" on public.board_members
  for delete to authenticated
  using ((user_id = (select auth.uid()) or private.is_owner(board_id, (select auth.uid())))
         and not private.is_solo(board_id));

-- pins: members see them (minus blocked people's). Members add their own.
-- Only the poster or the board's creator edits or deletes.
-- Moving is done with move_pin() in section 5, which any member can use.
grant select, delete on public.pins to authenticated;
grant insert (id, board_id, created_by, type, x, y, rot, scale, data, media_path)
  on public.pins to authenticated;
grant update (type, x, y, rot, scale, data, media_path) on public.pins to authenticated;

create policy "members see pins" on public.pins
  for select to authenticated
  using (private.is_member(board_id, (select auth.uid()))
         and not private.is_blocked((select auth.uid()), created_by));
create policy "members add pins" on public.pins
  for insert to authenticated
  with check (created_by = (select auth.uid())
              and private.can_write(board_id, (select auth.uid())));
create policy "poster or creator edits pin" on public.pins
  for update to authenticated
  using ((created_by = (select auth.uid()) or private.is_owner(board_id, (select auth.uid())))
         and private.can_write(board_id, (select auth.uid())))
  with check ((created_by = (select auth.uid()) or private.is_owner(board_id, (select auth.uid())))
         and private.can_write(board_id, (select auth.uid())));
create policy "poster or creator deletes pin" on public.pins
  for delete to authenticated
  using (private.is_member(board_id, (select auth.uid()))
         and (created_by = (select auth.uid()) or private.is_owner(board_id, (select auth.uid()))));

-- pin_comments
grant select, delete on public.pin_comments to authenticated;
grant insert (pin_id, author_id, text) on public.pin_comments to authenticated;

create policy "members see comments" on public.pin_comments
  for select to authenticated
  using (private.can_see_pin(pin_id, (select auth.uid()))
         and not private.is_blocked((select auth.uid()), author_id));
create policy "members comment" on public.pin_comments
  for insert to authenticated
  with check (author_id = (select auth.uid())
              and private.can_see_pin(pin_id, (select auth.uid()))
              and private.can_write(private.pin_board(pin_id), (select auth.uid())));
create policy "author or creator deletes comment" on public.pin_comments
  for delete to authenticated
  using (author_id = (select auth.uid())
         or private.is_owner(private.pin_board(pin_id), (select auth.uid())));

-- poll_votes
grant select, delete on public.poll_votes to authenticated;
grant insert (pin_id, user_id, choice) on public.poll_votes to authenticated;
grant update (choice) on public.poll_votes to authenticated;

create policy "members see votes" on public.poll_votes
  for select to authenticated
  using (private.can_see_pin(pin_id, (select auth.uid())));
create policy "members vote" on public.poll_votes
  for insert to authenticated
  with check (user_id = (select auth.uid())
              and private.can_see_pin(pin_id, (select auth.uid()))
              and private.can_write(private.pin_board(pin_id), (select auth.uid())));
create policy "change own vote" on public.poll_votes
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid())
              and private.can_write(private.pin_board(pin_id), (select auth.uid())));
create policy "remove own vote" on public.poll_votes
  for delete to authenticated
  using (user_id = (select auth.uid()));

-- notifications: yours only. The app can mark them read or clear them.
grant select, delete on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;

create policy "see own notifications" on public.notifications
  for select to authenticated using (user_id = (select auth.uid()));
create policy "mark own notifications read" on public.notifications
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "clear own notifications" on public.notifications
  for delete to authenticated using (user_id = (select auth.uid()));

-- reports: anyone signed in can file one and see their own.
grant select on public.reports to authenticated;
grant insert (reporter_id, target_type, target_id, reported_user_id, reason, details)
  on public.reports to authenticated;

create policy "file a report" on public.reports
  for insert to authenticated with check (reporter_id = (select auth.uid()));
create policy "see own reports" on public.reports
  for select to authenticated using (reporter_id = (select auth.uid()));


-- ---------------------------------------------------------------------
-- 5. ACTIONS the app calls by name
-- ---------------------------------------------------------------------

-- Any member of a board can move any pin on it (position only).
create function public.move_pin(p_pin uuid, p_x real, p_y real) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_board uuid;
begin
  select board_id into v_board from public.pins where id = p_pin;
  if v_board is null or not private.can_write(v_board, auth.uid()) then
    raise exception 'You cannot move this pin' using errcode = '42501';
  end if;
  update public.pins set x = p_x, y = p_y where id = p_pin;
end $$;

-- Deletes the signed-in user's account and everything attached to it.
-- The app deletes the user's uploaded files first (through Storage), then
-- calls this.
create function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := auth.uid();
begin
  if v_me is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;
  delete from auth.users where id = v_me;
end $$;

revoke execute on function public.move_pin(uuid, real, real) from public, anon;
revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.move_pin(uuid, real, real) to authenticated;
grant execute on function public.delete_my_account() to authenticated;


-- ---------------------------------------------------------------------
-- 6. FILE STORAGE
-- media   (private): photos, voice notes and videos on boards.
--          Path: <board id>/<uploader id>/<file name>
--          25 MB per file. The 7-second video limit is enforced in the app.
-- avatars (public):  profile pictures. Path: <user id>/<file name>
-- ---------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('media', 'media', false, 26214400,
   array['image/jpeg', 'image/png', 'image/webp', 'image/heic',
         'audio/webm', 'audio/mp4', 'audio/mpeg', 'audio/aac', 'audio/wav',
         'video/mp4', 'video/quicktime', 'video/webm']),
  ('avatars', 'avatars', true, 2097152,
   array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "members read board files" on storage.objects
  for select to authenticated
  using (bucket_id = 'media'
         and private.is_member(private.try_uuid((storage.foldername(name))[1]), (select auth.uid())));
create policy "members upload board files" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'media'
              and (storage.foldername(name))[2] = (select auth.uid())::text
              and private.can_write(private.try_uuid((storage.foldername(name))[1]), (select auth.uid())));
create policy "uploader or creator deletes board files" on storage.objects
  for delete to authenticated
  using (bucket_id = 'media'
         and ((storage.foldername(name))[2] = (select auth.uid())::text
              or private.is_owner(private.try_uuid((storage.foldername(name))[1]), (select auth.uid()))));

create policy "read avatars" on storage.objects
  for select to authenticated
  using (bucket_id = 'avatars');
create policy "upload own avatar" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "replace own avatar" on storage.objects
  for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "delete own avatar" on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

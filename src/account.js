// Accounts and profiles: signing up, signing in and out, and the profile row that goes with each account.
import { supabase } from './supabase.js'

const AVATARS = 'avatars'

// Where a profile picture lives on the web. `path` is what the profile row stores.
export const avatarUrl = (path) => (path ? supabase.storage.from(AVATARS).getPublicUrl(path).data.publicUrl : null)

// A profile row, reshaped into the `user` the screens already use.
export const toUser = (profile, email) => ({
  name: profile.name,
  username: profile.username,
  email: email || '',
  photo: avatarUrl(profile.avatar_path),
})

// The signed-in session, or null. Sessions are remembered between visits.
export async function getSession() {
  const { data, error } = await supabase.auth.getSession()
  if (error) throw error
  return data.session
}

// The profile for an account, or null if they have not finished setting up.
export async function fetchProfile(id) {
  const { data, error } = await supabase.from('profiles').select('*').eq('id', id).maybeSingle()
  if (error) throw error
  return data
}

// Returns the new session. Returns null when the project asks people to confirm their email first.
export async function signUp(email, password) {
  const { data, error } = await supabase.auth.signUp({ email, password })
  if (error) throw error
  return data.session
}

export async function signIn(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw error
  return data.session
}

// 'local' signs out this device only, and works without a connection.
export async function signOut() {
  await supabase.auth.signOut({ scope: 'local' })
}

export async function createProfile({ id, name, username }) {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
  const { data, error } = await supabase
    .from('profiles')
    .insert({ id, name, username, tz, is_13_or_older: true })
    .select()
    .single()
  if (error) throw error
  return data
}

async function myId() {
  const session = await getSession()
  if (!session) throw new Error('Not signed in')
  return session.user.id
}

export async function savePurposes(purposes) {
  const id = await myId()
  const { error } = await supabase.from('profiles').update({ purposes }).eq('id', id)
  if (error) throw error
}

// Uploads a new profile picture (a data: URL from fileToDataUrl) and points the profile at it.
// Each upload gets a new file name so phones never show a stale cached photo; the old file is removed.
export async function saveAvatar(dataUrl) {
  const id = await myId()
  const blob = await (await fetch(dataUrl)).blob()
  const path = `${id}/${Date.now()}.jpg`
  const { error: upErr } = await supabase.storage.from(AVATARS).upload(path, blob, { contentType: 'image/jpeg' })
  if (upErr) throw upErr
  const before = await fetchProfile(id)
  const { data, error } = await supabase.from('profiles').update({ avatar_path: path }).eq('id', id).select().single()
  if (error) throw error
  if (before?.avatar_path && before.avatar_path !== path) {
    supabase.storage.from(AVATARS).remove([before.avatar_path]).catch(() => {})
  }
  return data
}

// Turns a backend error into a sentence a person can act on.
export function friendly(error) {
  const code = error?.code || ''
  const text = `${error?.message || ''}`.toLowerCase()
  if (code === '23505' || text.includes('profiles_username_key')) return 'That username is taken. Try another.'
  if (code === '23514' && text.includes('username')) return 'Usernames are 2 to 20 characters: letters, numbers, dots and underscores.'
  if (code === 'user_already_exists' || text.includes('already registered')) return 'There is already an account with that email. Try signing in.'
  if (code === 'invalid_credentials' || text.includes('invalid login')) return "That email and password don't match."
  if (code === 'email_not_confirmed') return 'Confirm your email first. We sent you a link.'
  if (code === 'weak_password' || text.includes('password should')) return 'Pick a longer password: 8 characters or more.'
  if (code === 'email_address_invalid' || text.includes('invalid format')) return "That email address doesn't look right."
  if (code.includes('rate_limit') || error?.status === 429) return 'Too many tries. Wait a minute and try again.'
  if (error?.name === 'AuthRetryableFetchError' || text.includes('failed to fetch') || text.includes('network')) return "Can't reach Inyeon. Check your connection and try again."
  return 'Something went wrong. Try again.'
}

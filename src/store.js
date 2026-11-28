// App data + persistence. Everything lives in localStorage so the demo survives a refresh.
import { useEffect, useReducer } from 'react'

const KEY = 'inyun-v1'

// The demo is frozen on the last day of the month so "Skip to Dec 1" and the recap make sense.
export const MONTH = 'NOV'
export const MONTH_NAME = 'November'
export const NEXT_MONTH = 'DEC'
export const TODAY = 30

// The ids ('alex', 'josh', ...) are internal labels that saved boards point at, so they stay as they are.
// Change `name` and `username` to rename someone; nothing else needs to change.
// `photo` is a file in public/photos (without .jpg) used as their profile picture; without it they get an initial.
export const FRIENDS = [
  { id: 'alex', name: 'Viraj', username: 'viraj', color: '#2f5d62', place: 'Singapore', tz: 'Asia/Singapore', offset: '13 hours ahead', km: 15300 },
  { id: 'josh', name: 'Noah', username: 'noah', color: '#4169d8', place: 'Brooklyn', tz: 'America/New_York', offset: 'same time', km: 0 },
  { id: 'priya', name: 'Ella', username: 'ella', photo: 'me3', color: '#d9ccf5', light: true, place: 'Lisbon', tz: 'Europe/Lisbon', offset: '5 hours ahead', km: 5400 },
  { id: 'mina', name: 'Xenia', username: 'xenia', photo: 'me2', color: '#b9a2ad', light: true, place: 'Budapest', tz: 'Europe/Budapest', offset: '6 hours ahead', km: 7000 },
  { id: 'sam', name: 'Sam', username: 'sam', color: '#f3cdb4', light: true, place: 'London', tz: 'Europe/London', offset: '5 hours ahead', km: 5600 },
]
// People who are on Inyeon but not on your boards yet. They show up in Find friends.
export const OTHERS = [
  { id: 'theo', name: 'Ashley', username: 'ashley', color: '#4f6b58', place: 'London', tz: 'Europe/London', offset: '5 hours ahead', km: 5600 },
  { id: 'ines', name: 'Niu-Niu', username: 'niuniu', color: '#dcbb52', light: true, place: 'Lisbon', tz: 'Europe/Lisbon', offset: '5 hours ahead', km: 5400 },
  { id: 'kai', name: 'Mandy', username: 'mandy', color: '#6f2f35', place: 'Budapest', tz: 'Europe/Budapest', offset: '6 hours ahead', km: 7000 },
  { id: 'noor', name: 'Fred', username: 'fred', color: '#a9bcc6', light: true, place: 'Amsterdam', tz: 'Europe/Amsterdam', offset: '6 hours ahead', km: 5900 },
]
export const PEOPLE = [...FRIENDS, ...OTHERS]
export const friend = (id) => PEOPLE.find((f) => f.id === id)

// What a list pin shows until someone writes their own.
export const LIST_DEFAULT = {
  title: 'To try when I visit',
  items: ['Pizza, that one', 'Marina Bay, night', 'Your good cafe', 'Flowers (again)'],
  total: '1 visit',
  footer: 'Soon, please',
}

export const TICKET_COLORS = ['#3f66d6', '#6f2f35', '#4f6b58', '#dcbb52', '#b9a2ad', '#1f2128']
export const NOTE_COLORS = ['#e3d9a9', '#e8cfba', '#cfdccb', '#c9d6e2', '#d9c9d6']
// Notes saved with the earlier, brighter colours show in the matching new one.
const OLD_NOTE_COLORS = { '#fdf8c9': 0, '#f6d9c4': 1, '#d9ead9': 2, '#d6e3fb': 3, '#e2d9f7': 4 }
export const noteColor = (c) => (c in OLD_NOTE_COLORS ? NOTE_COLORS[OLD_NOTE_COLORS[c]] : c || NOTE_COLORS[0])

let n = 0
export const uid = () => `${Date.now().toString(36)}${(n++).toString(36)}`

const novemberPins = () => [
  { id: 'p1', type: 'lined', title: 'Thank you.', text: 'i am so lucky you pick up at 3am. every time.', x: 14, y: 56, rot: -2, day: 3, by: 'alex' },
  { id: 'p2', type: 'ticket', from: 'NYC', to: 'SIN', date: '2026-12-19', dep: '18:40', arr: '08:55', seat: '14A', color: TICKET_COLORS[0], x: 14, y: 170, rot: -3, day: 3, by: 'me' },
  {
    id: 'p3', type: 'photo', art: 'fun2', x: 160, y: 24, rot: 3, day: 8, by: 'alex',
    comments: [{ by: 'alex', text: 'remember that night walk along the river? i miss u', meta: 'VIRAJ · SINGAPORE · 2:14 AM' }],
  },
  { id: 'p4', type: 'voice', dur: 13, x: 10, y: 244, rot: 3, day: 8, by: 'alex' },
  { id: 'p5', type: 'note', text: 'I miss you...', color: NOTE_COLORS[0], x: 166, y: 190, rot: -3, day: 13, by: 'me' },
  { id: 'p6', type: 'photo', art: 'sushi', x: 364, y: 24, rot: -3, day: 18, by: 'me' },
  { id: 'p7', type: 'photo', art: 'flowers', x: 520, y: 30, rot: 4, day: 18, by: 'alex' },
  { id: 'p9', type: 'license', x: 364, y: 190, rot: -2, day: 24, by: 'alex' },
  { id: 'p10', type: 'poll', q: 'miss me?', options: ['yes', 'also yes'], x: 520, y: 196, rot: 3, day: 26, by: 'alex' },
  { id: 'p11', type: 'receipt', x: 1420, y: 190, rot: 1, day: 28, by: 'me' },
  { id: 'p12', type: 'place', label: 'SINGAPORE', x: 372, y: 280, rot: -2, day: 30, by: 'alex' },
  { id: 'p13', type: 'sticker', name: 'heart', x: 118, y: 300, rot: 8, day: 30, by: 'me' },
  { id: 'p15', type: 'photo', art: 'nyc', x: 714, y: 20, rot: -2, day: 29, by: 'me',
    comments: [{ by: 'me', text: 'the sky did this tonight. wish you saw it', meta: 'NEW YORK · 5:02 PM' }] },
  { id: 'p16', type: 'note', text: "the bakery closed. i'm devastated.", color: NOTE_COLORS[3], x: 716, y: 184, rot: 2, day: 6, by: 'alex' },
  { id: 'p17', type: 'object', name: 'camera', x: 960, y: 306, rot: -8, day: 10, by: 'me' },
  { id: 'p18', type: 'countdown', label: 'DAYS UNTIL YOU', n: 43, x: 1068, y: 190, rot: -3, day: 11, by: 'alex' },
  { id: 'p19', type: 'song', label: 'our song', x: 1572, y: 40, rot: 3, day: 15, by: 'me' },
  { id: 'p20', type: 'note', text: 'i got the job?!', color: NOTE_COLORS[1], x: 876, y: 188, rot: 3, day: 20, by: 'me' },
  { id: 'p21', type: 'object', name: 'envelope', x: 1580, y: 150, rot: -4, day: 22, by: 'alex' },
  { id: 'p22', type: 'time', label: '2:14 AM', x: 1580, y: 96, rot: -2, day: 25, by: 'alex' },
  { id: 'p23', type: 'sticker', name: 'moon', x: 730, y: 306, rot: 0, day: 27, by: 'alex' },
  { id: 'p28', type: 'photo', art: 'cat', x: 870, y: 24, rot: 3, day: 9, by: 'alex',
    comments: [{ by: 'alex', text: 'she sat on your mug again. she misses you too', meta: 'SINGAPORE · 9:40 AM' }] },
  { id: 'p24', type: 'photo', art: 'friends', x: 1064, y: 24, rot: -3, day: 14, by: 'me',
    comments: [{ by: 'me', text: 'found this from when you were here. come back', meta: 'NEW YORK · 11:20 PM' }] },
  { id: 'p25', type: 'photo', art: 'fun1', x: 1220, y: 30, rot: 4, day: 17, by: 'alex',
    comments: [{ by: 'alex', text: 'saw this and thought of your cooking', meta: 'SINGAPORE · 4:05 PM' }] },
  { id: 'p26', type: 'photo', art: 'friends3', x: 1414, y: 24, rot: 2, day: 21, by: 'alex' },
  { id: 'p27', type: 'object', name: 'tape-gingham', x: 1222, y: 196, rot: -6, day: 23, by: 'me' },
  { id: 'p14', type: 'sticker', name: 'asterisk', x: 1300, y: 290, rot: 0, day: 30, by: 'alex' },
]

const octoberPins = () => [
  { id: 'o1', type: 'note', text: 'landed. it is so humid here', color: NOTE_COLORS[3], x: 20, y: 60, rot: -2, day: 2, by: 'alex' },
  { id: 'o2', type: 'photo', art: 'nyc', x: 150, y: 50, rot: 3, day: 6, by: 'me' },
  { id: 'o3', type: 'voice', dur: 21, x: 40, y: 190, rot: -2, day: 11, by: 'me' },
  { id: 'o4', type: 'sticker', name: 'moon', x: 250, y: 200, rot: 0, day: 15, by: 'alex' },
  { id: 'o5', type: 'note', text: 'first week at the new job. did not cry', color: NOTE_COLORS[4], x: 260, y: 60, rot: 2, day: 21, by: 'me' },
  { id: 'o7', type: 'photo', art: 'field', x: 290, y: 190, rot: 3, day: 9, by: 'me' },
  { id: 'o8', type: 'object', name: 'camera', x: 120, y: 280, rot: -6, day: 18, by: 'alex' },
  { id: 'o9', type: 'sticker', name: 'heart', x: 60, y: 300, rot: 6, day: 24, by: 'alex' },
  { id: 'o6', type: 'photo', art: 'drinks', x: 160, y: 190, rot: -3, day: 27, by: 'alex' },
]

// Friends, requests and notifications. Kept separate so boards saved before these existed still load.
const social = () => ({
  friends: FRIENDS.map((f) => f.id),
  requests: ['theo'], // people asking to be your friend
  sent: [], // people you have asked
  requestsSeen: false,
  notifs: [
    { id: 'n1', who: 'alex', text: 'pinned a photo to your board', boardId: 'alex', when: '12 min ago' },
    { id: 'n2', who: 'alex', text: 'left you a voice note', boardId: 'alex', when: '2 hours ago' },
    { id: 'n3', who: 'priya', text: 'voted Lisbon on "where do we meet up?"', boardId: 'group', when: '5 hours ago' },
    { id: 'n4', who: 'josh', text: 'pinned a photo of his dog', boardId: 'group', when: 'Yesterday', read: true },
    { id: 'n5', who: 'josh', text: 'accepted your friend request', when: 'Yesterday', read: true },
    { id: 'n6', text: 'Your October recap is ready to walk through', boardId: 'alex', recap: true, when: 'Nov 1', read: true },
  ],
})

export function seed() {
  return {
    ...social(),
    onboarded: false,
    user: { name: '', username: '', email: '', phone: '', photo: null },
    purposes: ['Long distance besties'],
    invited: ['alex'],
    boards: [
      {
        id: 'solo', members: [], hue: 'pink',
        pins: [
          { id: 's1', type: 'photo', art: 'nyc', x: 150, y: 30, rot: 3, day: 5, by: 'me' },
          { id: 's2', type: 'note', text: 'first week at the new job. did not cry', color: NOTE_COLORS[4], x: 26, y: 150, rot: -2, day: 5, by: 'me' },
          { id: 's3', type: 'sticker', name: 'asterisk', x: 150, y: 190, rot: 0, day: 5, by: 'me' },
          { id: 's4', type: 'license', x: 96, y: 262, rot: 2, day: 5, by: 'me' },
          { id: 's5', type: 'photo', art: 'fun2', x: 238, y: 150, rot: 3, day: 5, by: 'me' },
          { id: 's6', type: 'photo', art: 'fun', x: 380, y: 50, rot: -3, day: 5, by: 'me' },
          { id: 's8', type: 'photo', art: 'field', x: 520, y: 40, rot: 4, day: 5, by: 'me',
            comments: [{ by: 'me', text: 'lay here until the clouds moved. no phone', meta: 'NEW YORK · 3:30 PM' }] },
          { id: 's9', type: 'object', name: 'tape-green', x: 500, y: 200, rot: -12, day: 5, by: 'me' },
          { id: 's10', type: 'time', label: '3:30 PM', x: 640, y: 210, rot: 2, day: 5, by: 'me' },
          { id: 's11', type: 'sticker', name: 'moon', x: 660, y: 290, rot: 0, day: 5, by: 'me' },
          { id: 's7', type: 'note', text: 'stood here for twenty minutes. did not want to leave', color: NOTE_COLORS[2], x: 400, y: 190, rot: 2, day: 5, by: 'me' },
        ],
      },
      { id: 'alex', members: ['alex'], hue: 'peach', pins: novemberPins(), archive: { OCT: octoberPins() } },
      {
        id: 'group', members: ['josh', 'priya', 'sam'], hue: 'lilac',
        pins: [
          { id: 'g1', type: 'photo', art: 'friends2', x: 150, y: 26, rot: 2, day: 5, by: 'priya' },
          { id: 'g2', type: 'note', text: 'this place. next time. your treat.', color: NOTE_COLORS[3], x: 28, y: 160, rot: -2, day: 5, by: 'josh' },
          { id: 'g3', type: 'voice', dur: 13, x: 16, y: 280, rot: 0, day: 5, by: 'sam' },
          { id: 'g4', type: 'receipt', x: 162, y: 190, rot: 2, day: 5, by: 'me' },
          { id: 'g5', type: 'poll', q: 'where do we meet up?', options: ['Lisbon', 'NYC'], x: 120, y: 344, rot: 0, day: 5, by: 'me' },
          { id: 'g6', type: 'strip', x: 300, y: 90, rot: 2, day: 5, by: 'me' },
          { id: 'g7', type: 'photo', art: 'friends3', x: 400, y: 40, rot: -2, day: 5, by: 'sam' },
          { id: 'g8', type: 'photo', art: 'drinks', x: 530, y: 150, rot: 3, day: 5, by: 'josh' },
          { id: 'g10', type: 'photo', art: 'dog', x: 660, y: 60, rot: -3, day: 5, by: 'josh' },
          { id: 'g11', type: 'sticker', name: 'heart', x: 790, y: 180, rot: 8, day: 5, by: 'priya' },
          { id: 'g12', type: 'photo', art: 'tennis', x: 860, y: 40, rot: 2, day: 5, by: 'sam',
            comments: [{ by: 'sam', text: 'sunday 9am. loser buys bagels', meta: 'SAM · LONDON · 8:12 PM' }] },
          { id: 'g13', type: 'photo', art: 'friends4', x: 1000, y: 160, rot: -4, day: 5, by: 'priya' },
          { id: 'g14', type: 'poll', q: 'tennis sunday?', options: ['in', 'only if brunch after'], x: 850, y: 230, rot: -2, day: 5, by: 'sam' },
          { id: 'g15', type: 'countdown', label: 'DAYS UNTIL LISBON', n: 61, x: 1010, y: 60, rot: 3, day: 5, by: 'me' },
          { id: 'g16', type: 'object', name: 'stub', x: 1120, y: 300, rot: -8, day: 5, by: 'josh' },
          { id: 'g9', type: 'sticker', name: 'laugh', x: 520, y: 70, rot: 0, day: 5, by: 'priya' },
        ],
      },
    ],
  }
}

function load() {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return { ...social(), ...JSON.parse(raw) }
  } catch {}
  return seed()
}

const mapBoard = (state, id, fn) => ({ ...state, boards: state.boards.map((b) => (b.id === id ? fn(b) : b)) })
const mapPin = (state, boardId, pinId, fn) =>
  mapBoard(state, boardId, (b) => ({ ...b, pins: b.pins.map((p) => (p.id === pinId ? fn(p) : p)) }))

function reducer(state, a) {
  switch (a.type) {
    case 'user': return { ...state, user: { ...state.user, ...a.patch } }
    case 'set': return { ...state, ...a.patch }
    case 'addBoard': return { ...state, boards: [...state.boards, a.board] }
    case 'addPin': return { ...mapBoard(state, a.boardId, (b) => ({ ...b, pins: [...b.pins, a.pin] })), dragHint: state.dragHint || 'show' }
    case 'movePin': return mapPin(state, a.boardId, a.pinId, (p) => ({ ...p, x: a.x, y: a.y }))
    case 'updatePin': return mapPin(state, a.boardId, a.pinId, (p) => ({ ...p, ...a.patch }))
    case 'removePin': return mapBoard(state, a.boardId, (b) => ({ ...b, pins: b.pins.filter((p) => p.id !== a.pinId) }))
    case 'comment': return mapPin(state, a.boardId, a.pinId, (p) => ({ ...p, comments: [...(p.comments || []), a.comment] }))
    case 'vote': return mapPin(state, a.boardId, a.pinId, (p) => ({ ...p, vote: a.option }))
    case 'sendRequest': return { ...state, sent: [...state.sent, a.id] }
    case 'cancelRequest': return { ...state, sent: state.sent.filter((x) => x !== a.id) }
    case 'declineRequest': return { ...state, requests: state.requests.filter((x) => x !== a.id) }
    case 'acceptRequest':
      return {
        ...state,
        requests: state.requests.filter((x) => x !== a.id),
        friends: [...state.friends, a.id],
        notifs: [{ id: uid(), who: a.id, text: 'is now one of your people', when: 'Just now', read: true }, ...state.notifs],
      }
    case 'readNotifs': return { ...state, requestsSeen: true, notifs: state.notifs.map((n) => ({ ...n, read: true })) }
    // keepUser: start the demo boards over without signing the person out.
    case 'reset': return a.keepUser ? { ...seed(), user: state.user, onboarded: state.onboarded } : seed()
    default: return state
  }
}

export function useStore() {
  const [state, dispatch] = useReducer(reducer, null, load)
  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(state)) } catch {}
  }, [state])
  return [state, dispatch]
}

// True when the bell should show its dot.
export const hasNews = (state) => state.notifs.some((n) => !n.read) || (state.requests.length > 0 && !state.requestsSeen)

// "Celine Wu" -> "celine.wu": a starting point for the username field.
export const toUsername = (text) => text.toLowerCase().trim().replace(/\s+/g, '.').replace(/[^a-z0-9._]/g, '').slice(0, 20)

export function boardTitle(board, user) {
  const me = user.name || 'You'
  const names = [me, ...board.members.map((m) => friend(m).name)]
  if (names.length === 1) return names[0]
  if (names.length === 2) return names.join(' & ')
  return `${names.slice(0, -1).join(', ')} & ${names[names.length - 1]}`
}

export const timeIn = (tz) =>
  new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', timeZone: tz }).format(new Date())

// Shrink uploads so they fit in localStorage.
export function fileToDataUrl(file, max = 900) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    const url = URL.createObjectURL(file)
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.width, img.height))
      const c = document.createElement('canvas')
      c.width = Math.round(img.width * s)
      c.height = Math.round(img.height * s)
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
      URL.revokeObjectURL(url)
      resolve(c.toDataURL('image/jpeg', 0.82))
    }
    img.onerror = reject
    img.src = url
  })
}

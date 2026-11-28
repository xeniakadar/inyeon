// Screens 00a–00i: splash, the four intro slides, account, sign in, purpose, invite, all set.
import { useEffect, useRef, useState } from 'react'
import { FRIENDS, fileToDataUrl, timeIn, toUsername } from './store.js'
import { createProfile, fetchProfile, friendly, saveAvatar, signIn, signUp } from './account.js'
import { Art, Avatar, Icon, Logo, StatusBar } from './ui.jsx'

const STEPS = 7

// The moving background: six soft blobs in the given colours, drifting behind everything else on the screen.
// `fade` adds the wash to white used on the form screens, so the fields sit on a plain background.
const PALETTES = {
  splash: ['#a892f5', '#f284b6', '#ee962f', '#f392bf', '#f9cc50', '#94b6f7'],
  peach: ['#f2a0c0', '#f3a583', '#f7c49e', '#ee96b2', '#f8d4a4', '#ecaad2'],
  sea: ['#b3a6f0', '#93c9ee', '#9cdcbc', '#84bde8', '#c4baf4', '#a6e2c8'],
  lilac: ['#ba96ee', '#e4aaee', '#afa0f2', '#d4b8f6', '#f0bade', '#aea8f0'],
  sun: ['#f6c250', '#f39e5c', '#c8dc84', '#f8d470', '#f0ac78', '#dae494'],
  setup: ['#a892f5', '#f08fba', '#f6cf90', '#c2aef6', '#f4a0c4', '#f8dca4'],
  purpose: ['#9fc8e8', '#b8a8f3', '#aedcd8', '#94baec', '#cabdf6', '#b6e0ee'],
  invite: ['#f3b294', '#f092ba', '#f8ca9c', '#f29eae', '#f6bcd0', '#f8d6ac'],
  allset: ['#cfe070', '#f4eca0', '#bcdb9c', '#e2ea88', '#f6eeb8', '#c8e2a8'],
}
function Aurora({ palette, fade }) {
  return (
    <>
      <div className="aurora" aria-hidden="true">{PALETTES[palette].map((c, n) => <i key={n} className={`b${n + 1}`} style={{ '--c': c }} />)}</div>
      {fade && <div className="aurora-fade" aria-hidden="true" />}
    </>
  )
}

function Dots({ step }) {
  return (
    <div className="dots" aria-label={`Step ${step + 1} of ${STEPS}`}>
      {Array.from({ length: STEPS }, (_, i) => <i key={i} className={i === step ? 'on' : ''} />)}
    </div>
  )
}

function TopBar({ step, onBack, onSkip }) {
  return (
    <div className="ob-top">
      {onBack ? <button className="plain" onClick={onBack} aria-label="Back"><Icon name="back" /></button> : <span className="spacer" />}
      <Dots step={step} />
      {onSkip ? <button className="plain skip" onClick={onSkip}>Skip</button> : <span className="spacer" />}
    </div>
  )
}

export function Splash({ onStart, onHave }) {
  return (
    <div className="screen grad grad-live live">
      <Aurora palette="splash" />
      <StatusBar />
      <div className="splash-mid">
        <Logo size={120} color="#1f2128" animate />
        <h1 className="serif logo">Inyeon</h1>
        <p>For the little things,<br />and the people you share them with.</p>
      </div>
      <div className="foot">
        <button className="btn white" onClick={onStart}>Start your journey here <Icon name="arrow" size={14} stroke={2} /></button>
        <button className="plain tiny" onClick={onHave}>I already have a board</button>
      </div>
    </div>
  )
}

const SLIDES = [
  {
    grad: 'grad-peach', palette: 'peach', eyebrow: 'For the people far away', title: 'Stay close to your long distance besties.',
    body: 'Leave notes, voice notes and photos on a shared board, whatever time it is where they are.',
    art: () => (
      <div className="ill ill-besties">
        {/* two threads, one from each side, draw themselves in behind the circles as the circles glide together */}
        <svg className="threads" viewBox="0 0 390 340" fill="none" strokeWidth="2.400" strokeLinecap="round">
          <path className="thread t1" pathLength="1" stroke="#c96b5e" d="M-20 118 C 40 60, 80 210, 130 172 C 160 150, 180 140, 196 166" />
          <path className="thread t2" pathLength="1" stroke="#b85a52" d="M410 232 C 350 300, 320 120, 262 168 C 235 190, 215 196, 196 170" />
        </svg>
        <span className="orb a" /><span className="orb b" />
        <span className="chip c1">{timeIn('America/New_York')} New York</span>
        <span className="chip c2">{timeIn('Asia/Singapore')} Singapore</span>
      </div>
    ),
  },
  {
    grad: 'grad-sea', palette: 'sea', eyebrow: 'For the group chat', title: 'Plan the trip before you land.',
    body: 'Pin restaurants, tickets and links in one place with your friends, then keep it all when you get home.',
    art: () => (
      <div className="ill ill-trip">
        <svg viewBox="0 0 390 300" fill="none" stroke="#6b7c8f" strokeDasharray="3 5" strokeWidth="1.200"><path d="M-10 250C80 110 250 80 400 120" /><path d="M-10 300C110 180 260 160 400 190" /></svg>
        {[[120, 150, '#7fc0a8'], [205, 125, '#7fb2d8'], [290, 135, '#8f95e6'], [55, 215, '#6fa4d6'], [178, 228, '#6fb0d0'], [272, 218, '#86cbb0'], [78, 280, '#7fc6a0']].map(([x, y, c], i) => (
          <span key={i} className="blob" style={{ left: x, top: y, background: c, '--i': i }} />
        ))}
        <span className="chip c1">Lisbon, in 43 days</span>
        <span className="chip c2">Dinner, 8 pm</span>
      </div>
    ),
  },
  {
    grad: 'grad-lilac', palette: 'lilac', eyebrow: 'For just you', title: 'Keep a journal worth looking at.',
    body: 'A visual diary, a vision board, or a place to track the months. Your own board, kept for you.',
    art: () => (
      <div className="ill ill-journal">
        {/* outer span pops in (fade + grow); inner card carries the tilt and the slow wiggle, so the two never fight */}
        <span className="pop k1" style={{ '--n': 0 }}><span className="card" style={{ '--r': '-7deg' }}><Art kind="flowers" /></span></span>
        <span className="pop k2" style={{ '--n': 1 }}><span className="card" style={{ '--r': '4deg' }}><Art kind="fun2" /></span></span>
        <span className="pop k3" style={{ '--n': 2 }}><span className="card" style={{ '--r': '-1deg' }}><Art kind="sushi" /></span></span>
      </div>
    ),
  },
  {
    grad: 'grad-sun', palette: 'sun', eyebrow: 'Every month', title: 'Then walk back through it together.',
    body: 'At the end of each month, your board becomes a recap of how far you came, and who came with you.',
    cta: 'Set up my board',
    art: () => (
      <div className="ill ill-recap">
        <svg viewBox="0 0 390 300" fill="none" stroke="#3a3528" strokeDasharray="2 5" strokeWidth="1.600" strokeLinecap="round"><path className="route" d="M0 232c60-8 90 14 150 2s70-52 130-58 80-10 110-14" /></svg>
        {/* the two of you travel the dotted route from OCT to DEC, month after month */}
        <span className="orb a" /><span className="orb b" />
        <span className="chip c1">OCT</span><span className="chip c2">NOV</span><span className="chip c3">DEC</span>
      </div>
    ),
  },
]

// The illustrations are drawn for a 340px-tall band. On shorter phones the band shrinks, so they scale down to fit it.
function useFit(ref, designHeight) {
  const [scale, setScale] = useState(1)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const fit = () => setScale(Math.min(1, el.clientHeight / designHeight))
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [ref, designHeight])
  return scale
}

export function Intro({ index, onNext, onBack, onSkip }) {
  const s = SLIDES[index]
  const band = useRef(null)
  const scale = useFit(band, 340)
  return (
    <div className={`screen grad live ${s.grad}`}>
      <Aurora palette={s.palette} />
      <StatusBar />
      <TopBar step={index} onBack={index > 0 ? onBack : null} onSkip={onSkip} />
      <div className="ill-band" ref={band}>
        <div className="ill-fit" style={{ transform: `translateX(-50%) scale(${scale})` }}>{s.art()}</div>
      </div>
      <div className="ob-panel">
        <small>{s.eyebrow}</small>
        <h2 className="serif">{s.title}</h2>
        <p>{s.body}</p>
        <button className="btn dark" onClick={onNext}>{s.cta || 'Continue'}</button>
      </div>
    </div>
  )
}
export const INTRO_COUNT = SLIDES.length

// Shown for a moment on launch while we check whether someone is already signed in.
export function Loading() {
  return (
    <div className="screen grad grad-live">
      <Aurora palette="splash" />
      <StatusBar />
      <div className="splash-mid"><Logo size={120} color="#1f2128" /></div>
    </div>
  )
}

// Creates the account (email + password), then the profile (name, username, photo).
// If someone is already signed in but has no profile yet, only the profile half shows.
export function Setup({ user, dispatch, session, onDone, onBack, onSignIn, onSignOut }) {
  const file = useRef(null)
  const [touched, setTouched] = useState(Boolean(user.username))
  const [sess, setSess] = useState(session || null)
  const [password, setPassword] = useState('')
  const [ageOk, setAgeOk] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [confirm, setConfirm] = useState(false) // true when we are waiting for them to confirm their email
  const pick = async (e) => {
    const f = e.target.files?.[0]
    if (f) dispatch({ type: 'user', patch: { photo: await fileToDataUrl(f, 500) } })
  }
  const submit = async (e) => {
    e.preventDefault()
    if (busy) return
    setError(''); setBusy(true)
    try {
      let s = sess
      if (!s) {
        s = await signUp(user.email.trim(), password)
        if (!s) { setConfirm(true); return }
        setSess(s)
      }
      let profile = await createProfile({ id: s.user.id, name: user.name.trim(), username: user.username })
      // The photo is optional: if the upload fails they can add it again in Settings.
      if (user.photo?.startsWith('data:')) { try { profile = await saveAvatar(user.photo) } catch {} }
      onDone(s, profile)
    } catch (err) {
      setError(friendly(err))
    } finally {
      setBusy(false)
    }
  }

  if (confirm) {
    return (
      <div className="screen grad live grad-setup">
        <Aurora palette="setup" fade />
        <StatusBar />
        <TopBar step={4} />
        <div className="ob-head">
          <h2 className="serif">Check your email.</h2>
          <p>We sent a link to {user.email.trim()}. Open it to confirm your account, then sign in here.</p>
        </div>
        <div className="grow" />
        <div className="foot"><button className="btn dark" onClick={onSignIn}>Sign in</button></div>
      </div>
    )
  }

  return (
    <div className="screen grad live grad-setup">
      <Aurora palette="setup" fade />
      <StatusBar />
      <TopBar step={4} onBack={onBack} />
      <div className="ob-head">
        <h2 className="serif">{sess ? 'Finish your profile.' : "Let's set you up."}</h2>
        <p>Your photo walks across your recaps.</p>
      </div>
      <button className="addphoto" onClick={() => file.current.click()}>
        {user.photo ? <img src={user.photo} alt="Your photo" /> : 'Add photo'}
      </button>
      <input ref={file} type="file" accept="image/*" hidden onChange={pick} />
      <form className="fields" onSubmit={submit}>
        <div className="fieldlist scroll">
        <label>Your name
          <input
            value={user.name} placeholder="Celine" autoComplete="given-name" required maxLength={40}
            // Until you type a username yourself, it follows your name.
            onChange={(e) => dispatch({ type: 'user', patch: { name: e.target.value, ...(touched ? {} : { username: toUsername(e.target.value) }) } })}
          />
        </label>
        <label>Username
          <span className="at">
            <input
              value={user.username || ''} placeholder="celine" autoComplete="username" autoCapitalize="none" autoCorrect="off" required minLength={2}
              onChange={(e) => { setTouched(true); dispatch({ type: 'user', patch: { username: toUsername(e.target.value) } }) }}
            />
          </span>
        </label>
        {!sess && (
          <>
            <label>Email
              <input type="email" value={user.email} placeholder="you@example.com" autoComplete="email" required onChange={(e) => dispatch({ type: 'user', patch: { email: e.target.value } })} />
            </label>
            <label>Password <i>8 characters or more</i>
              <input type="password" value={password} autoComplete="new-password" required minLength={8} onChange={(e) => setPassword(e.target.value)} />
            </label>
          </>
        )}
        <label className="check">
          <input type="checkbox" checked={ageOk} required onChange={(e) => setAgeOk(e.target.checked)} />
          I'm 13 or older
        </label>
        {error && <p className="formerror" role="alert">{error}</p>}
        </div>
        <button className="btn dark" disabled={busy}>{busy ? 'One moment…' : sess ? 'Save my profile' : 'Create my account'}</button>
        {sess
          ? onSignOut && <button type="button" className="plain tiny center" onClick={onSignOut}>Sign out</button>
          : <button type="button" className="plain tiny center" onClick={onSignIn}>I already have an account</button>}
      </form>
    </div>
  )
}

export function SignIn({ onDone, onBack, onCreate }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const submit = async (e) => {
    e.preventDefault()
    if (busy) return
    setError(''); setBusy(true)
    try {
      const session = await signIn(email.trim(), password)
      const profile = await fetchProfile(session.user.id)
      onDone(session, profile)
    } catch (err) {
      setError(friendly(err))
      setBusy(false)
    }
  }
  return (
    <div className="screen grad live grad-setup">
      <Aurora palette="setup" fade />
      <StatusBar />
      <div className="ob-top">
        <button className="plain" onClick={onBack} aria-label="Back"><Icon name="back" /></button>
        <span className="spacer" /><span className="spacer" />
      </div>
      <div className="ob-head">
        <h2 className="serif">Welcome back.</h2>
        <p>Your boards are where you left them.</p>
      </div>
      <form className="fields signin" onSubmit={submit}>
        <div className="fieldlist scroll">
        <label>Email
          <input type="email" value={email} placeholder="you@example.com" autoComplete="email" required onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label>Password
          <input type="password" value={password} autoComplete="current-password" required onChange={(e) => setPassword(e.target.value)} />
        </label>
        {error && <p className="formerror" role="alert">{error}</p>}
        </div>
        <button className="btn dark" disabled={busy}>{busy ? 'One moment…' : 'Sign in'}</button>
        <button type="button" className="plain tiny center" onClick={onCreate}>Create an account</button>
      </form>
    </div>
  )
}

const PURPOSES = ['Long distance besties', 'Relationship', 'Family', 'A trip with friends', 'My own journal', 'A vision board', 'Tracking my months']

export function Purpose({ state, dispatch, onNext, onBack }) {
  const toggle = (p) => {
    const has = state.purposes.includes(p)
    dispatch({ type: 'set', patch: { purposes: has ? state.purposes.filter((x) => x !== p) : [...state.purposes, p] } })
  }
  return (
    <div className="screen grad live grad-purpose">
      <Aurora palette="purpose" fade />
      <StatusBar />
      <TopBar step={5} onBack={onBack} />
      <div className="ob-head">
        <h2 className="serif">What's your first board for?</h2>
        <p>Pick as many as you like. You can make more later.</p>
      </div>
      <div className="chips">
        {PURPOSES.map((p) => (
          <button key={p} className={state.purposes.includes(p) ? 'on' : ''} aria-pressed={state.purposes.includes(p)} onClick={() => toggle(p)}>{p}</button>
        ))}
      </div>
      <div className="grow" />
      <div className="foot"><button className="btn dark" onClick={onNext}>Continue</button></div>
    </div>
  )
}

export function Invite({ state, dispatch, onNext, onBack }) {
  const toggle = (id) => {
    const has = state.invited.includes(id)
    dispatch({ type: 'set', patch: { invited: has ? state.invited.filter((x) => x !== id) : [...state.invited, id] } })
  }
  return (
    <div className="screen grad live grad-invite">
      <Aurora palette="invite" fade />
      <StatusBar />
      <TopBar step={6} onBack={onBack} />
      <div className="ob-head">
        <h2 className="serif">Who are you missing?</h2>
        <p>Invite them now, or start on your own.</p>
      </div>
      <div className="people">
        {FRIENDS.slice(0, 3).map((f) => {
          const on = state.invited.includes(f.id)
          return (
            <div className="person" key={f.id}>
              <Avatar who={f.id} size={38} />
              <div><b>{f.name}</b><small>{f.place}, {f.offset}</small></div>
              <button className={`pill ${on ? 'on' : ''}`} onClick={() => toggle(f.id)}>{on ? 'Invited' : 'Invite'}</button>
            </div>
          )
        })}
      </div>
      <div className="grow" />
      <div className="foot"><button className="btn dark" onClick={onNext}>Continue</button></div>
    </div>
  )
}

export function AllSet({ onOpen }) {
  return (
    <div className="screen grad live grad-allset">
      <Aurora palette="allset" />
      <StatusBar />
      <div className="splash-mid">
        <Logo size={56} color="#1f2128" className="allset-logo" />
        <h2 className="serif big">You're all set.</h2>
        <p>Your board is empty for now.<br />That's where the journey starts.</p>
      </div>
      <div className="foot"><button className="btn white" onClick={onOpen}>Open my boards</button></div>
    </div>
  )
}

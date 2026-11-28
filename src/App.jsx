import { useEffect, useState } from 'react'
import { useStore } from './store.js'
import { supabase } from './supabase.js'
import { fetchProfile, getSession, savePurposes, signOut, toUser } from './account.js'
import { AllSet, INTRO_COUNT, Intro, Invite, Loading, Purpose, Setup, SignIn, Splash } from './onboarding.jsx'
import { Board, Home, NewBoard, PinDetail, Settings } from './board.jsx'
import { ListComposer, NoteComposer, PollComposer, TicketComposer, PhotoPicker, StickerPicker } from './compose.jsx'
import { RecapPlayer, Recaps } from './recap.jsx'
import { Activity, Friends } from './social.jsx'

// A tiny screen stack instead of a router: go() pushes a screen, back() pops it.
export default function App() {
  const [state, dispatch] = useStore()
  const [session, setSession] = useState(null)
  const [stack, setStack] = useState([{ name: 'loading' }])
  const route = stack[stack.length - 1]

  // Decide where someone lands once we know who they are:
  // signed in with a profile -> Home; signed in without one -> finish the profile; signed out -> splash.
  const enter = (s, profile) => {
    setSession(s)
    if (s && profile) {
      dispatch({ type: 'user', patch: toUser(profile, s.user.email) })
      dispatch({ type: 'set', patch: { onboarded: true } })
      setStack([{ name: 'home' }])
    } else if (s) {
      setStack([{ name: 'setup' }])
    } else {
      dispatch({ type: 'set', patch: { onboarded: false } })
      setStack([{ name: 'splash' }])
    }
  }

  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        const s = await getSession()
        const profile = s ? await fetchProfile(s.user.id) : null
        if (alive) enter(s, profile)
      } catch {
        if (alive) enter(null, null)
      }
    })()
    // Signing out (here, or because the session ended) clears this device and goes back to the start.
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event !== 'SIGNED_OUT') return
      setSession(null)
      dispatch({ type: 'reset' })
      setStack([{ name: 'splash' }])
    })
    return () => { alive = false; data.subscription.unsubscribe() }
  }, []) // eslint-disable-line

  const go = (name, params = {}, replace = false) =>
    setStack((s) => {
      if (name === 'home' || name === 'splash') return [{ name }]
      if (name === 'friends' || name === 'activity') return [{ name: 'home' }, { name }] // tabs sit directly on top of Home
      return [...(replace ? s.slice(0, -1) : s), { name, ...params }]
    })
  const back = () => setStack((s) => (s.length > 1 ? s.slice(0, -1) : [{ name: 'home' }]))
  const finish = () => {
    savePurposes(state.purposes).catch(() => {}) // nice to have; never blocks getting in
    dispatch({ type: 'set', patch: { onboarded: true } })
    go('home')
  }
  // The account and profile now exist: keep going through the rest of onboarding.
  const created = (s, profile) => {
    setSession(s)
    dispatch({ type: 'user', patch: toUser(profile, s.user.email) })
    go('purpose')
  }
  const p = { state, dispatch, go, back }

  let screen
  switch (route.name) {
    case 'loading': screen = <Loading />; break
    case 'splash': screen = <Splash onStart={() => go('intro', { i: 0 })} onHave={() => go('signin')} />; break
    case 'signin': screen = <SignIn onDone={enter} onBack={back} onCreate={() => go('setup', {}, true)} />; break
    case 'intro':
      screen = (
        <Intro
          index={route.i}
          onNext={() => (route.i + 1 < INTRO_COUNT ? go('intro', { i: route.i + 1 }) : go('setup'))}
          onBack={back}
          onSkip={() => go('setup')}
        />
      )
      break
    case 'setup':
      screen = (
        <Setup
          user={state.user} dispatch={dispatch} session={session} onDone={created}
          onBack={stack.length > 1 ? back : null} onSignIn={() => go('signin', {}, true)} onSignOut={signOut}
        />
      )
      break
    case 'purpose': screen = <Purpose {...p} onNext={() => go('invite')} onBack={back} />; break
    case 'invite': screen = <Invite {...p} onNext={() => go('allset')} onBack={back} />; break
    case 'allset': screen = <AllSet onOpen={finish} />; break
    case 'home': screen = <Home {...p} />; break
    case 'newboard': screen = <NewBoard {...p} />; break
    case 'board': screen = <Board {...p} id={route.id} />; break
    case 'newmonth': screen = <Board {...p} id={route.id} newMonth />; break
    case 'pin': screen = <PinDetail {...p} id={route.id} pinId={route.pinId} />; break
    case 'note': screen = <NoteComposer {...p} id={route.id} />; break
    case 'voice': screen = <NoteComposer {...p} id={route.id} voiceFirst />; break
    case 'photo': screen = <PhotoPicker {...p} id={route.id} />; break
    case 'sticker': screen = <StickerPicker {...p} id={route.id} />; break
    case 'list': screen = <ListComposer {...p} id={route.id} pinId={route.pinId} />; break
    case 'ticket': screen = <TicketComposer {...p} id={route.id} pinId={route.pinId} />; break
    case 'poll': screen = <PollComposer {...p} id={route.id} pinId={route.pinId} />; break
    case 'recaps': screen = <Recaps {...p} id={route.id} />; break
    case 'recap': screen = <RecapPlayer {...p} id={route.id} month={route.month} />; break
    case 'friends': screen = <Friends {...p} />; break
    case 'activity': screen = <Activity {...p} />; break
    case 'settings': screen = <Settings {...p} />; break
    default: screen = <Home {...p} />
  }

  return (
    <div className="stage">
      <div className="phone" key={`${route.name}-${route.i ?? ''}-${route.id ?? ''}`}>{screen}</div>
    </div>
  )
}

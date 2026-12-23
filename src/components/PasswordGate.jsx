import { useState, useEffect } from 'react'
import { supabase, LOGIN_EMAIL } from '../lib/supabase'

// Real login (Supabase Auth). The data itself is locked by RLS, so skipping this
// screen in the browser gives an empty site.
export default function PasswordGate({ children }) {
  const [session, setSession] = useState(undefined) // undefined = still checking
  const [value, setValue]     = useState('')
  const [error, setError]     = useState(null)
  const [busy, setBusy]       = useState(false)
  const [shake, setShake]     = useState(false)

  useEffect(() => {
    // fires once with the saved session, then on every login / logout / expiry
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  if (session) return children
  if (session === undefined) return <div className="at-bg min-h-screen" />

  async function attempt(e) {
    e.preventDefault()
    if (busy || !value) return
    setBusy(true)
    const { error: err } = await supabase.auth.signInWithPassword({ email: LOGIN_EMAIL, password: value })
    setBusy(false)
    setValue('')
    if (!err) return
    setError(err.code === 'invalid_credentials' ? 'סיסמה שגויה, נסה שוב'
      : err.status === 429 ? 'יותר מדי ניסיונות. חכה כמה דקות ונסה שוב'
      : 'לא הצלחתי להתחבר. בדוק אינטרנט ונסה שוב')
    setShake(true)
    setTimeout(() => setShake(false), 500)
  }

  return (
    <div className="at-bg min-h-screen flex items-center justify-center px-6" dir="rtl">
      <div className={`relative z-10 w-full max-w-sm text-center transition-all ${shake ? 'animate-[shake_0.4s_ease]' : ''}`}>
        <img src={`${import.meta.env.BASE_URL}logo.webp`} alt="After Taste by Ben Liberman"
          className="w-full max-w-[320px] h-auto mx-auto mb-6 drop-shadow-[0_0_40px_rgba(114,130,64,0.2)]" />
        <div className="flex items-center justify-center gap-3 mb-10">
          <span className="w-10 h-px bg-gradient-to-l from-olive to-transparent" />
          <span className="text-zinc-400 text-[11px] tracking-[0.3em] font-light">ספר המתכונים</span>
          <span className="w-10 h-px bg-gradient-to-r from-olive to-transparent" />
        </div>

        <form onSubmit={attempt} className="space-y-4 max-w-[260px] mx-auto">
          <input type="text" name="username" autoComplete="username" value={LOGIN_EMAIL} readOnly hidden />
          <input
            type="password"
            value={value}
            onChange={e => { setValue(e.target.value); setError(null) }}
            placeholder="סיסמה"
            autoFocus
            autoComplete="current-password"
            className={`w-full bg-transparent border-0 border-b px-4 py-3 text-center text-xl text-cream tracking-[0.5em] placeholder-zinc-600 placeholder:tracking-[0.2em] focus:outline-none transition-colors
              ${error ? 'border-red-400/70' : 'border-white/15 focus:border-olive'}`}
          />
          {error && (
            <p className="text-red-400 text-xs tracking-wide">{error}</p>
          )}
          <button
            type="submit"
            disabled={busy}
            className="btn-olive w-full rounded-lg py-3 text-sm font-medium tracking-wider mt-2 disabled:opacity-50"
          >
            {busy ? 'רגע...' : 'כניסה'}
          </button>
        </form>
      </div>

      <style>{`
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          20%       { transform: translateX(-8px); }
          40%       { transform: translateX(8px); }
          60%       { transform: translateX(-6px); }
          80%       { transform: translateX(6px); }
        }
      `}</style>
    </div>
  )
}

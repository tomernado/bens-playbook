import { useState } from 'react'

const SESSION_KEY = 'at_auth'
const PASSWORD    = '4400'

export function isAuthenticated() {
  return sessionStorage.getItem(SESSION_KEY) === '1'
}

export default function PasswordGate({ children }) {
  const [authed, setAuthed]   = useState(isAuthenticated)
  const [value, setValue]     = useState('')
  const [error, setError]     = useState(false)
  const [shake, setShake]     = useState(false)

  if (authed) return children

  function attempt(e) {
    e.preventDefault()
    if (value === PASSWORD) {
      sessionStorage.setItem(SESSION_KEY, '1')
      setAuthed(true)
    } else {
      setError(true)
      setShake(true)
      setValue('')
      setTimeout(() => setShake(false), 500)
    }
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
          <input
            type="password"
            value={value}
            onChange={e => { setValue(e.target.value); setError(false) }}
            placeholder="סיסמה"
            autoFocus
            inputMode="numeric"
            className={`w-full bg-transparent border-0 border-b px-4 py-3 text-center text-xl text-cream tracking-[0.5em] placeholder-zinc-600 placeholder:tracking-[0.2em] focus:outline-none transition-colors
              ${error ? 'border-red-400/70' : 'border-white/15 focus:border-olive'}`}
          />
          {error && (
            <p className="text-red-400 text-xs tracking-wide">סיסמה שגויה, נסה שוב</p>
          )}
          <button
            type="submit"
            className="btn-olive w-full rounded-lg py-3 text-sm font-medium tracking-wider mt-2"
          >
            כניסה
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

/* ─── Small shared pieces ──────────────────────────────────────────────── */
export function StarIcon({ filled, className = 'w-4 h-4' }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} viewBox="0 0 24 24"
      fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round">
      <path d="M12 3.5l2.6 5.3 5.9.9-4.2 4.1 1 5.8L12 16.9l-5.3 2.7 1-5.8-4.2-4.1 5.9-.9z" />
    </svg>
  )
}

export function SearchIcon({ className = 'w-4 h-4' }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
      <circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" />
    </svg>
  )
}

export function Eyebrow({ children }) {
  return (
    <div className="flex items-center justify-center gap-3">
      <span className="w-10 h-px bg-gradient-to-l from-olive to-transparent" />
      <span className="text-zinc-400 text-[11px] tracking-[0.3em] font-light">{children}</span>
      <span className="w-10 h-px bg-gradient-to-r from-olive to-transparent" />
    </div>
  )
}

export function BackButton({ onClick, label = 'חזרה' }) {
  return (
    <button onClick={onClick}
      className="group inline-flex items-center gap-2 text-zinc-500 hover:text-olive-light text-xs tracking-[0.15em] transition-colors touch-manipulation">
      <svg xmlns="http://www.w3.org/2000/svg" className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="m9 18 6-6-6-6"/></svg>
      {label}
    </button>
  )
}


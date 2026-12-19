import { SCALE_NOTES } from '../../supabase/functions/recipes-mcp/scale-notes.js'

// "שים לב" box under the scale banner: per-recipe risk note from the
// scaling-risk register + the general rule for the direction (up / down).
// Everything here is a suggestion; the saved recipe numbers stay as they are.
const LEVEL = {
  green:  { dot: '🟢', title: 'ליניארי בסדר',            cls: 'border-white/10' },
  yellow: { dot: '🟡', title: 'מכפילים ומתקנים בטעימה', cls: 'border-amber-400/30' },
  red:    { dot: '🔴', title: 'לא להכפיל עיוור',          cls: 'border-red-400/40' },
}

const UP = 'בהגדלה: מלח בתבשיל ~80%–90% ולהשלים בטעימה (מלח שהוא אחוז בבצק, בריין או תסיסה = מדויק). תבלינים שלמים ~75%, חריף ושום טרי ~70%–80%. צמצום לפי נפח, לא לפי שעון. טיגון וצלייה בנגלות.'
const DOWN = 'בהקטנה: כלי קטן יותר (צמצום בסיר גדול נשרף, בלנדר מוט לא תופס כמות קטנה). ביצים שוקלים: ביצה ~50–55 גרם, חלמון ~18–20.'

export default function ScaleNote({ recipeNumber, factor }) {
  if (!factor || factor === 1) return null
  const n = SCALE_NOTES[recipeNumber]
  const lv = LEVEL[n?.level] ?? null
  return (
    <div className={`mt-3 max-w-2xl mx-auto rounded-xl border ${lv?.cls ?? 'border-white/10'} bg-white/[0.02] px-5 py-4 text-right`}>
      <div className="text-cream text-sm font-medium mb-1.5">
        ⚠️ שים לב{lv && <span className="text-zinc-400 font-light"> · {lv.dot} {lv.title}{n.tag ? ` (${n.tag})` : ''}</span>}
      </div>
      {n?.risk && <p className="text-zinc-300 text-[13px] leading-relaxed font-light">{n.risk}</p>}
      {n?.fix && <p className="text-zinc-300 text-[13px] leading-relaxed font-light mt-1"><span className="text-olive-light">מה עושים: </span>{n.fix}</p>}
      {n?.limit && <p className="text-zinc-300 text-[13px] leading-relaxed font-light mt-1"><span className="text-olive-light">גבול באטץ': </span>{n.limit}</p>}
      <p className="text-zinc-500 text-[11px] leading-relaxed mt-2">{factor > 1 ? UP : DOWN}</p>
      <p className="text-zinc-600 text-[10px] mt-1">הצעות בלבד. הכמויות למעלה הן חישוב מדויק מהמתכון.</p>
    </div>
  )
}

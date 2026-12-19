import { SCALE_NOTES } from '../../supabase/functions/recipes-mcp/scale-notes.js'

// "שים לב" box under the scale banner: per-recipe risk note from the
// scaling-risk register + the general rule for the direction (up / down).
// Everything here is a suggestion; the saved recipe numbers stay as they are.
const LEVEL = {
  green:  { dot: '🟢', title: 'אפשר להכפיל רגיל, בלי הפתעות',          cls: 'border-white/10' },
  yellow: { dot: '🟡', title: 'מכפילים, ובסוף מתקנים בטעימה',           cls: 'border-amber-400/30' },
  red:    { dot: '🔴', title: 'זהירות: עדיף בנגלות ולא בבת אחת',         cls: 'border-red-400/40' },
}

const UP = 'כשמגדילים: מלח ותבלינים לא עולים אחד לאחד. תשים קודם קצת פחות (מלח ~85%, תבלינים שלמים ~75%, חריף ~75%) ותשלים בטעימה. צמצום עוצרים לפי נפח ולא לפי שעון, וטיגון וצלייה עושים בנגלות. ההערות בתוך השלבים למטה מפרטות.'
const DOWN = 'כשמקטינים: תעבור לכלים קטנים יותר. צמצום בסיר גדול נשרף, ובלנדר מוט לא תופס כמות קטנה. ביצים כדאי לשקול: ביצה ~50–55 גרם, חלמון ~18–20. ההערות בתוך השלבים למטה מפרטות.'

export default function ScaleNote({ recipeNumber, factor }) {
  if (!factor || factor === 1) return null
  const n = SCALE_NOTES[recipeNumber]
  const lv = LEVEL[n?.level] ?? null
  return (
    <div className={`mt-3 max-w-2xl mx-auto rounded-xl border ${lv?.cls ?? 'border-white/10'} bg-white/[0.02] px-5 py-4 text-right`}>
      <div className="text-cream text-sm font-medium mb-1.5">
        ⚠️ שים לב לפני שמתחילים{lv && <span className="text-zinc-400 font-light"> · {lv.dot} {lv.title}{n.tag ? ` (${n.tag})` : ''}</span>}
      </div>
      {n?.risk && <p className="text-zinc-300 text-[13px] leading-relaxed font-light"><span className="text-olive-light">מה יכול לקרות: </span>{n.risk}</p>}
      {n?.fix && <p className="text-zinc-300 text-[13px] leading-relaxed font-light mt-1"><span className="text-olive-light">מה כדאי לעשות: </span>{n.fix}</p>}
      {n?.limit && <p className="text-zinc-300 text-[13px] leading-relaxed font-light mt-1"><span className="text-olive-light">כמה נכנס בנגלה אחת: </span>{n.limit}</p>}
      <p className="text-zinc-500 text-[11px] leading-relaxed mt-2">{factor > 1 ? UP : DOWN}</p>
      <p className="text-zinc-600 text-[10px] mt-1">אלה הצעות שלי. הכמויות ברשימה הן חישוב מדויק מהמתכון שלך, ואת הטעם קובעים ביחד.</p>
    </div>
  )
}

import { useState } from 'react'
import { unitOptions, toBase, unitFamily } from '../lib/scale'

const fmt = n => Number(n).toLocaleString('en-US', { maximumFractionDigits: 2 })
const QUICK = [0.5, 2, 3, 5]
const BASE_UNITS = ['גרם', 'ק"ג', 'מ"ל', 'ליטר', 'יחידות', 'מנות']

// Panel: type the wanted final output → factor for the whole recipe.
// mode: null | { factor, label }
export default function ScalePanel({ yieldInfo, mode, onChange, onClose, onSaveYield }) {
  const hasYield = !!yieldInfo?.amount
  const fam = hasYield ? yieldInfo.family : null
  const opts = hasYield ? unitOptions(fam, yieldInfo.unit) : []
  const defaultUnit = hasYield
    ? (fam === 'mass' ? (yieldInfo.amount >= 1000 || yieldInfo.unit === 'ק"ג' ? 'ק"ג' : 'גרם')
      : fam === 'vol' ? (yieldInfo.amount >= 1000 || yieldInfo.unit === 'ליטר' ? 'ליטר' : 'מ"ל')
      : yieldInfo.unit)
    : ''

  const [amount, setAmount] = useState('')
  const [unit, setUnit] = useState(defaultUnit)
  const [baseAmt, setBaseAmt] = useState('')
  const [baseUnit, setBaseUnit] = useState('גרם')
  const [saving, setSaving] = useState(false)

  function applyTarget(e) {
    e?.preventDefault()
    const a = parseFloat(String(amount).replace(/,/g, ''))
    if (!a || a <= 0 || !hasYield) return
    const factor = toBase(a, unit) / toBase(yieldInfo.amount, yieldInfo.unit)
    onChange({ factor, label: `${fmt(a)} ${unit}` })
  }

  async function saveYield(e) {
    e.preventDefault()
    const a = parseFloat(String(baseAmt).replace(/,/g, ''))
    if (!a || a <= 0) return
    setSaving(true)
    await onSaveYield(`~${fmt(a)} ${baseUnit}`)
    setSaving(false)
  }

  const field = 'bg-white/[0.03] border border-white/10 rounded-lg px-3 py-2.5 text-cream text-center focus:outline-none focus:border-olive focus:ring-2 focus:ring-olive/20'

  return (
    <div className="at-card mt-6 max-w-2xl mx-auto rounded-xl p-5 sm:p-6 text-right">
      <div className="flex items-start justify-between mb-4">
        <div>
          <h3 className="font-display text-cream text-xl">חישוב כמויות</h3>
          {hasYield && (
            <p className="text-zinc-500 text-xs mt-1 font-light">
              המתכון המקורי מוציא <span className="text-olive-light">{fmt(yieldInfo.amount)} {yieldInfo.unit}</span>
            </p>
          )}
        </div>
        <button onClick={onClose} className="text-zinc-500 hover:text-cream text-xl leading-none p-1" title="סגור">×</button>
      </div>

      {hasYield ? (
        <>
          <form onSubmit={applyTarget} className="flex flex-wrap items-center gap-2">
            <label className="text-zinc-400 text-sm w-full sm:w-auto sm:ml-2">כמה תוצר סופי צריך?</label>
            <input type="number" inputMode="decimal" min="0" step="any" value={amount}
              onChange={e => setAmount(e.target.value)} placeholder="כמות"
              className={`${field} w-28 text-lg`} autoFocus />
            {opts.length > 1 ? (
              <div className="flex rounded-lg border border-white/10 overflow-hidden">
                {opts.map(u => (
                  <button type="button" key={u} onClick={() => setUnit(u)}
                    className={`px-3.5 py-2.5 text-sm transition-colors ${unit === u ? 'bg-olive text-white' : 'text-zinc-400 hover:text-cream'}`}>{u}</button>
                ))}
              </div>
            ) : <span className="text-zinc-300 text-sm px-1">{unit}</span>}
            <button type="submit" className="btn-olive rounded-lg px-5 py-2.5 text-sm font-medium mr-auto">חשב</button>
          </form>
          {unitFamily(yieldInfo.unit) === 'count' && (
            <p className="text-zinc-600 text-[11px] mt-2">התפוקה רשומה ב{yieldInfo.unit}, אז החישוב לפי {yieldInfo.unit}.</p>
          )}
        </>
      ) : (
        <form onSubmit={saveYield} className="space-y-3">
          <p className="text-zinc-400 text-sm font-light">
            למתכון הזה עוד אין שורת תפוקה. כמה יוצא מהמתכון המקורי? זה יישמר כשלב &quot;תפוקה&quot; ואז אפשר לחשב לפי כמות סופית.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <input type="number" inputMode="decimal" min="0" step="any" value={baseAmt}
              onChange={e => setBaseAmt(e.target.value)} placeholder="כמות" className={`${field} w-28`} />
            <select value={baseUnit} onChange={e => setBaseUnit(e.target.value)} className={`${field} w-28`}>
              {BASE_UNITS.map(u => <option key={u} value={u} className="bg-card">{u}</option>)}
            </select>
            <button type="submit" disabled={saving} className="btn-olive rounded-lg px-5 py-2.5 text-sm font-medium disabled:opacity-50 mr-auto">
              {saving ? 'שומר...' : 'שמור תפוקה'}
            </button>
          </div>
        </form>
      )}

      <div className="flex flex-wrap items-center gap-2 mt-5 pt-4 border-t border-white/[0.06]">
        <span className="text-zinc-500 text-xs ml-1">או הכפלה מהירה:</span>
        {QUICK.map(q => (
          <button key={q} onClick={() => onChange({ factor: q, label: q === 0.5 ? 'חצי כמות' : `פי ${q}` })}
            className={`text-xs rounded-full px-3.5 py-1.5 border transition-colors
              ${mode?.factor === q ? 'border-olive bg-olive/15 text-olive-light' : 'border-white/10 text-zinc-400 hover:border-olive/60 hover:text-cream'}`}>
            <span dir="ltr">{q === 0.5 ? '½' : `×${q}`}</span>
          </button>
        ))}
        {mode && (
          <button onClick={() => { onChange(null); setAmount('') }}
            className="text-xs text-zinc-500 hover:text-red-400 mr-auto">חזרה לכמות המקורית</button>
        )}
      </div>
    </div>
  )
}

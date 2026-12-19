// ─── Recipe scaling ────────────────────────────────────────────────────────
// Scale a recipe to a wanted final output ("תפוקה"). Weights/volumes are
// converted to sensible units (גרם↔ק"ג, מ"ל↔ליטר); counts (כפות, יחידות…)
// are rounded to quarters. Times, temperatures and sizes are never scaled.

const MASS = { 'גרם': 1, 'ג': 1, 'ק"ג': 1000, 'קג': 1000, 'קילו': 1000, 'קילוגרם': 1000 }
const VOL  = { 'מ"ל': 1, 'מל': 1, 'מיליליטר': 1, 'ליטר': 1000, 'ל': 1000 }

// units whose numbers scale in free text (steps). Longest first.
const SCALABLE_UNITS = [
  'קילוגרם','מיליליטר','כפיות','יחידות','חבילות','צרורות','שיניים','ענפים','ראשים','פרוסות','חופנים',
  'כפות','כוסות','כפית','יחידה','חבילה','צרור','ענף','ראש','פרוסה','חופן','ביצים','ביצה',
  'ק"ג','קילו','כוס','כף','שן','ליטר','גרם','מ"ל','קג','מל',
]

const normQuotes = s => s.replace(/[״”“]/g, '"').replace(/[׳’]/g, "'")
const toNum = s => parseFloat(String(s).replace(/,/g, ''))

export function unitFamily(unit) {
  const u = normQuotes(unit || '').trim()
  if (u in MASS) return 'mass'
  if (u in VOL) return 'vol'
  return 'count'
}

const FRACTIONS = { 0.25: '¼', 0.5: '½', 0.75: '¾' }

function fmtNumber(n, decimals) {
  const f = Math.pow(10, decimals)
  const r = Math.round(n * f) / f
  return r.toLocaleString('en-US', { maximumFractionDigits: decimals })
}

function fmtCount(n) {
  const q = Math.round(n * 4) / 4
  if (q === 0) return fmtNumber(n, 2)
  const whole = Math.floor(q), frac = +(q - whole).toFixed(2)
  if (!frac) return String(whole)
  return (whole ? String(whole) : '') + FRACTIONS[frac]
}

// Format a base amount (grams / ml) in the nicest unit.
function fmtBase(base, family) {
  const [small, big] = family === 'mass' ? ['גרם', 'ק"ג'] : ['מ"ל', 'ליטר']
  if (base >= 1000) return { n: fmtNumber(base / 1000, base >= 10000 ? 1 : 2), u: big }
  if (base >= 100) return { n: fmtNumber(base, 0), u: small }
  if (base >= 10) return { n: fmtNumber(base, 0), u: small }
  return { n: fmtNumber(base, 1), u: small }
}

// Scale one "number + unit" (number may be a range "4-6").
export function scaleAmount(numStr, unit, factor) {
  const u = normQuotes(unit).trim()
  const fam = unitFamily(u)
  const parts = String(numStr).split(/\s*[-–]\s*/).map(toNum).filter(n => !isNaN(n))
  if (!parts.length) return null
  if (fam === 'count') {
    return { text: `${parts.map(p => fmtCount(p * factor)).join('-')} ${unit}` }
  }
  const mult = fam === 'mass' ? MASS[u] : VOL[u]
  const bases = parts.map(p => p * mult * factor)
  // pick the unit from the largest value so a range stays in one unit
  const { u: outU } = fmtBase(Math.max(...bases), fam)
  const div = outU === 'ק"ג' || outU === 'ליטר' ? 1000 : 1
  const dec = div === 1000 ? 2 : (Math.max(...bases) < 10 ? 1 : 0)
  return { text: `${bases.map(b => fmtNumber(b / div, dec)).join('-')} ${outU}` }
}

// Scale an ingredient qty string like "2.7 ק"ג" or "4-6 יחידות".
export function scaleQty(qty, factor) {
  if (!qty || factor === 1) return qty
  const m = normQuotes(qty).match(/^~?\s*([\d.,]+(?:\s*[-–]\s*[\d.,]+)?)\s*(.+)$/)
  if (!m) return qty
  return scaleAmount(m[1], m[2], factor)?.text ?? qty
}

const STEP_RE = new RegExp(
  `(\\d[\\d.,]*(?:\\s*[-–]\\s*\\d[\\d.,]*)?)\\s*(${SCALABLE_UNITS.map(u => u.replace(/"/g, '["״]')).join('|')})(?![א-ת])`, 'gu'
)

// Split step text into parts, marking scaled amounts: [{text, scaled}]
export function scaleText(text, factor) {
  if (!text) return [{ text: '' }]
  if (factor === 1) return [{ text }]
  const out = []
  let last = 0
  for (const m of text.matchAll(STEP_RE)) {
    const res = scaleAmount(m[1], m[2], factor)
    if (!res) continue
    if (m.index > last) out.push({ text: text.slice(last, m.index) })
    out.push({ text: res.text, scaled: true, orig: m[0] })
    last = m.index + m[0].length
  }
  if (last < text.length) out.push({ text: text.slice(last) })
  return out
}

// Find the recipe's output from its "[תפוקה]" step: { amount, unit, family, text }
export function findYield(steps) {
  for (const s of steps || []) {
    const title = s.title || ''
    const body = s.body || ''
    const isYield = title.includes('תפוקה') || /^\[?תפוקה\]?/.test(body.trim())
    if (!isYield) continue
    const t = normQuotes(body.replace(/^\[?תפוקה\]?:?\s*/, ''))
    const m = t.match(/([\d.,]+)(?:\s*[-–]\s*[\d.,]+)?\s*(ק"ג|קג|קילו|גרם|ליטר|מ"ל|מל|[א-ת]+)/)
    if (!m) return { text: body, amount: null }
    const amount = toNum(m[1])
    if (!amount) return { text: body, amount: null }
    return { amount, unit: m[2], family: unitFamily(m[2]), text: body }
  }
  return null
}

// Unit options for the wanted-output input, by family.
export function unitOptions(family, unit) {
  if (family === 'mass') return ['גרם', 'ק"ג']
  if (family === 'vol') return ['מ"ל', 'ליטר']
  return [unit]
}

export function toBase(amount, unit) {
  const u = normQuotes(unit)
  return amount * (MASS[u] ?? VOL[u] ?? 1)
}

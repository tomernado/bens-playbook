import { useState, useEffect, useMemo, useRef } from 'react'
import { supabase } from '../lib/supabase'
import { StarIcon, BackButton } from './ui'
import ScalePanel from './ScalePanel'
import ScaleNote from './ScaleNote'
import { stepScaleNotes } from '../lib/stepNotes'
import { useScaleNotes } from '../lib/scaleNotes'
import { scaleQty, scaleText, findYield } from '../lib/scale'

// ─── Unit recognition ──────────────────────────────────────────────────────
// Ordered longest-first to prevent partial matches in alternation
const UNITS_PAT = [
  'קילוגרם','מיליליטר','כפיות','יחידות','חבילות','צרורות','שיניים','ענפים','ראשים','פרוסות','חופנים',
  'כפות','כוסות','כפית','יחידה','חבילה','צרור','ענף','ראש','פרוסה','חופן',
  'ס"מ','ק"ג','קילו','כוס','כף','שן','ליטר','גרם','מ"ל','קורט','מל','קג','סמ',
].join('|')

// qty at END:   "שמן זית 3 כפות"
const QTY_END_RE = new RegExp(
  `\\s+(\\d[\\d,./\\-]*(?:\\s*-\\s*\\d+)?)\\s*(${UNITS_PAT})\\.?\\s*$`, 'u'
)
// qty at START: "3 כפות שמן זית"
const QTY_START_RE = new RegExp(
  `^(\\d[\\d,./\\-]*(?:\\s*-\\s*\\d+)?)\\s*(${UNITS_PAT})\\.?\\s+`, 'u'
)

function parseIngLine(raw) {
  raw = raw.trim().replace(/\.$/, '').replace(/,\s*$/, '')
  const m = raw.match(QTY_END_RE)
  if (m) return { name: raw.slice(0, m.index).trim().replace(/,\s*$/, ''), qty: `${m[1].trim()} ${m[2]}` }
  const m2 = raw.match(QTY_START_RE)
  if (m2) return { name: raw.slice(m2[0].length).trim(), qty: `${m2[1].trim()} ${m2[2]}` }
  return { name: raw, qty: null }
}

function splitIngredients(rawText) {
  if (!rawText) return []
  return rawText
    .split(/,\s*(?=[^\d])/)
    .map(s => s.trim())
    .filter(s => s.length > 2)
    .map(parseIngLine)
}

function groupByGroupName(rows) {
  const order = [], map = {}
  for (const row of rows) {
    const g = row.group_name || 'רכיבים'
    if (!map[g]) { map[g] = []; order.push(g) }
    map[g].push(row)
  }
  return order.map(g => ({ group: g, rows: map[g] }))
}

// ─── Steps ↔ text conversion ───────────────────────────────────────────────
function stepsToText(steps) {
  return steps.map(s => (s.body || '').replace(/\.$/, '')).join('. ') + (steps.length ? '.' : '')
}

function textToSteps(text) {
  return text
    .split(/\.\s+(?=[א-תA-Za-z0-9])/)
    .map(s => s.trim().replace(/\.$/, '').trim())
    .filter(s => s.length > 2)
    .map((body, i) => ({ step: i + 1, title: null, body }))
}

// ─── Shared input class ────────────────────────────────────────────────────
const INPUT = 'w-full bg-white/[0.03] border border-white/10 rounded-lg px-4 py-2.5 text-sm text-cream placeholder-zinc-600 text-right focus:outline-none focus:border-olive focus:ring-2 focus:ring-olive/20'

// ─── Ingredient DB Row ─────────────────────────────────────────────────────
function IngredientDBRow({ ing, checkedMap, onCheckChange, onSave, onDelete, factor = 1 }) {
  const [editing, setEditing] = useState(!!ing._isNew)
  const [val, setVal] = useState(ing.raw_text || '')
  const ref = useRef(null)

  useEffect(() => { if (editing && ref.current) ref.current.focus() }, [editing])
  useEffect(() => { setVal(ing.raw_text || '') }, [ing.raw_text])

  const items = useMemo(() => splitIngredients(ing.raw_text || ''), [ing.raw_text])

  async function save() {
    if (!val.trim()) { setEditing(false); return }
    setEditing(false)
    if (val.trim() !== (ing.raw_text || '').trim()) await onSave(val.trim())
  }

  if (editing) {
    return (
      <div className="py-2 border-b border-white/[0.06] last:border-0">
        <textarea
          ref={ref}
          value={val}
          onChange={e => setVal(e.target.value)}
          onKeyDown={e => { if (e.key === 'Escape') { setEditing(false); setVal(ing.raw_text || '') } }}
          rows={2} dir="rtl"
          placeholder="שם רכיב + כמות, ניתן להפריד בפסיקים"
          className="w-full bg-white/[0.03] border border-olive/50 rounded-lg px-3 py-2 text-sm text-cream text-right focus:outline-none focus:ring-2 focus:ring-olive/20 resize-none"
        />
        <div className="flex gap-2 mt-1.5">
          <button onClick={() => { setEditing(false); setVal(ing.raw_text || '') }}
            className="text-xs text-zinc-500 hover:text-zinc-300 px-2 py-1 rounded-lg">ביטול</button>
          <button onClick={save}
            className="text-xs btn-olive rounded-full px-4 py-1 font-medium">שמור</button>
        </div>
      </div>
    )
  }

  return (
    <div className="group relative">
      <div className="absolute left-0 top-1 flex gap-0.5 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity z-10">
        <button onClick={() => setEditing(true)}
          className="text-zinc-500 hover:text-olive-light text-sm p-1 touch-manipulation">✏</button>
        <button onClick={onDelete}
          className="text-zinc-500 hover:text-red-400 text-sm font-bold p-1 touch-manipulation">×</button>
      </div>
      {items.length === 0 ? (
        <div className="py-2 text-zinc-600 text-sm text-right italic border-b border-white/[0.06]">{ing.raw_text || '(ריק)'}</div>
      ) : (
        items.map((item, i) => {
          const key = `${ing.id}-${i}`
          const checked = !!checkedMap[key]
          return (
            <label key={key} className="flex items-baseline gap-3 py-2.5 cursor-pointer border-b border-white/[0.05] last:border-0 pl-12">
              <input type="checkbox" checked={checked} onChange={() => onCheckChange(key)}
                className="mt-1 shrink-0 accent-[#728240] w-3.5 h-3.5 touch-manipulation" />
              <span className={`flex-1 text-sm leading-snug text-right transition-all ${checked ? 'line-through text-zinc-600' : 'text-zinc-200 font-light'}`}>
                {item.name}
              </span>
              {item.qty && (() => {
                const shown = scaleQty(item.qty, factor)
                const changed = factor !== 1 && shown !== item.qty
                return (
                  <span className="shrink-0 text-left leading-tight">
                    <span className={`block text-xs tabular-nums tracking-wide ${checked ? 'text-zinc-600' : changed ? 'text-cream font-medium' : 'text-olive-light'}`}>
                      {shown}
                    </span>
                    {changed && <span className="block text-[10px] text-zinc-600 tabular-nums">במקור {item.qty}</span>}
                  </span>
                )
              })()}
            </label>
          )
        })
      )}
    </div>
  )
}

// ─── Step Row ──────────────────────────────────────────────────────────────
function StepRow({ step, checked, onChange, onSave, onDelete, factor = 1, notes = [] }) {
  const [editing, setEditing] = useState(!step.body)
  const [title, setTitle] = useState(step.title || '')
  const [body, setBody] = useState(step.body || '')

  useEffect(() => { setTitle(step.title || ''); setBody(step.body || '') }, [step])

  async function save() {
    setEditing(false)
    await onSave({ ...step, title: title.trim(), body: body.trim() })
  }

  if (editing) {
    return (
      <div className="bg-olive/[0.06] border border-olive/30 rounded-lg p-4 mb-2">
        <div className="flex items-center gap-2 mb-3">
          <span className="font-display text-olive-light text-2xl leading-none shrink-0">{String(step.step).padStart(2, '0')}</span>
          <input value={title} onChange={e => setTitle(e.target.value)}
            placeholder="כותרת שלב (אופציונלי)" dir="rtl"
            className="flex-1 bg-white/[0.03] border border-olive/35 rounded-lg px-3 py-1.5 text-sm text-cream text-right focus:outline-none focus:border-olive" />
        </div>
        <textarea value={body} onChange={e => setBody(e.target.value)}
          autoFocus={!step.body} rows={4} dir="rtl" placeholder="תוכן השלב..."
          className="w-full bg-white/[0.03] border border-olive/35 rounded-lg px-3 py-2 text-sm text-cream text-right focus:outline-none focus:border-olive resize-none" />
        <div className="flex gap-2 mt-3">
          <button onClick={() => { setEditing(false); setTitle(step.title || ''); setBody(step.body || '') }}
            className="text-xs text-zinc-400 hover:text-zinc-200 px-2 py-1 rounded-lg">ביטול</button>
          <button onClick={save}
            className="text-xs btn-olive rounded-full px-4 py-1.5 font-medium">שמור שלב</button>
        </div>
      </div>
    )
  }

  return (
    <div className={`flex gap-4 py-4 px-2 transition-all duration-200 group border-b border-white/[0.05] last:border-0 ${checked ? 'opacity-40' : ''}`}>
      <div className="shrink-0 flex flex-col items-center gap-1.5 mt-0.5">
        <span className={`font-display text-2xl leading-none tabular-nums ${checked ? 'text-zinc-600' : 'text-olive-light'}`}>{String(step.step).padStart(2, '0')}</span>
        <input type="checkbox" checked={checked} onChange={onChange} className="accent-[#728240] w-3.5 h-3.5 mt-1 touch-manipulation" />
      </div>
      <div className="flex-1 text-right min-w-0">
        {step.title && <div className={`font-display text-base mb-1 ${checked ? 'text-zinc-500' : 'text-cream'}`}>{step.title}</div>}
        <p className={`text-sm sm:text-[15px] leading-relaxed font-light ${checked ? 'text-zinc-500' : 'text-zinc-300'}`}>
          {scaleText(step.body, factor).map((part, i) => part.scaled
            ? <span key={i} title={`במקור ${part.orig}`} className={`font-medium ${checked ? '' : 'text-cream border-b border-olive/60'}`}>{part.text}</span>
            : <span key={i}>{part.text}</span>)}
        </p>
        {notes.length > 0 && !checked && (
          <div className="mt-2 space-y-1.5">
            {notes.map(n => (
              <p key={n.text} className={`text-[12.5px] leading-relaxed rounded-lg px-3 py-2 border ${n.kind === 'recipe' ? 'border-olive/40 bg-olive/10 text-cream' : 'border-white/[0.07] bg-white/[0.02] text-zinc-400'}`}>
                <span className="ml-1">{n.kind === 'recipe' ? '💡' : '👨‍🍳'}</span>{n.text}
              </p>
            ))}
          </div>
        )}
      </div>
      <div className="shrink-0 flex flex-col gap-1 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity pt-0.5">
        <button onClick={() => setEditing(true)} className="text-zinc-500 hover:text-olive-light text-sm p-1 touch-manipulation">✏</button>
        <button onClick={onDelete} className="text-zinc-600 hover:text-red-400 text-sm font-bold p-1 touch-manipulation">×</button>
      </div>
    </div>
  )
}

// ─── RECIPE DETAIL ─────────────────────────────────────────────────────────
export default function RecipeDetail({ recipe: initialRecipe, onBack, onRecipeUpdate, eventIds, onToggleEvent, onDeleteRecipe = null, onUpdateRecipeNumber = null, onScaleRecipe = null, onShoppingList = null, onCloneAdapt = null }) {
  const [recipe, setRecipe]       = useState(initialRecipe)
  const [ingRows, setIngRows]     = useState([])
  const [loading, setLoading]     = useState(true)
  const [checkedIng, setCheckedIng]   = useState({})
  const [checkedStep, setCheckedStep] = useState({})

  // ── Meta edit panel
  const [editingMeta, setEditingMeta] = useState(false)
  const [metaForm, setMetaForm] = useState({ title: '', title_en: '', cook_time: '', texture: '' })

  // ── Bulk steps edit
  const [bulkEdit, setBulkEdit]   = useState(false)
  const [bulkText, setBulkText]   = useState('')

  // ── Recipe number inline edit
  const [editingNumber, setEditingNumber] = useState(false)
  const [numberInput, setNumberInput]     = useState('')

  // ── Delete confirmation
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [deleting, setDeleting]                   = useState(false)

  async function saveNumber() {
    const n = parseInt(numberInput)
    if (!isNaN(n) && n > 0 && n !== recipe.recipe_number) {
      await onUpdateRecipeNumber?.(recipe.id, n)
      setRecipe(r => ({ ...r, recipe_number: n }))
    }
    setEditingNumber(false)
  }

  async function confirmDelete() {
    setDeleting(true)
    await onDeleteRecipe?.(recipe.id)
  }

  useEffect(() => {
    setRecipe(initialRecipe)
    setCheckedIng({})
    setCheckedStep({})
    setEditingMeta(false)
    setBulkEdit(false)
    setScaleMode(null)
    setScaleOpen(false)
    setLoading(true)
    supabase.from('ingredients').select('*').eq('recipe_id', initialRecipe.id).order('sort_order')
      .then(({ data }) => { setIngRows(data || []); setLoading(false) })
  }, [initialRecipe.id])

  const groups = useMemo(() => groupByGroupName(ingRows), [ingRows])
  const steps  = useMemo(() => Array.isArray(recipe.instructions) ? recipe.instructions : [], [recipe.instructions])
  const totalIng = useMemo(() => ingRows.reduce((s, r) => s + splitIngredients(r.raw_text || '').length, 0), [ingRows])
  const doneIng  = Object.values(checkedIng).filter(Boolean).length
  const doneStep = Object.values(checkedStep).filter(Boolean).length
  const inEvent  = eventIds?.includes(recipe.id)

  // ── Scaling (by wanted final output) ──────────────────────────────────
  const [scaleOpen, setScaleOpen] = useState(false)
  const [scaleMode, setScaleMode] = useState(null) // { factor, label } | null
  const factor    = scaleMode?.factor ?? 1
  const scaleNotes = useScaleNotes()
  const stepNotes = useMemo(() => stepScaleNotes(recipe.recipe_number, steps, factor, scaleNotes.steps), [recipe.recipe_number, steps, factor, scaleNotes])
  const yieldInfo = useMemo(() => findYield(steps), [steps])

  async function saveYield(text) {
    const newSteps = [...steps, { step: steps.length + 1, title: 'תפוקה', body: text }]
    const { data, error } = await supabase.from('recipes').update({ instructions: newSteps }).eq('id', recipe.id).select().single()
    if (error) { console.error('[saveYield]', error); alert('שגיאה בשמירת התפוקה'); return }
    if (data) { setRecipe(data); onRecipeUpdate?.(data) }
  }

  // ── Meta save ──────────────────────────────────────────────────────────
  function openMeta() {
    setMetaForm({ title: recipe.title || '', title_en: recipe.title_en || '', cook_time: recipe.cook_time || '', texture: recipe.texture || '' })
    setEditingMeta(true)
  }

  async function saveMeta() {
    const updates = {
      title:    metaForm.title.trim()    || recipe.title,
      title_en: metaForm.title_en.trim() || null,
      cook_time: metaForm.cook_time.trim() || null,
      texture:  metaForm.texture.trim()  || null,
    }
    const { data, error } = await supabase.from('recipes').update(updates).eq('id', recipe.id).select().single()
    if (!error && data) { setRecipe(data); onRecipeUpdate?.(data) }
    setEditingMeta(false)
  }

  // ── Bulk steps ────────────────────────────────────────────────────────
  function openBulk() {
    setBulkText(stepsToText(steps))
    setBulkEdit(true)
  }

  async function saveBulk() {
    const newSteps = textToSteps(bulkText)
    const { data, error } = await supabase.from('recipes').update({ instructions: newSteps }).eq('id', recipe.id).select().single()
    if (!error && data) { setRecipe(data); setCheckedStep({}) }
    setBulkEdit(false)
  }

  // ── Ingredient CRUD ───────────────────────────────────────────────────
  async function saveIngRow(ingId, newText) {
    await supabase.from('ingredients').update({ raw_text: newText }).eq('id', ingId)
    setIngRows(rows => rows.map(r => r.id === ingId ? { ...r, raw_text: newText, _isNew: false } : r))
    setCheckedIng(prev => { const n = { ...prev }; Object.keys(n).forEach(k => { if (k.startsWith(`${ingId}-`)) delete n[k] }); return n })
  }

  async function deleteIngRow(ingId) {
    await supabase.from('ingredients').delete().eq('id', ingId)
    setIngRows(rows => rows.filter(r => r.id !== ingId))
  }

  async function addIngRow() {
    const maxSort = ingRows.length > 0 ? Math.max(...ingRows.map(r => r.sort_order || 0)) : 0
    const { data } = await supabase.from('ingredients')
      .insert({ recipe_id: recipe.id, raw_text: '', group_name: 'רכיבים', sort_order: maxSort + 1 })
      .select().single()
    if (data) setIngRows(rows => [...rows, { ...data, _isNew: true }])
  }

  // ── Step CRUD (per-step) ──────────────────────────────────────────────
  async function saveStep(idx, updated) {
    // Auto-split if body contains ". " before a Hebrew/Latin character
    const parts = updated.body
      .split(/\.\s+(?=[א-תA-Za-z0-9])/)
      .map(s => s.trim().replace(/\.$/, '').trim())
      .filter(s => s.length > 0)

    let replacement
    if (parts.length <= 1) {
      replacement = [updated]
    } else {
      // First sub-step keeps the original title; rest have no title
      replacement = parts.map((body, i) => ({
        title: i === 0 ? (updated.title || null) : null,
        body,
      }))
    }

    const before = steps.slice(0, idx)
    const after  = steps.slice(idx + 1)
    const newSteps = [...before, ...replacement, ...after]
      .map((s, i) => ({ ...s, step: i + 1 }))

    const { data } = await supabase.from('recipes').update({ instructions: newSteps }).eq('id', recipe.id).select().single()
    if (data) setRecipe(data)
  }

  async function deleteStep(idx) {
    const newSteps = steps.filter((_, i) => i !== idx).map((s, i) => ({ ...s, step: i + 1 }))
    const { data } = await supabase.from('recipes').update({ instructions: newSteps }).eq('id', recipe.id).select().single()
    if (data) { setRecipe(data); setCheckedStep({}) }
  }

  async function addStep() {
    const { data } = await supabase.from('recipes')
      .update({ instructions: [...steps, { step: steps.length + 1, title: '', body: '' }] })
      .eq('id', recipe.id).select().single()
    if (data) setRecipe(data)
  }

  return (
    <div dir="rtl">

      {/* ── Header ── */}
      <div className="mb-8">
        <div className="flex items-center justify-between mb-8">
          <BackButton onClick={onBack} />
          <div className="flex items-center gap-1.5 sm:gap-2 whitespace-nowrap">
            <button
              onClick={() => onToggleEvent?.(recipe.id)}
              className={`flex items-center gap-1.5 text-[11px] tracking-wider rounded-full px-3.5 py-1.5 border transition-all touch-manipulation
                ${inEvent ? 'border-gold/50 text-gold bg-gold/5' : 'border-white/10 text-zinc-400 hover:text-gold hover:border-gold/40'}`}
              title={inEvent ? 'הסר מהשמורים' : 'שמור מתכון'}
            ><StarIcon filled={inEvent} className="w-3.5 h-3.5" /><span className="hidden sm:inline">{inEvent ? 'שמור' : 'שמירה'}</span></button>
            <button
              onClick={() => setScaleOpen(o => !o)}
              className={`text-[11px] tracking-wider border px-3.5 py-1.5 rounded-full transition-colors
                ${scaleOpen || scaleMode ? 'border-olive/60 text-olive-light bg-olive/10' : 'border-white/10 text-zinc-400 hover:text-cream hover:border-olive/60'}`}
            ><span className="sm:hidden">כמויות</span><span className="hidden sm:inline">חישוב כמויות</span></button>
            <button
              onClick={openMeta}
              className="text-[11px] tracking-wider border border-white/10 text-zinc-400 hover:text-cream hover:border-olive/60 px-3.5 py-1.5 rounded-full transition-colors"
            ><span className="sm:hidden">עריכה</span><span className="hidden sm:inline">עריכת פרטים</span></button>
            {onDeleteRecipe && (
              <button
                onClick={() => setShowDeleteConfirm(true)}
                className="text-[11px] tracking-wider text-zinc-600 hover:text-red-400 px-2 py-1.5 transition-colors"
                title="מחק מתכון"
              >מחיקה</button>
            )}
          </div>
        </div>

        {/* ── Smart Action Bar ── */}
        {(onScaleRecipe || onShoppingList || onCloneAdapt) && (
          <div className="flex gap-2 mt-3 mb-1 flex-wrap justify-center">
            {onScaleRecipe && (
              <button
                onClick={onScaleRecipe}
                className="flex items-center gap-1.5 text-xs bg-olive/10 border border-olive/50 hover:bg-olive hover:border-olive hover:text-white text-olive-light font-medium rounded-xl px-3 py-1.5 transition-colors"
                title="חשב כמויות לכמות שונה"
              >🔢 שינוי כמויות</button>
            )}
            {onShoppingList && (
              <button
                onClick={onShoppingList}
                className="flex items-center gap-1.5 text-xs bg-olive/10 border border-olive/50 hover:bg-olive hover:border-olive hover:text-white text-olive-light font-medium rounded-xl px-3 py-1.5 transition-colors"
                title="צור רשימת קניות חכמה"
              >🛒 רשימת קניות</button>
            )}
            {onCloneAdapt && (
              <button
                onClick={onCloneAdapt}
                className="flex items-center gap-1.5 text-xs bg-olive/10 border border-olive/50 hover:bg-olive hover:border-olive hover:text-white text-olive-light font-medium rounded-xl px-3 py-1.5 transition-colors"
                title="שאל את השף על תחליפים לאלרגיות"
              >🧬 התאמה לאלרגיות</button>
            )}
          </div>
        )}

        <div className="text-center">
          <div className="inline-flex items-center gap-3 mb-4">
            <span className="w-8 h-px bg-gradient-to-l from-olive to-transparent" />
            {editingNumber ? (
              <input
                type="number" min="1" value={numberInput}
                onChange={e => setNumberInput(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') saveNumber(); if (e.key === 'Escape') setEditingNumber(false) }}
                onBlur={saveNumber}
                autoFocus
                className="w-20 bg-transparent border border-olive/50 rounded-md px-2 py-0.5 text-center font-display text-olive-light text-lg focus:outline-none"
              />
            ) : (
              <button
                onClick={onUpdateRecipeNumber ? () => { setNumberInput(String(recipe.recipe_number)); setEditingNumber(true) } : undefined}
                className={`text-olive-light text-xs tracking-[0.35em] ${onUpdateRecipeNumber ? 'hover:text-cream cursor-pointer' : 'cursor-default'}`}
                title={onUpdateRecipeNumber ? 'לחץ לעריכת מספר' : undefined}
              >
                מתכון {String(recipe.recipe_number).padStart(2, '0')}
              </button>
            )}
            <span className="w-8 h-px bg-gradient-to-r from-olive to-transparent" />
          </div>

          <h1 className="font-display text-cream text-3xl sm:text-5xl font-medium leading-tight">{recipe.title}</h1>
          {recipe.title_en && <div className="text-zinc-500 text-xs tracking-[0.25em] uppercase mt-3" dir="ltr">{recipe.title_en}</div>}
          <div className="at-rule w-24 mx-auto mt-6" />
        </div>

        <div className="flex justify-center items-stretch mt-6 [&>*+*]:border-r [&>*+*]:border-white/10">
          {recipe.cook_time && (
            <div className="px-5 sm:px-8 text-center">
              <div className="text-cream text-sm sm:text-base font-light">{recipe.cook_time}</div>
              <div className="text-zinc-600 text-[10px] tracking-[0.25em] mt-1">זמן</div>
            </div>
          )}
          <div className="px-5 sm:px-8 text-center">
            <div className="font-display text-cream text-lg sm:text-xl">{totalIng}</div>
            <div className="text-zinc-600 text-[10px] tracking-[0.25em] mt-0.5">רכיבים</div>
          </div>
          <div className="px-5 sm:px-8 text-center">
            <div className="font-display text-cream text-lg sm:text-xl">{steps.length}</div>
            <div className="text-zinc-600 text-[10px] tracking-[0.25em] mt-0.5">שלבים</div>
          </div>
        </div>

        {scaleOpen && (
          <ScalePanel key={recipe.id} yieldInfo={yieldInfo} mode={scaleMode}
            onChange={setScaleMode} onClose={() => setScaleOpen(false)} onSaveYield={saveYield} />
        )}

        {scaleMode && (
          <div className="mt-5 max-w-2xl mx-auto flex flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-full border border-olive/40 bg-olive/10 px-5 py-2.5 text-center">
            <span className="text-cream text-sm">מחושב ל{scaleMode.label.startsWith('פי') || scaleMode.label.startsWith('חצי') ? '' : '־'}<span className="font-medium">{scaleMode.label}</span></span>
            <span className="text-olive-light text-xs">(פי {Number(factor.toFixed(2))})</span>
            <span className="text-zinc-500 text-[11px]">זמנים וטמפרטורות לא משתנים</span>
            <button onClick={() => setScaleMode(null)} className="text-zinc-400 hover:text-red-400 text-xs underline underline-offset-4">ביטול</button>
          </div>
        )}
        {scaleMode && <ScaleNote note={scaleNotes.risk[recipe.recipe_number]} factor={factor} />}

        {recipe.texture && (
          <p className="mt-6 max-w-2xl mx-auto text-center text-zinc-400 text-sm sm:text-[15px] font-light leading-relaxed italic">
            “{recipe.texture}”
          </p>
        )}

        {/* ── Meta edit panel ── */}
        {editingMeta && (
          <div className="at-card mt-6 max-w-2xl mx-auto rounded-xl p-5 space-y-3">
            <h3 className="font-display text-cream text-lg text-right">עריכת פרטי המתכון</h3>
            <input value={metaForm.title}
              onChange={e => setMetaForm(f => ({ ...f, title: e.target.value }))}
              placeholder="שם המתכון *" className={INPUT} />
            <input value={metaForm.title_en}
              onChange={e => setMetaForm(f => ({ ...f, title_en: e.target.value }))}
              placeholder="English name" className={INPUT} dir="ltr" style={{ textAlign: 'left' }} />
            <input value={metaForm.cook_time}
              onChange={e => setMetaForm(f => ({ ...f, cook_time: e.target.value }))}
              placeholder="זמן הכנה (לדוגמה: 45 דקות)" className={INPUT} />
            <textarea value={metaForm.texture}
              onChange={e => setMetaForm(f => ({ ...f, texture: e.target.value }))}
              placeholder="טקסטורה / תיאור" rows={3}
              className={`${INPUT} resize-none`} />
            <div className="flex gap-2 pt-1">
              <button onClick={() => setEditingMeta(false)}
                className="flex-1 border border-white/10 rounded-xl py-2 text-sm text-zinc-300 hover:bg-white/5">ביטול</button>
              <button onClick={saveMeta}
                className="flex-1 btn-olive rounded-lg py-2 text-sm font-medium">שמור</button>
            </div>
          </div>
        )}
      </div>

      {/* ── Progress ── */}
      {(totalIng > 0 || steps.length > 0) && (
        <div className="mb-6 max-w-3xl mx-auto">
          <div className="flex justify-between text-[10px] tracking-[0.2em] text-zinc-500 mb-2">
            <span>התקדמות</span>
            <span>{doneIng}/{totalIng} רכיבים · {doneStep}/{steps.length} שלבים</span>
          </div>
          <div className="h-px bg-white/10 overflow-hidden">
            <div className="h-full bg-gradient-to-l from-olive-light to-olive transition-all duration-500"
              style={{ width: `${totalIng + steps.length > 0 ? Math.round(((doneIng + doneStep) / (totalIng + steps.length)) * 100) : 0}%` }} />
          </div>
        </div>
      )}

      {/* ── Kitchen Split ── */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.4fr] gap-5 sm:gap-6">

        {/* INGREDIENTS */}
        <div className="at-card rounded-xl overflow-hidden self-start">
          <div className="px-6 pt-6 pb-4 flex items-end justify-between">
            <h2 className="font-display text-cream text-2xl">רכיבים</h2>
            <span className="text-[10px] tracking-[0.2em] text-zinc-500">{doneIng}/{totalIng}</span>
          </div>
          <div className="mx-6 at-rule" />
          <div className="px-6 py-4">
            {loading ? (
              <div className="flex justify-center py-8">
                <div className="w-6 h-6 border-[3px] border-olive border-t-transparent rounded-full animate-spin" />
              </div>
            ) : (
              <>
                {groups.length === 0
                  ? <p className="text-zinc-500 text-sm text-center py-4">אין רכיבים — לחץ להוסיף.</p>
                  : groups.map(({ group, rows }) => (
                    <div key={group} className="mb-5 last:mb-0">
                      {group !== 'רכיבים' && (
                        <div className="flex items-center gap-2 mb-2">
                          <span className="text-[11px] tracking-[0.2em] text-olive-light">{group}</span>
                          <div className="h-px flex-1 bg-olive/20" />
                        </div>
                      )}
                      {rows.map(ing => (
                        <IngredientDBRow key={ing.id} ing={ing} checkedMap={checkedIng} factor={factor}
                          onCheckChange={key => setCheckedIng(p => ({ ...p, [key]: !p[key] }))}
                          onSave={t => saveIngRow(ing.id, t)}
                          onDelete={() => deleteIngRow(ing.id)} />
                      ))}
                    </div>
                  ))
                }
                <button onClick={addIngRow}
                  className="mt-3 w-full py-2 border border-dashed border-white/10 rounded-lg text-[11px] tracking-[0.15em] text-zinc-500 hover:border-olive/50 hover:text-olive-light transition-colors">
                  + הוסף רכיב
                </button>
              </>
            )}
          </div>
        </div>

        {/* STEPS */}
        <div className="at-card rounded-xl overflow-hidden self-start">
          <div className="px-6 pt-6 pb-4 flex items-end justify-between">
            <h2 className="font-display text-cream text-2xl">אופן ההכנה</h2>
            <div className="flex items-center gap-3">
              <button
                onClick={bulkEdit ? () => setBulkEdit(false) : openBulk}
                className="text-[10px] tracking-[0.2em] text-zinc-500 hover:text-olive-light transition-colors"
              >{bulkEdit ? 'ביטול' : 'עריכת הכל'}</button>
              <span className="text-[10px] tracking-[0.2em] text-zinc-500">{doneStep}/{steps.length}</span>
            </div>
          </div>
          <div className="mx-6 at-rule" />

          {bulkEdit ? (
            <div className="px-6 py-4">
              <p className="text-xs text-zinc-500 mb-2 text-right">שלבים מופרדים בנקודה. לדוגמה: חמם שמן. הוסף בצל. בשל 10 דקות.</p>
              <textarea
                value={bulkText}
                onChange={e => setBulkText(e.target.value)}
                dir="rtl" rows={12}
                className="w-full bg-white/[0.03] border border-olive/35 rounded-lg px-3 py-2 text-sm text-cream text-right focus:outline-none focus:border-olive resize-none"
              />
              <div className="flex gap-2 mt-3">
                <button onClick={() => setBulkEdit(false)}
                  className="flex-1 border border-white/10 rounded-xl py-2 text-xs text-zinc-300 hover:bg-white/5">ביטול</button>
                <button onClick={saveBulk}
                  className="flex-1 btn-olive rounded-lg py-2 text-xs font-medium">שמור שלבים</button>
              </div>
            </div>
          ) : (
            <div className="px-4 sm:px-6 py-4">
              {steps.length === 0 && <p className="text-zinc-500 text-sm text-center py-4">אין שלבים — לחץ להוסיף.</p>}
              {steps.map((step, idx) => (
                <StepRow key={idx} step={step} checked={!!checkedStep[idx]} factor={factor} notes={stepNotes[idx]}
                  onChange={() => setCheckedStep(p => ({ ...p, [idx]: !p[idx] }))}
                  onSave={u => saveStep(idx, u)}
                  onDelete={() => deleteStep(idx)} />
              ))}
              <button onClick={addStep}
                className="mt-2 w-full py-2 border border-dashed border-white/10 rounded-lg text-[11px] tracking-[0.15em] text-zinc-500 hover:border-olive/50 hover:text-olive-light transition-colors">
                + הוסף שלב
              </button>
            </div>
          )}
        </div>

      </div>

      {/* ── Delete confirmation modal ── */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="at-card rounded-2xl p-7 w-full max-w-sm shadow-2xl text-center" dir="rtl">
            <h3 className="font-display text-cream text-2xl mb-2">מחיקת המתכון</h3>
            <p className="text-zinc-400 text-sm mb-5">
              האם למחוק את <span className="font-semibold text-zinc-200">{recipe.title}</span>?<br />
              <span className="text-red-400 text-xs">פעולה זו בלתי הפיכה.</span>
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setShowDeleteConfirm(false)}
                className="flex-1 border border-white/10 rounded-xl py-2.5 text-sm text-zinc-300 hover:bg-white/5"
              >ביטול</button>
              <button
                onClick={confirmDelete}
                disabled={deleting}
                className="flex-1 bg-red-500 hover:bg-red-600 text-white rounded-xl py-2.5 text-sm font-medium disabled:opacity-50"
              >{deleting ? 'מוחק...' : 'מחק'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

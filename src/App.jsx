import { useState, useEffect, useCallback } from 'react'
import { supabase } from './lib/supabase'
import RecipeDetail from './components/RecipeDetail'
import { StarIcon, SearchIcon, Eyebrow, BackButton } from './components/ui'

const BASE = import.meta.env.BASE_URL

const num = n => String(n ?? '').padStart(2, '0')

/* ─── Spinner ──────────────────────────────────────────────────────────── */
function Spinner() {
  return (
    <div className="flex items-center justify-center h-40">
      <div className="w-7 h-7 border-2 border-olive/80 border-t-transparent rounded-full animate-spin" />
    </div>
  )
}

/* ─── Category Grid ────────────────────────────────────────────────────── */
function CategoryGrid({ categories, recipeCounts, onSelect, onAdd }) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-5">
      {categories.map((cat, i) => (
        <button key={cat.id} onClick={() => onSelect(cat)}
          className="at-card group text-right rounded-xl p-4 sm:p-6 active:scale-[.98]
                     relative overflow-hidden flex flex-col h-[150px] sm:h-[200px]">
          {/* oversized index numeral */}
          <span className="absolute -left-1 -bottom-5 font-display text-[88px] sm:text-[110px] leading-none text-white/[0.03]
                           group-hover:text-olive/10 transition-colors select-none pointer-events-none">{num(i + 1)}</span>

          <span className="text-olive-light/70 text-[10px] tracking-[0.3em] mb-2">{num(i + 1)}</span>
          <div className="font-display font-medium text-cream text-lg sm:text-2xl leading-snug mb-2">
            {cat.name}
          </div>
          <div className="hidden sm:block text-zinc-500 text-xs leading-relaxed line-clamp-2 font-light">
            {cat.description}
          </div>

          <div className="flex items-center justify-between mt-auto pt-3 relative">
            <span className="text-[11px] tracking-wider text-zinc-400">
              <span className="text-olive-light font-medium">{recipeCounts[cat.id] ?? 0}</span> מתכונים
            </span>
            <svg xmlns="http://www.w3.org/2000/svg"
                 className="w-4 h-4 text-olive-light opacity-40 group-hover:opacity-100 group-hover:-translate-x-1 transition-all"
                 viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="m15 18-6-6 6-6"/>
            </svg>
          </div>
          <span className="absolute bottom-0 right-0 h-px w-0 group-hover:w-full bg-gradient-to-l from-olive to-transparent transition-all duration-500" />
        </button>
      ))}
      <button onClick={onAdd}
        className="text-right border border-dashed border-white/10 rounded-xl p-4 sm:p-6
                   hover:border-olive/50 hover:bg-olive/5 active:scale-[.98]
                   transition-all duration-300 text-zinc-600 hover:text-olive-light
                   flex flex-col justify-center items-center gap-2 h-[150px] sm:h-[200px]">
        <span className="w-9 h-9 rounded-full border border-current flex items-center justify-center text-lg font-light">+</span>
        <span className="text-xs tracking-[0.15em]">קטגוריה חדשה</span>
      </button>
    </div>
  )
}

/* ─── Section title (category / event pages) ───────────────────────────── */
function PageTitle({ eyebrow, title, sub, onBack, right }) {
  return (
    <div className="mb-8 sm:mb-10">
      <div className="flex items-center justify-between mb-6">
        <BackButton onClick={onBack} />
        {right}
      </div>
      <div className="text-center">
        {eyebrow && <div className="mb-3"><Eyebrow>{eyebrow}</Eyebrow></div>}
        <h2 className="font-display text-cream text-3xl sm:text-5xl font-medium leading-tight">{title}</h2>
        {sub && <p className="text-zinc-500 text-sm font-light mt-3 max-w-xl mx-auto">{sub}</p>}
        <div className="at-rule w-24 mx-auto mt-6" />
      </div>
    </div>
  )
}

/* ─── Recipe List ──────────────────────────────────────────────────────── */
function RecipeList({ category, recipes, onSelect, onAdd, onBack, eventIds, onToggleEvent }) {
  return (
    <div>
      <PageTitle eyebrow="קטגוריה" title={category.name} sub={category.description} onBack={onBack} />

      {recipes.length === 0 && (
        <p className="text-zinc-500 text-center py-12 font-light">אין מתכונים בקטגוריה זו עדיין.</p>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-5">
        {recipes.map(r => {
          const saved = eventIds.includes(r.id)
          return (
          <div key={r.id} className="relative group/card">
            <button onClick={() => onSelect(r)}
              className="at-card w-full h-full min-h-[150px] sm:min-h-[180px] text-right rounded-xl p-5 sm:p-6
                         active:scale-[.99] relative overflow-hidden flex flex-col">
              <div className="flex items-baseline gap-3 mb-2 pl-8">
                <span className="font-display text-olive-light text-2xl sm:text-3xl leading-none tabular-nums">{num(r.recipe_number)}</span>
                <span className="w-6 h-px bg-olive/50 shrink-0 translate-y-[-4px]" />
              </div>
              <div className="font-display font-medium text-cream text-lg sm:text-xl leading-snug line-clamp-2">{r.title}</div>
              {r.title_en && <div className="text-zinc-500 text-[11px] tracking-[0.12em] uppercase mt-1 truncate" dir="ltr" style={{ textAlign: 'right' }}>{r.title_en}</div>}
              {r.texture  && <div className="text-zinc-400 text-xs font-light leading-relaxed line-clamp-2 mt-2.5">{r.texture}</div>}

              {((r.vibe_tags || []).length > 0 || r.cook_time) && (
                <div className="flex flex-wrap items-center gap-2 mt-auto pt-4">
                  {(r.vibe_tags || []).slice(0, 2).map(tag => (
                    <span key={tag} className="text-[10px] tracking-wider text-olive-light border border-olive/30 rounded-full px-2.5 py-0.5">{tag}</span>
                  ))}
                  {r.cook_time && (
                    <span className="text-[11px] text-zinc-500 font-light mr-auto">{r.cook_time}</span>
                  )}
                </div>
              )}
              <span className="absolute bottom-0 right-0 h-px w-0 group-hover/card:w-full bg-gradient-to-l from-olive to-transparent transition-all duration-500" />
            </button>
            {/* Save button */}
            <button
              onClick={() => onToggleEvent(r.id)}
              className={`absolute top-4 left-4 p-1 touch-manipulation transition-all z-10
                ${saved
                  ? 'text-gold opacity-100'
                  : 'text-zinc-500 opacity-60 hover:opacity-100 hover:text-gold sm:opacity-0 sm:group-hover/card:opacity-70'}`}
              title={saved ? 'הסר מהשמורים' : 'שמור מתכון'}
            ><StarIcon filled={saved} /></button>
          </div>
        )})}

        <button onClick={onAdd}
          className="border border-dashed border-white/10 rounded-xl p-5
                     hover:border-olive/50 hover:bg-olive/5 active:scale-[.98]
                     transition-all duration-300 text-zinc-600 hover:text-olive-light
                     min-h-[150px] sm:min-h-[180px] flex flex-col justify-center items-center gap-2">
          <span className="w-9 h-9 rounded-full border border-current flex items-center justify-center text-lg font-light">+</span>
          <span className="text-xs tracking-[0.15em]">הוסף מתכון</span>
        </button>
      </div>
    </div>
  )
}

/* ─── Search Bar ───────────────────────────────────────────────────────── */
function SearchBar({ value, onChange }) {
  return (
    <div className="relative mb-10 max-w-2xl mx-auto">
      <input type="search" placeholder="חיפוש לפי שם, אנגלית או מספר מתכון"
        value={value} onChange={e => onChange(e.target.value)} dir="rtl"
        className="w-full bg-white/[0.03] border border-white/10 rounded-full px-6 py-3.5 pr-12
                   text-cream placeholder-zinc-600 text-sm font-light tracking-wide
                   focus:outline-none focus:border-olive/70 focus:bg-white/[0.05] focus:ring-4 focus:ring-olive/10 transition-all" />
      <span className="absolute right-5 top-1/2 -translate-y-1/2 text-zinc-500"><SearchIcon /></span>
    </div>
  )
}
/* ─── Event Menu ───────────────────────────────────────────────────────── */
function EventMenu({ recipes, eventIds, onOpen, onRemove, onClear, onBack, onAdd }) {
  const [search, setSearch]   = useState('')
  const [results, setResults] = useState([])

  useEffect(() => {
    if (!search.trim()) { setResults([]); return }
    const q = search.trim()
    const isNum = /^\d+$/.test(q)
    const parts = [`title.ilike.%${q}%`, `title_en.ilike.%${q}%`]
    if (isNum) parts.push(`recipe_number.eq.${+q}`)
    supabase.from('recipes').select('*, categories(name,emoji)').or(parts.join(',')).limit(10)
      .then(({ data }) => setResults(data || []))
  }, [search])

  return (
    <div dir="rtl">
      <PageTitle eyebrow="תפריט האירוע" title="מתכונים שמורים" onBack={onBack}
        right={recipes.length > 0 && (
          <button onClick={onClear}
            className="text-[11px] tracking-wider text-zinc-500 hover:text-red-400 border border-white/10 hover:border-red-500/40 rounded-full px-4 py-1.5 transition-colors">
            נקה הכל
          </button>
        )} />

      {/* Add search */}
      <div className="max-w-2xl mx-auto mb-10">
        <div className="relative">
          <input value={search} onChange={e => setSearch(e.target.value)}
            placeholder="הוספת מנה: חיפוש לפי שם או מספר" dir="rtl"
            className="w-full bg-white/[0.03] border border-white/10 rounded-full px-6 py-3 pr-12 text-sm text-cream placeholder-zinc-600 font-light
                       focus:outline-none focus:border-olive/70 focus:ring-4 focus:ring-olive/10 transition-all" />
          <span className="absolute right-5 top-1/2 -translate-y-1/2 text-zinc-500"><SearchIcon /></span>
        </div>
        {results.length > 0 && (
          <div className="at-card mt-3 rounded-xl px-4 divide-y divide-white/[0.06]">
            {results.map(r => {
              const already = eventIds.includes(r.id)
              return (
                <div key={r.id} className="flex items-center gap-3 py-3">
                  <span className="font-display text-olive-light text-lg tabular-nums shrink-0 w-8">{num(r.recipe_number)}</span>
                  <div className="flex-1 text-right min-w-0">
                    <span className="text-cream text-sm truncate block">{r.title}</span>
                    {r.categories && <span className="text-zinc-500 text-[11px] tracking-wide">{r.categories.name}</span>}
                  </div>
                  <button
                    onClick={() => { if (!already) { onAdd(r.id); setSearch('') } }}
                    disabled={already}
                    className={`shrink-0 text-[11px] tracking-wider px-4 py-1.5 rounded-full transition-all
                      ${already ? 'text-zinc-500 border border-white/10 cursor-default' : 'btn-olive'}`}
                  >{already ? 'ברשימה ✓' : '+ הוסף'}</button>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Menu sheet */}
      {recipes.length === 0 ? (
        <div className="text-center py-14">
          <div className="text-olive-light/60 flex justify-center mb-4"><StarIcon className="w-8 h-8" /></div>
          <p className="font-display text-cream text-xl mb-2">התפריט עדיין ריק</p>
          <p className="text-zinc-500 text-sm font-light">חפשו מנה למעלה, או סמנו כוכב על כל מתכון</p>
        </div>
      ) : (
        <div className="at-card max-w-2xl mx-auto rounded-2xl px-6 sm:px-12 py-10 relative">
          <div className="absolute inset-2.5 rounded-xl border border-olive/15 pointer-events-none" />
          <div className="text-center mb-8">
            <img src={`${BASE}logo-wordmark.webp`} alt="After Taste" className="h-10 sm:h-12 w-auto mx-auto opacity-90" />
            <div className="at-rule w-20 mx-auto mt-5" />
          </div>
          <ol className="space-y-1">
            {recipes.map((r, i) => (
              <li key={r.id} className="group flex items-center gap-4 py-3 border-b border-white/[0.05] last:border-0">
                <span className="text-olive-light/70 text-[11px] tracking-[0.2em] w-6 shrink-0">{num(i + 1)}</span>
                <button className="flex-1 text-right min-w-0" onClick={() => onOpen(r)}>
                  <span className="font-display text-cream text-lg leading-snug group-hover:text-olive-light transition-colors">{r.title}</span>
                  <span className="block text-zinc-500 text-[11px] tracking-wide mt-0.5">
                    {r.categories?.name}{r.cook_time ? ` · ${r.cook_time}` : ''}
                  </span>
                </button>
                <span className="font-display text-zinc-600 text-sm tabular-nums">#{num(r.recipe_number)}</span>
                <button onClick={() => onRemove(r.id)} title="הסר"
                  className="shrink-0 text-zinc-600 hover:text-red-400 text-lg leading-none touch-manipulation sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">×</button>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  )
}

/* ─── Modal: Add Category ──────────────────────────────────────────────── */
function AddCategoryModal({ onClose, onSaved }) {
  const [form, setForm] = useState({ name: '', description: '', emoji: '🍴' })
  const [saving, setSaving] = useState(false)

  async function submit(e) {
    e.preventDefault(); setSaving(true)
    const { error } = await supabase.from('categories').insert({ name: form.name, description: form.description, emoji: form.emoji })
    setSaving(false)
    if (!error) { onSaved(); onClose() }
  }

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center z-50 p-4">
      <div className="at-card rounded-2xl p-7 w-full max-w-md shadow-2xl" dir="rtl">
        <h3 className="font-display text-cream text-2xl mb-5">קטגוריה חדשה</h3>
        <form onSubmit={submit} className="space-y-3">
          <input required placeholder="אימוג׳י" value={form.emoji} onChange={e => setForm(f => ({ ...f, emoji: e.target.value }))}
            className="w-full bg-white/[0.03] border border-white/10 rounded-lg px-4 py-2.5 text-sm text-cream placeholder-zinc-600 focus:outline-none focus:border-olive" />
          <input required placeholder="שם הקטגוריה" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
            className="w-full bg-white/[0.03] border border-white/10 rounded-lg px-4 py-2.5 text-sm text-cream placeholder-zinc-600 focus:outline-none focus:border-olive" />
          <textarea placeholder="תיאור (אופציונלי)" value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
            rows={2} className="w-full bg-white/[0.03] border border-white/10 rounded-lg px-4 py-2.5 text-sm text-cream placeholder-zinc-600 focus:outline-none focus:border-olive resize-none" />
          <div className="flex gap-2 pt-2">
            <button type="button" onClick={onClose}
              className="flex-1 border border-white/10 rounded-lg py-2.5 text-sm text-zinc-300 hover:bg-white/5">ביטול</button>
            <button type="submit" disabled={saving}
              className="flex-1 btn-olive rounded-lg py-2.5 text-sm font-medium disabled:opacity-50">
              {saving ? 'שומר...' : 'שמור'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}


/* ─── Modal: Add Recipe ────────────────────────────────────────────────── */
function AddRecipeModal({ categoryId, onClose, onSaved }) {
  const [form, setForm] = useState({ title: '', title_en: '', texture: '', cook_time: '' })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)
  const inputCls = 'w-full bg-white/[0.03] border border-white/10 rounded-lg px-4 py-2.5 text-sm text-cream placeholder-zinc-600 focus:outline-none focus:border-olive'

  async function submit(e) {
    e.preventDefault(); setSaving(true); setError(null)
    const { error: err } = await supabase.from('recipes').insert({
      category_id: categoryId, title: form.title.trim(),
      title_en: form.title_en.trim() || null, texture: form.texture.trim() || null,
      cook_time: form.cook_time.trim() || null, instructions: [], vibe_tags: [],
    })
    setSaving(false)
    if (err) { setError(err.message); return }
    onSaved(); onClose()
  }

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center z-50 p-4">
      <div className="at-card rounded-2xl p-7 w-full max-w-md shadow-2xl" dir="rtl">
        <h3 className="font-display text-cream text-2xl mb-5">מתכון חדש</h3>
        <form onSubmit={submit} className="space-y-3">
          <input required placeholder="שם המתכון *" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} className={inputCls} />
          <input placeholder="English name" value={form.title_en} onChange={e => setForm(f => ({ ...f, title_en: e.target.value }))} className={inputCls} />
          <textarea placeholder="טקסטורה / תיאור" value={form.texture} onChange={e => setForm(f => ({ ...f, texture: e.target.value }))} rows={2} className={`${inputCls} resize-none`} />
          <input placeholder="זמן הכנה" value={form.cook_time} onChange={e => setForm(f => ({ ...f, cook_time: e.target.value }))} className={inputCls} />
          {error && <p className="text-red-500 text-xs">{error}</p>}
          <div className="flex gap-2 pt-2">
            <button type="button" onClick={onClose}
              className="flex-1 border border-white/10 rounded-lg py-2.5 text-sm text-zinc-300 hover:bg-white/5">ביטול</button>
            <button type="submit" disabled={saving}
              className="flex-1 btn-olive rounded-lg py-2.5 text-sm font-medium disabled:opacity-50">
              {saving ? 'שומר...' : 'צור מתכון'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

/* ─── APP ──────────────────────────────────────────────────────────────── */
export default function App() {
  const [view, setView]                   = useState('dashboard')
  const [categories, setCategories]       = useState([])
  const [recipes, setRecipes]             = useState([])
  const [recipeCounts, setRecipeCounts]   = useState({})
  const [selectedCat, setSelectedCat]     = useState(null)
  const [selectedRecipe, setSelectedRecipe] = useState(null)
  const [loading, setLoading]             = useState(true)
  const [search, setSearch]               = useState('')
  const [searchResults, setSearchResults] = useState([])
  const [showAddCat, setShowAddCat]       = useState(false)
  const [showAddRecipe, setShowAddRecipe] = useState(false)


  async function deleteRecipe(recipeId) {
    try {
      await supabase.from('event_menu').delete().eq('recipe_id', recipeId)
      await supabase.from('chat_bookmarks').delete().eq('recipe_id', recipeId)
      await supabase.from('ingredients').delete().eq('recipe_id', recipeId)
      const { error } = await supabase.from('recipes').delete().eq('id', recipeId)
      if (error) throw new Error(error.message)

      // replace the deleted recipe's history entry so "back" can't reopen it
      navigate(selectedCat ? { view: 'category', cat: selectedCat } : { view: 'dashboard' }, { replace: true })
      loadEventIds()
      supabase.from('recipes').select('category_id').then(({ data: rows }) => {
        if (rows) {
          const counts = {}
          rows.forEach(r => { counts[r.category_id] = (counts[r.category_id] || 0) + 1 })
          setRecipeCounts(counts)
        }
      })
    } catch (err) {
      console.error('[deleteRecipe]', err)
      alert('שגיאה במחיקת המתכון: ' + err.message)
    }
  }

  async function updateRecipeNumber(recipeId, newNumber) {
    const { error } = await supabase.from('recipes').update({ recipe_number: Number(newNumber) }).eq('id', recipeId)
    if (error) { alert('שגיאה בעדכון המספר: ' + error.message); return }
    const updated = { ...selectedRecipe, recipe_number: Number(newNumber) }
    setSelectedRecipe(updated)
    setRecipes(prev => prev.map(r => r.id === recipeId ? updated : r))
  }

  // ── Event menu (Supabase-backed) ─────────────────────────────────────
  const [eventIds, setEventIds]       = useState([])
  const [eventRecipes, setEventRecipes] = useState([])

  const loadEventIds = useCallback(async () => {
    const { data } = await supabase.from('event_menu').select('recipe_id').order('added_at')
    setEventIds((data || []).map(r => r.recipe_id))
  }, [])

  useEffect(() => { loadEventIds() }, [loadEventIds])

  useEffect(() => {
    if (view !== 'event') return
    if (eventIds.length === 0) { setEventRecipes([]); return }
    supabase.from('recipes').select('*, categories(name,emoji)').in('id', eventIds)
      .then(({ data }) => {
        const ordered = eventIds.map(id => (data || []).find(r => r.id === id)).filter(Boolean)
        setEventRecipes(ordered)
      })
  }, [view, eventIds])

  async function toggleEvent(recipeId) {
    if (eventIds.includes(recipeId)) {
      await supabase.from('event_menu').delete().eq('recipe_id', recipeId)
    } else {
      await supabase.from('event_menu').insert({ recipe_id: recipeId })
    }
    loadEventIds()
  }

  async function clearEvent() {
    await supabase.from('event_menu').delete().neq('id', '00000000-0000-0000-0000-000000000000')
    setEventIds([])
    setEventRecipes([])
  }

  // ── Load categories ──────────────────────────────────────────────────
  const loadCategories = useCallback(async () => {
    const { data } = await supabase.from('categories').select('*').order('sort_order')
    setCategories(data || [])
  }, [])

  const loadRecipesForCat = useCallback(async (catId) => {
    setLoading(true)
    const { data } = await supabase.from('recipes').select('*').eq('category_id', catId).order('recipe_number')
    setRecipes(data || [])
    setLoading(false)
  }, [])

  useEffect(() => {
    async function init() {
      setLoading(true)
      await loadCategories()
      const { data } = await supabase.from('recipes').select('category_id')
      if (data) {
        const counts = {}
        data.forEach(r => { counts[r.category_id] = (counts[r.category_id] || 0) + 1 })
        setRecipeCounts(counts)
      }
      setLoading(false)
    }
    init().catch(err => console.error("[init]", err))
  }, [loadCategories])

  // ── Search (supports number lookup) ─────────────────────────────────
  useEffect(() => {
    if (!search.trim()) { setSearchResults([]); return }
    const q = search.trim()
    const isNum = /^\d+$/.test(q)
    const parts = [`title.ilike.%${q}%`, `title_en.ilike.%${q}%`]
    if (isNum) parts.push(`recipe_number.eq.${+q}`)
    supabase.from('recipes').select('*, categories(name,emoji)').or(parts.join(',')).limit(20)
      .then(({ data }) => setSearchResults(data || []))
  }, [search])

  // Scroll to top after every view change (fires post-render, reliable on all devices)
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }) }, [view])

  // ── Navigation (synced with browser back/forward) ────────────────────
  // Every screen change is a history entry, so the phone/browser back and
  // forward buttons move inside the app instead of leaving the site.
  function applyNav(s) {
    const st = s || { view: 'dashboard' }
    setView(st.view)
    setSelectedCat(st.cat || null)
    setSelectedRecipe(st.recipe || null)
    if (st.view === 'category' && st.cat) loadRecipesForCat(st.cat.id)
    else if (st.view === 'dashboard') setRecipes([])
    if (st.view === 'recipe' && st.recipe?.id) {
      // history holds a snapshot; refresh in case it was edited since
      supabase.from('recipes').select('*').eq('id', st.recipe.id).single()
        .then(({ data }) => { if (data?.id === st.recipe.id) setSelectedRecipe(data) })
        .catch(err => console.error('[nav refresh]', err))
    }
  }

  function navigate(next, { replace = false } = {}) {
    const depth = window.history.state?.depth ?? 0
    const st = { ...next, depth: replace ? depth : depth + 1 }
    try {
      if (replace) window.history.replaceState(st, '')
      else window.history.pushState(st, '')
    } catch (err) { console.error('[navigate]', err) }
    applyNav(st)
  }

  useEffect(() => {
    // after a reload the app starts on the dashboard; older entries still work via popstate
    window.history.replaceState({ view: 'dashboard', depth: 0 }, '')
    const onPop = e => applyNav(e.state)
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function openCategory(cat) {
    navigate({ view: 'category', cat })
  }

  function openRecipe(r) {
    navigate({ view: 'recipe', cat: view === 'category' ? selectedCat : null, recipe: r, from: view })
  }

  function goBack() {
    if ((window.history.state?.depth ?? 0) > 0) { window.history.back(); return }
    if (view === 'recipe') navigate(selectedCat ? { view: 'category', cat: selectedCat } : { view: 'dashboard' }, { replace: true })
    else navigate({ view: 'dashboard' }, { replace: true })
  }

  function goHome() {
    setSearch('')
    if (view !== 'dashboard') navigate({ view: 'dashboard' })
  }

  return (
    <div className="at-bg min-h-screen" dir="rtl">

      {/* ── Header ── */}
      <header className="bg-ink/80 backdrop-blur-md border-b border-white/[0.06] sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <button onClick={goHome} className="shrink-0 flex items-center gap-3 group" title="דף הבית">
            <img src={`${BASE}logo-wordmark.webp`} alt="After Taste" className="h-9 sm:h-10 w-auto transition-opacity group-hover:opacity-80" />
            <span className="hidden sm:block h-6 w-px bg-white/10" />
            <span className="hidden sm:block text-zinc-500 text-[11px] tracking-[0.25em]">ספר המתכונים</span>
          </button>

          {selectedCat && view !== 'event' && (
            <div className="text-zinc-500 text-xs tracking-wide hidden md:block truncate">
              {selectedCat.name}
              {selectedRecipe && <> <span className="text-olive/70 mx-1">/</span> <span className="text-zinc-300">{selectedRecipe.title}</span></>}
            </div>
          )}

          <button
            onClick={() => view === 'event' ? goBack() : navigate({ view: 'event' })}
            className={`relative shrink-0 flex items-center gap-2 px-4 py-2 rounded-full text-xs tracking-wider touch-manipulation transition-all
              ${view === 'event'
                ? 'btn-olive'
                : 'border border-white/10 text-zinc-300 hover:border-olive/60 hover:text-cream'}`}
          >
            <StarIcon filled={eventIds.length > 0} className={`w-3.5 h-3.5 ${view === 'event' ? '' : 'text-gold'}`} />
            <span className="sm:hidden">שמורים</span>
            <span className="hidden sm:inline">מתכונים שמורים</span>
            {eventIds.length > 0 && (
              <span className={`min-w-[18px] h-[18px] text-[10px] rounded-full flex items-center justify-center px-1 font-semibold
                ${view === 'event' ? 'bg-white/90 text-olive-deep' : 'bg-olive text-white'}`}>
                {eventIds.length}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* ── Main ── */}
      <main className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12">

        {/* Dashboard */}
        {view === 'dashboard' && (
          <>
            <div className="mb-10 sm:mb-14 text-center">
              <div className="mb-5"><Eyebrow>המטבח של בן</Eyebrow></div>
              <img src={`${BASE}logo.webp`} alt="After Taste by Ben Liberman"
                className="w-full max-w-[300px] sm:max-w-[440px] h-auto mx-auto drop-shadow-[0_0_40px_rgba(114,130,64,0.18)]" />
              <h1 className="font-display text-cream text-2xl sm:text-4xl font-medium mt-6 tracking-wide">ספר המתכונים</h1>
              <div className="at-rule w-24 mx-auto my-5" />
              <p className="text-zinc-500 text-xs tracking-[0.25em]">
                <span className="text-olive-light">{Object.values(recipeCounts).reduce((a, b) => a + b, 0)}</span> מתכונים
                <span className="mx-2 text-zinc-700">·</span>
                <span className="text-olive-light">{categories.length}</span> קטגוריות
              </p>
            </div>
            <SearchBar value={search} onChange={setSearch} />

            {search.trim() ? (
              <div className="mb-6">
                <div className="text-zinc-500 text-[11px] tracking-[0.25em] mb-4">תוצאות · {searchResults.length}</div>
                {searchResults.length === 0
                  ? <p className="text-zinc-500 text-sm font-light">לא נמצאו מתכונים.</p>
                  : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {searchResults.map(r => (
                        <button key={r.id} onClick={() => openRecipe(r)}
                          className="at-card group text-right rounded-xl px-5 py-4 flex items-center gap-4 active:scale-[.99]">
                          <span className="font-display text-olive-light text-2xl tabular-nums shrink-0">{num(r.recipe_number)}</span>
                          <span className="w-px h-8 bg-white/10 shrink-0" />
                          <span className="flex-1 min-w-0">
                            <span className="block font-display text-cream text-lg leading-snug truncate">{r.title}</span>
                            {r.categories && <span className="block text-[11px] text-zinc-500 tracking-wide mt-0.5">{r.categories.name}</span>}
                          </span>
                        </button>
                      ))}
                    </div>
                  )
                }
              </div>
            ) : (
              loading ? <Spinner /> : (
                <CategoryGrid categories={categories} recipeCounts={recipeCounts}
                  onSelect={openCategory} onAdd={() => setShowAddCat(true)} />
              )
            )}
          </>
        )}
        {/* Category */}
        {view === 'category' && selectedCat && (
          loading ? <Spinner /> : (
            <RecipeList category={selectedCat} recipes={recipes}
              onSelect={openRecipe} onAdd={() => setShowAddRecipe(true)} onBack={goBack}
              eventIds={eventIds} onToggleEvent={toggleEvent} />
          )
        )}

        {/* Recipe */}
        {view === 'recipe' && selectedRecipe && (
          <RecipeDetail recipe={selectedRecipe} onBack={goBack}
            onRecipeUpdate={updated => {
              setSelectedRecipe(updated)
              setRecipes(prev => prev.map(r => r.id === updated.id ? updated : r))
            }}
            eventIds={eventIds} onToggleEvent={toggleEvent}
            onDeleteRecipe={deleteRecipe}
            onUpdateRecipeNumber={updateRecipeNumber} />
        )}

        {/* Event Menu */}
        {view === 'event' && (
          <EventMenu
            recipes={eventRecipes}
            eventIds={eventIds}
            onOpen={r => { openRecipe(r) }}
            onRemove={id => toggleEvent(id)}
            onClear={clearEvent}
            onBack={goBack}
            onAdd={id => toggleEvent(id)}
          />
        )}
      </main>

      {/* Modals */}
      {showAddCat && <AddCategoryModal onClose={() => setShowAddCat(false)} onSaved={loadCategories} />}
      {showAddRecipe && selectedCat && (
        <AddRecipeModal categoryId={selectedCat.id}
          onClose={() => setShowAddRecipe(false)}
          onSaved={() => loadRecipesForCat(selectedCat.id)} />
      )}

      <footer className="relative z-10 border-t border-white/[0.05] mt-10 py-8 text-center">
        <div className="text-zinc-600 text-[10px] tracking-[0.35em]">AFTER TASTE · BY BEN LIBERMAN</div>
        <button onClick={() => supabase.auth.signOut({ scope: 'local' })}
          className="mt-4 text-zinc-500 hover:text-cream text-xs tracking-wider underline underline-offset-4 transition-colors">
          יציאה
        </button>
      </footer>
    </div>
  )
}

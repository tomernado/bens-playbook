import { supabase } from '../lib/supabase'

// Pantry documents live in one table: path ('stock/p001', 'lists/abc') -> data (jsonb).
const PAGE = 1000 // PostgREST returns at most this many rows at a time
const POLL_MS = 20000

async function fetchDocs() {
  const rows = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase.from('pantry_docs').select('path, data').order('path').range(from, from + PAGE - 1)
    if (error) throw error
    rows.push(...data)
    if (data.length < PAGE) return rows
  }
}

// Categories, starting products, recipes and preps. Kept in app_data because the site code is public.
export async function loadCatalog() {
  const { data, error } = await supabase.from('app_data').select('key, value').in('key', ['pantry_items', 'pantry_shop'])
  if (error) throw error
  const byKey = Object.fromEntries(data.map(r => [r.key, r.value]))
  // RLS answers "no rows" instead of an error, so missing rows must never look like an empty pantry
  if (!byKey.pantry_items || !byKey.pantry_shop) throw new Error('pantry catalog is missing or not allowed')
  return { items: JSON.parse(byKey.pantry_items), shop: JSON.parse(byKey.pantry_shop) }
}

export async function openStore() {
  let rows = await fetchDocs()
  let writes = 0 // started + finished, so a read that overlaps a write can be recognised
  let busy = 0
  let listener = null
  let last = ''

  const emit = () => {
    const sig = JSON.stringify(rows)
    if (sig === last) return
    last = sig
    const docs = {}
    for (const { path, data } of rows) {
      const cut = path.indexOf('/')
      const name = path.slice(0, cut)
      docs[name] = docs[name] || {}
      docs[name][path.slice(cut + 1)] = data
    }
    listener?.(docs)
  }

  async function refresh() {
    if (busy || document.hidden) return
    const before = writes
    try {
      const fresh = await fetchDocs()
      // overlapping a write: may be older than the screen. Fewer rows: documents are never removed, so access was lost.
      if (busy || writes !== before || fresh.length < rows.length) return
      rows = fresh
      emit()
    } catch {
      // offline for a moment: keep what is on the screen, the next round tries again
    }
  }

  setInterval(refresh, POLL_MS)
  document.addEventListener('visibilitychange', refresh)
  window.addEventListener('online', refresh)

  return {
    subscribe(fn) {
      listener = fn
      emit()
    },
    async set(path, data) {
      writes++
      busy++
      try {
        const row = { path, data, updated_at: new Date().toISOString() }
        const { error } = await supabase.from('pantry_docs').upsert(row, { onConflict: 'path' })
        if (error) throw error
        rows = [...rows.filter(r => r.path !== path), { path, data }]
      } finally {
        writes++
        busy--
      }
    },
    get saving() {
      return busy > 0
    },
  }
}

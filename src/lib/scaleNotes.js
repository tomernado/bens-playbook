import { useState, useEffect } from 'react'
import { supabase } from './supabase'

// Recipe-specific scaling notes live in Supabase (table app_data), not in the
// code: the site bundle is downloadable by anyone, the table only after login.
// Values are tab-separated, one note per line:
//   scale_risk:  number, level (green|yellow|red), tag, risk, fix, batch limit
//   scale_steps: number, regex, up note, down note
const EMPTY = { risk: {}, steps: [] }
let cache = null

const lines = v => (v || '').trim().split('\n').filter(Boolean).map(l => l.split('\t'))

async function load() {
  const { data, error } = await supabase.from('app_data').select('key, value').in('key', ['scale_risk', 'scale_steps'])
  if (error) throw error
  const get = key => lines(data.find(d => d.key === key)?.value)
  return {
    risk: Object.fromEntries(get('scale_risk').map(([n, level, tag, risk, fix, limit]) => [Number(n), { level, tag, risk, fix, limit }])),
    steps: get('scale_steps').map(([n, re, up, down]) => ({ n: Number(n), re: new RegExp(re), up, down })),
  }
}

// Without the notes, scaling still works; only the recipe-specific tips are missing.
export function useScaleNotes() {
  const [notes, setNotes] = useState(cache ?? EMPTY)
  useEffect(() => {
    if (cache) return
    let alive = true
    load()
      .then(n => { cache = n; if (alive) setNotes(n) })
      .catch(err => console.error('[scaleNotes]', err))
    return () => { alive = false }
  }, [])
  return notes
}

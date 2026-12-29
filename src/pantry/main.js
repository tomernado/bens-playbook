import './pantry.css'
import { supabase, LOGIN_EMAIL } from '../lib/supabase'
import { loadCatalog, openStore } from './store'
import { startPantry } from './app'

// Same login as the recipe site: one user, one password, and the session is shared between the two.
// The data is locked by RLS, so skipping this screen in the browser gives an empty page.
const $ = id => document.getElementById(id)
const show = id => ['login', 'app', 'failed'].forEach(x => ($(x).hidden = x !== id))
let started = false

async function start() {
  if (started) return
  started = true
  show('app')
  try {
    const [catalog, store] = await Promise.all([loadCatalog(), openStore()])
    startPantry(catalog.items, catalog.shop, store)
    window.addEventListener('beforeunload', e => {
      if (store.saving) e.preventDefault()
    })
  } catch (e) {
    console.error('[pantry]', e)
    started = false
    show('failed')
  }
}

supabase.auth.onAuthStateChange((event, session) => {
  // not inside the callback: supabase-js holds its auth lock while it runs
  if (session) setTimeout(start, 0)
  else if (started) location.reload()
  else show('login')
})

$('loginform').onsubmit = async e => {
  e.preventDefault()
  const input = $('pw')
  if (!input.value || $('enter').disabled) return
  $('enter').disabled = true
  $('loginerr').textContent = ''
  const { error } = await supabase.auth.signInWithPassword({ email: LOGIN_EMAIL, password: input.value })
  $('enter').disabled = false
  input.value = ''
  if (!error) return
  $('loginerr').textContent =
    error.code === 'invalid_credentials' ? 'סיסמה שגויה, לנסות שוב.'
    : error.status === 429 ? 'יותר מדי ניסיונות. לחכות כמה דקות ולנסות שוב.'
    : 'ההתחברות לא הצליחה. לבדוק אינטרנט ולנסות שוב.'
  input.focus()
}
$('email').value = LOGIN_EMAIL
$('retry').onclick = () => location.reload()
$('signout').onclick = () => supabase.auth.signOut({ scope: 'local' })

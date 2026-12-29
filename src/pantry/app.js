// The pantry screen: stock, fresh, shopping lists and preps. Plain DOM code, no framework.
// D: categories and the starting products. Z: ingredients, recipes, events and preps. Both come from app_data after login.
export function startPantry(D, Z, store) {
  // Stored data: stock/<id> = whole product {n,c,h,u,t,b,w,k,del}. l: last amount before it ran out. Other fields are kept as they are. h: number, 'y' = in stock without amount, '' = to check. t: wanted amount.
  const $ = (i) => document.getElementById(i),
    B = {},
    R = {},
    S = {}
  D.items.forEach((x) => (B[x.id] = x))
  const G = 'גרם',
    K = 'ק"ג',
    M = 'מ"ל',
    L = 'ליטר',
    ONE = {
      צרורות: 'צרור',
      ראשים: 'ראש',
      גביעים: 'גביע',
      כיכרות: 'כיכר',
      'חבילות של 200 גרם': 'חבילה של 200 גרם',
      'חבילות של 250 גרם': 'חבילה של 250 גרם',
      'מכלים של 250 מ"ל': 'מכל של 250 מ"ל',
      'גביעים של 200 גרם': 'גביע של 200 גרם',
      חבילות: 'חבילה',
      בקבוקים: 'בקבוק',
      צנצנות: 'צנצנת',
      קופסאות: 'קופסה',
      שקיות: 'שקית',
      גלילים: 'גליל',
      מארזים: 'מארז',
    },
    UNITS = [G, K, M, L, 'חבילות', 'בקבוקים', 'צנצנות', 'קופסאות', 'שקיות', 'גלילים', 'מארזים', "יח'"]
  let P = {},
    pend = {},
    chain = {},
    db = null,
    ready = false,
    f = 'all',
    base = false,
    undo = null,
    tm,
    cur = null,
    hold = {}
  const norm = (s) => s.toLowerCase().replace(/["'׳״`’.,()\-־]/g, '')
  const el = (t, c, x) => {
    const e = document.createElement(t)
    if (c) e.className = c
    if (x != null) e.textContent = x
    return e
  }
  const num = (v) => +(+v).toFixed(3),
    isN = (v) => typeof v === 'number' && Number.isFinite(v)
  const unit = (v, u) => (v === 1 && ONE[u]) || u || ''
  const amt = (v, u) => {
    if (u === M && v >= 1000) {
      v /= 1000
      u = L
    } else if (u === G && v >= 1000) {
      v /= 1000
      u = K
    } else if (u === K && v < 1) {
      v *= 1000
      u = G
    } else if (u === L && v < 1) {
      v *= 1000
      u = M
    }
    return (num(v) + ' ' + unit(num(v), u)).trim()
  }
  const st = (x) => (x.h === '' ? 'u' : x.h === 'y' ? 'yes' : x.h <= 0 ? 'no' : x.t && x.h < x.t ? 'low' : 'yes')
  const need = (x) => (x.t ? amt(x.t - (isN(x.h) ? x.h : 0), x.u) : '')
  const clean = (v, id) => ({
    ...v,
    id,
    n: String(v.n || '').slice(0, 80) || 'ללא שם',
    c: String(v.c || D.cats[0]),
    h: v.h === 'y' || v.h === '' ? v.h : isN(v.h) ? v.h : 0,
    u: String(v.u || ''),
    t: isN(v.t) ? v.t : 0,
    b: v.b ? 1 : 0,
    w: String(v.w || ''),
    k: String(v.k || ''),
    del: !!v.del,
  })
  // ---- fresh wing: same stock documents, with fr:1, bd (bought) and ex (use by), both 'YYYY-MM-DD' or '' ----
  const I = Z.ing,
    Y = Z.rec
  let LS = {},
    lp = {},
    view = 'stock'
  const isS = (v = view) => v === 'stock' || v === 'fresh',
    FC = Object.entries(Z.cats).filter(([k]) => k !== 'מז' && k !== 'מת')
  // fixed id per fresh ingredient, made from its key: a product bought from a list and one added by hand under the same name are one row
  const fid = (k) => {
    let h = 2166136261
    for (const c of k) h = Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0
    return 'f' + h.toString(36)
  }
  for (const k in I) if (!I[k].p && FC.some(([c]) => c === I[k].c)) I[k].p = [fid(k)]
  const freshU = (i, b) =>
    i.sn && !/ של |^ליטר$/.test(i.sn)
      ? i.sn
      : i.sn === 'ליטר'
        ? L
        : i.b === 'u'
          ? "יח'"
          : b >= 1000
            ? i.b === 'g'
              ? K
              : L
            : i.b === 'g'
              ? G
              : M
  // unit of a product with no stock yet: kilos for what is bought by weight, grams for small things
  const freshD = (k) =>
    / של /.test(I[k].sn || '')
      ? I[k].sn
      : freshU(I[k], I[k].s >= 50 && ['דג', 'בש', 'יר', 'פר'].includes(I[k].c) ? 1000 : 0)
  const fresh0 = (k) => ({
    id: fid(k),
    n: I[k].n,
    c: Z.cats[I[k].c],
    h: 0,
    u: freshD(k),
    t: 0,
    b: 0,
    w: '',
    k: '',
    fr: 1,
    bd: '',
    ex: '',
    del: false,
  })
  const iso = (d) => new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10),
    today = () => iso(new Date())
  const dm = (s) => {
      const [, m, d] = String(s).split('-')
      return +d + '.' + +m
    },
    days = (s) => Math.round((Date.parse(s) - Date.parse(today())) / 864e5)
  const exT = (s) => {
    const n = days(s)
    return n < 0 ? 'עבר התאריך, ' + dm(s) : n === 0 ? 'לגמור היום' : n === 1 ? 'לגמור עד מחר' : 'לגמור עד ' + dm(s)
  }
  const byName = (n) => {
    const t = norm(n.trim())
    return Object.keys(I).find((k) => I[k].p?.[0]?.[0] === 'f' && (norm(I[k].n) === t || norm(k) === t))
  }
  // the catalog: every fresh ingredient is always listed, at 0 until bought. FW: where it is used, and a suggested amount for 10 guests (shown only, never a target)
  let FW = null
  const inCat = (k) => I[k].p?.[0]?.[0] === 'f' && k !== 'חלמון' && k !== 'חלבון'
  function catalog() {
    FW = {}
    const N = {},
      A = {}
    for (const id in Y) {
      const r = Y[id]
      const d = id[0] === 'd' || !r.g,
        need = {}
      if (d) expand(id, 10 / r.s, need, [])
      else for (const [k, q] of r.i) if (k[0] !== '@') need[k] = (need[k] || 0) + (q * 10) / r.s
      const e = (need['ביצים'] || 0) + Math.max(need['חלמון'] || 0, need['חלבון'] || 0)
      if (e) need['ביצים'] = e
      const n = r.g ? r.n.split(/[,:(]/)[0].trim() : Z.ev.find((e) => e.sel.includes(id))?.n || r.n
      for (const k in need)
        if (inCat(k)) {
          const a = (N[k] = N[k] || [[], []])
          if (!a[0].includes(n) && !a[1].includes(n)) a[d && r.g ? 0 : 1].push(n)
          A[k] = A[k] || [0, 0]
          const j = d && r.g ? 0 : 1
          A[k][j] = Math.max(A[k][j], need[k])
        }
    }
    for (const k in I)
      if (inCat(k)) {
        const a = N[k] ? [...N[k][0], ...N[k][1]] : [],
          t = []
        if (a.length) t.push(a.slice(0, 3).join(', ') + (a.length > 3 ? ' ועוד ' + (a.length - 3) : ''))
        if (I[k].w) t.push(I[k].w)
        if (A[k]) {
          const q = A[k][0] || A[k][1],
            b = toBuy(k, q)
          t.push('הצעה ל-10 סועדים: ' + amt(b.v, b.u))
        } else if (I[k].q) {
          const b = toBuy(k, I[k].q)
          t.push('הערכה ל-10 סועדים: ' + amt(b.v, b.u))
        }
        FW[fid(k)] = t.join(' · ')
      }
  }
  function build() {
    P = {}
    if (!FW) catalog()
    for (const k in I) if (inCat(k)) P[fid(k)] = fresh0(k)
    for (const id in B) P[id] = clean(B[id], id)
    for (const id in S) P[id] = clean(S[id], id)
    for (const id in pend) P[id] = clean(pend[id], id)
    for (const id in P) if (P[id].del) delete P[id]
  }
  // what the coming events need from each product: EN[product id] = [{l, n, d, k, q, v, u, got, for}]
  let EN = {}
  const dishesFor = {}
  function dishNames(l, k) {
    const key = JSON.stringify([l.sel, l.skip])
    if (!dishesFor[key]) {
      const by = (dishesFor[key] = {})
      for (const id in l.sel) {
        for (const i in Y[id]?.f || {}) by[i] = [...(by[i] || []), ...Y[id].f[i]]
        if (!Y[id]?.g) continue
        const need = {}
        expand(id, 1, need, l.skip || [])
        for (const x in need) {
          const i = x === 'חלמון' || x === 'חלבון' ? 'ביצים' : x
          by[i] = [...new Set([...(by[i] || []), short(id)])]
        }
      }
    }
    return dishesFor[key][k] || []
  }
  function eventNeeds() {
    EN = {}
    for (const [id, l] of Object.entries(lists())) {
      if (isPast(l)) continue
      for (const x of l.lines) {
        if (!I[x.k]) continue
        const p = x.p || Object.keys(x.use || {})[0] || (I[x.k].p || []).find((z) => P[z])
        if (!p) continue
        const m = /\d{1,2}\.\d{1,2}/.exec(l.d || '')
        const e = { l: id, n: l.n + (m ? ' ' + m[0] : ''), k: x.k, q: x.q, v: x.v, u: x.u, got: isGot(id, x) }
        ;(EN[p] = EN[p] || []).push({ ...e, for: dishNames(l, x.k) })
      }
    }
  }
  // '3 צרורות (כ-150 גרם)': a pack is also shown by weight
  function qty(k, v, u) {
    const i = I[k],
      t = num(v) + ' ' + unit(num(v), u)
    if (!u || [G, K, M, L, "יח'"].includes(u) || i.b === 'u') return [G, K, M, L].includes(u) ? amt(v, u) : t.trim()
    const b = toB(v, u === i.sn ? '' : u, i)
    return b ? t + ' (כ-' + amt(Math.round(b), i.b === 'g' ? G : M) + ')' : t
  }
  const lacking = (id) => (EN[id] || []).filter((e) => e.v && !e.got)
  function lackText(id) {
    const a = lacking(id)
    if (!a.length) return ''
    if (a.every((e) => e.u === a[0].u))
      return qty(
        a[0].k,
        a.reduce((s, e) => s + e.v, 0),
        a[0].u,
      )
    const i = I[a[0].k],
      b = a.reduce((s, e) => s + (toB(e.v, e.u === i.sn ? '' : e.u, i) || 0), 0)
    return nice(b, i.b)
  }
  const needText = (e) =>
    e.n +
    ': צריך ' +
    need1(e.q, I[e.k].b) +
    (e.got ? ', נקנה' : e.v ? ', לקנות ' + qty(e.k, e.v, e.u) : ', יש מספיק') +
    (e.for.length ? '. ל: ' + names(e.for) : '')
  const secs = {}
  function sec(c) {
    if (secs[c]) return secs[c]
    const s = (secs[c] = { fr: FC.some(([, n]) => n === c) }),
      e = (s.e = el('section')),
      h = el('div')
    e.id = 'sec-' + Object.keys(secs).length
    h.append(el('h2', '', c), (s.cnt = el('span')))
    e.append(h, (s.ul = el('ul')))
    $('list').append(e)
    s.a = el('a')
    s.a.href = '#' + e.id
    s.a.append(c + ' ', (s.nb = el('b')))
    $('nav').append(s.a)
    return s
  }
  D.cats.forEach(sec)
  FC.forEach(([, n]) => sec(n))
  function row(id) {
    const li = el('li'),
      r = (R[id] = { li })
    const d = el('div')
    d.append((r.n = el('div', 'n')), (r.a = el('div', 'a')))
    const s = el('div', 's')
    r.y = el('button', 'by', 'יש')
    r.o = el('button', 'bn', 'אין')
    s.append(r.y, r.o)
    r.w = el('div', 'w all')
    r.d = el('div', 'evs all')
    const m = el('div', 'am all')
    r.i = el('input')
    r.i.type = 'number'
    r.i.inputMode = 'decimal'
    r.i.min = 0
    r.i.step = 'any'
    r.i.id = 'amt-' + id
    r.u = el('span')
    r.f = el('button', 'fill', 'השלמתי')
    r.e = el('button', 'e', 'עריכה')
    m.append(r.i, r.u, r.f, r.e)
    li.append(d, s, r.d, r.w, m)
    r.y.onclick = () => {
      const x = P[id]
      if (x.h === 'y' || (isN(x.h) && x.h > 0)) return
      set(id, { h: x.l || x.t || 'y' }, 'יש')
    }
    r.o.onclick = () => {
      const x = P[id]
      if (x.h !== 0) set(id, isN(x.h) ? { h: 0, l: x.h } : { h: 0 }, 'נגמר')
    }
    r.f.onclick = () => set(id, { h: P[id].t }, 'הושלם')
    r.e.onclick = () => open(id)
    r.i.onchange = () => {
      const v = r.i.value.trim()
      if (v === '') {
        paint()
        return
      }
      const n = num(v)
      if (!(n >= 0)) {
        paint()
        return
      }
      const X = P[id],
        sm = { [K]: G, [L]: M }[X.u]
      if (sm && n >= 50 && n > 10 * (X.t || 0)) {
        set(id, { h: n, u: sm, t: num(X.t * 1000) }, 'נרשם ' + amt(n, sm))
        return
      }
      const bg = { [G]: K, [M]: L }[X.u]
      if (X.fr && bg && n > 0 && n < 10 && !X.t) {
        set(id, { h: n, u: bg }, 'נרשם ' + amt(n, bg))
        return
      }
      if (n !== P[id].h) set(id, { h: n }, n ? amt(n, P[id].u) : 'נגמר')
    }
    r.i.onkeydown = (e) => {
      if (e.key === 'Enter') r.i.blur()
    }
    return r
  }
  let ordered = false
  function sync() {
    build()
    for (const id in R)
      if (!P[id]) {
        R[id].li.remove()
        delete R[id]
      }
    eventNeeds()
    const ids = Object.keys(P)
    if (!ordered) ids.sort((a, b) => rank(P[a]) - rank(P[b]))
    for (const id of ids) {
      const r = R[id] || row(id),
        s = sec(P[id].c)
      if (r.li.parentNode !== s.ul || !ordered) s.ul.append(r.li)
    }
    paint()
    shop()
    recalcSoon()
  }
  const rank = (x) =>
    ({ yes: 0, low: 0, u: 1, no: 2 })[st(x)] * 2 +
    (x.fr ? (x.ex ? Date.parse(x.ex) / 1e13 : lacking(x.id).length ? 0.5 : 0.9) : x.b ? 0 : 1)
  function paint() {
    const q = norm($('q').value).split(/\s+/).filter(Boolean),
      t = { yes: 0, low: 0, no: 0, u: 0, z: 0 },
      C = {}
    let vis = 0,
      lackN = 0,
      noneN = 0
    for (const c in secs) C[c] = { v: 0, buy: 0, n: 0, in: 0 }
    for (const id in P) {
      const x = P[id],
        r = R[id],
        s = st(x)
      if (!r) continue
      const c = C[x.c],
        oth = !!x.fr !== (view === 'fresh')
      if (oth && !q.length) {
        r.li.hidden = true
        continue
      }
      const lack = x.fr ? lackText(id) : ''
      const miss = !!lack || ((s === 'no' || s === 'low') && (!x.fr || x.t > 0))
      if (!oth) {
        t[s === 'no' && !miss ? 'z' : s]++
        if (x.fr && miss) lackN++
        if (x.fr && s === 'no') noneN++
      }
      c.n++
      if (miss) c.buy++
      if (s === 'yes' || s === 'low') c.in++
      r.li.className = (x.b ? 'b ' : '') + (x.fr ? 'fr ' : '') + (s === 'u' ? '' : s)
      r.n.textContent = x.n
      if (x.b) r.n.append(el('em', '', 'בסיס'))
      r.a.textContent = x.fr
        ? (s === 'no' ? 'אין במלאי' : s === 'u' ? 'לא סומן' : x.h === 'y' ? 'יש, בלי כמות' : 'יש ' + amt(x.h, x.u)) +
          (lack ? '. חסר לאירועים: ' + lack : x.t && miss ? '. חסר: ' + need(x) : EN[id] ? '. יש מספיק לאירועים' : '')
        : s === 'no'
          ? x.t
            ? 'לקנות ' + need(x)
            : 'נגמר'
          : s === 'low'
            ? 'להשלים עוד ' + need(x)
            : s === 'u'
              ? 'לא סומן'
              : x.h === 'y'
                ? 'במלאי'
                : ''
      r.a.hidden = !r.a.textContent
      r.d.textContent = ''
      for (const e of x.fr ? EN[id] || [] : lacking(id)) r.d.append(el('div', '', needText(e)))
      r.d.hidden = !r.d.childElementCount
      r.w.textContent = [
        x.w,
        x.fr && FW[id],
        x.k,
        x.fr && x.bd && s !== 'no' && 'נקנה ' + dm(x.bd),
        x.fr && x.ex && s !== 'no' && exT(x.ex),
      ]
        .filter(Boolean)
        .join(' · ')
      r.w.hidden = !r.w.textContent
      r.li.classList.toggle('soon', !!(x.fr && x.ex && s !== 'no' && days(x.ex) <= 1))
      r.y.setAttribute('aria-pressed', s === 'yes' || s === 'low')
      r.o.setAttribute('aria-pressed', s === 'no')
      r.y.setAttribute('aria-label', x.n + ': יש')
      r.o.setAttribute('aria-label', x.n + ': אין')
      if (document.activeElement !== r.i) {
        r.i.value = isN(x.h) ? x.h : ''
        r.i.placeholder = x.h === 'y' ? 'יש' : '?'
      }
      r.i.setAttribute('aria-label', 'כמה יש: ' + x.n)
      r.u.textContent = unit(x.h, x.u) + (x.t && s !== 'no' && s !== 'low' ? '' : x.t ? ' מתוך ' + amt(x.t, x.u) : '')
      r.f.hidden = s !== 'low'
      r.e.setAttribute('aria-label', 'עריכה: ' + x.n)
      const hay = q.length
          ? norm(x.n + ' ' + x.w + ' ' + ((x.fr && FW[id]) || '') + ' ' + r.d.textContent + ' ' + x.c)
          : '',
        ok = q.length
          ? q.every((k) => hay.includes(k))
          : (hold[id] ||
              f === 'all' ||
              (f === 'u' && s === 'u') ||
              (f === 'have' && (s === 'yes' || s === 'low')) ||
              (f === 'buy' && miss)) &&
            (!base || x.b)
      r.li.hidden = !ok
      if (ok) {
        c.v++
        vis++
      }
    }
    for (const c in secs) {
      const s = secs[c],
        k = C[c]
      s.e.hidden = s.a.hidden = !k.v
      s.cnt.textContent =
        k.in + ' במלאי מתוך ' + k.n + (s.fr ? (k.buy ? ', ' + k.buy + ' חסרים' : ', לא חסר כלום') : '')
      s.nb.textContent = f === 'have' ? k.v : k.buy || ''
      s.a.className = f === 'have' || !k.buy ? 'ok' : ''
    }
    $('none').hidden = vis > 0
    const N = t.yes + t.low + t.no + t.u + t.z
    const fr = view === 'fresh'
    $('cld').hidden = fr && !t.low
    $('copy').hidden = fr && !lackN
    $('bar').hidden = view === 'fresh'
    if (view === 'fresh' && !vis && !q.length)
      $('none').textContent =
        f === 'have'
          ? 'אין כרגע טריים במלאי. כל המוצרים נמצאים תחת ״הכול״.'
          : f === 'buy'
            ? 'לא חסר כלום לאירועים הקרובים.'
            : 'אין כאן מוצרים.'
    else $('none').textContent = 'לא נמצא מוצר כזה. אפשר להוסיף אותו בכפתור למעלה.'
    $('part').hidden = q.length > 0 || vis === N
    $('pt').textContent = 'מוצגים ' + vis + ' מתוך ' + N + ' מוצרים.'
    $('cy').textContent = t.yes + t.low
    $('cl').textContent = t.low
    $('cm').textContent = fr ? lackN : t.no
    $('lm').textContent = fr ? 'חסרים לאירועים' : 'חסרים'
    $('cu').textContent = fr ? noneN : t.u
    $('lu').textContent = fr ? 'לא במלאי' : 'לבדוק'
    $('cud').hidden = !(fr ? noneN : t.u)
    const n = t.yes + t.low + t.no + t.u || 1
    $('b1').style.width = (100 * t.yes) / n + '%'
    $('b2').style.width = (100 * t.low) / n + '%'
    for (const b of $('f').children) b.setAttribute('aria-pressed', b.dataset.f === f)
    $('base').setAttribute('aria-pressed', base)
  }
  const say = (x) => ($('msg').textContent = x),
    OK = 'כל שינוי נשמר לבד, בטלפון ובמחשב.'
  function toast(x, u) {
    $('tt').textContent = x
    undo = u || null
    $('tu').hidden = !u
    $('toast').hidden = false
    clearTimeout(tm)
    tm = setTimeout(() => ($('toast').hidden = true), 6000)
  }
  const pack = (x) => {
    const v = { ...x }
    delete v.id
    return v
  }
  // writes: in order per document, at most 4 at once, and up to 3 tries each
  let act = 0,
    wait = 0
  const line = [],
    nap = (n) => new Promise((r) => setTimeout(r, n))
  let syT = 0
  const syncSoon = () => {
    if (!syT)
      syT = setTimeout(() => {
        syT = 0
        sync()
      }, 40)
  }
  async function put1(p, v) {
    if (act >= 4) await new Promise((r) => line.push(r))
    else act++
    try {
      for (let n = 0; ; n++)
        try {
          return await db.set(p, v)
        } catch (e) {
          if (n > 1) throw e
          await nap(400 * (n + 1))
        }
    } finally {
      const x = line.shift()
      if (x) x()
      else act--
    }
  }
  function write(p, v) {
    wait++
    if (wait > 3) say('שומר את השינויים, לא לסגור את העמוד…')
    const r = (chain[p] || Promise.resolve()).then(() => put1(p, v))
    chain[p] = r.catch(() => {})
    const done = () => {
      if (!--wait) say(OK)
    }
    r.then(done, done)
    return r
  }
  function save(id, v, lazy) {
    if (!db) {
      toast(ready ? 'אין חיבור לשמירה. השינוי לא נשמר.' : 'עוד רגע, המלאי נטען.')
      sync()
      return false
    }
    pend[id] = v
    if (lazy) {
      build()
      syncSoon()
    } else sync()
    write('stock/' + id, v)
      .then(() => {
        S[id] = v
        if (pend[id] === v) delete pend[id]
        syncSoon()
      })
      .catch(() => {
        if (pend[id] === v) delete pend[id]
        sync()
        toast('השינוי לא נשמר. לנסות שוב.')
      })
    return true
  }
  // a changed row stays in view until the filter is touched
  function set(id, ch, word) {
    const was = pack(P[id])
    if (was.fr && was.h === 0 && ch.h) ch = { bd: '', ex: '', ...ch }
    hold[id] = 1
    if (save(id, { ...was, ...ch })) toast(P[id].n + ': ' + word, () => save(id, was))
  }
  $('tu').onclick = () => {
    $('toast').hidden = true
    undo && undo()
  }
  const free = () => {
    hold = {}
  }
  $('f').onclick = (e) => {
    const b = e.target.closest('button')
    if (b) {
      f = b.dataset.f
      $('q').value = ''
      free()
      paint()
    }
  }
  $('showall').onclick = () => {
    f = 'all'
    base = false
    free()
    paint()
  }
  $('base').onclick = () => {
    base = !base
    $('q').value = ''
    free()
    paint()
  }
  $('q').oninput = paint
  const fields = ['in', 'ih', 'iu', 'it', 'ic', 'nc', 'iw', 'ib', 'ibd', 'iex']
  let fm = false
  $('in').addEventListener('change', () => {
    if (cur || !fm) return
    const k = byName($('in').value)
    if (k) {
      $('ic').value = Z.cats[I[k].c]
      const u = freshD(k)
      if (![...$('iu').options].some((o) => o.value === u)) {
        const o = el('option', '', u)
        o.value = u
        $('iu').append(o)
      }
      $('iu').value = u
      $('iu').dataset.was = $('iu').value
      $('ncl').hidden = true
    }
  })
  function opts(s, l, v) {
    s.textContent = ''
    l.forEach(([a, b]) => {
      const o = el('option', '', b)
      o.value = a
      s.append(o)
    })
    s.value = v
  }
  function open(id, vals) {
    cur = id
    const x = id
      ? P[id]
      : {
          n: $('q').value.trim(),
          c: view === 'fresh' ? FC[2][1] : D.cats[0],
          h: '',
          u: G,
          t: 0,
          b: 0,
          w: '',
          ...(view === 'fresh' ? { fr: 1, bd: today() } : {}),
        }
    if (!x) return
    fm = !!x.fr
    document.querySelectorAll('[data-fr]').forEach((e) => (e.hidden = !fm))
    $('chk').hidden = fm
    $('ibd').value = x.bd || ''
    $('iex').value = x.ex || ''
    $('fl').textContent = ''
    if (fm && !id)
      for (const k in I)
        if (I[k].p?.[0]?.[0] === 'f') {
          const o = el('option')
          o.value = I[k].n
          $('fl').append(o)
        }
    $('dt').textContent = id ? 'עריכת מוצר' : 'מוצר חדש'
    $('in').value = x.n
    $('ih').value = isN(x.h) ? x.h : ''
    $('ih').placeholder = x.h === 'y' ? 'יש, בלי כמות' : ''
    $('it').value = x.t || ''
    $('iw').value = x.w
    $('ib').checked = !!x.b
    $('nc').value = ''
    const us = [
      ...(fm ? [...UNITS, 'צרורות', 'ראשים', 'גביעים', 'כיכרות'].filter((z, i, a) => a.indexOf(z) === i) : UNITS),
      ...(!x.u || UNITS.includes(x.u) || (fm && ['צרורות', 'ראשים', 'גביעים', 'כיכרות'].includes(x.u)) ? [] : [x.u]),
    ]
    opts($('iu'), [...(x.u ? [] : [['', 'בלי יחידה']]), ...us.map((u) => [u, u])], x.u)
    opts(
      $('ic'),
      [
        ...Object.keys(secs)
          .filter((c) => secs[c].fr === fm || c === x.c)
          .map((c) => [c, c]),
        ['+', 'מחלקה חדשה…'],
      ],
      x.c,
    )
    if (vals) fields.forEach((k, i) => (k === 'ib' ? ($(k).checked = vals[i]) : ($(k).value = vals[i])))
    $('iu').dataset.was = $('iu').value
    $('ncl').hidden = $('ic').value !== '+'
    $('del').hidden = !id
    $('dlg').showModal()
  }
  $('new').onclick = () => open(null)
  $('cancel').onclick = () => $('dlg').close()
  $('dlg').onclose = () => {
    cur = null
  }
  $('ic').onchange = () => {
    $('ncl').hidden = $('ic').value !== '+'
    if (!$('ncl').hidden) $('nc').focus()
  }
  $('iu').onchange = () => {
    const a = $('iu').dataset.was,
      b = $('iu').value,
      k = (a === K && b === G) || (a === L && b === M) ? 1000 : (a === G && b === K) || (a === M && b === L) ? 0.001 : 1
    if (cur && k !== 1) for (const i of ['ih', 'it']) if ($(i).value) $(i).value = num($(i).value * k)
    $('iu').dataset.was = b
  }
  $('form').onsubmit = (e) => {
    e.preventDefault()
    const n = $('in').value.trim()
    if (!n) return
    const old = cur ? pack(P[cur]) : null
    let c = $('ic').value
    if (c === '+') c = $('nc').value.trim()
    if (!c) {
      $('nc').focus()
      return
    }
    const hv = $('ih').value.trim(),
      h = hv !== '' ? num(hv) : old ? (isN(old.h) ? 'y' : old.h) : 'y',
      fk = !cur && fm && byName(n),
      fi = fk && (!P[fid(fk)] || !P[fid(fk)].h) ? fid(fk) : null,
      fo = fi && P[fi] ? pack(P[fi]) : null,
      id = cur || fi || 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5)
    const v = {
      ...(old || fo || { k: '', del: false }),
      n,
      c,
      h,
      u: $('iu').value,
      t: num($('it').value || 0),
      w: $('iw').value.trim(),
      b: $('ib').checked ? 1 : 0,
      ...(fm ? { fr: 1, bd: $('ibd').value, ex: $('iex').value } : {}),
    }
    const dup = !cur && Object.values(P).find((x) => x.n === n && x.id !== fi)
    if (dup) {
      $('dlg').close()
      toast(n + ' כבר קיים במלאי')
      open(dup.id)
      return
    }
    hold[id] = 1
    if (save(id, v)) {
      $('dlg').close()
      if (!old) {
        $('q').value = ''
        if (base && !v.b) base = false
        paint()
        R[id].li.scrollIntoView({ block: 'center' })
      }
      toast(
        old ? n + ' עודכן' : n + (fm ? ' נוסף לטריים' : ' נוסף למזווה'),
        old ? () => save(id, old) : () => save(id, fo || { ...v, del: true }),
      )
    }
  }
  $('del').onclick = () => {
    const id = cur,
      was = pack(P[id])
    if (save(id, { ...was, del: true })) {
      $('dlg').close()
      toast(was.n + ' נמחק', () => save(id, was))
    }
  }
  $('copy').onclick = () => {
    const x = Object.keys(secs)
      .map((c) => {
        const r = Object.values(P).filter(
          (i) =>
            i.c === c &&
            !!i.fr === (view === 'fresh') &&
            (!base || i.b) &&
            (i.fr ? lacking(i.id).length || (i.t && ['no', 'low'].includes(st(i))) : ['no', 'low'].includes(st(i))),
        )
        return r.length
          ? c +
              '\n' +
              r
                .map((i) => '- ' + i.n + (i.fr && lackText(i.id) ? ', ' + lackText(i.id) : i.t ? ', ' + need(i) : ''))
                .join('\n')
          : ''
      })
      .filter(Boolean)
      .join('\n\n')
    navigator.clipboard.writeText(x).then(
      () => toast(base ? 'רשימת הבסיס לקנייה הועתקה' : 'רשימת הקניות הועתקה'),
      () => toast('ההעתקה נחסמה בדפדפן הזה.'),
    )
  }
  // ---- shopping lists by event or menu ----
  // lists/<id> = {n,d,g,sel:{recipe id:portions|0 (=g)},skip:[recipe ids already made],at,lines:[{k,n,c,q,v,u,p,use}],got:{k:1}}
  // q: need, base units (g/ml/pieces). v,u: what to buy. p: pantry id that gets the purchase. use: {pantry id: amount taken from stock}.
  // A pantry line counts as bought when its product carries a receipt: stock/<p>.rc[list id]=[amount,unit,was unchecked]. That keeps the tick and the amount in one write.
  let lid = null,
    late2 = false,
    dr = null,
    sig0 = ''
  for (const [k, b] of [
    ['חלמון', 'ביצים'],
    ['חלבון', 'ביצים'],
  ])
    I[k] = { n: b, b: 'u', s: 1, c: 'מח' }
  const lists = () => {
    const o = { ...LS, ...lp }
    for (const k in o) if (!o[k] || o[k].del) delete o[k]
    return o
  }
  const isPast = (l) => {
    const d = dateOf(l)
    return !!d && iso(d) < today()
  }
  // nearest event first, lists without a date after them, past events last
  const byDate = (o) => {
    const key = (l) => (isPast(l) ? 3e15 - +dateOf(l) : dateOf(l) ? +dateOf(l) : 2e15 - l.at)
    return Object.keys(o).sort((a, b) => key(o[a]) - key(o[b]))
  }
  const evOf = (l) => Z.ev.find((e) => e.id === l.ev || (l.sel && e.sel.length === 1 && e.sel[0] in l.sel))
  const selOf = (e) => Object.fromEntries(e.sel.map((i) => [i, e.por?.[i] || 0]))
  const nice = (v, b) =>
    b === 'u' ? +(+v).toFixed(1) + ' ' + (v === 1 ? 'יחידה' : "יח'") : amt(Math.round(v), b === 'g' ? G : M)
  // a needed amount, rounded the way a cook reads it
  const need1 = (v, b) => (b === 'u' ? nice(Math.max(1, Math.ceil(v - 0.05)), b) : nice(rnd(v), b))
  // amount in unit u -> base units of ingredient i, and back
  const toB = (v, u, i) => {
    const g = u === K ? v * 1000 : u === G ? v : null,
      m = u === L ? v * 1000 : u === M ? v : null,
      d = i.d || 1
    if (i.b === 'u') return g != null || m != null ? null : v * (u === "יח'" || !u ? 1 : i.s)
    if (g == null && m == null) return v * i.s
    return i.b === 'g' ? (g != null ? g : m * d) : m != null ? m : g / d
  }
  const fromB = (b, u, i) => {
    const one = toB(1, u, i)
    return one ? b / one : null
  }
  function expand(id, f, need, skip, depth = 0) {
    const r = Y[id]
    if (!r || depth > 6) return
    for (const [k, q] of r.i) {
      if (k[0] === '@') {
        if (!skip.includes(k)) expand(k, (q * f) / Y[k].y, need, skip, depth + 1)
      } else need[k] = (need[k] || 0) + q * f
    }
  }
  function subs(sel) {
    const s = new Set(),
      go = (id) =>
        Y[id].i.forEach(([k]) => {
          if (k[0] === '@' && !s.has(k)) {
            s.add(k)
            go(k)
          }
        })
    sel.forEach(go)
    return [...s]
  }
  function pool(but) {
    const o = {}
    for (const id in P) o[id] = P[id].h
    const base = {}
    for (const k in I)
      for (const p of I[k].p || []) if (P[p] && !(p in base)) base[p] = isN(o[p]) ? toB(o[p], P[p].u, I[k]) || 0 : o[p]
    const L0 = lists()
    for (const l in L0)
      if (l !== but)
        for (const x of L0[l].lines || []) {
          let u = 0
          for (const p in x.use || {}) {
            u += x.use[p]
            if (isN(base[p])) base[p] -= x.use[p]
          }
          if (x.p && P[x.p]?.rc?.[l] && isN(base[x.p])) base[x.p] -= Math.max(0, x.q - u)
        }
    for (const p in base) if (isN(base[p])) base[p] = Math.max(0, base[p])
    return base
  }
  function toBuy(k, short) {
    const i = I[k],
      p = (i.p || []).find((x) => P[x] || x[0] === 'f') || null,
      pu = p && P[p] && P[p].h !== 0 ? P[p].u : p && p[0] !== 'f' && P[p] ? P[p].u : null,
      s = i.s || 1,
      b = Math.ceil(num(short) / s - 1e-6) * s
    if (p && pu && ![G, K, L, M].includes(pu))
      return { p, v: Math.max(1, Math.ceil(num(fromB(short, pu, i)) - 1e-6)), u: pu }
    if (i.sn) return { p, v: Math.max(1, Math.ceil(short / s - 0.05)), u: i.sn }
    if (i.b === 'u') return { p, v: pu && pu !== "יח'" ? b / s : Math.max(1, Math.ceil(short - 0.05)), u: pu || "יח'" }
    return b >= 1000 ? { p, v: num(b / 1000), u: i.b === 'g' ? K : L } : { p, v: b, u: i.b === 'g' ? G : M }
  }
  function compute(sel, g, skip, but) {
    const need = {}
    for (const id in sel) expand(id, (sel[id] || g) / Y[id].s, need, skip)
    const e = (need['ביצים'] || 0) + Math.max(need['חלמון'] || 0, need['חלבון'] || 0)
    delete need['חלמון']
    delete need['חלבון']
    if (e) need['ביצים'] = Math.ceil(e - 0.05)
    const B0 = pool(but),
      use = {},
      left = { ...need },
      free0 = {},
      ks = Object.keys(need)
    ks.forEach((k) => (use[k] = {}))
    for (let n = 0; n < 2; n++)
      for (const k of ks) {
        const p = (I[k].p || [])[n]
        if (!p || !P[p] || left[k] <= 0) continue
        const a = B0[p]
        if (a === 'y') {
          free0[k] = 1
          left[k] = 0
        } else if (isN(a) && a > 0) {
          const t = Math.min(a, left[k])
          B0[p] -= t
          left[k] -= t
          use[k][p] = num(t)
        }
      }
    return ks.map((k) => {
      const i = I[k],
        q = num(need[k]),
        x = { k, n: i.n, c: i.c, q, use: use[k] }
      if (free0[k]) return { ...x, v: 0, u: '', p: null, y: 1 }
      if (left[k] <= q * 0.02) return { ...x, v: 0, u: '', p: (i.p || []).find((z) => P[z]) || null }
      const chk = (i.p || []).some((z) => P[z] && P[z].h === '')
      return { ...x, ...toBuy(k, left[k]), ...(chk ? { chk: 1 } : {}) }
    })
  }
  const T = (x) => x.p && (P[x.p] || (x.p[0] === 'f' ? fresh0(x.k) : null))
  const isGot = (l, x) => (T(x) ? !!P[x.p]?.rc?.[l] : !!lists()[l]?.got?.[x.k])
  function putList(id, v) {
    if (!db) {
      toast(ready ? 'אין חיבור לשמירה. השינוי לא נשמר.' : 'עוד רגע, המלאי נטען.')
      return false
    }
    lp[id] = v
    write('lists/' + id, v)
      .then(() => {
        LS[id] = v
        if (lp[id] === v) delete lp[id]
        shop()
      })
      .catch(() => {
        if (lp[id] === v) delete lp[id]
        shop()
        toast('השינוי לא נשמר. לנסות שוב.')
      })
    shop()
    return true
  }
  // Open lists follow the stock: what is not bought yet is worked out again after every change.
  // Bought lines and amounts typed by hand (m:1) stay as they are.
  let rcT = 0
  const recalcSoon = () => {
    clearTimeout(rcT)
    rcT = setTimeout(recalc, 1200)
  }
  const lineSig = (x) =>
    JSON.stringify([
      x.k,
      x.n,
      x.q,
      x.v,
      x.u,
      x.p || null,
      x.y || 0,
      x.chk || 0,
      Object.entries(x.use || {}).sort((a, b) => a[0].localeCompare(b[0])),
    ])
  const listSig = (a) =>
    a
      .map(lineSig)
      .sort((x, y) => x.localeCompare(y))
      .join()
  function recalc() {
    if (!db) return
    if (wait || Object.keys(pend).length) return recalcSoon()
    const o = lists()
    for (const id of byDate(o)) {
      const l = o[id]
      if (isPast(l) || !l.sel || Object.keys(l.sel).some((r) => !Y[r])) continue
      const keep = {}
      for (const x of l.lines) if (x.m || (x.v && isGot(id, x))) keep[x.k] = x
      const lines = compute(l.sel, l.g, l.skip || [], id).map((x) => keep[x.k] || x)
      for (const k in keep) if (!lines.includes(keep[k])) lines.push(keep[k])
      if (listSig(lines) === listSig(l.lines)) continue
      putList(id, { ...l, lines })
      syncSoon()
      return // the next one is worked out after this one is saved, because lists share the stock
    }
  }
  // Closed events come ready: their list is made once. A deleted list stays deleted.
  function readyEvents() {
    for (const e of Z.ev) {
      if (!e.auto || isPast(e)) continue
      const has = Object.entries(LS).some(
        ([id, l]) => id === 'ev-' + e.id || l.ev === e.id || (e.sel.length === 1 && l.sel && e.sel[0] in l.sel),
      )
      if (has) continue
      const sel = selOf(e)
      putList('ev-' + e.id, {
        n: e.n,
        d: e.d,
        g: e.g,
        sel,
        skip: [],
        at: Date.now(),
        lines: compute(sel, e.g, [], null),
        got: {},
        ev: e.id,
      })
    }
  }
  // put a purchase into stock, or take it back out
  function tick(l, xs, on) {
    let ok = true
    const got = { ...(lists()[l].got || {}) }
    let ch = false
    for (const x of xs) {
      if (isGot(l, x) === on) continue
      const t = T(x)
      if (!t) {
        if (on) got[x.k] = 1
        else delete got[x.k]
        ch = true
        continue
      }
      const v = pack(t),
        rc = { ...(v.rc || {}) },
        i = I[x.k]
      if (on) {
        const b = toB(x.v, x.u === i.sn ? '' : x.u, i),
          nu = !P[x.p]
        if (v.fr) {
          v.bd = today()
          if (!v.h) {
            v.ex = ''
            v.u = x.u === i.sn ? freshU(i, b) : x.u
          }
        } else if (!v.u) v.u = x.u
        const a = x.u === v.u ? x.v : fromB(b, v.u, i)
        if (a == null || v.h === 'y') rc[l] = [0, v.u]
        else {
          rc[l] = [num(a), v.u, nu ? 2 : v.h === '' ? 1 : 0]
          v.h = num((isN(v.h) ? v.h : 0) + a)
        }
      } else {
        const [a, u, was] = rc[l]
        delete rc[l]
        if (a && isN(v.h)) {
          const back = u === v.u ? a : fromB(toB(a, u, i), v.u, i) || 0
          v.h = Math.max(0, num(v.h - back))
          if (was === 1 && !v.h) v.h = ''
          if (was === 2 && !v.h) v.del = true
        }
      }
      v.rc = rc
      ok = save(x.p, v, true) && ok
    }
    if (ch) ok = putList(l, { ...lists()[l], got }) && ok
    return ok
  }
  const btn = (t, c, f) => {
    const b = el('button', c, t)
    b.type = 'button'
    b.onclick = f
    return b
  }
  function go(v, id) {
    if (v === 'lists' || v === 'prep') from = v
    edt = null
    if (isS(v) && v !== view) {
      f = 'all'
      base = false
      $('q').value = ''
      free()
    }
    view = v
    lid = id || null
    try {
      sessionStorage.setItem('pantry-tab', v === 'new' ? from : v)
      sessionStorage.setItem('pantry-list', lid || '')
    } catch {
      // private mode: the tab is simply not remembered
    }
    tabs()
    if (isS()) paint()
    shop()
    scrollTo(0, 0)
  }
  function tabs() {
    const s = isS()
    for (const b of $('tabs').children) b.setAttribute('aria-pressed', b.dataset.v === (view === 'new' ? from : view))
    document.querySelectorAll('[data-stock]').forEach((e) => (e.hidden = !s))
    $('shopv').hidden = s
    $('h1').textContent =
      view === 'stock'
        ? 'המזווה שלי'
        : view === 'fresh'
          ? 'טריים'
          : (view === 'new' ? from : view) === 'prep'
            ? 'הכנות'
            : 'רשימות קניות'
    $('base').hidden = $('fpan').hidden = view !== 'stock'
    $('ffr').hidden = view !== 'fresh'
  }
  $('tabs').onclick = (e) => {
    const b = e.target.closest('button')
    if (b) go(b.dataset.v)
  }
  const opn = new Set()
  function shop() {
    const v = $('shopv')
    if (isS()) return
    if (view === 'new') {
      if (!v.querySelector('#bld')) builder()
      return
    }
    if (v.contains(document.activeElement) && /INPUT|SELECT/.test(document.activeElement.tagName)) {
      late2 = true
      return
    }
    late2 = false
    // redraw only when something shown has changed, so a save that lands mid-tap never swaps the button under the finger
    const O = lists(),
      cur = lid && O[lid],
      sig = JSON.stringify([
        view,
        lid,
        ready,
        ...(view === 'prep' ? [edt, OWN] : []),
        cur
          ? [cur, cur.lines.map((x) => isGot(lid, x))]
          : Object.keys(O).map((k) => [k, O[k].n, O[k].lines.map((x) => isGot(k, x))]),
      ])
    if (sig === sig0 && v.childElementCount) return
    sig0 = sig
    const y = v.dataset.at === view + (lid || '') && scrollY
    v.dataset.at = view + (lid || '')
    v.textContent = ''
    if (view === 'prep') prep(v)
    else if (lid && lists()[lid]) one(v, lid)
    else index(v)
    if (y) scrollTo(0, y)
  }
  $('shopv').addEventListener('focusout', () =>
    setTimeout(() => {
      if (late2) shop()
    }, 0),
  )
  function index(v) {
    const o = lists(),
      ids = byDate(o)
    const top = el('div', 'lead')
    top.append(
      el('p', '', 'בוחרים אירוע או מרכיבים תפריט, והאתר מחשב מה צריך, מוריד את מה שכבר במלאי ומכין רשימה.'),
      btn('רשימה חדשה', 'go', () => {
        dr = null
        v.textContent = ''
        go('new')
      }),
    )
    v.append(top)
    if (!ready) {
      v.append(el('p', 'empty', 'טוען את הרשימות…'))
      return
    }
    if (!ids.length) v.append(el('p', 'empty', 'אין עדיין רשימות.'))
    const u = el('div', 'ls')
    for (const id of ids) {
      const l = o[id],
        b = l.lines.filter((x) => x.v),
        n = b.filter((x) => isGot(id, x)).length,
        c = btn('', 'lc', () => go('lists', id))
      c.append(
        el('b', '', l.n),
        el('span', '', [l.d, l.g + ' סועדים'].filter(Boolean).join(' · ')),
        el('span', n === b.length ? 'dn' : '', n === b.length ? 'הכול נקנה' : n + ' מתוך ' + b.length + ' נקנו'),
      )
      u.append(c)
    }
    v.append(u)
  }
  function one(v, id) {
    const l = lists()[id],
      buy = l.lines.filter((x) => x.v),
      left = buy.filter((x) => !isGot(id, x)),
      have = l.lines.filter((x) => !x.v)
    const h = el('div', 'lh')
    h.append(
      btn('כל הרשימות', 'back', () => go('lists')),
      el('h2', '', l.n),
      el(
        'p',
        'sub',
        [l.d, l.g + ' סועדים', buy.length - left.length + ' מתוך ' + buy.length + ' נקנו'].filter(Boolean).join(' · '),
      ),
    )
    const a = el('div', 'la')
    if (left.length)
      a.append(
        btn('קניתי הכול', 'go', () => {
          const xs = left.slice()
          if (tick(id, xs, true)) toast('סומנו ' + xs.length + ' פריטים, והמלאי עודכן', () => tick(id, xs, false))
        }),
      )
    else a.append(el('span', 'alld', 'הכול נקנה, והמלאי מעודכן'))
    a.append(
      btn('העתקה', '', () => {
        const t =
          l.n +
          '\n\n' +
          Object.keys(Z.cats)
            .map((c) => {
              const r = left.filter((x) => x.c === c)
              return r.length
                ? Z.cats[c] +
                    '\n' +
                    r.map((x) => '- ' + x.n + (x.k ? ', ' + num(x.v) + ' ' + unit(x.v, x.u) : '')).join('\n')
                : ''
            })
            .filter(Boolean)
            .join('\n\n')
        navigator.clipboard.writeText(t).then(
          () => toast('הרשימה הועתקה'),
          () => toast('ההעתקה נחסמה בדפדפן הזה.'),
        )
      }),
    )
    a.append(btn('לרשימת ההכנות', '', () => go('prep', id)))
    a.append(
      btn('שינוי התפריט', '', () => {
        dr = { id, n: l.n, d: l.d || '', g: l.g, sel: { ...l.sel }, skip: [...(l.skip || [])] }
        $('shopv').textContent = ''
        go('new')
      }),
    )
    a.append(
      btn('מחיקה', 'x', () => {
        const was = l
        if (putList(id, { ...l, del: true })) {
          go('lists')
          toast('הרשימה נמחקה. המלאי לא השתנה.', () => {
            putList(id, was)
          })
        }
      }),
    )
    h.append(a)
    if (evOf(l)) h.append(el('p', 'note', evOf(l).t))
    v.append(h)
    for (const c in Z.cats) {
      const r = buy.filter((x) => x.c === c)
      if (!r.length) continue
      const s = el('section'),
        t = el('div')
      t.append(
        el('h2', '', Z.cats[c]),
        el('span', '', c === 'מז' || c === 'מת' ? 'נכנס למזווה כשמסמנים' : 'נכנס לטריים כשמסמנים'),
      )
      s.append(t)
      const ul = el('ul', 'buy')
      for (const x of r) {
        const g = isGot(id, x),
          li = el('li', g ? 'got' : ''),
          k = btn(g ? '✓' : '', 'ck', () => {
            if (tick(id, [x], !g) && !g && T(x))
              toast(x.n + ': ' + num(x.v) + ' ' + unit(x.v, x.u) + ' נכנס למלאי', () => tick(id, [x], false))
          })
        k.setAttribute('role', 'checkbox')
        k.setAttribute('aria-checked', g)
        k.setAttribute('aria-label', 'נקנה: ' + x.n)
        const d = el('div'),
          had = Object.values(x.use || {}).reduce((p, q) => p + q, 0)
        d.append(
          el('div', 'n', x.n),
          el(
            'div',
            'a',
            x.q
              ? 'צריך ' +
                  need1(x.q, I[x.k].b) +
                  (had ? ', יש ' + nice(had, I[x.k].b) : '') +
                  (x.chk ? ', לבדוק אם יש בבית' : '')
              : '',
          ),
        )
        const u = I[x.k] ? names(dishNames(l, x.k)) : ''
        if (u) d.append(el('div', 'w', 'ל: ' + u))
        const m = el('div', 'bq'),
          i = el('input')
        i.type = 'number'
        i.inputMode = 'decimal'
        i.min = 0
        i.step = 'any'
        i.value = num(x.v)
        i.disabled = g
        i.setAttribute('aria-label', 'כמה קונים: ' + x.n)
        i.onchange = () => {
          const n = num(i.value)
          if (!(n > 0)) {
            i.value = num(x.v)
            return
          }
          const cur = lists()[id]
          putList(id, { ...cur, lines: cur.lines.map((z) => (z.k === x.k ? { ...z, v: n, m: 1 } : z)) })
        }
        i.onkeydown = (e) => {
          if (e.key === 'Enter') i.blur()
        }
        m.append(i, el('span', '', unit(x.v, x.u)))
        li.append(k, d, m)
        ul.append(li)
      }
      s.append(ul)
      v.append(s)
    }
    if (have.length) {
      const d = el('details', 'hv')
      d.open = opn.has(id)
      d.ontoggle = () => (d.open ? opn.add(id) : opn.delete(id))
      d.append(el('summary', '', 'כבר יש במלאי, לא צריך לקנות (' + have.length + ')'))
      const ul = el('ul')
      for (const x of have) {
        const li = el('li'),
          t = el('div')
        t.append(
          el('div', 'n', x.n),
          el('div', 'a', 'צריך ' + need1(x.q, I[x.k].b) + (x.y ? ', יש בבית בלי כמות רשומה' : ', יש מספיק')),
        )
        li.append(
          t,
          btn('בכל זאת לקנות', '', () => {
            const cur = lists()[id]
            putList(id, {
              ...cur,
              lines: cur.lines.map((z) => (z.k === x.k ? { ...z, ...toBuy(x.k, x.q), use: {}, m: 1 } : z)),
            })
          }),
        )
        ul.append(li)
      }
      d.append(ul)
      v.append(d)
    }
    v.append(
      el(
        'p',
        'note',
        'הכמויות מחושבות מהמתכונים שלך. גודל מנה, משקל של יחידה ומנות בלי מתכון כתוב הם הערכה. האריזות מעוגלות כלפי מעלה, ואפשר לשנות כל כמות לפני שמסמנים.',
      ),
    )
  }
  function builder() {
    const v = $('shopv')
    v.textContent = ''
    if (!dr) dr = { id: null, n: '', d: '', g: 10, sel: {}, skip: [] }
    const w = el('div')
    w.id = 'bld'
    const h = el('div', 'lh')
    h.append(
      btn('כל הרשימות', 'back', () => go(from)),
      el('h2', '', dr.id ? 'שינוי התפריט' : 'רשימה חדשה'),
    )
    w.append(h)
    const tip = el('p', 'note'),
      nm = el('input'),
      gs = el('input')
    tip.hidden = true
    if (!dr.id) {
      w.append(el('h3', '', 'לפי אירוע'))
      const ev = el('div', 'ls')
      for (const e of Z.ev) {
        const c = btn('', 'lc', () => {
          dr = { id: null, n: e.n, d: e.d, g: e.g, sel: selOf(e), ev: e.id, skip: [] }
          nm.value = e.n
          gs.value = e.g
          tip.textContent = e.t
          tip.hidden = false
          ;[...ev.children].forEach((z) => z.classList.toggle('on', z === c))
          draw()
        })
        c.append(el('b', '', e.n), el('span', '', e.d + ' · ' + e.g + ' סועדים'))
        ev.append(c)
      }
      w.append(ev, tip)
    }
    w.append(el('h3', '', dr.id ? 'התפריט' : 'או תפריט משלך'))
    const ff = el('div', 'ff'),
      a = el('label', '', 'שם הרשימה'),
      b = el('label', '', 'כמה סועדים')
    nm.value = dr.n
    nm.maxLength = 60
    gs.type = 'number'
    gs.inputMode = 'numeric'
    gs.min = 1
    gs.value = dr.g
    a.append(nm)
    b.append(gs)
    ff.append(a, b)
    w.append(ff)
    nm.oninput = () => (dr.n = nm.value)
    gs.oninput = () => {
      dr.g = Math.max(1, Math.round(+gs.value) || 1)
      draw()
    }
    const sel = el('div', 'sel'),
      mk = el('div', 'mk'),
      q = el('input'),
      cat = el('div', 'cat')
    q.type = 'search'
    q.placeholder = 'חיפוש מנה או מתכון'
    q.setAttribute('aria-label', q.placeholder)
    w.append(sel, mk, el('h3', '', 'הוספת מנות ומתכונים'), q, cat)
    const bar = el('div', 'mkb'),
      mb = btn('יצירת הרשימה', 'go', make)
    bar.append(mb)
    w.append(bar)
    v.append(w)
    const grp = {}
    for (const id in Y) if (Y[id].g) (grp[Y[id].g] = grp[Y[id].g] || []).push(id)
    const ord = ['ראשונות', 'עיקריות', 'קינוחים'],
      gs2 = [...ord, ...Object.keys(grp).filter((x) => !ord.includes(x))],
      D2 = []
    for (const g of gs2) {
      const d = el('details')
      d.append(el('summary', '', g + (g === 'ראשונות' || g === 'עיקריות' ? '' : g === 'קינוחים' ? '' : ' (מתכונים)')))
      for (const id of grp[g]) {
        const b = btn('', 'pk', () => {
          if (id in dr.sel) delete dr.sel[id]
          else dr.sel[id] = 0
          draw()
        })
        b.append(el('i'), el('span', '', Y[id].n))
        b.dataset.id = id
        d.append(b)
      }
      cat.append(d)
      D2.push(d)
    }
    q.oninput = () => {
      const t = norm(q.value).split(/\s+/).filter(Boolean)
      D2.forEach((d) => {
        let n = 0
        d.querySelectorAll('.pk').forEach((b) => {
          const s = t.every((k) => norm(Y[b.dataset.id].n).includes(k))
          b.hidden = !s
          n += s
        })
        d.hidden = !n
        d.open = t.length > 0 && n > 0
      })
    }
    function draw() {
      const ids = Object.keys(dr.sel)
      sel.textContent = ''
      if (!ids.length) sel.append(el('p', 'empty', 'עוד לא נבחרו מנות.'))
      for (const id of ids) {
        const r = el('div', 'sr'),
          i = el('input')
        i.type = 'number'
        i.inputMode = 'numeric'
        i.min = 1
        i.value = dr.sel[id] || dr.g
        i.setAttribute('aria-label', 'כמה מנות: ' + Y[id].n)
        i.onchange = () => {
          const n = Math.round(+i.value)
          dr.sel[id] = n > 0 && n !== dr.g ? n : 0
          i.value = dr.sel[id] || dr.g
        }
        const n = el('div')
        n.append(el('span', '', Y[id].n))
        if (Y[id].e) n.append(el('em', '', 'כמות למנה: הערכה'))
        r.append(
          n,
          i,
          el('span', 'u', 'מנות'),
          btn('הסרה', 'x', () => {
            delete dr.sel[id]
            draw()
          }),
        )
        sel.append(r)
      }
      const ss = subs(ids)
      dr.skip = dr.skip.filter((x) => ss.includes(x))
      mk.textContent = ''
      if (ss.length) {
        mk.append(el('h3', '', 'מה כבר מוכן אצלך?'), el('p', 'note', 'סימון מוריד את המצרכים של אותו בסיס מהרשימה.'))
        const c = el('div', 'ch')
        for (const s of ss) {
          const b = btn(Y[s].n, '', () => {
            dr.skip = dr.skip.includes(s) ? dr.skip.filter((x) => x !== s) : [...dr.skip, s]
            b.setAttribute('aria-pressed', dr.skip.includes(s))
          })
          b.setAttribute('aria-pressed', dr.skip.includes(s))
          c.append(b)
        }
        mk.append(c)
      }
      cat.querySelectorAll('.pk').forEach((b) => b.setAttribute('aria-pressed', b.dataset.id in dr.sel))
      mb.disabled = !ids.length
      mb.textContent = ids.length
        ? 'יצירת הרשימה, ' + ids.length + (ids.length === 1 ? ' מנה' : ' מנות')
        : 'יצירת הרשימה'
    }
    function make() {
      if (!db) {
        toast(ready ? 'אין חיבור לשמירה. הרשימה לא נוצרה.' : 'עוד רגע, המלאי נטען.')
        return
      }
      const old = dr.id && lists()[dr.id],
        id = 'l' + Date.now().toString(36),
        lines = compute(dr.sel, dr.g, dr.skip, dr.id),
        got = {}
      if (old)
        for (const x of lines) if (!x.p && old.got?.[x.k] && old.lines.find((z) => z.k === x.k)?.v >= x.v) got[x.k] = 1
      const doc = {
        n: dr.n.trim() || 'תפריט ל-' + dr.g,
        d: dr.d,
        g: dr.g,
        sel: dr.sel,
        skip: dr.skip,
        at: Date.now(),
        lines,
        got,
        ...(dr.ev ? { ev: dr.ev } : {}),
        ...Object.fromEntries(['pd', 'ph', 'px', 'dt', 'ev'].filter((k) => old?.[k]).map((k) => [k, old[k]])),
      }
      if (!putList(id, doc)) return
      if (old) putList(dr.id, { ...old, del: true })
      dr = null
      v.textContent = ''
      go(from, id)
    }
    draw()
  }
  // ---- preps: catalog of everything that can be made ahead, and a prep list per event ----
  // The event prep list is worked out live from the menu in lists/<id>. Saved there: pd:{row key:1} done, ph:{row key:1} removed, px:[{i,n,r,w}] added, dt event date.
  // lists/preps = {own:{item id:{n,g,r,w}|{del:true}}} : Ben's own changes to the catalog. It has no "lines", so it is never shown as a shopping list.
  let OWN = {},
    from = 'lists',
    pq = '',
    edt = null
  const DAYS = [
      [7, 'שבוע לפני ויותר'],
      [3, '3 ימים לפני'],
      [2, 'יומיים לפני'],
      [1, 'יום לפני'],
      [0, 'ביום האירוע'],
      [-1, 'ממש לפני ההגשה'],
    ],
    DN = Object.fromEntries(DAYS)
  const PR = () => {
    const o = {}
    for (const id in Z.prep.i) {
      const w = OWN[id]
      if (!w?.del) o[id] = { ...Z.prep.i[id], ...(w ? { ...w, e: 0, o: 1 } : {}) }
    }
    for (const id in OWN) if (!Z.prep.i[id] && !OWN[id].del) o[id] = { ...OWN[id], o: 1 }
    return o
  }
  const short = (id) => {
    const n = Y[id].n
    return id[0] === '@' ? n : n.split(/[,:]/)[0]
  }
  const names = (a) => {
    const u = [...new Set(a)]
    return u.slice(0, 4).join(', ') + (u.length > 4 ? ' ועוד ' + (u.length - 4) : '')
  }
  function usedIn(x) {
    const a = []
    if (x.rec) {
      for (const r in Y) if (r !== 'x51' && Y[r].i.some(([k]) => k === x.rec)) a.push(short(r))
    }
    for (const [k] of x.cut || [])
      for (const r in Y) if (r !== 'x51' && Y[r].i.some(([q]) => q === k) && cutFor(k, r) === x.id) a.push(short(r))
    for (const d in x.co || {}) a.push(short(d))
    for (const [d] of x.do || []) if (d !== '*' && d !== '!x51') a.push(short(d))
    return names(a)
  }
  const CF = {}
  function cutFor(k, r) {
    const m =
      CF[k] ||
      (CF[k] = Object.entries(Z.prep.i)
        .filter(([, x]) => x.cut?.some((c) => c[0] === k))
        .map(([id, x]) => [id, x.cut.find((c) => c[0] === k)[1]]))
    return (m.find((x) => x[1].includes(r)) || m.find((x) => x[1][0] === '*') || [])[0]
  }
  const RI = {}
  for (const id in Z.prep.i) {
    Z.prep.i[id].id = id
    if (Z.prep.i[id].rec) RI[Z.prep.i[id].rec] = id
  }
  // how much to make, in words
  function amountOf(x, l, A) {
    if (x.a) return x.a
    if (x.y) {
      const s = l.sel[Z.prep.i[x.id]?.rec] // a recipe that is served as it is also has a number of portions
      return 'כ-' + amt(rnd(x.y), G) + (s === undefined ? '' : ', ' + (s || l.g) + ' מנות')
    }
    const ks = Object.keys(x.q)
    if (ks.length)
      return ks
        .map((k) => {
          const i = I[k] || I.ביצים
          return (ks.length > 1 ? i.n + ' ' : '') + need1(x.q[k], i.b)
        })
        .join(', ')
    if (x.pc) return nice(Math.ceil(x.pc - 0.05), 'u')
    if (x.all) return 'לכל האירוע, ' + l.g + ' סועדים'
    const id = x.id || Object.keys(A).find((z) => A[z].n === x.n)
    return ten()[id]?.am ? tenText(id) : ''
  }
  // the usual amount for 10 guests, from the first dish that uses the prep
  let TEN = null
  function ten() {
    if (TEN?.own === OWN) return TEN.m
    const m = {}
    TEN = { own: OWN, m }
    for (const d in Y) {
      if (d === 'x51') continue
      for (const x of prepOf({ sel: { [d]: 0 }, g: 10, skip: [] }))
        if (x.am && !x.all && !(m[x.id] && (m[x.id].d === x.id || !x.for.length)))
          m[x.id] = m[x.id] || { am: x.am, d: short(d), est: x.est }
    }
    for (const id in Z.prep.i) if (!m[id] && Z.prep.i[id].q) m[id] = { am: Z.prep.i[id].q, est: 1 }
    return m
  }
  const tenText = (id) => {
    const z = ten()[id]
    return 'ל-10 סועדים: ' + z.am + (z.est ? ' (הערכה)' : '') + (z.d ? ', לפי ' + z.d : '')
  }
  // what the coming events need from each prep
  function eventPreps() {
    const m = {},
      o = lists()
    for (const id of byDate(o)) {
      const l = o[id]
      if (isPast(l)) continue
      const d = /\d{1,2}\.\d{1,2}/.exec(l.d || '')
      for (const x of prepOf(l)) {
        if (!x.id) continue
        const u = names(x.for)
        ;(m[x.id] = m[x.id] || []).push({
          ok: !!l.pd?.[x.k],
          t:
            l.n +
            (d ? ' ' + d[0] : '') +
            ': ' +
            (l.pd?.[x.k] ? 'מוכן' : x.am ? 'להכין' : 'עוד לא נעשה') +
            (x.am ? ' ' + x.am : '') +
            (x.est ? ' (הערכה)' : '') +
            (u ? '. ל: ' + u : ''),
        })
      }
    }
    return m
  }
  function prepOf(l) {
    const A = PR(),
      row = {},
      seen = {}, // dish or recipe: how many times it is made
      skip = l.skip || [],
      put = (k, id, r, o = {}) => row[k] || (row[k] = { k, id, r, for: [], q: {}, ...o })
    const walk = (id, f, pd, d = 0) => {
      if (!Y[id] || d > 6) return
      seen[id] = (seen[id] || 0) + f
      let rd = null
      const me = RI[id]
      if (me) {
        rd = Math.max(A[me]?.r ?? Z.prep.i[me].r, pd)
        if (A[me]) {
          const x = put(me, me, rd)
          x.r = Math.max(x.r, rd)
          x.y = (x.y || 0) + f * Y[id].y
        }
      }
      for (const [k, q] of Y[id].i) {
        if (k[0] === '@') {
          if (!skip.includes(k)) {
            walk(k, (q * f) / Y[k].y, rd ?? -1, d + 1)
            if (A[RI[k]]) row[RI[k]].for.push(short(id))
          }
          continue
        }
        const c = cutFor(k, id)
        if (!c || !A[c]) continue
        const r = rd == null ? A[c].r : Math.max(rd, A[c].r, 0),
          x = put(c + ':' + r, c, r)
        x.q[k] = (x.q[k] || 0) + q * f
        x.for.push(short(id))
        if (id[0] === 'd') x.est = 1
      }
    }
    const x5 = 'x51' in l.sel,
      has = new Set(x5 ? Z.prep.x51.map((x) => x[0]) : [])
    for (const id in l.sel) if (id !== 'x51') walk(id, (l.sel[id] || l.g) / Y[id].s, -1)
    for (const id in A) {
      for (const d in A[id].co || {})
        if (d in l.sel) {
          const x = put(id, id, A[id].r)
          x.y = (x.y || 0) + (A[id].co[d] * (l.sel[d] || l.g)) / 10
          x.for.push(short(d))
          x.est = 1
        }
      const w = (A[id].do || []).filter(([d]) => d === '*' || (d === '!x51' ? !x5 : seen[d]))
      if (!w.length || has.has(id)) continue
      const x = put(id, id, A[id].r)
      for (const [d, k] of w) {
        if (!Y[d]) x.all = 1
        else x.for.push(short(d))
        if (!k) {
          if (d[0] === '@') x.y = (x.y || 0) + seen[d] * Y[d].y
          continue
        }
        if (d[0] === 'd') x.est = 1
        if (k[0] === '#') x.pc = (x.pc || 0) + seen[d] * Y[d].s * +k.slice(1)
        else {
          const v = Y[d].i.find((z) => z[0] === k)[1] * seen[d]
          if (k[0] === '@') x.y = (x.y || 0) + v
          else x.q[k] = (x.q[k] || 0) + v
        }
      }
    }
    if (x5) {
      const g = l.sel.x51 || l.g
      for (const [id, a, r, t, w] of Z.prep.x51) {
        if (!A[id]) continue
        const v = a.replace('~', '')
        const x = { t, all: !v, est: a[0] === '~' }
        if (v) x.a = v + (g !== 15 ? ' (לפי 15 סועדים)' : '')
        put('x:' + id, id, r, x).for.push(...(w ? [w] : []))
      }
    }
    for (const x of l.px || []) row['p:' + x.i] = { k: 'p:' + x.i, id: null, r: x.r, n: x.n, w: x.w, for: [], q: {} }
    return Object.values(row)
      .filter((x) => !l.ph?.[x.k])
      .map((x) => {
        const i = A[x.id] || {}
        return {
          ...x,
          n: x.n || i.n,
          w: x.w ?? (i.cut && x.k[0] !== 'x' && x.r > i.r ? 'ביום ההכנה, ישר לשימוש' : i.w),
          g: i.g ?? 99,
          e: i.e && !(i.cut && x.r > i.r),
          am: amountOf(x, l, A),
        }
      })
      .sort((a, b) => b.r - a.r || a.g - b.g)
  }
  const rnd = (v) =>
    v >= 1000
      ? Math.round(v / 50) * 50
      : v >= 100
        ? Math.round(v / 10) * 10
        : v >= 20
          ? Math.round(v / 5) * 5
          : Math.max(1, Math.round(v))
  const dateOf = (l) => {
    if (l.dt) return new Date(l.dt + 'T12:00')
    const m = /(\d{1,2})\.(\d{1,2})\.(\d{4})/.exec(l.d || '')
    return m ? new Date(+m[3], m[2] - 1, +m[1], 12) : null
  }
  const dayT = (l, r) => {
    const d = dateOf(l)
    if (!d) return ''
    const e = new Date(d)
    e.setDate(d.getDate() - Math.max(0, r))
    return (
      (r === 7 ? 'עד ' : '') +
      'יום ' +
      ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'][e.getDay()] +
      ' ' +
      e.getDate() +
      '.' +
      (e.getMonth() + 1)
    )
  }
  function prep(v) {
    if (lid && lists()[lid]) prepOne(v, lid)
    else prepIndex(v)
  }
  function prepIndex(v) {
    const o = lists(),
      ids = byDate(o),
      top = el('div', 'lead')
    top.append(
      el(
        'p',
        '',
        'רשימת הכנות לכל אירוע, מסודרת לפי ימים. למטה נמצא הקטלוג: כל מה שאפשר להכין מראש, מהציר ועד קיצוץ העירית.',
      ),
      btn('רשימת הכנות חדשה', 'go', () => {
        dr = null
        from = 'prep'
        v.textContent = ''
        go('new')
      }),
    )
    v.append(top)
    if (!ready) v.append(el('p', 'empty', 'טוען את הרשימות…'))
    else {
      if (!ids.length) v.append(el('p', 'empty', 'אין עדיין אירועים. רשימה חדשה נותנת גם הכנות וגם קניות.'))
      const u = el('div', 'ls')
      for (const id of ids) {
        const l = o[id],
          p = prepOf(l),
          n = p.filter((x) => l.pd?.[x.k]).length,
          c = btn('', 'lc', () => go('prep', id))
        c.append(
          el('b', '', l.n),
          el('span', '', [l.d, l.g + ' סועדים'].filter(Boolean).join(' · ')),
          el('span', n === p.length ? 'dn' : '', n === p.length ? 'הכול מוכן' : n + ' מתוך ' + p.length + ' מוכנות'),
        )
        u.append(c)
      }
      v.append(u)
    }
    const A = PR(),
      h = el('div', 'lead')
    h.append(
      el('h2', '', 'כל ההכנות (' + Object.keys(A).length + ')'),
      btn('הוספת הכנה', '', () => {
        edt = 'new'
        shop()
      }),
    )
    v.append(h)
    if (edt === 'new') v.append(form('u' + Date.now().toString(36), { n: '', g: 9, r: 1, w: '' }, true))
    const q = el('input')
    q.type = 'search'
    q.placeholder = 'חיפוש הכנה, מצרך או מנה'
    q.setAttribute('aria-label', q.placeholder)
    q.value = pq
    v.append(q)
    const box = el('div', 'pc')
    v.append(box)
    const EP = ready ? eventPreps() : {}
    const D = Z.prep.g.map((g, n) => {
      const ids = Object.keys(A).filter((i) => A[i].g === n),
        d = el('details')
      d.open = opn.has('g' + n)
      d.append(el('summary', '', g + ' (' + ids.length + ')'))
      const ul = el('ul')
      for (const id of ids) {
        const x = A[id],
          li = el('li')
        if (edt === id) {
          li.className = 'ed'
          li.append(form(id, x))
        } else {
          const t = el('div'),
            us = usedIn({ ...x, id })
          t.append(el('div', 'n', x.n), el('div', 'a', [DN[x.r], x.w].filter(Boolean).join('. ') + '.'))
          for (const e of EP[id] || []) t.append(el('div', e.ok ? 'ev ok' : 'ev', e.t))
          t.append(
            el(
              'div',
              'w',
              [ten()[id] && tenText(id), us && 'משמש ל: ' + us, x.e ? 'זמנים: הערכה' : x.o ? 'ערכת' : '']
                .filter(Boolean)
                .join(' · '),
            ),
          )
          li.append(
            t,
            btn('עריכה', '', () => {
              edt = id
              shop()
            }),
          )
          li.dataset.s = norm(
            [x.n, us, ...(EP[id] || []).map((e) => e.t), g, (x.cut || []).map((c) => c[0]).join(' ')].join(' '),
          )
        }
        ul.append(li)
      }
      d.append(ul)
      box.append(d)
      d.querySelector('summary').onclick = () => {
        if (pq) return
        d.open ? opn.delete('g' + n) : opn.add('g' + n)
      }
      return d
    })
    const no = el('p', 'empty', 'לא נמצאה הכנה כזאת. אפשר להוסיף אותה בכפתור למעלה.')
    v.append(no)
    const fl = () => {
      const t = norm(pq).split(/\s+/).filter(Boolean)
      let all = 0
      D.forEach((d, n) => {
        let c = 0
        d.querySelectorAll('li').forEach((li) => {
          const s = li.className === 'ed' || t.every((k) => li.dataset.s.includes(k))
          li.hidden = !s
          c += s
        })
        d.hidden = !c
        d.open = t.length ? c > 0 : opn.has('g' + n)
        all += c
      })
      no.hidden = all > 0
    }
    q.oninput = () => {
      pq = q.value
      fl()
    }
    fl()
    v.append(
      el(
        'p',
        'note',
        '״הערכה״ אומר שהיום המומלץ או זמן השמירה לא כתובים במתכון או ברשימות הישנות שלך, וקלוד העריך אותם. עריכה שלך מחליפה את ההערכה.',
      ),
    )
  }
  function saveOwn(o, t, u) {
    if (!db) {
      toast(ready ? 'אין חיבור לשמירה. השינוי לא נשמר.' : 'עוד רגע, המלאי נטען.')
      return
    }
    const was = OWN
    OWN = o
    edt = null
    shop()
    write('lists/preps', { own: o })
      .then(() => {
        if (t) toast(t, u)
      })
      .catch(() => {
        if (OWN === o) OWN = was
        shop()
        toast('השינוי לא נשמר. לנסות שוב.')
      })
  }
  function form(id, x, nw) {
    const f = el('form', 'pf'),
      fld = (t, i) => {
        const l = el('label', '', t)
        l.append(i)
        f.append(l)
        return i
      },
      n = fld('שם ההכנה', el('input')),
      g = el('select'),
      r = el('select'),
      w = el('input')
    n.value = x.n
    n.required = true
    n.maxLength = 120
    Z.prep.g.forEach((t, i) => {
      const o = el('option', '', t)
      o.value = i
      g.append(o)
    })
    DAYS.forEach(([i, t]) => {
      const o = el('option', '', t)
      o.value = i
      r.append(o)
    })
    g.value = x.g
    r.value = x.r
    fld('קבוצה', g)
    fld('מתי להכין', r)
    fld('שמירה והערות', w)
    w.value = x.w || ''
    w.maxLength = 200
    const a = el('div', 'la'),
      s = btn('שמירה', 'go')
    s.type = 'submit'
    s.onclick = null
    a.append(
      s,
      btn('ביטול', 'x', () => {
        edt = null
        shop()
      }),
    )
    if (!nw)
      a.append(
        btn('מחיקה', 'x', () => {
          const was = OWN
          saveOwn({ ...OWN, [id]: { del: true } }, 'ההכנה נמחקה מהקטלוג', () => saveOwn(was))
        }),
      )
    f.append(a)
    f.onsubmit = (e) => {
      e.preventDefault()
      const t = n.value.trim()
      if (!t) return
      document.activeElement?.blur()
      saveOwn(
        { ...OWN, [id]: { n: t, g: +g.value, r: +r.value, w: w.value.trim() } },
        nw ? 'ההכנה נוספה' : 'ההכנה עודכנה',
      )
    }
    return f
  }
  function prepOne(v, id) {
    const l = lists()[id],
      p = prepOf(l),
      dn = (x) => !!l.pd?.[x.k],
      left = p.filter((x) => !dn(x)),
      up = (o) => putList(id, { ...lists()[id], ...o }),
      h = el('div', 'lh')
    h.append(
      btn('כל ההכנות', 'back', () => go('prep')),
      el('h2', '', l.n),
      el(
        'p',
        'sub',
        [l.d, l.g + ' סועדים', p.length - left.length + ' מתוך ' + p.length + ' מוכנות'].filter(Boolean).join(' · '),
      ),
    )
    const a = el('div', 'la')
    a.append(
      btn('העתקה', '', () => {
        const t =
          'הכנות: ' +
          l.n +
          '\n\n' +
          DAYS.map(([r, t]) => {
            const q = left.filter((x) => x.r === r)
            return q.length
              ? t +
                  (dayT(l, r) ? ', ' + dayT(l, r) : '') +
                  '\n' +
                  q
                    .map(
                      (x) =>
                        '- ' +
                        x.n +
                        (x.am ? ', ' + x.am + (x.est ? ' (הערכה)' : '') : '') +
                        (x.t ? ' (' + x.t + ')' : ''),
                    )
                    .join('\n')
              : ''
          })
            .filter(Boolean)
            .join('\n\n')
        navigator.clipboard.writeText(t).then(
          () => toast('הרשימה הועתקה'),
          () => toast('ההעתקה נחסמה בדפדפן הזה.'),
        )
      }),
      btn('לרשימת הקניות', '', () => go('lists', id)),
      btn('שינוי התפריט', '', () => {
        dr = { id, n: l.n, d: l.d || '', g: l.g, sel: { ...l.sel }, skip: [...(l.skip || [])] }
        from = 'prep'
        $('shopv').textContent = ''
        go('new')
      }),
    )
    const dl = el('label', 'dt', 'תאריך האירוע'),
      di = el('input')
    di.type = 'date'
    const dd = dateOf(l)
    if (dd)
      di.value =
        dd.getFullYear() +
        '-' +
        String(dd.getMonth() + 1).padStart(2, '0') +
        '-' +
        String(dd.getDate()).padStart(2, '0')
    di.onchange = () => {
      if (di.value) {
        const t = di.value
        di.blur()
        const [y, m, d] = t.split('-')
        up({ dt: t, d: +d + '.' + +m + '.' + y })
      }
    }
    dl.append(di)
    h.append(a, dl)
    if (evOf(l)) h.append(el('p', 'note', evOf(l).t))
    v.append(h)
    for (const [r, t] of DAYS) {
      const q = p.filter((x) => x.r === r)
      if (!q.length) continue
      const s = el('section'),
        hd = el('div')
      hd.append(
        el('h2', '', t),
        el('span', '', [dayT(l, r), q.filter(dn).length + ' מתוך ' + q.length].filter(Boolean).join(' · ')),
      )
      s.append(hd)
      let g = null,
        ul = null
      for (const x of q) {
        if (x.g !== g) {
          g = x.g
          s.append(el('h3', 'pg', Z.prep.g[g] || 'הוספת לרשימה'))
          ul = el('ul', 'buy pr')
          s.append(ul)
        }
        const on = dn(x),
          li = el('li', on ? 'got' : ''),
          k = btn(on ? '✓' : '', 'ck', () => {
            const pd = { ...(lists()[id].pd || {}) }
            if (on) delete pd[x.k]
            else pd[x.k] = 1
            up({ pd })
          })
        k.setAttribute('role', 'checkbox')
        k.setAttribute('aria-checked', on)
        k.setAttribute('aria-label', 'מוכן: ' + x.n)
        const d = el('div')
        d.append(el('div', 'n', x.n))
        const am = x.am && (on ? 'מוכן: ' : 'להכין: ') + x.am + (x.est ? ' (הערכה)' : '')
        if (am || x.t) d.append(el('div', 'am', [am, x.t].filter(Boolean).join(' · ')))
        const u = names(x.for)
        if (x.w) d.append(el('div', 'a', x.w + (x.e ? ' (זמנים: הערכה)' : '')))
        if (u) d.append(el('div', 'w', 'ל: ' + u))
        const rm = btn('הסרה', 'x', () => {
          const c = lists()[id],
            was = { ph: c.ph || {}, px: c.px || [] }
          if (x.k[1] === ':' && x.k[0] === 'p') up({ px: was.px.filter((z) => 'p:' + z.i !== x.k) })
          else up({ ph: { ...was.ph, [x.k]: 1 } })
          toast('הוסר מהרשימה', () => up(was))
        })
        rm.setAttribute('aria-label', 'הסרה: ' + x.n)
        li.append(k, d, rm)
        ul.append(li)
      }
      v.append(s)
    }
    const A = PR(),
      f = el('form', 'pf add'),
      i = el('input'),
      s = el('select'),
      L = el('datalist'),
      b = btn('הוספה', 'go')
    L.id = 'pl'
    for (const z in A) {
      const o = el('option')
      o.value = A[z].n
      L.append(o)
    }
    i.setAttribute('list', 'pl')
    i.placeholder = 'מה עוד להכין'
    i.setAttribute('aria-label', i.placeholder)
    i.maxLength = 120
    DAYS.forEach(([r, t]) => {
      const o = el('option', '', t)
      o.value = r
      s.append(o)
    })
    s.value = 1
    s.setAttribute('aria-label', 'מתי')
    b.type = 'submit'
    b.onclick = null
    i.onchange = () => {
      const z = Object.values(A).find((z) => z.n === i.value.trim())
      if (z) s.value = z.r
    }
    f.onsubmit = (e) => {
      e.preventDefault()
      const n = i.value.trim()
      if (!n) return
      const z = Object.values(A).find((z) => z.n === n),
        c = lists()[id]
      document.activeElement?.blur()
      up({ px: [...(c.px || []), { i: Date.now().toString(36), n, r: +s.value, w: z?.w || '' }] })
      toast('נוסף: ' + n)
    }
    v.append(el('h3', '', 'הוספת הכנה לרשימה'))
    f.append(i, L, s, b)
    v.append(f)
    v.append(
      el(
        'p',
        'note',
        'הכמויות מחושבות מהמתכונים ומספר הסועדים, והן לפי משקל לפני ניקוי. דגים נאים, ביצים ושום בשמן: תמיד בקירור עד 4 מעלות ורק בזמנים שכתובים כאן.',
      ),
    )
  }
  try {
    const s = sessionStorage.getItem('pantry-tab')
    if (s === 'lists' || s === 'fresh' || s === 'prep') {
      view = s
      if (!isS()) from = s
      lid = sessionStorage.getItem('pantry-list') || null
    }
  } catch {
    // private mode: the tab is simply not remembered
  }
  tabs()
  sync()
  shop()
  // live data: stock and lists arrive together, again whenever another device changed something
  store.subscribe((docs) => {
    for (const k in S) delete S[k]
    Object.assign(S, docs.stock || {})
    LS = {}
    OWN = {}
    for (const [id, v] of Object.entries(docs.lists || {})) {
      if (id === 'preps') OWN = v.own || {}
      else if (Array.isArray(v.lines)) LS[id] = v
    }
    const first = !db
    db = store
    ready = true
    if (first) {
      build()
      readyEvents()
      sync()
      ordered = true
      say(OK)
    } else syncSoon()
  })
}

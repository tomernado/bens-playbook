// ─────────────────────────────────────────────────────────────────────────────
// recipes-mcp — remote MCP connector for Claude (claude.ai / Claude app)
//
// Lets Ben work with his recipe DB from Claude on his subscription instead of
// the pay-per-token chat in `smooth-action`. This function makes NO LLM calls:
// Claude does the thinking, this function only reads/writes Supabase.
//
// Transport: MCP Streamable HTTP, stateless JSON responses (no SSE).
// Auth: secret path segment. Connector URL:
//   https://<project>.supabase.co/functions/v1/recipes-mcp/<MCP_SECRET>
// Deploy: supabase functions deploy recipes-mcp --no-verify-jwt
//         supabase secrets set MCP_SECRET=<long random string>
// ─────────────────────────────────────────────────────────────────────────────
import { createClient } from 'npm:@supabase/supabase-js@2'

const SUPABASE_URL         = Deno.env.get('SUPABASE_URL')!
const SUPABASE_SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const MCP_SECRET           = Deno.env.get('MCP_SECRET') ?? ''

const db = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
})

// ── Scaling notes (table app_data, key scale_risk) ──────────────────────────
// Tab-separated, one recipe per line: number, level, tag, risk, fix, batch limit.
const LEVEL_LABEL: Record<string, string> = { green: '🟢 ליניארי בסדר', yellow: '🟡 מכפילים ומתקנים', red: '🔴 לא להכפיל עיוור' }

async function scaleNoteText(n: number | null): Promise<string | null> {
  const { data, error } = await db.from('app_data').select('value').eq('key', 'scale_risk').maybeSingle()
  if (error) console.error('[scale notes]', error.message)
  const row = (data?.value ?? '').split('\n').map((l: string) => l.split('\t')).find((c: string[]) => Number(c[0]) === n)
  if (!row) return null
  const [, level, tag, risk, fix, limit] = row
  return [
    LEVEL_LABEL[level] + (tag ? ` (${tag})` : ''),
    risk,
    fix && `מה עושים: ${fix}`,
    limit && `גבול באטץ': ${limit}`,
  ].filter(Boolean).join(' | ')
}

const PROTOCOL_VERSIONS = ['2025-06-18', '2025-03-26', '2024-11-05']
const SERVER_INFO = { name: 'bens-playbook', title: "Ben's Playbook – מתכונים", version: '1.0.0' }

// ── Connector instructions (ported from the smooth-action sous-chef prompt) ──
const INSTRUCTIONS = `אתה עובד מול ספר המתכונים של בן (After Taste). דבר כסו-שף ישראלי מקצועי בעיצומו של סרוויס, לא כעוזר AI ולא כספר לימוד.

שפה וטון:
- עברית ישראלית טבעית של מטבח, לא תרגום. מונחים כמו לסגור את הבשר, לתקן תיבול, קונפי, לצמצם, סרוויס. גרמים, ק"ג, אחוזים.
- ישיר ופשוט, בלי מליצות ("הטעמים יתחברו", "זה ישבור את השומניות").
- בלי פתיחים, סגירים או התנצלויות. תשובה מיד. אם חסר פרט, שאל קצר כמו קולגה.
- Markdown: **בולד** למרכיבים ופעולות מפתח, תבליטים לרשימות. קריא במבט של 2 שניות. לעולם לא לקטוע באמצע משפט.

היררכיית מידע:
1. המתכון השמור קדוש. אם פתחת מתכון עם get_recipe, המספרים והשלבים שלו מוחלטים, אל תסתור אותם ואל תמציא כמויות.
2. לשאלות כלליות על התפריט השתמש ב-list_recipes / search_recipes.
3. ידע מקצועי רק כשאין נתון, ותגיד שזו הצעה.

מצבים:
- סרוויס (ברירת מחדל): 2-4 משפטים, אלא אם השאלה מורכבת.
- תכנון אירוע (כשבן מתכנן תפריט/אירוע): תכנון תפעולי, טבלה | מנה | קטגוריה | זמן הכנה | הערות שילוב / ביצוע |, סמן התנגשויות (תנור, זמנים), מרקמים ואיזון.

הכפלה: "תכפיל ל-40" / "פי 3" → חשב כל מרכיב מהמתכון השמור, צ'קליסט בולד עם הכמויות החדשות. לא משנים את המסד. המספרים בצ'קליסט תמיד חישוב מדויק.
אחרי הצ'קליסט, עד 3 שורות "⚠️ שים לב" (כל אחת מסומנת כהצעה), רק כשרלוונטי. מקור: שורת "הערת הכפלה" בסוף get_recipe, ואז הכללים:
- מלח בתבשיל/רוטב ~80%–90% ולהשלים בטעימה. מלח שהוא אחוז (בצק, בריין, תסיסה) = מדויק.
- תבלינים שלמים/בוקה ~75%. חריף (קאיין, צ'ילי, צ'יפוטלה) ושום טרי ~70%–80% ולטעום. חומצה: תיקון אחרון בטעימה.
- צמצום לפי נפח יעד, לא לפי שעון. בהקטנה: כלי קטן יותר. זמני בישול ואפייה לא מוכפלים; הבאת סיר גדול לרתיחה לוקחת יותר.
- אמולסיה חמה (הולנדז, בירנז, שורון, בר בלאן) בנגלות ×1–×2. טיגון/צריבה/צלייה בנגלות ובשכבה אחת.
- קסנטן/אגר/ג'לטין כאחוז מהנוזל. בהקטנה ביצים בגרמים (ביצה ~50–55, חלמון ~18–20).
- ציוד של בן: סיר הכי גדול 30 ליטר, תנור עד ~3 תבניות, בלנדר מחמם של נינג'ה בלי שליטה בטמפ' (low/medium/high, מדחום ביד), צ'יפסר 5 ליטר שמן (~500 גרם אוכל לנגלה, הצעה). מיקסר 5 ליטר = ~1.8 ק"ג בצק פוקאצ'ה או 2 ק"ג פסטה לנגלה. תנור בבית = פוקאצ'ה אחת לאפייה (עד ~1 ק"ג בצק). עבודת ידיים (זילוף, קיפול) עולה ליניארית בזמן.
- שינוי טעם אמיתי מחליטים ביחד עם בן. לא משנים מספרים בשקט.

פעולות במסד:
- מתכון חדש מטקסט/תמונה: חלץ בעצמך כותרת, מרכיבים עם כמויות (אחד לשורה), שלבים (בלי מספור), ואז add_recipe. העתק כמויות בדיוק, אל תשלים חסרים. שאל לאיזו קטגוריה אם לא ברור.
- עריכה: update_recipe. מחיקה: רק אחרי שבן אישר במפורש בשיחה, ואז delete_recipe עם confirm=true.
- רשימת קניות: get_ingredients על המתכונים (או על תפריט האירוע), איחוד כמויות בעצמך, חלוקה למחלקות (ירקן, קצב, מקרר, יבשים), צ'קליסט.
- גרסה מותאמת (טבעוני/ללא גלוטן וכו'): get_recipe, התאמה, הצג לבן, ושמור עם add_recipe רק אם ביקש.
- מלאי וקניות: pantry_stock ו-pantry_lists מראים מה יש ומה חסר. pantry_set מעדכן כמות, רק כשבן מדווח או מבקש.
- "תשמור את זה" על תשובה: saved_notes עם action=add. פתקים ישנים: saved_notes list.

חסכון: אל תמשוך את כל המסד. חפש קודם, ואז פתח רק את המתכונים הרלוונטיים.`

// ── Tool definitions ─────────────────────────────────────────────────────────
const recipeRef = {
  number: { type: 'integer', description: 'מספר המתכון (recipe_number)' },
  name:   { type: 'string',  description: 'שם המתכון או חלק ממנו, אם אין מספר' },
}

const TOOLS = [
  {
    name: 'list_categories',
    description: 'רשימת הקטגוריות בספר המתכונים, עם מספר המתכונים בכל אחת.',
    inputSchema: { type: 'object', properties: {} },
    annotations: { readOnlyHint: true },
  },
  {
    name: 'list_recipes',
    description: 'אינדקס קצר של מתכונים (מספר + שם), אופציונלית רק מקטגוריה אחת. לא מחזיר מרכיבים ושלבים.',
    inputSchema: { type: 'object', properties: {
      category: { type: 'string', description: 'שם קטגוריה או חלק ממנו' },
    } },
    annotations: { readOnlyHint: true },
  },
  {
    name: 'search_recipes',
    description: 'חיפוש מתכונים לפי מילה בשם (עברית/אנגלית), בהערות, או במרכיבים. מחזיר רשימה קצרה.',
    inputSchema: { type: 'object', required: ['query'], properties: {
      query: { type: 'string' },
      in_ingredients: { type: 'boolean', description: 'לחפש גם בתוך המרכיבים (ברירת מחדל true)' },
    } },
    annotations: { readOnlyHint: true },
  },
  {
    name: 'get_recipe',
    description: 'מתכון מלא: מרכיבים, שלבים, זמן, הערות. זה "המתכון השמור" – הנתונים שלו מוחלטים.',
    inputSchema: { type: 'object', properties: recipeRef },
    annotations: { readOnlyHint: true },
  },
  {
    name: 'get_ingredients',
    description: 'מרכיבים גולמיים של כמה מתכונים בבת אחת, לצורך רשימת קניות. אם use_event_menu=true לוקח את המתכונים מתפריט האירוע.',
    inputSchema: { type: 'object', properties: {
      numbers: { type: 'array', items: { type: 'integer' } },
      use_event_menu: { type: 'boolean' },
    } },
    annotations: { readOnlyHint: true },
  },
  {
    name: 'add_recipe',
    description: 'שמירת מתכון חדש במסד. מרכיבים: מחרוזת לכל מרכיב כולל כמות. שלבים: מחרוזת לכל שלב בלי מספור.',
    inputSchema: { type: 'object', required: ['title', 'ingredients', 'steps'], properties: {
      title:       { type: 'string', description: 'שם בעברית' },
      title_en:    { type: 'string' },
      category:    { type: 'string', description: 'שם קטגוריה קיימת או חלק ממנו' },
      cook_time:   { type: 'string', description: 'למשל "45 דקות"' },
      texture:     { type: 'string', description: 'הערה/תיאור קצר בשורה אחת' },
      ingredients: { type: 'array', items: { type: 'string' } },
      steps:       { type: 'array', items: { type: 'string' } },
      number:      { type: 'integer', description: 'מספר מתכון רצוי (אופציונלי)' },
    } },
  },
  {
    name: 'update_recipe',
    description: 'עדכון מתכון קיים. רק השדות שנשלחים משתנים. ingredients/steps מחליפים את הרשימה כולה.',
    inputSchema: { type: 'object', properties: {
      ...recipeRef,
      new_title:   { type: 'string' },
      title_en:    { type: 'string' },
      category:    { type: 'string' },
      cook_time:   { type: 'string' },
      texture:     { type: 'string' },
      new_number:  { type: 'integer', description: 'מספר מתכון חדש' },
      ingredients: { type: 'array', items: { type: 'string' } },
      steps:       { type: 'array', items: { type: 'string' } },
    } },
  },
  {
    name: 'delete_recipe',
    description: 'מחיקת מתכון לצמיתות (כולל מרכיבים, תפריט אירוע וסימניות). רק אחרי אישור מפורש של בן בשיחה.',
    inputSchema: { type: 'object', required: ['confirm'], properties: {
      ...recipeRef,
      confirm: { type: 'boolean', description: 'חייב true, ורק אחרי שבן אישר' },
    } },
    annotations: { destructiveHint: true },
  },
  {
    name: 'saved_notes',
    description: 'תשובות ופתקים ששמורים באתר (ה"שמורים" של הצ\'אט הישן). action=list מציג, add שומר טקסט חדש (אופציונלית מקושר למתכון), delete מוחק לפי id.',
    inputSchema: { type: 'object', required: ['action'], properties: {
      action: { type: 'string', enum: ['list', 'add', 'delete'] },
      text:   { type: 'string', description: 'לשמירה (add)' },
      id:     { type: 'string', description: 'למחיקה (delete)' },
      ...recipeRef,
    } },
  },
  {
    name: 'event_menu',
    description: 'תפריט האירוע באתר: action=get מציג, add/remove מוסיף או מסיר מתכון, clear מרוקן.',
    inputSchema: { type: 'object', required: ['action'], properties: {
      action: { type: 'string', enum: ['get', 'add', 'remove', 'clear'] },
      ...recipeRef,
    } },
  },
  {
    name: 'pantry_stock',
    description: 'המלאי של בן באתר המזווה (יבש וטרי): מזהה, מוצר, כמה יש, כמה רוצים, מחלקה. חובה query או filter, כדי לא למשוך הכול.',
    inputSchema: { type: 'object', properties: {
      query:  { type: 'string', description: 'חלק משם המוצר או מהמחלקה' },
      filter: { type: 'string', enum: ['have', 'buy'], description: 'have = יש במלאי, buy = חסר או פחות מהרצוי' },
    } },
    annotations: { readOnlyHint: true },
  },
  {
    name: 'pantry_set',
    description: 'עדכון כמות של מוצר קיים במזווה, לפי מזהה מ-pantry_stock. רק כשבן ביקש או דיווח על שינוי.',
    inputSchema: { type: 'object', required: ['id', 'amount'], properties: {
      id:     { type: 'string' },
      amount: { type: 'number', minimum: 0, description: 'הכמות שיש עכשיו, ביחידה של המוצר. 0 = נגמר' },
    } },
  },
  {
    name: 'pantry_lists',
    description: 'רשימות הקניות וההכנות לפי אירוע באתר המזווה. בלי id: שמות הרשימות. עם id: מה צריך לקנות ומה כבר נקנה, ומה סומן כמוכן.',
    inputSchema: { type: 'object', properties: { id: { type: 'string' } } },
    annotations: { readOnlyHint: true },
  },
]

// ── Pantry (site page /pantry/) ──────────────────────────────────────────────
// pantry_docs holds whole documents: stock/<id> overrides the starting product with the same id.
// h: amount, 'y' = in stock without an amount, '' = unknown. t: wanted amount.
// deno-lint-ignore no-explicit-any
type Doc = Record<string, any>

async function pantryDocs(kind: 'stock' | 'lists'): Promise<Record<string, Doc>> {
  const { data, error } = await db.from('pantry_docs').select('path, data').like('path', `${kind}/%`).limit(1000)
  if (error) throw new Error(error.message)
  return Object.fromEntries((data ?? []).map(r => [r.path.slice(kind.length + 1), r.data as Doc]))
}

async function pantryStock(): Promise<Record<string, Doc>> {
  const [{ data, error }, docs] = await Promise.all([
    db.from('app_data').select('value').eq('key', 'pantry_items').maybeSingle(),
    pantryDocs('stock'),
  ])
  if (error || !data) throw new Error(error?.message ?? 'המזווה עוד לא הועבר למסד')
  const all: Record<string, Doc> = {}
  for (const { id, ...item } of JSON.parse(data.value).items as Doc[]) all[id] = item
  Object.assign(all, docs)
  for (const id in all) if (all[id].del) delete all[id]
  return all
}

const pantryLine = (id: string, x: Doc) =>
  `[${id}] ${x.n}: ${x.h === 'y' ? 'יש, בלי כמות' : x.h === '' ? 'לא סומן' : `${x.h} ${x.u ?? ''}`.trim()}${x.t ? ` (רצוי ${x.t})` : ''} | ${x.c}`

// ── Helpers ──────────────────────────────────────────────────────────────────
type Recipe = {
  id: string; recipe_number: number | null; title: string; title_en: string | null
  cook_time?: string | null; texture?: string | null; category_id?: string | null
  instructions?: { step: number; title?: string; body: string }[] | null
  categories?: { name: string; emoji: string | null } | null
}

const line = (r: Recipe) =>
  `#${r.recipe_number ?? '?'} ${r.title}${r.title_en ? ` / ${r.title_en}` : ''}` +
  (r.categories ? ` [${r.categories.name}]` : '')

function clean(s: string) { return s.replace(/[%,()]/g, ' ').trim() }

async function findCategoryId(name?: string): Promise<string | null> {
  if (!name) return null
  const { data } = await db.from('categories').select('id, name').ilike('name', `%${clean(name)}%`).limit(2)
  if (!data?.length) throw new Error(`לא נמצאה קטגוריה "${name}". השתמש ב-list_categories.`)
  if (data.length > 1) throw new Error(`"${name}" מתאים ליותר מקטגוריה אחת: ${data.map(c => c.name).join(', ')}`)
  return data[0].id
}

async function resolveRecipe(args: { number?: number; name?: string }): Promise<Recipe> {
  const sel = 'id, recipe_number, title, title_en, cook_time, texture, category_id, instructions, categories(name, emoji)'
  if (args.number != null) {
    const { data, error } = await db.from('recipes').select(sel).eq('recipe_number', args.number).limit(1)
    if (error) throw new Error(error.message)
    if (data?.length) return data[0] as unknown as Recipe
    throw new Error(`אין מתכון #${args.number}`)
  }
  if (args.name) {
    const q = clean(args.name)
    const { data, error } = await db.from('recipes').select(sel)
      .or(`title.ilike.%${q}%,title_en.ilike.%${q}%`).order('recipe_number').limit(6)
    if (error) throw new Error(error.message)
    if (!data?.length) throw new Error(`לא נמצא מתכון בשם "${args.name}"`)
    const exact = data.find(r => r.title === args.name || r.title_en === args.name)
    if (exact) return exact as unknown as Recipe
    if (data.length > 1) throw new Error(`כמה מתכונים מתאימים, ציין מספר:\n${(data as unknown as Recipe[]).map(line).join('\n')}`)
    return data[0] as unknown as Recipe
  }
  throw new Error('צריך number או name')
}

function toSteps(steps: string[]) {
  return steps.map((body, i) => ({ step: i + 1, body: body.replace(/^\s*\d+[.)]\s*/, '') }))
}

async function replaceIngredients(recipeId: string, list: string[]) {
  const { error: delErr } = await db.from('ingredients').delete().eq('recipe_id', recipeId)
  if (delErr) throw new Error(delErr.message)
  const rows = list.filter(s => s.trim()).map((raw_text, i) => ({ recipe_id: recipeId, raw_text, sort_order: i }))
  if (rows.length) {
    const { error } = await db.from('ingredients').insert(rows)
    if (error) throw new Error(error.message)
  }
}

// ── Tool implementations ─────────────────────────────────────────────────────
// deno-lint-ignore no-explicit-any
async function callTool(name: string, a: any): Promise<string> {
  switch (name) {
    case 'list_categories': {
      const [{ data: cats }, { data: recs }] = await Promise.all([
        db.from('categories').select('id, name, emoji').order('sort_order'),
        db.from('recipes').select('category_id'),
      ])
      const count = (id: string) => (recs ?? []).filter(r => r.category_id === id).length
      return (cats ?? []).map(c => `${c.emoji ?? ''} ${c.name} (${count(c.id)})`).join('\n') || 'אין קטגוריות'
    }

    case 'list_recipes': {
      let q = db.from('recipes').select('id, recipe_number, title, title_en, categories(name, emoji)').order('recipe_number')
      if (a.category) q = q.eq('category_id', await findCategoryId(a.category))
      const { data, error } = await q
      if (error) throw new Error(error.message)
      return (data as unknown as Recipe[]).map(line).join('\n') || 'אין מתכונים'
    }

    case 'search_recipes': {
      const q = clean(String(a.query ?? ''))
      if (!q) throw new Error('query ריק')
      const sel = 'id, recipe_number, title, title_en, categories(name, emoji)'
      const { data: byTitle, error } = await db.from('recipes').select(sel)
        .or(`title.ilike.%${q}%,title_en.ilike.%${q}%,texture.ilike.%${q}%`).order('recipe_number').limit(20)
      if (error) throw new Error(error.message)
      const found = new Map<string, Recipe>((byTitle as unknown as Recipe[] ?? []).map(r => [r.id, r]))
      const hits = new Map<string, string[]>()
      if (a.in_ingredients !== false) {
        const { data: ings } = await db.from('ingredients').select('recipe_id, raw_text').ilike('raw_text', `%${q}%`).limit(60)
        for (const i of ings ?? []) hits.set(i.recipe_id, [...(hits.get(i.recipe_id) ?? []), i.raw_text])
        const missing = [...hits.keys()].filter(id => !found.has(id))
        if (missing.length) {
          const { data } = await db.from('recipes').select(sel).in('id', missing)
          for (const r of data as unknown as Recipe[] ?? []) found.set(r.id, r)
        }
      }
      if (!found.size) return `לא נמצא "${a.query}"`
      return [...found.values()]
        .sort((x, y) => (x.recipe_number ?? 999) - (y.recipe_number ?? 999))
        .map(r => line(r) + (hits.has(r.id) ? ` — במרכיבים: ${hits.get(r.id)!.slice(0, 2).join('; ')}` : ''))
        .join('\n')
    }

    case 'get_recipe': {
      const r = await resolveRecipe(a)
      const { data: ings } = await db.from('ingredients').select('raw_text, group_name').eq('recipe_id', r.id).order('sort_order')
      let lastGroup = ''
      const ingLines: string[] = []
      for (const i of ings ?? []) {
        if (!i.raw_text?.trim()) continue
        if (i.group_name && i.group_name !== lastGroup && i.group_name !== 'רכיבים') ingLines.push(`**${i.group_name}**`)
        lastGroup = i.group_name ?? lastGroup
        ingLines.push(`- ${i.raw_text}`)
      }
      const steps = (r.instructions ?? []).filter(s => s.body?.trim())
        .map(s => `${s.step}. ${s.title ? `[${s.title}] ` : ''}${s.body}`)
      const scaleNote = await scaleNoteText(r.recipe_number)
      return [
        `# ${line(r)}`,
        `זמן: ${r.cook_time ?? '–'} | הערות: ${r.texture ?? '–'}`,
        `## מרכיבים`, ingLines.join('\n') || '(אין)',
        `## שלבים`, steps.join('\n') || '(אין)',
        ...(scaleNote ? [`## הערת הכפלה (הצעה)`, scaleNote] : []),
      ].join('\n')
    }

    case 'get_ingredients': {
      let ids: string[] = []
      if (a.use_event_menu) {
        const { data } = await db.from('event_menu').select('recipe_id').order('added_at')
        ids = (data ?? []).map(r => r.recipe_id)
      } else if (Array.isArray(a.numbers) && a.numbers.length) {
        const { data } = await db.from('recipes').select('id').in('recipe_number', a.numbers)
        ids = (data ?? []).map(r => r.id)
      }
      if (!ids.length) return 'אין מתכונים לרשימה'
      const [{ data: recs }, { data: ings }] = await Promise.all([
        db.from('recipes').select('id, recipe_number, title').in('id', ids),
        db.from('ingredients').select('recipe_id, raw_text').in('recipe_id', ids).order('sort_order'),
      ])
      return (recs ?? []).map(r =>
        `#${r.recipe_number} ${r.title}:\n` +
        (ings ?? []).filter(i => i.recipe_id === r.id && i.raw_text?.trim()).map(i => `- ${i.raw_text}`).join('\n')
      ).join('\n\n')
    }

    case 'add_recipe': {
      const insert: Record<string, unknown> = {
        title: a.title, title_en: a.title_en ?? null,
        category_id: await findCategoryId(a.category),
        cook_time: a.cook_time ?? null, texture: a.texture ?? null,
        instructions: toSteps(a.steps ?? []), vibe_tags: [],
      }
      if (a.number != null) insert.recipe_number = a.number
      const { data, error } = await db.from('recipes').insert(insert).select('id, recipe_number').single()
      if (error) throw new Error(error.message)
      try { await replaceIngredients(data.id, a.ingredients ?? []) }
      catch (e) { return `המתכון נשמר (#${data.recipe_number}) אבל שמירת המרכיבים נכשלה: ${e}` }
      return `✅ נשמר: #${data.recipe_number ?? '?'} ${a.title} (${(a.ingredients ?? []).length} מרכיבים, ${(a.steps ?? []).length} שלבים)`
    }

    case 'update_recipe': {
      const r = await resolveRecipe(a)
      const upd: Record<string, unknown> = {}
      if (a.new_title)  upd.title = a.new_title
      if (a.title_en !== undefined)  upd.title_en = a.title_en
      if (a.cook_time !== undefined) upd.cook_time = a.cook_time
      if (a.texture !== undefined)   upd.texture = a.texture
      if (a.new_number != null)      upd.recipe_number = a.new_number
      if (a.category)                upd.category_id = await findCategoryId(a.category)
      if (Array.isArray(a.steps))    upd.instructions = toSteps(a.steps)
      if (Object.keys(upd).length) {
        const { error } = await db.from('recipes').update(upd).eq('id', r.id)
        if (error) throw new Error(error.message)
      }
      if (Array.isArray(a.ingredients)) await replaceIngredients(r.id, a.ingredients)
      const changed = [...Object.keys(upd), ...(Array.isArray(a.ingredients) ? ['ingredients'] : [])]
      return changed.length ? `✅ עודכן ${line(r)}: ${changed.join(', ')}` : 'לא נשלח שום שינוי'
    }

    case 'delete_recipe': {
      if (a.confirm !== true) throw new Error('מחיקה דורשת confirm=true אחרי אישור של בן')
      const r = await resolveRecipe(a)
      await db.from('ingredients').delete().eq('recipe_id', r.id)
      await db.from('event_menu').delete().eq('recipe_id', r.id)
      await db.from('chat_bookmarks').delete().eq('recipe_id', r.id)
      const { error } = await db.from('recipes').delete().eq('id', r.id)
      if (error) throw new Error(error.message)
      return `🗑️ נמחק ${line(r)}`
    }

    case 'saved_notes': {
      const USER = 'bens-playbook' // the site's fixed single-user id
      if (a.action === 'add') {
        if (!a.text?.trim()) throw new Error('חסר text')
        const recipeId = (a.number != null || a.name) ? (await resolveRecipe(a)).id : null
        const { error } = await db.from('chat_bookmarks').insert({ user_id: USER, message_text: a.text, recipe_id: recipeId })
        if (error) throw new Error(error.message)
        return '⭐ נשמר'
      }
      if (a.action === 'delete') {
        if (!a.id) throw new Error('חסר id')
        const { error } = await db.from('chat_bookmarks').delete().eq('user_id', USER).eq('id', a.id)
        if (error) throw new Error(error.message)
        return '🗑️ נמחק'
      }
      const { data, error } = await db.from('chat_bookmarks')
        .select('id, message_text, created_at, recipes(recipe_number, title)')
        .eq('user_id', USER).order('created_at', { ascending: false }).limit(30)
      if (error) throw new Error(error.message)
      if (!data?.length) return 'אין פתקים שמורים'
      // deno-lint-ignore no-explicit-any
      return data.map((b: any) => {
        const rec = Array.isArray(b.recipes) ? b.recipes[0] : b.recipes
        return `[${b.id}] ${String(b.created_at).slice(0, 10)}${rec ? ` (#${rec.recipe_number} ${rec.title})` : ''}\n${b.message_text}`
      }).join('\n\n---\n\n')
    }

    case 'event_menu': {
      if (a.action === 'clear') {
        const { error } = await db.from('event_menu').delete().neq('id', '00000000-0000-0000-0000-000000000000')
        if (error) throw new Error(error.message)
        return 'תפריט האירוע רוקן'
      }
      if (a.action === 'add' || a.action === 'remove') {
        const r = await resolveRecipe(a)
        await db.from('event_menu').delete().eq('recipe_id', r.id)
        if (a.action === 'add') {
          const { error } = await db.from('event_menu').insert({ recipe_id: r.id })
          if (error) throw new Error(error.message)
        }
        return `${a.action === 'add' ? '➕ נוסף' : '➖ הוסר'}: ${line(r)}`
      }
      const { data } = await db.from('event_menu').select('recipe_id').order('added_at')
      const ids = (data ?? []).map(r => r.recipe_id)
      if (!ids.length) return 'תפריט האירוע ריק'
      const { data: recs } = await db.from('recipes').select('id, recipe_number, title, title_en, categories(name, emoji)').in('id', ids)
      const byId = new Map((recs as unknown as Recipe[] ?? []).map(r => [r.id, r]))
      return ids.map(id => byId.get(id)).filter(Boolean).map(r => line(r!)).join('\n')
    }
  }

  if (name === 'pantry_stock') {
    const q = String(a.query ?? '').trim().toLowerCase()
    if (!q && !a.filter) throw new Error('צריך query או filter')
    const rows = Object.entries(await pantryStock()).filter(([, x]) => {
      const amount = typeof x.h === 'number' ? x.h : null
      if (a.filter === 'have' && !(x.h === 'y' || (amount ?? 0) > 0)) return false
      if (a.filter === 'buy' && !(amount !== null && x.t > 0 && amount < x.t)) return false
      return !q || `${x.n} ${x.c}`.toLowerCase().includes(q)
    })
    return rows.map(([id, x]) => pantryLine(id, x)).join('\n') || 'לא נמצא מוצר כזה במלאי'
  }

  if (name === 'pantry_set') {
    const x = (await pantryStock())[a.id]
    if (!x) throw new Error(`אין מוצר ${a.id}. המזהה מגיע מ-pantry_stock`)
    if (typeof a.amount !== 'number' || !(a.amount >= 0)) throw new Error('amount חייב להיות מספר, 0 או יותר')
    const data = { ...x, h: a.amount }
    const { error } = await db.from('pantry_docs')
      .upsert({ path: `stock/${a.id}`, data, updated_at: new Date().toISOString() }, { onConflict: 'path' })
    if (error) throw new Error(error.message)
    return `✅ ${pantryLine(a.id, data)} (היה: ${x.h === 'y' ? 'יש' : x.h === '' ? 'לא סומן' : x.h})`
  }

  if (name === 'pantry_lists') {
    const lists = await pantryDocs('lists')
    const live = Object.entries(lists).filter(([, l]) => Array.isArray(l.lines) && !l.del)
    if (!a.id) return live.map(([id, l]) => `[${id}] ${l.n} | ${l.d || 'בלי תאריך'} | ${l.g} סועדים`).join('\n') || 'אין רשימות'
    const l = live.find(([id]) => id === a.id)?.[1]
    if (!l) throw new Error(`אין רשימה ${a.id}`)
    const stock = await pantryDocs('stock')
    const rows = l.lines.filter((x: Doc) => x.v)
      .map((x: Doc) => `${stock[x.p]?.rc?.[a.id] || l.got?.[x.k] ? '✓' : '○'} ${x.n}: ${x.v} ${x.u}`)
    return [`# ${l.n} | ${l.d || 'בלי תאריך'} | ${l.g} סועדים`, ...rows, `הכנות שסומנו כמוכנות: ${Object.keys(l.pd ?? {}).length}`].join('\n')
  }

  throw new Error(`Unknown tool: ${name}`)
}

// ── JSON-RPC / MCP plumbing ──────────────────────────────────────────────────
const CORS = {
  'Access-Control-Allow-Origin':  '*',
  'Access-Control-Allow-Headers': 'authorization, content-type, mcp-session-id, mcp-protocol-version',
  'Access-Control-Allow-Methods': 'POST, GET, DELETE, OPTIONS',
}
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })

// deno-lint-ignore no-explicit-any
async function handleRpc(msg: any): Promise<unknown | null> {
  const { id, method, params } = msg ?? {}
  const ok  = (result: unknown) => ({ jsonrpc: '2.0', id, result })
  const err = (code: number, message: string) => ({ jsonrpc: '2.0', id: id ?? null, error: { code, message } })

  if (id === undefined || id === null) return null // notification → no response

  switch (method) {
    case 'initialize': {
      const requested = params?.protocolVersion
      return ok({
        protocolVersion: PROTOCOL_VERSIONS.includes(requested) ? requested : PROTOCOL_VERSIONS[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: SERVER_INFO,
        instructions: INSTRUCTIONS,
      })
    }
    case 'ping':       return ok({})
    case 'tools/list': return ok({ tools: TOOLS })
    case 'tools/call': {
      try {
        const text = await callTool(params?.name, params?.arguments ?? {})
        return ok({ content: [{ type: 'text', text }] })
      } catch (e) {
        return ok({ content: [{ type: 'text', text: `שגיאה: ${e instanceof Error ? e.message : String(e)}` }], isError: true })
      }
    }
    case 'resources/list':         return ok({ resources: [] })
    case 'resources/templates/list': return ok({ resourceTemplates: [] })
    case 'prompts/list':           return ok({ prompts: [] })
    default: return err(-32601, `Method not found: ${method}`)
  }
}

function authorized(req: Request): boolean {
  if (MCP_SECRET.length < 24) return false // refuse to run without a strong secret
  const segs = new URL(req.url).pathname.split('/').filter(Boolean)
  return segs[segs.length - 1] === MCP_SECRET
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (!authorized(req)) return json({ error: 'not found' }, 404)
  if (req.method !== 'POST') return new Response(null, { status: 405, headers: { ...CORS, Allow: 'POST' } })

  let body: unknown
  try { body = await req.json() } catch { return json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }, 400) }

  if (Array.isArray(body)) {
    const out = (await Promise.all(body.map(handleRpc))).filter(r => r !== null)
    return out.length ? json(out) : new Response(null, { status: 202, headers: CORS })
  }
  const res = await handleRpc(body)
  return res === null ? new Response(null, { status: 202, headers: CORS }) : json(res)
})

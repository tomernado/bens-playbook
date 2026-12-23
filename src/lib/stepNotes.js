// Scaling notes inside the preparation steps (shown only when the recipe is scaled).
// Two layers, both suggestions (Ben decides flavor changes):
//  1. Recipe notes (from Supabase, see scaleNotes.js), attached to the first step that matches.
//  2. GENERAL: kitchen rules for every recipe, each shown once, on the first matching step.
// Tab-separated, one note per line. GENERAL: topic, regex, up note, down note. Empty note = nothing to say in that direction.

const GENERAL = `
salt	מלח|מתבלים|מתקנים מליחות|מתקנים תיבול	מלח: תשים קודם בערך 80%–90% מהכמות המחושבת ותשלים בטעימה בסוף. אם המלח הוא אחוז מבצק, בריין או תסיסה, שמים בדיוק.	מלח: בכמות קטנה הטעם מתרכז מהר, אז טועמים לפני שמוסיפים.
spice	תבלינים|פלפל שחור שלם|בוקה|דפנה|ציפורן|מוסקט|קאיין|צ'ילי|חריפות|זעפרן|אניס|פפריקה	תבלינים: שלמים ובוקה בערך 75%. חריף, זעפרן ומוסקט בערך 70%–80%, ומשלימים בטעימה.	
reduce	מצמצמ|צמצום	צמצום: בכמות גדולה זה לוקח הרבה יותר זמן. עוצרים לפי הנפח או המרקם, לא לפי השעון. סיר רחב מקצר.	צמצום: בכמות קטנה זה קורה מהר, ובסיר גדול נשרף. תעבור לסיר קטן ותשגיח.
boil	רתיחה|מרתיחים	רתיחה: סיר מלא לוקח הרבה יותר זמן להגיע לרתיחה. תכניס את זה ללו"ז.	
fry	מטגנים|טיגון	טיגון: בנגלות. אם מעמיסים, השמן מתקרר והאוכל סופג שמן. בצ'יפסר 5 ליטר בערך 500 גרם לנגלה.	
sear	צורבים|צריבה|משחימים|השחמה|מקפיצים|הקפצה	צריבה והשחמה: בנגלות ובשכבה אחת. מחבת עמוסה מאדה במקום להשחים.	
oven	תנור|אופים|אפייה|צולים|צלייה	תנור: הזמן לא מוכפל, הוא תלוי בעובי ובגודל התבנית. נכנסות עד ~3 תבניות; יותר תבניות = מחליפים מדפים באמצע.	תנור: כמות קטנה בתבנית גדולה = שכבה דקה שנאפית מהר. תבדוק מוקדם או תעבור לתבנית קטנה.
emulsion	מזליפים|בזרם|אמולסיה|Monter	אמולסיה: בכמות גדולה מזליפים לאט יותר, בכלי גדול מספיק. אמולסיה חמה (חלמונים וחמאה) עדיף בנגלות של פי 1–2.	אמולסיה: בכמות קטנה בלנדר מוט לא תמיד תופס. כלי צר וגבוה.
blend	בלנדר|טוחנים|טחינה|תרמומיקס|ויטמיקס|מעבד מזון	טחינה: בנגלות לפי נפח הכד של הנינג'ה. טחינה ארוכה מחממת את התערובת.	
rise	שמרים|אבקת אפייה|התפחה	התפחה: בצק גדול מתחמם בלישה ותופח מהר יותר. מים קרים יותר ומדחום (23–24°C בבצק).	
mixer	מיקסר|לשים|לישה	מיקסר 5 ליטר: עד ~1.8 ק"ג בצק לנגלה (פסטה עד 2 ק"ג). מעבר לזה מחלקים לנגלות.	מיקסר: בכמות קטנה הוו לא תופס. אפשר ללוש ביד.
egg	ביצים|חלמונים|חלבונים|ביצה		ביצים: בחצי כמות שוקלים. ביצה בלי קליפה ~50–55 גרם, חלמון ~18–20, חלבון ~30–33.
gel	קסנטן|אגר|ג'לטין	קסנטן, אגר וג'לטין: לפי אחוז מהנוזל, מדויק.	קסנטן, אגר וג'לטין: לפי אחוז מהנוזל. בכמות קטנה צריך משקל של 0.1 גרם.
caramel	קרמל	קרמל: בכמות גדולה מתקרמל לא אחיד, וההתזה כשמוסיפים נוזל חזקה יותר. בנגלות או בסיר רחב.	
cool	מצננים|מקררים|קירור	צינון: כמות גדולה מתקררת לאט. תחלק לכלים רדודים או לאמבט קרח לפני המקרר.	
cover	לכיסוי	נוזל לכיסוי: לא לפי החישוב, אלא עד שמכסה, לפי הסיר.	
`

const parse = raw => raw.trim().split('\n').map(l => l.split('\t'))
const GENERAL_NOTES = parse(GENERAL).map(([topic, re, up, down]) => ({ topic, re: new RegExp(re), up, down }))

const stepText = s => `${s.title || ''} ${s.body || ''}`

// Returns an array (same length as steps) of arrays of { kind: 'recipe'|'general', text }.
export function stepScaleNotes(recipeNumber, steps, factor, recipeNotes = []) {
  const out = steps.map(() => [])
  if (!factor || factor === 1 || !steps.length) return out
  const dir = factor > 1 ? 'up' : 'down'
  for (const r of recipeNotes) {
    if (r.n !== recipeNumber || !r[dir]) continue
    const i = steps.findIndex(s => r.re.test(stepText(s)))
    if (i >= 0) out[i].push({ kind: 'recipe', text: r[dir] })
  }
  for (const g of GENERAL_NOTES) {
    if (!g[dir]) continue
    const i = steps.findIndex(s => g.re.test(stepText(s)))
    if (i >= 0) out[i].push({ kind: 'general', text: g[dir] })
  }
  return out
}

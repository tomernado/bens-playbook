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

const PROTOCOL_VERSIONS = ['2025-06-18', '2025-03-26', '2024-11-05']
const SERVER_INFO = { name: 'bens-playbook', title: "Ben's Playbook – מתכונים", version: '1.0.0' }

// ── Connector instructions (ported from the smooth-action sous-chef prompt) ──
// Per-recipe scaling notes (suggestions) from project file recipes/scaling-risks.md v1, 19.12.2026.
// Same data as src/lib/scaleNotes.js in the app. Shown at the end of get_recipe.
const SCALE_NOTES: Record<number, string> = {
 "1": "🟡 | ×3: צלייה של 8 ק\"ג עצמות לא נכנסת לתבנית אחת, הצפיפות מונעת השחמה. סיר ענק לוקח שעה+ לרתיחה, והצמצום בשעתיים האחרונות איטי יותר. ×0.5: 1.35 ק\"ג עצמות בסיר גדול מתאדה מהר מדי. | מה עושים: צלייה ב-2–3 תבניות בשכבה אחת ובסבבים. בוקה ~75%. מים \"לכיסוי\", לא ×3. מצמצמים עד ~3 ליטר לכל כמות בסיס, לפי נפח ולא שעון. | גבול באטץ': גודל הסיר הגדול שלך = הגבול.",
 "2": "🟡 | תבלינים שלמים (ג'וניפר, כוסברה, פלפל) מתחזקים ×3. כנפיים צפופות בתבנית לא משחימות. | מה עושים: תבלינים שלמים ~75%. צלייה בכמה תבניות. בצל שרוף: מספר ליניארי.",
 "3": "🟢 | כמעט ליניארי. כרוב ושומר יכולים להשתלט בכמות גדולה. | מה עושים: יחס 1 ק\"ג ירקות ל-2 ליטר מים (מהמתכון). שעה בלבד גם ב-×3, לא יותר.",
 "4": "🟢 | ליניארי. המים \"לכיסוי\". | מה עושים: 2 פטריות לפלייטינג: לפי מספר המנות, לא ×.",
 "5": "🟡 | המתכון כתוב לכל 1 ק\"ג (מהמתכון), אז קל להגדיל. הבעיה: כמה סירים נכנסים לתנור, והצריבה בנגלות. ציר: \"עד חצי-שני שלישים מגובה הבשר\", לא 600–800×. | מה עושים: צריבה בנגלות. סיר רחב ונמוך = פחות ציר. גלייז: מצמצמים כל סיר בנפרד או יחד בקלחת רחבה. 15 שעות לא משתנה. | גבול באטץ': מספר הסירים בתנור.",
 "6": "🟡 | ×10: 4 ק\"ג בשר במרינדה של 10 ליטר יין. מספיק יין לכיסוי, לא בהכרח ×10. צמצום 6 ליטר יין לחצי לוקח שעות. | מה עושים: יין במרינדה: לכיסוי בקופסה צרה. צמצום בסיר רחב. מונטה בחמאה: בנגלות של ~600 מ\"ל רוטב. גזרים: מחבת בשכבה אחת, נגלות.",
 "54": "🔴 לזמן | ×3: 6 ק\"ג עצמות ו-9 ליטר מים לא מגיעים ל-85–90°C מהר, ו-25–30 הדקות מתחילות רק מהטמפ'. לבשל יותר מ-30 דקות = מר (מהמתכון). | מה עושים: זמן הבישול נשאר 25–30 דק' מהגעה לטמפ'. עדיף 2 סירים בינוניים מסיר ענק. קירור מהיר: בנגלות.",
 "55": "🔴 | הרפסודה תלויה בשטח הסיר. סיר גבוה מדי = רפסודה עבה שלא מסננת טוב. ×0.5: רפסודה דקה שמתפרקת. | מה עושים: לא יותר מ-2 ליטר בסיר רחב (הכמות במתכון), או 2 סירים במקביל. לא מקטינים מתחת למתכון. | גבול באטץ': 2 ליטר לסיר.",
 "52": "🟡 | פלאמבה עם ×3 ערק = להבה גדולה (בטיחות). זעפרן וסוכר מתחזקים. טחינה בתרמומיקס: נפח מוגבל. | מה עושים: פלאמבה בנגלות. זעפרן ~80% וטועמים. טחינה בכמה סבבים. | גבול באטץ': נפח הבלנדר.",
 "79": "🟡 | ×0.5 בסדר. ×2: צריבה של 25 ק\"ג = שעות. מלח \"לא הכל מראש\" (מהמתכון). | מה עושים: בהקטנה: נוזל עד ⅔ מגובה הבשר, לא חצי מהכמות. מלח בסוף אחרי צמצום. | גבול באטץ': מספר הסירים/גסטרו בתנור.",
 "80": "🟡 | שתי גרסאות שונות (8 ק\"ג ו-11 ק\"ג) לא אותו יחס. מיסו וסויה מלוחים. | מה עושים: לא מכפילים בין הגרסאות. בוחרים גרסה ומכפילים אותה. גריל: בנגלות. | גבול באטץ': שטח הגריל.",
 "81": "🟢 | מלח 1% מהבשר (8 גרם ל-800): ליניארי מדויק. בשר חייב להישאר קר. | מה עושים: ×10: טחינה ועיצוב בנגלות, החזרה למקרר בין נגלות. צריבה: כמה קציצות במחבת בלי להעמיס.",
 "7": "🟡 | ×2 = 3.2 ליטר שמן, לא נכנס לכלי טחינה רגיל. ×0.5 עדיין בסדר בבלנדר מוט. מלח 25 גרם ב-×3 בולט. | מה עושים: בנגלות של באטץ' אחד. מלח ~90% ותיקון. | גבול באטץ': באטץ' אחד = ~2 ק\"ג.",
 "8": "🟡 | תפוקת המח משתנה בין עצמות. השום הקונפי והמלח לפי טעם. | מה עושים: מכפילים לפי משקל המח שיצא בפועל, לא לפי מספר העצמות.",
 "9": "🟡 | אנשובי, פיש סוס ופרמז'ן מלוחים מאוד, מתחזקים. ×0.5 = רבע איולי בכלי גדול. | מה עושים: ×3: אנשובי ופיש סוס ~80% וטועמים. קסנטן לפי 0.15%. | גבול באטץ': באטץ' איולי אחד (מתכון 7).",
 "10": "🔴 | אמולסיה חמה. מעל ~×3 קשה לשמור טמפ' אחידה בבן-מארי, הסבאיון נשבר או מתבשל. ×0.5 = 2 חלמונים, קשה לטרוף. | מה עושים: בנגלות של ×1–×2. שומרים חם בתרמוס/בן-מארי עדין. | גבול באטץ': ×2 לנגלה.",
 "11": "🟡 | ×3 = 6 ליטר חלב, נדבק ונשרף בתחתית. מוסקט וציפורן מתחזקים. | מה עושים: סיר עם תחתית עבה, בחישה מתמדת. מוסקט וציפורן ~75%. בישול 8–10 דק' אחרי הרתיחה לא משתנה.",
 "12": "🟢 | יחס 60 גרם רו לליטר (מהמתכון). | מה עושים: ליניארי. ציר חם.",
 "13": "🔴 | צמצום יין-חומץ ×3 לוקח יותר זמן. אמולסיה חמה שנשברת אם החמאה נכנסת מהר. | מה עושים: צמצום לפי נפח (חצי). חמאה בקצב איטי יותר. מעל ×3: בנגלות. | גבול באטץ': ×3 לנגלה.",
 "14": "🟢 | ליניארי. טרגון משחיר אם קוצצים מוקדם. | מה עושים: טרגון סמוך להרכבה גם בכמות גדולה.",
 "15": "🟢 | ×10 = רו כהה של קילו, נשרף בקלות. | מה עושים: בסיר רחב, בחישה מתמדת.",
 "16": "🟡 | ×3 = 3 ק\"ג חמאה, הקצף והאידוי ארוכים בהרבה, והמוצקים משחימים לא אחיד. | מה עושים: סיר רחב. מקשיבים לסיר (\"משתתק\") ולא לשעון.",
 "17": "🔴 לכלי | הטחינה צריכה להביא את השמן ל-60–65°C מחיכוך (מהמתכון). כמות גדולה בבלנדר לא מתחממת אותו דבר. כמות קטנה מדי לא נטחנת. | מה עושים: בנגלות בגודל המתכון (100 גרם עלים + 200 שמן). מדחום. | גבול באטץ': נגלת בלנדר אחת.",
 "18": "🟢 | חליטה ב-100°C ומצננים. בכמות גדולה השמן מתקרר לאט יותר = מיצוי חזק יותר. | מה עושים: ×3: אפשר לקצר את החליטה מעט. טועמים.",
 "57": "🟡 | השמן לא מכסה גם במקור. ×3 בקלחת גבוהה = חימום לא אחיד. | מה עושים: קלחת רחבה או סו-ויד. הצבע מכתיב את הסוף, לא השעון.",
 "58": "🟡 | חומץ שרי ופפריקה מעושנת מתחזקים. חריכה של הרבה פלפלים = זמן טאבון. | מה עושים: חומץ ופפריקה ~80% ומשלימים בטעימה (המתכון כבר אומר \"כיול ואיזון\").",
 "59": "🔴 | אמולסיה בבלנדר. חמאה חומה ×3 משחימה לא אחיד. סויה ומיסו מלוחים. | מה עושים: בנגלות של ×2. סויה ~85%.",
 "61": "🔴 | צמצום הבסיס (500 גרם ל-140) חייב להיות מדויק. אמולסיה חמה עם חלמונים. | מה עושים: הבסיס: ×3 בקלחת רחבה, שוקלים בסוף. האמולסיה עצמה בנגלות ×1–×2.",
 "62": "🔴 | כמו הולנדז. צמצום 70–80% של חומץ. | מה עושים: צמצום: לפי מה שנשאר (2–3 כפות לכל ×1). אמולסיה בנגלות של ×1. | גבול באטץ': ×1 לנגלה (כבר 16 מנות).",
 "73": "🟡 | קאיין 4–5 גרם ופפריקה מעושנת מתחזקים ×3. קורנפלור: ליניארי. | מה עושים: קאיין ~70% ומשלימים. מלח בסוף (כבר במתכון). בישול 30–35 דק' גם בכמות גדולה, אולי יותר לאידוי.",
 "77": "🟡 | צ'ילי טרי משתנה. תוקף: באותו יום (מהמתכון). | מה עושים: ליניארי (המתכון עצמו נותן ×1.4). צ'ילי לפי טעם. טחינה 15–20 שניות לכל נגלה. לא מכינים יותר מהאירוע.",
 "85": "🟡 | כמו גהי (16): ×3 משחימה לא אחיד. | מה עושים: סיר רחב, לפי צבע וריח.",
 "88": "🟡 | ×0.5 = חלמון אחד, מעבד מזון לא תופס. | מה עושים: לא מקטינים. בהגדלה: ליניארי, מלח ותיקון חומציות. | גבול באטץ': מינימום ×1.",
 "89": "🟡 | צ'ילי ושום מתחזקים. טחינה ארוכה בכמות גדולה מחממת = משחיר. | מה עושים: צ'ילי ושום ~75%. בנגלות קצרות.",
 "91": "🟢 | ליניארי. מתיקות הקלמנטינות משתנה. | מה עושים: דבש וחומץ לפי טעם.",
 "92": "🟢 | ליניארי. | מה עושים: מלח ~90% וטועמים.",
 "103": "🟡 | ×3: הוספת 750 גרם צ'דר לרוטב חם, צריך להוסיף בהדרגה (מהמתכון). בסיס הרו נשרף בכמות גדולה. | מה עושים: בהדרגה. החזקה ב-60–65°C.",
 "104": "🟢 | ליניארי. מלח רק אחרי טעימה (מהמתכון).",
 "105": "🟢 | ליניארי. אמולסיה שנפרדת בחימום (מהמתכון). | מה עושים: טורפים שוב.",
 "108": "🔴 | כמויות מחושבות ולא נבדקו (מהמתכון). חומצת לימון + סודה: ליניארי, אבל קצף רב בכמות גדולה. גבינות ×3 בבת אחת = גושים. | מה עושים: טסט ×1 לפני הגדלה. סיר גבוה לקצף. גבינות בשלוש מנות.",
 "19": "🔴 | בלי תפוקה ידועה. כבר מתכון ענק (5 ק\"ג פטריות). ×0.5: הקורנפלור (200 גרם) הוא לפי צמצום, לא לפי כמות. | מה עושים: לא מכפילים. מקטינים רק לפי הפטריות, והקורנפלור לפי המרקם בסוף. לשקול תפוקה בפעם הבאה. | גבול באטץ': סיר הציר הענק.",
 "20": "🟡 | שני צמצומים לפי נפח יעד (200–250 ו-600–650 מ\"ל ל-×1). ×3 בסיר גבוה = שעות. | מה עושים: מצמצמים לנפח היעד ×3, לא לזמן. סילאן ופלפל ~85%. קסנטן 0.6 גרם ל-600 מ\"ל.",
 "21": "🔴 | קרמל של 450 גרם סוכר (×3) מתקרמל לא אחיד ומסוכן ביציקת החומץ (התזה). | מה עושים: קרמל בנגלות של ×1–×2 בסיר רחב, או אחד גדול בזהירות. אניס ~75%.",
 "22": "🟡 | מלוח. ג'ינג'ר ושום מתחזקים. | מה עושים: ג'ינג'ר ושום ~80%. אמולסיה בכלי גדול מספיק.",
 "23": "🟢 | ליניארי. יוזו בסוף.",
 "24": "🟡 | אמולסיה בבלנדר מוט, 3 דקות טחינה. | מה עושים: בנגלות של ×2.",
 "25": "🟢 | כבר ל-50 סועדים. ליניארי. | מה עושים: נענע סמוך לסרוויס. מלח ~90%.",
 "26": "🔴 | קרמל: כמו 21. | מה עושים: בנגלות.",
 "27": "🟡 | צמצום 60%. ×3 בקלחת צרה = הרבה יותר זמן, ובסוף נשרף בקלות. | מה עושים: קלחת רחבה. עוצרים לפי מרקם על כף (מתעבה עוד בקירור).",
 "28": "🟡 | צ'יפוטלה מתחזק. | מה עושים: צ'יפוטלה ~70% ומשלימים.",
 "29": "🟢 | ליניארי.",
 "76": "🟡 | צמצום 30–40%. אלכוהול חייב להתאדות. | מה עושים: צמצום לפי מרקם. לפי מספר אננסים (מהמתכון: אננס אחד).",
 "86": "🟡 | 3 ק\"ג ירקות = נגלות הקפצה רבות. | מה עושים: הקפצה בנגלות קטנות בווק חם. חליטה יום לפני (מהמתכון). | גבול באטץ': גודל הווק.",
 "87": "🟢 | ליניארי. קורנפלור \"בהדרגה עד שמצפה כף\". | מה עושים: עוצרים לפי מרקם.",
 "30": "🟡 | כבר 2.1 ק\"ג. נפח התרמומיקס מוגבל. שום טרי מתחזק. | מה עושים: בנגלות של ×1. שום טרי ~75%. | גבול באטץ': נגלת תרמומיקס.",
 "31": "🟡 | צמצום 500 ל-100–120 מ\"ל. ×0.5 = 50 מ\"ל, נשרף. | מה עושים: ×3: צמצום לפי נפח. לא מקטינים. | גבול באטץ': מינימום ×1.",
 "32": "🟡 | גודל החצילים משתנה. קסנטן 0.1%. | מה עושים: לפי משקל בשר החציל בפועל. מלח מתחילים ב-6 לכל 600 גרם (מהמתכון).",
 "33": "🟢 | ליניארי. סיר עמוק: השמן לכיסוי. | מה עושים: שמן \"לכיסוי\". 85–90°C חובה.",
 "34": "🟡 | חומצה כפולה (2 חומצים + לימון) ומלח 32 גרם. עגבניות משתנות. | מה עושים: ×3: חומץ ומלח ~85%, מאזנים בבוקר. טחינה בנגלות. | גבול באטץ': נגלת בלנדר.",
 "35": "🟡 | כבר 10 ק\"ג. ×0.5 = טיגון מהיר יותר. | מה עושים: טיגון בנגלות (צ'יפסר). התחמיץ ליניארי. | גבול באטץ': נגלות צ'יפסר.",
 "36": "🟢 | בריין 3.5% מלח: ליניארי מדויק. | מה עושים: הבריין לפי נפח הצנצנות, לא לפי ק\"ג מלפפון.",
 "37": "🟢 | אגר 1%. ×0.5 = 1.5 גרם, צריך משקל 0.1. | מה עושים: ליניארי. בלנדר צריך מספיק נפח.",
 "38": "🟢 | ליניארי. אפייה בשכבה דקה. | מה עושים: יותר תבניות, לא שכבה עבה.",
 "39": "🔴 לכלי | הרבה שאלוט בשמן = השמן לא מתחמם אחיד, הטבעות מזהיבות לא ביחד ונשרפות. | מה עושים: בנגלות של ~400 גרם (המתכון). | גבול באטץ': נגלה = המתכון.",
 "40": "🟢 | ליניארי.",
 "41": "🔴 לכלי | מחבת עמוסה = פטריות מאדות. | מה עושים: שכבה אחת, נגלות של ~500 גרם למחבת.",
 "53": "🟡 | 5 דקות טחינה בבלנדר חזק. נפח מוגבל. שום טרי. | מה עושים: נגלות ×1–×2. שום ~75%.",
 "70": "🟢 | ליניארי.",
 "71": "🔴 לזמן | טפטוף בפיפטה: זמן עבודה ליניארי. האגר מתקשה בזמן הטפטוף. שמן חייב להישאר קר. | מה עושים: ×3: מחממים את הסויה מחדש בין סבבים. 2 כלי שמן, אחד במקפיא בכל רגע.",
 "78": "🟡 | קרמול 4 ק\"ג כרובית (×3) לא נכנס למחבת אחת. כמויות מחושבות (מהמתכון). | מה עושים: קרמול בנגלות במחבת רחבה ואיחוד. טסט ×1.",
 "82": "🟡 | צלייה של 4 ק\"ג ירקות דורשת הרבה תבניות. תפוחי אדמה במועך, לא בבלנדר (מהמתכון). | מה עושים: ×0.5: ציר 250–350. ×2: חלוקה לתבניות.",
 "83": "🟡 | נדבקת. מלח 22 גרם \"להתחלה\" (מהמתכון). | מה עושים: מלח ~85% ומשלימים. סיר עם תחתית עבה.",
 "84": "🔴 לכלי | כמו 41. | מה עושים: נגלות במחבת רחבה מאוד (מהמתכון).",
 "90": "🟢 | צ'ילי ירוק. צריבה בנגלות. | מה עושים: צ'ילי ~80%.",
 "93": "🟢 | ליניארי.",
 "101": "🟢 | אגר 0.95%. | מה עושים: ליניארי.",
 "106": "🟢 | ליניארי. גרידה לא להגזים (מהמתכון). | מה עושים: גרידה ~80%.",
 "107": "🟡 | מלח 3% ליניארי מדויק (בטיחות). צנצנת גדולה = יותר אוויר על פני השטח, יותר סיכון לעובש. | מה עושים: ליניארי. כמה צנצנות קטנות במקום אחת גדולה. משקולת בכל אחת.",
 "42": "🟢 | אחוזי אופה (מהמתכון). 5 ק\"ג בצק לא נכנס למיקסר 5 ליטר. | מה עושים: לפי מספר כדורים. בנגלות במיקסר, טמפ' בצק 23–24°C. | גבול באטץ': ~1.8 ק\"ג בצק לנגלה (לפי 94).",
 "43": "🟢 | ליניארי. ×3 = לישה ידנית של 2 ק\"ג, קשה. | מה עושים: בהגדלה עוברים למתכון 75 במיקסר.",
 "44": "🔴 | 3% שמרים (\"אקספרס\"). ×3 = בצק שתופח מהר מדי, והפיתות האחרונות נאפות כשהבצק כבר מותפח יתר. תנור: 2–3 דקות לפיתה. | מה עושים: בהגדלה: מקטינים שמרים ומאריכים התפחה (הצעה, לבדוק). או בנגלות בצק של ×1 בהפרש 20 דק'. | גבול באטץ': פלדה = כמה פיתות בכל פעם.",
 "45": "🟢 | ליניארי. החמאה מתחממת בסבלאז' של כמות גדולה. | מה עושים: בנגלות או במעבד/מיקסר במהירות נמוכה.",
 "46": "🟢 | ליניארי.",
 "47": "🟢 | ליניארי.",
 "48": "🟢 | אפייה בשכבה דקה. | מה עושים: יותר תבניות.",
 "49": "🟡 | ×3 = 1.35 ליטר מים רותחים על שוקולד בכלי צר, הבלנדר מכניס אוויר. | מה עושים: נגלות ×2. 8 שעות קירור לא משתנות.",
 "50": "🟢 | תלוי בתבנית. תבנית עמוקה יותר = יותר זמן אפייה. | מה עושים: יותר תבניות באותו גובה.",
 "51": "🔴 | מרנג ×3 נופל עד שממלאים את כל הרמקינים. התנור: כמה רמקינים נכנסים בבת אחת. | מה עושים: נגלות של ~6 רמקינים. מרנג טרי לכל נגלה. | גבול באטץ': מספר רמקינים בתנור.",
 "56": "🔴 לכלי | זמן ו-240°C לפי רינג 22–24 (מהמתכון). רינג גדול יותר = מרכז לא מתייצב. | מה עושים: יותר עוגות, לא עוגה גדולה. כמה עוגות בתנור = הבדל בצבע. | גבול באטץ': עוגה אחת לרינג.",
 "60": "🟢 | הבלילה ליניארית. הזמן = כמה סילפאטים.",
 "63": "🟡 | ×3: ייבוש העמילן לוקח יותר, והביצים לפי \"בדיקת V\" (מהמתכון), לא ×3. | מה עושים: ביצים בהדרגה עד V. מיקסר 5 ליטר: ~×2 לנגלה (הצעה).",
 "64": "🟡 | כמו 63. חליטה בנגלות של 20 (מהמתכון). | מה עושים: מוסקט ודיז'ון ~85%. חליטה בנגלות.",
 "65": "🟡 | אבקת אפייה: בלילה שעומדת מאבדת תפיחה. | מה עושים: ×3 = 2–3 נגלות בלילה.",
 "66": "🟡 | ×3: הכאה ידנית 3–4 דקות של 2.3 ק\"ג קשה. מוסקט. | מה עושים: מיקסר עם וו גיטרה (הצעה). מוסקט ~75%.",
 "67": "🟢 | זמן קיפול: ליניארי לגמרי (×10 = 300 גיוזות). | מה עושים: לתכנן שעות עבודה, לא כמויות.",
 "68": "🟢 | קסנטן 2.9% מהמים (יחס מיוחד, מהמתכון). | מה עושים: ליניארי מדויק.",
 "69": "🔴 | הסודה מנפחת פי כמה. ×3 בסיר רגיל = גלישה. סודה חייבת להתפזר מהר בכל המסה. | מה עושים: בנגלות ×1 או סיר עמוק מאוד. | גבול באטץ': נגלה = המתכון.",
 "72": "🟡 | פאט א בומב: סירופ ב-118–121°C. ×0.5 = 50 גרם סוכר, קשה למדוד טמפ'. | מה עושים: לפי מספר תבניות 20×30. ×3 = פאט א בומב בנגלה אחת אפשר במיקסר. לא מקטינים.",
 "74": "🟡 | עד ~1 ק\"ג לפוקאצ'ה, פוקאצ'ה אחת בכל אפייה בבית (בן). | מה עושים: לפי מספר פוקאצ'ות (2 ל-≤10 איש, בן). זמן תנור = מספר פוקאצ'ות × ~25 דק'. | גבול באטץ': 1 ק\"ג/פוקאצ'ה.",
 "75": "🟢 | הגדלה לינארית (מהמתכון). | מה עושים: מעל 2 ק\"ג: נגלות. | גבול באטץ': 2 ק\"ג לנגלה.",
 "94": "🟢 | 3 נגלות של 1.8 ק\"ג (מהמתכון). | מה עושים: ×2 = 6 נגלות + 6+ אפיות. התנור הוא צוואר הבקבוק. | גבול באטץ': 1.8 ק\"ג לנגלה.",
 "95": "🟢 | זמן מחבת ליניארי. | מה עושים: 2 מחבתות במקביל.",
 "96": "🟢 | ליניארי.",
 "97": "🔴 לכלי | תבנית מתכת 20×20 (מהמתכון). קרמל ×3 בסיר אחד מתקרמל לא אחיד. | מה עושים: יותר תבניות. קרמל בנגלות. | גבול באטץ': תבנית אחת.",
 "98": "🟡 | ×3: קרם שמבשלים צריך להגיע לבעבוע, נשרף. קיפול שמנת ביום האירוע. | מה עושים: בסיר עם תחתית עבה, בחישה.",
 "99": "🟡 | שתי גרסאות ביחס שונה (מהמתכון). | מה עושים: בוחרים גרסה. צריבה בנגלות.",
 "100": "🟢",
 "102": "🟡 | ליקר ×3 = פלאמבה גדולה. צמצום. | מה עושים: ליקר ~80%.",
 "109": "🟡 | ג'לטין לפי משקל נוזל. כמויות מחושבות (מהמתכון). | מה עושים: ליניארי מדויק בג'לטין. טסט ×1."
}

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
- ציוד של בן: מיקסר 5 ליטר = ~1.8 ק"ג בצק פוקאצ'ה או 2 ק"ג פסטה לנגלה. תנור בבית = פוקאצ'ה אחת לאפייה (עד ~1 ק"ג בצק). עבודת ידיים (זילוף, קיפול) עולה ליניארית בזמן.
- שינוי טעם אמיתי מחליטים ביחד עם בן. לא משנים מספרים בשקט.

פעולות במסד:
- מתכון חדש מטקסט/תמונה: חלץ בעצמך כותרת, מרכיבים עם כמויות (אחד לשורה), שלבים (בלי מספור), ואז add_recipe. העתק כמויות בדיוק, אל תשלים חסרים. שאל לאיזו קטגוריה אם לא ברור.
- עריכה: update_recipe. מחיקה: רק אחרי שבן אישר במפורש בשיחה, ואז delete_recipe עם confirm=true.
- רשימת קניות: get_ingredients על המתכונים (או על תפריט האירוע), איחוד כמויות בעצמך, חלוקה למחלקות (ירקן, קצב, מקרר, יבשים), צ'קליסט.
- גרסה מותאמת (טבעוני/ללא גלוטן וכו'): get_recipe, התאמה, הצג לבן, ושמור עם add_recipe רק אם ביקש.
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
]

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
      return [
        `# ${line(r)}`,
        `זמן: ${r.cook_time ?? '–'} | הערות: ${r.texture ?? '–'}`,
        `## מרכיבים`, ingLines.join('\n') || '(אין)',
        `## שלבים`, steps.join('\n') || '(אין)',
        ...(SCALE_NOTES[r.recipe_number] ? [`## הערת הכפלה (הצעה)`, SCALE_NOTES[r.recipe_number]] : []),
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

# recipes-mcp — חיבור ספר המתכונים ל-Claude

פונקציית Supabase שחושפת את ספר המתכונים כמחבר (MCP) ל-Claude.
Claude עובד על המנוי, והפונקציה **לא קוראת ל-API של Anthropic בכלל** – רק קוראת וכותבת ל-Supabase.
הצ'אט הישן באתר הוסר ב-19.12.2026.

## כלים
| כלי | מה עושה |
|---|---|
| `list_categories` | קטגוריות + כמות מתכונים |
| `list_recipes` | אינדקס קצר (מספר + שם), אפשר לפי קטגוריה |
| `search_recipes` | חיפוש בשם / הערות / מרכיבים |
| `get_recipe` | מתכון מלא (המתכון השמור) |
| `get_ingredients` | מרכיבים של כמה מתכונים / תפריט האירוע, לרשימת קניות |
| `add_recipe` | מתכון חדש (Claude מחלץ מטקסט או תמונה) |
| `update_recipe` | עריכה, כולל שינוי מספר וקטגוריה |
| `delete_recipe` | מחיקה, רק עם `confirm=true` |
| `event_menu` | הצגה / הוספה / הסרה / ריקון של תפריט האירוע |
| `saved_notes` | הפתקים השמורים באתר: הצגה / שמירה / מחיקה |
| `pantry_stock` | מה יש ומה חסר במזווה, לפי חיפוש או סינון |
| `pantry_set` | עדכון כמות של מוצר במזווה |
| `pantry_lists` | רשימות הקניות וההכנות לפי אירוע |

הנחיות ה"סו-שף" מ-`smooth-action` עברו להוראות של המחבר (`INSTRUCTIONS` בקוד), ו-Claude מקבל אותן אוטומטית.

הערות ההכפלה נקראות מהטבלה `app_data` (מפתח `scale_risk`), לא מהקוד.

## התקנה (פעם אחת)

### דרך הדשבורד (בלי טרמינל)
1. Supabase → הפרויקט → **Edge Functions** → **Deploy a new function** → **Via Editor**.
2. שם הפונקציה: `recipes-mcp`. מדביקים את כל התוכן של `index.ts` ולוחצים Deploy.
3. בהגדרות הפונקציה (Details) מכבים את **Verify JWT** (Enforce JWT verification) ושומרים.
4. **Edge Functions → Secrets** → מוסיפים `MCP_SECRET` עם מחרוזת אקראית ארוכה (24 תווים לפחות). בלי זה הפונקציה מחזירה 404 לכולם.

### או דרך CLI
```bash
supabase secrets set MCP_SECRET=<long-random-string>
supabase functions deploy recipes-mcp --no-verify-jwt
```

### חיבור ב-Claude
claude.ai → Settings → **Connectors** → **Add custom connector**
- Name: `Ben's Playbook`
- URL: `https://<project-ref>.supabase.co/functions/v1/recipes-mcp/<MCP_SECRET>`

אחרי שזה מחובר באתר, זה זמין גם באפליקציה בטלפון.

## אבטחה
הכתובת עם הסוד היא המפתח. לא לשתף אותה. אם דלפה, מחליפים את `MCP_SECRET` ומעדכנים את הכתובת במחבר.

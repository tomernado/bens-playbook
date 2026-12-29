# After Taste - AI Architecture & Governance Rules

## 1. Security & Keys
* **No LLM calls from the site.** The built-in AI chat was retired on 19.12.2026; Ben uses Claude on his subscription through the `recipes-mcp` connector. Do not re-add Anthropic/OpenAI calls or keys to the frontend or to `smooth-action`.
* **Private site:** Login is Supabase Auth with one user (`LOGIN_EMAIL` in `src/lib/supabase.js`); RLS lets only `app_members` in (`supabase/migrations`). Every new table needs RLS and a `members_only` policy.
* **No recipe content in the repo or the site bundle.** Recipe texts and scaling notes live in Supabase only (`app_data` for the notes).
* **Users:** The site uses a fixed single-user id (`bens-playbook`) for bookmarks (`chat_bookmarks`). Keep it.

## 2. Edge Functions
* `smooth-action`: retired, answers 410 to everything. Do not bring it back.
* `recipes-mcp`: the Claude connector (below).

## 3. Defensive Engineering
* **Fault Tolerance:** If a database operation fails, catch the error gracefully without crashing the frontend.
* **Frontend Logic:** Keep the React client a UI/State layer over Supabase.

## 4. Claude Connector (`recipes-mcp`)
* `supabase/functions/recipes-mcp` is a remote MCP server for claude.ai. It makes **no** LLM calls; Claude (on Ben's subscription) does the reasoning and uses its tools to read/write Supabase.
* Auth is a secret last path segment (`MCP_SECRET`, min 24 chars). Deploy with `--no-verify-jwt`.
* Keep tool outputs compact (index lines, single recipe) – never dump the whole DB in one tool result.
* The sous-chef guidance (formerly the chat's system prompt) lives in its `INSTRUCTIONS` constant.

## 5. Pantry page (`/bens-playbook/pantry/`)
* Second Vite page: `pantry/index.html` + `src/pantry/`. Plain DOM code, no React. Same login and session as the recipe site.
* User data is in `pantry_docs` (`stock/<id>`, `lists/<id>`, one jsonb document each; deleted = `del: true`, rows are never removed). Products, recipe amounts, events and preps are in `app_data` (`pantry_items`, `pantry_shop`). None of it may enter the repo or the bundle.
* Never change product ids: stock, lists and receipts hang on them.

# After Taste - AI Architecture & Governance Rules

## 1. Security & Keys
* **STRICT ISOLATION:** Never place LLM API keys (Anthropic, OpenAI, etc.) in the React frontend. All LLM calls MUST route through the Supabase Edge Function (`smooth-action`).
* **RLS & Users:** Recipes and bookmarks must respect the anonymous `user_id` architecture. Do not break the anonymous UUID persistence.

## 2. LLM Cost & Token Management (Survival Mode)
* **Sliding Window:** Never send infinite chat history. Maintain strict array slicing (e.g., `messages.slice(-6)` for Service mode).
* **Dynamic Context (RAG):** Do not send the entire database to the LLM. Rely on the current heuristic RAG (regex/fuzzy matching) to inject only the relevant active recipe.
* **Vision API Economy:** Base64 images are ONE-SHOT. They must be stripped from the local React state immediately after transmission to avoid compounding token costs on subsequent turns.

## 3. Defensive Engineering
* **Structured Output:** When extracting data (Ingest Mode), rely on the strict `<insert_recipe_stream>` XML tagging and JSON parsing. Do not trust free-form AI text for database inserts.
* **Fault Tolerance:** If a database operation fails during AI extraction, catch the error gracefully without crashing the frontend.
* **Frontend Logic:** Keep LLM orchestration logic in the Edge Function, leaving the React client strictly as a UI/State management layer.

import { createClient } from 'npm:@supabase/supabase-js@2'

const SUPABASE_URL         = Deno.env.get('SUPABASE_URL')!
const SUPABASE_SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

const db = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
})

// ── Types ──────────────────────────────────────────────────────────────────
type BookmarkFull = { id: string; message_text: string; recipe_id: string | null; created_at: string; recipes: { title: string } | null }

const CORS = {
  'Access-Control-Allow-Origin':  '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}
const JSON_HEADERS = { ...CORS, 'Content-Type': 'application/json' }

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })

  try {
    const body = await req.json()
    const { action, userId } = body

    // ── Bookmark: save ────────────────────────────────────────────────
    if (action === 'save_bookmark') {
      const { messageText, recipeId } = body
      const { error } = await db.from('chat_bookmarks').insert({
        user_id:      userId,
        message_text: messageText,
        recipe_id:    recipeId ?? null,
      })
      if (error) throw new Error(error.message)
      return new Response(JSON.stringify({ ok: true }), { headers: JSON_HEADERS })
    }

    // ── Bookmark: delete ──────────────────────────────────────────────
    if (action === 'delete_bookmark') {
      const { bookmarkId, messageText } = body
      const q = db.from('chat_bookmarks').delete().eq('user_id', userId)
      if (bookmarkId) q.eq('id', bookmarkId)
      else            q.eq('message_text', messageText)
      await q
      return new Response(JSON.stringify({ ok: true }), { headers: JSON_HEADERS })
    }

    // ── Bookmark: fetch all for user ──────────────────────────────────
    if (action === 'get_bookmarks') {
      const { data: bookmarks } = await db
        .from('chat_bookmarks')
        .select('id, message_text, recipe_id, created_at, recipes(title)')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
      return new Response(
        JSON.stringify({ bookmarks: (bookmarks ?? []) as BookmarkFull[] }),
        { headers: JSON_HEADERS },
      )
    }

    // ── Recipe: delete ────────────────────────────────────────────────
    if (action === 'delete_recipe') {
      const { recipeId } = body
      await db.from('ingredients').delete().eq('recipe_id', recipeId)
      await db.from('event_menu').delete().eq('recipe_id', recipeId)
      await db.from('chat_bookmarks').delete().eq('recipe_id', recipeId)
      const { error } = await db.from('recipes').delete().eq('id', recipeId)
      if (error) throw new Error(error.message)
      return new Response(JSON.stringify({ ok: true }), { headers: JSON_HEADERS })
    }

    // ── Recipe: update number ─────────────────────────────────────────
    if (action === 'update_recipe_number') {
      const { recipeId, newNumber } = body
      const { error } = await db.from('recipes').update({ recipe_number: Number(newNumber) }).eq('id', recipeId)
      if (error) throw new Error(error.message)
      return new Response(JSON.stringify({ ok: true }), { headers: JSON_HEADERS })
    }

    // The built-in AI chat (chat, ingest, shopping list, clone/adapt) was retired on 19.12.2026.
    // Ben now uses Claude on his subscription via the `recipes-mcp` connector, so this
    // function makes no Anthropic API calls anymore.
    return new Response(
      JSON.stringify({ error: 'הצ׳אט באתר הוסר. משתמשים ב-Claude עם המחבר Ben\'s Playbook.' }),
      { status: 410, headers: JSON_HEADERS },
    )
  } catch (err) {
    console.error('[chat] error:', err)
    return new Response(
      JSON.stringify({ error: String(err) }),
      { status: 500, headers: JSON_HEADERS },
    )
  }
})

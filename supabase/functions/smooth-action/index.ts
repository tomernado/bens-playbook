// Retired: the site does not call it. Safe to delete in the dashboard.
// Until then it answers 410 to everything.
Deno.serve(() => new Response(JSON.stringify({ error: 'gone' }), {
  status: 410,
  headers: { 'Content-Type': 'application/json' },
}))

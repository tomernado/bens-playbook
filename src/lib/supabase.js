import { createClient } from '@supabase/supabase-js'

export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
)

// The site has one login user, so the screen asks only for a password.
// Not a secret and not a real mailbox: ".invalid" can never receive a password-reset mail.
export const LOGIN_EMAIL = 'kitchen@after-taste.invalid'

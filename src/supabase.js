// The one connection to the backend. The two values come from .env.local (see .env.example).
// Both are safe to ship in the app: the database's access rules decide what a signed-in person can do.
import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

if (!url || !key) {
  throw new Error('Missing VITE_SUPABASE_URL or VITE_SUPABASE_PUBLISHABLE_KEY. Copy .env.example to .env.local, fill both in, and restart `npm run dev`.')
}

export const supabase = createClient(url, key)

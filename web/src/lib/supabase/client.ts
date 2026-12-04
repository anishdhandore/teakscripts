import { createClient } from '@supabase/supabase-js';
import { isRecoveryUrl, markRecoveryPending } from '../../auth/recovery';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

if (!url || !key) {
  throw new Error('Missing VITE_SUPABASE_URL or VITE_SUPABASE_PUBLISHABLE_KEY. Copy web/.env.example to web/.env.local.');
}

// Read the reset-link marker before the client consumes the URL and strips it.
if (isRecoveryUrl(window.location.hash, window.location.search)) markRecoveryPending();

/** Browser client. The publishable key is public by design; Row Level Security protects the data. */
export const supabase = createClient(url, key, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});

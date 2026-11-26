import { useEffect, useState } from 'react';
import { enabledProviders, type OAuthProvider } from './authHelpers';

/**
 * Social logins switched on in Supabase. Read from the public settings endpoint, so enabling
 * a provider in the dashboard makes its button appear without a redeploy.
 */
export function useAuthProviders(): OAuthProvider[] {
  const [providers, setProviders] = useState<OAuthProvider[]>([]);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`${import.meta.env.VITE_SUPABASE_URL}/auth/v1/settings`, {
      headers: { apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY },
      signal: controller.signal,
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((settings: unknown) => setProviders(enabledProviders(settings)))
      .catch(() => {
        // Settings unavailable: show email and password only.
      });
    return () => controller.abort();
  }, []);

  return providers;
}

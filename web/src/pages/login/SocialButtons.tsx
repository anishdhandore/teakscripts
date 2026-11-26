import { useState } from 'react';
import type { OAuthProvider } from '../../auth/authHelpers';
import { supabase } from '../../lib/supabase/client';
import { ProviderIcon } from './ProviderIcon';

interface SocialButtonsProps {
  providers: readonly OAuthProvider[];
  onError: (message: string) => void;
}

/** One button per social login that's switched on in Supabase. Renders nothing if none are. */
export function SocialButtons({ providers, onError }: SocialButtonsProps) {
  const [pending, setPending] = useState<string | null>(null);
  if (providers.length === 0) return null;

  async function start(provider: OAuthProvider) {
    setPending(provider.id);
    // Come back to /login: it shows any error, or moves a signed-in user on to /app.
    const { error } = await supabase.auth.signInWithOAuth({
      provider: provider.id,
      options: { redirectTo: `${window.location.origin}/login` },
    });
    if (error) {
      setPending(null);
      onError(error.message);
    }
  }

  return (
    <>
      <div className="social">
        {providers.map((p) => (
          <button key={p.id} type="button" className="social-btn" disabled={pending !== null} onClick={() => void start(p)}>
            <ProviderIcon id={p.id} />
            {pending === p.id ? 'Redirecting…' : `Continue with ${p.label}`}
          </button>
        ))}
      </div>
      <p className="divider"><span>or with email</span></p>
    </>
  );
}

import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { AuthContext, type AuthState } from './authContext';
import { supabase } from '../lib/supabase/client';
import { clearRecoveryPending, isRecoveryPending, markRecoveryPending } from './recovery';

interface SessionState {
  readonly session: Session | null;
  readonly isLoading: boolean;
}

/**
 * Restores the saved session on startup, then confirms it with the server. A session saved in
 * this browser can outlive its account (deleted from another device, revoked): in that case
 * we sign out locally instead of letting the app fail against a user that no longer exists.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SessionState>({ session: null, isLoading: true });
  const [isRecovering, setIsRecovering] = useState(isRecoveryPending);

  useEffect(() => {
    let cancelled = false;

    async function restore() {
      const { data } = await supabase.auth.getSession();
      if (!data.session) {
        if (!cancelled) setState({ session: null, isLoading: false });
        return;
      }
      const { error } = await supabase.auth.getUser();
      // Only a definite "this user/session is gone" answer signs out; network errors keep the session.
      if (error && error.status !== undefined && error.status >= 400 && error.status < 500) {
        await supabase.auth.signOut({ scope: 'local' });
        if (!cancelled) setState({ session: null, isLoading: false });
        return;
      }
      if (!cancelled) setState({ session: data.session, isLoading: false });
    }

    void restore();
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') markRecoveryPending();
      if (event === 'SIGNED_OUT') clearRecoveryPending();
      if (cancelled) return;
      setIsRecovering(isRecoveryPending());
      setState({ session, isLoading: false });
    });
    return () => {
      cancelled = true;
      data.subscription.unsubscribe();
    };
  }, []);

  const endRecovery = useCallback(() => {
    clearRecoveryPending();
    setIsRecovering(false);
  }, []);
  const value = useMemo<AuthState>(
    () => ({ ...state, isRecovering: isRecovering && state.session !== null, endRecovery }),
    [state, isRecovering, endRecovery],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

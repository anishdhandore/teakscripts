import type { Session } from '@supabase/supabase-js';
import { createContext, useContext } from 'react';

export interface AuthState {
  readonly session: Session | null;
  /** True until the stored session (if any) has been read on startup. */
  readonly isLoading: boolean;
  /** Signed in through a password-reset link and no new password saved yet. */
  readonly isRecovering: boolean;
  /** Call after the new password is saved. */
  readonly endRecovery: () => void;
}

export const AuthContext = createContext<AuthState>({
  session: null,
  isLoading: true,
  isRecovering: false,
  endRecovery: () => {},
});

export function useAuth(): AuthState {
  return useContext(AuthContext);
}

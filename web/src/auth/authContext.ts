import type { Session } from '@supabase/supabase-js';
import { createContext, useContext } from 'react';

export interface AuthState {
  readonly session: Session | null;
  /** True until the stored session (if any) has been read on startup. */
  readonly isLoading: boolean;
}

export const AuthContext = createContext<AuthState>({ session: null, isLoading: true });

export function useAuth(): AuthState {
  return useContext(AuthContext);
}

/**
 * A "forgot password" link signs the user in so they can choose a new password. Until they do,
 * that session is only good for the reset page: we remember a pending reset and every other
 * signed-in page sends them back to it. Stored in localStorage so other tabs are held too.
 */

const RECOVERY_KEY = 'teakscripts:password-reset-pending';

/** True when the URL is the landing point of a password-reset email link. */
export function isRecoveryUrl(hash: string, search: string): boolean {
  const fromHash = new URLSearchParams(hash.replace(/^#/, '')).get('type');
  const fromQuery = new URLSearchParams(search).get('type');
  return fromHash === 'recovery' || fromQuery === 'recovery';
}

export function markRecoveryPending(): void {
  try {
    localStorage.setItem(RECOVERY_KEY, '1');
  } catch {
    // Storage blocked: the reset page still works, the gate just can't persist across reloads.
  }
}

export function clearRecoveryPending(): void {
  try {
    localStorage.removeItem(RECOVERY_KEY);
  } catch {
    // Nothing stored, nothing to clear.
  }
}

export function isRecoveryPending(): boolean {
  try {
    return localStorage.getItem(RECOVERY_KEY) === '1';
  } catch {
    return false;
  }
}

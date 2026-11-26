import { useState } from 'react';
import { useNavigate } from 'react-router';
import { supabase } from '../../lib/supabase/client';
import { deleteMyAccount } from '../../lib/supabase/resumeRepository';
import { deleteAllUserFiles } from '../../lib/supabase/fileStorage';

interface AccountMenuProps {
  userId: string;
  email: string;
  resumeCount: number;
}

const CONFIRM_WORD = 'DELETE';

/** Signed-in user's email, sign out, and permanent account deletion (typed confirmation). */
export function AccountMenu({ userId, email, resumeCount }: AccountMenuProps) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Leave the protected page first, so the sign-in redirect doesn't win the race.
  async function signOut() {
    navigate('/', { replace: true });
    await supabase.auth.signOut();
  }

  async function deleteAccount() {
    setBusy(true);
    setError(null);
    try {
      // Uploaded files live in storage, not the database, so remove them before the account.
      await deleteAllUserFiles(userId);
      await deleteMyAccount();
      navigate('/', { replace: true });
      // The account no longer exists on the server, so only clear this browser's session.
      await supabase.auth.signOut({ scope: 'local' });
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Something went wrong.');
      setBusy(false);
    }
  }

  return (
    <div className="account">
      <button
        type="button"
        className="account-toggle"
        aria-expanded={open}
        aria-controls="account-panel"
        onClick={() => setOpen((o) => !o)}
      >
        <span className="account-avatar" aria-hidden="true">{email.charAt(0).toUpperCase()}</span>
        <span className="account-email">{email}</span>
      </button>

      {open && (
        <div id="account-panel" className="account-panel">
          {!confirming ? (
            <>
              <button type="button" className="account-action" onClick={() => navigate('/reset-password')}>
                Set or change password
              </button>
              <button type="button" className="account-action" onClick={signOut}>
                Sign out
              </button>
              <button type="button" className="account-action account-danger" onClick={() => setConfirming(true)}>
                Delete account…
              </button>
            </>
          ) : (
            <form
              className="account-confirm"
              onSubmit={(e) => {
                e.preventDefault();
                if (typed === CONFIRM_WORD) void deleteAccount();
              }}
            >
              <p>
                This permanently deletes your account and {resumeCount === 1 ? 'your resume' : `all ${resumeCount} resumes`}.
                It can't be undone.
              </p>
              <label className="field">
                <span className="field-label">Type {CONFIRM_WORD} to confirm</span>
                <input value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
              </label>
              {error && <p className="form-error" role="alert">{error}</p>}
              <div className="account-confirm-row">
                <button type="button" className="tool" onClick={() => { setConfirming(false); setTyped(''); }}>
                  Cancel
                </button>
                <button type="submit" className="btn-danger" disabled={typed !== CONFIRM_WORD || busy}>
                  {busy ? 'Deleting…' : 'Delete forever'}
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
}

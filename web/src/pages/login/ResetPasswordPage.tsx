import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import { useAuth } from '../../auth/authContext';
import { friendlyAuthError, passwordProblem, readAuthRedirectError } from '../../auth/authHelpers';
import { supabase } from '../../lib/supabase/client';
import './login.css';

/**
 * Landing page for the "reset password" email link. The link signs the user in for this one
 * purpose; they choose a new password here and continue to their resumes.
 */
export function ResetPasswordPage() {
  const { session, isLoading } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(() =>
    readAuthRedirectError(window.location.search, window.location.hash),
  );

  if (!isLoading && !session && !error) {
    return <Navigate to="/login" replace />;
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const problem = passwordProblem(password);
    if (problem) return setError(problem);
    setBusy(true);
    setError(null);
    const { error: err } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (err) return setError(friendlyAuthError(err.message));
    navigate('/app', { replace: true });
  }

  return (
    <div className="login">
      <Link to="/" className="login-brand" aria-label="Resumelo home">
        <span className="brand-mark" aria-hidden="true">R</span>
        <span className="brand-name">Resumelo</span>
      </Link>
      <main className="login-card">
        <h1>Choose a new password</h1>
        {error && !session ? (
          <>
            <p className="form-error" role="alert">This link is invalid or has expired: {error}</p>
            <Link to="/login" className="btn-primary login-submit">Back to sign in</Link>
          </>
        ) : (
          <form onSubmit={submit} noValidate>
            <p className="login-lede">You'll use it to sign in from now on.</p>
            <label className="field">
              <span className="field-label">New password</span>
              <input
                type="password"
                autoComplete="new-password"
                autoFocus
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-describedby="password-hint"
              />
              <span id="password-hint" className="field-hint">At least 8 characters, with a letter and a number.</span>
            </label>
            {error && <p className="form-error" role="alert">{error}</p>}
            <button type="submit" className="btn-primary login-submit" disabled={busy || isLoading}>
              {busy ? 'Saving…' : 'Save password'}
            </button>
            <p className="login-switch">
              <Link to="/app">Back to my resumes</Link>
            </p>
          </form>
        )}
      </main>
    </div>
  );
}

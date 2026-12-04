import { useState, type FormEvent } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router';
import { useAuth } from '../../auth/authContext';
import { friendlyAuthError, isRepeatedSignup, passwordProblem, readAuthRedirectError } from '../../auth/authHelpers';
import { useAuthProviders } from '../../auth/useAuthProviders';
import { supabase } from '../../lib/supabase/client';
import { SocialButtons } from './SocialButtons';
import './login.css';

type Mode = 'signin' | 'signup' | 'forgot';
type Sent = { kind: 'confirm' | 'reset'; email: string } | null;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const TITLES: Record<Mode, string> = {
  signin: 'Welcome back',
  signup: 'Create your account',
  forgot: 'Reset your password',
};

export function LoginPage() {
  const { session, isLoading, isRecovering } = useAuth();
  const [params] = useSearchParams();
  const providers = useAuthProviders();
  const [mode, setMode] = useState<Mode>(params.get('mode') === 'signup' ? 'signup' : 'signin');
  const [email, setEmail] = useState(params.get('email') ?? '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<Sent>(null);
  const [error, setError] = useState<string | null>(() =>
    readAuthRedirectError(window.location.search, window.location.hash),
  );

  if (!isLoading && session) return <Navigate to={isRecovering ? '/reset-password' : '/app'} replace />;

  function switchMode(next: Mode) {
    setMode(next);
    setError(null);
    setPassword('');
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const address = email.trim().toLowerCase();
    if (!EMAIL_PATTERN.test(address)) return setError('Enter a valid email address.');
    if (mode === 'signup') {
      const problem = passwordProblem(password);
      if (problem) return setError(problem);
    }
    if (mode === 'signin' && !password) return setError('Enter your password.');

    setBusy(true);
    setError(null);
    const redirect = `${window.location.origin}/login`;
    const result =
      mode === 'signin'
        ? await supabase.auth.signInWithPassword({ email: address, password })
        : mode === 'signup'
          ? await supabase.auth.signUp({ email: address, password, options: { emailRedirectTo: redirect } })
          : await supabase.auth.resetPasswordForEmail(address, { redirectTo: `${window.location.origin}/reset-password` });
    setBusy(false);

    if (result.error) return setError(friendlyAuthError(result.error.message));
    if (mode === 'forgot') return setSent({ kind: 'reset', email: address });
    if (mode === 'signup' && isRepeatedSignup(result.data)) {
      switchMode('signin');
      return setError('You already have an account with this email. Sign in, or use “Forgot password?”.');
    }
    // Sign-up without an immediate session means the email must be confirmed first.
    if (mode === 'signup' && !('session' in result.data && result.data.session)) {
      setSent({ kind: 'confirm', email: address });
    }
    // Otherwise the auth listener picks up the new session and the redirect above takes over.
  }

  async function resendConfirmation() {
    if (!sent) return;
    setBusy(true);
    const { error: err } = await supabase.auth.resend({
      type: 'signup',
      email: sent.email,
      options: { emailRedirectTo: `${window.location.origin}/login` },
    });
    setBusy(false);
    setError(err ? friendlyAuthError(err.message) : null);
  }

  return (
    <div className="login">
      <Link to="/" className="login-brand" aria-label="TeakScripts home">
        <span className="brand-mark" aria-hidden="true">T</span>
        <span className="brand-name">TeakScripts</span>
      </Link>

      <main className="login-card">
        {sent ? (
          <section aria-live="polite">
            <h1>Check your email</h1>
            <p className="login-lede">
              {sent.kind === 'confirm'
                ? <>We sent a confirmation link to <strong>{sent.email}</strong>. Click it to activate your account.</>
                : <>If <strong>{sent.email}</strong> has an account, we sent a link to set a new password.</>}
            </p>
            {error && <p className="form-error" role="alert">{error}</p>}
            <div className="login-alt">
              {sent.kind === 'confirm' && (
                <>
                  <button type="button" className="link-button" disabled={busy} onClick={() => void resendConfirmation()}>
                    Resend the email
                  </button>
                  <span aria-hidden="true">·</span>
                </>
              )}
              <button type="button" className="link-button" onClick={() => { setSent(null); switchMode('signin'); }}>
                Back to sign in
              </button>
            </div>
          </section>
        ) : (
          <>
            <h1>{TITLES[mode]}</h1>
            {mode === 'forgot' ? (
              <p className="login-lede">Enter your email and we'll send you a link to choose a new password.</p>
            ) : (
              <SocialButtons providers={providers} onError={(m) => setError(friendlyAuthError(m))} />
            )}

            <form onSubmit={submit} noValidate>
              <label className="field">
                <span className="field-label">Email</span>
                <input
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  aria-invalid={error ? true : undefined}
                  aria-describedby={error ? 'login-error' : undefined}
                />
              </label>

              {mode !== 'forgot' && (
                <div className="field">
                  <span className="field-label-row">
                    <label htmlFor="password" className="field-label">Password</label>
                    {mode === 'signin' && (
                      <button type="button" className="link-button field-link" onClick={() => switchMode('forgot')}>
                        Forgot password?
                      </button>
                    )}
                  </span>
                  <span className="password-wrap">
                    <input
                      id="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      aria-describedby={mode === 'signup' ? 'password-hint' : undefined}
                    />
                    <button
                      type="button"
                      className="password-toggle"
                      aria-pressed={showPassword}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      onClick={() => setShowPassword((s) => !s)}
                    >
                      {showPassword ? 'Hide' : 'Show'}
                    </button>
                  </span>
                  {mode === 'signup' && (
                    <span id="password-hint" className="field-hint">At least 8 characters, with a letter and a number.</span>
                  )}
                </div>
              )}

              {error && <p id="login-error" className="form-error" role="alert">{error}</p>}

              <button type="submit" className="btn-primary login-submit" disabled={busy}>
                {busy ? 'Please wait…' : mode === 'signin' ? 'Sign in' : mode === 'signup' ? 'Create account' : 'Send reset link'}
              </button>
            </form>

            <p className="login-switch">
              {mode === 'signin' && <>New to TeakScripts? <button type="button" className="link-button" onClick={() => switchMode('signup')}>Create an account</button></>}
              {mode === 'signup' && <>Already have an account? <button type="button" className="link-button" onClick={() => switchMode('signin')}>Sign in</button></>}
              {mode === 'forgot' && <button type="button" className="link-button" onClick={() => switchMode('signin')}>Back to sign in</button>}
            </p>
            {mode === 'signup' && (
              <p className="login-fine">
                By creating an account you agree to the <Link to="/terms">Terms</Link> and <Link to="/privacy">Privacy Policy</Link>.
              </p>
            )}
          </>
        )}
      </main>
    </div>
  );
}

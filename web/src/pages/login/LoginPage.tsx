import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router';
import { useAuth } from '../../auth/authContext';
import { supabase } from '../../lib/supabase/client';
import './login.css';

type Step = 'email' | 'code';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CODE_PATTERN = /^\d{6,10}$/;

function friendlyAuthError(message: string): string {
  if (/rate limit|too many/i.test(message)) return 'Too many attempts. Wait a minute, then try again.';
  if (/expired|invalid/i.test(message)) return 'That code is wrong or has expired. Check the latest email, or send a new code.';
  return message;
}

/**
 * Passwordless sign-in: one form for new and returning users. We email a one-time code
 * (and a sign-in link); entering the code works even if the email is opened on another device.
 */
export function LoginPage() {
  const { session, isLoading } = useAuth();
  const [params] = useSearchParams();
  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState(params.get('email') ?? '');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const autoSent = useRef(false);

  // Coming from the landing page's email form: send the code right away.
  useEffect(() => {
    if (autoSent.current || params.get('send') !== '1' || !email) return;
    autoSent.current = true;
    void sendCode();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!isLoading && session) return <Navigate to="/app" replace />;

  async function sendCode(e?: FormEvent) {
    e?.preventDefault();
    const address = email.trim().toLowerCase();
    if (!EMAIL_PATTERN.test(address)) {
      setError('Enter a valid email address.');
      return;
    }
    setBusy(true);
    setError(null);
    const { error: err } = await supabase.auth.signInWithOtp({
      email: address,
      options: { shouldCreateUser: true, emailRedirectTo: `${window.location.origin}/app` },
    });
    setBusy(false);
    if (err) {
      setError(friendlyAuthError(err.message));
      return;
    }
    setEmail(address);
    setStep('code');
  }

  async function verify(e: FormEvent) {
    e.preventDefault();
    const token = code.replace(/\s/g, '');
    if (!CODE_PATTERN.test(token)) {
      setError('Enter the code from the email.');
      return;
    }
    setBusy(true);
    setError(null);
    const { error: err } = await supabase.auth.verifyOtp({ email, token, type: 'email' });
    setBusy(false);
    if (err) setError(friendlyAuthError(err.message));
    // On success the auth listener updates the session and the redirect above takes over.
  }

  return (
    <div className="login">
      <Link to="/" className="login-brand" aria-label="Resumelo home">
        <span className="brand-mark" aria-hidden="true">R</span>
        <span className="brand-name">Resumelo</span>
      </Link>

      <main className="login-card">
        {step === 'email' ? (
          <form onSubmit={sendCode} noValidate>
            <h1>Sign in or create your account</h1>
            <p className="login-lede">No password. We'll email you a code.</p>
            <label className="field">
              <span className="field-label">Email</span>
              <input
                type="email"
                inputMode="email"
                autoComplete="email"
                autoFocus
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? 'login-error' : undefined}
              />
            </label>
            {error && <p id="login-error" className="form-error" role="alert">{error}</p>}
            <button type="submit" className="btn-primary login-submit" disabled={busy}>
              {busy ? 'Sending…' : 'Continue with email'}
            </button>
            <p className="login-fine">
              By continuing you agree to the <Link to="/terms">Terms</Link> and <Link to="/privacy">Privacy Policy</Link>.
            </p>
          </form>
        ) : (
          <form onSubmit={verify} noValidate>
            <h1>Check your email</h1>
            <p className="login-lede">
              We sent a code to <strong>{email}</strong>. Enter it below, or click the link in the email.
            </p>
            <label className="field">
              <span className="field-label">Code</span>
              <input
                className="code-input"
                inputMode="numeric"
                autoComplete="one-time-code"
                autoFocus
                maxLength={12}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/[^\d\s]/g, ''))}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? 'login-error' : undefined}
              />
            </label>
            {error && <p id="login-error" className="form-error" role="alert">{error}</p>}
            <button type="submit" className="btn-primary login-submit" disabled={busy}>
              {busy ? 'Checking…' : 'Sign in'}
            </button>
            <div className="login-alt">
              <button type="button" className="link-button" onClick={() => void sendCode()} disabled={busy}>
                Send a new code
              </button>
              <span aria-hidden="true">·</span>
              <button type="button" className="link-button" onClick={() => { setStep('email'); setCode(''); setError(null); }}>
                Use a different email
              </button>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}

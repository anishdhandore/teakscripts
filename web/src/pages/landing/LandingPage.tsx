import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { useAuth } from '../../auth/authContext';
import './landing.css';

interface Feature {
  readonly title: string;
  readonly body: string;
  readonly badge?: string;
  readonly className: string;
}

const FEATURES: readonly Feature[] = [
  {
    title: 'See every change as you type',
    body: 'Edit on the left, watch the page update on the right. The PDF is built right in your browser, in milliseconds.',
    className: 'feat-live',
  },
  {
    title: 'A version for every job',
    body: 'Duplicate your resume, tweak it for one role, and keep them all side by side. Pin the ones you use most.',
    className: 'feat-versions',
  },
  {
    title: 'Bring your LaTeX',
    body: 'Upload your .tex project with its class and fonts, and get exactly the PDF you get today.',
    badge: 'Coming soon',
    className: 'feat-latex',
  },
  {
    title: 'Tailor to a job with AI',
    body: 'Paste a job description to get a fit score, the keywords you’re missing, and rewrites you accept or reject.',
    badge: 'Coming soon',
    className: 'feat-ai',
  },
  {
    title: 'Yours alone',
    body: 'Your resumes are private to your account. Delete your account and everything goes with it.',
    className: 'feat-private',
  },
];

const YEAR = new Date().getFullYear();

const STEPS = [
  ['Create your account', 'Sign up with Google, GitHub, LinkedIn, or your email.'],
  ['Write or paste your resume', 'Start from our clean two-column template and fill it in.'],
  ['Make a copy per job, download', 'Tailor each version, then export a polished PDF.'],
] as const;

function SignupForm({ id, dark = false }: { id: string; dark?: boolean }) {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');

  function submit(e: FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams({ mode: 'signup' });
    if (email.trim()) params.set('email', email.trim());
    navigate(`/login?${params.toString()}`);
  }

  return (
    <form className={`signup ${dark ? 'signup-dark' : ''}`} onSubmit={submit}>
      <label htmlFor={id} className="visually-hidden">Email address</label>
      <input
        id={id}
        type="email"
        inputMode="email"
        autoComplete="email"
        placeholder="you@example.com"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />
      <button type="submit" className="btn-primary">Create free account</button>
    </form>
  );
}

export function LandingPage() {
  const { session } = useAuth();

  return (
    <div className="landing">
      <header className="l-nav">
        <Link to="/" className="l-brand" aria-label="TeakScripts home">
          <span className="brand-mark" aria-hidden="true">T</span>
          <span className="brand-name">TeakScripts</span>
        </Link>
        <nav aria-label="Main navigation" className="l-nav-links">
          <a href="#features">Features</a>
          <a href="#how">How it works</a>
          {session ? (
            <Link to="/app" className="btn-primary">Open TeakScripts</Link>
          ) : (
            <>
              <Link to="/login">Sign in</Link>
              <Link to="/login?mode=signup" className="btn-primary">Get started</Link>
            </>
          )}
        </nav>
      </header>

      <main>
        <section className="hero" aria-labelledby="hero-heading">
          <div className="hero-copy">
            <p className="eyebrow">Free resume editor</p>
            <h1 id="hero-heading">
              One resume.
              <br />
              <em>Every job</em> it needs to be.
            </h1>
            <p className="hero-lede">
              Write your resume once, keep a tailored version for each role, and download a polished PDF in seconds.
              All in your browser.
            </p>
            {session ? (
              <Link to="/app" className="btn-primary hero-cta">Open your resumes</Link>
            ) : (
              <SignupForm id="hero-email" />
            )}
            <p className="hero-trust">Free &nbsp;·&nbsp; Your resumes stay private &nbsp;·&nbsp; Works on any device</p>
          </div>

          <figure className="hero-visual" aria-label="A resume being edited in TeakScripts">
            <div className="paper">
              <img src="/landing/resume-sample.svg" width="612" height="792" alt="Sample two-column resume made with TeakScripts" />
            </div>
            <figcaption className="chip chip-live">
              <i aria-hidden="true" /> Up to date in 9 ms
            </figcaption>
            <div className="chip chip-version" aria-hidden="true">
              <span className="chip-label">Editions</span>
              <span>General ★</span>
              <span className="is-on">Backend SWE</span>
              <span>Data Engineer</span>
            </div>
          </figure>
        </section>

        <section id="how" className="how" aria-labelledby="how-heading">
          <h2 id="how-heading">From blank page to sent, in three steps</h2>
          <ol>
            {STEPS.map(([title, body], i) => (
              <li key={title}>
                <span className="how-num" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
                <h3>{title}</h3>
                <p>{body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section id="features" className="features" aria-labelledby="features-heading">
          <h2 id="features-heading">Built for people who care how their resume looks</h2>
          <ul className="bento">
            {FEATURES.map((f) => (
              <li key={f.title} className={`feat ${f.className}`}>
                {f.badge && <span className="badge">{f.badge}</span>}
                <h3>{f.title}</h3>
                <p>{f.body}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="closing" aria-labelledby="closing-heading">
          <h2 id="closing-heading">Your next application deserves its own resume.</h2>
          {session ? (
            <Link to="/app" className="btn-primary">Open your resumes</Link>
          ) : (
            <SignupForm id="closing-email" dark />
          )}
        </section>
      </main>

      <footer className="l-foot">
        <span>© {YEAR} TeakScripts</span>
        <nav aria-label="Legal">
          <Link to="/privacy">Privacy</Link>
          <Link to="/terms">Terms</Link>
        </nav>
      </footer>
    </div>
  );
}

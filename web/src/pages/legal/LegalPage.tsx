import { Link } from 'react-router';
import './legal.css';

interface LegalPageProps {
  kind: 'privacy' | 'terms';
}

const UPDATED = 'November 25, 2026';

function Privacy() {
  return (
    <>
      <h1>Privacy Policy</h1>
      <p className="legal-updated">Last updated {UPDATED}</p>
      <h2>What we collect</h2>
      <ul>
        <li><strong>Your email address</strong>, to create your account and send sign-in codes.</li>
        <li><strong>The resumes you create</strong>, stored in your account so you can open them on any device.</li>
      </ul>
      <h2>How we use it</h2>
      <p>Only to run TeakScripts for you. We don't sell your data, show ads, or share your resumes with anyone.</p>
      <h2>Where it's stored</h2>
      <p>
        Accounts and resumes are stored with Supabase (database and sign-in), and the site is hosted on Vercel. Your
        PDFs are built in your browser, not on our servers.
      </p>
      <h2>Deleting your data</h2>
      <p>
        You can delete your account at any time from the account menu inside the app. This permanently deletes your
        account and every resume in it.
      </p>
    </>
  );
}

function Terms() {
  return (
    <>
      <h1>Terms of Use</h1>
      <p className="legal-updated">Last updated {UPDATED}</p>
      <h2>Using TeakScripts</h2>
      <p>TeakScripts is free to use. Don't use it to break the law, to harm others, or to overload or attack the service.</p>
      <h2>Your content</h2>
      <p>Your resumes belong to you. We only store and process them to provide the service to you.</p>
      <h2>No warranty</h2>
      <p>
        TeakScripts is provided as is. Keep your own copy of anything important by downloading your PDFs. We may change or
        discontinue features, and we'll update these terms when that happens.
      </p>
    </>
  );
}

export function LegalPage({ kind }: LegalPageProps) {
  return (
    <div className="legal">
      <Link to="/" className="login-brand" aria-label="TeakScripts home">
        <span className="brand-mark" aria-hidden="true">T</span>
        <span className="brand-name">TeakScripts</span>
      </Link>
      <main className="legal-body">{kind === 'privacy' ? <Privacy /> : <Terms />}</main>
    </div>
  );
}

/** Pure helpers for the sign-in screens. */

export type OAuthProviderId = 'google' | 'apple' | 'github' | 'linkedin_oidc';

export interface OAuthProvider {
  readonly id: OAuthProviderId;
  readonly label: string;
}

/** Social logins the UI knows how to show, in display order. */
const SUPPORTED_PROVIDERS: readonly OAuthProvider[] = [
  { id: 'google', label: 'Google' },
  { id: 'apple', label: 'Apple' },
  { id: 'github', label: 'GitHub' },
  { id: 'linkedin_oidc', label: 'LinkedIn' },
];

const MIN_PASSWORD_LENGTH = 8;

/** Returns a message describing what's wrong with the password, or null if it's acceptable. */
export function passwordProblem(password: string): string | null {
  if (password.length < MIN_PASSWORD_LENGTH) return `Use at least ${MIN_PASSWORD_LENGTH} characters.`;
  if (!/[A-Za-z]/.test(password)) return 'Include at least one letter.';
  if (!/\d/.test(password)) return 'Include at least one number.';
  return null;
}

/** Reads Supabase's public `/auth/v1/settings` response and returns the social logins that are switched on. */
export function enabledProviders(settings: unknown): OAuthProvider[] {
  if (typeof settings !== 'object' || settings === null) return [];
  const external = (settings as { external?: unknown }).external;
  if (typeof external !== 'object' || external === null) return [];
  const flags = external as Record<string, unknown>;
  return SUPPORTED_PROVIDERS.filter((p) => flags[p.id] === true);
}

export function friendlyAuthError(message: string): string {
  if (/invalid login credentials/i.test(message)) return 'That email or password is wrong.';
  if (/email not confirmed/i.test(message)) return 'Please confirm your email first. Check your inbox for the link.';
  if (/already registered|already exists/i.test(message)) return 'That email already has an account. Sign in instead.';
  if (/rate limit|too many/i.test(message)) return 'Too many attempts. Wait a minute, then try again.';
  return message;
}

/** OAuth and email links come back with errors in the query string or the URL hash. */
export function readAuthRedirectError(search: string, hash: string): string | null {
  for (const raw of [search, hash.replace(/^#/, '?')]) {
    const params = new URLSearchParams(raw);
    const description = params.get('error_description');
    if (description) return description;
    const code = params.get('error');
    if (code) return code.replace(/_/g, ' ');
  }
  return null;
}

/**
 * Supabase answers a sign-up for an email that already has an account with a fake success and
 * sends no email (so the form can't be used to discover accounts). The tell is a user with an
 * empty `identities` list.
 */
export function isRepeatedSignup(data: unknown): boolean {
  if (!data || typeof data !== 'object') return false;
  const user = (data as { user?: unknown }).user;
  if (!user || typeof user !== 'object') return false;
  const identities = (user as { identities?: unknown }).identities;
  return Array.isArray(identities) && identities.length === 0;
}

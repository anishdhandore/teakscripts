import { describe, expect, test } from 'vitest';
import { enabledProviders, friendlyAuthError, isRepeatedSignup, passwordProblem, readAuthRedirectError } from './authHelpers';

describe('passwordProblem', () => {
  test('rejects short passwords', () => {
    expect(passwordProblem('short1')).toMatch(/at least 8/);
  });
  test('rejects passwords without a letter or without a number', () => {
    expect(passwordProblem('12345678')).toMatch(/letter/);
    expect(passwordProblem('abcdefgh')).toMatch(/number/);
  });
  test('accepts a reasonable password', () => {
    expect(passwordProblem('resume2026')).toBeNull();
  });
});

describe('enabledProviders', () => {
  test('keeps only supported providers that are switched on, in display order', () => {
    const settings = { external: { github: true, google: true, linkedin_oidc: false, twitch: true, email: true } };
    expect(enabledProviders(settings).map((p) => p.id)).toEqual(['google', 'github']);
  });
  test('shows Apple right after Google when it is switched on', () => {
    const settings = { external: { apple: true, github: true, google: true } };
    expect(enabledProviders(settings).map((p) => p.id)).toEqual(['google', 'apple', 'github']);
  });
  test('returns nothing for malformed settings', () => {
    expect(enabledProviders(null)).toEqual([]);
    expect(enabledProviders({ external: 'nope' })).toEqual([]);
  });
});

describe('friendlyAuthError', () => {
  test.each([
    ['Invalid login credentials', /email or password is wrong/i],
    ['Email not confirmed', /confirm your email/i],
    ['User already registered', /already has an account/i],
    ['Email rate limit exceeded', /too many/i],
    ['Something odd', /Something odd/],
  ])('maps %s', (raw, expected) => {
    expect(friendlyAuthError(raw)).toMatch(expected);
  });
});

describe('readAuthRedirectError', () => {
  test('reads an OAuth error from the query or the hash', () => {
    expect(readAuthRedirectError('?error=access_denied&error_description=User+cancelled', '')).toBe('User cancelled');
    expect(readAuthRedirectError('', '#error=server_error&error_description=Bad%20config')).toBe('Bad config');
  });
  test('returns null when there is no error', () => {
    expect(readAuthRedirectError('?mode=signup', '#access_token=abc')).toBeNull();
  });
});

describe('isRepeatedSignup', () => {
  test('is true when sign-up returns a user with no identities (the email already has an account)', () => {
    expect(isRepeatedSignup({ user: { identities: [] }, session: null })).toBe(true);
  });
  test('is false for a brand-new sign-up', () => {
    expect(isRepeatedSignup({ user: { identities: [{ id: 'x' }] }, session: null })).toBe(false);
  });
  test('is false when there is no user or the shape is unexpected', () => {
    expect(isRepeatedSignup({ user: null, session: null })).toBe(false);
    expect(isRepeatedSignup(null)).toBe(false);
    expect(isRepeatedSignup({ user: {} })).toBe(false);
  });
});

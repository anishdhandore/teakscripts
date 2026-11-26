import { describe, expect, test } from 'vitest';
import { enabledProviders, friendlyAuthError, passwordProblem, readAuthRedirectError } from './authHelpers';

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

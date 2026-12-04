import { describe, expect, test } from 'vitest';
import { isRecoveryUrl } from './recovery';

describe('isRecoveryUrl', () => {
  test('detects the implicit-flow reset link (#…&type=recovery)', () => {
    expect(isRecoveryUrl('#access_token=abc&expires_in=3600&refresh_token=x&token_type=bearer&type=recovery', '')).toBe(true);
  });
  test('detects type=recovery in the query string too', () => {
    expect(isRecoveryUrl('', '?token_hash=abc&type=recovery')).toBe(true);
  });
  test('ignores sign-up confirmations, magic links, and plain pages', () => {
    expect(isRecoveryUrl('#access_token=abc&type=signup', '')).toBe(false);
    expect(isRecoveryUrl('#access_token=abc&type=magiclink', '')).toBe(false);
    expect(isRecoveryUrl('', '')).toBe(false);
    expect(isRecoveryUrl('#type=recoveryish', '')).toBe(false);
  });
});

import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from './password.js';

describe('password hashing', () => {
  it('verifies the correct password without storing it in plaintext', async () => {
    const plainText = 'a-correct-demo-password';
    const stored = await hashPassword(plainText);
    expect(stored).not.toContain(plainText);
    expect(await verifyPassword(plainText, stored)).toBe(true);
  });

  it('rejects an incorrect password and malformed hash', async () => {
    const stored = await hashPassword('another-demo-password');
    expect(await verifyPassword('incorrect-password', stored)).toBe(false);
    expect(await verifyPassword('anything', 'not-a-hash')).toBe(false);
  });
});

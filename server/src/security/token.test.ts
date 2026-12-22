import { afterEach, describe, expect, it } from 'vitest';
import { issueToken, readToken } from './token.js';

describe('signed session tokens', () => {
  const previousSecret = process.env.JWT_SECRET;
  afterEach(() => {
    if (previousSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousSecret;
  });

  it('round trips valid claims', () => {
    process.env.JWT_SECRET = 'test-only-secret-that-is-long-enough-123';
    const token = issueToken('user-123', 'shopper@example.com');
    expect(readToken(token)).toMatchObject({ sub: 'user-123', email: 'shopper@example.com' });
  });

  it('rejects tampered and malformed tokens', () => {
    process.env.JWT_SECRET = 'test-only-secret-that-is-long-enough-123';
    const token = issueToken('user-123', 'shopper@example.com');
    const [version, payload, supplied] = token.split('.');
    const changedSignature = `${version}.${payload}.${supplied.startsWith('x') ? 'y' : 'x'}${supplied.slice(1)}`;
    expect(readToken(changedSignature)).toBeNull();
    expect(readToken('not-a-session-token')).toBeNull();
  });
});

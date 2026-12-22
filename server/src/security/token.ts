import { createHmac, timingSafeEqual } from 'node:crypto';

type TokenClaims = { sub: string; email: string; iat: number; exp: number };
const tokenLifetimeSeconds = 60 * 60 * 24 * 7;

function secret() {
  const value = process.env.JWT_SECRET;
  if (!value || value.length < 32) throw new Error('JWT_SECRET must contain at least 32 characters.');
  return value;
}
function signature(payload: string) {
  return createHmac('sha256', secret()).update(`v1.${payload}`).digest('base64url');
}

export function issueToken(userId: string, email: string) {
  const now = Math.floor(Date.now() / 1000);
  const claims: TokenClaims = { sub: userId, email, iat: now, exp: now + tokenLifetimeSeconds };
  const payload = Buffer.from(JSON.stringify(claims)).toString('base64url');
  return `v1.${payload}.${signature(payload)}`;
}

export function readToken(token: string): TokenClaims | null {
  const parts = token.split('.');
  if (parts.length !== 3 || parts[0] !== 'v1') return null;
  const [, payload, suppliedSignature] = parts;
  try {
    const expectedSignature = Buffer.from(signature(payload));
    const actualSignature = Buffer.from(suppliedSignature);
    if (expectedSignature.length !== actualSignature.length || !timingSafeEqual(expectedSignature, actualSignature)) return null;
    const claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as Partial<TokenClaims>;
    if (typeof claims.sub !== 'string' || typeof claims.email !== 'string' || typeof claims.exp !== 'number' || claims.exp <= Math.floor(Date.now() / 1000)) return null;
    return claims as TokenClaims;
  } catch {
    return null;
  }
}

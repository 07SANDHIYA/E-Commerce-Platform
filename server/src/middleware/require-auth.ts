import type { Request, RequestHandler } from 'express';
import { ApiError } from '../lib/api-error.js';
import { readToken } from '../security/token.js';

export type AuthRequest = Request & { auth?: { userId: string; email: string } };

export const requireAuth: RequestHandler = (request, _response, next) => {
  const header = request.header('authorization');
  if (!header?.startsWith('Bearer ')) return next(new ApiError(401, 'Sign in to continue.', 'AUTH_REQUIRED'));
  const claims = readToken(header.slice(7));
  if (!claims) return next(new ApiError(401, 'Your session is invalid or has expired.', 'INVALID_SESSION'));
  (request as AuthRequest).auth = { userId: claims.sub, email: claims.email };
  next();
};

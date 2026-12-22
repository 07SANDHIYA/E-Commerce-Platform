import { Types } from 'mongoose';
import type { AuthRequest } from '../middleware/require-auth.js';
import { ApiError } from './api-error.js';

export function authUserId(request: AuthRequest) {
  const userId = request.auth?.userId;
  if (!userId || !Types.ObjectId.isValid(userId)) throw new ApiError(401, 'Sign in to continue.', 'AUTH_REQUIRED');
  return new Types.ObjectId(userId);
}

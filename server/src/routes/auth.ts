import { Router, type RequestHandler } from 'express';
import mongoose from 'mongoose';
import { ApiError } from '../lib/api-error.js';
import { requireAuth, type AuthRequest } from '../middleware/require-auth.js';
import { UserModel } from '../models/user.js';
import { hashPassword, verifyPassword } from '../security/password.js';
import { issueToken } from '../security/token.js';

export const authRouter = Router();
const asyncRoute = (handler: RequestHandler): RequestHandler => (request, response, next) => {
  Promise.resolve(handler(request, response, next)).catch(next);
};
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

authRouter.post('/register', asyncRoute(async (request, response) => {
  const { name, email, password, phone = '' } = request.body ?? {};
  if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 80) throw new ApiError(400, 'Name must be between 2 and 80 characters.', 'INVALID_NAME');
  if (typeof email !== 'string' || email.length > 254 || !emailPattern.test(email.trim())) throw new ApiError(400, 'Enter a valid email address.', 'INVALID_EMAIL');
  if (typeof password !== 'string' || password.length < 10 || password.length > 128) throw new ApiError(400, 'Password must be between 10 and 128 characters.', 'INVALID_PASSWORD');
  if (typeof phone !== 'string' || (phone && !/^[6-9]\d{9}$/.test(phone))) throw new ApiError(400, 'Phone must be a valid 10-digit Indian mobile number.', 'INVALID_PHONE');

  const normalizedEmail = email.trim().toLowerCase();
  if (await UserModel.exists({ email: normalizedEmail })) throw new ApiError(409, 'An account with this email already exists.', 'EMAIL_IN_USE');
  try {
    const user = await UserModel.create({ name: name.trim(), email: normalizedEmail, phone, passwordHash: await hashPassword(password) });
    response.status(201).json({ data: { token: issueToken(String(user._id), user.email), user: { id: String(user._id), name: user.name, email: user.email, phone: user.phone } } });
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 11000) throw new ApiError(409, 'An account with this email already exists.', 'EMAIL_IN_USE');
    throw error;
  }
}));

authRouter.post('/login', asyncRoute(async (request, response) => {
  const { email, password } = request.body ?? {};
  if (typeof email !== 'string' || typeof password !== 'string' || email.length > 254 || password.length > 128) {
    throw new ApiError(400, 'Email and password are required.', 'INVALID_CREDENTIALS');
  }
  const user = await UserModel.findOne({ email: email.trim().toLowerCase() }).select('+passwordHash');
  const passwordMatches = user ? await verifyPassword(password, user.passwordHash) : false;
  if (!user || !passwordMatches) throw new ApiError(401, 'Email or password is incorrect.', 'INVALID_CREDENTIALS');
  response.json({ data: { token: issueToken(String(user._id), user.email), user: { id: String(user._id), name: user.name, email: user.email, phone: user.phone } } });
}));

authRouter.get('/me', requireAuth, asyncRoute(async (request, response) => {
  const authRequest = request as AuthRequest;
  const user = await UserModel.findById(authRequest.auth?.userId).lean();
  if (!user) throw new ApiError(401, 'The account for this session no longer exists.', 'INVALID_SESSION');
  response.json({ data: { id: String(user._id), name: user.name, email: user.email, phone: user.phone } });
}));

authRouter.patch('/me', requireAuth, asyncRoute(async (request, response) => {
  const authRequest = request as AuthRequest;
  const { name, phone } = request.body ?? {};
  if (name !== undefined && (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 80)) throw new ApiError(400, 'Name must be between 2 and 80 characters.', 'INVALID_NAME');
  if (phone !== undefined && (typeof phone !== 'string' || (phone && !/^[6-9]\d{9}$/.test(phone)))) throw new ApiError(400, 'Phone must be a valid 10-digit Indian mobile number.', 'INVALID_PHONE');
  if (name === undefined && phone === undefined) throw new ApiError(400, 'Provide a profile field to update.', 'EMPTY_UPDATE');
  const updates: { name?: string; phone?: string } = {};
  if (name !== undefined) updates.name = name.trim();
  if (phone !== undefined) updates.phone = phone;
  const user = await UserModel.findByIdAndUpdate(authRequest.auth?.userId, updates, { new: true, runValidators: true });
  if (!user) throw new ApiError(404, 'Account not found.');
  response.json({ data: { id: String(user._id), name: user.name, email: user.email, phone: user.phone } });
}));

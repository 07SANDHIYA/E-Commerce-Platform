import { Router, type RequestHandler } from 'express';
import { ApiError } from '../lib/api-error.js';
import { authUserId } from '../lib/auth-user-id.js';
import { asyncRoute } from '../lib/async-route.js';
import { requireAuth, type AuthRequest } from '../middleware/require-auth.js';
import { UserModel } from '../models/user.js';

export const addressRouter = Router();
addressRouter.use(requireAuth);

function validateAddress(input: unknown) {
  if (!input || typeof input !== 'object') throw new ApiError(400, 'Address details are required.', 'INVALID_ADDRESS');
  const value = input as Record<string, unknown>;
  const fields = ['name', 'phone', 'line1', 'city', 'state', 'postalCode'] as const;
  for (const field of fields) if (typeof value[field] !== 'string' || !(value[field] as string).trim()) throw new ApiError(400, `Address ${field} is required.`, 'INVALID_ADDRESS');
  if ((value.name as string).trim().length > 80 || (value.line1 as string).trim().length > 240 || (value.city as string).trim().length > 80 || (value.state as string).trim().length > 80) {
    throw new ApiError(400, 'One or more address fields are too long.', 'INVALID_ADDRESS');
  }
  if (!/^[6-9]\d{9}$/.test(value.phone as string)) throw new ApiError(400, 'Phone must be a valid 10-digit Indian mobile number.', 'INVALID_PHONE');
  if (!/^\d{6}$/.test(value.postalCode as string)) throw new ApiError(400, 'PIN code must contain 6 digits.', 'INVALID_POSTAL_CODE');
  const label = value.label ?? 'Home';
  if (!['Home', 'Work', 'Other'].includes(String(label))) throw new ApiError(400, 'Address label is not supported.', 'INVALID_ADDRESS_LABEL');
  return { label, name: (value.name as string).trim(), phone: value.phone, line1: (value.line1 as string).trim(), city: (value.city as string).trim(), state: (value.state as string).trim(), postalCode: value.postalCode };
}

addressRouter.get('/', asyncRoute(async (request, response) => {
  const user = await UserModel.findById(authUserId(request as AuthRequest)).select('addresses').lean();
  if (!user) throw new ApiError(404, 'Account not found.');
  response.json({ data: user.addresses ?? [] });
}));

addressRouter.post('/', asyncRoute(async (request, response) => {
  const user = await UserModel.findById(authUserId(request as AuthRequest));
  if (!user) throw new ApiError(404, 'Account not found.');
  user.addresses.push(validateAddress(request.body) as never);
  await user.save();
  response.status(201).json({ data: user.addresses[user.addresses.length - 1] });
}));

const updateAddress: RequestHandler = asyncRoute(async (request, response) => {
  const user = await UserModel.findById(authUserId(request as AuthRequest));
  if (!user) throw new ApiError(404, 'Account not found.');
  const address = user.addresses.id(request.params.id);
  if (!address) throw new ApiError(404, 'Address not found.');
  Object.assign(address, validateAddress(request.body));
  await user.save();
  response.json({ data: address });
});
addressRouter.put('/:id', updateAddress);

addressRouter.delete('/:id', asyncRoute(async (request, response) => {
  const user = await UserModel.findById(authUserId(request as AuthRequest));
  if (!user) throw new ApiError(404, 'Account not found.');
  const address = user.addresses.id(request.params.id);
  if (!address) throw new ApiError(404, 'Address not found.');
  address.deleteOne();
  await user.save();
  response.status(204).end();
}));

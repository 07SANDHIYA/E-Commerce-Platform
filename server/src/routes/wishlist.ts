import { Router } from 'express';
import mongoose, { Types } from 'mongoose';
import { authUserId } from '../lib/auth-user-id.js';
import { asyncRoute } from '../lib/async-route.js';
import { ApiError } from '../lib/api-error.js';
import { requireAuth, type AuthRequest } from '../middleware/require-auth.js';
import { ProductModel } from '../models/product.js';
import { UserModel } from '../models/user.js';

export const wishlistRouter = Router();
wishlistRouter.use(requireAuth);

wishlistRouter.get('/', asyncRoute(async (request, response) => {
  const user = await UserModel.findById(authUserId(request as AuthRequest)).select('wishlist').lean();
  if (!user) throw new ApiError(404, 'Account not found.');
  response.json({ data: { productIds: (user.wishlist ?? []).map(String) } });
}));

wishlistRouter.post('/:productId', asyncRoute(async (request, response) => {
  const userId = authUserId(request as AuthRequest);
  if (!mongoose.isValidObjectId(request.params.productId)) throw new ApiError(400, 'Product identifier is invalid.', 'INVALID_ID');
  const productId = new Types.ObjectId(request.params.productId);
  const productExists = await ProductModel.exists({ _id: productId, isActive: true });
  if (!productExists) throw new ApiError(404, 'Product not found.');
  await UserModel.updateOne({ _id: userId }, { $addToSet: { wishlist: productId } });
  response.status(204).end();
}));

wishlistRouter.delete('/:productId', asyncRoute(async (request, response) => {
  const userId = authUserId(request as AuthRequest);
  if (!mongoose.isValidObjectId(request.params.productId)) throw new ApiError(400, 'Product identifier is invalid.', 'INVALID_ID');
  await UserModel.updateOne({ _id: userId }, { $pull: { wishlist: new Types.ObjectId(request.params.productId) } });
  response.status(204).end();
}));

import { Router, type RequestHandler } from 'express';
import mongoose, { Types } from 'mongoose';
import { ApiError } from '../lib/api-error.js';
import { authUserId } from '../lib/auth-user-id.js';
import { asyncRoute } from '../lib/async-route.js';
import { requireAuth, type AuthRequest } from '../middleware/require-auth.js';
import { ProductModel } from '../models/product.js';
import { ReviewModel } from '../models/review.js';
import { UserModel } from '../models/user.js';

export const reviewRouter = Router();
const reviewProductId: RequestHandler = (request, _response, next) => {
  if (!mongoose.isValidObjectId(request.params.productId)) return next(new ApiError(400, 'Product identifier is invalid.', 'INVALID_ID'));
  next();
};
reviewRouter.param('productId', reviewProductId);

reviewRouter.get('/:productId/reviews', asyncRoute(async (request, response) => {
  const productId = new Types.ObjectId(request.params.productId);
  const page = Number(request.query.page ?? 1);
  const limit = Number(request.query.limit ?? 10);
  if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 50) throw new ApiError(400, 'Review page and limit are invalid.', 'INVALID_QUERY');
  const exists = await ProductModel.exists({ _id: productId, isActive: true });
  if (!exists) throw new ApiError(404, 'Product not found.');
  const [items, total] = await Promise.all([
    ReviewModel.find({ productId }).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    ReviewModel.countDocuments({ productId }),
  ]);
  response.json({ data: { items: items.map((review) => ({ id: String(review._id), reviewerName: review.reviewerName, rating: review.rating, comment: review.comment, createdAt: review.createdAt })), pagination: { page, limit, total, pages: Math.ceil(total / limit) } } });
}));

reviewRouter.post('/:productId/reviews', requireAuth, asyncRoute(async (request, response) => {
  const userId = authUserId(request as AuthRequest);
  const productId = new Types.ObjectId(request.params.productId);
  const { rating, comment } = request.body ?? {};
  if (!Number.isInteger(rating) || Number(rating) < 1 || Number(rating) > 5) throw new ApiError(400, 'Rating must be a whole number from 1 to 5.', 'INVALID_RATING');
  if (typeof comment !== 'string' || comment.trim().length < 10 || comment.trim().length > 1000) throw new ApiError(400, 'Review text must be between 10 and 1000 characters.', 'INVALID_REVIEW');
  const [product, user] = await Promise.all([
    ProductModel.findOne({ _id: productId, isActive: true }).select('_id rating reviewCount'),
    UserModel.findById(userId).select('name'),
  ]);
  if (!product) throw new ApiError(404, 'Product not found.');
  if (!user) throw new ApiError(401, 'Account not found for this session.', 'INVALID_SESSION');
  try {
    const review = await ReviewModel.create({ productId, userId, reviewerName: user.name, rating, comment: comment.trim() });
    const now = new Date();
    await ProductModel.collection.updateOne({ _id: productId }, [{
      $set: {
        rating: { $divide: [{ $add: [{ $multiply: ['$rating', '$reviewCount'] }, Number(rating)] }, { $add: ['$reviewCount', 1] }] },
        reviewCount: { $add: ['$reviewCount', 1] },
        updatedAt: now,
      },
    }]);
    response.status(201).json({ data: { id: String(review._id), reviewerName: review.reviewerName, rating: review.rating, comment: review.comment, createdAt: review.createdAt } });
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 11000) throw new ApiError(409, 'You have already reviewed this product.', 'REVIEW_EXISTS');
    throw error;
  }
}));

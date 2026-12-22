import { Router } from 'express';
import mongoose, { Types } from 'mongoose';
import { authUserId } from '../lib/auth-user-id.js';
import { asyncRoute } from '../lib/async-route.js';
import { ApiError } from '../lib/api-error.js';
import { priceLines } from '../lib/pricing.js';
import { requireAuth, type AuthRequest } from '../middleware/require-auth.js';
import { CartModel } from '../models/cart.js';
import { ProductModel } from '../models/product.js';

export const cartRouter = Router();
cartRouter.use(requireAuth);

function parseProductId(value: unknown) {
  if (typeof value !== 'string' || !mongoose.isValidObjectId(value)) throw new ApiError(400, 'Product identifier is invalid.', 'INVALID_ID');
  return new Types.ObjectId(value);
}
function parseQuantity(value: unknown) {
  if (!Number.isInteger(value) || Number(value) < 1 || Number(value) > 99) throw new ApiError(400, 'Quantity must be a whole number between 1 and 99.', 'INVALID_QUANTITY');
  return Number(value);
}

cartRouter.get('/', asyncRoute(async (request, response) => {
  const userId = authUserId(request as AuthRequest);
  const cart = await CartModel.findOne({ userId }).lean();
  if (!cart?.items.length) {
    response.json({ data: { items: [], summary: priceLines([]) } });
    return;
  }
  const products = await ProductModel.find({ _id: { $in: cart.items.map((item) => item.productId) }, isActive: true }).lean();
  const productMap = new Map(products.map((product) => [String(product._id), product]));
  const items = cart.items.flatMap((item) => {
    const product = productMap.get(String(item.productId));
    if (!product) return [];
    return [{ productId: String(product._id), name: product.name, brand: product.brand, image: product.images[0], quantity: item.quantity, unitPrice: product.price, compareAtPrice: product.compareAtPrice, stock: product.stock, inStock: product.stock >= item.quantity }];
  });
  response.json({ data: { items, summary: priceLines(items) } });
}));

cartRouter.post('/items', asyncRoute(async (request, response) => {
  const userId = authUserId(request as AuthRequest);
  const productId = parseProductId(request.body?.productId);
  const quantity = parseQuantity(request.body?.quantity);
  const product = await ProductModel.findOne({ _id: productId, isActive: true }).lean();
  if (!product) throw new ApiError(404, 'Product not found.');
  if (product.stock < quantity) throw new ApiError(409, 'Requested quantity is not available.', 'INSUFFICIENT_STOCK');
  let cart = await CartModel.findOneAndUpdate({ userId }, { $setOnInsert: { userId, items: [] } }, { upsert: true, new: true });
  if (!cart) throw new ApiError(500, 'Cart could not be loaded.', 'CART_UNAVAILABLE');
  const current = cart.items.find((item) => String(item.productId) === String(productId));
  if (current) {
    const nextQuantity = current.quantity + quantity;
    if (nextQuantity > 99 || nextQuantity > product.stock) throw new ApiError(409, 'Requested quantity is not available.', 'INSUFFICIENT_STOCK');
    await CartModel.updateOne({ userId, 'items.productId': productId }, { $inc: { 'items.$.quantity': quantity } });
  } else {
    await CartModel.updateOne({ userId }, { $push: { items: { productId, quantity } } });
  }
  const updatedCart = await CartModel.findOne({ userId });
  if (!updatedCart) throw new ApiError(500, 'Cart could not be loaded.', 'CART_UNAVAILABLE');
  response.status(200).json({ data: { items: updatedCart.items.map((item) => ({ productId: String(item.productId), quantity: item.quantity })) } });
}));

cartRouter.patch('/items/:productId', asyncRoute(async (request, response) => {
  const userId = authUserId(request as AuthRequest);
  const productId = parseProductId(request.params.productId);
  const quantity = parseQuantity(request.body?.quantity);
  const product = await ProductModel.findOne({ _id: productId, isActive: true }).select('stock').lean();
  if (!product) throw new ApiError(404, 'Product not found.');
  if (quantity > product.stock) throw new ApiError(409, 'Requested quantity is not available.', 'INSUFFICIENT_STOCK');
  const result = await CartModel.updateOne({ userId, 'items.productId': productId }, { $set: { 'items.$.quantity': quantity } });
  if (!result.matchedCount) throw new ApiError(404, 'Cart item not found.');
  response.json({ data: { productId: String(productId), quantity } });
}));

cartRouter.delete('/items/:productId', asyncRoute(async (request, response) => {
  const userId = authUserId(request as AuthRequest);
  const productId = parseProductId(request.params.productId);
  const result = await CartModel.updateOne({ userId }, { $pull: { items: { productId } } });
  if (!result.modifiedCount) throw new ApiError(404, 'Cart item not found.');
  response.status(204).end();
}));

import { Router, type RequestHandler } from 'express';
import mongoose from 'mongoose';
import { ApiError } from '../lib/api-error.js';
import { ProductModel, productCategories } from '../models/product.js';

export const productRouter = Router();
const asyncRoute = (handler: RequestHandler): RequestHandler => (request, response, next) => {
  Promise.resolve(handler(request, response, next)).catch(next);
};
const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

productRouter.get('/', asyncRoute(async (request, response) => {
  const { q, category, brand, sort = 'popular' } = request.query;
  const page = Number(request.query.page ?? 1);
  const limit = Number(request.query.limit ?? 20);
  const minPrice = request.query.minPrice === undefined ? undefined : Number(request.query.minPrice);
  const maxPrice = request.query.maxPrice === undefined ? undefined : Number(request.query.maxPrice);
  const minRating = request.query.minRating === undefined ? undefined : Number(request.query.minRating);

  if (!Number.isInteger(page) || page < 1) throw new ApiError(400, 'Page must be a positive integer.', 'INVALID_QUERY');
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new ApiError(400, 'Limit must be between 1 and 100.', 'INVALID_QUERY');
  if (category && (typeof category !== 'string' || !productCategories.includes(category as typeof productCategories[number]))) {
    throw new ApiError(400, 'Category is not supported.', 'INVALID_CATEGORY');
  }
  if ([minPrice, maxPrice, minRating].some((value) => value !== undefined && !Number.isFinite(value))) {
    throw new ApiError(400, 'Price and rating filters must be valid numbers.', 'INVALID_QUERY');
  }
  if ((minPrice !== undefined && minPrice < 0) || (maxPrice !== undefined && maxPrice < 0) ||
      (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice)) {
    throw new ApiError(400, 'The price range is invalid.', 'INVALID_PRICE_RANGE');
  }
  if (minRating !== undefined && (minRating < 0 || minRating > 5)) {
    throw new ApiError(400, 'Minimum rating must be between 0 and 5.', 'INVALID_RATING');
  }
  if (!['popular', 'price-asc', 'price-desc', 'rating'].includes(String(sort))) {
    throw new ApiError(400, 'Sort must be popular, price-asc, price-desc, or rating.', 'INVALID_SORT');
  }

  const filter: Record<string, unknown> = { isActive: true };
  if (category) filter.category = category;
  if (brand) {
    if (typeof brand !== 'string' || brand.trim().length < 1 || brand.length > 80) throw new ApiError(400, 'Brand filter is invalid.', 'INVALID_BRAND');
    filter.brand = new RegExp(`^${escapeRegex(brand.trim())}$`, 'i');
  }
  if (q !== undefined) {
    if (typeof q !== 'string' || q.trim().length > 100) throw new ApiError(400, 'Search text must be at most 100 characters.', 'INVALID_QUERY');
    if (q.trim()) filter.$text = { $search: q.trim() };
  }
  if (minPrice !== undefined || maxPrice !== undefined) {
    filter.price = { ...(minPrice === undefined ? {} : { $gte: minPrice }), ...(maxPrice === undefined ? {} : { $lte: maxPrice }) };
  }
  if (minRating !== undefined) filter.rating = { $gte: minRating };
  const sortMap = { popular: { reviewCount: -1, rating: -1 }, 'price-asc': { price: 1 }, 'price-desc': { price: -1 }, rating: { rating: -1, reviewCount: -1 } } as const;
  const [items, total] = await Promise.all([
    ProductModel.find(filter).sort(sortMap[sort as keyof typeof sortMap]).skip((page - 1) * limit).limit(limit).lean(),
    ProductModel.countDocuments(filter),
  ]);
  response.json({ data: items.map(toProductDto), pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
}));

productRouter.get('/:id', asyncRoute(async (request, response) => {
  if (!mongoose.isValidObjectId(request.params.id)) throw new ApiError(400, 'The product identifier is invalid.', 'INVALID_ID');
  const product = await ProductModel.findOne({ _id: request.params.id, isActive: true }).lean();
  if (!product) throw new ApiError(404, 'Product not found.');
  response.json({ data: toProductDto(product) });
}));

function toProductDto(product: Record<string, unknown>) {
  const id = String(product._id);
  const price = Number(product.price);
  const compareAtPrice = Number(product.compareAtPrice);
  return {
    id, name: product.name, description: product.description, brand: product.brand,
    category: product.category, price, compareAtPrice,
    discountPercent: compareAtPrice > price ? Math.round((1 - price / compareAtPrice) * 100) : 0,
    images: product.images, rating: product.rating, reviewCount: product.reviewCount,
    stock: product.stock, inStock: Number(product.stock) > 0,
  };
}

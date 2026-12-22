import { randomBytes } from 'node:crypto';
import { Router } from 'express';
import mongoose, { Types } from 'mongoose';
import { ApiError } from '../lib/api-error.js';
import { authUserId } from '../lib/auth-user-id.js';
import { asyncRoute } from '../lib/async-route.js';
import { priceLines } from '../lib/pricing.js';
import { requireAuth, type AuthRequest } from '../middleware/require-auth.js';
import { CartModel } from '../models/cart.js';
import { OrderModel, type OrderAddress, type OrderProductSnapshot } from '../models/order.js';
import { ProductModel } from '../models/product.js';
import { UserModel } from '../models/user.js';

export const orderRouter = Router();
orderRouter.use(requireAuth);

function validateOrderAddress(input: unknown): OrderAddress {
  if (!input || typeof input !== 'object') throw new ApiError(400, 'Delivery address is required.', 'INVALID_ADDRESS');
  const value = input as Record<string, unknown>;
  const keys = ['name', 'phone', 'line1', 'city', 'state', 'postalCode'] as const;
  for (const key of keys) if (typeof value[key] !== 'string' || !(value[key] as string).trim()) throw new ApiError(400, `Address ${key} is required.`, 'INVALID_ADDRESS');
  if (!/^[6-9]\d{9}$/.test(value.phone as string)) throw new ApiError(400, 'Phone must be a valid 10-digit Indian mobile number.', 'INVALID_PHONE');
  if (!/^\d{6}$/.test(value.postalCode as string)) throw new ApiError(400, 'PIN code must contain 6 digits.', 'INVALID_POSTAL_CODE');
  if ((value.name as string).trim().length > 80 || (value.line1 as string).trim().length > 240 || (value.city as string).trim().length > 80 || (value.state as string).trim().length > 80) {
    throw new ApiError(400, 'One or more address fields are too long.', 'INVALID_ADDRESS');
  }
  return { name: (value.name as string).trim(), phone: value.phone as string, line1: (value.line1 as string).trim(), city: (value.city as string).trim(), state: (value.state as string).trim(), postalCode: value.postalCode as string };
}

orderRouter.get('/', asyncRoute(async (request, response) => {
  const userId = authUserId(request as AuthRequest);
  const orders = await OrderModel.find({ userId }).sort({ createdAt: -1 }).limit(100).lean();
  response.json({ data: orders.map(orderDto) });
}));

orderRouter.post('/', asyncRoute(async (request, response) => {
  const userId = authUserId(request as AuthRequest);
  const { items: inputItems, paymentMethod, addressId } = request.body ?? {};
  if (!Array.isArray(inputItems) || inputItems.length < 1 || inputItems.length > 30) throw new ApiError(400, 'An order must contain between 1 and 30 items.', 'INVALID_ITEMS');
  if (!['UPI_MOCK', 'WALLET_MOCK', 'COD'].includes(paymentMethod)) throw new ApiError(400, 'Choose a supported mock payment method.', 'INVALID_PAYMENT_METHOD');

  const quantities = new Map<string, number>();
  for (const input of inputItems as unknown[]) {
    if (!input || typeof input !== 'object') throw new ApiError(400, 'Order item is invalid.', 'INVALID_ITEMS');
    const item = input as Record<string, unknown>;
    if (typeof item.productId !== 'string' || !mongoose.isValidObjectId(item.productId)) throw new ApiError(400, 'Product identifier is invalid.', 'INVALID_ID');
    if (!Number.isInteger(item.quantity) || Number(item.quantity) < 1 || Number(item.quantity) > 99) throw new ApiError(400, 'Each quantity must be between 1 and 99.', 'INVALID_QUANTITY');
    const id = String(new Types.ObjectId(item.productId));
    const next = (quantities.get(id) ?? 0) + Number(item.quantity);
    if (next > 99) throw new ApiError(400, 'Combined quantity for a product cannot exceed 99.', 'INVALID_QUANTITY');
    quantities.set(id, next);
  }

  const user = await UserModel.findById(userId);
  if (!user) throw new ApiError(401, 'Account not found for this session.', 'INVALID_SESSION');
  let address: OrderAddress;
  if (addressId !== undefined) {
    if (typeof addressId !== 'string' || !mongoose.isValidObjectId(addressId)) throw new ApiError(400, 'Saved address identifier is invalid.', 'INVALID_ADDRESS');
    const saved = user.addresses.id(addressId);
    if (!saved) throw new ApiError(404, 'Saved address not found.');
    address = { name: saved.name, phone: saved.phone, line1: saved.line1, city: saved.city, state: saved.state, postalCode: saved.postalCode };
  } else address = validateOrderAddress(request.body.address);

  const productIds = [...quantities.keys()].map((id) => new Types.ObjectId(id));
  const products = await ProductModel.find({ _id: { $in: productIds }, isActive: true }).lean();
  if (products.length !== productIds.length) throw new ApiError(409, 'One or more products are no longer available.', 'PRODUCT_UNAVAILABLE');
  const reserved: { productId: Types.ObjectId; quantity: number }[] = [];
  const snapshots: OrderProductSnapshot[] = [];
  try {
    for (const [id, quantity] of quantities) {
      const productId = new Types.ObjectId(id);
      const product = await ProductModel.findOneAndUpdate(
        { _id: productId, isActive: true, stock: { $gte: quantity } },
        { $inc: { stock: -quantity } }, { new: true },
      ).lean();
      if (!product) throw new ApiError(409, 'A product does not have enough stock.', 'INSUFFICIENT_STOCK');
      reserved.push({ productId, quantity });
      snapshots.push({ productId, name: product.name, brand: product.brand, image: product.images[0] ?? '', quantity, unitPrice: product.price, compareAtPrice: product.compareAtPrice });
    }
  } catch (error) {
    await Promise.all(reserved.map((line) => ProductModel.updateOne({ _id: line.productId }, { $inc: { stock: line.quantity } })));
    throw error;
  }

  const totals = priceLines(snapshots);
  const payment = paymentMethod as 'UPI_MOCK' | 'WALLET_MOCK' | 'COD';
  let order: { toObject: () => unknown } | null = null;
  try {
    order = await OrderModel.create({
      userId, orderNumber: `MRW-${randomBytes(5).toString('hex').toUpperCase()}`,
      items: snapshots, address, paymentMethod: payment,
      paymentStatus: payment === 'COD' ? 'PAY_ON_DELIVERY' : 'MOCK_APPROVED',
      ...totals, status: 'PLACED',
    });
  } catch (error) {
    await Promise.all(reserved.map((line) => ProductModel.updateOne({ _id: line.productId }, { $inc: { stock: line.quantity } })));
    throw error;
  }
  await CartModel.deleteOne({ userId }).catch((error: unknown) => console.error('Unable to clear completed cart:', error));
  if (!order) throw new ApiError(500, 'Order could not be created.', 'ORDER_UNAVAILABLE');
  response.status(201).json({ data: orderDto(order.toObject() as Record<string, unknown>) });
}));

orderRouter.get('/:orderNumber', asyncRoute(async (request, response) => {
  const order = await OrderModel.findOne({ userId: authUserId(request as AuthRequest), orderNumber: request.params.orderNumber }).lean();
  if (!order) throw new ApiError(404, 'Order not found.');
  response.json({ data: orderDto(order) });
}));

function orderDto(order: Record<string, unknown>) {
  return {
    id: String(order._id), orderNumber: order.orderNumber, items: order.items,
    address: order.address, paymentMethod: order.paymentMethod, paymentStatus: order.paymentStatus,
    subtotal: order.subtotal, savings: order.savings, deliveryFee: order.deliveryFee,
    total: order.total, status: order.status, createdAt: order.createdAt,
    tracking: [
      { status: 'PLACED', complete: true },
      { status: 'PREPARING', complete: ['PREPARING', 'ON_THE_WAY', 'DELIVERED'].includes(String(order.status)) },
      { status: 'ON_THE_WAY', complete: ['ON_THE_WAY', 'DELIVERED'].includes(String(order.status)) },
      { status: 'DELIVERED', complete: order.status === 'DELIVERED' },
    ],
  };
}

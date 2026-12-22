import { model, Schema, Types } from 'mongoose';

const orderItemSchema = new Schema({
  productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
  name: { type: String, required: true },
  brand: { type: String, required: true },
  image: { type: String, required: true },
  quantity: { type: Number, required: true, min: 1, max: 99 },
  unitPrice: { type: Number, required: true, min: 0 },
  compareAtPrice: { type: Number, required: true, min: 0 },
}, { _id: false });

const orderSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  orderNumber: { type: String, required: true, unique: true },
  items: { type: [orderItemSchema], required: true, validate: [(items: unknown[]) => items.length > 0, 'An order must include an item.'] },
  address: {
    name: { type: String, required: true }, phone: { type: String, required: true },
    line1: { type: String, required: true }, city: { type: String, required: true },
    state: { type: String, required: true }, postalCode: { type: String, required: true },
  },
  paymentMethod: { type: String, required: true, enum: ['UPI_MOCK', 'WALLET_MOCK', 'COD'] },
  paymentStatus: { type: String, required: true, enum: ['MOCK_APPROVED', 'PAY_ON_DELIVERY'] },
  subtotal: { type: Number, required: true, min: 0 },
  savings: { type: Number, required: true, min: 0 },
  deliveryFee: { type: Number, required: true, min: 0 },
  total: { type: Number, required: true, min: 0 },
  status: { type: String, required: true, enum: ['PLACED', 'PREPARING', 'ON_THE_WAY', 'DELIVERED'], default: 'PLACED' },
}, { timestamps: true, versionKey: false });

orderSchema.index({ userId: 1, createdAt: -1 });
export const OrderModel = model('Order', orderSchema);
export type OrderAddress = { name: string; phone: string; line1: string; city: string; state: string; postalCode: string };
export type OrderProductSnapshot = { productId: Types.ObjectId; name: string; brand: string; image: string; quantity: number; unitPrice: number; compareAtPrice: number };

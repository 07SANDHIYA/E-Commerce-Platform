import { model, Schema, Types } from 'mongoose';

const cartSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  items: [{
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    quantity: { type: Number, required: true, min: 1, max: 99 },
  }],
}, { timestamps: true, versionKey: false });

export const CartModel = model('Cart', cartSchema);
export type CartLine = { productId: Types.ObjectId; quantity: number };

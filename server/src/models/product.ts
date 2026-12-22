import { model, Schema } from 'mongoose';

export const productCategories = [
  'Electronics', 'Mobiles', 'Fashion', 'Home', 'Beauty', 'Books', 'Sports',
] as const;

const productSchema = new Schema({
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 160 },
  description: { type: String, required: true, trim: true, maxlength: 4000 },
  brand: { type: String, required: true, trim: true, maxlength: 80, index: true },
  category: { type: String, required: true, enum: productCategories, index: true },
  price: { type: Number, required: true, min: 0 },
  compareAtPrice: { type: Number, required: true, min: 0 },
  images: { type: [String], required: true, validate: [(values: string[]) => values.length > 0, 'At least one product image is required.'] },
  rating: { type: Number, default: 0, min: 0, max: 5 },
  reviewCount: { type: Number, default: 0, min: 0 },
  stock: { type: Number, required: true, min: 0, default: 0 },
  isActive: { type: Boolean, default: true, index: true },
}, { timestamps: true, versionKey: false });

productSchema.index({ name: 'text', brand: 'text', description: 'text' });

export const ProductModel = model('Product', productSchema);

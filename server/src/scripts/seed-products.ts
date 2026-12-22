import 'dotenv/config';
import mongoose from 'mongoose';
import { ProductModel, productCategories } from '../models/product.js';

const photo = (id: string) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=900&q=82`;
type SeedProduct = { name: string; brand: string; category: typeof productCategories[number]; price: number; compareAtPrice: number; image: string; rating: number; reviewCount: number; stock: number; description: string };
const catalog: SeedProduct[] = [
  { name: 'Studio Wireless Headphones', brand: 'SONORA', category: 'Electronics', price: 6499, compareAtPrice: 8999, image: 'photo-1505740420928-5e560c06d30e', rating: 4.8, reviewCount: 1240, stock: 32, description: 'Comfortable wireless over-ear headphones with rich, balanced sound and all-day battery life.' },
  { name: 'Everyday Carry Backpack', brand: 'FORM & FIELD', category: 'Fashion', price: 3299, compareAtPrice: 4599, image: 'photo-1553062407-98eeb64c6a62', rating: 4.7, reviewCount: 856, stock: 24, description: 'A durable, thoughtfully organized backpack for commuting, travel, and everyday essentials.' },
  { name: 'Ceramic Pour-over Set', brand: 'SUNDAY HOME', category: 'Home', price: 1899, compareAtPrice: 2499, image: 'photo-1495474472287-4d71bcdd2085', rating: 4.9, reviewCount: 643, stock: 18, description: 'A simple ceramic pour-over coffee set designed for calm, considered morning rituals.' },
  { name: 'Botanical Skin Ritual Kit', brand: 'KINDRED SKIN', category: 'Beauty', price: 2199, compareAtPrice: 2999, image: 'photo-1608248543803-ba4f8c70ae0b', rating: 4.6, reviewCount: 978, stock: 41, description: 'A gentle botanical skincare set with daily essentials for a simple personal care routine.' },
  { name: 'Everyday Analog Watch', brand: 'NORTH & CO.', category: 'Fashion', price: 4799, compareAtPrice: 6299, image: 'photo-1523275335684-37898b6baf30', rating: 4.8, reviewCount: 532, stock: 15, description: 'A versatile analog wristwatch with a clean dial, dependable movement, and comfortable strap.' },
  { name: 'Pocket Sound Speaker', brand: 'SONORA', category: 'Electronics', price: 2799, compareAtPrice: 3499, image: 'photo-1608043152269-423dbba4e7e1', rating: 4.5, reviewCount: 1103, stock: 28, description: 'A compact portable speaker made for clear everyday listening at home or on the go.' },
  { name: 'The Art of Slow Living', brand: 'PAPER TRAIL', category: 'Books', price: 899, compareAtPrice: 1199, image: 'photo-1544947950-fa07a98d237f', rating: 4.9, reviewCount: 214, stock: 46, description: 'A thoughtful illustrated book of ideas and practices for bringing more intention to daily life.' },
  { name: 'Movement Yoga Mat', brand: 'DAYFORM', category: 'Sports', price: 1599, compareAtPrice: 2199, image: 'photo-1592432678016-e910b452f9a2', rating: 4.7, reviewCount: 386, stock: 21, description: 'A supportive, grippy exercise mat for stretching, yoga, and home workouts.' },
  { name: 'Aura Smartphone 5G', brand: 'AURA', category: 'Mobiles', price: 24999, compareAtPrice: 28999, image: 'photo-1511707171634-5f897ff02aa9', rating: 4.6, reviewCount: 764, stock: 12, description: 'A modern 5G smartphone with a vivid display, capable camera, and dependable everyday performance.' },
];

async function seed() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI must be configured before seeding products.');
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
  const operations = catalog.map(({ image, ...product }) => ({
    updateOne: {
      filter: { brand: product.brand, name: product.name },
      update: { $set: { ...product, images: [photo(image)], isActive: true } },
      upsert: true,
    },
  }));
  const result = await ProductModel.bulkWrite(operations);
  console.info(`Catalog seed complete. Added ${result.upsertedCount}; updated ${result.modifiedCount}.`);
  await mongoose.disconnect();
}

seed().catch(async (error: unknown) => {
  console.error('Catalog seed failed:', error);
  await mongoose.disconnect();
  process.exitCode = 1;
});

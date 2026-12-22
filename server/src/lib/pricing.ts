export type PriceLine = { quantity: number; unitPrice: number; compareAtPrice: number };

export function priceLines(items: PriceLine[]) {
  const subtotal = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const savings = items.reduce((sum, item) => sum + Math.max(0, item.compareAtPrice - item.unitPrice) * item.quantity, 0);
  const deliveryFee = subtotal === 0 || subtotal >= 999 ? 0 : 99;
  return { subtotal, savings, deliveryFee, total: subtotal + deliveryFee };
}

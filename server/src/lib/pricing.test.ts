import { describe, expect, it } from 'vitest';
import { priceLines } from './pricing.js';

describe('trusted cart pricing', () => {
  it('uses server unit prices, calculates savings, and waives delivery at the threshold', () => {
    expect(priceLines([
      { unitPrice: 700, compareAtPrice: 1000, quantity: 1 },
      { unitPrice: 300, compareAtPrice: 300, quantity: 1 },
    ])).toEqual({ subtotal: 1000, savings: 300, deliveryFee: 0, total: 1000 });
  });

  it('charges delivery below the threshold and handles an empty cart', () => {
    expect(priceLines([{ unitPrice: 500, compareAtPrice: 800, quantity: 1 }])).toEqual({ subtotal: 500, savings: 300, deliveryFee: 99, total: 599 });
    expect(priceLines([])).toEqual({ subtotal: 0, savings: 0, deliveryFee: 0, total: 0 });
  });
});

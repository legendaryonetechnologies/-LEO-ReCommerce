import { describe, expect, it } from 'vitest';
import {
  calculateRefundBreakdown,
  computeStockBySku,
  evaluateReturnPolicy,
  getRemainingEligibleQty,
  isDuplicateOrderLine,
  roundINR,
} from './rules';
import { createSeedDatabase } from './seed';

describe('LEO ReCommerce domain rules', () => {
  it('rounds INR values accurately to 2 decimals', () => {
    expect(roundINR(174.954)).toBe(174.95);
    expect(roundINR(174.956)).toBe(174.96);
  });

  it('computes remaining eligible quantity excluding rejected RMAs', () => {
    const db = createSeedDatabase();
    const ord01 = db.orders.find((o) => o.id === 'ord-01')!;
    // ord-01 has qty 2 and rma-01 requested 1 (Completed)
    expect(getRemainingEligibleQty(ord01, db.rmas)).toBe(1);

    const ord10 = db.orders.find((o) => o.id === 'ord-10')!;
    // rma-09 on ord-10 was Rejected, so 1 unit should remain eligible
    expect(getRemainingEligibleQty(ord10, db.rmas)).toBe(1);
  });

  it('flags expired return window transparently', () => {
    const db = createSeedDatabase();
    const ord05 = db.orders.find((o) => o.id === 'ord-05')!;
    // fulfilled 2026-12-01, 7-day window
    const res = evaluateReturnPolicy(ord05, 1, '2026-12-22', db.rmas);
    expect(res.outcome).toBe('Window Expired');
    expect(res.eligible).toBe(false);
    expect(res.daysSinceFulfilment).toBe(21);
  });

  it('blocks duplicate Order ID + SKU combinations', () => {
    const db = createSeedDatabase();
    expect(isDuplicateOrderLine(db.orders, 'IND-26-88401', 'SKU-AUD-204')).toBe(true);
    expect(isDuplicateOrderLine(db.orders, 'IND-26-88401', 'SKU-NEW-999')).toBe(false);
  });

  it('calculates proportional gross refund and policy deductions', () => {
    const db = createSeedDatabase();
    const ord01 = db.orders.find((o) => o.id === 'ord-01')!;
    const breakdown = calculateRefundBreakdown(ord01, 1);
    // unit salePrice 3499 + half of tax (1259.64 / 2 = 629.82) = 4128.82
    expect(breakdown.grossRefundable).toBe(4128.82);
    // 5% restocking fee on 3499 = 174.95
    expect(breakdown.totalDeductions).toBe(174.95);
    expect(breakdown.netRefundAmount).toBe(3953.87);
  });

  it('aggregates stock buckets accurately per SKU', () => {
    const db = createSeedDatabase();
    const ledger = computeStockBySku(db.stockMovements);
    const jacket = ledger.find((s) => s.sku === 'SKU-APP-112')!;
    expect(jacket.buckets.Available).toBe(19); // 18 opening + 1 restocked
  });
});

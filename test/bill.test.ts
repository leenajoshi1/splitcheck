import { describe, expect, it } from 'vitest';
import { calculate, demo } from '../src/bill';

describe('bill allocation and settlement', () => {
  it('awards the fractional cents and matches both payers to the debtor', () => {
    const bill = structuredClone(demo);
    bill.people[0].paid = '50.00';
    bill.people[1].paid = '31.93';
    const result = calculate(bill);
    expect(result.rows.map(({ tax, tip, share, balance }) => [tax, tip, share, balance]))
      .toEqual([[150, 300, 1950, 3050], [210, 421, 2731, 462], [271, 541, 3512, -3512]]);
    expect(result.total).toBe(8193);
    expect(result.transfers).toEqual([{ from: 3, to: 1, cents: 3050 }, { from: 3, to: 2, cents: 462 }]);
  });

  it('preserves the original whole-cent shares', () => {
    expect(calculate({ ...demo, tax: '6.30', tip: '12.60' }).rows.map(row => row.share))
      .toEqual([1950, 2730, 3510]);
  });

  it('breaks one-cent ties in participant order', () => {
    const bill = { ...demo, items: [{ ...demo.items[3], price: '0.01', owners: [3, 2, 1] }], tax: '0', tip: '0' };
    expect(calculate(bill).rows.map(row => row.share)).toEqual([1, 0, 0]);
  });

  it('withholds transfers when payments are incomplete or exceed the bill', () => {
    for (const amount of ['0', '99']) {
      const bill = structuredClone(demo);
      bill.people[0].paid = amount;
      expect(calculate(bill).transfers).toEqual([]);
    }
  });

  it('rejects unassigned items, negative prices, and excess decimal places', () => {
    expect(() => calculate({ ...demo, items: [{ ...demo.items[0], owners: [] }] })).toThrow('Assign');
    for (const price of ['-1', '1.001']) {
      expect(() => calculate({ ...demo, items: [{ ...demo.items[0], price }] })).toThrow('nonnegative');
    }
  });

  it('rejects proportional fees on a zero subtotal', () => {
    expect(() => calculate({ ...demo, items: [{ ...demo.items[0], price: '0' }] })).toThrow('positive subtotal');
  });
});

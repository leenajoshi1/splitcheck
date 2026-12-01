type Transfer = { from: number; to: number; cents: number };

export type Bill = {
  people: { id: number; name: string; paid: string }[];
  items: { id: number; name: string; price: string; owners: number[] }[];
  tax: string;
  tip: string;
  reimbursements?: Transfer[];
};

export const demo: Bill = {
  people: ['A', 'B', 'C'].map((name, i) => ({ id: i + 1, name, paid: '0' })),
  items: [
    { id: 1, name: 'Meal A', price: '12.00', owners: [1] },
    { id: 2, name: 'Meal B', price: '18.00', owners: [2] },
    { id: 3, name: 'Meal C', price: '24.00', owners: [3] },
    { id: 4, name: 'Appetizer', price: '9.00', owners: [1, 2, 3] },
  ],
  tax: '6.31',
  tip: '12.62',
};

function cents(value: string) {
  const match = /^(\d{1,7})(?:\.(\d{1,2}))?$/.exec(value.trim());
  if (!match) throw new Error('Enter a nonnegative dollar amount with up to two decimal places.');
  return Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
}

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

function allocate(total: number, weights: number[]) {
  if (!total) return weights.map(() => 0);
  const denominator = BigInt(sum(weights));
  if (!denominator) throw new Error('Tax and tip require a positive subtotal.');
  const portions = weights.map((weight, index) => {
    const product = BigInt(total) * BigInt(weight);
    return { index, cents: Number(product / denominator), remainder: product % denominator };
  });
  const ranked = [...portions].sort((a, b) =>
    a.remainder === b.remainder ? a.index - b.index : a.remainder > b.remainder ? -1 : 1);
  const leftover = total - sum(portions.map(portion => portion.cents));
  ranked.slice(0, leftover).forEach(portion => portion.cents++);
  return portions.map(portion => portion.cents);
}

export function calculate(bill: Bill) {
  const { people, items } = bill;
  if (!people.length || people.some(p => !p.name.trim())) throw new Error('Name each participant.');
  if (!items.length) throw new Error('Add at least one item.');
  const itemShares = items.map(item => {
    if (!item.name.trim()) throw new Error('Name each item.');
    const weights = people.map(person => Number(item.owners.includes(person.id)));
    if (!weights.some(Boolean)) throw new Error('Assign each item to at least one person.');
    return allocate(cents(item.price), weights);
  });
  const subtotals = people.map((_, i) => sum(itemShares.map(shares => shares[i])));
  const tax = allocate(cents(bill.tax), subtotals);
  const tip = allocate(cents(bill.tip), subtotals);
  const rows = people.map((person, i) => {
    const share = subtotals[i] + tax[i] + tip[i];
    const paid = cents(person.paid);
    return { ...person, subtotal: subtotals[i], tax: tax[i], tip: tip[i], share,
      paid, balance: paid - share, items: items.flatMap((item, j) =>
        item.owners.includes(person.id) ? [{ id: item.id, name: item.name, share: itemShares[j][i] }] : []) };
  });
  const total = sum(rows.map(row => row.share));
  const paid = sum(rows.map(row => row.paid));
  const transfers: Transfer[] = [];
  if (paid === total) {
    const debtors = rows.filter(row => row.balance < 0).map(row => ({ id: row.id, left: -row.balance }));
    const creditors = rows.filter(row => row.balance > 0).map(row => ({ id: row.id, left: row.balance }));
    let d = 0;
    let c = 0;
    while (d < debtors.length && c < creditors.length) {
      const debtor = debtors[d];
      const creditor = creditors[c];
      const amount = Math.min(debtor.left, creditor.left);
      transfers.push({ from: debtor.id, to: creditor.id, cents: amount });
      debtor.left -= amount;
      creditor.left -= amount;
      if (!debtor.left) d++;
      if (!creditor.left) c++;
    }
  }
  const remaining = transfers.map(transfer => {
    const reimbursed = sum((bill.reimbursements ?? [])
      .filter(entry => entry.from === transfer.from && entry.to === transfer.to)
      .map(entry => entry.cents));
    return { ...transfer, reimbursed, outstanding: transfer.cents - reimbursed };
  });
  return { rows, total, paid, transfers, remaining };
}

export function recordReimbursement(bill: Bill, from: number, to: number, amount: string): Bill {
  const value = cents(amount);
  const transfer = calculate(bill).remaining.find(entry => entry.from === from && entry.to === to);
  if (!transfer || value <= 0 || value > transfer.outstanding) {
    throw new Error('Enter a positive reimbursement no larger than the amount still owed.');
  }
  return { ...bill, reimbursements: [...(bill.reimbursements ?? []), { from, to, cents: value }] };
}

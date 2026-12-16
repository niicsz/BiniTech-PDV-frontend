import assert from 'node:assert/strict';
import { test } from 'node:test';
import { abcGroups, abcRows, percentOf } from '../src/app/sales/components/sales-result/abc-curve.ts';

const product = (id, revenue, profit, revenueClass, profitClass) => ({
  productId: id, description: id, quantity: 1, revenue, cost: revenue - profit, profit, withoutCost: false, revenueClass, profitClass,
});
const products = [
  product('cerveja', 900, 0, 'A', 'C'),
  product('gelo', 80, 60, 'B', 'A'),
  product('pao', 20, -5, 'C', 'C'),
];

test('por faturamento, soma a participação até 100%', () => {
  const rows = abcRows(products, 'revenue');
  assert.deepEqual(rows.map(r => [r.product.productId, r.abcClass, r.share, r.accumulated]), [
    ['cerveja', 'A', 90, 90], ['gelo', 'B', 8, 98], ['pao', 'C', 2, 100],
  ]);
});

test('por lucro, prejuízo não entra na conta e a ordem muda', () => {
  const rows = abcRows(products, 'profit');
  assert.deepEqual(rows.map(r => [r.product.productId, r.abcClass, r.share]), [['gelo', 'A', 100], ['cerveja', 'C', 0], ['pao', 'C', 0]]);
  assert.equal(rows[2].margin, -25);
});

test('resume cada classe, mesmo vazia', () => {
  assert.deepEqual(abcGroups(abcRows(products, 'profit')), [
    { abcClass: 'A', products: 1, share: 100 }, { abcClass: 'B', products: 0, share: 0 }, { abcClass: 'C', products: 2, share: 0 },
  ]);
});

test('sem receita não existe margem', () => {
  assert.equal(percentOf(0, 0), null);
  assert.deepEqual(abcRows([], 'revenue'), []);
});

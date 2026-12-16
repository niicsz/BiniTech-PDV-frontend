import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isOpen, situationLabel, summaryRow, summaryRows, switchProblem } from '../src/app/stores/store-summary.ts';

const statement = (salesCount, netRevenue, grossProfit) => ({ salesCount, netRevenue, grossProfit });
const store = (situation, trialEndsAt = null) => ({ id: '1', name: 'Centro', planId: 'pro', situation, trialEndsAt, current: false });

test('ordena as lojas pela receita e calcula ticket médio e margem', () => {
  const rows = summaryRows({
    stores: [
      { storeId: 'a', name: 'Centro', statement: statement(3, 100, 25) },
      { storeId: 'b', name: 'Bairro', statement: statement(4, 250, -10) },
    ],
    total: statement(7, 350, 15),
  });
  assert.deepEqual(rows.map(r => [r.name, r.averageTicket, r.margin]), [['Bairro', 62.5, -4], ['Centro', 33.33, 25]]);
});

test('loja sem venda não divide por zero', () => {
  const row = summaryRow('a', 'Nova', statement(0, 0, 0));
  assert.equal(row.averageTicket, null);
  assert.equal(row.margin, null);
});

test('mostra a situação de cada loja', () => {
  assert.equal(situationLabel(store('TRIAL', '2026-12-23')), 'Teste grátis até 23/12');
  assert.equal(situationLabel(store('TRIAL_ENDED')), 'Teste encerrado: falta assinar');
  assert.equal(situationLabel(store('SUSPENDED')), 'Assinatura suspensa');
  assert.equal(situationLabel(store('ACTIVE')), 'Assinatura em dia');
  assert.deepEqual(['ACTIVE', 'TRIAL', 'TRIAL_ENDED', 'SUSPENDED'].map(s => isOpen(store(s))), [true, true, false, false]);
});

test('não deixa trocar de loja com venda sem internet na fila', () => {
  assert.equal(switchProblem(0), '');
  assert.match(switchProblem(1), /^Uma venda/);
  assert.match(switchProblem(3), /^3 vendas/);
});

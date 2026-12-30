import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  ALL_METHODS, DEFAULT_POS_SETTINGS, editorRows, feePercent, filterShortcuts, methodForKey, moveRow, normalizeSettings, rowsToSettings,
  serviceFeeAmount, shortcutGroups,
} from '../src/app/pos/pos-settings.ts';
import { cancellationBlock, lineRemoval, refundChoices, suggestedRefund } from '../src/app/pos/last-sale.ts';

test('preferências inválidas ou vazias voltam ao padrão de hoje', () => {
  assert.deepEqual(normalizeSettings(null), DEFAULT_POS_SETTINGS);
  assert.deepEqual(normalizeSettings({ receiptPrint: 'TALVEZ', paymentMethods: [] }), DEFAULT_POS_SETTINGS);
  assert.deepEqual(normalizeSettings({ receiptPrint: 'NEVER', paymentMethods: ['PIX', 'BOLETO', 'PIX', 'CASH'], serviceFeePercent: 10 }), {
    receiptPrint: 'NEVER', paymentMethods: ['PIX', 'CASH'], serviceFeePercent: 10,
  });
});

test('o editor mostra as ligadas na ordem salva e as desligadas no fim', () => {
  const rows = editorRows({ receiptPrint: 'ASK', paymentMethods: ['PIX', 'CASH'] });
  assert.deepEqual(rows.map(r => `${r.method}:${r.on}`), ['PIX:true', 'CASH:true', 'CREDIT_CARD:false', 'DEBIT_CARD:false', 'CREDIARIO:false']);
  const moved = moveRow(rows, 1, -1);
  assert.deepEqual(moved.slice(0, 2).map(r => r.method), ['CASH', 'PIX']);
  assert.equal(moveRow(rows, 0, -1), rows);
  assert.equal(moveRow(rows, 4, 1), rows);
  const turnedOn = moved.map(r => (r.method === 'CREDIARIO' ? { ...r, on: true } : r));
  assert.deepEqual(rowsToSettings(turnedOn, 'ALWAYS', 12.5), { receiptPrint: 'ALWAYS', paymentMethods: ['CASH', 'PIX', 'CREDIARIO'], serviceFeePercent: 12.5 });
});

test('cada forma mantém a sua tecla, e a desligada é reconhecida para avisar', () => {
  const settings = { receiptPrint: 'ASK', paymentMethods: ['PIX', 'CASH'] };
  assert.deepEqual(methodForKey('F9', settings), { method: 'PIX', enabled: true });
  assert.deepEqual(methodForKey('F7', settings), { method: 'CREDIT_CARD', enabled: false });
  assert.equal(methodForKey('F5', settings), null);
  assert.equal(ALL_METHODS.length, 5);
});

test('a lista de atalhos segue as preferências e a busca ignora acento', () => {
  const ask = shortcutGroups({ receiptPrint: 'ASK', paymentMethods: ['PIX', 'CASH'] });
  const pay = ask.find(g => g.title === 'Pagamento').items.map(i => i.keys);
  assert.deepEqual(pay, ['F9', 'F4', 'Ctrl + Enter', 'F6']);
  assert.ok(ask.find(g => g.title === 'Depois da venda').items.some(i => i.keys === 'S'));
  const never = shortcutGroups({ receiptPrint: 'NEVER', paymentMethods: ['PIX'] });
  assert.ok(!never.find(g => g.title === 'Pagamento').items.some(i => i.keys === 'Ctrl + Enter'));
  assert.deepEqual(never.find(g => g.title === 'Depois da venda').items.map(i => i.keys), ['Enter']);
  const found = filterShortcuts(ask, 'credito');
  assert.deepEqual(found, []);
  const cash = filterShortcuts(ask, 'VALOR exato');
  assert.deepEqual(cash.map(g => g.items.map(i => i.keys)), [['Ctrl + Enter']]);
  assert.equal(filterShortcuts(ask, '  ').length, ask.length);
  assert.deepEqual(filterShortcuts(ask, 'comanda').flatMap(g => g.items.map(i => i.keys)), ['F3']);
});

test('a taxa de serviço vale de 0% a 30% e é calculada sobre os produtos menos o desconto', () => {
  assert.deepEqual([10, 12.345, 0, 30, 30.01, -1, '10', null].map(feePercent), [10, 12.35, 0, 30, 0, 0, 0, 0]);
  assert.equal(serviceFeeAmount(100, 0, 10), 10);
  assert.equal(serviceFeeAmount(100, 20, 10), 8);
  assert.equal(serviceFeeAmount(33.33, 0, 10), 3.33);
  assert.equal(serviceFeeAmount(10.05, 0, 10), 1.01);
  assert.equal(serviceFeeAmount(100, 0, 0), 0);
  assert.equal(serviceFeeAmount(10, 20, 10), 0);
});

test('o número da linha com sinal de menos remove o item, e código de barras não', () => {
  assert.deepEqual(lineRemoval('-3', 5), { status: 'remove', index: 2 });
  assert.deepEqual(lineRemoval(' -1 ', 1), { status: 'remove', index: 0 });
  assert.deepEqual(lineRemoval('-6', 5), { status: 'invalid' });
  assert.deepEqual(lineRemoval('-0', 5), { status: 'invalid' });
  assert.deepEqual(lineRemoval('-1', 0), { status: 'invalid' });
  for (const text of ['3', '7891000100103', '-', '--3', '-3a', 'coca -3', '-1234']) {
    assert.deepEqual(lineRemoval(text, 5), { status: 'none' });
  }
});

test('o reembolso sugerido segue a forma de pagamento da venda', () => {
  const sale = (...methods) => ({ payments: methods.map(method => ({ method, amount: 10 })) });
  assert.equal(suggestedRefund(sale('CASH')), 'CASH');
  assert.equal(suggestedRefund(sale('PIX', 'PIX')), 'PIX');
  assert.equal(suggestedRefund(sale('CASH', 'PIX')), null);
  assert.equal(suggestedRefund(sale('CREDIARIO')), 'DEBT_DEDUCTION');
  assert.deepEqual(refundChoices(sale('CASH', 'CREDIARIO')), ['DEBT_DEDUCTION']);
  assert.equal(suggestedRefund({ ...sale('CREDIARIO'), paid: true }), null);
  assert.equal(refundChoices({ ...sale('CREDIARIO'), paid: true }).length, 4);
});

test('só a venda sem devolução pode ser cancelada', () => {
  assert.equal(cancellationBlock({ status: 'COMPLETED' }), '');
  assert.equal(cancellationBlock({}), '');
  assert.match(cancellationBlock(null), /24 horas/);
  assert.match(cancellationBlock({ status: 'RETURNED' }), /já foi cancelada/);
  assert.match(cancellationBlock({ status: 'PARTIALLY_RETURNED' }), /já teve devolução/);
});

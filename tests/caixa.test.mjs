import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  ALL_METHODS, DEFAULT_POS_SETTINGS, editorRows, filterShortcuts, methodForKey, moveRow, normalizeSettings, rowsToSettings, shortcutGroups,
} from '../src/app/pos/pos-settings.ts';

test('preferências inválidas ou vazias voltam ao padrão de hoje', () => {
  assert.deepEqual(normalizeSettings(null), DEFAULT_POS_SETTINGS);
  assert.deepEqual(normalizeSettings({ receiptPrint: 'TALVEZ', paymentMethods: [] }), DEFAULT_POS_SETTINGS);
  assert.deepEqual(normalizeSettings({ receiptPrint: 'NEVER', paymentMethods: ['PIX', 'BOLETO', 'PIX', 'CASH'] }), {
    receiptPrint: 'NEVER', paymentMethods: ['PIX', 'CASH'],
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
  assert.deepEqual(rowsToSettings(turnedOn, 'ALWAYS'), { receiptPrint: 'ALWAYS', paymentMethods: ['CASH', 'PIX', 'CREDIARIO'] });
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

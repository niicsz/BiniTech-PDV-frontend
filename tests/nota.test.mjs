import assert from 'node:assert/strict';
import { test } from 'node:test';
import { complementaryPreview } from '../src/app/fiscal/nota-rules.ts';
import {
  canPrint, documentNumber, filterProblem, pageCount, reasonProblem, statusLabel, statusOptions, statusTone,
} from '../src/app/fiscal/document-rules.ts';

test('a prévia troca as variáveis e tira acento, como a nota', () => {
  assert.equal(
    complementaryPreview('Volte sempre à {loja}! Atendido por {operador} em {data}', true, 'Mercadinho São João', 'Maria', '18/12/2026'),
    'Volte sempre a Mercadinho Sao Joao! Atendido por Maria em 18/12/2026 | Operador: Maria',
  );
});

test('sem mensagem, só o operador; sem nada, vazio', () => {
  assert.equal(complementaryPreview('', true, 'Loja', 'Maria', '18/12/2026'), 'Operador: Maria');
  assert.equal(complementaryPreview('  ', false, 'Loja', 'Maria', '18/12/2026'), '');
  assert.equal(complementaryPreview(null, true, 'Loja', ' ', '18/12/2026'), '');
});

test('tira os caracteres que a SEFAZ recusa', () => {
  assert.equal(complementaryPreview('<b>Promo & "oferta"</b>', false, 'Loja', 'Maria', '18/12/2026'), 'bPromo oferta/b');
});

test('a lista de notas valida período, número e motivo', () => {
  assert.equal(filterProblem('2026-12-01', '2026-12-30', null), '');
  assert.equal(filterProblem('2026-12-30', '2026-12-30', 12), '');
  assert.match(filterProblem('2026-12-30', '2026-12-01', null), /data final/);
  assert.match(filterProblem('', '2026-12-01', null), /duas datas/);
  assert.match(filterProblem('2026-12-01', '2026-12-30', 1.5), /inteiro/);
  assert.equal(documentNumber(''), null);
  assert.equal(documentNumber('42'), 42);
  assert.match(reasonProblem('curto    demais   '), /15 a 255/);
  assert.equal(reasonProblem('Cliente desistiu da compra'), '');
  assert.equal(pageCount(0, 50), 1);
  assert.equal(pageCount(51, 50), 2);
});

test('situação da nota tem nome, destaque e impressão certos', () => {
  assert.equal(statusLabel('nfce', 'VOIDED'), 'Número inutilizado');
  assert.equal(statusLabel('returns', 'NFCE_CANCELLED'), 'NFC-e da venda cancelada');
  assert.equal(statusOptions('nfce').length, 8);
  assert.equal(statusTone('REJECTED'), 'bad');
  assert.equal(statusTone('CONTINGENCY'), 'wait');
  assert.equal(statusTone('CANCELLED'), 'off');
  assert.equal(canPrint('nfce', 'CONTINGENCY'), true);
  assert.equal(canPrint('returns', 'REJECTED'), false);
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { complementaryPreview } from '../src/app/fiscal/nota-rules.ts';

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

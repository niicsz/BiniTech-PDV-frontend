import assert from 'node:assert/strict';
import { test } from 'node:test';
import { exceedsLimit, pinProblem } from '../src/app/shared/utils/approval.ts';

test('o limite de desconto vale até o centavo, igual ao servidor', () => {
  assert.equal(exceedsLimit(100, 10, 10), false);
  assert.equal(exceedsLimit(100, 10.01, 10), true);
  assert.equal(exceedsLimit(19.99, 2, 10), true);
  assert.equal(exceedsLimit(19.99, 1.99, 10), false);
  assert.equal(exceedsLimit(0.07, 0.01, 10), true);
});

test('limite zero pede o gerente em qualquer desconto, e cem nunca pede', () => {
  assert.equal(exceedsLimit(50, 0.01, 0), true);
  assert.equal(exceedsLimit(50, 0, 0), false);
  assert.equal(exceedsLimit(50, 49.99, 100), false);
});

test('recusa PIN fora do formato ou fácil de adivinhar', () => {
  for (const pin of ['', '12345', '1234567', '12a456', '123456', '654321', '012345', '111111', '121212']) {
    assert.notEqual(pinProblem(pin), null, pin);
  }
  assert.equal(pinProblem('482915'), null);
});

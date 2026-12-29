import assert from 'node:assert/strict';
import { test } from 'node:test';
import { channelLines } from '../src/app/shared/utils/cash.ts';

test('só separa por canal quando o turno teve delivery', () => {
  assert.deepEqual(channelLines(null), []);
  assert.deepEqual(channelLines({ channels: [{ channel: 'COUNTER', salesCount: 3, salesTotal: 30 }] }), []);
  assert.deepEqual(channelLines({ channels: [] }), []);
});

test('mostra balcão e delivery, nessa ordem, sem canal vazio', () => {
  assert.deepEqual(
    channelLines({ channels: [{ channel: 'DELIVERY', salesCount: 1, salesTotal: 32.5 }, { channel: 'COUNTER', salesCount: 2, salesTotal: 15.1 }] }),
    [{ label: 'Balcão', salesCount: 2, salesTotal: 15.1 }, { label: 'Delivery', salesCount: 1, salesTotal: 32.5 }],
  );
  assert.deepEqual(channelLines({ channels: [{ channel: 'DELIVERY', salesCount: 2, salesTotal: 40 }] }), [{ label: 'Delivery', salesCount: 2, salesTotal: 40 }]);
});

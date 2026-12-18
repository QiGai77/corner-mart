// No dependency install needed: node --test tests/money.test.mjs
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

// The game serves browser ES modules and intentionally has no package.json.
const money = await readFile(new URL('../js/money.js', import.meta.url));
const { CASH_BILLS, CASH_COINS, cashAmount, lineCents, parseTender } =
  await import('data:text/javascript;base64,' + money.toString('base64'));

test('half-price ¥5.50 item takes ¥2.75 and can return ¥2.25', () => {
  const total = lineCents(5.50, 0.5);
  assert.equal(total, 275);
  assert.deepEqual(cashAmount(500, total, [100, 100, 10, 10, 5]), { due: 225, given: 225 });
});

test('all change amounts through ¥100 are payable', () => {
  for (let n = 0; n <= 10000; n++) {
    let need = n;
    const change = [];
    for (const coin of [...CASH_BILLS, ...CASH_COINS]) while (need >= coin) {
      change.push(coin);
      need -= coin;
    }
    assert.deepEqual(cashAmount(10000, 10000 - n, change), { due: n, given: n });
  }
});

test('card terminal parses decimal digits exactly and rejects extra precision', () => {
  for (const [s, v] of [['2.75', 275], ['.01', 1], ['13.', 1300], ['001.5', 150]]) {
    assert.equal(parseTender(s), v);
  }
  for (const s of ['', '.', '2.751', '1e3', '-2', '2.2x']) assert.equal(parseTender(s), null);
});

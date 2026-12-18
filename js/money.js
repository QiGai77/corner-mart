// Register amounts use cents internally; the rest of the store economy uses yuan.
export const toCents = yuan => Math.round(yuan * 100);
export const fromCents = cents => cents / 100;
export const showCents = cents => fromCents(cents).toFixed(2);
export const lineCents = (yuan, multiplier = 1) => Math.round(toCents(yuan) * multiplier);
export const CASH_BILLS = [10000, 5000, 2000, 1000, 500];
export const CASH_COINS = [100, 50, 10, 5, 1];
export const cashLabel = cents => cents >= 100 ? cents / 100 + '元' : cents >= 10 ? cents / 10 + '角' : cents + '分';
export const cashClass = cents => 'b' + String(fromCents(cents)).replace('.', '_');

export function parseTender(value) {
  if (!/^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(value)) return null;
  const [yuan, cents = ''] = value.split('.');
  const n = Number(yuan) * 100 + Number(cents.padEnd(2, '0'));
  return Number.isSafeInteger(n) ? n : null;
}

export const cashAmount = (paid, total, tender) => ({
  due: paid - total,
  given: tender.reduce((a, b) => a + b, 0),
});

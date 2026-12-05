const MAX_UNSIGNED_BIGINT = 18446744073709551615n;

function parseId(value) {
  const text = typeof value === 'string' ? value
    : Number.isSafeInteger(value) && value > 0 ? String(value) : null;
  if (!text || !/^[1-9]\d{0,19}$/.test(text)) return null;
  return BigInt(text) <= MAX_UNSIGNED_BIGINT ? text : null;
}

function parseQuantity(value) {
  const number = typeof value === 'string' && /^\d+(?:\.00)?$/.test(value) ? Number(value) : value;
  return Number.isSafeInteger(number) && number >= 1 && number <= 1000000 ? number : null;
}

function decimalToCents(value) {
  const text = String(value);
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(text);
  if (!match) throw new Error('Database returned an invalid monetary/quantity decimal.');
  return BigInt(match[1]) * 100n + BigInt((match[2] || '').padEnd(2, '0'));
}

function centsToDecimal(cents) {
  return `${cents / 100n}.${String(cents % 100n).padStart(2, '0')}`;
}

function quantityToDecimal(quantity) {
  return `${quantity}.00`;
}

module.exports = { parseId, parseQuantity, decimalToCents, centsToDecimal, quantityToDecimal };

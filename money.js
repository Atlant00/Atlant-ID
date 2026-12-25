export const CURRENCY_MINOR_UNITS = Object.freeze({
  JPY: 0, KRW: 0, VND: 0, CLP: 0, ISK: 0,
  RUB: 2, USD: 2, EUR: 2, GBP: 2, CHF: 2, CNY: 2, KZT: 2, BYN: 2, TRY: 2, AED: 2,
  KWD: 3, BHD: 3, OMR: 3, JOD: 3, TND: 3
});

export function getMinorUnits(currency = "RUB", customMap = null) {
  const code = String(currency || "RUB").toUpperCase();
  if (customMap && Number.isInteger(customMap[code])) return customMap[code];
  return Object.prototype.hasOwnProperty.call(CURRENCY_MINOR_UNITS, code)
    ? CURRENCY_MINOR_UNITS[code]
    : 2;
}

function pow10(exp) {
  return 10n ** BigInt(exp);
}

export function roundHalfUpDiv(numerator, denominator) {
  let num = BigInt(numerator);
  let den = BigInt(denominator);
  if (den === 0n) throw new RangeError("Division by zero in monetary calculation");
  if (den < 0n) { num = -num; den = -den; }
  const sign = num < 0n ? -1n : 1n;
  const absNum = num < 0n ? -num : num;
  const quotient = absNum / den;
  const remainder = absNum % den;
  const rounded = remainder * 2n >= den ? quotient + 1n : quotient;
  return sign * rounded;
}

export function createMoney(amountMinor, currency = "RUB", minorUnits = getMinorUnits(currency)) {
  const code = String(currency || "RUB").toUpperCase();
  const units = Number.isInteger(minorUnits) ? minorUnits : getMinorUnits(code);
  return Object.freeze({ amount: BigInt(amountMinor), currency: code, minorUnits: units });
}

export function parseMoney(input, currency = "RUB", minorUnits = getMinorUnits(currency)) {
  const code = String(currency || "RUB").toUpperCase();
  const units = Number.isInteger(minorUnits) ? minorUnits : getMinorUnits(code);
  const raw = String(input ?? "").replace(/[\s\u00A0_]/g, "").replace(",", ".");
  if (!/^[+-]?\d+(?:\.\d+)?$/.test(raw)) throw new SyntaxError(`Invalid monetary string: "${input}"`);

  const isNegative = raw.startsWith("-");
  const unsigned = raw.replace(/^[+-]/, "");
  const [intPart, fracPart = ""] = unsigned.split(".");

  let minorAbs;
  if (fracPart.length <= units) {
    const padded = fracPart.padEnd(units, "0");
    minorAbs = BigInt(intPart) * pow10(units) + (padded ? BigInt(padded) : 0n);
  } else {
    const scaleDown = pow10(fracPart.length - units);
    minorAbs = roundHalfUpDiv(BigInt(intPart + fracPart), scaleDown);
  }
  const amount = isNegative && minorAbs !== 0n ? -minorAbs : minorAbs;
  return createMoney(amount, code, units);
}

function assertSameCurrency(a, b) {
  if (a.currency !== b.currency || a.minorUnits !== b.minorUnits) {
    throw new TypeError(`Currency mismatch: ${a.currency} vs ${b.currency}`);
  }
}

export function addMoney(a, b) {
  assertSameCurrency(a, b);
  return createMoney(a.amount + b.amount, a.currency, a.minorUnits);
}

export function subMoney(a, b) {
  assertSameCurrency(a, b);
  return createMoney(a.amount - b.amount, a.currency, a.minorUnits);
}

export function mulMoney(money, factorStr) {
  const raw = String(factorStr ?? "").trim().replace(",", ".");
  if (!/^[+-]?\d+(?:\.\d+)?$/.test(raw)) throw new SyntaxError(`Invalid multiplier: "${factorStr}"`);
  const isNeg = raw.startsWith("-");
  const unsigned = raw.replace(/^[+-]/, "");
  const [intPart, fracPart = ""] = unsigned.split(".");
  const factorInt = BigInt(intPart + fracPart) * (isNeg ? -1n : 1n);
  return createMoney(roundHalfUpDiv(money.amount * factorInt, pow10(fracPart.length)), money.currency, money.minorUnits);
}

export function divMoney(money, divisorStr) {
  const raw = String(divisorStr ?? "").trim().replace(",", ".");
  if (!/^[+-]?\d+(?:\.\d+)?$/.test(raw)) throw new SyntaxError(`Invalid divisor: "${divisorStr}"`);
  const isNeg = raw.startsWith("-");
  const unsigned = raw.replace(/^[+-]/, "");
  const [intPart, fracPart = ""] = unsigned.split(".");
  const divisorInt = BigInt(intPart + fracPart) * (isNeg ? -1n : 1n);
  return createMoney(roundHalfUpDiv(money.amount * pow10(fracPart.length), divisorInt), money.currency, money.minorUnits);
}

export function percentMoney(money, percentStr) {
  const scaled = mulMoney(money, percentStr);
  return createMoney(roundHalfUpDiv(scaled.amount, 100n), money.currency, money.minorUnits);
}

export function convertMoney(money, targetCurrency, rateStr, targetMinorUnits = getMinorUnits(targetCurrency)) {
  const raw = String(rateStr ?? "").trim().replace(",", ".");
  if (!/^\d+(?:\.\d+)?$/.test(raw)) throw new SyntaxError(`Invalid FX rate: "${rateStr}"`);
  const [intPart, fracPart = ""] = raw.split(".");
  const rateInt = BigInt(intPart + fracPart);
  const numerator = money.amount * rateInt * pow10(targetMinorUnits);
  const denominator = pow10(money.minorUnits) * pow10(fracPart.length);
  return createMoney(roundHalfUpDiv(numerator, denominator), targetCurrency, targetMinorUnits);
}

export function toDecimalString(money) {
  const sign = money.amount < 0n ? "-" : "";
  const abs = money.amount < 0n ? -money.amount : money.amount;
  if (money.minorUnits === 0) return `${sign}${abs.toString()}`;
  const str = abs.toString().padStart(money.minorUnits + 1, "0");
  const splitIdx = str.length - money.minorUnits;
  return `${sign}${str.slice(0, splitIdx)}.${str.slice(splitIdx)}`;
}

export function formatMoney(money, { locale = "ru-RU", showSymbol = true, trimZeroDecimals = false } = {}) {
  const decimalStr = toDecimalString(money);
  const [intPart, fracPart = ""] = decimalStr.replace("-", "").split(".");
  const sign = money.amount < 0n ? "−" : "";
  const groupedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, "\u00A0");
  const hideFrac = trimZeroDecimals && (!fracPart || /^0+$/.test(fracPart));
  const sep = locale.startsWith("ru") ? "," : ".";
  const numPart = money.minorUnits > 0 && !hideFrac ? `${groupedInt}${sep}${fracPart}` : groupedInt;
  if (!showSymbol) return `${sign}${numPart}`;

  let symbol = money.currency;
  try {
    const parts = new Intl.NumberFormat(locale, {
      style: "currency",
      currency: money.currency,
      currencyDisplay: "narrowSymbol"
    }).formatToParts(0);
    symbol = parts.find((p) => p.type === "currency")?.value || money.currency;
  } catch {
    symbol = money.currency;
  }
  return locale.startsWith("ru") ? `${sign}${numPart}\u00A0${symbol}` : `${sign}${symbol}${numPart}`;
}

export function serializeMoney(money) {
  return { amount_minor: money.amount.toString(), currency: money.currency, minor_units: money.minorUnits };
}

export function deserializeMoney(dto) {
  if (!dto || dto.amount_minor === undefined) throw new TypeError("Invalid serialized money object");
  return createMoney(BigInt(String(dto.amount_minor)), dto.currency, dto.minor_units);
}

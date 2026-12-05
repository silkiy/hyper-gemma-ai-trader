import { Decimal } from 'decimal.js';

function assertPositiveIntegerPeriod(period: number): void {
  if (!Number.isInteger(period) || period < 1) {
    throw new RangeError(`period must be a positive integer, received ${String(period)}`);
  }
}

function calculateTrueRange(high: number, low: number, previousClose: number): number {
  const highLow = high - low;
  const highPreviousClose = Math.abs(high - previousClose);
  const lowPreviousClose = Math.abs(low - previousClose);
  return Math.max(highLow, highPreviousClose, lowPreviousClose);
}

export class IndicatorEngine {
  /**
   * Simple Exponential Moving Average calculation.
   * Returns the last price, or 0 for an empty series, when there is insufficient data.
   *
   * @throws {RangeError} If period is not a positive integer.
   */
  calculateEMA(prices: readonly number[], period: number): number {
    assertPositiveIntegerPeriod(period);
    if (prices.length < period) return prices[prices.length - 1] ?? 0;
    
    const k = 2 / (period + 1);
    let ema = prices[0] ?? 0;
    
    for (let i = 1; i < prices.length; i++) {
      const price = prices[i] ?? 0;
      ema = price * k + ema * (1 - k);
    }
    
    return new Decimal(ema).toNumber();
  }

  /**
   * Relative Strength Index calculation.
   * Returns 50 when there is insufficient data.
   *
   * @throws {RangeError} If period is not a positive integer.
   */
  calculateRSI(prices: readonly number[], period: number = 14): number {
    assertPositiveIntegerPeriod(period);
    if (prices.length <= period) return 50;

    let gains = 0;
    let losses = 0;

    for (let i = prices.length - period; i < prices.length; i++) {
      const current = prices[i] ?? 0;
      const previous = prices[i - 1] ?? 0;
      const diff = current - previous;
      if (diff >= 0) gains += diff;
      else losses -= diff;
    }

    if (losses === 0) return 100;
    
    const rs = gains / losses;
    const rsi = 100 - (100 / (1 + rs));
    
    return new Decimal(rsi).toDecimalPlaces(2).toNumber();
  }

  /**
   * Average True Range calculation.
   * Returns 0 when there is insufficient data.
   *
   * @throws {RangeError} If period is not a positive integer or input lengths differ.
   */
  calculateATR(highs: readonly number[], lows: readonly number[], closes: readonly number[], period: number = 14): number {
    assertPositiveIntegerPeriod(period);
    if (highs.length !== lows.length || highs.length !== closes.length) {
      throw new RangeError('highs, lows, and closes must have the same length');
    }
    if (closes.length <= period) return 0;
    
    let trueRangeSum = 0;
    for (let i = closes.length - period; i < closes.length; i++) {
      const high = highs[i] ?? 0;
      const low = lows[i] ?? 0;
      const previousClose = closes[i - 1] ?? 0;
      trueRangeSum += calculateTrueRange(high, low, previousClose);
    }
    
    return new Decimal(trueRangeSum / period).toNumber();
  }
}

export const indicatorEngine = new IndicatorEngine();

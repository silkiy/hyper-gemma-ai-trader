import { describe, it, expect } from 'vitest';
import { indicatorEngine } from '../../core/market/indicator-engine.js';

describe('IndicatorEngine', () => {
  describe('calculateEMA', () => {
    it('should return fallback if prices length is less than period', () => {
      const prices = [1.25, 1.30];
      const ema = indicatorEngine.calculateEMA(prices, 5);
      expect(ema).toBe(1.30);
    });

    it('should calculate correct EMA and maintain precision for cheap altcoins', () => {
      // Small prices typical of a cheap altcoin (e.g. $0.0034)
      const prices = [0.0034, 0.0035, 0.0036, 0.0037, 0.0038];
      const ema = indicatorEngine.calculateEMA(prices, 3);
      // EMA should be calculated and have high decimal precision
      expect(ema).toBeGreaterThan(0.0034);
      expect(ema).toBeLessThan(0.0038);
      // Ensure it is not rounded to 0.00
      expect(ema.toString()).not.toBe('0');
      expect(ema.toString()).not.toBe('0.01');
    });
  });

  describe('calculateRSI', () => {
    it('should return 50 if prices length is less than or equal to period', () => {
      const prices = [100, 101, 102];
      const rsi = indicatorEngine.calculateRSI(prices, 14);
      expect(rsi).toBe(50);
    });

    it('should calculate correct RSI', () => {
      // 15 prices (length > 14)
      const prices = [100, 101, 102, 103, 104, 105, 106, 107, 108, 109, 110, 111, 112, 113, 114];
      const rsi = indicatorEngine.calculateRSI(prices, 14);
      expect(rsi).toBe(100); // Only gains, no losses
    });
  });

  describe('calculateATR', () => {
    it('should return 0 if closes length is less than or equal to period', () => {
      const highs = [102, 103];
      const lows = [98, 99];
      const closes = [100, 101];
      const atr = indicatorEngine.calculateATR(highs, lows, closes, 5);
      expect(atr).toBe(0);
    });

    it('should calculate correct ATR and NOT round small values to 0.00', () => {
      // 15 prices of a cheap altcoin (price around $0.0020, daily move is very small e.g. 0.0001)
      const highs = [0.0021, 0.0022, 0.0021, 0.0023, 0.0022, 0.0024, 0.0023, 0.0025, 0.0024, 0.0026, 0.0025, 0.0027, 0.0026, 0.0028, 0.0027];
      const lows = [0.0019, 0.0020, 0.0019, 0.0021, 0.0020, 0.0022, 0.0021, 0.0023, 0.0022, 0.0024, 0.0023, 0.0025, 0.0024, 0.0026, 0.0025];
      const closes = [0.0020, 0.0021, 0.0020, 0.0022, 0.0021, 0.0023, 0.0022, 0.0024, 0.0023, 0.0025, 0.0024, 0.0026, 0.0025, 0.0027, 0.0026];
      const atr = indicatorEngine.calculateATR(highs, lows, closes, 14);
      // Since daily range (high - low) is 0.0002 and closes differences are also small,
      // ATR should be around 0.0002.
      expect(atr).toBeGreaterThan(0.0001);
      expect(atr).toBeLessThan(0.0003);
      // Crucial test: check that it has not been rounded to 0.00!
      expect(atr).not.toBe(0);
      expect(atr.toString().split('.')[1]?.length).toBeGreaterThan(2);
    });
  });

  describe('period validation', () => {
    const invalidPeriods = [
      0,
      -1,
      1.5,
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
    ];

    it.each(invalidPeriods)('calculateEMA rejects invalid period %s', (period) => {
      expect(() => indicatorEngine.calculateEMA([1, 2, 3, 4], period)).toThrow(RangeError);
    });

    it.each(invalidPeriods)('calculateRSI rejects invalid period %s', (period) => {
      expect(() => indicatorEngine.calculateRSI([1, 2, 3, 4], period)).toThrow(RangeError);
    });

    it.each(invalidPeriods)('calculateATR rejects invalid period %s', (period) => {
      expect(() => indicatorEngine.calculateATR([2, 3], [0, 1], [1, 2], period)).toThrow(RangeError);
    });

    it('accepts the smallest positive integer period', () => {
      expect(indicatorEngine.calculateEMA([1, 2], 1)).toBe(2);
      expect(indicatorEngine.calculateRSI([1, 2], 1)).toBe(100);
      expect(indicatorEngine.calculateATR([2, 3], [0, 1], [1, 2], 1)).toBe(2);
    });

    it('rejects mismatched ATR input lengths', () => {
      expect(() => indicatorEngine.calculateATR([2, 3], [0], [1, 2], 1)).toThrow(RangeError);
    });
  });
});

import { describe, expect, it } from 'vitest';
import { candlesThrough, createDatasetSnapshot } from '../../research/dataset.js';

const MINUTE_MS = 60_000;

function metadata(): Record<string, unknown> {
  return {
    source: 'synthetic-test-only',
    symbol: 'BTCUSDT',
    timeframe: '1m',
    intervalMs: MINUTE_MS,
    version: '1',
    retrievedAtMs: 0,
    license: 'test-only',
    rawSha256: '0'.repeat(64),
  };
}

function candle(timestampMs: number): Record<string, unknown> {
  return {
    timestampMs,
    symbol: 'BTCUSDT',
    timeframe: '1m',
    open: 100,
    high: 101,
    low: 99,
    close: 100,
    volume: 10,
  };
}

describe('research dataset contract', () => {
  it('creates a deterministic snapshot with explicit provenance', () => {
    const inputMetadata = metadata();
    const candles = [candle(0), candle(MINUTE_MS)];

    const first = createDatasetSnapshot(inputMetadata, candles);
    const second = createDatasetSnapshot(inputMetadata, candles);

    expect(first).toEqual(second);
    expect(first.snapshotSha256).toMatch(/^[0-9a-f]{64}$/);
    expect(first.metadata.source).toBe('synthetic-test-only');
    expect(first.candles).toHaveLength(2);
    expect(first.candles[0]).toEqual(candle(0));
  });

  it('does not mutate input metadata or candles', () => {
    const inputMetadata = metadata();
    const candles = [candle(0)];
    const metadataBefore = structuredClone(inputMetadata);
    const candlesBefore = structuredClone(candles);

    createDatasetSnapshot(inputMetadata, candles);

    expect(inputMetadata).toEqual(metadataBefore);
    expect(candles).toEqual(candlesBefore);
  });

  it.each([
    ['empty candles', []],
    ['null candle', [null]],
    ['missing field', [{ timestampMs: 0 }]],
    ['duplicate timestamp', [candle(0), candle(0)]],
    ['unsorted timestamp', [candle(MINUTE_MS), candle(0)]],
    ['missing candle / gap', [candle(0), candle(MINUTE_MS * 2)]],
    ['nonfinite number', [{ ...candle(0), close: Number.NaN }]],
    ['infinite number', [{ ...candle(0), high: Number.POSITIVE_INFINITY }]],
    ['negative volume', [{ ...candle(0), volume: -1 }]],
    ['invalid OHLC', [{ ...candle(0), high: 98 }]],
    ['symbol mismatch', [{ ...candle(0), symbol: 'ETHUSDT' }]],
    ['timeframe mismatch', [{ ...candle(0), timeframe: '5m' }]],
  ])('rejects %s', (_name, candles) => {
    expect(() => createDatasetSnapshot(metadata(), candles)).toThrow();
  });

  it('rejects invalid metadata and raw checksum', () => {
    expect(() => createDatasetSnapshot({ ...metadata(), symbol: '' }, [candle(0)])).toThrow();
    expect(() => createDatasetSnapshot({ ...metadata(), intervalMs: 0 }, [candle(0)])).toThrow();
    expect(() => createDatasetSnapshot({ ...metadata(), rawSha256: 'not-a-checksum' }, [candle(0)])).toThrow();
  });

  it('does not expose future candles at a cutoff', () => {
    const snapshot = createDatasetSnapshot(metadata(), [candle(0), candle(MINUTE_MS), candle(MINUTE_MS * 2)]);

    const visible = candlesThrough(snapshot, MINUTE_MS);

    expect(visible.map(item => item.timestampMs)).toEqual([0, MINUTE_MS]);
    expect(visible.some(item => item.timestampMs > MINUTE_MS)).toBe(false);
    expect(snapshot.candles).toHaveLength(3);
  });
});

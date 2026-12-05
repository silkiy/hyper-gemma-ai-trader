import { createHash } from 'node:crypto';

export interface ResearchCandle {
  readonly timestampMs: number;
  readonly symbol: string;
  readonly timeframe: string;
  readonly open: number;
  readonly high: number;
  readonly low: number;
  readonly close: number;
  readonly volume: number;
}

export interface DatasetMetadata {
  readonly source: string;
  readonly symbol: string;
  readonly timeframe: string;
  readonly intervalMs: number;
  readonly version: string;
  readonly retrievedAtMs: number;
  readonly license: string;
  readonly rawSha256: string;
}

export interface DatasetSnapshot {
  readonly metadata: DatasetMetadata;
  readonly candles: readonly ResearchCandle[];
  readonly snapshotSha256: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function requireNonEmptyString(value: unknown, field: string): string {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new TypeError(`${field} must be a non-empty string`);
  }
  return value;
}

function requireFiniteNumber(value: unknown, field: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new TypeError(`${field} must be a finite number`);
  }
  return value;
}

function requirePositiveInteger(value: unknown, field: string): number {
  const number = requireFiniteNumber(value, field);
  if (!Number.isInteger(number) || number < 1) {
    throw new RangeError(`${field} must be a positive integer`);
  }
  return number;
}

function requireNonNegativeInteger(value: unknown, field: string): number {
  const number = requireFiniteNumber(value, field);
  if (!Number.isInteger(number) || number < 0) {
    throw new RangeError(`${field} must be a non-negative integer`);
  }
  return number;
}

function parseMetadata(input: unknown): DatasetMetadata {
  if (!isRecord(input)) {
    throw new TypeError('metadata must be an object');
  }

  const rawSha256 = requireNonEmptyString(input['rawSha256'], 'metadata.rawSha256');
  if (!/^[0-9a-f]{64}$/.test(rawSha256)) {
    throw new TypeError('metadata.rawSha256 must be 64 lowercase hexadecimal characters');
  }

  return Object.freeze({
    source: requireNonEmptyString(input['source'], 'metadata.source'),
    symbol: requireNonEmptyString(input['symbol'], 'metadata.symbol'),
    timeframe: requireNonEmptyString(input['timeframe'], 'metadata.timeframe'),
    intervalMs: requirePositiveInteger(input['intervalMs'], 'metadata.intervalMs'),
    version: requireNonEmptyString(input['version'], 'metadata.version'),
    retrievedAtMs: requireNonNegativeInteger(input['retrievedAtMs'], 'metadata.retrievedAtMs'),
    license: requireNonEmptyString(input['license'], 'metadata.license'),
    rawSha256,
  });
}

function parseCandle(input: unknown, metadata: DatasetMetadata): ResearchCandle {
  if (!isRecord(input)) {
    throw new TypeError('candle must be an object');
  }

  const timestampMs = requireFiniteNumber(input['timestampMs'], 'candle.timestampMs');
  if (!Number.isInteger(timestampMs) || timestampMs < 0) {
    throw new RangeError('candle.timestampMs must be a non-negative integer');
  }

  const symbol = requireNonEmptyString(input['symbol'], 'candle.symbol');
  const timeframe = requireNonEmptyString(input['timeframe'], 'candle.timeframe');
  if (symbol !== metadata.symbol) {
    throw new RangeError(`candle.symbol ${symbol} does not match metadata.symbol ${metadata.symbol}`);
  }
  if (timeframe !== metadata.timeframe) {
    throw new RangeError(`candle.timeframe ${timeframe} does not match metadata.timeframe ${metadata.timeframe}`);
  }

  const open = requireFiniteNumber(input['open'], 'candle.open');
  const high = requireFiniteNumber(input['high'], 'candle.high');
  const low = requireFiniteNumber(input['low'], 'candle.low');
  const close = requireFiniteNumber(input['close'], 'candle.close');
  const volume = requireFiniteNumber(input['volume'], 'candle.volume');

  if (open <= 0 || high <= 0 || low <= 0 || close <= 0) {
    throw new RangeError('candle prices must be positive');
  }
  if (high < low || high < open || high < close || low > open || low > close) {
    throw new RangeError('invalid OHLC relationship');
  }
  if (volume < 0) {
    throw new RangeError('candle.volume must be non-negative');
  }

  return Object.freeze({
    timestampMs,
    symbol,
    timeframe,
    open,
    high,
    low,
    close,
    volume,
  });
}

export function createDatasetSnapshot(metadataInput: unknown, candlesInput: unknown): DatasetSnapshot {
  const metadata = parseMetadata(metadataInput);

  if (!Array.isArray(candlesInput) || candlesInput.length === 0) {
    throw new TypeError('candles must be a non-empty array');
  }

  const candles: ResearchCandle[] = [];
  for (let index = 0; index < candlesInput.length; index += 1) {
    const candle = parseCandle(candlesInput[index], metadata);
    const previous = candles[candles.length - 1];

    if (previous !== undefined) {
      const timestampDelta = candle.timestampMs - previous.timestampMs;
      if (timestampDelta === 0) {
        throw new RangeError(`duplicate timestamp ${candle.timestampMs}`);
      }
      if (timestampDelta < 0) {
        throw new RangeError('candles must be sorted by timestampMs');
      }
      if (timestampDelta !== metadata.intervalMs) {
        throw new RangeError(`missing candle or invalid interval at timestamp ${candle.timestampMs}`);
      }
    }

    candles.push(candle);
  }

  const frozenCandles: readonly ResearchCandle[] = Object.freeze(candles);
  const canonicalSnapshot = JSON.stringify({ metadata, candles: frozenCandles });
  const snapshotSha256 = createHash('sha256').update(canonicalSnapshot).digest('hex');

  return Object.freeze({
    metadata,
    candles: frozenCandles,
    snapshotSha256,
  });
}

export function candlesThrough(snapshot: DatasetSnapshot, cutoffMs: number): readonly ResearchCandle[] {
  if (!Number.isInteger(cutoffMs) || !Number.isFinite(cutoffMs) || cutoffMs < 0) {
    throw new RangeError('cutoffMs must be a non-negative integer');
  }
  return snapshot.candles.filter(candle => candle.timestampMs <= cutoffMs);
}

# Spec: Quant Trinity v2 vs Baseline Benchmark

## Objective

Memastikan **Quant Trinity v2** memberikan manfaat yang dapat direproduksi sebelum menganggap strategi layak di-refactor, digunakan di `PAPER`, atau dipertimbangkan untuk `LIVE`.

### Research question

> Apakah **Quant Trinity v2** menghasilkan expectancy dan risk-adjusted return yang lebih baik daripada baseline sederhana pada data **out-of-sample**, setelah memperhitungkan biaya, slippage, leverage, SL/TP, dan risk constraints, dengan drawdown yang dapat diterima?

### Hypotheses

- **H0:** rata-rata net expectancy per trade **Quant Trinity v2** ≤ baseline terkuat, atau perbedaan hanya noise.
- **H1:** rata-rata net expectancy per trade **Quant Trinity v2** > baseline terkuat, dengan hasil yang konsisten pada walk-forward out-of-sample dan setelah biaya.
- Hipotesis sekunder: risk-adjusted return dan drawdown lebih baik; **tidak cukup hanya win rate**.

### Users

- Maintainer project yang mengevaluasi perubahan strategi.
- Researcher yang menguji apakah indikator menambah nilai.
- Reviewer yang ingin membedakan hasil reproducible dari klaim performa.

### Success criteria

Sebelum phase implementasi dianggap benar, semua hal berikut harus bisa diverifikasi:

- `npm test` lulus.
- `npm run build` lulus.
- Research harness tidak membutuhkan MongoDB, Bitget, Ollama, order API, atau secret.
- Signal pada waktu `t` hanya memakai data sampai `t`; tidak ada lookahead.
- Hasil deterministik dengan seed dan dataset version yang sama.
- Raw output dan report dapat direproduksi dari raw data + config + commit hash.
- Dataset memiliki timestamp timezone eksplisit, symbol, timeframe, dan versi/hash.
- Input kosong, insufficient data, duplicate, gap, nonfinite, `NaN`, `Infinity`, zero volume, dan tiny price diuji.
- Baseline dan strategi memakai data, entry/exit, position sizing, fees, slippage, leverage, SL/TP, risk constraints yang sama.
- Out-of-sample dan walk-forward digunakan; **tidak memilih parameter di test set**.
- Report mencakup uncertainty, sample size, limitations, dan **negative result** jika H1 tidak terbukti.
- Tidak ada kesimpulan profitability tanpa evidence; tidak ada live order dalam penelitian.

## Tech stack

- Node.js LTS + TypeScript strict mode.
- Existing `QuantUtils` untuk kalkulasi matematika.
- Existing `IndicatorEngine` untuk EMA/RSI/ATR.
- Existing `QuantEngine` sebagai implementasi referensi, tetapi diekstrak menjadi pure logic untuk test.
- Existing `BacktestEngine` sebagai referensi, bukan command research yang aman tanpa review.
- Vitest untuk unit/integration test.
- `decimal.js` untuk precision sesuai pemakaian project; numeric research output harus eksplisit.
- No new dependency di Phase 0.

## Commands

Command project yang **benar-benar tersedia sekarang**:

```bash
npm test
npm run build
```

`npm test` menjalankan `vitest run src`. `npm run build` menjalankan `tsc`.

**Tidak menjadikan command ini research-safe:**

```bash
npm run backtest
```

`npm run backtest` menjalankan `src/scripts/backtest.ts`, membutuhkan MongoDB, `DecisionEngine`, `tradeService`, dan Bitget; **bisa menyentuh service trading** dan menulis `BACKTEST_RESULTS.md`. Jangan menggunakannya untuk penelitian out-of-sample tanpa review dan isolasi.

```bash
npm run stats
```

`npm run stats` menjalankan `src/scripts/run-hypothesis-test.ts` dan membutuhkan MongoDB. Implementasi saat ini punya hard-coded cutoff `2026-07-06T14:00:00.000Z`, hard-coded `p0 = 0.55`, minimum sample `30`, one-sided p-value normal approximation, dan fallback demonstration. **Belum menjadi benchmark research-grade** dan belum dianggap command Phase 0.

Command research baru **belum ditambahkan**. Phase berikutnya menentukan CLI/fixture format dan menambahkan command hanya setelah test.

## Project structure

```text
src/
  core/
    market/indicator-engine.ts
    quant/quant-utils.ts
    quant/quant-engine.ts
    risk/
  exchange/
  services/
  scripts/backtest-engine.ts
  scripts/backtest.ts
  scripts/run-hypothesis-test.ts
  utils/hypothesis-tester.ts
  tests/unit/
  tests/integration/

research/
  specs/trinity-vs-baseline.md       # spec ini
  datasets/raw/                     # immutable raw data; jangan commit secret/production credential
  datasets/normalized/              # deterministic normalized snapshots
  results/                          # raw output + report + hashes
  adr/                              # keputusan research yang besar
```

Direktori research di atas adalah **struktur yang diusulkan**; hanya `research/specs/trinity-vs-baseline.md` yang dibuat Phase 0. Tidak ada dataset atau result yang diklaim sudah ada.

## Code style

TypeScript strict; `noUncheckedIndexedAccess` dan `exactOptionalPropertyTypes` tetap aktif. Jangan menambah `any`, `@ts-ignore`, `@ts-expect-error`, unsafe cast, atau menonaktifkan checks. Validasi boundary. Gunakan `unknown` sebelum parse. Tidak ada `any` baru.

Example target untuk pure research API:

```typescript
export type TradingDirection = 'LONG' | 'SHORT';

export interface OhlcvCandle {
  readonly timestampMs: number; // epoch milliseconds, UTC
  readonly symbol: string;      // explicit symbol
  readonly timeframe: string;   // explicit timeframe
  readonly open: number;
  readonly high: number;
  readonly low: number;
  readonly close: number;
  readonly volume: number;
}

export interface ResearchCosts {
  readonly feeFractionPerSide: number;
  readonly slippageFractionPerSide: number;
  readonly leverage: number;
}

export interface SignalAt {
  readonly timestampMs: number;
  readonly direction: TradingDirection | null;
}

export function generateSignals(
  candles: readonly OhlcvCandle[],
  config: Readonly<Record<string, number>>,
): readonly SignalAt[] {
  // Pure function. Signal at t uses only candles with timestampMs <= t.
  // No MongoDB, Bitget, Ollama, logging, or order side effects.
  return [];
}
```

No `config` magic values tanpa dokumentasi. Nama descriptive. Jangan memindahkan feature logic ke shared module tanpa alasan.

## Data protocol

### Sources and immutability

- Dataset raw disimpan immutable dengan source, symbol, timeframe, range, retrieval timestamp, license, dan version/hash.
- Tidak ada data synthetic yang diklaim real.
- Tidak memakai production credential.
- Raw vs normalized dipisah.
- Timestamp epoch milliseconds UTC atau ISO-8601 dengan timezone eksplisit; konversi harus deterministic.
- Symbol dan timeframe eksplisit.
- OHLCV field `t/o/h/l/c/v` dikonversi ke `timestampMs/open/high/low/close/volume` hanya setelah validasi.

### Validation

Reject atau tandai explicit:

- duplicate timestamp;
- unsorted timestamp;
- missing candle;
- invalid timeframe/symbol;
- nonfinite number;
- `NaN`, `Infinity`, `-Infinity`;
- negative volume;
- invalid OHLC relationship;
- insufficient warmup;
- data leakage.

Warmup tidak dihitung sebagai trade. Tidak ada interpolation yang silent mengubah data; policy harus ditulis.

## Baseline and strategy

### Strategies

1. **Buy-and-hold** baseline.
2. **Trend-only**.
3. **Mean-reversion-only**.
4. **Simple baseline** tanpa AI.
5. **Quant Trinity v2** existing.
6. `MOCK_AI=true` vs `MOCK_AI=false` sebagai analisis terpisah; tidak menganggap `MOCK_AI` sama dengan `TRADING_MODE`.
7. `SCALPING`, `INTRADAY`, `SWING` terpisah; `TREND_FOLLOWING` vs `MEAN_REVERSION`.
8. AI/manual hybrid hanya setelah pure baseline stabil.

### Fairness

Semua strategi memakai:

- data snapshot sama;
- timeframe sama;
- warmup sama;
- entry/exit rule eksplisit;
- no lookahead;
- position sizing sama;
- leverage cap sama;
- SL/TP sama;
- fee dan slippage sama;
- max drawdown dan risk constraint sama;
- out-of-sample split sama;
- random seed sama;
- order timing/fill assumption sama.

Parameter tuning hanya pada train/validation, **tidak pada test**.

## Costs and execution assumptions

Costs yang harus eksplisit dan ditest:

- fee per side;
- spread;
- slippage;
- leverage;
- funding, jika relevan;
- minimum notional;
- exchange minimum;
- precision/rounding;
- SL/TP order type;
- SL/TP trigger dan fill assumption;
- gap/slippage pada stop;
- market impact;
- no-order research vs PAPER vs LIVE.

`MIN_TPSL_NOTIONAL`, `MAX_TRADE_ALLOCATION`, `MAX_DRAWDOWN_PERCENT`, `MAX_CONSECUTIVE_LOSS`, `MAX_POSITIONS`, strategy `*_MAX_LOSS_PERCENT`, dan `*_PROFIT_TARGET_PERCENT` tidak boleh dianggap sama. Unit harus benar.

**Tidak ada kesimpulan profitability hanya karena total PnL.** Net expectancy, risk-adjusted return, drawdown, sample, dan uncertainty harus dilaporkan.

## Metrics

Primary:

- net PnL after fees/slippage;
- net return;
- **expectancy per trade**;
- risk-adjusted return;
- max drawdown;
- trade count;
- exposure.

Secondary:

- win rate;
- profit factor;
- Sharpe;
- Sortino;
- Calmar;
- turnover;
- fees;
- slippage;
- longest losing streak;
- consecutive losses;
- out-of-sample stability;
- per-regime breakdown;
- per-symbol breakdown;
- per-strategy breakdown.

## Statistical protocol

- Pre-register `H0/H1`, primary metric, baseline, sample rule, split, and stopping rule.
- Use out-of-sample data for final assessment.
- Use **walk-forward** evaluation.
- Do not tune on test.
- Do not cherry-pick symbol, period, or regime.
- Correct for multiple testing.
- Report confidence intervals and effect size, not only p-value.
- Check autocorrelation and non-independence.
- Report minimum sample; insufficient data returns `INSUFFICIENT_DATA`, not success.
- Sensitivity analysis for key parameters.
- Bootstrap/Monte Carlo optional, not substitute for causal/execution validation.
- Negative result valid.

Existing `HypothesisTester` is **not automatically research-grade**: hard-coded `cutoffDate`, hard-coded `p0=0.55`, one-sided normal approximation, `n>=30`, no multiple-testing correction, fallback demonstration, and no explicit cost adjustment. It requires testing before use in conclusions.

## Risk and safety boundaries

### Always

- Run `npm test` and `npm run build`.
- Keep tests and research harness independent of live services.
- No lookahead.
- No secret committed or logged.
- Deterministic reproducibility.
- Explicit assumptions and limitations.
- Keep raw data and generated output separate.
- Keep production code changes separate from research specification.
- Separate **refactor** from **feature**.
- No `npm audit fix`, dependency update, or CI change in Phase 0.
- No live order in research.
- No claim profitability without evidence.

### Ask first

- Add dependency.
- Change database schema.
- Change trading API contract.
- Change risk setting.
- Use production data or credentials.
- Use real Bitget account.
- Switch `TRADING_MODE` to `LIVE`.
- Run `npm run backtest` or `npm run stats`.
- Connect MongoDB/Bitget/Ollama.
- Delete data or generated output.
- Modify existing test requirement.
- Rebase/rewrite shared history.

### Never

- Commit `.env` or secret.
- Fabricate data/result.
- Hide failed test.
- Weaken test to get green.
- Hide negative result.
- Claim CI/runtime verification not performed.
- Claim live profitability from backtest/PAPER alone.
- Put real order execution in research harness.
- Disable `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`.

## PAPER vs research sandbox

Project `TRADING_MODE=PAPER` adalah **order isolation** di implementasi project, bukan research harness terpisah:

- PAPER mock `placeOrder`, `placeTPSLOrder`, `closePosition`, `setLeverage`, dan `cancelOrder`.
- PAPER tetap membutuhkan MongoDB dan schema Bitget; market data dan account/position reads bisa dipanggil.
- PAPER account memakai `$1 + realized PnL` current session dan position isolation; tidak identik dengan research backtest balance/equity.
- Market data tetap Bitget.
- `MOCK_AI=true` tidak sama dengan `TRADING_MODE=PAPER`.

Penelitian ini memakai **no-order research sandbox**, bukan mengandalkan PAPER sebagai bukti statistical performance.

## Testing strategy

Framework: Vitest. Tests di `src/tests/unit` dan `src/tests/integration`; research tests baru direncanakan di `research` atau `src/tests` setelah API stabil.

### Unit

- `calculateZScore`;
- `hurstExponent`;
- `applyKalmanFilter`;
- `calculateVWAP`;
- `vwapDeviation`;
- `calculateVelocity`;
- `calculateEMA`;
- `calculateRSI`;
- `calculateATR`;
- `period` positive integer validation (`0`, `-1`, `1.5`, `NaN`, `Infinity`, `-Infinity`, `period=1`);
- ATR equal-length validation;
- `IndicatorEngine` no behavior change after refactor;
- pure `generateSignals`;
- no-lookahead;
- dataset validation;
- cost model;
- SL/TP;
- position sizing;
- risk;
- metrics;
- deterministic output.

### Integration

- synthetic OHLCV dataset end-to-end;
- raw → normalized → signals → execution → metrics;
- baseline vs Trinity same data;
- walk-forward;
- no external service;
- reproducibility same seed/config;
- negative result.

### Regression

- `npm test` existing **86 tests** baseline;
- `npm run build`;
- no production behavior change in research-only phase.

### Research checks

- no cherry-picking;
- train/test separation;
- no parameter leakage;
- sensitivity;
- cost sensitivity;
- out-of-sample;
- negative result.

No coverage percentage is asserted in Phase 0; no test can be skipped or removed to claim success.

## Verification checkpoints

### Checkpoint Phase 0

- [ ] Spec reviewed by human.
- [ ] Research question and `H0/H1` clear.
- [ ] Baselines and metrics clear.
- [ ] Data protocol clear.
- [ ] No-lookahead rule clear.
- [ ] Walk-forward/out-of-sample clear.
- [ ] Cost model clear.
- [ ] Risk model clear.
- [ ] No-live-trading boundary clear.
- [ ] No secrets.
- [ ] No production behavior change.
- [ ] No new dependency.
- [ ] Existing `npm test` still green.
- [ ] Existing `npm run build` still green.

### Checkpoint Phase 1 — not started

- [ ] Immutable dataset version.
- [ ] Schema + validation tests.
- [ ] No-lookahead proof.
- [ ] Reproducibility hash.

### Checkpoint Phase 2 — not started

- [ ] Pure signal extraction.
- [ ] Deterministic execution.
- [ ] Cost model.
- [ ] SL/TP/risk.
- [ ] Tests green + build green.

### Checkpoint Phase 3 — not started

- [ ] Metrics + baseline.
- [ ] Walk-forward out-of-sample.
- [ ] Statistical uncertainty.
- [ ] Sensitivity.
- [ ] Negative result handled.

## Scope boundaries

### In Phase 0

- Write this research specification only.
- No code behavior change.
- No production change.
- No dataset download.
- No order execution.
- No live trading.
- No statistical conclusion.
- No claim 100 contributions.

### Not in Phase 0

- Implement research engine.
- Add new CLI.
- Add dependency.
- Change trading strategy.
- Change risk.
- Fix `HypothesisTester`.
- Fix dependency vulnerabilities.
- Refactor all code.
- `npm run backtest` production path.
- `npm audit fix`.

## Assumptions

1. Research question is the recommended Quant Trinity vs baseline question unless human revises it.
2. No specific symbol, timeframe, dataset, or horizon has been selected.
3. Existing project `npm test` baseline is **86 tests**.
4. Existing `npm test` and `npm run build` commands are correct project commands.
5. `npm run backtest` is not assumed research-safe.
6. `npm run stats` is not assumed research-grade.
7. No `npm run lint` exists.
8. No `npm run research*` command exists yet.
9. No production behavior change is intended.
10. Human review is required before Phase 1.

## Open questions

1. **Research question:** apakah research question rekomendasi diterima, atau perlu fokus lain?
2. **Dataset:** symbol(s), timeframe, date range, venue, raw data source, dan licensing?
3. **Horizon:** holding period / research horizon dan funding requirement?
4. **Baseline:** baseline mana yang dianggap terkuat untuk perbandingan utama?
5. **Split:** train/validation/test dates dan walk-forward window size?
6. **Costs:** fee, spread, slippage, funding, leverage, min notional, precision, dan stop-fill assumptions yang dipakai?
7. **Risk:** `MAX_TRADE_ALLOCATION`, max drawdown, max positions, max consecutive loss, SL/TP, dan leverage cap?
8. **Strategy scope:** hanya `SCALPING`, `INTRADAY`, `SWING`, `TREND_FOLLOWING`, `MEAN_REVERSION`, atau semuanya?
9. **AI:** `MOCK_AI=true` vs `MOCK_AI=false` dievaluasi?
10. **Primary metric:** net expectancy, Sharpe, Sortino, Calmar, atau kombinasi dengan max drawdown?
11. **Significance:** minimum sample, confidence level, multiple-testing policy?
12. **Sensitivity:** parameter grid dan acceptable stability range?
13. **Output:** result schema dan location?
14. **Next phase:** setelah approval, mulai dataset atau pure engine?

## Non-goal

Phase 0 **tidak membuktikan** Quant Trinity profitable, tidak menentukan parameter terbaik, tidak menguji live order, dan tidak mencapai 100 contribution. Outputnya hanya **reviewable research protocol**.

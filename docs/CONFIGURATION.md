# Konfigurasi lokal

Dokumen ini menjelaskan konfigurasi environment untuk menjalankan aplikasi lokal. Template yang aman berada di `.env.example`; **jangan memasukkan secret riil ke repository**.

## Prasyarat

- Node.js LTS dan npm.
- MongoDB yang bisa dijangkau melalui `MONGODB_URI`.
- Akun Bitget Futures dengan API key, secret key, dan passphrase untuk menjalankan server. `PAPER` tidak menghilangkan kebutuhan schema atau pembacaan data Bitget.
- Ollama hanya diperlukan untuk menjalankan server dengan `MOCK_AI=false`. Jika `MOCK_AI=true`, tidak ada panggilan Ollama dari strategy governor/decision path, meski `OLLAMA_BASE_URL` tetap harus berupa URL valid.

## Setup lokal

Dari root repository:

```bash
npm ci
cp .env.example .env
```

Di PowerShell, ganti `cp` dengan:

```powershell
Copy-Item .env.example .env
```

Edit `.env`, lalu ganti placeholder `REPLACE_WITH_*` dengan nilai milik Anda sendiri. Jangan commit `.env`. `.gitignore` sudah mengecualikan `.env`, tetapi tetap periksa `git status` sebelum commit.

Default `.env.example` memilih **`TRADING_MODE=PAPER`** dan **`MOCK_AI=true`** untuk awal yang lebih aman. Ini tidak berarti semua koneksi eksternal dinonaktifkan.

### Verifikasi command

```bash
npm test
npm run build
```

- `npm test` menjalankan **Vitest run mode** hanya untuk test source di `src`. Command tersedia sebagai script `test` di `package.json`.
- `npm run build` menjalankan **TypeScript compiler** dan menghasilkan output di `dist`.
- Command test dan build tidak memerlukan order Bitget, MongoDB live, atau Ollama; test yang memerlukan dependency eksternal menggunakan mock.
- Pastikan tidak menjalankan test terhadap kredensial trading production.

Setelah build berhasil, server bisa dijalankan dengan:

```bash
npm start
```

Untuk development:

```bash
npm run dev
```

`npm start` membutuhkan output build dari `npm run build`. Server runtime membutuhkan MongoDB dan konfigurasi Bitget yang valid. `npm run dev` menggunakan `tsx watch` dan tidak menggantikan build type-check.

## Variabel wajib

Validasi terpusat berada di `src/config/env.ts`. Untuk memulai server, variabel berikut wajib ada dan valid:

| Variabel | Kebutuhan |
|---|---|
| `MONGODB_URI` | Wajib. URL MongoDB yang valid, misalnya `mongodb://127.0.0.1:27017/hyper-gemma-ai-trader`. |
| `BITGET_API_KEY` | Wajib. Non-empty. Gunakan key terpisah dan permission minimum; jangan commit nilainya. |
| `BITGET_SECRET_KEY` | Wajib. Non-empty. Secret harus dijaga dan dirotasi jika pernah terekspos. |
| `BITGET_PASSPHRASE` | Wajib. Non-empty. Passphrase harus sesuai dengan key Bitget. |

`BITGET_API_KEY`, `BITGET_SECRET_KEY`, dan `BITGET_PASSPHRASE` tetap **wajib oleh schema**, bahkan dengan `TRADING_MODE=PAPER`. `PAPER` tidak menonaktifkan pengambilan market data atau pembacaan account/position dari Bitget. Untuk test lokal, placeholder hanya memenuhi schema; tidak membuat koneksi atau order berhasil.

## Variabel opsional

Jika variabel berikut tidak disetel, kode memakai default berikut. Sebagian default schema berbeda dari rekomendasi `.env.example`; nilai di `.env.example` disarankan untuk konfigurasi lokal yang eksplisit.

### App dan AI

| Variabel | Default kode | Keterangan |
|---|---|---|
| `NODE_ENV` | `development` | `development`, `production`, atau `test`. |
| `LOG_LEVEL` | `info` | Level Pino. |
| `PORT` | `3000` | Port monitoring API Fastify. `src/config/env.ts` mengubahnya ke number; `monitoring-api.ts` juga membacanya. |
| `BITGET_BASE_URL` | `https://api.bitget.com` | Base URL Bitget API. Default production; jangan mengarahkan production key ke endpoint tak dikenal. |
| `OLLAMA_BASE_URL` | `http://localhost:11434` | URL Ollama. `.env.example` memakai `http://127.0.0.1:11434`. Harus URL valid meski `MOCK_AI=true`. |
| `OLLAMA_MODEL` | `gemma4:latest` | Nama model Ollama. Hanya relevan dengan `MOCK_AI=false`. |
| `MOCK_AI` | `false` | `true` (case-insensitive, boleh berada dalam tanda kutip) memilih pure quant/mock AI dan tidak memanggil Ollama; nilai lain berarti `false`. `MOCK_AI` **bukan** `TRADING_MODE`. |
| `TRADING_PAIR` | `ETH/USDC` | Diterima oleh schema; implementasi server saat ini tidak memakai nilai ini untuk memilih pair trading. |
| `WALLET_ADDRESS` | unset | Opsional; tidak perlu diisi. Jika ditambahkan, jangan dibiarkan string kosong. |
| `HYPERLIQUID_TESTNET` | `true` | Diterima oleh schema untuk kompatibilitas; implementasi trading saat ini memakai Bitget, bukan Hyperliquid. |

### Trading

| Variabel | Default kode | Keterangan |
|---|---|---|
| `TRADING_MODE` | `PAPER` | `PAPER` atau `LIVE`. |
| `TRADING_STRATEGY` | `INTRADAY` | `SCALPING`, `INTRADAY`, atau `SWING`. |
| `SCAN_MODE` | `ALL` | Mode scanner. `.env.example` memakai `ALL`. Kode juga mendukung `VIP` dan `HOT<N>`, contoh `HOT50`. |
| `MAX_POSITIONS` | `1` | Maksimal posisi aktif. Berikan angka positif; schema saat ini melakukan `Number()`, bukan `.int().positive()`. |
| `MIN_TPSL_NOTIONAL` | `10` | Minimum notional USDT untuk SL/TP; angka harus sesuai kebutuhan minimum order exchange. |
| `MOCK_AI` | `false` | Lihat bagian AI. |

## Risk setting

Perubahan risk selalu perlu diuji pada konfigurasi yang sama. **Tidak ada pengaturan di sini yang menjamin tidak ada kerugian.**

### Kapital dan circuit breaker

| Variabel | Default kode | Unit/keterangan |
|---|---|---|
| `MAX_POSITIONS` | `1` | Jumlah posisi aktif maksimum. |
| `MAX_TRADE_ALLOCATION` | schema `0.20`; `.env.example` `0.02` | **Fraksi balance**, bukan persen. `0.02` = 2%, `0.20` = 20%. Untuk lokal disarankan `0.02`, tapi kode schema bila variabel dihapus memakai `0.20`. Berikan nilai konservatif; schema saat ini melakukan `Number()`, bukan `.min(0).max(1)`. |
| `MAX_CONSECUTIVE_LOSS` | schema `5`; `.env.example` `5` | Dipakai untuk staged allocation. `.env.example` sebelumnya bisa `8`, tetapi kode defaultnya `5`. Berikan nilai positif. |
| `MAX_DRAWDOWN_PERCENT` | `20`, tetapi server auto-stop punya fallback `15` | Persen. `src/config/env.ts` default `20`, `risk-manager.ts` memakai `env.MAX_DRAWDOWN_PERCENT`, dan `server.ts` membaca `process.env` dengan fallback `15`. Setel variabel secara eksplisit, misalnya `MAX_DRAWDOWN_PERCENT=20`, agar kedua path memakai nilai yang sama. |
| `MIN_TPSL_NOTIONAL` | `10` | Minimum notional USDT, bukan persen. |

`MAX_TRADE_ALLOCATION` adalah batas alokasi/balance, **bukan jaminan risk-per-trade 2%** dan bukan jaminan bahwa stop-loss akan terisi pada kerugian tepat 2%. Periksa juga sizing, leverage, exchange minimum, SL/TP, slippage, dan margin exchange.

### Strategi dan SL/TP

Persentase berikut memakai **persen (`1.0` = 1%)**, bukan fraksi (`0.01` = 1%).

| Strategi | Variabel | Default kode |
|---|---|---|
| `SCALPING` | `SCALP_MAX_HOLD_MINUTES` | `10` |
| `SCALPING` | `SCALP_PROFIT_EXIT_MINUTES` | `5` |
| `SCALPING` | `SCALP_PROFIT_TARGET_PERCENT` | `0.5` |
| `SCALPING` | `SCALP_MAX_LOSS_PERCENT` | `0.3` |
| `INTRADAY` | `INTRADAY_MAX_HOLD_MINUTES` | `240` |
| `INTRADAY` | `INTRADAY_PROFIT_EXIT_MINUTES` | `60` |
| `INTRADAY` | `INTRADAY_PROFIT_TARGET_PERCENT` | `2.0` |
| `INTRADAY` | `INTRADAY_MAX_LOSS_PERCENT` | `1.0` |
| `SWING` | `SWING_MAX_HOLD_MINUTES` | `1440` |
| `SWING` | `SWING_PROFIT_EXIT_MINUTES` | `240` |
| `SWING` | `SWING_PROFIT_TARGET_PERCENT` | `5.0` |
| `SWING` | `SWING_MAX_LOSS_PERCENT` | `2.0` |

`MIN_TPSL_NOTIONAL` adalah nilai minimum untuk notional SL/TP, bukan `*_MAX_LOSS_PERCENT`. Perhatikan juga risk setting tambahan di `src/core/risk`, `src/core/market`, dan `src/config/constants.ts`; tidak semua konstanta hard-coded di-expose melalui `.env`.

## PAPER vs LIVE

### `TRADING_MODE=PAPER` (default; `.env.example` memakai ini)

Berdasarkan implementasi saat ini:

- `BitgetClient.placeOrder` tidak mengirim order; mengembalikan order id `mock-market-*`.
- `BitgetClient.placeTPSLOrder` tidak mengirim TP/SL order; mengembalikan order id mock.
- `BitgetClient.closePosition` tidak mengirim close order; mengembalikan order id `mock-close-*`.
- `BitgetClient.setLeverage` tidak mengirim perubahan leverage.
- Account status memakai saldo virtual **`$1 + realized PnL`** pada current session; `.env.example` tidak mengubah nilai `$1` ini.
- Posisi di-isolate ke session trades, bukan posisi exchange.
- **Market data tetap diambil dari Bitget**; `getAccountBalance` dan `getPositions` tetap bisa dipanggil. PAPER tidak berarti offline atau tanpa Bitget API credential.
- MongoDB tetap diperlukan untuk session, trade, directive, dan risk data.
- `MOCK_AI` independen: `MOCK_AI=true` tidak sama dengan `TRADING_MODE=PAPER`.

`PAPER` adalah **order isolation**, bukan jaminan bahwa semua operasi side-effect-free atau tidak ada request network. Tetap jalankan dengan kredensial terpisah dan review log.

### `TRADING_MODE=LIVE`

Berdasarkan implementasi saat ini:

- `setLeverage` dapat mengirim perubahan leverage ke Bitget.
- `placeOrder` dapat mengirim order riil ke Bitget.
- `placeTPSLOrder` dapat mengirim TP/SL order riil.
- `closePosition` dapat mengirim close-position request riil.
- Posisi exchange riil dijadikan dasar account status; **LIVE menampilkan semua posisi Bitget riil**, tidak hanya posisi session bot.
- SL/TP, leverage, sizing, circuit breaker, dan risk setting tetap bergantung konfigurasi; tidak ada guarantee tidak ada loss.
- `BITGET_BASE_URL` default production Bitget. Jangan menggantinya ke test endpoint kecuali Anda tahu kompatibilitasnya.
- Gunakan API key permission minimum, tanpa withdrawal, pisahkan key trading dari key admin, dan uji `PAPER` lebih dulu.

**Peringatan trading:** `LIVE` dapat memakai dana riil. Review semua risk setting, order permission, SL/TP, MongoDB session, koneksi, dan live behavior sebelum menjalankan. Dokumen ini bukan rekomendasi investasi.

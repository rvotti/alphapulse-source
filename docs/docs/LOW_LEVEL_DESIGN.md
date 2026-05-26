# AlphaPulse — Low-Level Design (LLD)

## 1. Frontend Module Map

```text
src/
├── routes/                       # TanStack Router file-based routes
│   ├── __root.tsx                # Root layout · QueryClientProvider · 404 / Error boundaries
│   ├── index.tsx                 # Landing page (hero, feature grid, exchange chips)
│   ├── market.tsx                # Market overview (groups + sparkline cards)
│   ├── stock.$symbol.tsx         # Stock detail (chart, indicators, fundamentals, thesis, news, peers)
│   ├── portfolio.tsx             # Holdings + summary cards + allocation bar
│   ├── watchlist.tsx             # Saved tickers list
│   ├── alerts.tsx                # Active/triggered alerts + inbox tabs
│   ├── screener.tsx              # Conversational AI screener
│   ├── auth.tsx                  # Sign in/up + Google OAuth
│   └── api/public/               # Public HTTP routes (webhooks, cron)
├── components/
│   ├── stock/
│   │   ├── TopBar.tsx            # Sticky nav + ticker search + suggestions
│   │   ├── PriceHeader.tsx       # Symbol, name, price, change, exchange chip
│   │   ├── PriceChart.tsx        # Recharts area chart with range tabs
│   │   ├── IndicatorPanes.tsx    # RSI + MACD dual-pane
│   │   ├── StatGrid.tsx          # Reusable label/value grid
│   │   ├── ThesisCard.tsx        # AI thesis with verdict badge
│   │   ├── NewsSentiment.tsx     # Headlines + sentiment dots
│   │   ├── PeerCompare.tsx       # Peer comparison table
│   │   ├── WatchlistButton.tsx   # Toggle save/unsave
│   │   └── AlertButton.tsx       # Inline alert popover
│   ├── ui/                       # shadcn/ui primitives (button, card, dialog, …)
│   └── NotificationsBell.tsx     # Realtime unread badge
├── lib/
│   ├── auth.ts                   # useAuth() hook (session listener)
│   ├── stock-api.ts              # Typed wrappers for stock-data + stock-thesis
│   ├── exchanges.ts              # Exchange code ↔ suffix mapping
│   ├── format.ts                 # Number / percent / compact formatters
│   ├── utils.ts                  # cn() class helper
│   └── error-page.ts             # Branded 500 fallback HTML
├── integrations/supabase/        # Auto-generated — do NOT edit
│   ├── client.ts                 # Browser supabase client
│   ├── client.server.ts          # Service-role server client
│   ├── auth-middleware.ts        # requireSupabaseAuth for server fns
│   ├── auth-attacher.ts          # Attaches JWT to server-fn calls
│   └── types.ts                  # Generated DB types
├── styles.css                    # Tailwind v4 @import + design tokens (oklch)
├── router.tsx                    # Router bootstrap (QueryClient context)
├── start.ts                      # TanStack Start middleware
└── server.ts                     # Cloudflare Worker entry
```

## 2. Database Schema

### `watchlist`
| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | `gen_random_uuid()` |
| `user_id` | uuid FK → `auth.users.id` | cascade delete |
| `symbol` | text | with exchange suffix, e.g. `RELIANCE.NS` |
| `exchange` | text | code: `US`, `NSE`, `BSE`, `LSE`, `TSE`, `XETRA` |
| `name` | text nullable | company name |
| `created_at` | timestamptz default `now()` | |

**Indexes**: `(user_id, symbol)` unique  
**RLS**: `user_id = auth.uid()` on select/insert/update/delete

### `holdings`
| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `user_id` | uuid FK | cascade delete |
| `symbol` | text | base ticker, no suffix |
| `exchange` | text | code |
| `shares` | numeric | > 0 |
| `avg_cost` | numeric | ≥ 0 |
| `buy_date` | date nullable | |
| `notes` | text nullable | |
| `created_at` | timestamptz | |

**RLS**: same `user_id = auth.uid()` pattern

### `price_alerts`
| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `user_id` | uuid FK | |
| `symbol` | text | with suffix |
| `exchange` | text | |
| `condition` | text | `'above'` or `'below'` |
| `target_price` | numeric | > 0 |
| `active` | bool default true | |
| `triggered_at` | timestamptz nullable | |
| `triggered_price` | numeric nullable | |
| `created_at` | timestamptz | |

### `notifications`
| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `user_id` | uuid FK | |
| `title` | text | |
| `body` | text nullable | |
| `symbol` | text nullable | for deep-link |
| `read` | bool default false | |
| `created_at` | timestamptz | |

**Realtime**: `ALTER PUBLICATION supabase_realtime ADD TABLE notifications;`

## 3. Edge Function Contracts

### `stock-data`
```ts
// Request
POST { symbol: string, range: "1D"|"1W"|"1M"|"1Y"|"5Y" }
// Response (StockData)
{
  symbol, name, price, prevClose, change, changePct, currency, exchange,
  candles: [{t, o, h, l, c, v}],
  dailySeries: [{t, c, sma50, sma200, bollU, bollL, rsi, macd, macdSignal, macdHist}],
  technicals: {rsi, macd, macdSignal, macdHist, sma50, sma200, bollUpper, bollLower, bollMid, currency},
  fundamentals: {peRatio, forwardPE, eps, marketCap, revenue, debtToEquity,
                 dividendYield, profitMargin, beta, sector, industry, website, longName},
  risk: {volatility, beta, maxDrawdown, week52High, week52Low}
}
```

### `stock-thesis`
```ts
POST <StockData>
// Returns
{
  summary: string,
  bullCase: string[],
  bearCase: string[],
  verdict: "BUY" | "HOLD" | "SELL",
  confidence: number,   // 0-100
  rationale: string
}
```

### `news-sentiment`
```ts
POST { symbol: string, name?: string }
// Returns
{ items: [{ title, source, time, url, sentiment /* -1..+1 */ }] }
```

### `market-overview`
```ts
GET   // no body
// Returns
{
  fetchedAt: number,
  quotes: [{
    symbol, label, group, region, price, prevClose,
    change, changePct, currency, spark: number[]
  }]
}
```

### `symbol-search`
```ts
POST { query: string, exchange?: string }
// Returns
{ results: [{ symbol, name, exchange?, type? }] }
```

### `portfolio-quotes`
```ts
POST { symbols: string[] }
// Returns
{ quotes: [{ symbol, price, prevClose, change, changePct, currency, name }] }
```

### `ai-screener`
```ts
POST { query: string, history?: {role, content}[] }
// Returns
{
  interpretation: string,
  results: [{
    symbol, name, price, change, changePct, currency,
    marketCap, peRatio, dividendYield, exchange,
    reasoning, sparkline, unavailable?
  }]
}
```

## 4. Component Interaction (Stock Detail)

```text
stock.$symbol.tsx
  │
  ├─ TopBar                 (search, nav)
  ├─ PriceHeader            (price + change)
  ├─ LiveBadge              (auto-refresh status)
  ├─ AlertButton            ↔ supabase.from("price_alerts")
  ├─ WatchlistButton        ↔ supabase.from("watchlist")
  ├─ PriceChart             ← StockData.candles
  ├─ IndicatorPanes         ← StockData.dailySeries
  ├─ FundamentalsGrid       ← StockData.fundamentals
  ├─ RiskGrid               ← StockData.risk
  ├─ TechSnapshot           ← StockData.technicals
  ├─ ThesisCard             ↔ stock-thesis edge function
  ├─ NewsSentiment          ↔ news-sentiment edge function
  └─ PeerCompare            (static demo data — v2 will be live)
```

## 5. Live Auto-Refresh (Stock Page)

```ts
// Every 30s OR when tab regains focus, silently refetch and update lastUpdated.
useEffect(() => {
  const timer = setInterval(refresh, 30_000);
  document.addEventListener("visibilitychange", onVisible);
  return cleanup;
}, [symbol, range]);
```

Visible **`Live · Ns ago`** badge updates every second with a `RefreshCw` spinner during silent refresh.

## 6. Indicator Calculations (in `stock-data`)

- **SMA** = simple moving average over last N closes (50, 200)
- **RSI(14)** = Wilder's smoothing of gain/loss ratio
- **MACD(12,26,9)** = EMA12 − EMA26; signal = EMA9 of MACD; hist = MACD − signal
- **Bollinger** = SMA20 ± 2 × σ20
- **Volatility (1Y)** = annualized stdev of daily returns × √252
- **Max DD** = max peak-to-trough drop over the 1Y window
- **Beta** = covariance(stock, ^GSPC) / variance(^GSPC) over 1Y

## 7. Exchange Suffix Logic

`src/lib/exchanges.ts` provides:
- `EXCHANGES`: list of supported exchanges with Yahoo suffix
- `applyExchangeSuffix(base, code)` → appends `.NS`, `.BO`, `.L`, `.T`, `.DE`, etc.
- `stripExchangeSuffix(symbol)` → returns `{base, code}` for the inverse

## 8. Auth Flow

1. `useAuth()` subscribes to `supabase.auth.onAuthStateChange`
2. Initial `getSession()` warms state on mount
3. Email signup → `signUp({email, password, options: {emailRedirectTo}})` → verification email
4. Email login → `signInWithPassword`
5. Google OAuth → `lovable.auth.signInWithOAuth("google", {redirect_uri})`
6. Authenticated supabase queries auto-include JWT; RLS enforces ownership

## 9. Error Handling

- **Route-level**: `__root.tsx` defines `errorComponent` + `notFoundComponent`
- **API errors**: `supabase.functions.invoke` returns `{data, error}` — components surface `error.message`
- **Network**: silent failure on background refresh, hard failure on initial load shows red banner
- **SSR catastrophic**: `server.ts` catches h3-swallowed 500s and renders branded fallback HTML

## 10. Design Tokens (`src/styles.css`)

| Token | Value (oklch) | Use |
|---|---|---|
| `--background` | 0.14 0.01 240 | App background (dark navy) |
| `--card` | 0.18 0.012 240 | Card surface |
| `--cyan` | 0.82 0.17 215 | Primary accent (#00D9FF feel) |
| `--up` | 0.78 0.21 145 | Green for gains |
| `--down` | 0.68 0.24 22 | Red for losses |
| `--border` | 0.26 0.012 240 | Hairline borders |

Fonts: **Inter** (body), **JetBrains Mono** (numbers, tabs, ticker codes).

## 11. Build & Deploy Pipeline

```text
git push → GitHub Actions (or platform CI) →
  bun install →
  bun run build →     # Vite + TanStack Start + Cloudflare plugin
  wrangler deploy →   # Worker
  supabase functions deploy → Deno edge functions
```

## 12. Testing Strategy (recommended)

- **Unit**: `vitest` for `lib/format.ts`, `lib/exchanges.ts`, indicator math
- **Integration**: Playwright for login + watchlist add/remove + stock page render
- **Edge functions**: `deno test` with stubbed `fetch` for Yahoo Finance

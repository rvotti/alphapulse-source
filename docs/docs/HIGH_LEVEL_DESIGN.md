# AlphaPulse — High-Level Design (HLD)

## 1. Purpose

AlphaPulse delivers an **institutional-quality stock research terminal to retail investors**, combining live market data, technical indicators, fundamentals, AI-generated investment theses, news sentiment, and personalized portfolio tracking — all in one Bloomberg-inspired UI.

## 2. Goals & Non-Goals

### Goals
- Single-search-box access to **global equities** (US, India, UK, Japan, Germany, etc.)
- **Live** price updates (auto-refresh every 30s on stock page, 60s on market overview)
- **AI explainability**: every stock gets a plain-English bull/bear thesis and verdict
- **Personalization**: watchlist, portfolio P&L, price alerts, in-app notifications
- **Low operational cost**: serverless backend (Supabase edge functions + Postgres)

### Non-Goals
- Order execution / brokerage integration
- Real-time tick-level (sub-second) market data
- Backtesting engine
- Options chain / derivatives pricing

## 3. System Context

```text
                  ┌────────────────────────────────┐
                  │           Retail user          │
                  └──────────────┬─────────────────┘
                                 │ HTTPS
                                 ▼
                  ┌────────────────────────────────┐
                  │       AlphaPulse Frontend      │
                  │  (React 19 + TanStack Start)   │
                  │   on Cloudflare Workers        │
                  └──────┬───────────────────┬─────┘
                         │                   │
                         │ supabase-js       │ realtime WebSocket
                         ▼                   ▼
            ┌─────────────────────┐   ┌─────────────────────┐
            │  Supabase Auth      │   │ Supabase Realtime   │
            │  (email + Google)   │   │ (postgres_changes)  │
            └──────────┬──────────┘   └──────────┬──────────┘
                       │                          │
                       ▼                          ▼
            ┌──────────────────────────────────────────┐
            │       Supabase Postgres (RLS on)         │
            └──────────────────────┬───────────────────┘
                                   │
                                   ▼
            ┌──────────────────────────────────────────┐
            │      Supabase Edge Functions (Deno)      │
            └─────┬──────────────────────────┬─────────┘
                  │                          │
                  ▼                          ▼
       ┌────────────────────┐   ┌────────────────────────┐
       │   Yahoo Finance    │   │   Google Gemini        │
       │  (price, news,     │   │  (thesis, sentiment,   │
       │   fundamentals)    │   │   screening)           │
       └────────────────────┘   └────────────────────────┘
```

## 4. Major Components

| Layer | Component | Responsibility |
|---|---|---|
| **Frontend** | TanStack Router | File-based routing, type-safe links, SSR |
| | TanStack Query | Server state, caching, refetch, background updates |
| | Recharts | Price area chart + RSI/MACD indicator panes |
| | Tailwind v4 + shadcn/ui | Dark Bloomberg-terminal aesthetic, design tokens |
| **Auth** | Supabase Auth | Email/password, Google OAuth, session JWT |
| **Database** | Supabase Postgres | User-scoped storage with RLS |
| **Realtime** | Supabase Realtime | Push notifications to NotificationsBell |
| **API / Logic** | Supabase Edge Functions | 7 functions for data fetch + AI calls |
| **External** | Yahoo Finance | Market data (free, undocumented but stable) |
| | Google Gemini | LLM for thesis, sentiment, screening |

## 5. Key User Journeys

### 5.1 Look up a stock
1. User types `AAPL` in TopBar → autocomplete via `symbol-search`
2. Selects ticker → routes to `/stock/AAPL`
3. `fetchStockData('AAPL', '1Y')` → `stock-data` edge function → Yahoo Finance
4. Parallel: `fetchThesis(data)` → `stock-thesis` → Gemini
5. Parallel: `NewsSentiment` calls `news-sentiment` → headlines + sentiment
6. Auto-refresh every 30s in background, visible "Live · Ns ago" badge

### 5.2 Add a price alert
1. User signs in (Google or email)
2. On stock page, click **Alerts** → enters target price → POST to `price_alerts`
3. (Future) A scheduled cron edge function compares live price vs target, inserts a `notifications` row
4. `NotificationsBell` subscribes to `postgres_changes` on `notifications` → badge increments

### 5.3 Run the AI screener
1. User types "cheap large-cap tech with strong momentum"
2. `ai-screener` calls Gemini → interprets criteria, returns ranked symbols
3. Function enriches each symbol with live price + change + sparkline
4. Cards render with rationale; click → stock detail page

## 6. Data Flow Patterns

| Pattern | Used For | Why |
|---|---|---|
| **Loader + useSuspenseQuery** | Static-ish page loads | SSR-friendly, no flicker |
| **useQuery + refetchInterval** | Market overview, live prices | Background polling |
| **supabase.functions.invoke** | Stock detail page | Authenticated server calls |
| **Realtime subscriptions** | Notifications | Push, no polling |
| **Direct table query** | Watchlist, holdings, alerts | RLS-enforced, simple CRUD |

## 7. Security

- **RLS on every user table** — users can only see/modify their own rows
- **No service role key in client** — only edge functions use it
- **Auth tokens** auto-attached by Supabase client; JWT verified on edge functions
- **Secrets** (Gemini key) stored as Supabase function secrets, never bundled
- **CORS** enabled on edge functions for browser calls

## 8. Performance

- **Cold start**: ~200ms edge function cold start; mitigated by `staleTime` caching
- **Bundle size**: Vite tree-shaking + code-splitting per route
- **Live refresh**: silent background `setInterval` doesn't block UI
- **Image-free**: pure CSS/SVG charting (Recharts) — no chart images to load

## 9. Scalability

- **Stateless edge functions** — scale horizontally on Deno Deploy / Cloudflare
- **Postgres** — handles 10K+ users on free tier with proper indexing
- **Yahoo Finance** — undocumented, rate-limited; production should add a paid market data provider (Polygon, IEX, Alpha Vantage)
- **AI cost** — thesis generated on-demand and cached client-side per session

## 10. Future Enhancements

- Scheduled cron job to evaluate price alerts (currently triggers on-demand only)
- Email/push notifications via Resend / FCM
- Earnings calendar, analyst estimates, insider trades
- Replace Yahoo Finance with a licensed provider for production use
- Backtesting / paper trading
- Mobile-native shell (Capacitor / Tauri)

## 11. Constraints

- **Yahoo Finance** is undocumented and may rate-limit / break — production needs a backup data source
- **Gemini latency**: thesis generation takes 2–5s — UI shows skeleton/loader
- **Free tier limits**: Supabase free tier = 500MB DB, 2GB egress; sufficient for hundreds of users

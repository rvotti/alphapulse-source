import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { TopBar } from "@/components/stock/TopBar";
import { PriceHeader } from "@/components/stock/PriceHeader";
import { PriceChart } from "@/components/stock/PriceChart";
import { IndicatorPanes } from "@/components/stock/IndicatorPanes";
import { StatGrid, type Stat } from "@/components/stock/StatGrid";
import { ThesisCard } from "@/components/stock/ThesisCard";
import { NewsSentiment } from "@/components/stock/NewsSentiment";
import { PeerCompare } from "@/components/stock/PeerCompare";
import { WatchlistButton } from "@/components/stock/WatchlistButton";
import { AlertButton } from "@/components/stock/AlertButton";
import { fetchStockData, fetchThesis, type StockData, type Thesis } from "@/lib/stock-api";
import { fmtCompact, fmtNum, fmtPctRaw } from "@/lib/format";
import { Loader2, RefreshCw } from "lucide-react";

const AUTO_REFRESH_MS = 30_000;

export const Route = createFileRoute("/stock/$symbol")({
  component: StockPage,
});

function StockPage() {
  const { symbol } = Route.useParams();
  const [range, setRange] = useState("1Y");
  const [data, setData] = useState<StockData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<number | null>(null);

  const [thesis, setThesis] = useState<Thesis | null>(null);
  const [thesisLoading, setThesisLoading] = useState(false);
  const [thesisError, setThesisError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    fetchStockData(symbol, range)
      .then((d) => alive && (setData(d), setLoading(false), setLastUpdated(Date.now())))
      .catch((e) => alive && (setError(e.message ?? "Failed to load"), setLoading(false)));
    return () => {
      alive = false;
    };
  }, [symbol, range]);

  // Live auto-refresh: silently refetch on an interval and when the tab regains focus.
  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setInterval> | null = null;

    async function refresh() {
      if (document.hidden) return;
      setRefreshing(true);
      try {
        const d = await fetchStockData(symbol, range);
        if (!alive) return;
        setData(d);
        setLastUpdated(Date.now());
      } catch {
        // ignore transient errors on background refresh
      } finally {
        if (alive) setRefreshing(false);
      }
    }

    function onVisibility() {
      if (!document.hidden) refresh();
    }

    timer = setInterval(refresh, AUTO_REFRESH_MS);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      alive = false;
      if (timer) clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [symbol, range]);

  function loadThesis(d: StockData) {
    setThesisLoading(true);
    setThesisError(null);
    fetchThesis(d)
      .then((t) => {
        setThesis(t);
        setThesisLoading(false);
      })
      .catch((e) => {
        setThesisError(e.message ?? "Failed");
        setThesisLoading(false);
      });
  }

  useEffect(() => {
    if (data && !thesis && !thesisLoading) loadThesis(data);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data?.symbol]);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <TopBar defaultSymbol={symbol} />
      {loading && !data && (
        <div className="flex items-center justify-center gap-2 px-6 py-24 text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin text-cyan" />
          Loading {symbol}…
        </div>
      )}
      {error && !data && (
        <div className="px-6 py-12">
          <div className="mx-auto max-w-xl rounded-sm border border-[var(--down)]/40 bg-[var(--down)]/10 p-4 text-sm text-[var(--down)]">
            Failed to load {symbol}: {error}
          </div>
        </div>
      )}
      {data && (
        <>
          <PriceHeader data={data} />
          <div className="flex flex-wrap items-center justify-end gap-2 px-3 pt-3 md:px-4">
            <LiveBadge refreshing={refreshing} lastUpdated={lastUpdated} />
            <AlertButton symbol={data.symbol} currentPrice={data.price} />
            <WatchlistButton symbol={data.symbol} name={data.name} />
          </div>
          <div className="space-y-3 p-3 md:p-4">
            <PriceChart data={data} range={range} onRangeChange={setRange} />
            <IndicatorPanes data={data} />
            <div className="grid gap-3 lg:grid-cols-3">
              <div className="lg:col-span-2">
                <FundamentalsGrid data={data} />
              </div>
              <RiskGrid data={data} />
            </div>
            <TechSnapshot data={data} />
            <div className="grid gap-3 lg:grid-cols-3">
              <div className="lg:col-span-2">
                <ThesisCard
                  thesis={thesis}
                  loading={thesisLoading}
                  error={thesisError}
                  onRetry={() => data && loadThesis(data)}
                />
              </div>
              <NewsSentiment symbol={data.symbol} name={data.name} />
            </div>
            <PeerCompare active={data.symbol} />
          </div>
        </>
      )}
    </div>
  );
}

function FundamentalsGrid({ data }: { data: StockData }) {
  const f = data.fundamentals;
  const stats: Stat[] = [
    { label: "Market Cap", value: fmtCompact(f.marketCap) },
    { label: "Revenue (TTM)", value: fmtCompact(f.revenue) },
    { label: "P/E", value: fmtNum(f.peRatio, 2) },
    { label: "Fwd P/E", value: fmtNum(f.forwardPE, 2) },
    { label: "EPS", value: fmtNum(f.eps, 2) },
    { label: "Debt / Equity", value: f.debtToEquity != null ? fmtNum(f.debtToEquity, 2) : "—" },
    { label: "Dividend Yield", value: fmtPctRaw(f.dividendYield) },
    { label: "Profit Margin", value: fmtPctRaw(f.profitMargin) },
  ];
  return <StatGrid title="Fundamentals" stats={stats} cols={4} />;
}

function RiskGrid({ data }: { data: StockData }) {
  const r = data.risk;
  const stats: Stat[] = [
    { label: "Volatility (1Y)", value: `${r.volatility.toFixed(1)}%` },
    { label: "Beta", value: fmtNum(r.beta, 2) },
    { label: "Max DD (1Y)", value: `${r.maxDrawdown.toFixed(1)}%`, tone: "down" },
    { label: "52w High", value: fmtNum(r.week52High, 2) },
    { label: "52w Low", value: fmtNum(r.week52Low, 2) },
    {
      label: "Range pos",
      value:
        r.week52High && r.week52Low
          ? `${(((data.price - r.week52Low) / (r.week52High - r.week52Low)) * 100).toFixed(0)}%`
          : "—",
      tone: "cyan",
    },
  ];
  return <StatGrid title="Risk Metrics" stats={stats} cols={2} />;
}

function TechSnapshot({ data }: { data: StockData }) {
  const t = data.technicals;
  const rsiVal = t.rsi ?? 0;
  const stats: Stat[] = [
    {
      label: "RSI (14)",
      value: fmtNum(t.rsi, 1),
      tone: rsiVal >= 70 ? "down" : rsiVal <= 30 ? "up" : "neutral",
      hint: rsiVal >= 70 ? "Overbought" : rsiVal <= 30 ? "Oversold" : "Neutral",
    },
    {
      label: "MACD",
      value: fmtNum(t.macd, 3),
      tone: (t.macd ?? 0) > (t.macdSignal ?? 0) ? "up" : "down",
      hint: `signal ${fmtNum(t.macdSignal, 3)}`,
    },
    {
      label: "SMA 50",
      value: fmtNum(t.sma50, 2),
      tone: (t.sma50 ?? 0) < data.price ? "up" : "down",
    },
    {
      label: "SMA 200",
      value: fmtNum(t.sma200, 2),
      tone: (t.sma200 ?? 0) < data.price ? "up" : "down",
    },
    { label: "Boll Upper", value: fmtNum(t.bollUpper, 2) },
    { label: "Boll Lower", value: fmtNum(t.bollLower, 2) },
  ];
  return <StatGrid title="Technical Indicators" stats={stats} cols={3} />;
}

function LiveBadge({ refreshing, lastUpdated }: { refreshing: boolean; lastUpdated: number | null }) {
  const [, force] = useState(0);
  useEffect(() => {
    const id = setInterval(() => force((x) => x + 1), 1000);
    return () => clearInterval(id);
  }, []);
  const label = !lastUpdated
    ? "—"
    : (() => {
        const s = Math.max(0, Math.round((Date.now() - lastUpdated) / 1000));
        if (s < 60) return `${s}s ago`;
        const m = Math.floor(s / 60);
        return `${m}m ago`;
      })();
  return (
    <div className="flex items-center gap-2 rounded-sm border border-border bg-card/40 px-2.5 py-1 text-[11px] text-muted-foreground">
      <span className="relative flex h-1.5 w-1.5">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-cyan/60" />
        <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-cyan" />
      </span>
      <span>Live</span>
      <span className="text-border">•</span>
      <span>{label}</span>
      {refreshing && <RefreshCw className="h-3 w-3 animate-spin text-cyan" />}
    </div>
  );
}
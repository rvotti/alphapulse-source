import { createFileRoute } from "@tanstack/react-router";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowDownRight, ArrowUpRight, RefreshCw } from "lucide-react";
import { TopBar } from "@/components/stock/TopBar";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/market")({
  head: () => ({
    meta: [
      { title: "Market Overview — AlphaPulse" },
      {
        name: "description",
        content:
          "Live global market overview: S&P 500, NASDAQ, NIFTY 50, SENSEX, FTSE, DAX, Nikkei, gold, oil, BTC and FX.",
      },
      { property: "og:title", content: "Market Overview — AlphaPulse" },
      {
        property: "og:description",
        content:
          "Live global indices, commodities, crypto and FX with sparklines and daily change.",
      },
    ],
  }),
  component: MarketPage,
});

type Quote = {
  symbol: string;
  label: string;
  group: "Indices" | "Asia" | "Europe" | "Commodities" | "Crypto" | "FX";
  region?: string;
  price: number | null;
  prevClose: number | null;
  change: number | null;
  changePct: number | null;
  currency: string | null;
  spark: number[];
};

const GROUP_ORDER: Quote["group"][] = [
  "Indices",
  "Asia",
  "Europe",
  "Commodities",
  "Crypto",
  "FX",
];

function fmtPrice(v: number | null, group: Quote["group"]) {
  if (v === null) return "—";
  const digits = group === "FX" ? 4 : 2;
  return v.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function Sparkline({ data, up }: { data: number[]; up: boolean }) {
  if (data.length < 2) {
    return <svg viewBox="0 0 100 28" className="h-7 w-24" />;
  }
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const stepX = 100 / (data.length - 1);
  const points = data
    .map((v, i) => `${(i * stepX).toFixed(2)},${(28 - ((v - min) / range) * 28).toFixed(2)}`)
    .join(" ");
  return (
    <svg
      viewBox="0 0 100 28"
      preserveAspectRatio="none"
      className={`h-7 w-24 ${up ? "text-cyan" : "text-red-500"}`}
    >
      <polyline
        points={points}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

function MarketPage() {
  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: ["market-overview"],
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke("market-overview");
      if (error) throw error;
      return data as { quotes: Quote[]; fetchedAt: number };
    },
    refetchInterval: 60_000,
    staleTime: 30_000,
  });

  const grouped = (data?.quotes ?? []).reduce<Record<string, Quote[]>>(
    (acc, q) => {
      (acc[q.group] ??= []).push(q);
      return acc;
    },
    {},
  );

  return (
    <div className="min-h-screen bg-background text-foreground">
      <TopBar />
      <main className="mx-auto max-w-6xl px-4 py-6 md:px-6">
        <div className="flex items-end justify-between gap-3">
          <div>
            <div className="font-mono text-[11px] uppercase tracking-wider text-cyan">
              Live · Auto-refresh every 60s
            </div>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight md:text-3xl">
              Market Overview
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Global indices, commodities, crypto and FX at a glance.
            </p>
          </div>
          <button
            onClick={() => refetch()}
            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-sm border border-border px-2.5 font-mono text-[11px] uppercase tracking-wider hover:bg-secondary"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>

        {isLoading && (
          <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 9 }).map((_, i) => (
              <div
                key={i}
                className="h-24 animate-pulse rounded-sm border border-border bg-card/60"
              />
            ))}
          </div>
        )}

        {!isLoading &&
          GROUP_ORDER.filter((g) => grouped[g]?.length).map((group) => (
            <section key={group} className="mt-8">
              <h2 className="mb-3 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                {group}
              </h2>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {grouped[group].map((q) => {
                  const up = (q.changePct ?? 0) >= 0;
                  return (
                    <Link
                      key={q.symbol}
                      to="/stock/$symbol"
                      params={{ symbol: q.symbol }}
                      className="group rounded-sm border border-border bg-card p-4 transition hover:border-cyan/60"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="truncate text-sm font-semibold text-foreground">
                            {q.label}
                          </div>
                          <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                            {q.symbol}
                            {q.region ? ` · ${q.region}` : ""}
                          </div>
                        </div>
                        <Sparkline data={q.spark} up={up} />
                      </div>
                      <div className="mt-3 flex items-baseline justify-between gap-3">
                        <div className="font-mono text-xl tabular-nums text-foreground">
                          {fmtPrice(q.price, q.group)}
                        </div>
                        <div
                          className={`inline-flex items-center gap-1 font-mono text-xs tabular-nums ${
                            up ? "text-cyan" : "text-red-500"
                          }`}
                        >
                          {up ? (
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          ) : (
                            <ArrowDownRight className="h-3.5 w-3.5" />
                          )}
                          {q.change !== null
                            ? `${up ? "+" : ""}${q.change.toFixed(2)}`
                            : "—"}
                          {q.changePct !== null
                            ? ` (${up ? "+" : ""}${q.changePct.toFixed(2)}%)`
                            : ""}
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </section>
          ))}

        {data?.fetchedAt && (
          <div className="mt-8 text-center font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
            Last updated {new Date(data.fetchedAt).toLocaleTimeString()}
          </div>
        )}
      </main>
    </div>
  );
}
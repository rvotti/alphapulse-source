import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useRef, useEffect } from "react";
import { Loader2, Send, Sparkles, TrendingDown, TrendingUp } from "lucide-react";
import { TopBar } from "@/components/stock/TopBar";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/screener")({
  component: ScreenerPage,
});

type Pick = {
  symbol: string;
  name: string;
  price?: number;
  change?: number;
  changePct?: number;
  currency?: string;
  marketCap?: number | null;
  peRatio?: number | null;
  dividendYield?: number | null;
  exchange?: string | null;
  reasoning: string;
  sparkline?: number[];
  unavailable?: boolean;
};

type Turn = {
  role: "user" | "assistant";
  content: string;
  interpretation?: string;
  results?: Pick[];
};

const EXAMPLES = [
  "Cheap large-cap tech stocks with strong recent momentum",
  "Dividend stocks yielding over 4% in defensive sectors",
  "Indian stocks in renewable energy under 1000 INR",
  "AI infrastructure plays trading below their 200-day average",
];

function ScreenerPage() {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [turns, loading]);

  async function send(q: string) {
    const query = q.trim();
    if (!query || loading) return;
    setError(null);
    setInput("");
    const history = turns.map((t) => ({ role: t.role, content: t.content }));
    setTurns((p) => [...p, { role: "user", content: query }]);
    setLoading(true);
    try {
      const { data, error: e } = await supabase.functions.invoke("ai-screener", {
        body: { query, history },
      });
      if (e) throw e;
      if ((data as { error?: string })?.error) throw new Error((data as { error: string }).error);
      const d = data as { interpretation: string; results: Pick[] };
      setTurns((p) => [
        ...p,
        {
          role: "assistant",
          content: d.interpretation,
          interpretation: d.interpretation,
          results: d.results,
        },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <TopBar />
      <main className="mx-auto max-w-5xl px-4 py-6 md:px-6">
        <div className="mb-6 flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-cyan" />
          <h1 className="font-mono text-sm font-semibold uppercase tracking-wider">
            AI Screener
          </h1>
        </div>

        {turns.length === 0 && (
          <div className="mb-6 rounded-md border border-border bg-secondary/30 p-5">
            <p className="text-sm text-foreground">
              Describe what you're looking for in plain English. The AI will interpret your
              criteria, screen global markets, and return matching stocks with a short rationale.
            </p>
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {EXAMPLES.map((ex) => (
                <button
                  key={ex}
                  onClick={() => send(ex)}
                  className="rounded-sm border border-border bg-background px-3 py-2 text-left text-xs text-muted-foreground transition-colors hover:border-cyan hover:text-foreground"
                >
                  {ex}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="space-y-6">
          {turns.map((t, i) => (
            <div key={i}>
              {t.role === "user" ? (
                <div className="flex justify-end">
                  <div className="max-w-[80%] rounded-md bg-cyan/10 px-3 py-2 text-sm text-foreground">
                    {t.content}
                  </div>
                </div>
              ) : (
                <div>
                  {t.interpretation && (
                    <p className="mb-3 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                      {t.interpretation}
                    </p>
                  )}
                  <div className="grid gap-3 sm:grid-cols-2">
                    {t.results?.map((r) => <ResultCard key={r.symbol} r={r} />)}
                  </div>
                </div>
              )}
            </div>
          ))}
          {loading && (
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Screening markets…
            </div>
          )}
          {error && (
            <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {error}
            </div>
          )}
          <div ref={endRef} />
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            send(input);
          }}
          className="sticky bottom-4 mt-6 flex items-center gap-2 rounded-md border border-border bg-background/95 p-2 shadow-lg backdrop-blur"
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="e.g. profitable small-cap biotechs with cash runway over 2 years…"
            className="flex-1 bg-transparent px-2 text-sm text-foreground outline-none placeholder:text-muted-foreground"
            disabled={loading}
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="inline-flex h-8 items-center gap-1.5 rounded-sm bg-cyan px-3 font-mono text-xs font-semibold uppercase tracking-wider text-background hover:bg-cyan/90 disabled:opacity-50"
          >
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
            Run
          </button>
        </form>
      </main>
    </div>
  );
}

function ResultCard({ r }: { r: Pick }) {
  if (r.unavailable) {
    return (
      <div className="rounded-md border border-border bg-secondary/30 p-3">
        <div className="flex items-baseline justify-between">
          <span className="font-mono text-sm font-semibold">{r.symbol}</span>
          <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
            no data
          </span>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">{r.reasoning}</p>
      </div>
    );
  }
  const up = (r.changePct ?? 0) >= 0;
  const sparkPath = buildSparkPath(r.sparkline ?? []);
  return (
    <Link
      to="/stock/$symbol"
      params={{ symbol: r.symbol }}
      className="group flex flex-col rounded-md border border-border bg-secondary/30 p-3 transition-colors hover:border-cyan"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="font-mono text-sm font-semibold text-foreground">{r.symbol}</div>
          <div className="truncate text-[11px] text-muted-foreground">{r.name}</div>
        </div>
        <div className="shrink-0 text-right">
          <div className="font-mono text-sm text-foreground">
            {r.price?.toLocaleString(undefined, { maximumFractionDigits: 2 })}
            <span className="ml-1 text-[10px] uppercase text-muted-foreground">{r.currency}</span>
          </div>
          <div
            className={`flex items-center justify-end gap-1 font-mono text-[11px] ${
              up ? "text-emerald-400" : "text-red-400"
            }`}
          >
            {up ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
            {up ? "+" : ""}
            {r.changePct?.toFixed(2)}%
          </div>
        </div>
      </div>

      {sparkPath && (
        <svg viewBox="0 0 100 28" preserveAspectRatio="none" className="mt-2 h-7 w-full">
          <path
            d={sparkPath}
            fill="none"
            stroke={up ? "rgb(52,211,153)" : "rgb(248,113,113)"}
            strokeWidth="1.2"
          />
        </svg>
      )}

      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
        {r.marketCap != null && <span>Cap {fmtCap(r.marketCap)}</span>}
        {r.peRatio != null && <span>P/E {r.peRatio.toFixed(1)}</span>}
        {r.dividendYield != null && r.dividendYield > 0 && (
          <span>Yld {(r.dividendYield * 100).toFixed(2)}%</span>
        )}
      </div>

      <p className="mt-2 text-xs leading-relaxed text-foreground/80">{r.reasoning}</p>
    </Link>
  );
}

function buildSparkPath(values: number[]) {
  if (values.length < 2) return "";
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  return values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * 100;
      const y = 28 - ((v - min) / range) * 26 - 1;
      return `${i === 0 ? "M" : "L"}${x.toFixed(2)},${y.toFixed(2)}`;
    })
    .join(" ");
}

function fmtCap(n: number) {
  if (n >= 1e12) return `${(n / 1e12).toFixed(2)}T`;
  if (n >= 1e9) return `${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(2)}M`;
  return `${n}`;
}
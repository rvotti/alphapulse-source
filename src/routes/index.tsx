import { createFileRoute } from "@tanstack/react-router";
import { Link } from "@tanstack/react-router";
import { ArrowRight, BarChart3, Bookmark, Brain, Globe2, LineChart, Shield, Zap } from "lucide-react";
import { TopBar } from "@/components/stock/TopBar";
import { EXCHANGES } from "@/lib/exchanges";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/")({
  component: Index,
});

function Index() {
  const { user } = useAuth();
  return (
    <div className="min-h-screen bg-background text-foreground">
      <TopBar />
      <main className="relative">
        <div className="grid-bg absolute inset-0 opacity-30" />
        <section className="relative mx-auto max-w-6xl px-6 pb-16 pt-20 text-center">
          <div className="inline-flex items-center gap-2 rounded-sm border border-border bg-card/60 px-3 py-1 font-mono text-[11px] uppercase tracking-wider text-cyan">
            <Zap className="h-3 w-3" /> Live · Global Equities · AI Thesis
          </div>
          <h1 className="mt-6 text-5xl font-semibold tracking-tight md:text-6xl">
            Institutional-grade analysis,
            <br />
            <span className="text-cyan">on every stock, anywhere.</span>
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-base text-muted-foreground">
            Bloomberg-style terminals for retail. Pull live prices, technicals, fundamentals, risk
            and AI-generated investment theses across global exchanges.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/market"
              className="inline-flex items-center gap-2 rounded-sm bg-cyan px-5 py-2.5 font-mono text-sm font-semibold uppercase tracking-wider text-background hover:bg-cyan/90"
            >
              <Globe2 className="h-4 w-4" /> Market overview
            </Link>
            <Link
              to="/stock/$symbol"
              params={{ symbol: "AAPL" }}
              className="inline-flex items-center gap-2 rounded-sm border border-border px-5 py-2.5 font-mono text-sm uppercase tracking-wider hover:bg-secondary"
            >
              View AAPL demo <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to={user ? "/watchlist" : "/auth"}
              className="inline-flex items-center gap-2 rounded-sm border border-border px-5 py-2.5 font-mono text-sm uppercase tracking-wider hover:bg-secondary"
            >
              <Bookmark className="h-4 w-4" /> {user ? "My watchlist" : "Sign in"}
            </Link>
          </div>

          <div className="mt-10 flex flex-wrap items-center justify-center gap-2">
            {EXCHANGES.map((ex) => (
              <Link
                key={ex.code}
                to="/stock/$symbol"
                params={{ symbol: ex.suffix ? `${ex.example}${ex.suffix}` : ex.example }}
                className="rounded-sm border border-border bg-card/60 px-3 py-1.5 font-mono text-[11px] uppercase tracking-wider text-muted-foreground hover:border-cyan/60 hover:text-cyan"
              >
                {ex.label}
              </Link>
            ))}
          </div>
        </section>

        <section id="features" className="relative mx-auto max-w-6xl px-6 pb-24">
          <div className="grid gap-3 md:grid-cols-3">
            {[
              { Icon: LineChart, t: "Live price + indicators", d: "RSI, MACD, SMA50/200, Bollinger bands across 1D–5Y windows." },
              { Icon: BarChart3, t: "Fundamentals & risk", d: "P/E, EPS, market cap, D/E, volatility, beta, drawdown, 52w range." },
              { Icon: Brain, t: "AI investment thesis", d: "Bull case, bear case and a clear verdict with confidence score." },
              { Icon: Globe2, t: "Global exchanges", d: "NYSE, NASDAQ, NSE, BSE, LSE, TSE, XETRA — one search box." },
              { Icon: Shield, t: "Peer comparison", d: "Compare against sector peers and benchmark indices at a glance." },
              { Icon: Zap, t: "News sentiment", d: "Real-time headlines scored for tone and aggregated to a daily signal." },
            ].map(({ Icon, t, d }) => (
              <div key={t} className="rounded-sm border border-border bg-card p-5">
                <Icon className="h-4 w-4 text-cyan" />
                <div className="mt-3 text-sm font-semibold">{t}</div>
                <div className="mt-1 text-sm text-muted-foreground">{d}</div>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}

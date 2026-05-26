import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Loader2, Plus, Trash2, TrendingDown, TrendingUp, X } from "lucide-react";
import { TopBar } from "@/components/stock/TopBar";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { EXCHANGES, applyExchangeSuffix, type ExchangeCode } from "@/lib/exchanges";

export const Route = createFileRoute("/portfolio")({
  component: PortfolioPage,
});

type Holding = {
  id: string;
  symbol: string;
  exchange: string;
  shares: number;
  avg_cost: number;
  buy_date: string | null;
  notes: string | null;
};

type Quote = {
  symbol: string;
  price: number | null;
  prevClose: number | null;
  change: number | null;
  changePct: number | null;
  currency: string | null;
  name: string | null;
};

function fmt(n: number | null | undefined, digits = 2) {
  if (n === null || n === undefined || Number.isNaN(n)) return "—";
  return n.toLocaleString(undefined, { maximumFractionDigits: digits, minimumFractionDigits: digits });
}

function PortfolioPage() {
  const { user, loading: authLoading } = useAuth();
  const nav = useNavigate();
  const [holdings, setHoldings] = useState<Holding[]>([]);
  const [quotes, setQuotes] = useState<Record<string, Quote>>({});
  const [loading, setLoading] = useState(true);
  const [quotesLoading, setQuotesLoading] = useState(false);
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    if (!authLoading && !user) nav({ to: "/auth" });
  }, [user, authLoading, nav]);

  async function load() {
    if (!user) return;
    setLoading(true);
    const { data } = await supabase
      .from("holdings")
      .select("id,symbol,exchange,shares,avg_cost,buy_date,notes")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });
    const rows = (data ?? []) as Holding[];
    setHoldings(rows);
    setLoading(false);
    if (rows.length) {
      setQuotesLoading(true);
      const symbols = Array.from(new Set(rows.map((h) => applyExchangeSuffix(h.symbol, h.exchange))));
      const { data: q } = await supabase.functions.invoke("portfolio-quotes", {
        body: { symbols },
      });
      const map: Record<string, Quote> = {};
      for (const quote of (q?.quotes ?? []) as Quote[]) map[quote.symbol] = quote;
      setQuotes(map);
      setQuotesLoading(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  async function remove(id: string) {
    await supabase.from("holdings").delete().eq("id", id);
    setHoldings((h) => h.filter((x) => x.id !== id));
  }

  const summary = useMemo(() => {
    let cost = 0;
    let value = 0;
    let dayChange = 0;
    const bySymbol: { symbol: string; value: number; pl: number; plPct: number }[] = [];
    for (const h of holdings) {
      const key = applyExchangeSuffix(h.symbol, h.exchange);
      const q = quotes[key];
      const hCost = Number(h.shares) * Number(h.avg_cost);
      cost += hCost;
      if (q?.price != null) {
        const hVal = Number(h.shares) * q.price;
        value += hVal;
        if (q.prevClose != null) {
          dayChange += Number(h.shares) * (q.price - q.prevClose);
        }
        bySymbol.push({
          symbol: h.symbol,
          value: hVal,
          pl: hVal - hCost,
          plPct: hCost ? ((hVal - hCost) / hCost) * 100 : 0,
        });
      }
    }
    const pl = value - cost;
    const plPct = cost ? (pl / cost) * 100 : 0;
    const dayPct = value - dayChange ? (dayChange / (value - dayChange)) * 100 : 0;
    bySymbol.sort((a, b) => b.value - a.value);
    return { cost, value, pl, plPct, dayChange, dayPct, bySymbol };
  }, [holdings, quotes]);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <TopBar />
      <main className="mx-auto max-w-6xl px-4 py-8 md:px-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="font-mono text-xs uppercase tracking-[0.18em] text-muted-foreground">
              Portfolio Tracker
            </h1>
            <p className="mt-1 text-2xl font-semibold">Your holdings</p>
          </div>
          <button
            onClick={() => setAdding(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-sm bg-cyan px-3 font-mono text-xs font-semibold uppercase tracking-wider text-background hover:bg-cyan/90"
          >
            <Plus className="h-4 w-4" /> Add holding
          </button>
        </div>

        {/* Summary cards */}
        <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
          <SummaryCard label="Total Value" value={`$${fmt(summary.value)}`} sub={quotesLoading ? "loading…" : undefined} />
          <SummaryCard label="Total Cost" value={`$${fmt(summary.cost)}`} />
          <SummaryCard
            label="Total P&L"
            value={`${summary.pl >= 0 ? "+" : ""}$${fmt(summary.pl)}`}
            sub={`${summary.plPct >= 0 ? "+" : ""}${fmt(summary.plPct)}%`}
            positive={summary.pl >= 0}
            highlight
          />
          <SummaryCard
            label="Today"
            value={`${summary.dayChange >= 0 ? "+" : ""}$${fmt(summary.dayChange)}`}
            sub={`${summary.dayPct >= 0 ? "+" : ""}${fmt(summary.dayPct)}%`}
            positive={summary.dayChange >= 0}
            highlight
          />
        </div>

        {/* Allocation */}
        {summary.bySymbol.length > 0 && summary.value > 0 && (
          <div className="mt-6 rounded-sm border border-border bg-card p-4">
            <div className="mb-2 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
              Allocation
            </div>
            <div className="flex h-3 overflow-hidden rounded-sm bg-secondary">
              {summary.bySymbol.map((s, i) => (
                <div
                  key={s.symbol}
                  title={`${s.symbol} ${((s.value / summary.value) * 100).toFixed(1)}%`}
                  style={{
                    width: `${(s.value / summary.value) * 100}%`,
                    background: `hsl(${(i * 47) % 360} 70% 55%)`,
                  }}
                />
              ))}
            </div>
            <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-mono text-muted-foreground">
              {summary.bySymbol.map((s, i) => (
                <span key={s.symbol} className="inline-flex items-center gap-1.5">
                  <span
                    className="inline-block h-2 w-2 rounded-sm"
                    style={{ background: `hsl(${(i * 47) % 360} 70% 55%)` }}
                  />
                  {s.symbol} {((s.value / summary.value) * 100).toFixed(0)}%
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Holdings table */}
        <div className="mt-6 rounded-sm border border-border bg-card">
          {loading ? (
            <div className="flex items-center gap-2 px-4 py-10 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin text-cyan" /> Loading…
            </div>
          ) : holdings.length === 0 ? (
            <div className="px-4 py-12 text-center text-sm text-muted-foreground">
              No holdings yet. Click <span className="text-cyan">Add holding</span> to track your first position.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                    <th className="px-3 py-2 text-left">Symbol</th>
                    <th className="px-3 py-2 text-right">Shares</th>
                    <th className="px-3 py-2 text-right">Avg Cost</th>
                    <th className="px-3 py-2 text-right">Price</th>
                    <th className="px-3 py-2 text-right">Value</th>
                    <th className="px-3 py-2 text-right">P&L</th>
                    <th className="px-3 py-2 text-right">Day</th>
                    <th className="px-3 py-2"></th>
                  </tr>
                </thead>
                <tbody>
                  {holdings.map((h) => {
                    const key = applyExchangeSuffix(h.symbol, h.exchange);
                    const q = quotes[key];
                    const value = q?.price != null ? Number(h.shares) * q.price : null;
                    const cost = Number(h.shares) * Number(h.avg_cost);
                    const pl = value != null ? value - cost : null;
                    const plPct = pl != null && cost ? (pl / cost) * 100 : null;
                    const dayPct = q?.changePct ?? null;
                    return (
                      <tr key={h.id} className="border-b border-border/60 last:border-b-0">
                        <td className="px-3 py-2.5">
                          <Link
                            to="/stock/$symbol"
                            params={{ symbol: key }}
                            className="font-mono font-semibold text-foreground hover:text-cyan"
                          >
                            {h.symbol}
                          </Link>
                          <div className="font-mono text-[10px] uppercase text-muted-foreground">
                            {h.exchange}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono">{fmt(h.shares, 4)}</td>
                        <td className="px-3 py-2.5 text-right font-mono">{fmt(h.avg_cost)}</td>
                        <td className="px-3 py-2.5 text-right font-mono">{fmt(q?.price ?? null)}</td>
                        <td className="px-3 py-2.5 text-right font-mono">{fmt(value)}</td>
                        <td
                          className="px-3 py-2.5 text-right font-mono"
                          style={{ color: pl == null ? undefined : pl >= 0 ? "var(--up)" : "var(--down)" }}
                        >
                          {pl == null ? "—" : `${pl >= 0 ? "+" : ""}${fmt(pl)}`}
                          {plPct != null && (
                            <div className="text-[10px]">
                              {plPct >= 0 ? "+" : ""}
                              {fmt(plPct)}%
                            </div>
                          )}
                        </td>
                        <td
                          className="px-3 py-2.5 text-right font-mono"
                          style={{ color: dayPct == null ? undefined : dayPct >= 0 ? "var(--up)" : "var(--down)" }}
                        >
                          {dayPct == null ? "—" : (
                            <span className="inline-flex items-center gap-1 justify-end">
                              {dayPct >= 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                              {dayPct >= 0 ? "+" : ""}{fmt(dayPct)}%
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <button
                            onClick={() => remove(h.id)}
                            className="rounded-sm p-1.5 text-muted-foreground hover:bg-secondary hover:text-[var(--down)]"
                            aria-label="Remove"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>

      {adding && user && (
        <AddHoldingDialog
          userId={user.id}
          onClose={() => setAdding(false)}
          onSaved={() => {
            setAdding(false);
            void load();
          }}
        />
      )}
    </div>
  );
}

function SummaryCard({
  label,
  value,
  sub,
  positive,
  highlight,
}: {
  label: string;
  value: string;
  sub?: string;
  positive?: boolean;
  highlight?: boolean;
}) {
  const color = highlight
    ? positive
      ? "var(--up)"
      : "var(--down)"
    : undefined;
  return (
    <div className="rounded-sm border border-border bg-card p-3">
      <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="mt-1 font-mono text-lg font-semibold" style={{ color }}>
        {value}
      </div>
      {sub && (
        <div className="font-mono text-[11px]" style={{ color }}>
          {sub}
        </div>
      )}
    </div>
  );
}

function AddHoldingDialog({
  userId,
  onClose,
  onSaved,
}: {
  userId: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [symbol, setSymbol] = useState("");
  const [exchange, setExchange] = useState<ExchangeCode>("US");
  const [shares, setShares] = useState("");
  const [avgCost, setAvgCost] = useState("");
  const [buyDate, setBuyDate] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<Array<{ symbol: string; name: string }>>([]);
  const [showSugg, setShowSugg] = useState(false);
  const [suggLoading, setSuggLoading] = useState(false);

  // Fetch suggestions (debounced) whenever symbol or exchange changes.
  useEffect(() => {
    let cancel = false;
    const t = setTimeout(async () => {
      setSuggLoading(true);
      const { data } = await supabase.functions.invoke("symbol-search", {
        body: { query: symbol.trim(), exchange },
      });
      if (cancel) return;
      const raw = (data?.results ?? []) as Array<{ symbol: string; name: string }>;
      setSuggestions(raw);
      setSuggLoading(false);
    }, symbol.trim() ? 200 : 0);
    return () => {
      cancel = true;
      clearTimeout(t);
    };
  }, [symbol, exchange]);

  function pickSuggestion(s: { symbol: string; name: string }) {
    // Strip known exchange suffix so applyExchangeSuffix can re-add it on save.
    const base = s.symbol.replace(/\.(NS|BO|L|T|DE)$/i, "");
    setSymbol(base.toUpperCase());
    setShowSugg(false);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    const s = symbol.trim().toUpperCase();
    const sh = Number(shares);
    const ac = Number(avgCost);
    if (!s) return setErr("Enter a symbol");
    if (!sh || sh <= 0) return setErr("Shares must be > 0");
    if (Number.isNaN(ac) || ac < 0) return setErr("Avg cost must be ≥ 0");
    setSaving(true);
    const { error } = await supabase.from("holdings").insert({
      user_id: userId,
      symbol: s,
      exchange,
      shares: sh,
      avg_cost: ac,
      buy_date: buyDate || null,
      notes: notes.trim() || null,
    });
    setSaving(false);
    if (error) return setErr(error.message);
    onSaved();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-4 backdrop-blur">
      <form
        onSubmit={save}
        className="w-full max-w-md rounded-sm border border-border bg-card p-5 shadow-2xl"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-mono text-sm font-semibold uppercase tracking-wider">Add holding</h2>
          <button type="button" onClick={onClose} className="rounded-sm p-1 hover:bg-secondary">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <label className="col-span-1 text-xs">
            <span className="font-mono uppercase tracking-wider text-muted-foreground">Exchange</span>
            <select
              value={exchange}
              onChange={(e) => setExchange(e.target.value as ExchangeCode)}
              className="mt-1 h-9 w-full rounded-sm border border-border bg-secondary px-2 font-mono text-xs uppercase tracking-wider outline-none focus:border-cyan"
            >
              {EXCHANGES.map((e) => (
                <option key={e.code} value={e.code}>
                  {e.label}
                </option>
              ))}
            </select>
          </label>
          <label className="col-span-1 text-xs">
            <span className="font-mono uppercase tracking-wider text-muted-foreground">Symbol</span>
            <div className="relative mt-1">
              <input
                value={symbol}
                onChange={(e) => {
                  setSymbol(e.target.value);
                  setShowSugg(true);
                }}
                onFocus={() => setShowSugg(true)}
                onBlur={() => setTimeout(() => setShowSugg(false), 150)}
                placeholder="AAPL"
                maxLength={20}
                autoComplete="off"
                className="h-9 w-full rounded-sm border border-border bg-secondary px-2 font-mono text-xs uppercase tracking-wider outline-none focus:border-cyan"
              />
              {showSugg && (suggestions.length > 0 || suggLoading) && (
                <div className="absolute left-0 right-0 top-full z-10 mt-1 max-h-64 overflow-y-auto rounded-sm border border-border bg-card shadow-lg">
                  {suggLoading && (
                    <div className="px-3 py-2 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                      Searching…
                    </div>
                  )}
                  {!suggLoading && symbol.trim() === "" && (
                    <div className="px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                      Popular on {exchange}
                    </div>
                  )}
                  {suggestions.map((s) => (
                    <button
                      key={s.symbol}
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => pickSuggestion(s)}
                      className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left hover:bg-secondary"
                    >
                      <span className="font-mono text-xs font-semibold">{s.symbol}</span>
                      <span className="truncate text-[11px] text-muted-foreground">{s.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </label>
          <label className="col-span-1 text-xs">
            <span className="font-mono uppercase tracking-wider text-muted-foreground">Shares</span>
            <input
              value={shares}
              onChange={(e) => setShares(e.target.value)}
              type="number"
              step="any"
              min="0"
              placeholder="10"
              className="mt-1 h-9 w-full rounded-sm border border-border bg-secondary px-2 font-mono text-xs outline-none focus:border-cyan"
            />
          </label>
          <label className="col-span-1 text-xs">
            <span className="font-mono uppercase tracking-wider text-muted-foreground">Avg cost</span>
            <input
              value={avgCost}
              onChange={(e) => setAvgCost(e.target.value)}
              type="number"
              step="any"
              min="0"
              placeholder="150.00"
              className="mt-1 h-9 w-full rounded-sm border border-border bg-secondary px-2 font-mono text-xs outline-none focus:border-cyan"
            />
          </label>
          <label className="col-span-2 text-xs">
            <span className="font-mono uppercase tracking-wider text-muted-foreground">Buy date (optional)</span>
            <input
              value={buyDate}
              onChange={(e) => setBuyDate(e.target.value)}
              type="date"
              className="mt-1 h-9 w-full rounded-sm border border-border bg-secondary px-2 font-mono text-xs outline-none focus:border-cyan"
            />
          </label>
          <label className="col-span-2 text-xs">
            <span className="font-mono uppercase tracking-wider text-muted-foreground">Notes (optional)</span>
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={200}
              className="mt-1 h-9 w-full rounded-sm border border-border bg-secondary px-2 text-xs outline-none focus:border-cyan"
            />
          </label>
        </div>

        {err && <div className="mt-3 text-xs text-[var(--down)]">{err}</div>}

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-9 rounded-sm border border-border px-3 font-mono text-xs uppercase tracking-wider hover:bg-secondary"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex h-9 items-center gap-1.5 rounded-sm bg-cyan px-3 font-mono text-xs font-semibold uppercase tracking-wider text-background hover:bg-cyan/90 disabled:opacity-60"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
            Save
          </button>
        </div>
      </form>
    </div>
  );
}
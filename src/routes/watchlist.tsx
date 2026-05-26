import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Loader2, Trash2 } from "lucide-react";
import { TopBar } from "@/components/stock/TopBar";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { exchangeLabel } from "@/lib/exchanges";

export const Route = createFileRoute("/watchlist")({
  component: WatchlistPage,
});

type Row = {
  id: string;
  symbol: string;
  exchange: string;
  name: string | null;
  created_at: string;
};

function WatchlistPage() {
  const { user, loading: authLoading } = useAuth();
  const nav = useNavigate();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!authLoading && !user) nav({ to: "/auth" });
  }, [user, authLoading, nav]);

  useEffect(() => {
    if (!user) return;
    supabase
      .from("watchlist")
      .select("id,symbol,exchange,name,created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        setRows(data ?? []);
        setLoading(false);
      });
  }, [user]);

  async function remove(id: string) {
    await supabase.from("watchlist").delete().eq("id", id);
    setRows((r) => r.filter((x) => x.id !== id));
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <TopBar />
      <main className="mx-auto max-w-4xl px-4 py-8 md:px-6">
        <h1 className="font-mono text-xs uppercase tracking-[0.18em] text-muted-foreground">
          Your Watchlist
        </h1>
        <p className="mt-1 text-2xl font-semibold">Saved tickers</p>

        <div className="mt-6 rounded-sm border border-border bg-card">
          {loading ? (
            <div className="flex items-center gap-2 px-4 py-10 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin text-cyan" /> Loading…
            </div>
          ) : rows.length === 0 ? (
            <div className="px-4 py-10 text-center text-sm text-muted-foreground">
              No tickers saved yet. Open any stock and tap{" "}
              <span className="text-cyan">Watch</span> to add it.
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {rows.map((r) => (
                <li key={r.id} className="flex items-center gap-3 px-4 py-3">
                  <Link
                    to="/stock/$symbol"
                    params={{ symbol: r.symbol }}
                    className="flex flex-1 items-center gap-3"
                  >
                    <div className="font-mono text-sm font-semibold text-foreground">
                      {r.symbol}
                    </div>
                    <div className="text-xs text-muted-foreground">{r.name ?? ""}</div>
                    <div className="ml-auto font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                      {exchangeLabel(r.exchange)}
                    </div>
                  </Link>
                  <button
                    onClick={() => remove(r.id)}
                    className="rounded-sm p-1.5 text-muted-foreground hover:bg-secondary hover:text-[var(--down)]"
                    aria-label="Remove"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </main>
    </div>
  );
}
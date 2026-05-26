import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Bell, BellPlus, Loader2, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { stripExchangeSuffix } from "@/lib/exchanges";

type Alert = {
  id: string;
  condition: "above" | "below";
  target_price: number;
  active: boolean;
  triggered_at: string | null;
};

export function AlertButton({ symbol, currentPrice }: { symbol: string; currentPrice: number }) {
  const { user, loading } = useAuth();
  const [open, setOpen] = useState(false);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [busy, setBusy] = useState(false);
  const [condition, setCondition] = useState<"above" | "below">("above");
  const [target, setTarget] = useState<string>(currentPrice.toFixed(2));

  useEffect(() => {
    if (!user || !open) return;
    supabase
      .from("price_alerts")
      .select("id, condition, target_price, active, triggered_at")
      .eq("user_id", user.id)
      .eq("symbol", symbol)
      .order("created_at", { ascending: false })
      .then(({ data }) => setAlerts((data as Alert[]) ?? []));
  }, [user, symbol, open, busy]);

  if (loading) return null;

  if (!user) {
    return (
      <Link
        to="/auth"
        className="inline-flex h-8 items-center gap-1.5 rounded-sm border border-border px-3 font-mono text-[11px] uppercase tracking-wider text-muted-foreground hover:bg-secondary hover:text-foreground"
      >
        <Bell className="h-3.5 w-3.5" /> Sign in for alerts
      </Link>
    );
  }

  async function addAlert(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    const price = parseFloat(target);
    if (!isFinite(price) || price <= 0) return;
    setBusy(true);
    try {
      const { code } = stripExchangeSuffix(symbol);
      await supabase.from("price_alerts").insert({
        user_id: user.id,
        symbol,
        exchange: code,
        condition,
        target_price: price,
      });
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    setBusy(true);
    try {
      await supabase.from("price_alerts").delete().eq("id", id);
    } finally {
      setBusy(false);
    }
  }

  const activeCount = alerts.filter((a) => a.active && !a.triggered_at).length;

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        className={`inline-flex h-8 items-center gap-1.5 rounded-sm border px-3 font-mono text-[11px] uppercase tracking-wider transition-colors ${
          activeCount > 0
            ? "border-cyan/60 bg-cyan/10 text-cyan hover:bg-cyan/20"
            : "border-border text-muted-foreground hover:bg-secondary hover:text-foreground"
        }`}
      >
        <Bell className="h-3.5 w-3.5" />
        Alerts{activeCount > 0 ? ` (${activeCount})` : ""}
      </button>

      {open && (
        <div className="absolute right-0 top-9 z-30 w-80 rounded-sm border border-border bg-popover p-3 shadow-xl">
          <div className="mb-2 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
            Price alerts · {symbol}
          </div>
          <form onSubmit={addAlert} className="flex items-center gap-1.5">
            <select
              value={condition}
              onChange={(e) => setCondition(e.target.value as "above" | "below")}
              className="h-8 rounded-sm border border-border bg-secondary px-2 font-mono text-xs text-foreground outline-none focus:border-cyan"
            >
              <option value="above">Above</option>
              <option value="below">Below</option>
            </select>
            <input
              type="number"
              step="0.01"
              min="0"
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              className="h-8 w-24 rounded-sm border border-border bg-secondary px-2 font-mono text-xs text-foreground outline-none focus:border-cyan"
            />
            <button
              type="submit"
              disabled={busy}
              className="inline-flex h-8 items-center gap-1 rounded-sm bg-cyan px-2.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-background hover:bg-cyan/90 disabled:opacity-50"
            >
              {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <BellPlus className="h-3 w-3" />}
              Add
            </button>
          </form>

          <div className="mt-3 space-y-1.5">
            {alerts.length === 0 && (
              <div className="py-2 text-center font-mono text-[11px] text-muted-foreground">
                No alerts yet.
              </div>
            )}
            {alerts.map((a) => (
              <div
                key={a.id}
                className="flex items-center justify-between gap-2 rounded-sm border border-border bg-secondary/40 px-2 py-1.5 font-mono text-xs"
              >
                <div className="flex items-center gap-2">
                  <span
                    className={
                      a.triggered_at
                        ? "text-muted-foreground line-through"
                        : a.condition === "above"
                          ? "text-[var(--up)]"
                          : "text-[var(--down)]"
                    }
                  >
                    {a.condition} ${a.target_price}
                  </span>
                  {a.triggered_at && (
                    <span className="text-[10px] uppercase text-muted-foreground">triggered</span>
                  )}
                </div>
                <button
                  onClick={() => remove(a.id)}
                  className="text-muted-foreground hover:text-[var(--down)]"
                  aria-label="Delete alert"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
          <Link
            to="/alerts"
            className="mt-3 block text-center font-mono text-[10px] uppercase tracking-wider text-cyan hover:underline"
          >
            Manage all alerts →
          </Link>
        </div>
      )}
    </div>
  );
}
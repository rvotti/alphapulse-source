import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Bell, BellOff, Check, Loader2, Trash2 } from "lucide-react";
import { TopBar } from "@/components/stock/TopBar";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/alerts")({
  component: AlertsPage,
});

type Alert = {
  id: string;
  symbol: string;
  exchange: string;
  condition: "above" | "below";
  target_price: number;
  active: boolean;
  triggered_at: string | null;
  triggered_price: number | null;
  created_at: string;
};

type Notification = {
  id: string;
  title: string;
  body: string | null;
  symbol: string | null;
  read: boolean;
  created_at: string;
};

function AlertsPage() {
  const { user, loading: authLoading } = useAuth();
  const nav = useNavigate();
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [notifs, setNotifs] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"alerts" | "notifs">("alerts");

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      nav({ to: "/auth" });
      return;
    }
    let cancelled = false;
    async function load() {
      const [a, n] = await Promise.all([
        supabase
          .from("price_alerts")
          .select("*")
          .eq("user_id", user!.id)
          .order("created_at", { ascending: false }),
        supabase
          .from("notifications")
          .select("*")
          .eq("user_id", user!.id)
          .order("created_at", { ascending: false })
          .limit(100),
      ]);
      if (cancelled) return;
      setAlerts((a.data as Alert[]) ?? []);
      setNotifs((n.data as Notification[]) ?? []);
      setLoading(false);
      // mark all as read
      const unreadIds = ((n.data as Notification[]) ?? [])
        .filter((x) => !x.read)
        .map((x) => x.id);
      if (unreadIds.length) {
        await supabase.from("notifications").update({ read: true }).in("id", unreadIds);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [user, authLoading, nav]);

  async function deleteAlert(id: string) {
    await supabase.from("price_alerts").delete().eq("id", id);
    setAlerts((a) => a.filter((x) => x.id !== id));
  }

  async function toggleActive(id: string, active: boolean) {
    await supabase.from("price_alerts").update({ active: !active, triggered_at: null }).eq("id", id);
    setAlerts((a) => a.map((x) => (x.id === id ? { ...x, active: !active, triggered_at: null } : x)));
  }

  async function deleteNotif(id: string) {
    await supabase.from("notifications").delete().eq("id", id);
    setNotifs((n) => n.filter((x) => x.id !== id));
  }

  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-background text-foreground">
        <TopBar />
        <div className="flex items-center justify-center gap-2 px-6 py-24 text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin text-cyan" /> Loading…
        </div>
      </div>
    );
  }

  const activeAlerts = alerts.filter((a) => a.active && !a.triggered_at);
  const triggeredAlerts = alerts.filter((a) => a.triggered_at);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <TopBar />
      <div className="mx-auto max-w-4xl space-y-4 p-4 md:p-6">
        <div className="flex items-center justify-between">
          <h1 className="font-mono text-lg font-semibold uppercase tracking-wider">
            Alerts & Notifications
          </h1>
        </div>

        <div className="flex gap-1 border-b border-border">
          {(["alerts", "notifs"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-3 py-2 font-mono text-xs uppercase tracking-wider ${
                tab === t
                  ? "border-b-2 border-cyan text-cyan"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {t === "alerts" ? `Active (${activeAlerts.length})` : `Inbox (${notifs.length})`}
            </button>
          ))}
        </div>

        {tab === "alerts" && (
          <div className="space-y-4">
            <Section title="Active">
              {activeAlerts.length === 0 ? (
                <Empty msg="No active alerts. Add one from any stock page." />
              ) : (
                activeAlerts.map((a) => (
                  <AlertRow
                    key={a.id}
                    alert={a}
                    onDelete={() => deleteAlert(a.id)}
                    onToggle={() => toggleActive(a.id, a.active)}
                  />
                ))
              )}
            </Section>
            {triggeredAlerts.length > 0 && (
              <Section title="Triggered">
                {triggeredAlerts.map((a) => (
                  <AlertRow
                    key={a.id}
                    alert={a}
                    onDelete={() => deleteAlert(a.id)}
                    onToggle={() => toggleActive(a.id, a.active)}
                  />
                ))}
              </Section>
            )}
          </div>
        )}

        {tab === "notifs" && (
          <div className="space-y-1.5">
            {notifs.length === 0 ? (
              <Empty msg="No notifications yet." />
            ) : (
              notifs.map((n) => (
                <div
                  key={n.id}
                  className="flex items-start justify-between gap-3 rounded-sm border border-border bg-secondary/40 px-3 py-2"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 font-mono text-xs">
                      <Bell className="h-3 w-3 text-cyan" />
                      <span className="font-semibold">{n.title}</span>
                      {n.symbol && (
                        <Link
                          to="/stock/$symbol"
                          params={{ symbol: n.symbol }}
                          className="text-cyan hover:underline"
                        >
                          {n.symbol}
                        </Link>
                      )}
                    </div>
                    {n.body && (
                      <div className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                        {n.body}
                      </div>
                    )}
                    <div className="mt-0.5 font-mono text-[10px] uppercase text-muted-foreground">
                      {new Date(n.created_at).toLocaleString()}
                    </div>
                  </div>
                  <button
                    onClick={() => deleteNotif(n.id)}
                    className="text-muted-foreground hover:text-[var(--down)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <div className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
        {title}
      </div>
      {children}
    </div>
  );
}

function Empty({ msg }: { msg: string }) {
  return (
    <div className="rounded-sm border border-dashed border-border px-4 py-8 text-center font-mono text-xs text-muted-foreground">
      {msg}
    </div>
  );
}

function AlertRow({
  alert,
  onDelete,
  onToggle,
}: {
  alert: Alert;
  onDelete: () => void;
  onToggle: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-sm border border-border bg-secondary/40 px-3 py-2 font-mono text-xs">
      <div className="flex items-center gap-3">
        <Link
          to="/stock/$symbol"
          params={{ symbol: alert.symbol }}
          className="font-semibold text-cyan hover:underline"
        >
          {alert.symbol}
        </Link>
        <span
          className={
            alert.triggered_at
              ? "text-muted-foreground line-through"
              : alert.condition === "above"
                ? "text-[var(--up)]"
                : "text-[var(--down)]"
          }
        >
          {alert.condition} ${alert.target_price}
        </span>
        {alert.triggered_at && alert.triggered_price && (
          <span className="text-[10px] uppercase text-muted-foreground">
            hit ${alert.triggered_price} · {new Date(alert.triggered_at).toLocaleDateString()}
          </span>
        )}
      </div>
      <div className="flex items-center gap-1">
        <button
          onClick={onToggle}
          className="text-muted-foreground hover:text-cyan"
          title={alert.active ? "Pause" : "Resume"}
        >
          {alert.active ? <BellOff className="h-3.5 w-3.5" /> : <Check className="h-3.5 w-3.5" />}
        </button>
        <button onClick={onDelete} className="text-muted-foreground hover:text-[var(--down)]">
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
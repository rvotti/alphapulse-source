import { createFileRoute } from "@tanstack/react-router";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

type AlertRow = {
  id: string;
  user_id: string;
  symbol: string;
  exchange: string;
  condition: "above" | "below";
  target_price: number;
};

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 13_5) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

async function fetchQuote(symbol: string): Promise<number | null> {
  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
      symbol,
    )}?range=1d&interval=5m`;
    const res = await fetch(url, { headers: { "User-Agent": UA } });
    if (!res.ok) return null;
    const json = (await res.json()) as any;
    const result = json?.chart?.result?.[0];
    const meta = result?.meta;
    const price =
      meta?.regularMarketPrice ??
      result?.indicators?.quote?.[0]?.close?.filter((x: number | null) => x != null).pop();
    return typeof price === "number" ? price : null;
  } catch {
    return null;
  }
}

async function checkAlerts() {
  const { data, error } = await supabaseAdmin
    .from("price_alerts")
    .select("id, user_id, symbol, exchange, condition, target_price")
    .eq("active", true)
    .is("triggered_at", null)
    .limit(500);

  if (error) throw new Error(error.message);
  const alerts = (data as AlertRow[]) ?? [];
  if (alerts.length === 0) return { checked: 0, triggered: 0 };

  // unique symbols
  const symbols = Array.from(new Set(alerts.map((a) => a.symbol)));
  const priceMap = new Map<string, number>();
  await Promise.all(
    symbols.map(async (s) => {
      const p = await fetchQuote(s);
      if (p != null) priceMap.set(s, p);
    }),
  );

  let triggered = 0;
  for (const a of alerts) {
    const price = priceMap.get(a.symbol);
    if (price == null) continue;
    const hit =
      (a.condition === "above" && price >= Number(a.target_price)) ||
      (a.condition === "below" && price <= Number(a.target_price));
    if (!hit) continue;

    const now = new Date().toISOString();
    const { error: upErr } = await supabaseAdmin
      .from("price_alerts")
      .update({ triggered_at: now, triggered_price: price, active: false })
      .eq("id", a.id)
      .is("triggered_at", null);
    if (upErr) continue;

    await supabaseAdmin.from("notifications").insert({
      user_id: a.user_id,
      type: "alert",
      title: `${a.symbol} ${a.condition} $${a.target_price}`,
      body: `Triggered at $${price.toFixed(2)}.`,
      symbol: a.symbol,
      exchange: a.exchange,
      metadata: { alert_id: a.id, target_price: a.target_price, triggered_price: price },
    });
    triggered++;
  }

  return { checked: alerts.length, triggered };
}

export const Route = createFileRoute("/api/public/check-alerts")({
  server: {
    handlers: {
      GET: async () => {
        try {
          const result = await checkAlerts();
          return Response.json({ ok: true, ...result });
        } catch (e) {
          return Response.json(
            { ok: false, error: e instanceof Error ? e.message : "unknown" },
            { status: 500 },
          );
        }
      },
      POST: async () => {
        try {
          const result = await checkAlerts();
          return Response.json({ ok: true, ...result });
        } catch (e) {
          return Response.json(
            { ok: false, error: e instanceof Error ? e.message : "unknown" },
            { status: 500 },
          );
        }
      },
    },
  },
});
// Batch quote fetcher for portfolio holdings.
// Uses Yahoo's public /v8/finance/chart endpoint (no auth crumb needed).
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 13_5) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

type Quote = {
  symbol: string;
  price: number | null;
  prevClose: number | null;
  change: number | null;
  changePct: number | null;
  currency: string | null;
  exchange: string | null;
  name: string | null;
};

async function fetchOne(symbol: string): Promise<Quote> {
  const empty: Quote = {
    symbol,
    price: null,
    prevClose: null,
    change: null,
    changePct: null,
    currency: null,
    exchange: null,
    name: null,
  };
  try {
    const r = await fetch(
      `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=5d&interval=1d`,
      { headers: { "User-Agent": UA } },
    );
    if (!r.ok) return empty;
    const j = await r.json();
    const result = j?.chart?.result?.[0];
    if (!result) return empty;
    const meta = result.meta ?? {};
    const closes: Array<number | null> =
      result?.indicators?.quote?.[0]?.close ?? [];
    const valid = closes.filter((c): c is number => c !== null);
    const price: number | null =
      meta.regularMarketPrice ?? valid[valid.length - 1] ?? null;
    const prevClose: number | null =
      meta.chartPreviousClose ?? meta.previousClose ?? null;
    const change =
      price !== null && prevClose !== null ? price - prevClose : null;
    const changePct =
      change !== null && prevClose ? (change / prevClose) * 100 : null;
    return {
      symbol,
      price,
      prevClose,
      change,
      changePct,
      currency: meta.currency ?? null,
      exchange: meta.fullExchangeName ?? meta.exchangeName ?? null,
      name: meta.longName ?? meta.shortName ?? null,
    };
  } catch (e) {
    console.error("fetchOne failed", symbol, e);
    return empty;
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  try {
    const { symbols } = await req.json();
    if (!Array.isArray(symbols) || symbols.length === 0) {
      return new Response(JSON.stringify({ quotes: [] }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const clean = symbols
      .filter((s) => typeof s === "string")
      .slice(0, 50)
      .map((s: string) => s.trim().toUpperCase());
    const quotes = await Promise.all(clean.map(fetchOne));
    return new Response(JSON.stringify({ quotes }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("portfolio-quotes error", e);
    return new Response(JSON.stringify({ error: String(e) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
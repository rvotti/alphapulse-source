// Market overview: fetches a fixed set of global indices, commodities and
// crypto from Yahoo Finance and returns price, change, %change and a small
// sparkline series for each. No auth required.
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 13_5) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

type Group = "Indices" | "Asia" | "Europe" | "Commodities" | "Crypto" | "FX";

type Item = {
  symbol: string;
  label: string;
  group: Group;
  region?: string;
};

const UNIVERSE: Item[] = [
  { symbol: "^GSPC", label: "S&P 500", group: "Indices", region: "US" },
  { symbol: "^IXIC", label: "NASDAQ", group: "Indices", region: "US" },
  { symbol: "^DJI", label: "Dow Jones", group: "Indices", region: "US" },
  { symbol: "^RUT", label: "Russell 2000", group: "Indices", region: "US" },
  { symbol: "^NSEI", label: "NIFTY 50", group: "Asia", region: "IN" },
  { symbol: "^BSESN", label: "SENSEX", group: "Asia", region: "IN" },
  { symbol: "^N225", label: "Nikkei 225", group: "Asia", region: "JP" },
  { symbol: "^HSI", label: "Hang Seng", group: "Asia", region: "HK" },
  { symbol: "^FTSE", label: "FTSE 100", group: "Europe", region: "UK" },
  { symbol: "^GDAXI", label: "DAX", group: "Europe", region: "DE" },
  { symbol: "^FCHI", label: "CAC 40", group: "Europe", region: "FR" },
  { symbol: "^STOXX50E", label: "Euro Stoxx 50", group: "Europe", region: "EU" },
  { symbol: "GC=F", label: "Gold", group: "Commodities" },
  { symbol: "CL=F", label: "Crude Oil (WTI)", group: "Commodities" },
  { symbol: "SI=F", label: "Silver", group: "Commodities" },
  { symbol: "NG=F", label: "Natural Gas", group: "Commodities" },
  { symbol: "BTC-USD", label: "Bitcoin", group: "Crypto" },
  { symbol: "ETH-USD", label: "Ethereum", group: "Crypto" },
  { symbol: "SOL-USD", label: "Solana", group: "Crypto" },
  { symbol: "EURUSD=X", label: "EUR / USD", group: "FX" },
  { symbol: "GBPUSD=X", label: "GBP / USD", group: "FX" },
  { symbol: "USDINR=X", label: "USD / INR", group: "FX" },
  { symbol: "USDJPY=X", label: "USD / JPY", group: "FX" },
];

type Quote = Item & {
  price: number | null;
  prevClose: number | null;
  change: number | null;
  changePct: number | null;
  currency: string | null;
  spark: number[];
};

async function fetchOne(item: Item): Promise<Quote> {
  const empty: Quote = {
    ...item,
    price: null,
    prevClose: null,
    change: null,
    changePct: null,
    currency: null,
    spark: [],
  };
  try {
    const r = await fetch(
      `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
        item.symbol,
      )}?range=5d&interval=30m`,
      { headers: { "User-Agent": UA } },
    );
    if (!r.ok) return empty;
    const j = await r.json();
    const result = j?.chart?.result?.[0];
    if (!result) return empty;
    const meta = result.meta ?? {};
    const closes: Array<number | null> =
      result?.indicators?.quote?.[0]?.close ?? [];
    const spark = closes.filter((c): c is number => typeof c === "number");
    const price: number | null =
      meta.regularMarketPrice ?? spark[spark.length - 1] ?? null;
    const prevClose: number | null =
      meta.chartPreviousClose ?? meta.previousClose ?? null;
    const change =
      price !== null && prevClose !== null ? price - prevClose : null;
    const changePct =
      change !== null && prevClose ? (change / prevClose) * 100 : null;
    return {
      ...item,
      price,
      prevClose,
      change,
      changePct,
      currency: meta.currency ?? null,
      spark: spark.slice(-60),
    };
  } catch (e) {
    console.error("market-overview fetchOne failed", item.symbol, e);
    return empty;
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  try {
    const quotes = await Promise.all(UNIVERSE.map(fetchOne));
    return new Response(JSON.stringify({ quotes, fetchedAt: Date.now() }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("market-overview error", e);
    return new Response(JSON.stringify({ error: String(e) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
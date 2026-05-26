// Yahoo Finance symbol search proxy, filtered by exchange.
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 13_5) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

// Map our exchange codes -> Yahoo `exchange` field values to keep.
const EXCHANGE_FILTERS: Record<string, string[]> = {
  US: ["NMS", "NYQ", "ASE", "PCX", "NGM", "BTS", "NCM"],
  NSE: ["NSI"],
  BSE: ["BSE"],
  LSE: ["LSE"],
  TSE: ["JPX", "TYO"],
  XETRA: ["GER", "FRA"],
};

// Suffixes for "top picks" defaults
const SUFFIX: Record<string, string> = {
  US: "",
  NSE: ".NS",
  BSE: ".BO",
  LSE: ".L",
  TSE: ".T",
  XETRA: ".DE",
};

// Popular tickers per exchange for empty-query suggestions.
const TOP: Record<string, { symbol: string; name: string }[]> = {
  US: [
    { symbol: "AAPL", name: "Apple Inc." },
    { symbol: "MSFT", name: "Microsoft Corporation" },
    { symbol: "NVDA", name: "NVIDIA Corporation" },
    { symbol: "GOOGL", name: "Alphabet Inc." },
    { symbol: "AMZN", name: "Amazon.com, Inc." },
    { symbol: "META", name: "Meta Platforms, Inc." },
    { symbol: "TSLA", name: "Tesla, Inc." },
    { symbol: "JPM", name: "JPMorgan Chase & Co." },
  ],
  NSE: [
    { symbol: "RELIANCE", name: "Reliance Industries" },
    { symbol: "TCS", name: "Tata Consultancy Services" },
    { symbol: "HDFCBANK", name: "HDFC Bank" },
    { symbol: "INFY", name: "Infosys" },
    { symbol: "ICICIBANK", name: "ICICI Bank" },
    { symbol: "SBIN", name: "State Bank of India" },
    { symbol: "BHARTIARTL", name: "Bharti Airtel" },
    { symbol: "ITC", name: "ITC Limited" },
  ],
  BSE: [
    { symbol: "RELIANCE", name: "Reliance Industries" },
    { symbol: "TCS", name: "Tata Consultancy Services" },
    { symbol: "HDFCBANK", name: "HDFC Bank" },
    { symbol: "INFY", name: "Infosys" },
    { symbol: "ICICIBANK", name: "ICICI Bank" },
    { symbol: "SBIN", name: "State Bank of India" },
    { symbol: "BHARTIARTL", name: "Bharti Airtel" },
    { symbol: "ITC", name: "ITC Limited" },
  ],
  LSE: [
    { symbol: "HSBA", name: "HSBC Holdings" },
    { symbol: "SHEL", name: "Shell plc" },
    { symbol: "AZN", name: "AstraZeneca" },
    { symbol: "BP", name: "BP plc" },
    { symbol: "ULVR", name: "Unilever" },
    { symbol: "VOD", name: "Vodafone Group" },
  ],
  TSE: [
    { symbol: "7203", name: "Toyota Motor" },
    { symbol: "6758", name: "Sony Group" },
    { symbol: "9984", name: "SoftBank Group" },
    { symbol: "6861", name: "Keyence" },
    { symbol: "8306", name: "Mitsubishi UFJ" },
  ],
  XETRA: [
    { symbol: "SAP", name: "SAP SE" },
    { symbol: "SIE", name: "Siemens" },
    { symbol: "ALV", name: "Allianz" },
    { symbol: "DTE", name: "Deutsche Telekom" },
    { symbol: "BAS", name: "BASF" },
  ],
};

type Result = { symbol: string; name: string; exchange: string; type: string | null };

function curatedMatches(exchange: string, query: string): Result[] {
  const suffix = SUFFIX[exchange] ?? "";
  const q = query.trim().toUpperCase();
  const pool = TOP[exchange] ?? TOP.US;

  return pool
    .filter((row) => {
      if (!q) return true;
      const symbol = row.symbol.toUpperCase();
      const name = row.name.toUpperCase();
      return symbol.includes(q) || name.includes(q);
    })
    .slice(0, 8)
    .map((row) => ({
      symbol: `${row.symbol}${suffix}`,
      name: row.name,
      exchange,
      type: "EQUITY",
    }));
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const { query = "", exchange = "US" } = await req.json();
    const ex = String(exchange);
    const q = String(query).trim();

    // Empty query → return curated top picks for that exchange.
    if (!q) {
      const results = curatedMatches(ex, q);
      return new Response(JSON.stringify({ results }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const url = `https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(q)}&quotesCount=20&newsCount=0`;
    const r = await fetch(url, { headers: { "User-Agent": UA } });
    if (!r.ok) {
      return new Response(JSON.stringify({ results: [], error: `upstream ${r.status}` }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const j = await r.json();
    const allow = new Set(EXCHANGE_FILTERS[ex] ?? []);
    const raw = (j?.quotes ?? []) as Array<Record<string, unknown>>;
    const upstreamResults: Result[] = raw
      .filter((row) => {
        const yEx = String(row.exchange ?? "");
        const type = String(row.quoteType ?? "");
        if (type && !["EQUITY", "ETF"].includes(type)) return false;
        return allow.size === 0 ? true : allow.has(yEx);
      })
      .slice(0, 10)
      .map((row) => ({
        symbol: String(row.symbol ?? ""),
        name: String(row.shortname ?? row.longname ?? ""),
        exchange: String(row.exchange ?? ""),
        type: (row.quoteType as string | null) ?? null,
      }))
      .filter((r) => r.symbol);

    const merged = [...curatedMatches(ex, q), ...upstreamResults].filter(
      (row, index, arr) => arr.findIndex((item) => item.symbol === row.symbol) === index,
    );

    return new Response(JSON.stringify({ results: merged.slice(0, 10) }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("symbol-search error", e);
    return new Response(JSON.stringify({ error: String(e), results: [] }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
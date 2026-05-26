// AI Stock Screener — natural language query -> AI picks tickers with reasoning
// -> enrich with live Yahoo Finance quote data + sparkline.
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 13_5) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

type ChatMsg = { role: "user" | "assistant"; content: string };

async function aiPick(query: string, history: ChatMsg[]) {
  const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${Deno.env.get("LOVABLE_API_KEY")}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "google/gemini-3-flash-preview",
      messages: [
        {
          role: "system",
          content:
            "You are an expert global equity screener. Given a natural language request, return 6-10 publicly traded stocks matching the criteria. Use Yahoo Finance ticker symbols with the correct suffix: none for US (e.g. AAPL), .NS for India NSE (e.g. RELIANCE.NS), .L for London (e.g. SHEL.L), .HK for Hong Kong (e.g. 0700.HK), .DE for Germany (e.g. SAP.DE), .PA for Paris, .AS for Amsterdam, .T for Tokyo. For each pick give 1-2 sentences explaining why it matches the request — be specific and balanced. Prefer well-known liquid names. If the user follows up, refine based on prior context.",
        },
        ...history,
        { role: "user", content: query },
      ],
      tools: [
        {
          type: "function",
          function: {
            name: "return_picks",
            description: "Return the matching stocks",
            parameters: {
              type: "object",
              properties: {
                interpretation: {
                  type: "string",
                  description: "1-sentence plain-English summary of how you interpreted the request",
                },
                picks: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      symbol: { type: "string", description: "Yahoo Finance ticker symbol" },
                      reasoning: { type: "string" },
                    },
                    required: ["symbol", "reasoning"],
                    additionalProperties: false,
                  },
                },
              },
              required: ["interpretation", "picks"],
              additionalProperties: false,
            },
          },
        },
      ],
      tool_choice: { type: "function", function: { name: "return_picks" } },
    }),
  });
  if (res.status === 429) throw new Error("RATE_LIMIT");
  if (res.status === 402) throw new Error("PAYMENT_REQUIRED");
  if (!res.ok) {
    const t = await res.text();
    console.error("AI gateway error", res.status, t);
    throw new Error("AI gateway error");
  }
  const data = await res.json();
  const args = data?.choices?.[0]?.message?.tool_calls?.[0]?.function?.arguments;
  if (!args) throw new Error("AI returned no picks");
  return JSON.parse(args) as {
    interpretation: string;
    picks: Array<{ symbol: string; reasoning: string }>;
  };
}

// Yahoo's /v7/finance/quote now requires an auth crumb, but the public
// /v8/finance/chart endpoint still works and returns both meta (price,
// change, currency, exchange) and the close series for a sparkline.
async function fetchChart(symbol: string) {
  try {
    const r = await fetch(
      `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=1mo&interval=1d`,
      { headers: { "User-Agent": UA } },
    );
    if (!r.ok) return null;
    const j = await r.json();
    const result = j?.chart?.result?.[0];
    if (!result) return null;
    const meta = result.meta ?? {};
    const closes: Array<number | null> =
      result?.indicators?.quote?.[0]?.close ?? [];
    const sparkline = closes.filter((c): c is number => c !== null);
    const price: number | null =
      meta.regularMarketPrice ?? sparkline[sparkline.length - 1] ?? null;
    const prevClose: number | null =
      meta.chartPreviousClose ?? meta.previousClose ?? null;
    const change =
      price != null && prevClose != null ? price - prevClose : 0;
    const changePct =
      price != null && prevClose ? (change / prevClose) * 100 : 0;
    return {
      price,
      change,
      changePct,
      currency: meta.currency ?? "USD",
      exchange: meta.fullExchangeName ?? meta.exchangeName ?? null,
      name: meta.longName || meta.shortName || meta.symbol || symbol,
      sparkline,
    };
  } catch (e) {
    console.error("chart fail", symbol, e);
    return null;
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const { query, history = [] } = await req.json();
    if (!query || typeof query !== "string") {
      return new Response(JSON.stringify({ error: "Missing query" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const picks = await aiPick(query, history);

    const enriched = await Promise.all(
      picks.picks.slice(0, 10).map(async (p) => {
        const data = await fetchChart(p.symbol);
        if (!data || data.price == null) {
          return {
            symbol: p.symbol,
            name: p.symbol,
            reasoning: p.reasoning,
            unavailable: true,
          };
        }
        return {
          symbol: p.symbol,
          name: data.name,
          price: data.price,
          change: data.change,
          changePct: data.changePct,
          currency: data.currency,
          exchange: data.exchange,
          reasoning: p.reasoning,
          sparkline: data.sparkline,
        };
      }),
    );

    return new Response(
      JSON.stringify({
        interpretation: picks.interpretation,
        results: enriched,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    const status = msg === "RATE_LIMIT" ? 429 : msg === "PAYMENT_REQUIRED" ? 402 : 500;
    const userMsg =
      msg === "RATE_LIMIT"
        ? "Rate limit reached. Please try again in a moment."
        : msg === "PAYMENT_REQUIRED"
          ? "AI credits exhausted. Please top up to continue."
          : msg;
    return new Response(JSON.stringify({ error: userMsg }), {
      status,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
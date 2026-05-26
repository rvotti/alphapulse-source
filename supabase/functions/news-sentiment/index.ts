// News + AI sentiment for a given symbol.
// 1. Pulls latest headlines from Yahoo Finance search news endpoint.
// 2. Scores each headline -1..1 with Lovable AI Gateway (batch, one call).
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 13_5) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

type NewsItem = {
  title: string;
  source: string;
  time: string;
  url: string;
  sentiment: number;
};

function relTime(ts: number): string {
  const diff = Math.max(0, Date.now() / 1000 - ts);
  if (diff < 3600) return `${Math.round(diff / 60)}m`;
  if (diff < 86400) return `${Math.round(diff / 3600)}h`;
  return `${Math.round(diff / 86400)}d`;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { symbol, name } = await req.json();
    if (!symbol) throw new Error("symbol required");

    // 1. Fetch news from Yahoo
    const yUrl = `https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(
      symbol,
    )}&newsCount=10&quotesCount=0&enableFuzzyQuery=false`;
    const yr = await fetch(yUrl, { headers: { "User-Agent": UA, Accept: "application/json" } });
    if (!yr.ok) throw new Error(`Yahoo news ${yr.status}`);
    const yd = await yr.json();
    const raw: Array<{ title: string; publisher: string; providerPublishTime: number; link: string }> =
      yd?.news ?? [];
    const headlines = raw
      .filter((n) => n?.title)
      .slice(0, 8)
      .map((n) => ({
        title: n.title,
        source: n.publisher ?? "—",
        time: relTime(n.providerPublishTime ?? Date.now() / 1000),
        url: n.link ?? "#",
      }));

    if (headlines.length === 0) {
      return new Response(JSON.stringify({ symbol, items: [] as NewsItem[] }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // 2. Score sentiment via Lovable AI in a single tool call
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    let scores: number[] = headlines.map(() => 0);

    if (LOVABLE_API_KEY) {
      try {
        const tools = [
          {
            type: "function",
            function: {
              name: "submit_scores",
              description: "Return sentiment scores for each headline.",
              parameters: {
                type: "object",
                properties: {
                  scores: {
                    type: "array",
                    description:
                      "Array of sentiment scores -1..1 in the SAME order as the input headlines.",
                    items: { type: "number", minimum: -1, maximum: 1 },
                  },
                },
                required: ["scores"],
                additionalProperties: false,
              },
            },
          },
        ];
        const prompt = `For ${name ?? symbol} (${symbol}), score each headline's sentiment toward the stock from -1 (very bearish) to +1 (very bullish). Return exactly ${headlines.length} numbers in the same order.\n\n${headlines
          .map((h, i) => `${i + 1}. ${h.title}`)
          .join("\n")}`;

        const r = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${LOVABLE_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: "google/gemini-2.5-flash-lite",
            messages: [
              {
                role: "system",
                content:
                  "You are a financial news sentiment scorer. Output only via the submit_scores tool. Be calibrated: routine news ~0, clearly positive 0.3-0.7, very bullish 0.7-1, clearly negative -0.3 to -0.7, very bearish -0.7 to -1.",
              },
              { role: "user", content: prompt },
            ],
            tools,
            tool_choice: { type: "function", function: { name: "submit_scores" } },
          }),
        });
        if (r.ok) {
          const d = await r.json();
          const args = d.choices?.[0]?.message?.tool_calls?.[0]?.function?.arguments;
          if (args) {
            const parsed = JSON.parse(args);
            if (Array.isArray(parsed.scores) && parsed.scores.length === headlines.length) {
              scores = parsed.scores.map((n: number) => Math.max(-1, Math.min(1, Number(n) || 0)));
            }
          }
        } else {
          console.error("ai gateway", r.status, await r.text());
        }
      } catch (e) {
        console.error("sentiment scoring failed", e);
      }
    }

    const items: NewsItem[] = headlines.map((h, i) => ({ ...h, sentiment: scores[i] }));
    return new Response(JSON.stringify({ symbol, items }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("news-sentiment error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
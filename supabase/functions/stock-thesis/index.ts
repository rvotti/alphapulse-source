// AI investment thesis generator using Lovable AI Gateway.
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const payload = await req.json();
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");

    const systemPrompt = `You are a senior equity research analyst. You produce concise, balanced investment theses grounded in the metrics provided. You never invent numbers. You always include both bull and bear cases and a clear verdict. Tone: institutional, terse, no fluff.`;

    const userPrompt = `Generate an investment thesis for ${payload.symbol} (${payload.name}).

Key data:
- Price: ${payload.price} ${payload.currency} (${payload.changePct?.toFixed(2)}% today)
- Sector: ${payload.fundamentals?.sector ?? "n/a"} / ${payload.fundamentals?.industry ?? "n/a"}
- P/E: ${payload.fundamentals?.peRatio ?? "n/a"} | Fwd P/E: ${payload.fundamentals?.forwardPE ?? "n/a"} | EPS: ${payload.fundamentals?.eps ?? "n/a"}
- Market Cap: ${payload.fundamentals?.marketCap ?? "n/a"} | Revenue: ${payload.fundamentals?.revenue ?? "n/a"}
- D/E: ${payload.fundamentals?.debtToEquity ?? "n/a"} | Dividend Yield: ${payload.fundamentals?.dividendYield ?? "n/a"}
- RSI(14): ${payload.technicals?.rsi?.toFixed?.(1) ?? "n/a"} | SMA50: ${payload.technicals?.sma50?.toFixed?.(2) ?? "n/a"} | SMA200: ${payload.technicals?.sma200?.toFixed?.(2) ?? "n/a"}
- 52w range: ${payload.risk?.week52Low} - ${payload.risk?.week52High}
- Volatility (annualized): ${payload.risk?.volatility?.toFixed?.(1)}% | Beta: ${payload.risk?.beta ?? "n/a"} | Max Drawdown 1Y: ${payload.risk?.maxDrawdown?.toFixed?.(1)}%`;

    const tools = [
      {
        type: "function",
        function: {
          name: "submit_thesis",
          description: "Return a structured investment thesis.",
          parameters: {
            type: "object",
            properties: {
              summary: { type: "string", description: "1-2 sentence executive summary." },
              bullCase: {
                type: "array",
                items: { type: "string" },
                description: "3-5 concise bull points.",
              },
              bearCase: {
                type: "array",
                items: { type: "string" },
                description: "3-5 concise bear points.",
              },
              verdict: { type: "string", enum: ["BUY", "HOLD", "SELL"] },
              confidence: { type: "number", description: "0-100 confidence in verdict." },
              rationale: { type: "string", description: "1-2 sentence justification of verdict." },
            },
            required: ["summary", "bullCase", "bearCase", "verdict", "confidence", "rationale"],
            additionalProperties: false,
          },
        },
      },
    ];

    const r = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        tools,
        tool_choice: { type: "function", function: { name: "submit_thesis" } },
      }),
    });

    if (!r.ok) {
      if (r.status === 429)
        return new Response(JSON.stringify({ error: "Rate limit exceeded, try again shortly." }), {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      if (r.status === 402)
        return new Response(
          JSON.stringify({ error: "AI credits exhausted. Add funds in Lovable workspace." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      const t = await r.text();
      throw new Error(`AI gateway ${r.status}: ${t}`);
    }

    const data = await r.json();
    const args = data.choices?.[0]?.message?.tool_calls?.[0]?.function?.arguments;
    if (!args) throw new Error("No structured response from AI");
    const parsed = JSON.parse(args);

    return new Response(JSON.stringify(parsed), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("stock-thesis error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
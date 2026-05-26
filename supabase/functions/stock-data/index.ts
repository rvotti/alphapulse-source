// Stock data edge function — fetches Yahoo Finance public endpoints,
// computes technical indicators server-side, returns a normalized payload.
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

const RANGE_MAP: Record<string, { range: string; interval: string }> = {
  "1D": { range: "1d", interval: "5m" },
  "1W": { range: "5d", interval: "30m" },
  "1M": { range: "1mo", interval: "1d" },
  "1Y": { range: "1y", interval: "1d" },
  "5Y": { range: "5y", interval: "1wk" },
};

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 13_5) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

function sma(values: number[], period: number): (number | null)[] {
  const out: (number | null)[] = [];
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    sum += values[i];
    if (i >= period) sum -= values[i - period];
    out.push(i >= period - 1 ? sum / period : null);
  }
  return out;
}

function ema(values: number[], period: number): (number | null)[] {
  const k = 2 / (period + 1);
  const out: (number | null)[] = [];
  let prev: number | null = null;
  for (let i = 0; i < values.length; i++) {
    if (i < period - 1) { out.push(null); continue; }
    if (prev === null) {
      let s = 0; for (let j = 0; j < period; j++) s += values[i - j];
      prev = s / period;
    } else {
      prev = values[i] * k + prev * (1 - k);
    }
    out.push(prev);
  }
  return out;
}

function rsi(values: number[], period = 14): (number | null)[] {
  const out: (number | null)[] = [null];
  let gains = 0, losses = 0;
  for (let i = 1; i < values.length; i++) {
    const diff = values[i] - values[i - 1];
    const g = Math.max(diff, 0), l = Math.max(-diff, 0);
    if (i <= period) {
      gains += g; losses += l;
      if (i === period) {
        const ag = gains / period, al = losses / period;
        out.push(al === 0 ? 100 : 100 - 100 / (1 + ag / al));
      } else out.push(null);
    } else {
      gains = (gains * (period - 1) + g) / period;
      // reuse vars as smoothed averages
      losses = (losses * (period - 1) + l) / period;
      out.push(losses === 0 ? 100 : 100 - 100 / (1 + gains / losses));
    }
  }
  return out;
}

function macd(values: number[]) {
  const e12 = ema(values, 12);
  const e26 = ema(values, 26);
  const line = values.map((_, i) =>
    e12[i] !== null && e26[i] !== null ? (e12[i] as number) - (e26[i] as number) : null,
  );
  const cleanLine = line.map((v) => (v === null ? 0 : v));
  const signal = ema(cleanLine, 9).map((v, i) => (line[i] === null ? null : v));
  const hist = line.map((v, i) =>
    v !== null && signal[i] !== null ? v - (signal[i] as number) : null,
  );
  return { line, signal, hist };
}

function bollinger(values: number[], period = 20, mult = 2) {
  const mid = sma(values, period);
  const upper: (number | null)[] = [];
  const lower: (number | null)[] = [];
  for (let i = 0; i < values.length; i++) {
    if (i < period - 1) { upper.push(null); lower.push(null); continue; }
    let s = 0;
    for (let j = i - period + 1; j <= i; j++) s += (values[j] - (mid[i] as number)) ** 2;
    const sd = Math.sqrt(s / period);
    upper.push((mid[i] as number) + mult * sd);
    lower.push((mid[i] as number) - mult * sd);
  }
  return { mid, upper, lower };
}

function stddev(arr: number[]) {
  const m = arr.reduce((a, b) => a + b, 0) / arr.length;
  return Math.sqrt(arr.reduce((a, b) => a + (b - m) ** 2, 0) / arr.length);
}

function maxDrawdown(values: number[]): number {
  let peak = values[0], mdd = 0;
  for (const v of values) {
    if (v > peak) peak = v;
    const dd = (v - peak) / peak;
    if (dd < mdd) mdd = dd;
  }
  return mdd * 100;
}

async function fetchChart(symbol: string, range: string, interval: string) {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=${range}&interval=${interval}&includePrePost=false`;
  const r = await fetch(url, { headers: { "User-Agent": UA, Accept: "application/json" } });
  if (!r.ok) throw new Error(`Yahoo chart ${r.status}`);
  const j = await r.json();
  return j.chart?.result?.[0];
}

async function fetchQuoteSummary(symbol: string) {
  const modules = [
    "summaryDetail",
    "defaultKeyStatistics",
    "financialData",
    "price",
    "assetProfile",
  ].join(",");
  const url = `https://query2.finance.yahoo.com/v10/finance/quoteSummary/${encodeURIComponent(symbol)}?modules=${modules}`;
  try {
    const r = await fetch(url, { headers: { "User-Agent": UA, Accept: "application/json" } });
    if (!r.ok) return null;
    const j = await r.json();
    return j.quoteSummary?.result?.[0] ?? null;
  } catch {
    return null;
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { symbol = "AAPL", range = "1Y" } = await req.json().catch(() => ({}));
    const rangeConf = RANGE_MAP[range] ?? RANGE_MAP["1Y"];

    const [chart, longChart, summary] = await Promise.all([
      fetchChart(symbol, rangeConf.range, rangeConf.interval),
      fetchChart(symbol, "1y", "1d"),
      fetchQuoteSummary(symbol),
    ]);

    if (!chart) throw new Error("No chart data");

    const ts: number[] = chart.timestamp ?? [];
    const quote = chart.indicators?.quote?.[0] ?? {};
    const closes: number[] = (quote.close ?? []).map((v: number | null, i: number) =>
      v ?? (i > 0 ? quote.close[i - 1] : 0),
    );
    const candles = ts.map((t, i) => ({
      t: t * 1000,
      o: quote.open?.[i] ?? null,
      h: quote.high?.[i] ?? null,
      l: quote.low?.[i] ?? null,
      c: closes[i],
      v: quote.volume?.[i] ?? null,
    }));

    // Indicators computed on the daily 1y series for accuracy
    const dailyCloses: number[] = (longChart?.indicators?.quote?.[0]?.close ?? []).filter(
      (v: number | null) => v !== null,
    );
    const dailyTs: number[] = longChart?.timestamp ?? [];
    const sma50 = sma(dailyCloses, 50);
    const sma200 = sma(dailyCloses, 200);
    const rsiArr = rsi(dailyCloses, 14);
    const macdRes = macd(dailyCloses);
    const boll = bollinger(dailyCloses, 20, 2);

    // Risk metrics on daily 1y
    const rets: number[] = [];
    for (let i = 1; i < dailyCloses.length; i++) {
      rets.push((dailyCloses[i] - dailyCloses[i - 1]) / dailyCloses[i - 1]);
    }
    const volAnnual = rets.length ? stddev(rets) * Math.sqrt(252) * 100 : 0;
    const mdd = dailyCloses.length ? maxDrawdown(dailyCloses) : 0;

    const meta = chart.meta ?? {};
    const price = meta.regularMarketPrice ?? closes.at(-1) ?? 0;
    const prevClose = meta.chartPreviousClose ?? meta.previousClose ?? closes[0] ?? price;
    const change = price - prevClose;
    const changePct = prevClose ? (change / prevClose) * 100 : 0;

    const sd = summary?.summaryDetail ?? {};
    const ks = summary?.defaultKeyStatistics ?? {};
    const fd = summary?.financialData ?? {};
    const p = summary?.price ?? {};
    const ap = summary?.assetProfile ?? {};

    const fundamentals = {
      peRatio: sd.trailingPE?.raw ?? null,
      forwardPE: sd.forwardPE?.raw ?? null,
      eps: ks.trailingEps?.raw ?? null,
      marketCap: p.marketCap?.raw ?? meta.marketCap ?? null,
      revenue: fd.totalRevenue?.raw ?? null,
      debtToEquity: fd.debtToEquity?.raw ?? null,
      dividendYield: sd.dividendYield?.raw ?? null,
      profitMargin: fd.profitMargins?.raw ?? null,
      beta: sd.beta?.raw ?? ks.beta?.raw ?? null,
      sector: ap.sector ?? null,
      industry: ap.industry ?? null,
      website: ap.website ?? null,
      longName: p.longName ?? meta.longName ?? meta.shortName ?? symbol,
    };

    const risk = {
      volatility: volAnnual,
      beta: fundamentals.beta,
      maxDrawdown: mdd,
      week52High: meta.fiftyTwoWeekHigh ?? sd.fiftyTwoWeekHigh?.raw ?? null,
      week52Low: meta.fiftyTwoWeekLow ?? sd.fiftyTwoWeekLow?.raw ?? null,
    };

    const technicals = {
      rsi: rsiArr.at(-1),
      macd: macdRes.line.at(-1),
      macdSignal: macdRes.signal.at(-1),
      macdHist: macdRes.hist.at(-1),
      sma50: sma50.at(-1),
      sma200: sma200.at(-1),
      bollUpper: boll.upper.at(-1),
      bollLower: boll.lower.at(-1),
      bollMid: boll.mid.at(-1),
      currency: meta.currency ?? "USD",
    };

    // daily series for charts on indicator panes
    const dailySeries = dailyTs.map((t, i) => ({
      t: t * 1000,
      c: dailyCloses[i] ?? null,
      sma50: sma50[i],
      sma200: sma200[i],
      bollU: boll.upper[i],
      bollL: boll.lower[i],
      rsi: rsiArr[i],
      macd: macdRes.line[i],
      macdSignal: macdRes.signal[i],
      macdHist: macdRes.hist[i],
    }));

    return new Response(
      JSON.stringify({
        symbol,
        range,
        price,
        prevClose,
        change,
        changePct,
        currency: meta.currency ?? "USD",
        exchange: meta.exchangeName ?? meta.fullExchangeName ?? null,
        name: fundamentals.longName,
        candles,
        dailySeries,
        technicals,
        fundamentals,
        risk,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (e) {
    console.error("stock-data error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
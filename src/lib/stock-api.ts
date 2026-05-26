import { supabase } from "@/integrations/supabase/client";

export type Candle = { t: number; o: number | null; h: number | null; l: number | null; c: number; v: number | null };
export type DailyPoint = {
  t: number;
  c: number | null;
  sma50: number | null;
  sma200: number | null;
  bollU: number | null;
  bollL: number | null;
  rsi: number | null;
  macd: number | null;
  macdSignal: number | null;
  macdHist: number | null;
};

export type StockData = {
  symbol: string;
  range: string;
  price: number;
  prevClose: number;
  change: number;
  changePct: number;
  currency: string;
  exchange: string | null;
  name: string;
  candles: Candle[];
  dailySeries: DailyPoint[];
  technicals: {
    rsi: number | null;
    macd: number | null;
    macdSignal: number | null;
    macdHist: number | null;
    sma50: number | null;
    sma200: number | null;
    bollUpper: number | null;
    bollLower: number | null;
    bollMid: number | null;
    currency: string;
  };
  fundamentals: {
    peRatio: number | null;
    forwardPE: number | null;
    eps: number | null;
    marketCap: number | null;
    revenue: number | null;
    debtToEquity: number | null;
    dividendYield: number | null;
    profitMargin: number | null;
    beta: number | null;
    sector: string | null;
    industry: string | null;
    website: string | null;
    longName: string;
  };
  risk: {
    volatility: number;
    beta: number | null;
    maxDrawdown: number;
    week52High: number | null;
    week52Low: number | null;
  };
};

export type Thesis = {
  summary: string;
  bullCase: string[];
  bearCase: string[];
  verdict: "BUY" | "HOLD" | "SELL";
  confidence: number;
  rationale: string;
};

export async function fetchStockData(symbol: string, range: string): Promise<StockData> {
  const { data, error } = await supabase.functions.invoke("stock-data", {
    body: { symbol, range },
  });
  if (error) throw error;
  if ((data as { error?: string })?.error) throw new Error((data as { error: string }).error);
  return data as StockData;
}

export async function fetchThesis(stock: StockData): Promise<Thesis> {
  const { data, error } = await supabase.functions.invoke("stock-thesis", { body: stock });
  if (error) throw error;
  if ((data as { error?: string })?.error) throw new Error((data as { error: string }).error);
  return data as Thesis;
}
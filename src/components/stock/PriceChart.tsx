import { useMemo } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { StockData } from "@/lib/stock-api";
import { fmtNum } from "@/lib/format";

const RANGES = ["1D", "1W", "1M", "1Y", "5Y"] as const;

export function PriceChart({
  data,
  range,
  onRangeChange,
}: {
  data: StockData;
  range: string;
  onRangeChange: (r: string) => void;
}) {
  const series = useMemo(
    () =>
      data.candles
        .filter((c) => c.c !== null)
        .map((c) => ({ t: c.t, c: c.c, label: formatTick(c.t, range) })),
    [data.candles, range],
  );

  const up = data.change >= 0;
  const lineColor = up ? "var(--up)" : "var(--down)";

  return (
    <div className="flex flex-col rounded-sm border border-border bg-card">
      <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
        <div className="flex items-center gap-3">
          <h2 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Price
          </h2>
          <span className="font-mono text-[10px] uppercase text-cyan">{range}</span>
        </div>
        <div className="flex gap-1">
          {RANGES.map((r) => (
            <button
              key={r}
              onClick={() => onRangeChange(r)}
              className={`rounded-sm px-2 py-1 font-mono text-[11px] uppercase tracking-wider transition-colors ${
                r === range
                  ? "bg-cyan/15 text-cyan ring-1 ring-cyan/40"
                  : "text-muted-foreground hover:bg-secondary hover:text-foreground"
              }`}
            >
              {r}
            </button>
          ))}
        </div>
      </div>
      <div className="h-[360px] p-2">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={series} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
            <defs>
              <linearGradient id="priceGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={lineColor} stopOpacity={0.35} />
                <stop offset="100%" stopColor={lineColor} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="var(--border)" strokeDasharray="2 4" vertical={false} />
            <XAxis
              dataKey="label"
              stroke="var(--muted-foreground)"
              tick={{ fontSize: 10, fontFamily: "var(--font-mono)" }}
              tickLine={false}
              axisLine={{ stroke: "var(--border)" }}
              minTickGap={40}
            />
            <YAxis
              dataKey="c"
              domain={["auto", "auto"]}
              stroke="var(--muted-foreground)"
              tick={{ fontSize: 10, fontFamily: "var(--font-mono)" }}
              tickLine={false}
              axisLine={{ stroke: "var(--border)" }}
              orientation="right"
              width={56}
              tickFormatter={(v) => fmtNum(v, 2)}
            />
            <ReferenceLine y={data.prevClose} stroke="var(--muted-foreground)" strokeDasharray="3 3" strokeOpacity={0.5} />
            <Tooltip
              contentStyle={{
                background: "var(--popover)",
                border: "1px solid var(--border)",
                borderRadius: 4,
                fontFamily: "var(--font-mono)",
                fontSize: 11,
              }}
              labelStyle={{ color: "var(--muted-foreground)" }}
              formatter={(v: number) => [fmtNum(v, 2), "Price"]}
            />
            <Area
              type="monotone"
              dataKey="c"
              stroke={lineColor}
              strokeWidth={1.5}
              fill="url(#priceGrad)"
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function formatTick(t: number, range: string) {
  const d = new Date(t);
  if (range === "1D") return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  if (range === "1W") return d.toLocaleDateString([], { weekday: "short" });
  if (range === "5Y" || range === "1Y")
    return d.toLocaleDateString([], { month: "short", year: "2-digit" });
  return d.toLocaleDateString([], { month: "short", day: "numeric" });
}
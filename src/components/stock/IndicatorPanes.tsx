import {
  Bar,
  Cell,
  CartesianGrid,
  ComposedChart,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  XAxis,
  YAxis,
} from "recharts";
import type { StockData } from "@/lib/stock-api";

export function IndicatorPanes({ data }: { data: StockData }) {
  const series = data.dailySeries
    .filter((d) => d.c !== null)
    .slice(-180)
    .map((d) => ({
      label: new Date(d.t).toLocaleDateString([], { month: "short", day: "numeric" }),
      rsi: d.rsi,
      macd: d.macd,
      signal: d.macdSignal,
      hist: d.macdHist,
    }));

  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <Pane title="RSI (14)">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={series} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
            <CartesianGrid stroke="var(--border)" strokeDasharray="2 4" vertical={false} />
            <XAxis dataKey="label" hide />
            <YAxis
              domain={[0, 100]}
              ticks={[30, 50, 70]}
              stroke="var(--muted-foreground)"
              tick={{ fontSize: 10, fontFamily: "var(--font-mono)" }}
              tickLine={false}
              axisLine={false}
              width={28}
              orientation="right"
            />
            <ReferenceLine y={70} stroke="var(--down)" strokeDasharray="3 3" strokeOpacity={0.5} />
            <ReferenceLine y={30} stroke="var(--up)" strokeDasharray="3 3" strokeOpacity={0.5} />
            <Line
              type="monotone"
              dataKey="rsi"
              stroke="var(--cyan)"
              dot={false}
              strokeWidth={1.2}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </Pane>
      <Pane title="MACD (12,26,9)">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={series} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
            <CartesianGrid stroke="var(--border)" strokeDasharray="2 4" vertical={false} />
            <XAxis dataKey="label" hide />
            <YAxis
              stroke="var(--muted-foreground)"
              tick={{ fontSize: 10, fontFamily: "var(--font-mono)" }}
              tickLine={false}
              axisLine={false}
              width={36}
              orientation="right"
            />
            <ReferenceLine y={0} stroke="var(--border)" />
            <Bar dataKey="hist" isAnimationActive={false}>
              {series.map((s, i) => (
                <Cell key={i} fill={(s.hist ?? 0) >= 0 ? "var(--up)" : "var(--down)"} />
              ))}
            </Bar>
            <Line
              type="monotone"
              dataKey="macd"
              stroke="var(--cyan)"
              dot={false}
              strokeWidth={1.1}
              isAnimationActive={false}
            />
            <Line
              type="monotone"
              dataKey="signal"
              stroke="var(--chart-4)"
              dot={false}
              strokeWidth={1.1}
              isAnimationActive={false}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </Pane>
    </div>
  );
}

function Pane({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col rounded-sm border border-border bg-card">
      <div className="border-b border-border px-4 py-2">
        <h3 className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
          {title}
        </h3>
      </div>
      <div className="h-[160px] p-2">{children}</div>
    </div>
  );
}
import { Activity, TrendingDown, TrendingUp } from "lucide-react";
import type { StockData } from "@/lib/stock-api";
import { fmtNum, fmtPct } from "@/lib/format";
import { cn } from "@/lib/utils";

export function PriceHeader({ data }: { data: StockData }) {
  const up = data.change >= 0;
  return (
    <div className="flex flex-col gap-4 border-b border-border bg-card/40 px-6 py-5 md:flex-row md:items-end md:justify-between">
      <div>
        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          <span className="rounded border border-border bg-secondary px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-cyan">
            {data.exchange ?? "—"}
          </span>
          <span className="font-mono tracking-wide">{data.symbol}</span>
          <span>·</span>
          <span>{data.fundamentals.sector ?? "—"}</span>
        </div>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">
          {data.name}
        </h1>
      </div>
      <div className="flex items-end gap-4">
        <div className="text-right">
          <div className="font-mono text-4xl font-semibold leading-none tabular">
            {fmtNum(data.price)}
            <span className="ml-2 text-xs font-normal uppercase text-muted-foreground">
              {data.currency}
            </span>
          </div>
          <div
            className={cn(
              "mt-2 flex items-center justify-end gap-1.5 font-mono text-sm tabular",
              up ? "text-[var(--up)]" : "text-[var(--down)]",
            )}
          >
            {up ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
            <span>
              {data.change >= 0 ? "+" : ""}
              {fmtNum(data.change)}
            </span>
            <span>({fmtPct(data.changePct)})</span>
          </div>
        </div>
        <div className="flex h-12 items-center gap-2 rounded border border-border bg-secondary/60 px-3 text-[10px] uppercase tracking-wider text-muted-foreground">
          <Activity className="h-3 w-3 text-cyan" />
          Live
        </div>
      </div>
    </div>
  );
}
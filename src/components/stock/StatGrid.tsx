import { cn } from "@/lib/utils";

export type Stat = {
  label: string;
  value: string;
  tone?: "up" | "down" | "neutral" | "cyan";
  hint?: string;
};

export function StatGrid({
  title,
  stats,
  cols = 3,
}: {
  title: string;
  stats: Stat[];
  cols?: 2 | 3 | 4;
}) {
  const colsClass =
    cols === 4 ? "grid-cols-2 md:grid-cols-4" : cols === 3 ? "grid-cols-2 md:grid-cols-3" : "grid-cols-2";
  return (
    <div className="rounded-sm border border-border bg-card">
      <div className="border-b border-border px-4 py-2.5">
        <h2 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          {title}
        </h2>
      </div>
      <div className={`grid ${colsClass} divide-x divide-y divide-border`}>
        {stats.map((s) => (
          <div key={s.label} className="px-4 py-3">
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
              {s.label}
            </div>
            <div
              className={cn(
                "mt-1 font-mono text-lg font-medium tabular",
                s.tone === "up" && "text-[var(--up)]",
                s.tone === "down" && "text-[var(--down)]",
                s.tone === "cyan" && "text-cyan",
                (!s.tone || s.tone === "neutral") && "text-foreground",
              )}
            >
              {s.value}
            </div>
            {s.hint && (
              <div className="mt-0.5 font-mono text-[10px] text-muted-foreground">{s.hint}</div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
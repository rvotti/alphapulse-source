import { Brain, Loader2, TrendingDown, TrendingUp, Minus } from "lucide-react";
import type { Thesis } from "@/lib/stock-api";
import { cn } from "@/lib/utils";

export function ThesisCard({
  thesis,
  loading,
  error,
  onRetry,
}: {
  thesis: Thesis | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}) {
  return (
    <div className="rounded-sm border border-border bg-card">
      <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
        <div className="flex items-center gap-2">
          <Brain className="h-3.5 w-3.5 text-cyan" />
          <h2 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            AI Investment Thesis
          </h2>
        </div>
        {thesis && (
          <div className="flex items-center gap-2">
            <VerdictBadge verdict={thesis.verdict} />
            <span className="font-mono text-[10px] uppercase text-muted-foreground">
              conf {thesis.confidence.toFixed(0)}%
            </span>
          </div>
        )}
      </div>
      <div className="p-4">
        {loading && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin text-cyan" />
            Generating thesis…
          </div>
        )}
        {error && !loading && (
          <div className="flex flex-col gap-2">
            <p className="text-sm text-[var(--down)]">Thesis generation failed: {error}</p>
            <button
              onClick={onRetry}
              className="self-start rounded-sm border border-border bg-secondary px-3 py-1 text-xs uppercase tracking-wider hover:bg-cyan/10 hover:text-cyan"
            >
              Retry
            </button>
          </div>
        )}
        {thesis && !loading && (
          <div className="space-y-4">
            <p className="text-sm leading-relaxed text-foreground">{thesis.summary}</p>
            <div className="grid gap-4 md:grid-cols-2">
              <CaseList title="Bull case" items={thesis.bullCase} tone="up" />
              <CaseList title="Bear case" items={thesis.bearCase} tone="down" />
            </div>
            <div className="border-t border-border pt-3">
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                Verdict rationale
              </div>
              <p className="mt-1 text-sm text-foreground">{thesis.rationale}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function VerdictBadge({ verdict }: { verdict: Thesis["verdict"] }) {
  const map = {
    BUY: { tone: "up", Icon: TrendingUp },
    SELL: { tone: "down", Icon: TrendingDown },
    HOLD: { tone: "neutral", Icon: Minus },
  } as const;
  const { tone, Icon } = map[verdict];
  return (
    <span
      className={cn(
        "flex items-center gap-1 rounded-sm border px-2 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wider",
        tone === "up" && "border-[var(--up)]/40 bg-[var(--up)]/10 text-[var(--up)]",
        tone === "down" && "border-[var(--down)]/40 bg-[var(--down)]/10 text-[var(--down)]",
        tone === "neutral" && "border-border bg-secondary text-foreground",
      )}
    >
      <Icon className="h-3 w-3" />
      {verdict}
    </span>
  );
}

function CaseList({
  title,
  items,
  tone,
}: {
  title: string;
  items: string[];
  tone: "up" | "down";
}) {
  return (
    <div className="rounded-sm border border-border bg-background/40 p-3">
      <div
        className={cn(
          "mb-2 text-[10px] font-semibold uppercase tracking-wider",
          tone === "up" ? "text-[var(--up)]" : "text-[var(--down)]",
        )}
      >
        {title}
      </div>
      <ul className="space-y-1.5 text-sm">
        {items.map((s, i) => (
          <li key={i} className="flex gap-2">
            <span
              className={cn(
                "mt-1.5 h-1 w-1 shrink-0 rounded-full",
                tone === "up" ? "bg-[var(--up)]" : "bg-[var(--down)]",
              )}
            />
            <span className="text-foreground/90">{s}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
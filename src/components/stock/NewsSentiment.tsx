import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";

type NewsItem = {
  title: string;
  source: string;
  time: string;
  url: string;
  sentiment: number;
};

export function NewsSentiment({ symbol, name }: { symbol: string; name?: string }) {
  const [items, setItems] = useState<NewsItem[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    setItems(null);
    supabase.functions
      .invoke("news-sentiment", { body: { symbol, name } })
      .then(({ data, error }) => {
        if (!alive) return;
        if (error) {
          setError(error.message ?? "Failed to load");
        } else if ((data as { error?: string })?.error) {
          setError((data as { error: string }).error);
        } else {
          setItems(((data as { items: NewsItem[] })?.items) ?? []);
        }
        setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [symbol, name]);

  const avg =
    items && items.length > 0 ? items.reduce((a, n) => a + n.sentiment, 0) / items.length : 0;

  return (
    <div className="rounded-sm border border-border bg-card">
      <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
        <h2 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          News &amp; Sentiment
        </h2>
        {items && items.length > 0 && (
          <div className="flex items-center gap-2 font-mono text-[11px]">
            <span className="text-muted-foreground">avg</span>
            <span className={cn(avg >= 0 ? "text-[var(--up)]" : "text-[var(--down)]")}>
              {avg >= 0 ? "+" : ""}
              {avg.toFixed(2)}
            </span>
          </div>
        )}
      </div>
      {loading && (
        <div className="flex items-center gap-2 px-4 py-6 text-xs text-muted-foreground">
          <Loader2 className="h-3 w-3 animate-spin text-cyan" />
          Fetching headlines…
        </div>
      )}
      {!loading && error && (
        <div className="px-4 py-6 text-xs text-[var(--down)]">{error}</div>
      )}
      {!loading && !error && items && items.length === 0 && (
        <div className="px-4 py-6 text-xs text-muted-foreground">No recent headlines.</div>
      )}
      {!loading && !error && items && items.length > 0 && (
        <ul className="divide-y divide-border">
          {items.map((n, i) => (
            <li key={i} className="flex items-center gap-3 px-4 py-2.5">
              <SentimentDot score={n.sentiment} />
              <a
                href={n.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 min-w-0 hover:opacity-80"
              >
                <p className="truncate text-sm text-foreground">{n.title}</p>
                <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                  {n.source} · {n.time}
                </p>
              </a>
              <span
                className={cn(
                  "font-mono text-xs tabular",
                  n.sentiment >= 0 ? "text-[var(--up)]" : "text-[var(--down)]",
                )}
              >
                {n.sentiment >= 0 ? "+" : ""}
                {n.sentiment.toFixed(2)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function SentimentDot({ score }: { score: number }) {
  const color =
    score >= 0.3 ? "var(--up)" : score <= -0.3 ? "var(--down)" : "var(--muted-foreground)";
  return (
    <span
      className="h-2 w-2 shrink-0 rounded-full"
      style={{ background: color, boxShadow: `0 0 8px ${color}` }}
    />
  );
}
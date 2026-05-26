import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Bookmark, BookmarkCheck, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { stripExchangeSuffix } from "@/lib/exchanges";

export function WatchlistButton({ symbol, name }: { symbol: string; name?: string }) {
  const { user, loading } = useAuth();
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    supabase
      .from("watchlist")
      .select("id")
      .eq("user_id", user.id)
      .eq("symbol", symbol)
      .maybeSingle()
      .then(({ data }) => setSaved(data?.id ?? null));
  }, [user, symbol]);

  if (loading) return null;

  if (!user) {
    return (
      <Link
        to="/auth"
        className="inline-flex h-8 items-center gap-1.5 rounded-sm border border-border px-3 font-mono text-[11px] uppercase tracking-wider text-muted-foreground hover:bg-secondary hover:text-foreground"
      >
        <Bookmark className="h-3.5 w-3.5" /> Sign in to save
      </Link>
    );
  }

  async function toggle() {
    if (!user) return;
    setBusy(true);
    try {
      if (saved) {
        await supabase.from("watchlist").delete().eq("id", saved);
        setSaved(null);
      } else {
        const { code } = stripExchangeSuffix(symbol);
        const { data } = await supabase
          .from("watchlist")
          .insert({ user_id: user.id, symbol, exchange: code, name: name ?? null })
          .select("id")
          .single();
        if (data) setSaved(data.id);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      onClick={toggle}
      disabled={busy}
      className={`inline-flex h-8 items-center gap-1.5 rounded-sm border px-3 font-mono text-[11px] uppercase tracking-wider transition-colors ${
        saved
          ? "border-cyan/60 bg-cyan/10 text-cyan hover:bg-cyan/20"
          : "border-border text-muted-foreground hover:bg-secondary hover:text-foreground"
      }`}
    >
      {busy ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
      ) : saved ? (
        <BookmarkCheck className="h-3.5 w-3.5" />
      ) : (
        <Bookmark className="h-3.5 w-3.5" />
      )}
      {saved ? "Saved" : "Watch"}
    </button>
  );
}
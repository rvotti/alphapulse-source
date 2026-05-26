import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Bookmark, Briefcase, Globe2, LogOut, Menu, Search, Sparkles, User, X, Zap } from "lucide-react";
import { EXCHANGES, applyExchangeSuffix, stripExchangeSuffix, type ExchangeCode } from "@/lib/exchanges";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { NotificationsBell } from "@/components/NotificationsBell";

type Suggestion = { symbol: string; name: string; exchange?: string; type?: string };

const SUFFIX_RE = /\.(NS|BO|L|T|DE|HK|SS|SZ|TO|AX|PA|MI|MC|SW|ST|HE|CO|OL|VI|BR|LS|AS)$/i;

export function TopBar({ defaultSymbol = "AAPL" }: { defaultSymbol?: string }) {
  const initial = stripExchangeSuffix(defaultSymbol);
  const [sym, setSym] = useState(initial.base);
  const [exch, setExch] = useState(initial.code);
  const [menuOpen, setMenuOpen] = useState(false);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [showSugg, setShowSugg] = useState(false);
  const blurTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const nav = useNavigate();
  const { user } = useAuth();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const s = sym.trim().toUpperCase();
    if (!s) return;
    const full = applyExchangeSuffix(s, exch);
    nav({ to: "/stock/$symbol", params: { symbol: full } });
  }

  useEffect(() => {
    const q = sym.trim();
    const handle = setTimeout(async () => {
      try {
        const { data, error } = await supabase.functions.invoke("symbol-search", {
          body: { query: q, exchange: exch },
        });
        if (error) return;
        setSuggestions((data?.results ?? []) as Suggestion[]);
      } catch {
        /* ignore */
      }
    }, 200);
    return () => clearTimeout(handle);
  }, [sym, exch]);

  function pickSuggestion(s: Suggestion) {
    const base = s.symbol.replace(SUFFIX_RE, "");
    setSym(base);
    setShowSugg(false);
    const full = applyExchangeSuffix(base.toUpperCase(), exch);
    nav({ to: "/stock/$symbol", params: { symbol: full } });
  }

  return (
    <header className="sticky top-0 z-20 border-b border-border bg-background/80 backdrop-blur">
      <div className="flex flex-wrap items-center gap-3 px-4 py-3 md:px-6">
        <Link to="/" className="flex items-center gap-2">
          <Zap className="h-4 w-4 text-cyan" />
          <span className="font-mono text-sm font-semibold tracking-wider">
            ALPHA<span className="text-cyan">PULSE</span>
          </span>
        </Link>

        {/* Desktop nav */}
        <nav className="ml-auto hidden items-center gap-1 md:flex">
          <Link
            to="/market"
            className="inline-flex h-8 items-center gap-1.5 rounded-sm border border-border px-2.5 font-mono text-[11px] uppercase tracking-wider text-foreground hover:bg-secondary"
          >
            <Globe2 className="h-3.5 w-3.5 text-cyan" /> Market
          </Link>
          <Link
            to="/screener"
            className="inline-flex h-8 items-center gap-1.5 rounded-sm border border-border px-2.5 font-mono text-[11px] uppercase tracking-wider text-foreground hover:bg-secondary"
          >
            <Sparkles className="h-3.5 w-3.5 text-cyan" /> Screener
          </Link>
          {user ? (
            <>
              <Link
                to="/portfolio"
                className="inline-flex h-8 items-center gap-1.5 rounded-sm border border-border px-2.5 font-mono text-[11px] uppercase tracking-wider text-foreground hover:bg-secondary"
              >
                <Briefcase className="h-3.5 w-3.5" /> Portfolio
              </Link>
              <Link
                to="/watchlist"
                className="inline-flex h-8 items-center gap-1.5 rounded-sm border border-border px-2.5 font-mono text-[11px] uppercase tracking-wider text-foreground hover:bg-secondary"
              >
                <Bookmark className="h-3.5 w-3.5" /> Watchlist
              </Link>
              <NotificationsBell />
              <button
                onClick={() => supabase.auth.signOut()}
                title={user.email ?? "Sign out"}
                className="inline-flex h-8 items-center gap-1.5 rounded-sm border border-border px-2.5 font-mono text-[11px] uppercase tracking-wider text-muted-foreground hover:bg-secondary hover:text-foreground"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </>
          ) : (
            <Link
              to="/auth"
              className="inline-flex h-8 items-center gap-1.5 rounded-sm bg-secondary px-2.5 font-mono text-[11px] uppercase tracking-wider text-foreground hover:bg-secondary/70"
            >
              <User className="h-3.5 w-3.5" /> Sign in
            </Link>
          )}
        </nav>

        {/* Mobile hamburger */}
        <button
          onClick={() => setMenuOpen((p) => !p)}
          className="ml-auto inline-flex h-8 items-center rounded-sm border border-border px-2 md:hidden"
          aria-label="Toggle menu"
        >
          {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>

        <form onSubmit={submit} className="flex w-full items-center gap-2 md:ml-auto md:w-auto">
          <select
            value={exch}
            onChange={(e) => setExch(e.target.value as ExchangeCode)}
            className="h-8 shrink-0 rounded-sm border border-border bg-secondary px-2 font-mono text-xs uppercase tracking-wider text-foreground outline-none focus:border-cyan"
          >
            {EXCHANGES.map((e) => (
              <option key={e.code} value={e.code}>
                {e.label}
              </option>
            ))}
          </select>
          <div className="relative flex-1 md:flex-initial">
            <Search className="absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              value={sym}
              onChange={(e) => setSym(e.target.value)}
              onFocus={() => setShowSugg(true)}
              onBlur={() => {
                if (blurTimer.current) clearTimeout(blurTimer.current);
                blurTimer.current = setTimeout(() => setShowSugg(false), 150);
              }}
              placeholder="Ticker"
              className="h-8 w-full rounded-sm border border-border bg-secondary pl-7 pr-2 font-mono text-xs uppercase tracking-wider text-foreground outline-none focus:border-cyan md:w-56"
            />
            {showSugg && suggestions.length > 0 && (
              <div className="absolute left-0 right-0 top-full z-30 mt-1 max-h-72 overflow-auto rounded-sm border border-border bg-background shadow-lg">
                {suggestions.map((s) => (
                  <button
                    key={s.symbol}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      pickSuggestion(s);
                    }}
                    className="flex w-full items-center justify-between gap-2 border-b border-border px-2 py-1.5 text-left last:border-b-0 hover:bg-secondary"
                  >
                    <div className="min-w-0">
                      <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-foreground">
                        {s.symbol}
                      </div>
                      <div className="truncate text-[10px] text-muted-foreground">{s.name}</div>
                    </div>
                    {s.exchange && (
                      <span className="shrink-0 font-mono text-[9px] uppercase text-muted-foreground">
                        {s.exchange}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
          <button
            type="submit"
            className="h-8 shrink-0 rounded-sm bg-cyan px-3 font-mono text-xs font-semibold uppercase tracking-wider text-background hover:bg-cyan/90"
          >
            Go
          </button>
        </form>
      </div>

      {/* Mobile menu dropdown */}
      {menuOpen && (
        <div className="border-t border-border bg-background px-4 py-3 md:hidden">
          <div className="flex flex-col gap-2">
            <Link
              to="/market"
              onClick={() => setMenuOpen(false)}
              className="flex h-10 items-center gap-2 rounded-sm border border-border px-3 font-mono text-xs uppercase tracking-wider text-foreground hover:bg-secondary"
            >
              <Globe2 className="h-4 w-4 text-cyan" /> Market
            </Link>
            <Link
              to="/screener"
              onClick={() => setMenuOpen(false)}
              className="flex h-10 items-center gap-2 rounded-sm border border-border px-3 font-mono text-xs uppercase tracking-wider text-foreground hover:bg-secondary"
            >
              <Sparkles className="h-4 w-4 text-cyan" /> Screener
            </Link>
            {user ? (
              <>
                <Link
                  to="/portfolio"
                  onClick={() => setMenuOpen(false)}
                  className="flex h-10 items-center gap-2 rounded-sm border border-border px-3 font-mono text-xs uppercase tracking-wider text-foreground hover:bg-secondary"
                >
                  <Briefcase className="h-4 w-4" /> Portfolio
                </Link>
                <Link
                  to="/watchlist"
                  onClick={() => setMenuOpen(false)}
                  className="flex h-10 items-center gap-2 rounded-sm border border-border px-3 font-mono text-xs uppercase tracking-wider text-foreground hover:bg-secondary"
                >
                  <Bookmark className="h-4 w-4" /> Watchlist
                </Link>
                <button
                  onClick={() => {
                    setMenuOpen(false);
                    supabase.auth.signOut();
                  }}
                  className="flex h-10 items-center gap-2 rounded-sm border border-border px-3 font-mono text-xs uppercase tracking-wider text-muted-foreground hover:bg-secondary hover:text-foreground"
                >
                  <LogOut className="h-4 w-4" /> Sign out
                </button>
              </>
            ) : (
              <Link
                to="/auth"
                onClick={() => setMenuOpen(false)}
                className="flex h-10 items-center gap-2 rounded-sm bg-secondary px-3 font-mono text-xs uppercase tracking-wider text-foreground hover:bg-secondary/70"
              >
                <User className="h-4 w-4" /> Sign in
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
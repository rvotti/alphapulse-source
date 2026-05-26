import { fmtCompact, fmtNum } from "@/lib/format";
import { cn } from "@/lib/utils";

// Demo peers — in v2, replace with live multi-symbol fetch.
const PEERS = [
  { sym: "AAPL", name: "Apple", pe: 32.4, changePct: 0.42, mcap: 3_400_000_000_000 },
  { sym: "MSFT", name: "Microsoft", pe: 35.1, changePct: -0.18, mcap: 3_100_000_000_000 },
  { sym: "GOOGL", name: "Alphabet", pe: 24.6, changePct: 1.12, mcap: 2_200_000_000_000 },
  { sym: "META", name: "Meta", pe: 28.9, changePct: 0.81, mcap: 1_400_000_000_000 },
  { sym: "S&P 500", name: "Index", pe: 22.8, changePct: 0.21, mcap: null },
];

export function PeerCompare({ active }: { active: string }) {
  return (
    <div className="rounded-sm border border-border bg-card">
      <div className="border-b border-border px-4 py-2.5">
        <h2 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          Peer Comparison
        </h2>
      </div>
      <table className="w-full font-mono text-xs tabular">
        <thead className="text-[10px] uppercase tracking-wider text-muted-foreground">
          <tr className="border-b border-border">
            <th className="px-4 py-2 text-left">Symbol</th>
            <th className="px-4 py-2 text-right">Mkt Cap</th>
            <th className="px-4 py-2 text-right">P/E</th>
            <th className="px-4 py-2 text-right">Chg</th>
          </tr>
        </thead>
        <tbody>
          {PEERS.map((p) => (
            <tr
              key={p.sym}
              className={cn(
                "border-b border-border/50",
                p.sym === active && "bg-cyan/5",
              )}
            >
              <td className="px-4 py-2 text-left">
                <span className={p.sym === active ? "text-cyan" : "text-foreground"}>{p.sym}</span>
                <span className="ml-2 font-sans text-[11px] text-muted-foreground">{p.name}</span>
              </td>
              <td className="px-4 py-2 text-right">{p.mcap ? fmtCompact(p.mcap) : "—"}</td>
              <td className="px-4 py-2 text-right">{fmtNum(p.pe, 1)}</td>
              <td
                className={cn(
                  "px-4 py-2 text-right",
                  p.changePct >= 0 ? "text-[var(--up)]" : "text-[var(--down)]",
                )}
              >
                {p.changePct >= 0 ? "+" : ""}
                {p.changePct.toFixed(2)}%
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
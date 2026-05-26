export type ExchangeCode = "US" | "NSE" | "BSE" | "LSE" | "TSE" | "XETRA";

export const EXCHANGES: { code: ExchangeCode; label: string; suffix: string; example: string }[] = [
  { code: "US", label: "US · NYSE/NASDAQ", suffix: "", example: "AAPL" },
  { code: "NSE", label: "IN · NSE", suffix: ".NS", example: "RELIANCE" },
  { code: "BSE", label: "IN · BSE", suffix: ".BO", example: "RELIANCE" },
  { code: "LSE", label: "UK · LSE", suffix: ".L", example: "VOD" },
  { code: "TSE", label: "JP · TSE", suffix: ".T", example: "7203" },
  { code: "XETRA", label: "DE · XETRA", suffix: ".DE", example: "SAP" },
];

const BY_SUFFIX = EXCHANGES.filter((e) => e.suffix).sort((a, b) => b.suffix.length - a.suffix.length);

export function applyExchangeSuffix(base: string, code: string): string {
  const ex = EXCHANGES.find((e) => e.code === code);
  if (!ex || !ex.suffix) return base;
  return base.endsWith(ex.suffix) ? base : `${base}${ex.suffix}`;
}

export function stripExchangeSuffix(symbol: string): { base: string; code: ExchangeCode } {
  for (const ex of BY_SUFFIX) {
    if (symbol.toUpperCase().endsWith(ex.suffix)) {
      return { base: symbol.slice(0, -ex.suffix.length).toUpperCase(), code: ex.code };
    }
  }
  return { base: symbol.toUpperCase(), code: "US" };
}

export function exchangeLabel(code: string): string {
  return EXCHANGES.find((e) => e.code === code)?.label ?? code;
}
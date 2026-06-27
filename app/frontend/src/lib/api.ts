export interface ValuationRow {
  date: string;
  close?: number | null;
  graham_intrinsic_value?: number | null;
  price_to_intrinsic?: number | null;
  intrinsic_to_price?: number | null;
  margin_of_safety?: number | null;
  eps_ttm?: number | null;
  estimated_growth_rate?: number | null;
  bond_yield?: number | null;
  buy_zone_flag?: boolean | null;
  overvalued_flag?: boolean | null;
}

export interface BacktestRow {
  date: string;
  strategy_equity?: number | null;
  buy_hold_equity?: number | null;
  position?: number | null;
  strategy_drawdown?: number | null;
  close?: number | null;
  graham_intrinsic_value?: number | null;
  margin_of_safety?: number | null;
}

export interface AnalysisPayload {
  summary: {
    ticker: string;
    rows: number;
    first_date: string;
    last_date: string;
    latest: Record<string, any>;
    deep_value_days: number;
    buy_zone_days: number;
    overvalued_days: number;
    median_margin_of_safety?: number | null;
    current_percentile?: number | null;
  };
  series: ValuationRow[];
  table: ValuationRow[];
}

export interface BacktestPayload {
  stats: Record<string, number | string | null>;
  curve: BacktestRow[];
}

async function request<T>(path: string): Promise<T> {
  const res = await fetch(path);
  if (!res.ok) {
    let detail = `${res.status} ${res.statusText}`;
    try {
      const body = await res.json();
      detail = body?.detail || detail;
    } catch {
      /* ignore */
    }
    throw new Error(detail);
  }
  return res.json() as Promise<T>;
}

export const api = {
  health: () => request<{ status: string; disclaimer: string }>("/api/health"),
  tickers: () => request<{ tickers: string[] }>("/api/tickers"),
  analysis: (ticker: string) => request<AnalysisPayload>(`/api/analysis/${ticker}`),
  backtest: (ticker: string, discountFactor: number) =>
    request<BacktestPayload>(
      `/api/backtest/${ticker}?discount_factor=${discountFactor.toFixed(3)}`
    ),
  portfolio: (discountFactor: number) =>
    request<{ rows: Record<string, any>[]; count: number }>(
      `/api/portfolio?discount_factor=${discountFactor.toFixed(3)}`
    ),
};

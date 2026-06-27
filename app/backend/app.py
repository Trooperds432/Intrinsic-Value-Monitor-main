from __future__ import annotations

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from .engine import (
    StrategyParams,
    list_tickers,
    load_compiled,
    portfolio_overview,
    records,
    run_strategy,
    valuation_summary,
)

DISCLAIMER = (
    "Research and educational use only. This app visualizes Graham-style intrinsic value "
    "data from local CSVs and is not investment advice or a live trading system."
)

app = FastAPI(title="Intrinsic Value Monitor API", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health() -> dict[str, object]:
    return {"status": "ok", "disclaimer": DISCLAIMER}


@app.get("/api/tickers")
def tickers() -> dict[str, object]:
    return {"tickers": list_tickers()}


@app.get("/api/analysis/{ticker}")
def analysis(
    ticker: str,
    limit: int = Query(default=900, ge=30, le=5000),
) -> dict[str, object]:
    try:
        df = load_compiled(ticker)
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    chart_cols = [
        "date",
        "close",
        "graham_intrinsic_value",
        "price_to_intrinsic",
        "intrinsic_to_price",
        "margin_of_safety",
        "eps_ttm",
        "estimated_growth_rate",
        "bond_yield",
        "buy_zone_flag",
        "overvalued_flag",
    ]
    table_cols = [
        "date",
        "close",
        "eps_ttm",
        "estimated_growth_rate",
        "bond_yield",
        "graham_intrinsic_value",
        "price_to_intrinsic",
        "margin_of_safety",
        "buy_zone_flag",
        "overvalued_flag",
    ]
    return {
        "summary": valuation_summary(df, ticker),
        "series": records(df[chart_cols], limit=limit),
        "table": records(df[table_cols], limit=limit),
    }


@app.get("/api/backtest/{ticker}")
def backtest(
    ticker: str,
    discount_factor: float = Query(default=0.5, gt=0.0, le=2.0),
    commission_bps: float = Query(default=5.0, ge=0.0, le=500.0),
    max_position_weight: float = Query(default=1.0, gt=0.0, le=1.0),
    limit: int = Query(default=1200, ge=30, le=5000),
) -> dict[str, object]:
    try:
        df = load_compiled(ticker)
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    curve, stats = run_strategy(
        df,
        StrategyParams(
            discount_factor=discount_factor,
            commission_bps=commission_bps,
            max_position_weight=max_position_weight,
        ),
    )
    cols = [
        "date",
        "strategy_equity",
        "buy_hold_equity",
        "position",
        "strategy_drawdown",
        "close",
        "graham_intrinsic_value",
        "margin_of_safety",
    ]
    return {"stats": stats, "curve": records(curve[cols], limit=limit)}


@app.get("/api/portfolio")
def portfolio(discount_factor: float = Query(default=0.5, gt=0.0, le=2.0)) -> dict[str, object]:
    return portfolio_overview(discount_factor=discount_factor)


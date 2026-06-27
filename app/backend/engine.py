from __future__ import annotations

import math
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
COMPILED_DIR = ROOT / "compiled"
RESULTS_DIR = ROOT / "results"


@dataclass(frozen=True)
class StrategyParams:
    discount_factor: float = 0.5
    initial_cash: float = 100_000.0
    commission_bps: float = 5.0
    max_position_weight: float = 1.0


def _clean(value: Any) -> Any:
    if value is None:
        return None
    if isinstance(value, (np.integer,)):
        return int(value)
    if isinstance(value, (np.floating, float)):
        f = float(value)
        return None if math.isnan(f) or math.isinf(f) else f
    if isinstance(value, (pd.Timestamp,)):
        return value.date().isoformat()
    return value


def records(df: pd.DataFrame, limit: int | None = None) -> list[dict[str, Any]]:
    if limit is not None and len(df) > limit:
        df = df.tail(limit)
    return [{key: _clean(value) for key, value in row.items()} for row in df.to_dict("records")]


def list_tickers() -> list[str]:
    if not COMPILED_DIR.is_dir():
        return []
    tickers = []
    for path in COMPILED_DIR.glob("*_compiled.csv"):
        tickers.append(path.name.removesuffix("_compiled.csv").upper())
    return sorted(tickers)


def compiled_path(ticker: str) -> Path:
    safe = ticker.strip().upper()
    return COMPILED_DIR / f"{safe}_compiled.csv"


def load_compiled(ticker: str) -> pd.DataFrame:
    path = compiled_path(ticker)
    if not path.is_file():
        raise FileNotFoundError(f"No compiled CSV found for {ticker.upper()}.")
    df = pd.read_csv(path, parse_dates=["date"])
    df = df.sort_values("date").drop_duplicates("date").reset_index(drop=True)
    numeric = [
        "open",
        "high",
        "low",
        "close",
        "volume",
        "eps_ttm",
        "g_trailing",
        "bond_yield",
        "estimated_growth_rate",
        "graham_intrinsic_value",
    ]
    for col in numeric:
        if col in df.columns:
            df[col] = pd.to_numeric(df[col], errors="coerce")
    return enrich_valuation(df)


def enrich_valuation(df: pd.DataFrame) -> pd.DataFrame:
    out = df.copy()
    intrinsic = out["graham_intrinsic_value"].where(out["graham_intrinsic_value"] > 0)
    close = out["close"].where(out["close"] > 0)
    out["price_to_intrinsic"] = close / intrinsic
    out["intrinsic_to_price"] = intrinsic / close
    out["margin_of_safety"] = out["intrinsic_to_price"] - 1.0
    out["value_gap"] = intrinsic - close
    out["deep_value_flag"] = out["margin_of_safety"].gt(1.0)
    out["buy_zone_flag"] = close.le(intrinsic * 0.5)
    out["overvalued_flag"] = out["price_to_intrinsic"].gt(1.2)
    out["returns"] = close.pct_change().fillna(0.0)
    out["drawdown"] = close / close.cummax() - 1.0
    out["margin_zscore"] = (
        out["margin_of_safety"] - out["margin_of_safety"].rolling(252, min_periods=30).mean()
    ) / out["margin_of_safety"].rolling(252, min_periods=30).std(ddof=0).replace(0.0, np.nan)
    out["growth_percent"] = out.get("estimated_growth_rate", pd.Series(index=out.index)) * 100.0
    return out


def latest_snapshot(df: pd.DataFrame) -> dict[str, Any]:
    latest = df.dropna(subset=["close"]).iloc[-1]
    return {key: _clean(value) for key, value in latest.to_dict().items()}


def valuation_summary(df: pd.DataFrame, ticker: str) -> dict[str, Any]:
    latest = latest_snapshot(df)
    valid = df.dropna(subset=["margin_of_safety", "graham_intrinsic_value", "close"])
    margin = valid["margin_of_safety"] if not valid.empty else pd.Series(dtype=float)
    return {
        "ticker": ticker.upper(),
        "rows": int(len(df)),
        "first_date": _clean(df["date"].min()),
        "last_date": _clean(df["date"].max()),
        "latest": latest,
        "deep_value_days": int(df["deep_value_flag"].sum()),
        "buy_zone_days": int(df["buy_zone_flag"].sum()),
        "overvalued_days": int(df["overvalued_flag"].sum()),
        "median_margin_of_safety": _clean(margin.median() if not margin.empty else None),
        "current_percentile": _clean((margin <= latest.get("margin_of_safety", np.nan)).mean()),
    }


def run_strategy(df: pd.DataFrame, params: StrategyParams) -> tuple[pd.DataFrame, dict[str, Any]]:
    data = df.copy()
    threshold = data["graham_intrinsic_value"] * params.discount_factor
    raw_signal = data["close"].le(threshold).fillna(False).astype(float)
    target = raw_signal * float(params.max_position_weight)
    prev_target = target.shift(1).fillna(0.0)
    asset_ret = data["close"].pct_change().fillna(0.0)
    turnover = (target - prev_target).abs()
    cost = turnover * (float(params.commission_bps) / 10_000.0)
    strategy_ret = prev_target * asset_ret - cost
    data["position"] = target
    data["strategy_return"] = strategy_ret
    data["buy_hold_return"] = asset_ret
    data["strategy_equity"] = params.initial_cash * (1.0 + strategy_ret).cumprod()
    data["buy_hold_equity"] = params.initial_cash * (1.0 + asset_ret).cumprod()
    data["trade"] = turnover.gt(0)
    data["strategy_drawdown"] = data["strategy_equity"] / data["strategy_equity"].cummax() - 1.0

    total_return = data["strategy_equity"].iloc[-1] / data["strategy_equity"].iloc[0] - 1.0
    buy_hold_return = data["buy_hold_equity"].iloc[-1] / data["buy_hold_equity"].iloc[0] - 1.0
    ann_factor = 252.0
    sharpe = np.nan
    if strategy_ret.std(ddof=0) > 0:
        sharpe = float(strategy_ret.mean() / strategy_ret.std(ddof=0) * np.sqrt(ann_factor))
    stats = {
        "strategy_total_return": _clean(total_return),
        "buy_hold_total_return": _clean(buy_hold_return),
        "strategy_sharpe": _clean(sharpe),
        "strategy_max_drawdown": _clean(data["strategy_drawdown"].min()),
        "trades": int(data["trade"].sum()),
        "avg_position": _clean(data["position"].mean()),
        "final_equity": _clean(data["strategy_equity"].iloc[-1]),
        "discount_factor": params.discount_factor,
    }
    return data, stats


def portfolio_overview(discount_factor: float = 0.5) -> dict[str, Any]:
    rows = []
    for ticker in list_tickers():
        try:
            df = load_compiled(ticker)
            bt, stats = run_strategy(df, StrategyParams(discount_factor=discount_factor))
            latest = latest_snapshot(df)
            rows.append(
                {
                    "ticker": ticker,
                    "last_date": latest.get("date"),
                    "close": latest.get("close"),
                    "graham_intrinsic_value": latest.get("graham_intrinsic_value"),
                    "margin_of_safety": latest.get("margin_of_safety"),
                    "price_to_intrinsic": latest.get("price_to_intrinsic"),
                    "buy_zone": latest.get("buy_zone_flag"),
                    "strategy_total_return": stats["strategy_total_return"],
                    "buy_hold_total_return": stats["buy_hold_total_return"],
                    "final_equity": stats["final_equity"],
                    "latest_equity": _clean(bt["strategy_equity"].iloc[-1]),
                }
            )
        except (FileNotFoundError, pd.errors.ParserError, KeyError, IndexError):
            continue
    frame = pd.DataFrame(rows)
    if not frame.empty:
        frame = frame.sort_values(["buy_zone", "margin_of_safety"], ascending=[False, False])
    return {"rows": records(frame), "count": int(len(frame))}


# Intrinsic Value Monitor App

Standalone local app for the Graham-style intrinsic value notebooks.

## Run

From this repo root:

```powershell
python -m uvicorn app.backend.app:app --host 0.0.0.0 --port 8100
```

In another terminal:

```powershell
cd app/frontend
npm install
npm run dev -- --host 0.0.0.0 --port 5100
```

Open:

```text
http://127.0.0.1:5100
```

## Data Contract

The app reads local notebook outputs from:

```text
compiled/*_compiled.csv
```

Required columns:

- `date`
- `close`
- `eps_ttm`
- `estimated_growth_rate`
- `bond_yield`
- `graham_intrinsic_value`

It does not call AlphaVantage or any broker API. It is research and educational software only,
not investment advice and not a live trading system.

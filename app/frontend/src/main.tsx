import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Activity,
  BarChart3,
  Briefcase,
  Calculator,
  Database,
  Landmark,
  Scale,
} from "lucide-react";
import { api, type AnalysisPayload, type BacktestPayload } from "./lib/api";
import { money, num, pct, tone } from "./lib/format";
import "./styles.css";

function Kpi({
  label,
  value,
  sub,
  valueTone = "flat",
}: {
  label: string;
  value: string;
  sub?: string;
  valueTone?: "good" | "bad" | "flat";
}) {
  return (
    <div className="card">
      <div className="micro">{label}</div>
      <div className={`kpi-value ${valueTone}`}>{value}</div>
      {sub && <div className="kpi-sub">{sub}</div>}
    </div>
  );
}

function Panel({
  title,
  subtitle,
  right,
  children,
}: {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <div className="panel-title">{title}</div>
          {subtitle && <div className="panel-subtitle">{subtitle}</div>}
        </div>
        {right}
      </div>
      <div className="content">{children}</div>
    </section>
  );
}

const axis = {
  stroke: "#3a465a",
  tick: { fill: "#7f8ca3", fontSize: 10 },
  tickLine: false,
};

function ValuationChart({ data }: { data: AnalysisPayload["series"] }) {
  return (
    <ResponsiveContainer width="100%" height={300}>
      <LineChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
        <CartesianGrid stroke="#161e2b" vertical={false} />
        <XAxis dataKey="date" {...axis} tickFormatter={(v) => String(v).slice(2, 7)} minTickGap={42} />
        <YAxis yAxisId="left" {...axis} width={56} domain={["auto", "auto"]} />
        <YAxis
          yAxisId="right"
          orientation="right"
          {...axis}
          width={56}
          tickFormatter={(v) => `${(Number(v) * 100).toFixed(0)}%`}
        />
        <Tooltip contentStyle={{ background: "#0d131d", border: "1px solid #2c394f" }} />
        <Line yAxisId="left" dataKey="close" name="Close" stroke="#d8e1ee" dot={false} strokeWidth={1.3} />
        <Line
          yAxisId="left"
          dataKey="graham_intrinsic_value"
          name="Graham intrinsic"
          stroke="#13c98a"
          dot={false}
          strokeWidth={1.6}
          connectNulls
        />
        <Line
          yAxisId="right"
          dataKey="margin_of_safety"
          name="Margin of safety"
          stroke="#e0a83b"
          dot={false}
          strokeWidth={1.3}
          connectNulls
        />
      </LineChart>
    </ResponsiveContainer>
  );
}

function EquityChart({ data }: { data: BacktestPayload["curve"] }) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <LineChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
        <CartesianGrid stroke="#161e2b" vertical={false} />
        <XAxis dataKey="date" {...axis} tickFormatter={(v) => String(v).slice(2, 7)} minTickGap={42} />
        <YAxis {...axis} width={62} domain={["auto", "auto"]} />
        <Tooltip contentStyle={{ background: "#0d131d", border: "1px solid #2c394f" }} />
        <Line dataKey="strategy_equity" name="Value strategy" stroke="#3fa7ff" dot={false} strokeWidth={1.5} />
        <Line dataKey="buy_hold_equity" name="Buy & hold" stroke="#7f8ca3" dot={false} strokeDasharray="4 4" />
      </LineChart>
    </ResponsiveContainer>
  );
}

function DrawdownChart({ data }: { data: BacktestPayload["curve"] }) {
  return (
    <ResponsiveContainer width="100%" height={160}>
      <AreaChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
        <CartesianGrid stroke="#161e2b" vertical={false} />
        <XAxis dataKey="date" {...axis} tickFormatter={(v) => String(v).slice(2, 7)} minTickGap={42} />
        <YAxis {...axis} width={56} tickFormatter={(v) => `${(Number(v) * 100).toFixed(0)}%`} />
        <Tooltip contentStyle={{ background: "#0d131d", border: "1px solid #2c394f" }} />
        <Area dataKey="strategy_drawdown" name="Drawdown" stroke="#f0445a" fill="#f0445a" fillOpacity={0.18} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

function DataTable({ rows }: { rows: Array<Record<string, any>> }) {
  const cols = Object.keys(rows[0] || {});
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            {cols.map((col) => (
              <th key={col}>{col}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, idx) => (
            <tr key={idx}>
              {cols.map((col) => {
                const raw = row[col];
                const numeric = typeof raw === "number";
                let text = String(raw ?? "-");
                if (numeric) text = Math.abs(Number(raw)) < 10 ? num(raw, 3) : num(raw, 2);
                if (typeof raw === "boolean") text = raw ? "true" : "false";
                return (
                  <td key={col} className={numeric ? "numeric" : ""}>
                    {text}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function App() {
  const [tickers, setTickers] = useState<string[]>([]);
  const [ticker, setTicker] = useState("AAPL");
  const [discountFactor, setDiscountFactor] = useState(0.5);
  const [analysis, setAnalysis] = useState<AnalysisPayload | null>(null);
  const [backtest, setBacktest] = useState<BacktestPayload | null>(null);
  const [portfolio, setPortfolio] = useState<Record<string, any>[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.tickers().then((res) => {
      setTickers(res.tickers);
      if (res.tickers.length && !res.tickers.includes(ticker)) setTicker(res.tickers[0]);
    });
  }, []);

  useEffect(() => {
    setError(null);
    Promise.all([api.analysis(ticker), api.backtest(ticker, discountFactor), api.portfolio(discountFactor)])
      .then(([analysisRes, backtestRes, portfolioRes]) => {
        setAnalysis(analysisRes);
        setBacktest(backtestRes);
        setPortfolio(portfolioRes.rows);
      })
      .catch((err) => setError(err.message || String(err)));
  }, [ticker, discountFactor]);

  const latest = analysis?.summary.latest || {};
  const adviceTag = latest.buy_zone_flag
    ? "buy zone"
    : latest.overvalued_flag
      ? "overvalued"
      : "watchlist";
  const marginTone = tone(latest.margin_of_safety);
  const backtestStats = backtest?.stats || {};
  const tableRows = useMemo(() => analysis?.table.slice(-120).reverse() ?? [], [analysis]);

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">
            <Scale size={18} />
          </div>
          <div>
            <div className="brand-title">Value Monitor</div>
            <div className="brand-subtitle">Graham research</div>
          </div>
        </div>
        <nav className="nav">
          <div className="nav-item active"><Calculator size={15} /> Intrinsic Value</div>
          <div className="nav-item"><BarChart3 size={15} /> Backtest</div>
          <div className="nav-item"><Briefcase size={15} /> Portfolio</div>
          <div className="nav-item"><Database size={15} /> Local CSV Data</div>
        </nav>
        <p className="disclaimer">
          Research and educational use only. This is not investment advice, a broker, or
          a live trading system.
        </p>
      </aside>

      <main className="main stack">
        <div className="topbar">
          <div>
            <h1 className="title">Intrinsic Value Monitor</h1>
            <p className="desc">
              Graham valuation, EPS context, margin-of-safety tracking, and a simple
              discount-to-intrinsic backtest.
            </p>
          </div>
          <div className="toolbar">
            <div className="control">
              <label>Ticker</label>
              <select className="select" value={ticker} onChange={(e) => setTicker(e.target.value)}>
                {tickers.map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </select>
            </div>
            <div className="control">
              <label>Buy threshold</label>
              <input
                className="input"
                type="number"
                min={0.1}
                max={1.5}
                step={0.05}
                value={discountFactor}
                onChange={(e) => setDiscountFactor(Number(e.target.value))}
              />
            </div>
          </div>
        </div>

        {error && <div className="notice">{error}</div>}

        <div className="notice">
          Adapted from the notebook workflow: daily close plus lagged EPS/TTM growth and
          bond-yield adjusted Graham intrinsic value. The strategy only takes exposure
          when price is below the configured fraction of intrinsic value.
        </div>

        <div className="grid kpis">
          <Kpi label="Close" value={money(latest.close)} sub={String(latest.date || "-")} />
          <Kpi
            label="Graham intrinsic"
            value={money(latest.graham_intrinsic_value)}
            sub={`Price / intrinsic ${num(latest.price_to_intrinsic, 3)}`}
            valueTone={marginTone}
          />
          <Kpi
            label="Margin of safety"
            value={pct(latest.margin_of_safety)}
            sub={adviceTag}
            valueTone={marginTone}
          />
          <Kpi
            label="TTM EPS / Growth"
            value={`${num(latest.eps_ttm)} / ${pct(latest.estimated_growth_rate)}`}
            sub={`Bond yield ${num(latest.bond_yield, 2)}%`}
          />
        </div>

        <div className="grid two">
          <Panel title="Valuation Curve" subtitle="Close vs Graham intrinsic value" right={<span className="tag">{ticker}</span>}>
            {analysis && <ValuationChart data={analysis.series} />}
          </Panel>
          <Panel title="Signal Summary" subtitle="Current state and historical counts">
            <div className="grid">
              <Kpi label="Buy-zone days" value={num(analysis?.summary.buy_zone_days, 0)} sub={`threshold ${num(discountFactor, 2)}x intrinsic`} />
              <Kpi label="Deep-value days" value={num(analysis?.summary.deep_value_days, 0)} />
              <Kpi label="Overvalued days" value={num(analysis?.summary.overvalued_days, 0)} />
            </div>
          </Panel>
        </div>

        <div className="grid two">
          <Panel title="Backtest Equity" subtitle="Discount-to-intrinsic strategy vs buy and hold">
            {backtest && <EquityChart data={backtest.curve} />}
          </Panel>
          <Panel title="Backtest Stats" subtitle="Simple local simulation">
            <div className="grid">
              <Kpi label="Strategy return" value={pct(backtestStats.strategy_total_return)} valueTone={tone(backtestStats.strategy_total_return)} />
              <Kpi label="Buy and hold" value={pct(backtestStats.buy_hold_total_return)} valueTone={tone(backtestStats.buy_hold_total_return)} />
              <Kpi label="Sharpe" value={num(backtestStats.strategy_sharpe)} valueTone={tone(backtestStats.strategy_sharpe)} />
              <Kpi label="Trades" value={num(backtestStats.trades, 0)} sub={`Final ${money(backtestStats.final_equity)}`} />
            </div>
          </Panel>
        </div>

        <Panel title="Drawdown" subtitle="Strategy drawdown">
          {backtest && <DrawdownChart data={backtest.curve} />}
        </Panel>

        <div className="grid two">
          <Panel title="Portfolio Ranking" subtitle="All compiled tickers sorted by margin of safety">
            <DataTable rows={portfolio} />
          </Panel>
          <Panel title="Recent Valuation Rows" subtitle="Compiled CSV tail">
            <DataTable rows={tableRows} />
          </Panel>
        </div>

        <Panel title="Local Data Contract" subtitle="Compiled notebook files">
          <div className="content" style={{ padding: 0 }}>
            <div className="nav-item active"><Landmark size={15} /> Reads compiled/*_compiled.csv</div>
            <div className="nav-item"><Activity size={15} /> No API keys or live broker calls</div>
            <div className="nav-item"><Database size={15} /> Notebook outputs remain the data source of truth</div>
          </div>
        </Panel>
      </main>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

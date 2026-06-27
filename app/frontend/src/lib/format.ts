export function num(value: unknown, digits = 2): string {
  if (value === null || value === undefined || value === "") return "-";
  const n = Number(value);
  if (Number.isNaN(n) || !Number.isFinite(n)) return "-";
  return n.toLocaleString(undefined, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export function pct(value: unknown, digits = 2): string {
  if (value === null || value === undefined || value === "") return "-";
  const n = Number(value);
  if (Number.isNaN(n) || !Number.isFinite(n)) return "-";
  return `${(n * 100).toFixed(digits)}%`;
}

export function money(value: unknown): string {
  if (value === null || value === undefined || value === "") return "-";
  const n = Number(value);
  if (Number.isNaN(n) || !Number.isFinite(n)) return "-";
  return n.toLocaleString(undefined, {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: n > 1000 ? 0 : 2,
  });
}

export function tone(value: unknown, invert = false): "good" | "bad" | "flat" {
  const n = Number(value);
  if (Number.isNaN(n) || n === 0) return "flat";
  return (invert ? n < 0 : n > 0) ? "good" : "bad";
}

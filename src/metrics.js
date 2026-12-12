// Aggregations and chart maths. Pure functions.

/** The last `days` rows and the `days` rows before them. */
export function splitPeriods(rows, days) {
  const n = Math.min(days, rows.length);
  return {
    current: rows.slice(rows.length - n),
    previous: rows.slice(Math.max(0, rows.length - 2 * n), rows.length - n),
  };
}

const sum = (rows, key) => rows.reduce((total, row) => total + row[key], 0);
const last = (rows, key) => (rows.length ? rows[rows.length - 1][key] : 0);
const avg = (rows, key) => (rows.length ? sum(rows, key) / rows.length : 0);

/** Relative change, or null when there is nothing to compare with. */
export function change(current, previous) {
  if (previous === null || previous === undefined || previous === 0) return null;
  return (current - previous) / Math.abs(previous);
}

/**
 * KPI cards for a period. Counts are summed, levels (MRR, active users) take
 * the last value, and churn rate is churned accounts over average paying
 * accounts (MRR / ARPA).
 */
export function kpis(rows, days, arpa = 72) {
  const { current, previous } = splitPeriods(rows, days);
  const hasPrevious = previous.length === current.length && previous.length > 0;
  const churnRate = (period) =>
    period.length ? sum(period, "churned") / (avg(period, "mrr") / arpa) : 0;
  const card = (value, prev, lowerIsBetter = false) => ({
    value,
    change: hasPrevious ? change(value, prev) : null,
    lowerIsBetter,
  });
  return {
    mrr: card(last(current, "mrr"), last(previous, "mrr")),
    activeUsers: card(last(current, "activeUsers"), last(previous, "activeUsers")),
    signups: card(sum(current, "signups"), sum(previous, "signups")),
    churnRate: card(churnRate(current), churnRate(previous), true),
  };
}

/** Sum a daily series into weeks (Monday start), keeping partial weeks. */
export function weekly(rows, key) {
  const weeks = [];
  for (const row of rows) {
    const date = new Date(`${row.date}T00:00:00Z`);
    const offset = (date.getUTCDay() + 6) % 7;
    const monday = new Date(date.getTime() - offset * 86_400_000).toISOString().slice(0, 10);
    const lastWeek = weeks[weeks.length - 1];
    if (lastWeek && lastWeek.week === monday) lastWeek.value += row[key];
    else weeks.push({ week: monday, value: row[key] });
  }
  return weeks;
}

/**
 * "Nice" axis ticks covering [min, max]: steps of 1, 2, 2.5 or 5 times a power
 * of ten, about `count` of them.
 */
export function niceTicks(min, max, count = 5) {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return [0];
  if (min === max) {
    const pad = Math.abs(min) || 1;
    min -= pad;
    max += pad;
  }
  const rough = (max - min) / Math.max(count - 1, 1);
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= rough);
  const start = Math.floor(min / step) * step;
  const end = Math.ceil(max / step) * step;
  const ticks = [];
  for (let v = start; v <= end + step / 2; v += step) ticks.push(Number(v.toFixed(10)));
  return ticks;
}

/** Linear scale from a domain to a range. */
export const scale =
  ([d0, d1], [r0, r1]) =>
  (value) =>
    d1 === d0 ? (r0 + r1) / 2 : r0 + ((value - d0) / (d1 - d0)) * (r1 - r0);

/** Plan distribution by MRR, sorted largest first. */
export function planShare(accounts) {
  const totals = new Map();
  for (const account of accounts)
    totals.set(account.plan, (totals.get(account.plan) ?? 0) + account.mrr);
  const all = [...totals.values()].reduce((a, b) => a + b, 0);
  return [...totals.entries()]
    .map(([plan, mrr]) => ({ plan, mrr, share: all ? mrr / all : 0 }))
    .sort((a, b) => b.mrr - a.mrr);
}

const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});
const pct = new Intl.NumberFormat("en-US", { style: "percent", maximumFractionDigits: 1 });
const int = new Intl.NumberFormat("en-US");

export const format = {
  compact: (n) => compact.format(n),
  usd: (n) => usd.format(n),
  pct: (n) => pct.format(n),
  int: (n) => int.format(n),
  change: (n) =>
    n === null ? "no data" : `${n > 0 ? "+" : n < 0 ? "−" : ""}${pct.format(Math.abs(n))}`,
};

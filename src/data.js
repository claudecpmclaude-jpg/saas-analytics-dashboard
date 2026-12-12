// Deterministic demo data. The same seed always gives the same numbers, which
// keeps the dashboard stable between reloads and makes it testable.

/** Small, fast seeded PRNG (mulberry32). Returns floats in [0, 1). */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const PLANS = {
  starter: { label: "Starter", price: 29 },
  team: { label: "Team", price: 99 },
  business: { label: "Business", price: 349 },
};

const COMPANY_A = [
  "Blue",
  "North",
  "Bright",
  "Quiet",
  "Swift",
  "Iron",
  "Green",
  "Silver",
  "Clear",
  "Open",
];
const COMPANY_B = [
  "Harbor",
  "Pine",
  "Labs",
  "Works",
  "Studio",
  "Logistics",
  "Health",
  "Foods",
  "Systems",
  "Bank",
];
const COUNTRIES = [
  "Brazil",
  "United States",
  "Mexico",
  "Portugal",
  "Germany",
  "Argentina",
  "Canada",
  "Spain",
];

const DAY = 86_400_000;

/**
 * Daily metrics for `days` days ending on `end` (inclusive): signups, active
 * users, MRR in dollars and churned accounts. Growth has a trend, a weekly
 * rhythm (quieter weekends) and noise.
 */
export function generateDaily({ seed = 7, days = 180, end = new Date(2026, 11, 1) } = {}) {
  const random = rng(seed);
  const endDay = Date.UTC(end.getFullYear(), end.getMonth(), end.getDate());
  const rows = [];
  let mrr = 41_000;
  let active = 2_300;
  for (let i = days - 1; i >= 0; i--) {
    const date = new Date(endDay - i * DAY);
    const weekday = date.getUTCDay();
    const weekend = weekday === 0 || weekday === 6;
    const trend = 1 + (days - i) / days;
    const signups = Math.max(0, Math.round((weekend ? 18 : 34) * trend + (random() - 0.5) * 14));
    const churned = Math.round(random() * (weekend ? 2 : 4));
    active = Math.round(active * (1 + 0.0035 + (random() - 0.5) * 0.01)) + (weekend ? -40 : 25);
    mrr = Math.round(mrr + signups * 3.1 - churned * 70 + (random() - 0.45) * 120);
    rows.push({
      date: date.toISOString().slice(0, 10),
      signups,
      activeUsers: active,
      mrr,
      churned,
    });
  }
  return rows;
}

/** Customer accounts for the table. */
export function generateAccounts({ seed = 11, count = 64, end = new Date(2026, 11, 1) } = {}) {
  const random = rng(seed);
  const pick = (list) => list[Math.floor(random() * list.length)];
  const used = new Set();
  const accounts = [];
  for (let i = 0; accounts.length < count && i < count * 20; i++) {
    const name = `${pick(COMPANY_A)} ${pick(COMPANY_B)}`;
    if (used.has(name)) continue;
    used.add(name);
    const roll = random();
    const plan = roll < 0.5 ? "starter" : roll < 0.85 ? "team" : "business";
    const seats =
      plan === "starter"
        ? 1 + Math.floor(random() * 5)
        : plan === "team"
          ? 5 + Math.floor(random() * 25)
          : 25 + Math.floor(random() * 200);
    const health = Math.round(35 + random() * 65);
    const daysAgo = Math.floor(random() ** 2 * 45);
    accounts.push({
      id: `acc_${String(accounts.length + 1).padStart(3, "0")}`,
      name,
      plan,
      seats,
      mrr: PLANS[plan].price * (plan === "starter" ? 1 : Math.ceil(seats / 5)),
      health,
      country: pick(COUNTRIES),
      lastActive: new Date(end.getTime() - daysAgo * DAY).toISOString().slice(0, 10),
    });
  }
  return accounts;
}

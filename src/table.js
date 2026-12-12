// Table state: filter, sort, paginate and export. Pure functions.

export const COLUMNS = [
  { key: "name", label: "Account", type: "text" },
  { key: "plan", label: "Plan", type: "text" },
  { key: "seats", label: "Seats", type: "number" },
  { key: "mrr", label: "MRR", type: "number" },
  { key: "health", label: "Health", type: "number" },
  { key: "country", label: "Country", type: "text" },
  { key: "lastActive", label: "Last active", type: "text" },
];

export function filterAccounts(accounts, { query = "", plan = "" } = {}) {
  const q = query.trim().toLowerCase();
  return accounts.filter(
    (a) =>
      (!plan || a.plan === plan) &&
      (!q || a.name.toLowerCase().includes(q) || a.country.toLowerCase().includes(q)),
  );
}

/** Stable sort by one column; ties keep their order, then fall back to name. */
export function sortAccounts(accounts, key, direction = "asc") {
  const column = COLUMNS.find((c) => c.key === key);
  if (!column) return [...accounts];
  const sign = direction === "desc" ? -1 : 1;
  const compare =
    column.type === "number"
      ? (a, b) => a[key] - b[key]
      : (a, b) => String(a[key]).localeCompare(String(b[key]), "en");
  return accounts
    .map((account, index) => ({ account, index }))
    .sort((x, y) => sign * compare(x.account, y.account) || x.index - y.index)
    .map(({ account }) => account);
}

export function paginate(items, page, size) {
  const pages = Math.max(1, Math.ceil(items.length / size));
  const current = Math.min(Math.max(1, page), pages);
  const start = (current - 1) * size;
  return {
    rows: items.slice(start, start + size),
    page: current,
    pages,
    from: items.length ? start + 1 : 0,
    to: Math.min(start + size, items.length),
    total: items.length,
  };
}

/**
 * Quote a CSV cell. Text that a spreadsheet would treat as a formula
 * (= + - @, tab, carriage return) is prefixed with an apostrophe.
 */
export function csvCell(value) {
  let text = String(value ?? "");
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) || text !== text.trim() ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(accounts) {
  const header = COLUMNS.map((c) => csvCell(c.label)).join(",");
  const lines = accounts.map((a) => COLUMNS.map((c) => csvCell(a[c.key])).join(","));
  return [header, ...lines].join("\r\n") + "\r\n";
}

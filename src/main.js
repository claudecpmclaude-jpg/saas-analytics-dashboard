import { barChart, donutChart, lineChart } from "./charts.js";
import { PLANS, generateAccounts, generateDaily } from "./data.js";
import { format, kpis, planShare, splitPeriods, weekly } from "./metrics.js";
import { COLUMNS, filterAccounts, paginate, sortAccounts, toCsv } from "./table.js";

const $ = (selector) => document.querySelector(selector);
const daily = generateDaily();
const accounts = generateAccounts();
const PAGE_SIZE = 10;

// ---- Theme --------------------------------------------------------------

const THEME_KEY = "lumen-theme";
function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  const toggle = $("#theme-toggle");
  toggle.setAttribute("aria-pressed", String(theme === "dark"));
  toggle.querySelector(".label").textContent = theme === "dark" ? "Dark" : "Light";
}
let storedTheme = null;
try {
  storedTheme = localStorage.getItem(THEME_KEY);
} catch {
  // Storage blocked: fall back to the system preference.
}
const prefersDark = window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? true;
applyTheme(storedTheme ?? (prefersDark ? "dark" : "light"));
$("#theme-toggle").addEventListener("click", () => {
  const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  applyTheme(next);
  try {
    localStorage.setItem(THEME_KEY, next);
  } catch {
    // Not persisted; the toggle still works for this visit.
  }
});

// ---- Overview -----------------------------------------------------------

const metric = { key: "mrr" };
const METRICS = {
  mrr: { label: "Monthly recurring revenue", format: (n) => format.usd(n) },
  activeUsers: { label: "Active users", format: (n) => format.int(n) },
  signups: { label: "Signups per day", format: (n) => format.int(n) },
};

let range = 30;

function renderKpis() {
  const cards = kpis(daily, range);
  const defs = [
    ["mrr", "MRR", format.usd],
    ["activeUsers", "Active users", format.int],
    ["signups", "New signups", format.int],
    ["churnRate", "Churn rate", format.pct],
  ];
  for (const [key, , fmt] of defs) {
    const card = cards[key];
    $(`#kpi-${key} .kpi-value`).textContent = fmt(card.value);
    const delta = $(`#kpi-${key} .kpi-delta`);
    delta.textContent = `${format.change(card.change)} vs previous ${range} days`;
    const good =
      card.change === null ? null : card.lowerIsBetter ? card.change < 0 : card.change > 0;
    delta.dataset.trend = good === null || card.change === 0 ? "flat" : good ? "up" : "down";
  }
}

function renderCharts() {
  const { current } = splitPeriods(daily, range);
  const def = METRICS[metric.key];
  $("#trend-title").textContent = def.label;
  lineChart(
    $("#trend-chart"),
    current.map((row) => ({ date: row.date, value: row[metric.key] })),
    {
      label: def.label,
      formatValue: (n) => (metric.key === "mrr" ? `$${format.compact(n)}` : format.compact(n)),
    },
  );
  barChart($("#signups-chart"), weekly(current, "signups"), {
    label: "Signups per week",
    formatValue: format.int,
  });
}

function renderOverview() {
  renderKpis();
  renderCharts();
  $("#range-label").textContent = `Last ${range} days`;
}

$("#range").addEventListener("change", (event) => {
  range = Number(event.target.value);
  renderOverview();
});

$("#metric-tabs").addEventListener("click", (event) => {
  const tab = event.target.closest("[role=tab]");
  if (!tab) return;
  selectMetricTab(tab);
});
$("#metric-tabs").addEventListener("keydown", (event) => {
  const tabs = [...document.querySelectorAll("#metric-tabs [role=tab]")];
  const at = tabs.indexOf(document.activeElement);
  const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
  if (at < 0 || !step) return;
  event.preventDefault();
  const next = tabs[(at + step + tabs.length) % tabs.length];
  next.focus();
  selectMetricTab(next);
});
function selectMetricTab(tab) {
  for (const other of document.querySelectorAll("#metric-tabs [role=tab]")) {
    const selected = other === tab;
    other.setAttribute("aria-selected", String(selected));
    other.tabIndex = selected ? 0 : -1;
  }
  metric.key = tab.dataset.metric;
  renderCharts();
}

donutChart($("#plan-chart"), planShare(accounts), {
  labels: Object.fromEntries(Object.entries(PLANS).map(([k, v]) => [k, v.label])),
  formatValue: format.usd,
});

// ---- Accounts table -----------------------------------------------------

const table = { query: "", plan: "", sort: "mrr", direction: "desc", page: 1 };

function healthClass(score) {
  return score >= 75 ? "good" : score >= 50 ? "ok" : "risk";
}

function cell(text, className) {
  const td = document.createElement("td");
  td.textContent = text;
  if (className) td.className = className;
  return td;
}

function visibleAccounts() {
  return sortAccounts(filterAccounts(accounts, table), table.sort, table.direction);
}

function renderTable() {
  const view = paginate(visibleAccounts(), table.page, PAGE_SIZE);
  table.page = view.page;
  const rows = view.rows.map((a) => {
    const tr = document.createElement("tr");
    const health = cell("", "num");
    const pill = document.createElement("span");
    pill.className = `pill ${healthClass(a.health)}`;
    pill.textContent = String(a.health);
    health.append(pill);
    const name = document.createElement("th");
    name.scope = "row";
    name.textContent = a.name;
    tr.append(
      name,
      cell(PLANS[a.plan].label),
      cell(format.int(a.seats), "num"),
      cell(format.usd(a.mrr), "num"),
      health,
      cell(a.country),
      cell(a.lastActive),
    );
    return tr;
  });
  $("#accounts-body").replaceChildren(...rows);
  $("#no-accounts").hidden = view.total > 0;
  $("#page-info").textContent = view.total
    ? `${view.from}–${view.to} of ${view.total}`
    : "0 accounts";
  $("#prev-page").disabled = view.page <= 1;
  $("#next-page").disabled = view.page >= view.pages;

  for (const th of document.querySelectorAll("#accounts thead th")) {
    const key = th.dataset.key;
    th.setAttribute(
      "aria-sort",
      key === table.sort ? (table.direction === "asc" ? "ascending" : "descending") : "none",
    );
  }
}

// Header buttons for sorting
const headRow = $("#accounts thead tr");
for (const column of COLUMNS) {
  const th = document.createElement("th");
  th.scope = "col";
  th.dataset.key = column.key;
  if (column.type === "number") th.className = "num";
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = column.label;
  button.addEventListener("click", () => {
    if (table.sort === column.key) table.direction = table.direction === "asc" ? "desc" : "asc";
    else {
      table.sort = column.key;
      table.direction = column.type === "number" ? "desc" : "asc";
    }
    renderTable();
  });
  th.append(button);
  headRow.append(th);
}

$("#account-search").addEventListener("input", (event) => {
  table.query = event.target.value;
  table.page = 1;
  renderTable();
});
$("#plan-filter").addEventListener("change", (event) => {
  table.plan = event.target.value;
  table.page = 1;
  renderTable();
});
$("#prev-page").addEventListener("click", () => {
  table.page -= 1;
  renderTable();
});
$("#next-page").addEventListener("click", () => {
  table.page += 1;
  renderTable();
});
$("#export-csv").addEventListener("click", () => {
  const blob = new Blob([toCsv(visibleAccounts())], { type: "text/csv;charset=utf-8" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = "accounts.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
});

// ---- Sidebar ------------------------------------------------------------

$("#menu-toggle").addEventListener("click", () => {
  const open = document.body.classList.toggle("sidebar-open");
  $("#menu-toggle").setAttribute("aria-expanded", String(open));
});

renderOverview();
renderTable();

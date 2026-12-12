# Lumen Analytics (demo dashboard)

**Live demo:** <https://claudecpmclaude-jpg.github.io/saas-analytics-dashboard/>

An analytics dashboard for a **fictional** SaaS product: KPI cards, a trend
chart, weekly signups, revenue by plan and a customer table. Every chart is
drawn by hand in SVG; there is no chart library and no framework.

The data is generated from a seeded random number generator, so it looks
realistic (growth trend, quieter weekends, noise) and is the same on every
load.

## Features

- **KPI cards** for MRR, active users, signups and churn rate, each compared
  with the previous period of the same length. Churn is coloured as good when
  it goes _down_.
- **Date range** of 7, 30 or 90 days that recomputes everything.
- **Line chart** with "nice" axis ticks, area fill, a hover crosshair and
  keyboard reading: focus the chart and use ←, →, Home and End. The chart has
  a text summary for screen readers.
- **Weekly bar chart** (Monday-start weeks) and a **donut** of MRR by plan.
- **Accounts table** with sortable headers (`aria-sort`), search, plan filter,
  pagination and **CSV export** that quotes cells properly and defuses
  spreadsheet formulas (`=`, `+`, `-`, `@`).
- **Dark and light themes** that follow the system setting and remember the
  user's choice; a collapsible sidebar on small screens; a skip link.

## Structure

```
src/data.js      Seeded generator for daily metrics and accounts
src/metrics.js   Periods, KPIs, weekly buckets, axis ticks, scales, formatting
src/table.js     Filter, stable sort, pagination, CSV export
src/charts.js    SVG line, bar and donut charts
src/main.js      Page wiring
test/            Unit tests and jsdom page tests
```

## Run it

```bash
npx serve .
npm install
npm test        # 20 tests
npm run lint    # html-validate and prettier
```

CI runs lint and tests, and deploys to GitHub Pages from `main`.

## Notes

- Lumen, its customers and all numbers are made up.
- Only the Overview and Accounts views exist; the other sidebar entries are
  shown as disabled.
- Tested in jsdom; not yet checked visually across real browsers and devices.

## License

MIT

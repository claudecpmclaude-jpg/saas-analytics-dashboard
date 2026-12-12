import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { csvCell, filterAccounts, paginate, sortAccounts, toCsv } from "../src/table.js";

const accounts = [
  {
    id: "1",
    name: "Blue Harbor",
    plan: "team",
    seats: 10,
    mrr: 198,
    health: 80,
    country: "Brazil",
    lastActive: "2026-11-30",
  },
  {
    id: "2",
    name: "Iron Labs",
    plan: "starter",
    seats: 2,
    mrr: 29,
    health: 40,
    country: "Germany",
    lastActive: "2026-11-01",
  },
  {
    id: "3",
    name: "Clear Pine",
    plan: "team",
    seats: 10,
    mrr: 198,
    health: 60,
    country: "brazil",
    lastActive: "2026-10-12",
  },
];

describe("accounts table", () => {
  it("filters by plan and by name or country, case-insensitively", () => {
    assert.deepEqual(
      filterAccounts(accounts, { plan: "team" }).map((a) => a.id),
      ["1", "3"],
    );
    assert.deepEqual(
      filterAccounts(accounts, { query: "BRAZ" }).map((a) => a.id),
      ["1", "3"],
    );
    assert.deepEqual(filterAccounts(accounts, { query: "labs", plan: "team" }), []);
  });

  it("sorts numbers and text in both directions and keeps ties stable", () => {
    assert.deepEqual(
      sortAccounts(accounts, "mrr", "desc").map((a) => a.id),
      ["1", "3", "2"],
    );
    assert.deepEqual(
      sortAccounts(accounts, "mrr", "asc").map((a) => a.id),
      ["2", "1", "3"],
    );
    assert.deepEqual(
      sortAccounts(accounts, "name").map((a) => a.id),
      ["1", "3", "2"],
    );
    assert.deepEqual(
      sortAccounts(accounts, "nope").map((a) => a.id),
      ["1", "2", "3"],
    );
  });

  it("clamps the page and reports the visible range", () => {
    const items = Array.from({ length: 23 }, (_, i) => i);
    assert.deepEqual(paginate(items, 3, 10), {
      rows: [20, 21, 22],
      page: 3,
      pages: 3,
      from: 21,
      to: 23,
      total: 23,
    });
    assert.equal(paginate(items, 9, 10).page, 3);
    assert.equal(paginate(items, 0, 10).page, 1);
    assert.deepEqual(paginate([], 1, 10), {
      rows: [],
      page: 1,
      pages: 1,
      from: 0,
      to: 0,
      total: 0,
    });
  });

  it("quotes CSV cells and defuses spreadsheet formulas", () => {
    assert.equal(csvCell("plain"), "plain");
    assert.equal(csvCell('say "hi", ok'), '"say ""hi"", ok"');
    assert.equal(csvCell("=HYPERLINK(1)"), "'=HYPERLINK(1)");
    assert.equal(csvCell("@SUM(A1)"), "'@SUM(A1)");
    assert.equal(csvCell(-5), "-5");
    const csv = toCsv([accounts[0]]);
    assert.equal(
      csv,
      "Account,Plan,Seats,MRR,Health,Country,Last active\r\nBlue Harbor,team,10,198,80,Brazil,2026-11-30\r\n",
    );
  });
});

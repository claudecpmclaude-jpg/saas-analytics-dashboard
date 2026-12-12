import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { generateAccounts, generateDaily, rng } from "../src/data.js";
import {
  change,
  format,
  kpis,
  niceTicks,
  planShare,
  scale,
  splitPeriods,
  weekly,
} from "../src/metrics.js";

describe("data", () => {
  it("is deterministic for a seed", () => {
    assert.deepEqual(generateDaily({ seed: 3 }), generateDaily({ seed: 3 }));
    assert.notDeepEqual(generateDaily({ seed: 3 }), generateDaily({ seed: 4 }));
    const r = rng(1);
    for (let i = 0; i < 1000; i++) {
      const v = r();
      assert.ok(v >= 0 && v < 1);
    }
  });

  it("produces consecutive days ending on the given date, and unique accounts", () => {
    const rows = generateDaily({ days: 10, end: new Date(2026, 2, 3) });
    assert.equal(rows.length, 10);
    assert.equal(rows.at(-1).date, "2026-03-03");
    assert.equal(rows[0].date, "2026-02-22");
    const accounts = generateAccounts();
    assert.equal(new Set(accounts.map((a) => a.name)).size, accounts.length);
    assert.ok(accounts.every((a) => a.mrr > 0 && a.health >= 35 && a.health <= 100));
  });
});

describe("metrics", () => {
  const rows = Array.from({ length: 6 }, (_, i) => ({
    date: `2026-01-0${i + 1}`,
    signups: i + 1,
    activeUsers: 100 + i * 10,
    mrr: 1000 + i * 100,
    churned: i % 2,
  }));

  it("splits the current and previous periods", () => {
    const { current, previous } = splitPeriods(rows, 3);
    assert.deepEqual(
      current.map((r) => r.signups),
      [4, 5, 6],
    );
    assert.deepEqual(
      previous.map((r) => r.signups),
      [1, 2, 3],
    );
  });

  it("sums counts, takes the last level and compares periods", () => {
    const k = kpis(rows, 3);
    assert.equal(k.signups.value, 15);
    assert.equal(k.signups.change, (15 - 6) / 6);
    assert.equal(k.mrr.value, 1500);
    assert.equal(k.mrr.change, (1500 - 1200) / 1200);
    assert.equal(k.churnRate.lowerIsBetter, true);
  });

  it("reports no change when there is no full previous period", () => {
    assert.equal(kpis(rows, 4).signups.change, null);
    assert.equal(change(5, 0), null);
  });

  it("groups days into Monday-start weeks", () => {
    // 2026-01-01 is a Thursday.
    const weeks = weekly(rows, "signups");
    assert.deepEqual(weeks, [
      { week: "2025-12-29", value: 1 + 2 + 3 + 4 },
      { week: "2026-01-05", value: 5 + 6 },
    ]);
  });

  it("picks round axis ticks that cover the data", () => {
    assert.deepEqual(niceTicks(0, 97, 5), [0, 25, 50, 75, 100]);
    assert.deepEqual(niceTicks(41_230, 58_900, 5), [40000, 45000, 50000, 55000, 60000]);
    const flat = niceTicks(3, 3, 3);
    assert.ok(flat[0] < 3 && flat.at(-1) > 3);
    const ticks = niceTicks(0.013, 0.071, 4);
    assert.ok(ticks[0] <= 0.013 && ticks.at(-1) >= 0.071);
  });

  it("maps values linearly, including flipped ranges", () => {
    const y = scale([0, 100], [200, 0]);
    assert.equal(y(0), 200);
    assert.equal(y(25), 150);
    assert.equal(scale([5, 5], [0, 10])(5), 5);
  });

  it("splits MRR by plan, largest first, shares summing to 1", () => {
    const share = planShare([
      { plan: "team", mrr: 300 },
      { plan: "starter", mrr: 100 },
      { plan: "team", mrr: 100 },
    ]);
    assert.deepEqual(
      share.map((s) => s.plan),
      ["team", "starter"],
    );
    assert.equal(share[0].share, 0.8);
  });

  it("formats changes with a sign", () => {
    assert.equal(format.change(0.123), "+12.3%");
    assert.equal(format.change(-0.05), "−5%");
    assert.equal(format.change(null), "no data");
  });
});

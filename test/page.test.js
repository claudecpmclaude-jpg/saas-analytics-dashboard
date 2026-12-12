import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import { loadPage } from "./dom.js";

describe("dashboard page", () => {
  let window;
  let document;
  const $ = (s) => document.querySelector(s);
  const rowsShown = () => document.querySelectorAll("#accounts-body tr").length;

  before(async () => {
    window = loadPage();
    document = window.document;
    window.matchMedia = () => ({ matches: false });
    globalThis.matchMedia = window.matchMedia;
    await import("../src/main.js");
  });

  it("fills the KPI cards and the charts", () => {
    for (const id of ["mrr", "activeUsers", "signups", "churnRate"]) {
      assert.notEqual($(`#kpi-${id} .kpi-value`).textContent, "–", id);
    }
    assert.ok($("#trend-chart svg .line").getAttribute("d").startsWith("M"));
    assert.ok(document.querySelectorAll("#signups-chart .bar").length >= 4);
    assert.equal(document.querySelectorAll("#plan-chart .legend li").length, 3);
  });

  it("follows the system theme and toggles it", () => {
    assert.equal(document.documentElement.dataset.theme, "light");
    $("#theme-toggle").click();
    assert.equal(document.documentElement.dataset.theme, "dark");
    assert.equal(window.localStorage.getItem("lumen-theme"), "dark");
  });

  it("changes the range and the chart metric", () => {
    const range = $("#range");
    range.value = "7";
    range.dispatchEvent(new window.Event("change"));
    assert.match($("#kpi-signups .kpi-delta").textContent, /previous 7 days/);
    const tab = $('[data-metric="activeUsers"]');
    tab.click();
    assert.equal(tab.getAttribute("aria-selected"), "true");
    assert.equal($("#trend-title").textContent, "Active users");
  });

  it("reads the chart with the keyboard", () => {
    const svg = $("#trend-chart svg");
    svg.dispatchEvent(new window.FocusEvent("focus"));
    const tooltip = $("#trend-chart .tooltip");
    assert.equal(tooltip.hidden, false);
    const last = tooltip.textContent;
    svg.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Home" }));
    assert.notEqual(tooltip.textContent, last);
  });

  it("sorts, searches and pages the accounts table", () => {
    assert.equal(rowsShown(), 10);
    const mrrHeader = $('th[data-key="mrr"]');
    assert.equal(mrrHeader.getAttribute("aria-sort"), "descending");
    mrrHeader.querySelector("button").click();
    assert.equal(mrrHeader.getAttribute("aria-sort"), "ascending");
    $("#next-page").click();
    assert.match($("#page-info").textContent, /^11–20 of/);

    const search = $("#account-search");
    search.value = "zzz-no-match";
    search.dispatchEvent(new window.Event("input"));
    assert.equal(rowsShown(), 0);
    assert.equal($("#no-accounts").hidden, false);
    assert.equal($("#next-page").disabled, true);
  });
});

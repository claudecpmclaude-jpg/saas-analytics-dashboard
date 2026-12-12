// Loads index.html into jsdom and exposes its window as the global scope, so the
// page's own ES modules can be imported and run against it.
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";

export function loadPage(url = "http://localhost/") {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const dom = new JSDOM(html, { url, pretendToBeVisual: true });
  const { window } = dom;
  // jsdom does not implement <dialog> methods.
  window.HTMLDialogElement.prototype.showModal ??= function () {
    this.open = true;
  };
  window.HTMLDialogElement.prototype.close ??= function () {
    this.open = false;
  };
  for (const key of [
    "window",
    "document",
    "FormData",
    "Option",
    "HTMLElement",
    "localStorage",
    "Event",
    "CustomEvent",
    "KeyboardEvent",
    "matchMedia",
  ]) {
    if (key in window || key === "window") {
      Object.defineProperty(globalThis, key, {
        value: key === "window" ? window : window[key],
        configurable: true,
        writable: true,
      });
    }
  }
  return window;
}

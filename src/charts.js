// Small SVG chart builders. No chart library: each chart is a few dozen SVG nodes.
import { niceTicks, scale } from "./metrics.js";

const NS = "http://www.w3.org/2000/svg";

function svgEl(tag, attrs = {}, text) {
  const node = document.createElementNS(NS, tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
  if (text !== undefined) node.textContent = text;
  return node;
}

const shortDate = (iso) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });

/**
 * Line chart with area fill, grid, a crosshair tooltip on hover, and arrow-key
 * navigation when the chart has focus.
 */
export function lineChart(container, points, { label, formatValue, width = 720, height = 280 }) {
  const margin = { top: 16, right: 16, bottom: 28, left: 56 };
  const values = points.map((p) => p.value);
  const ticks = niceTicks(Math.min(...values), Math.max(...values), 5);
  const x = scale([0, points.length - 1], [margin.left, width - margin.right]);
  const y = scale([ticks[0], ticks[ticks.length - 1]], [height - margin.bottom, margin.top]);

  const svg = svgEl("svg", {
    viewBox: `0 0 ${width} ${height}`,
    class: "chart line-chart",
    role: "img",
    tabindex: 0,
    "aria-label": `${label}: from ${formatValue(values[0])} on ${shortDate(points[0].date)} to ${formatValue(values[values.length - 1])} on ${shortDate(points[points.length - 1].date)}. Use the arrow keys to read each day.`,
  });

  for (const tick of ticks) {
    svg.append(
      svgEl("line", {
        x1: margin.left,
        x2: width - margin.right,
        y1: y(tick),
        y2: y(tick),
        class: "grid",
      }),
    );
    svg.append(
      svgEl(
        "text",
        { x: margin.left - 8, y: y(tick) + 4, class: "axis", "text-anchor": "end" },
        formatValue(tick),
      ),
    );
  }
  const labelEvery = Math.max(1, Math.ceil(points.length / 6));
  points.forEach((p, i) => {
    if (i % labelEvery === 0 || i === points.length - 1) {
      svg.append(
        svgEl(
          "text",
          { x: x(i), y: height - 8, class: "axis", "text-anchor": "middle" },
          shortDate(p.date),
        ),
      );
    }
  });

  const line = points
    .map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`)
    .join("");
  const area = `${line}L${x(points.length - 1).toFixed(1)},${y(ticks[0])}L${x(0).toFixed(1)},${y(ticks[0])}Z`;
  svg.append(svgEl("path", { d: area, class: "area" }));
  svg.append(svgEl("path", { d: line, class: "line" }));

  const cursor = svgEl("g", { class: "cursor", visibility: "hidden" });
  const cursorLine = svgEl("line", { y1: margin.top, y2: height - margin.bottom });
  const dot = svgEl("circle", { r: 5 });
  cursor.append(cursorLine, dot);
  svg.append(cursor);

  const tooltip = document.createElement("div");
  tooltip.className = "tooltip";
  tooltip.hidden = true;
  tooltip.setAttribute("aria-live", "polite");

  let index = points.length - 1;
  function show(i) {
    index = Math.min(Math.max(i, 0), points.length - 1);
    const p = points[index];
    cursor.setAttribute("visibility", "visible");
    cursorLine.setAttribute("x1", x(index));
    cursorLine.setAttribute("x2", x(index));
    dot.setAttribute("cx", x(index));
    dot.setAttribute("cy", y(p.value));
    tooltip.hidden = false;
    tooltip.textContent = `${shortDate(p.date)} · ${formatValue(p.value)}`;
    tooltip.style.left = `${(x(index) / width) * 100}%`;
    tooltip.style.top = `${(y(p.value) / height) * 100}%`;
  }
  function hide() {
    cursor.setAttribute("visibility", "hidden");
    tooltip.hidden = true;
  }

  svg.addEventListener("pointermove", (event) => {
    const box = svg.getBoundingClientRect();
    if (!box.width) return;
    const svgX = ((event.clientX - box.left) / box.width) * width;
    show(
      Math.round(
        ((svgX - margin.left) / (width - margin.left - margin.right)) * (points.length - 1),
      ),
    );
  });
  svg.addEventListener("pointerleave", hide);
  svg.addEventListener("focus", () => show(index));
  svg.addEventListener("blur", hide);
  svg.addEventListener("keydown", (event) => {
    const moves = { ArrowLeft: -1, ArrowRight: 1, Home: -Infinity, End: Infinity };
    if (!(event.key in moves)) return;
    event.preventDefault();
    const step = moves[event.key];
    show(Number.isFinite(step) ? index + step : step < 0 ? 0 : points.length - 1);
  });

  container.replaceChildren(svg, tooltip);
  return {
    show,
    hide,
    get index() {
      return index;
    },
  };
}

/** Vertical bar chart for weekly totals. */
export function barChart(container, bars, { label, formatValue, width = 720, height = 240 }) {
  const margin = { top: 12, right: 12, bottom: 28, left: 44 };
  const ticks = niceTicks(0, Math.max(...bars.map((b) => b.value)), 4);
  const y = scale([0, ticks[ticks.length - 1]], [height - margin.bottom, margin.top]);
  const slot = (width - margin.left - margin.right) / bars.length;
  const svg = svgEl("svg", {
    viewBox: `0 0 ${width} ${height}`,
    class: "chart bar-chart",
    role: "img",
    "aria-label": `${label}: ${bars.length} weeks, highest ${formatValue(Math.max(...bars.map((b) => b.value)))}.`,
  });
  for (const tick of ticks) {
    svg.append(
      svgEl("line", {
        x1: margin.left,
        x2: width - margin.right,
        y1: y(tick),
        y2: y(tick),
        class: "grid",
      }),
    );
    svg.append(
      svgEl(
        "text",
        { x: margin.left - 8, y: y(tick) + 4, class: "axis", "text-anchor": "end" },
        formatValue(tick),
      ),
    );
  }
  const labelEvery = Math.max(1, Math.ceil(bars.length / 8));
  bars.forEach((bar, i) => {
    const barWidth = Math.max(slot * 0.62, 2);
    const left = margin.left + i * slot + (slot - barWidth) / 2;
    const rect = svgEl("rect", {
      x: left.toFixed(1),
      y: y(bar.value).toFixed(1),
      width: barWidth.toFixed(1),
      height: (y(0) - y(bar.value)).toFixed(1),
      rx: 4,
      class: "bar",
    });
    rect.append(svgEl("title", {}, `Week of ${shortDate(bar.week)}: ${formatValue(bar.value)}`));
    svg.append(rect);
    if (i % labelEvery === 0) {
      svg.append(
        svgEl(
          "text",
          { x: left + barWidth / 2, y: height - 8, class: "axis", "text-anchor": "middle" },
          shortDate(bar.week),
        ),
      );
    }
  });
  container.replaceChildren(svg);
}

/** Donut chart with a legend list. */
export function donutChart(container, slices, { labels, formatValue }) {
  const size = 200;
  const radius = 80;
  const stroke = 28;
  const circumference = 2 * Math.PI * radius;
  const svg = svgEl("svg", {
    viewBox: `0 0 ${size} ${size}`,
    class: "chart donut",
    "aria-hidden": "true",
  });
  svg.append(
    svgEl("circle", {
      cx: size / 2,
      cy: size / 2,
      r: radius,
      class: "donut-track",
      "stroke-width": stroke,
      fill: "none",
    }),
  );
  let offset = 0;
  slices.forEach((slice, i) => {
    const length = slice.share * circumference;
    svg.append(
      svgEl("circle", {
        cx: size / 2,
        cy: size / 2,
        r: radius,
        fill: "none",
        "stroke-width": stroke,
        class: `donut-slice s${i}`,
        "stroke-dasharray": `${Math.max(length - 2, 0)} ${circumference}`,
        "stroke-dashoffset": -offset,
        transform: `rotate(-90 ${size / 2} ${size / 2})`,
      }),
    );
    offset += length;
  });
  const legend = document.createElement("ul");
  legend.className = "legend";
  slices.forEach((slice, i) => {
    const item = document.createElement("li");
    const swatch = document.createElement("span");
    swatch.className = `swatch s${i}`;
    const name = document.createElement("span");
    name.textContent = labels[slice.plan];
    const value = document.createElement("strong");
    value.textContent = `${formatValue(slice.mrr)} · ${Math.round(slice.share * 100)}%`;
    item.append(swatch, name, value);
    legend.append(item);
  });
  container.replaceChildren(svg, legend);
}

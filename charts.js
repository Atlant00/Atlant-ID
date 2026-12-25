const SVG_NS = "http://www.w3.org/2000/svg";
const SERIES_PALETTE = ["#E8EEF5", "rgba(232, 238, 245, 0.68)", "#4E9E77", "#B59A5B", "#B85D66", "rgba(232, 238, 245, 0.36)"];

function svgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
}

export function renderSparkline({ points = [], width = 240, height = 64, stroke = "var(--atl-accent)" } = {}) {
  const svg = svgEl("svg", { viewBox: `0 0 ${width} ${height}`, width: "100%", height, role: "img", "aria-label": "График динамики" });
  if (!points.length) return svg;
  const pad = 6;
  const min = Math.min(...points), max = Math.max(...points), span = max - min || 1;
  const stepX = points.length > 1 ? (width - pad * 2) / (points.length - 1) : 0;
  const coords = points.map((val, i) => [pad + i * stepX, height - pad - ((val - min) / span) * (height - pad * 2)]);
  const lineD = coords.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const areaD = `${lineD} L${coords[coords.length - 1][0].toFixed(1)},${height} L${coords[0][0].toFixed(1)},${height} Z`;
  const gradId = `atl-spk-${Math.random().toString(36).slice(2, 8)}`;
  const defs = svgEl("defs");
  const grad = svgEl("linearGradient", { id: gradId, x1: "0", y1: "0", x2: "0", y2: "1" });
  grad.append(svgEl("stop", { offset: "0%", "stop-color": "#E8EEF5", "stop-opacity": "0.26" }), svgEl("stop", { offset: "100%", "stop-color": "#E8EEF5", "stop-opacity": "0" }));
  defs.appendChild(grad);
  svg.append(defs, svgEl("path", { d: areaD, fill: `url(#${gradId})` }), svgEl("path", { d: lineD, fill: "none", stroke, "stroke-width": 2, "stroke-linecap": "round", "stroke-linejoin": "round" }));
  const [lastX, lastY] = coords[coords.length - 1];
  svg.appendChild(svgEl("circle", { cx: lastX, cy: lastY, r: 3.5, fill: "#FFFFFF" }));
  return svg;
}

export function renderDonutChart({ segments = [], size = 152, strokeWidth = 18, centerLabel = "", centerValue = "" } = {}) {
  const wrap = document.createElement("div");
  wrap.style.cssText = "display:flex;align-items:center;gap:16px;flex-wrap:wrap;";
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const total = segments.reduce((sum, s) => sum + Math.max(0, Number(s.value) || 0), 0);
  const chartBox = document.createElement("div");
  chartBox.style.cssText = `position:relative;width:${size}px;height:${size}px;flex-shrink:0;`;
  const svg = svgEl("svg", { viewBox: `0 0 ${size} ${size}`, width: size, height: size });
  svg.style.transform = "rotate(-90deg)";
  svg.appendChild(svgEl("circle", { cx: size / 2, cy: size / 2, r: radius, fill: "none", stroke: "rgba(255,255,255,0.08)", "stroke-width": strokeWidth }));
  let offset = 0;
  segments.forEach((seg, idx) => {
    const val = Math.max(0, Number(seg.value) || 0);
    if (!total || !val) return;
    const len = (val / total) * circumference;
    svg.appendChild(svgEl("circle", { cx: size / 2, cy: size / 2, r: radius, fill: "none", stroke: seg.color || SERIES_PALETTE[idx % SERIES_PALETTE.length], "stroke-width": strokeWidth, "stroke-dasharray": `${len} ${circumference - len}`, "stroke-dashoffset": -offset }));
    offset += len;
  });
  chartBox.appendChild(svg);
  if (centerLabel || centerValue) {
    const center = document.createElement("div");
    center.style.cssText = "position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:12px;";
    if (centerLabel) center.appendChild(Object.assign(document.createElement("span"), { textContent: centerLabel, style: "font-size:0.6875rem;color:var(--atl-text-tertiary);" }));
    if (centerValue) center.appendChild(Object.assign(document.createElement("span"), { className: "atl-tabular", textContent: centerValue, style: "font-size:0.9375rem;font-weight:600;" }));
    chartBox.appendChild(center);
  }
  const legend = document.createElement("div");
  legend.style.cssText = "display:flex;flex-direction:column;gap:8px;flex:1;min-width:120px;";
  segments.forEach((seg, idx) => {
    const row = document.createElement("div");
    row.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:0.75rem;";
    const left = document.createElement("span");
    left.style.cssText = "display:inline-flex;align-items:center;gap:6px;color:var(--atl-text-secondary);";
    const dot = document.createElement("span");
    dot.style.cssText = `width:8px;height:8px;border-radius:999px;background:${seg.color || SERIES_PALETTE[idx % SERIES_PALETTE.length]};`;
    left.append(dot, document.createTextNode(seg.label || ""));
    const pct = total > 0 ? Math.round((Math.max(0, Number(seg.value) || 0) / total) * 100) : 0;
    const right = Object.assign(document.createElement("span"), { className: "atl-tabular", textContent: `${pct}%`, style: "color:var(--atl-text-primary);" });
    row.append(left, right);
    legend.appendChild(row);
  });
  wrap.append(chartBox, legend);
  return wrap;
}

export function renderBarChart({ bars = [], height = 132 } = {}) {
  const root = document.createElement("div");
  root.style.cssText = `display:grid;grid-template-columns:repeat(${Math.max(1, bars.length)},minmax(0,1fr));align-items:end;gap:8px;height:${height}px;padding-top:12px;`;
  const max = Math.max(1, ...bars.map((b) => Math.max(0, Number(b.value) || 0)));
  bars.forEach((bar) => {
    const col = document.createElement("div");
    col.style.cssText = "display:flex;flex-direction:column;align-items:center;gap:6px;height:100%;justify-content:flex-end;";
    const pct = Math.max(4, Math.round((Math.max(0, Number(bar.value) || 0) / max) * 100));
    const track = document.createElement("div");
    track.style.cssText = "width:100%;max-width:24px;flex:1;display:flex;align-items:flex-end;background:rgba(255,255,255,0.05);border-radius:999px;overflow:hidden;";
    const fill = document.createElement("div");
    fill.style.cssText = `width:100%;height:${pct}%;border-radius:999px;background:${bar.active ? "linear-gradient(180deg,#FFFFFF,rgba(232,238,245,0.55))" : "rgba(232,238,245,0.34)"};`;
    track.appendChild(fill);
    const lbl = Object.assign(document.createElement("span"), { textContent: bar.label || "", style: "font-size:0.6875rem;color:var(--atl-text-tertiary);" });
    col.append(track, lbl);
    root.appendChild(col);
  });
  return root;
}

export function renderFunnelChart({ stages = [] } = {}) {
  const root = document.createElement("div");
  root.style.cssText = "display:flex;flex-direction:column;gap:10px;";
  const max = Math.max(1, ...stages.map((s) => Math.max(0, Number(s.count) || 0)));
  stages.forEach((stage, idx) => {
    const row = document.createElement("div");
    row.style.cssText = "display:flex;flex-direction:column;gap:5px;";
    const head = document.createElement("div");
    head.style.cssText = "display:flex;justify-content:space-between;align-items:center;font-size:0.8125rem;";
    head.append(
      Object.assign(document.createElement("span"), { textContent: stage.label || "", style: "color:var(--atl-text-primary);" }),
      Object.assign(document.createElement("span"), { className: "atl-tabular", textContent: stage.meta ? `${stage.count} · ${stage.meta}` : String(stage.count ?? 0), style: "font-size:0.75rem;color:var(--atl-text-secondary);" })
    );
    const barTrack = document.createElement("div");
    barTrack.className = "atl-progress-bar";
    barTrack.style.height = "8px";
    const fill = document.createElement("div");
    fill.className = "atl-progress-bar__fill";
    fill.style.width = `${Math.max(6, Math.round((Math.max(0, Number(stage.count) || 0) / max) * 100))}%`;
    fill.style.opacity = String(Math.max(0.35, 1 - idx * 0.14));
    barTrack.appendChild(fill);
    row.append(head, barTrack);
    root.appendChild(row);
  });
  return root;
}

export function createChart({ type = "sparkline", ...options } = {}) {
  if (type === "donut") return renderDonutChart(options);
  if (type === "bar") return renderBarChart(options);
  if (type === "funnel") return renderFunnelChart(options);
  return renderSparkline(options);
}

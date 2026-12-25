import { sanitizeUrl } from "../core/sanitize.js";
import { createIcon } from "./icons.js";

export function createButton({ label = "", variant = "primary", size = "md", block = false, icon = null, type = "button", disabled = false, onClick = null } = {}) {
  const btn = document.createElement("button");
  btn.type = type;
  btn.disabled = disabled;
  btn.className = ["atl-btn", `atl-btn--${variant}`, size === "sm" ? "atl-btn--sm" : "", block ? "atl-btn--block" : ""].filter(Boolean).join(" ");
  if (icon) btn.appendChild(typeof icon === "string" ? createIcon(icon, { size: 17 }) : icon);
  if (label) {
    const span = document.createElement("span");
    span.textContent = label;
    btn.appendChild(span);
  }
  if (onClick) btn.addEventListener("click", onClick);
  return btn;
}

export function createIconButton({ icon, ariaLabel, size = "md", disabled = false, onClick = null } = {}) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.disabled = disabled;
  btn.className = `atl-icon-btn ${size === "sm" ? "atl-icon-btn--sm" : ""}`.trim();
  btn.setAttribute("aria-label", ariaLabel || icon || "Действие");
  btn.appendChild(typeof icon === "string" ? createIcon(icon, { size: size === "sm" ? 16 : 20 }) : icon);
  if (onClick) btn.addEventListener("click", onClick);
  return btn;
}

export function createGlassCard({ variant = "default", semantic = "", interactive = false, tag = "div", content = null } = {}) {
  const el = document.createElement(tag);
  const classes = ["atl-glass", variant === "hero" ? "atl-card--hero" : "atl-card"];
  if (variant === "hero") classes.push("atl-glass--hero");
  if (variant === "elevated") classes.push("atl-glass--elevated");
  if (semantic) classes.push(`atl-glass--${semantic}`);
  if (interactive) classes.push("atl-glass--interactive");
  el.className = classes.join(" ");
  if (typeof content === "string") el.textContent = content;
  else if (content instanceof Node) el.appendChild(content);
  else if (Array.isArray(content)) content.forEach((n) => n instanceof Node && el.appendChild(n));
  return el;
}

export function createListItem({ title, meta = "", icon = null, trailing = null, chevron = false, onClick = null } = {}) {
  const el = document.createElement(onClick ? "button" : "div");
  if (onClick) el.type = "button";
  el.className = `atl-glass ${onClick ? "atl-glass--interactive " : ""}atl-list-item`;
  if (icon) {
    const iconBox = document.createElement("span");
    iconBox.className = "atl-list-item__icon";
    iconBox.appendChild(typeof icon === "string" ? createIcon(icon, { size: 19 }) : icon);
    el.appendChild(iconBox);
  }
  const body = document.createElement("div");
  body.className = "atl-list-item__body";
  const titleEl = document.createElement("span");
  titleEl.className = "atl-list-item__title";
  titleEl.textContent = String(title ?? "");
  body.appendChild(titleEl);
  if (meta) {
    const metaEl = document.createElement("span");
    metaEl.className = "atl-list-item__meta";
    metaEl.textContent = String(meta);
    body.appendChild(metaEl);
  }
  el.appendChild(body);
  if (trailing || chevron) {
    const trail = document.createElement("div");
    trail.className = "atl-list-item__trail";
    if (typeof trailing === "string") {
      const span = document.createElement("span");
      span.className = "atl-tabular";
      span.textContent = trailing;
      trail.appendChild(span);
    } else if (trailing instanceof Node) trail.appendChild(trailing);
    if (chevron) trail.appendChild(createIcon("chevron-right", { size: 16 }));
    el.appendChild(trail);
  }
  if (onClick) el.addEventListener("click", onClick);
  return el;
}

export function createSegmentedControl({ options = [], value = null, onChange = null } = {}) {
  const root = document.createElement("div");
  root.className = "atl-segmented";
  root.setAttribute("role", "tablist");
  root.style.setProperty("--atl-seg-count", String(Math.max(1, options.length)));
  const indicator = document.createElement("div");
  indicator.className = "atl-segmented__indicator";
  indicator.setAttribute("aria-hidden", "true");
  root.appendChild(indicator);
  let currentIdx = Math.max(0, options.findIndex((o) => o.value === value));
  const buttons = [];

  const selectIndex = (idx, emit = true) => {
    if (idx < 0 || idx >= options.length) return;
    currentIdx = idx;
    root.style.setProperty("--atl-seg-index", String(idx));
    buttons.forEach((b, i) => { b.setAttribute("aria-selected", i === idx ? "true" : "false"); b.tabIndex = i === idx ? 0 : -1; });
    if (emit) onChange?.(options[idx].value, options[idx], idx);
  };

  options.forEach((opt, idx) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "atl-segmented__btn";
    btn.setAttribute("role", "tab");
    btn.textContent = opt.label;
    btn.addEventListener("click", () => selectIndex(idx, true));
    buttons.push(btn);
    root.appendChild(btn);
  });
  selectIndex(currentIdx, false);

  return {
    element: root,
    setValue(val) { const idx = options.findIndex((o) => o.value === val); if (idx >= 0) selectIndex(idx, false); },
    getValue: () => options[currentIdx]?.value
  };
}

export function createProgressBar({ value = 0, max = 100, ariaLabel = "Прогресс" } = {}) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  const track = document.createElement("div");
  track.className = "atl-progress-bar";
  track.setAttribute("role", "progressbar");
  track.setAttribute("aria-label", ariaLabel);
  track.setAttribute("aria-valuemin", "0");
  track.setAttribute("aria-valuemax", String(max));
  track.setAttribute("aria-valuenow", String(value));
  const fill = document.createElement("div");
  fill.className = "atl-progress-bar__fill";
  fill.style.width = `${pct.toFixed(1)}%`;
  track.appendChild(fill);
  return {
    element: track,
    update(nextVal, nextMax = max) {
      const nextPct = nextMax > 0 ? Math.max(0, Math.min(100, (nextVal / nextMax) * 100)) : 0;
      track.setAttribute("aria-valuenow", String(nextVal));
      fill.style.width = `${nextPct.toFixed(1)}%`;
    }
  };
}

export function createProgressRing({ value = 0, max = 100, size = 56, strokeWidth = 5, label = null, tone = "accent" } = {}) {
  const toneMap = {
    accent: "var(--atl-accent)",
    income: "var(--atl-semantic-income)",
    expense: "var(--atl-semantic-expense)",
    savings: "var(--atl-semantic-savings)"
  };
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const ratio = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
  const wrap = document.createElement("div");
  wrap.className = "atl-ring";
  wrap.style.width = `${size}px`;
  wrap.style.height = `${size}px`;

  const svgNS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(svgNS, "svg");
  svg.setAttribute("class", "atl-ring__svg");
  svg.setAttribute("width", String(size));
  svg.setAttribute("height", String(size));
  svg.setAttribute("viewBox", `0 0 ${size} ${size}`);

  const track = document.createElementNS(svgNS, "circle");
  track.setAttribute("class", "atl-ring__track");
  track.setAttribute("cx", String(size / 2));
  track.setAttribute("cy", String(size / 2));
  track.setAttribute("r", String(radius));
  track.setAttribute("stroke-width", String(strokeWidth));

  const arc = document.createElementNS(svgNS, "circle");
  arc.setAttribute("class", "atl-ring__value");
  arc.setAttribute("cx", String(size / 2));
  arc.setAttribute("cy", String(size / 2));
  arc.setAttribute("r", String(radius));
  arc.setAttribute("stroke-width", String(strokeWidth));
  arc.setAttribute("stroke-dasharray", String(circumference));
  arc.setAttribute("stroke-dashoffset", String(circumference * (1 - ratio)));
  arc.style.stroke = toneMap[tone] || toneMap.accent;

  svg.append(track, arc);
  wrap.appendChild(svg);

  const labelEl = document.createElement("span");
  labelEl.className = "atl-ring__label";
  if (label !== null) { labelEl.textContent = String(label); wrap.appendChild(labelEl); }

  return {
    element: wrap,
    update(nextVal, nextMax = max, nextLabel = undefined) {
      const r = nextMax > 0 ? Math.max(0, Math.min(1, nextVal / nextMax)) : 0;
      arc.setAttribute("stroke-dashoffset", String(circumference * (1 - r)));
      if (nextLabel !== undefined) {
        labelEl.textContent = String(nextLabel);
        if (!labelEl.parentNode) wrap.appendChild(labelEl);
      }
    }
  };
}

export function createSearchBar({ placeholder = "Поиск…", value = "", onInput = null } = {}) {
  const wrap = document.createElement("div");
  wrap.className = "atl-input-wrap atl-input-wrap--pill";
  const prefix = document.createElement("span");
  prefix.className = "atl-input-wrap__prefix";
  prefix.appendChild(createIcon("search", { size: 17 }));
  const input = document.createElement("input");
  input.type = "search";
  input.className = "atl-input";
  input.placeholder = placeholder;
  input.value = value;
  input.setAttribute("aria-label", placeholder);
  const clearBtn = document.createElement("button");
  clearBtn.type = "button";
  clearBtn.className = "atl-input-wrap__action";
  clearBtn.style.display = value ? "inline-flex" : "none";
  clearBtn.setAttribute("aria-label", "Очистить поиск");
  clearBtn.appendChild(createIcon("close", { size: 15 }));
  const syncClear = () => { clearBtn.style.display = input.value ? "inline-flex" : "none"; };
  input.addEventListener("input", () => { syncClear(); onInput?.(input.value); });
  clearBtn.addEventListener("click", () => { input.value = ""; syncClear(); onInput?.(""); input.focus(); });
  wrap.append(prefix, input, clearBtn);
  return { element: wrap, input };
}

export function createFilter({ items = [], selected = [], multiple = false, onChange = null } = {}) {
  const row = document.createElement("div");
  row.className = "atl-filter-row";
  row.setAttribute("role", "group");
  const activeSet = new Set(Array.isArray(selected) ? selected : [selected].filter(Boolean));
  const chips = new Map();
  const renderState = () => { for (const [val, btn] of chips.entries()) btn.setAttribute("aria-pressed", activeSet.has(val) ? "true" : "false"); };
  items.forEach((item) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "atl-chip";
    btn.textContent = item.label;
    btn.addEventListener("click", () => {
      if (multiple) { if (activeSet.has(item.value)) activeSet.delete(item.value); else activeSet.add(item.value); }
      else { activeSet.clear(); activeSet.add(item.value); }
      renderState();
      onChange?.(multiple ? Array.from(activeSet) : item.value);
    });
    chips.set(item.value, btn);
    row.appendChild(btn);
  });
  renderState();
  return { element: row, getSelected: () => (multiple ? Array.from(activeSet) : Array.from(activeSet)[0] ?? null) };
}

export function createAvatar({ name = "", src = "", size = 56 } = {}) {
  const el = document.createElement("div");
  el.className = "atl-avatar";
  el.style.width = `${size}px`;
  el.style.height = `${size}px`;
  el.style.fontSize = `${Math.max(12, Math.round(size * 0.32))}px`;
  const safeSrc = sanitizeUrl(src, { allowRelative: false });
  if (safeSrc) {
    const img = document.createElement("img");
    img.src = safeSrc;
    img.alt = name || "Аватар";
    el.appendChild(img);
  } else {
    const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
    el.textContent = parts.length >= 2 ? (parts[0][0] + parts[1][0]).toUpperCase() : (parts[0]?.slice(0, 2) || "ID").toUpperCase();
  }
  return el;
}

export function createProfileHeader({ name = "", atlantId = "", avatarSrc = "", syncStatus = "idle" } = {}) {
  const header = document.createElement("div");
  header.style.cssText = "display:flex;align-items:center;gap:14px;";
  header.appendChild(createAvatar({ name, src: avatarSrc, size: 58 }));
  const info = document.createElement("div");
  info.style.cssText = "display:flex;flex-direction:column;gap:3px;min-width:0;";
  const nameEl = document.createElement("div");
  nameEl.style.cssText = "font-size:1.125rem;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;";
  nameEl.textContent = name || "Аккаунт ATLANT";
  const idEl = document.createElement("div");
  idEl.className = "atl-tabular";
  idEl.style.cssText = "font-size:0.75rem;color:var(--atl-text-tertiary);";
  idEl.textContent = atlantId || "—";
  const badge = document.createElement("div");
  badge.className = "atl-sync-badge";
  badge.dataset.status = syncStatus;
  badge.innerHTML = '<span class="atl-sync-badge__dot"></span>';
  const statusText = document.createElement("span");
  statusText.textContent = syncStatus === "synced" ? "Синхронизировано" : "Ожидание";
  badge.appendChild(statusText);
  info.append(nameEl, idEl, badge);
  header.appendChild(info);
  return header;
}

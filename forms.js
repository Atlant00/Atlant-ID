import { createIcon } from "./icons.js";

function wrapField({ label = "", error = "", controlEl }) {
  const field = document.createElement("div");
  field.className = "atl-field";
  if (label) {
    const labelEl = document.createElement("label");
    labelEl.className = "atl-field__label";
    labelEl.textContent = label;
    field.appendChild(labelEl);
  }
  field.appendChild(controlEl);
  const errorEl = document.createElement("span");
  errorEl.className = "atl-field__error";
  errorEl.style.display = error ? "block" : "none";
  errorEl.textContent = error;
  field.appendChild(errorEl);
  return {
    element: field,
    setError(msg) {
      errorEl.textContent = msg || "";
      errorEl.style.display = msg ? "block" : "none";
      controlEl.classList.toggle("atl-input-wrap--error", Boolean(msg));
    }
  };
}

export function createInput({ label = "", type = "text", name = "", value = "", placeholder = "", pill = false, autocomplete = "off", error = "", onInput = null } = {}) {
  const wrap = document.createElement("div");
  wrap.className = `atl-input-wrap ${pill ? "atl-input-wrap--pill" : ""}`.trim();
  const input = document.createElement("input");
  input.className = "atl-input";
  input.type = type;
  input.name = name;
  input.value = value;
  input.placeholder = placeholder;
  input.autocomplete = autocomplete;
  if (onInput) input.addEventListener("input", () => onInput(input.value));
  wrap.appendChild(input);
  const field = wrapField({ label, error, controlEl: wrap });
  return { ...field, input, getValue: () => input.value, setValue: (v) => (input.value = v) };
}

export function createNumericInput({ label = "", name = "", value = "", placeholder = "0", allowDecimal = true, allowNegative = false, suffix = "", error = "", onInput = null } = {}) {
  const wrap = document.createElement("div");
  wrap.className = "atl-input-wrap";
  const input = document.createElement("input");
  input.className = "atl-input atl-tabular";
  input.type = "text";
  input.inputMode = allowDecimal ? "decimal" : "numeric";
  input.name = name;
  input.value = value;
  input.placeholder = placeholder;

  const sanitizeNumeric = (raw) => {
    let str = String(raw).replace(/,/g, ".");
    str = str.replace(allowDecimal ? /[^0-9.-]/g : /[^0-9-]/g, "");
    if (!allowNegative) str = str.replace(/-/g, "");
    else str = str.replace(/(?!^)-/g, "");
    if (allowDecimal) {
      const parts = str.split(".");
      if (parts.length > 2) str = `${parts[0]}.${parts.slice(1).join("")}`;
    }
    return str;
  };

  input.addEventListener("input", () => {
    const cleaned = sanitizeNumeric(input.value);
    if (cleaned !== input.value) input.value = cleaned;
    onInput?.(cleaned);
  });
  wrap.appendChild(input);
  if (suffix) {
    const sfx = document.createElement("span");
    sfx.style.cssText = "padding-right:14px;color:var(--atl-text-tertiary);font-size:0.875rem;flex-shrink:0;";
    sfx.textContent = suffix;
    wrap.appendChild(sfx);
  }
  const field = wrapField({ label, error, controlEl: wrap });
  return { ...field, input, getValue: () => input.value, setValue: (v) => (input.value = sanitizeNumeric(v)) };
}

export function createTextarea({ label = "", name = "", value = "", placeholder = "", rows = 3, error = "", onInput = null } = {}) {
  const wrap = document.createElement("div");
  wrap.className = "atl-input-wrap";
  const textarea = document.createElement("textarea");
  textarea.className = "atl-textarea";
  textarea.name = name;
  textarea.value = value;
  textarea.rows = rows;
  textarea.placeholder = placeholder;
  if (onInput) textarea.addEventListener("input", () => onInput(textarea.value));
  wrap.appendChild(textarea);
  const field = wrapField({ label, error, controlEl: wrap });
  return { ...field, textarea, getValue: () => textarea.value, setValue: (v) => (textarea.value = v) };
}

export function createSelect({ label = "", name = "", options = [], value = "", error = "", onChange = null } = {}) {
  const wrap = document.createElement("div");
  wrap.className = "atl-input-wrap";
  const select = document.createElement("select");
  select.className = "atl-select";
  select.name = name;
  options.forEach((opt) => {
    const optionEl = document.createElement("option");
    optionEl.value = opt.value;
    optionEl.textContent = opt.label;
    if (opt.value === value) optionEl.selected = true;
    select.appendChild(optionEl);
  });
  if (onChange) select.addEventListener("change", () => onChange(select.value));
  const chevron = document.createElement("span");
  chevron.style.cssText = "position:absolute;right:14px;pointer-events:none;color:var(--atl-text-tertiary);display:inline-flex;";
  chevron.appendChild(createIcon("chevron-down", { size: 17 }));
  wrap.append(select, chevron);
  const field = wrapField({ label, error, controlEl: wrap });
  return { ...field, select, getValue: () => select.value, setValue: (v) => (select.value = v) };
}

export function createCheckbox({ label = "", checked = false, onChange = null } = {}) {
  const root = document.createElement("label");
  root.className = "atl-check";
  const input = document.createElement("input");
  input.type = "checkbox";
  input.className = "atl-sr-only atl-check__input";
  input.checked = Boolean(checked);
  const box = document.createElement("span");
  box.className = "atl-check__box";
  box.appendChild(createIcon("check", { size: 14, strokeWidth: 2.4 }));
  const text = document.createElement("span");
  text.style.fontSize = "var(--atl-text-sm)";
  text.textContent = label;
  input.addEventListener("change", () => onChange?.(input.checked));
  root.append(input, box, text);
  return { element: root, input, isChecked: () => input.checked, setChecked: (v) => (input.checked = Boolean(v)) };
}

export function createSwitch({ checked = false, ariaLabel = "Переключатель", onChange = null } = {}) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "atl-switch";
  btn.setAttribute("role", "switch");
  btn.setAttribute("aria-label", ariaLabel);
  btn.setAttribute("aria-checked", checked ? "true" : "false");
  const thumb = document.createElement("span");
  thumb.className = "atl-switch__thumb";
  btn.appendChild(thumb);
  const setChecked = (val, emit = false) => {
    const next = Boolean(val);
    btn.setAttribute("aria-checked", next ? "true" : "false");
    if (emit) onChange?.(next);
  };
  btn.addEventListener("click", () => setChecked(btn.getAttribute("aria-checked") !== "true", true));
  return { element: btn, isChecked: () => btn.getAttribute("aria-checked") === "true", setChecked };
}

export function createStepper({ value = 0, min = -Infinity, max = Infinity, step = 1, format = (v) => String(v), onChange = null } = {}) {
  let current = Math.min(max, Math.max(min, Number(value) || 0));
  const root = document.createElement("div");
  root.className = "atl-stepper";
  const decBtn = document.createElement("button");
  decBtn.type = "button";
  decBtn.className = "atl-icon-btn atl-icon-btn--sm";
  decBtn.setAttribute("aria-label", "Уменьшить");
  decBtn.appendChild(createIcon("minus", { size: 16 }));
  const valEl = document.createElement("span");
  valEl.className = "atl-stepper__value";
  const incBtn = document.createElement("button");
  incBtn.type = "button";
  incBtn.className = "atl-icon-btn atl-icon-btn--sm";
  incBtn.setAttribute("aria-label", "Увеличить");
  incBtn.appendChild(createIcon("plus", { size: 16 }));
  const sync = () => {
    valEl.textContent = format(current);
    decBtn.disabled = current <= min;
    incBtn.disabled = current >= max;
  };
  const apply = (next) => {
    const clamped = Math.min(max, Math.max(min, Number(next.toFixed(6))));
    if (clamped === current) return;
    current = clamped;
    sync();
    onChange?.(current);
  };
  decBtn.addEventListener("click", () => apply(current - step));
  incBtn.addEventListener("click", () => apply(current + step));
  sync();
  root.append(decBtn, valEl, incBtn);
  return { element: root, getValue: () => current, setValue(v) { current = Math.min(max, Math.max(min, Number(v) || 0)); sync(); } };
}

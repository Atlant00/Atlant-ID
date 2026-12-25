import { createIcon } from "./icons.js";
import { createButton, createIconButton } from "./primitives.js";
import { createStepper } from "./forms.js";
import { openBottomSheet } from "./modal-sheet.js";

const WEEKDAYS_RU = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];
const MONTHS_RU = ["Январь", "Февраль", "Март", "Апрель", "Май", "Июнь", "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь"];

function toIsoDate(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
function parseIso(iso) {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return new Date();
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function createCalendar({ selectedDate = toIsoDate(new Date()), markedDates = [], onSelect = null } = {}) {
  const root = document.createElement("div");
  root.className = "atl-glass atl-card";
  root.style.cssText = "display:flex;flex-direction:column;gap:12px;";
  const marked = new Set(markedDates);
  const todayIso = toIsoDate(new Date());
  let selectedIso = selectedDate || todayIso;
  const initDt = parseIso(selectedIso);
  let viewYear = initDt.getFullYear();
  let viewMonth = initDt.getMonth();

  const render = () => {
    root.innerHTML = "";
    const nav = document.createElement("div");
    nav.style.cssText = "display:flex;align-items:center;justify-content:space-between;";
    const prevBtn = createIconButton({ icon: "chevron-left", ariaLabel: "Предыдущий месяц", size: "sm", onClick: () => { viewMonth -= 1; if (viewMonth < 0) { viewMonth = 11; viewYear -= 1; } render(); } });
    const title = Object.assign(document.createElement("div"), { textContent: `${MONTHS_RU[viewMonth]} ${viewYear}`, style: "font-size:0.9375rem;font-weight:600;" });
    const nextBtn = createIconButton({ icon: "chevron-right", ariaLabel: "Следующий месяц", size: "sm", onClick: () => { viewMonth += 1; if (viewMonth > 11) { viewMonth = 0; viewYear += 1; } render(); } });
    nav.append(prevBtn, title, nextBtn);
    root.appendChild(nav);

    const grid = document.createElement("div");
    grid.className = "atl-calendar__grid";
    WEEKDAYS_RU.forEach((wd) => grid.appendChild(Object.assign(document.createElement("div"), { textContent: wd, style: "font-size:0.6875rem;color:var(--atl-text-tertiary);padding-bottom:4px;" })));

    const startOffset = (new Date(viewYear, viewMonth, 1).getDay() + 6) % 7;
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const prevMonthDays = new Date(viewYear, viewMonth, 0).getDate();

    for (let i = startOffset - 1; i >= 0; i -= 1) {
      grid.appendChild(Object.assign(document.createElement("span"), { className: "atl-calendar__day atl-calendar__day--muted", textContent: String(prevMonthDays - i) }));
    }
    for (let day = 1; day <= daysInMonth; day += 1) {
      const iso = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "atl-calendar__day";
      if (iso === todayIso) btn.classList.add("atl-calendar__day--today");
      if (iso === selectedIso) btn.classList.add("atl-calendar__day--selected");
      btn.textContent = String(day);
      if (marked.has(iso)) {
        const dot = document.createElement("span");
        dot.style.cssText = `width:4px;height:4px;border-radius:999px;margin-top:2px;background:${iso === selectedIso ? "var(--atl-accent-ink)" : "var(--atl-accent)"};`;
        btn.appendChild(dot);
      }
      btn.addEventListener("click", () => { selectedIso = iso; render(); onSelect?.(iso); });
      grid.appendChild(btn);
    }
    root.appendChild(grid);
  };
  render();
  return { element: root, getValue: () => selectedIso, setValue(iso) { selectedIso = iso; const d = parseIso(iso); viewYear = d.getFullYear(); viewMonth = d.getMonth(); render(); } };
}

export function createDatePicker({ label = "Дата", value = toIsoDate(new Date()), onChange = null } = {}) {
  let current = value;
  const field = document.createElement("div");
  field.className = "atl-field";
  if (label) field.appendChild(Object.assign(document.createElement("span"), { className: "atl-field__label", textContent: label }));
  const trigger = document.createElement("button");
  trigger.type = "button";
  trigger.className = "atl-input-wrap";
  trigger.style.cssText = "padding:0 14px;justify-content:space-between;";
  const valSpan = Object.assign(document.createElement("span"), { className: "atl-tabular", textContent: current });
  trigger.append(valSpan, createIcon("calendar", { size: 18 }));
  trigger.addEventListener("click", () => {
    const cal = createCalendar({ selectedDate: current, onSelect: (iso) => { current = iso; valSpan.textContent = current; onChange?.(current); sheet.close(); } });
    const sheet = openBottomSheet({ title: label || "Выбор даты", content: cal.element });
  });
  field.appendChild(trigger);
  return { element: field, getValue: () => current };
}

export function createTimePicker({ label = "Время", value = "09:00", stepMinutes = 5, onChange = null } = {}) {
  const [initH, initM] = String(value || "09:00").split(":").map((n) => Number(n) || 0);
  let hours = Math.max(0, Math.min(23, initH));
  let minutes = Math.max(0, Math.min(59, initM));
  const formatTime = () => `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
  const field = document.createElement("div");
  field.className = "atl-field";
  if (label) field.appendChild(Object.assign(document.createElement("span"), { className: "atl-field__label", textContent: label }));
  const trigger = document.createElement("button");
  trigger.type = "button";
  trigger.className = "atl-input-wrap";
  trigger.style.cssText = "padding:0 14px;justify-content:space-between;";
  const valSpan = Object.assign(document.createElement("span"), { className: "atl-tabular", textContent: formatTime() });
  trigger.append(valSpan, createIcon("clock", { size: 18 }));
  trigger.addEventListener("click", () => {
    let draftH = hours, draftM = minutes;
    const body = document.createElement("div");
    body.style.cssText = "display:flex;flex-direction:column;gap:14px;";
    body.append(
      createStepper({ value: draftH, min: 0, max: 23, step: 1, format: (v) => `${String(v).padStart(2, "0")} ч`, onChange: (v) => (draftH = v) }).element,
      createStepper({ value: draftM, min: 0, max: 59, step: stepMinutes, format: (v) => `${String(v).padStart(2, "0")} мин`, onChange: (v) => (draftM = v) }).element
    );
    const footer = createButton({ label: "Применить", variant: "primary", block: true, onClick: () => { hours = draftH; minutes = draftM; valSpan.textContent = formatTime(); onChange?.(formatTime()); sheet.close(); } });
    const sheet = openBottomSheet({ title: label || "Выбор времени", content: body, footer });
  });
  field.appendChild(trigger);
  return { element: field, getValue: () => formatTime() };
}

const monthNames = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
];
const weekDays = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const stateLabels = {
  reserved: "Reservado",
  free: "Livre",
  blocked: "Bloqueado",
  unknown: "Sem dados",
  conflict: "Divergência",
};
const statusLabels = {
  OK: "Confirmada",
  CANCELADA: "Cancelada",
  REPASSADA: "Repassada",
  BLOQUEADO: "Bloqueado",
  "": "Sem status",
};

const elements = {
  generatedAt: document.querySelector("#generated-at"),
  unitFilter: document.querySelector("#unit-filter"),
  monthPicker: document.querySelector("#month-picker"),
  previousMonth: document.querySelector("#previous-month"),
  nextMonth: document.querySelector("#next-month"),
  customPeriodToggle: document.querySelector("#custom-period-toggle"),
  periodDates: document.querySelector("#period-dates"),
  periodStart: document.querySelector("#period-start"),
  periodEnd: document.querySelector("#period-end"),
  calendarFormat: document.querySelector("#calendar-format"),
  summaryReservations: document.querySelector("#summary-reservations"),
  summaryOccupied: document.querySelector("#summary-occupied"),
  summaryFree: document.querySelector("#summary-free"),
  calendarTitle: document.querySelector("#calendar-title"),
  calendarGrid: document.querySelector("#calendar-grid"),
  selectedDateTitle: document.querySelector("#selected-date-title"),
  selectedDateContent: document.querySelector("#selected-date-content"),
  reservationSearch: document.querySelector("#reservation-search"),
  reservationPeriodMode: document.querySelector("#reservation-period-mode"),
  newReservationButton: document.querySelector("#new-reservation-button"),
  exportReservationsButton: document.querySelector("#export-reservations-button"),
  importReservationsButton: document.querySelector("#import-reservations-button"),
  importReservationsFile: document.querySelector("#import-reservations-file"),
  importReservationsDialog: document.querySelector("#reservation-import-dialog"),
  importReservationsSummary: document.querySelector("#reservation-import-summary"),
  importReservationsDifferences: document.querySelector("#reservation-import-differences"),
  importReservationsError: document.querySelector("#reservation-import-error"),
  importReservationsStatus: document.querySelector("#reservation-import-status"),
  startupDialog: document.querySelector("#startup-dialog"),
  startupImport: document.querySelector("#startup-import"),
  startupLastImport: document.querySelector("#startup-last-import"),
  reservationCount: document.querySelector("#reservation-count"),
  reservationRows: document.querySelector("#reservation-rows"),
  reservationHeader: document.querySelector("#reservation-header"),
  reservationColumnFilters: document.querySelector("#reservation-column-filters"),
  columnSelectorButton: document.querySelector("#column-selector-button"),
  columnSelector: document.querySelector("#column-selector"),
  calendarView: document.querySelector("#calendar-view"),
  reservationsView: document.querySelector("#reservations-view"),
  cleaningsView: document.querySelector("#cleanings-view"),
  cleaningsCount: document.querySelector("#cleanings-count"),
  cleaningsRows: document.querySelector("#cleanings-rows"),
  cleaningsTotal: document.querySelector("#cleanings-total"),
  cleaningsWarning: document.querySelector("#cleanings-warning"),
  cleaningRatesDialog: document.querySelector("#cleaning-rates-dialog"),
  cleaningRatesForm: document.querySelector("#cleaning-rates-form"),
  cleaningRatesRows: document.querySelector("#cleaning-rates-rows"),
  cleaningPriceDialog: document.querySelector("#cleaning-price-dialog"),
  cleaningPriceForm: document.querySelector("#cleaning-price-form"),
  cleaningPriceFields: document.querySelector("#cleaning-price-fields"),
  cleaningScheduleButton: document.querySelector("#cleaning-schedule-button"),
  cleaningScheduleDialog: document.querySelector("#cleaning-schedule-dialog"),
  cleaningScheduleText: document.querySelector("#cleaning-schedule-text"),
  cleaningScheduleMessage: document.querySelector("#cleaning-schedule-message"),
  loadError: document.querySelector("#load-error"),
  dialog: document.querySelector("#reservation-dialog"),
  dialogGuest: document.querySelector("#dialog-guest"),
  dialogSubtitle: document.querySelector("#dialog-subtitle"),
  dialogDetails: document.querySelector("#dialog-details"),
  dialogNotesWrap: document.querySelector("#dialog-notes-wrap"),
  dialogNotes: document.querySelector("#dialog-notes"),
  editDialog: document.querySelector("#reservation-edit-dialog"),
  editDialogTitle: document.querySelector("#edit-dialog-title"),
  editForm: document.querySelector("#reservation-edit-form"),
  editFields: document.querySelector("#reservation-edit-fields"),
};

let dataset;
let selectedDate;
let activeView = "calendar";
let activeCalendarFormat = "timeline";
const cleaningStorageKey = "makia-cleanings-v1";
let cleaningSettings = { rates: cleaningModel.defaultRates, overrides: {} };
let importedCleaningExtras = new Set();

function localDate(isoDate) {
  return new Date(`${isoDate}T12:00:00`);
}

function isoDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatDate(value, options = { day: "2-digit", month: "2-digit", year: "numeric" }) {
  if (!value) return "—";
  if (options.day === "2-digit" && options.month === "short") {
    return new Intl.DateTimeFormat("pt-BR", options).format(localDate(value));
  }
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(localDate(value));
}

function formatCurrency(value) {
  if (value === null || value === undefined || value === "") return "—";
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value);
}

function selectedUnit() {
  return elements.unitFilter.value;
}

function selectedMonthParts() {
  const [year, month] = elements.monthPicker.value.split("-").map(Number);
  return { year, month: month - 1 };
}

function customPeriodIsActive() {
  return elements.customPeriodToggle.checked
    && elements.periodStart.value
    && elements.periodEnd.value
    && elements.periodStart.value <= elements.periodEnd.value;
}

function activePeriod() {
  if (customPeriodIsActive()) {
    return {
      start: elements.periodStart.value,
      end: elements.periodEnd.value,
    };
  }
  const { year, month } = selectedMonthParts();
  const start = isoDate(new Date(year, month, 1, 12));
  const end = isoDate(new Date(year, month + 1, 0, 12));
  return { start, end };
}

function datesBetween(start, end) {
  const dates = [];
  const current = localDate(start);
  const final = localDate(end);
  for (; current <= final; current.setDate(current.getDate() + 1)) {
    dates.push(isoDate(current));
  }
  return dates;
}

function overlapsPeriod(reservation, start, end) {
  if (!reservation.checkIn || !reservation.checkOut) return false;
  return reservation.checkIn < endExclusive(end)
    && reservation.checkOut > start;
}

function endExclusive(end) {
  const date = localDate(end);
  date.setDate(date.getDate() + 1);
  return isoDate(date);
}

function isConfirmed(reservation) {
  return reservation.status === "OK";
}

function overlapsMonth(reservation, year, month) {
  if (!reservation.checkIn || !reservation.checkOut) return false;
  const monthStart = new Date(year, month, 1, 12);
  const nextMonth = new Date(year, month + 1, 1, 12);
  return localDate(reservation.checkIn) < nextMonth
    && localDate(reservation.checkOut) > monthStart;
}

function reservationsForDate(day, unit) {
  return dataset.reservations.filter((reservation) => {
    if (
      reservation.status !== "OK"
      && reservation.status !== "BLOQUEADO"
      || !reservation.checkIn
      || !reservation.checkOut
    ) {
      return false;
    }
    return reservation.unit === unit
      && reservation.checkIn <= day
      && day < reservation.checkOut;
  });
}

const reservationColumns = [
  { key: "guest", label: "Hóspede Principal", defaultVisible: true, type: "guest" },
  { key: "unit", label: "Apartamento Designado", defaultVisible: true, type: "text" },
  { key: "checkIn", label: "Check-in", defaultVisible: true, type: "date" },
  { key: "checkOut", label: "Check-out", defaultVisible: true, type: "date" },
  { key: "guests", label: "Hóspedes", defaultVisible: true, type: "number" },
  { key: "status", label: "Status", defaultVisible: true, type: "status" },
  { key: "price", label: "Preço", defaultVisible: true, type: "currency" },
  { key: "commission", label: "Comissão", defaultVisible: true, type: "currency" },
  { key: "net", label: "Líquido", defaultVisible: true, type: "currency" },
  { key: "source", label: "Fonte", defaultVisible: true, type: "text" },
  { key: "adults", label: "Hóspedes Adultos", defaultVisible: false, type: "number" },
  { key: "children", label: "Crianças", defaultVisible: false, type: "number" },
  { key: "nights", label: "Diárias", defaultVisible: false, type: "number" },
  { key: "reservationDate", label: "Data Reserva", defaultVisible: false, type: "date" },
  { key: "cleaningFee", label: "Valor Limpeza", defaultVisible: false, type: "currency" },
  { key: "notes", label: "Observações / Solicitações", defaultVisible: false, type: "text" },
  { key: "expectedPayment", label: "Data PG esperado", defaultVisible: false, type: "date" },
  { key: "month", label: "Mês", defaultVisible: false, type: "text" },
  { key: "support", label: "Apoio", defaultVisible: false, type: "text" },
  { key: "date", label: "Data", defaultVisible: false, type: "date" },
  { key: "receivedAmount", label: "Valor Recebido", defaultVisible: false, type: "currency" },
  { key: "check", label: "Check", defaultVisible: false, type: "number" },
  { key: "paymentStatus", label: "Recebimento", defaultVisible: false, type: "text" },
  { key: "distribution", label: "Distribuição", defaultVisible: false, type: "date" },
  { key: "checkText", label: "CHECAGEM", defaultVisible: false, type: "text" },
];

const visibleReservationColumns = new Set(
  reservationColumns.filter((column) => column.defaultVisible).map((column) => column.key),
);
const reservationColumnFilters = Object.create(null);
const reservationColumnFilterValues = Object.create(null);
const reservationColumnDateRanges = Object.create(null);
const reservationColumnDateSelections = Object.create(null);
const reservationEditStorageKey = "makia-suites-reservation-overrides";
const reservationNewStorageKey = "makia-suites-new-reservations";
const reservationSnapshotStorageKey = "makia-suites-reservation-snapshot-v1";
let editingReservationId = null;
let pendingReservationImport = null;
let usingReservationSnapshot = false;
let lastImportedFileName = "";

const calculatedReservationFields = new Set([
  "nights",
  "net",
  "month",
  "support",
  "expectedPayment",
  "date",
  "check",
  "distribution",
  "checkText",
  "paymentStatus",
]);

function makeElement(tag, className, content) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (content !== undefined && content !== null) node.textContent = content;
  return node;
}

function uniqueColumnValues(reservations, column) {
  const values = new Map();
  for (const reservation of reservations) {
    const label = reservationColumnText(reservation, column);
    if (label === "—") continue;
    if (!values.has(label)) values.set(label, label);
  }
  return [...values.keys()].sort((left, right) => (
    left.localeCompare(right, "pt-BR", { numeric: true, sensitivity: "base" })
  ));
}

function escapeFilterText(value) {
  return String(value)
    .toLocaleLowerCase("pt-BR")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function reservationsInCurrentScope() {
  const unit = selectedUnit();
  const showAll = elements.reservationPeriodMode?.value === "all";
  const period = activePeriod();
  return dataset.reservations.filter((reservation) => (
    (unit === "all" || reservation.unit === unit)
    && (showAll || overlapsPeriod(reservation, period.start, period.end))
  ));
}
function unitStatus(day, unit) {
  const bookings = reservationsForDate(day, unit);
  const blocked = bookings.find((reservation) => reservation.status === "BLOQUEADO");
  if (blocked) return { state: "blocked", rate: null };
  if (bookings.length > 0) {
    return { state: "reserved", rate: bookings[0].price ?? null };
  }

  const legacyBlocked = dataset.reservations.some((reservation) => (
    reservation.unit === unit
    && ["BLOQUEADA", "BLOQUEADO", "BLOQUEIO"].includes(reservation.status)
    && reservation.checkIn
    && reservation.checkOut
    && reservation.checkIn <= day
    && day < reservation.checkOut
  ));
  if (legacyBlocked) return { state: "blocked", rate: null };

  return { state: "free", rate: null };
}

function displayState(day, unit) {
  const status = unitStatus(day, unit);
  const hasBooking = reservationsForDate(day, unit).length > 0;
  if (status.state === "blocked" || status.state === "reserved") return status.state;
  return hasBooking ? "conflict" : status.state;
}

function calendarStatusLabel(day, unit) {
  const status = unitStatus(day, unit);
  const bookings = reservationsForDate(day, unit);
  if (status.state === "blocked") return "Bloqueado";
  if (bookings.length > 0 && status.state !== "reserved") {
    return `${stateLabels.conflict} · ${bookings[0].guest || "Reserva"}`;
  }
  if (status.state === "reserved" && bookings.length > 0) {
    return `Reserva · ${bookings[0].guest || "Hóspede"}`;
  }
  return stateLabels[status.state] || stateLabels.unknown;
}

function reservationsForUnitPeriod(unit, start, end) {
  return dataset.reservations
    .filter((reservation) => (
      reservation.unit === unit
      && (reservation.status === "OK" || reservation.status === "BLOQUEADO")
      && overlapsPeriod(reservation, start, end)
    ))
    .sort((left, right) => (
      left.checkIn.localeCompare(right.checkIn)
      || left.checkOut.localeCompare(right.checkOut)
    ));
}

function reservationLanes(reservations) {
  const lanes = [];
  for (const reservation of reservations) {
    let laneIndex = lanes.findIndex((lane) => (
      lane[lane.length - 1].checkOut <= reservation.checkIn
    ));
    if (laneIndex === -1) {
      laneIndex = lanes.length;
      lanes.push([]);
    }
    lanes[laneIndex].push(reservation);
  }
  return lanes.length ? lanes : [[]];
}

function reservationTone(reservation) {
  const source = (reservation.source || "").toLocaleLowerCase("pt-BR");
  if (reservation.status === "BLOQUEADO" || source === "bloqueado") return "source-blocked";
  if (source.includes("airbnb")) return "source-airbnb";
  if (source.includes("booking")) return "source-booking";
  if (source.includes("direto")) return "source-direct";
  return "source-default";
}

function renderCalendar() {
  elements.calendarGrid.className = "timeline-scroll";
  if (activeCalendarFormat === "monthly") {
    renderMonthlyCalendar();
    return;
  }

  const period = activePeriod();
  const dates = datesBetween(period.start, period.end);
  if (customPeriodIsActive()) {
    elements.calendarTitle.textContent =
      `${formatDate(period.start, { day: "2-digit", month: "short", year: "numeric" })} – `
      + formatDate(period.end, { day: "2-digit", month: "short", year: "numeric" });
  } else {
    const { year, month } = selectedMonthParts();
    elements.calendarTitle.textContent =
      `${monthNames[month][0].toUpperCase()}${monthNames[month].slice(1)} ${year}`;
  }
  elements.calendarGrid.replaceChildren();

  const units = selectedUnit() === "all" ? dataset.units : [selectedUnit()];
  const gridTemplate = `var(--unit-width) repeat(${dates.length}, var(--day-width))`;
  const header = makeElement("div", "timeline-header");
  header.style.gridTemplateColumns = gridTemplate;
  header.setAttribute("role", "row");
  const unitHeading = makeElement("div", "timeline-unit-heading", "UNIDADE");
  unitHeading.setAttribute("role", "columnheader");
  header.append(unitHeading);

  for (const day of dates) {
    const current = localDate(day);
    const heading = makeElement("button", "timeline-date");
    heading.type = "button";
    heading.setAttribute("role", "columnheader");
    heading.setAttribute("aria-label", formatDate(day, {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    }));
    const blockedUnits = units.filter((unit) => unitStatus(day, unit).state === "blocked");
    if (blockedUnits.length > 0) heading.classList.add("has-blocked");
    if (blockedUnits.length === units.length) heading.classList.add("is-fully-blocked");
    if (day === selectedDate) heading.classList.add("is-selected");
    if (day === isoDate(new Date())) heading.classList.add("is-today");
    heading.append(makeElement("strong", "", String(current.getDate())));
    heading.append(makeElement("span", "", weekDays[current.getDay()]));
    heading.addEventListener("click", () => selectCalendarDate(day));
    header.append(heading);
  }
  elements.calendarGrid.append(header);

  const body = makeElement("div", "timeline-body");
  for (const unit of units) {
    const reservations = reservationsForUnitPeriod(unit, period.start, period.end);
    const lanes = reservationLanes(reservations);
    const group = makeElement("div", "timeline-unit-group");
    group.style.gridTemplateColumns = gridTemplate;
    group.style.gridTemplateRows = `repeat(${lanes.length}, var(--lane-height))`;
    group.setAttribute("role", "rowgroup");
    const label = makeElement("div", "timeline-unit-label");
    label.style.gridRow = `1 / span ${lanes.length}`;
    label.append(makeElement("strong", "", unit));
    label.append(makeElement(
      "span",
      "",
      `${reservations.length} ${reservations.length === 1 ? "reserva" : "reservas"}`,
    ));
    label.setAttribute("role", "rowheader");
    group.append(label);

    lanes.forEach((lane, laneIndex) => {
      const laneRow = makeElement("div", "timeline-lane");
      laneRow.style.gridColumn = "2 / -1";
      laneRow.style.gridRow = String(laneIndex + 1);
      laneRow.style.gridTemplateColumns = `repeat(${dates.length}, var(--day-width))`;
      laneRow.setAttribute("role", "row");

      for (let dayIndex = 0; dayIndex < dates.length; dayIndex += 1) {
        const day = dates[dayIndex];
        const state = displayState(day, unit);
        const cell = makeElement("button", `timeline-cell ${state}`);
        cell.type = "button";
        cell.style.gridColumn = String(dayIndex + 1);
        cell.setAttribute("role", "gridcell");
        cell.setAttribute("aria-label", `${unit}, ${formatDate(day, {
          weekday: "long",
          day: "numeric",
          month: "long",
          year: "numeric",
        })}: ${calendarStatusLabel(day, unit)}`);
        if (day === selectedDate) cell.classList.add("is-selected");
        cell.addEventListener("click", () => selectCalendarDate(day));
        laneRow.append(cell);
      }

      for (const reservation of lane) {
        const visibleStart = reservation.checkIn < period.start ? period.start : reservation.checkIn;
        const visibleEnd = reservation.checkOut > endExclusive(period.end)
          ? period.end
          : reservation.checkOut > period.start
            ? isoDate(new Date(localDate(reservation.checkOut).getTime() - 86400000))
            : period.end;
        const startIndex = dates.indexOf(visibleStart);
        const endIndex = dates.indexOf(visibleEnd);
        if (startIndex === -1 || endIndex === -1) continue;
        const spanDays = Math.max(1, endIndex - startIndex + 1);
        const bar = makeElement("button", `timeline-reservation ${reservationTone(reservation)}`);
        bar.type = "button";
        bar.style.setProperty("--start-day", String(startIndex));
        bar.style.setProperty("--span-days", String(spanDays));
        bar.setAttribute("role", "gridcell");
        bar.setAttribute(
          "aria-label",
          `${reservation.guest || "Hóspede sem nome"}, ${unit}, `
          + `${formatDate(reservation.checkIn)} a ${formatDate(reservation.checkOut)}, `
          + `${formatCurrency(reservation.price)}`,
        );
        bar.title = `${reservation.guest || "Hóspede sem nome"} · ${unit} · `
          + `${formatDate(reservation.checkIn)} a ${formatDate(reservation.checkOut)}`
          + ` · ${formatCurrency(reservation.price)}`;
        bar.append(makeElement(
          "strong",
          "timeline-reservation-name",
          reservation.guest || "Hóspede sem nome",
        ));
        bar.append(makeElement(
          "span",
          "timeline-reservation-meta",
          `${formatDate(reservation.checkIn, { day: "2-digit", month: "short" })} – `
          + `${formatDate(reservation.checkOut, { day: "2-digit", month: "short" })}`
          + ` · ${formatCurrency(reservation.price)}`,
        ));
        bar.addEventListener("click", () => openReservation(reservation));
        laneRow.append(bar);
      }

      group.append(laneRow);
    });
    body.append(group);
  }
  elements.calendarGrid.append(body);
}

function monthKeysInPeriod(start, end) {
  const keys = [];
  let current = new Date(localDate(start).getFullYear(), localDate(start).getMonth(), 1, 12);
  const final = new Date(localDate(end).getFullYear(), localDate(end).getMonth(), 1, 12);
  while (current <= final) {
    keys.push(isoDate(current).slice(0, 7));
    current = new Date(current.getFullYear(), current.getMonth() + 1, 1, 12);
  }
  return keys;
}

function renderMonthlyCalendar() {
  const period = activePeriod();
  const units = ["306A", "103C", "109C", "215D"];
  elements.calendarGrid.replaceChildren();
  elements.calendarGrid.className = "monthly-scroll";
  if (customPeriodIsActive()) {
    elements.calendarTitle.textContent =
      `${formatDate(period.start)} – ${formatDate(period.end)}`;
  } else {
    const { year, month } = selectedMonthParts();
    elements.calendarTitle.textContent =
      `${monthNames[month][0].toUpperCase()}${monthNames[month].slice(1)} ${year}`;
  }
  for (const monthKey of monthKeysInPeriod(period.start, period.end)) {
    const [year, monthNumber] = monthKey.split("-").map(Number);
    const monthIndex = monthNumber - 1;
    const first = new Date(year, monthIndex, 1, 12);
    const gridStart = new Date(year, monthIndex, 1 - first.getDay(), 12);
    const last = new Date(year, monthIndex + 1, 0, 12);
    const gridEnd = new Date(year, monthIndex + 1, 6 - last.getDay(), 12);
    const monthStart = isoDate(first);
    const monthEnd = isoDate(last);

    const monthSection = makeElement("section", "calendar-month-section");
    monthSection.append(makeElement(
      "h3",
      "monthly-calendar-title",
      `${monthNames[monthIndex][0].toUpperCase()}${monthNames[monthIndex].slice(1)} ${year}`,
    ));

    const table = makeElement("div", "calendar-month-table");
    const headerRow = makeElement("div", "calendar-header-row");
    for (let dayIndex = 0; dayIndex < 7; dayIndex += 1) {
      const heading = makeElement("div", "calendar-weekday");
      heading.append(makeElement("span", "", weekDays[dayIndex]));
      headerRow.append(heading);
    }
    table.append(headerRow);

    for (const weekStart = new Date(gridStart); weekStart <= gridEnd; weekStart.setDate(weekStart.getDate() + 7)) {
      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekStart.getDate() + 6);

      const dateRow = makeElement("div", "calendar-date-row");
      for (let dayIndex = 0; dayIndex < 7; dayIndex += 1) {
        const dayDate = new Date(weekStart);
        dayDate.setDate(weekStart.getDate() + dayIndex);
        const day = isoDate(dayDate);
        const inMonth = day >= monthStart && day <= monthEnd;
        const inPeriod = day >= period.start && day <= period.end;
        const dateCell = makeElement("button", "calendar-date");
        dateCell.type = "button";
        if (!inMonth) dateCell.classList.add("is-outside-month");
        if (!inPeriod) dateCell.classList.add("is-outside-period");
        if (day === selectedDate) dateCell.classList.add("is-selected");
        if (day === isoDate(new Date())) dateCell.classList.add("is-today");
        dateCell.append(makeElement("strong", "", String(dayDate.getDate())));
        if (inPeriod) dateCell.addEventListener("click", () => selectCalendarDate(day));
        dateRow.append(dateCell);
      }
      table.append(dateRow);

      for (const unit of units) {
        const reservations = reservationsForUnitPeriod(
          unit,
          isoDate(weekStart),
          isoDate(weekEnd),
        );
        const laneEnds = [];
        const laneAssignments = [];
        for (const reservation of reservations) {
          let lane = laneEnds.findIndex((laneEnd) => laneEnd <= reservation.checkIn);
          if (lane === -1) {
            lane = laneEnds.length;
            laneEnds.push("");
          }
          laneEnds[lane] = reservation.checkOut;
          laneAssignments.push({ reservation, lane });
        }
        const laneCount = Math.max(1, laneEnds.length);

        const row = makeElement("div", "calendar-unit-row");
        row.style.gridTemplateRows = `repeat(${laneCount}, 44px)`;

        for (let dayIndex = 0; dayIndex < 7; dayIndex += 1) {
          const dayDate = new Date(weekStart);
          dayDate.setDate(weekStart.getDate() + dayIndex);
          const day = isoDate(dayDate);
          const inMonth = day >= monthStart && day <= monthEnd;
          const inPeriod = day >= period.start && day <= period.end;
          const state = !inMonth
            ? "outside-month"
            : !inPeriod
              ? "outside-period"
              : displayState(day, unit);
          const cell = makeElement("button", `calendar-unit-cell status-${state}`);
          cell.type = "button";
          cell.style.gridColumn = String(dayIndex + 1);
          cell.style.gridRow = "1";
          if (day === selectedDate) cell.classList.add("is-selected");
          cell.setAttribute("aria-label", `${unit}, ${formatDate(day)}: ${calendarStatusLabel(day, unit)}`);
          if (inMonth && inPeriod) cell.addEventListener("click", () => selectCalendarDate(day));
          row.append(cell);
        }

        for (const { reservation, lane } of laneAssignments) {
          const weekStartIso = isoDate(weekStart);
          const weekEndIso = isoDate(weekEnd);
          const visibleStart = reservation.checkIn > weekStartIso
            ? reservation.checkIn
            : weekStartIso;
          const visibleEnd = reservation.checkOut > endExclusive(weekEndIso)
            ? weekEndIso
            : isoDate(new Date(localDate(reservation.checkOut).getTime() - 86400000));
          if (visibleEnd < weekStartIso) continue;

          const firstIndex = Math.max(
            0,
            Math.floor((localDate(visibleStart) - weekStart) / 86400000),
          );
          const lastIndex = Math.min(
            6,
            Math.floor((localDate(visibleEnd) - weekStart) / 86400000),
          );
          if (lastIndex < firstIndex) continue;

          const bar = makeElement(
            "button",
            `monthly-reservation ${reservationTone(reservation)}`,
          );
          bar.type = "button";
          bar.style.gridColumn = `${firstIndex + 1} / span ${lastIndex - firstIndex + 1}`;
          bar.style.gridRow = String(lane + 1);
          bar.setAttribute(
            "aria-label",
            `${reservation.guest || "Hóspede sem nome"}, ${unit}, `
              + `${formatDate(reservation.checkIn)} a ${formatDate(reservation.checkOut)}, `
              + `${formatCurrency(reservation.net ?? reservation.price)}`,
          );
          bar.append(makeElement(
            "strong",
            "monthly-reservation-name",
            reservation.guest || "Hóspede sem nome",
          ));
          bar.append(makeElement(
            "span",
            "monthly-reservation-unit",
            unit,
          ));
          bar.append(makeElement(
            "span",
            "monthly-reservation-meta",
            `${formatDate(reservation.checkIn, { day: "2-digit", month: "short" })} – `
              + `${formatDate(reservation.checkOut, { day: "2-digit", month: "short" })} · `
              + formatCurrency(reservation.net ?? reservation.price),
          ));
          bar.addEventListener("click", (event) => {
            event.stopPropagation();
            openReservation(reservation);
          });
          row.append(bar);
        }

        table.append(row);
      }
    }

    monthSection.append(table);
    elements.calendarGrid.append(monthSection);
  }
}

function selectCalendarDate(day) {
  selectedDate = day;
  renderCalendar();
  renderSelectedDate();
}

function renderSelectedDate() {
  const day = selectedDate;
  const units = selectedUnit() === "all" ? dataset.units : [selectedUnit()];
  elements.selectedDateTitle.textContent = formatDate(day, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  elements.selectedDateContent.replaceChildren();

  for (const unit of units) {
    const status = unitStatus(day, unit);
    const bookings = reservationsForDate(day, unit);
    const visibleState = displayState(day, unit);
    const section = makeElement("section", "day-unit");
    const heading = makeElement("div", "day-unit-heading");
    heading.append(makeElement("strong", "", unit));
    heading.append(makeElement(
      "span",
      `status-label ${visibleState}`,
      stateLabels[visibleState] || stateLabels.unknown,
    ));
    section.append(heading);

    if (bookings.length > 0 && status.state !== "reserved") {
      section.append(makeElement(
        "p",
        "empty-day",
        `A reserva está confirmada na aba Reservas, mas o estado da data é ${stateLabels[status.state] || stateLabels.unknown}.`,
      ));
    }

    if (bookings.length) {
      for (const reservation of bookings) {
        const paragraph = makeElement("p", "day-booking");
        const guest = makeElement("button", "booking-link", reservation.guest || "Hóspede sem nome");
        guest.type = "button";
        guest.addEventListener("click", () => openReservation(reservation));
        paragraph.append(guest);
        paragraph.append(document.createTextNode(
          ` · ${formatDate(reservation.checkIn)} – ${formatDate(reservation.checkOut)}`
          + ` · ${Number(reservation.adults || 0) + Number(reservation.children || 0)} hóspedes`,
        ));
        section.append(paragraph);
      }
    } else if (status.state === "reserved") {
      section.append(makeElement("p", "empty-day", "O calendário indica reserva, mas não há estadia confirmada vinculada neste intervalo."));
    } else if (status.state === "blocked") {
      section.append(makeElement("p", "empty-day", "Unidade bloqueada nesta data."));
    } else if (status.state === "unknown") {
      section.append(makeElement("p", "empty-day", "Sem informação para esta unidade e data."));
    } else {
      section.append(makeElement("p", "empty-day", "Nenhuma reserva confirmada."));
    }

    if (status.rate !== null) {
      section.append(makeElement("p", "empty-day", `Valor no calendário: ${formatCurrency(status.rate)}`));
    }
    elements.selectedDateContent.append(section);
  }
}

function renderReservationColumnSelector() {
  elements.columnSelector.replaceChildren();
  for (const column of reservationColumns) {
    const option = makeElement("label", "column-selector-option");
    const checkbox = makeElement("input", "");
    checkbox.type = "checkbox";
    checkbox.checked = visibleReservationColumns.has(column.key);
    checkbox.addEventListener("change", () => {
      if (checkbox.checked) visibleReservationColumns.add(column.key);
      else visibleReservationColumns.delete(column.key);
      renderReservations();
    });
    option.append(checkbox);
    option.append(makeElement("span", "", column.label));
    elements.columnSelector.append(option);
  }
}

function renderSummary() {
  const period = activePeriod();
  const unit = selectedUnit();
  const unitReservations = dataset.reservations.filter((reservation) => (
    (unit === "all" || reservation.unit === unit)
    && isConfirmed(reservation)
    && overlapsPeriod(reservation, period.start, period.end)
  ));
  let occupied = 0;
  let free = 0;

  for (const day of datesBetween(period.start, period.end)) {
    const units = unit === "all" ? dataset.units : [unit];
    for (const code of units) {
      const hasBooking = reservationsForDate(day, code).length > 0;
      const state = unitStatus(day, code).state;
      if (state === "reserved" || hasBooking) occupied += 1;
      if (state === "free") free += 1;
    }
  }

  elements.summaryReservations.textContent = String(unitReservations.length);
  elements.summaryOccupied.textContent = String(occupied);
  elements.summaryFree.textContent = String(free);
}

function renderReservations() {
  const period = activePeriod();
  const unit = selectedUnit();
  const showAll = elements.reservationPeriodMode?.value === "all";
  const query = elements.reservationSearch.value.trim().toLocaleLowerCase("pt-BR");
  const visibleColumns = reservationColumns.filter((column) => (
    visibleReservationColumns.has(column.key)
  ));
  const reservations = dataset.reservations
    .filter((reservation) => (
      (unit === "all" || reservation.unit === unit)
      && (showAll || overlapsPeriod(reservation, period.start, period.end))
      && Object.values(reservation).join(" ").toLocaleLowerCase("pt-BR").includes(query)
      && visibleColumns.every((column) => {
        if (column.type === "date" && reservationColumnDateSelections[column.key]) {
          const selectedDates = reservationColumnDateSelections[column.key];
          const value = reservation[column.key];
          if (!value) return false;
          return selectedDates.has(value);
        }
        const selectedValues = reservationColumnFilterValues[column.key];
        if (!selectedValues) return true;
        if (selectedValues.size === 0) return false;
        return selectedValues.has(reservationColumnText(reservation, column));
      })
    ))
    .sort((left, right) => (left.checkIn || "").localeCompare(right.checkIn || ""));

  elements.reservationRows.replaceChildren();
  elements.reservationCount.textContent = showAll
    ? `${reservations.length} ${reservations.length === 1 ? "reserva" : "reservas"} no conteúdo completo`
    : `${reservations.length} ${reservations.length === 1 ? "reserva" : "reservas"} no período`;

  elements.reservationHeader.replaceChildren();
  for (const column of visibleColumns) {
    const header = makeElement("th", column.type === "currency" || column.type === "number" ? "numeric" : "");
    const headerContent = makeElement("div", "reservation-header-content");
    headerContent.append(makeElement("span", "", column.label));
    const filterButton = makeElement(
      "button",
      "excel-header-filter",
      "▾",
    );
    filterButton.type = "button";
    filterButton.title = `Filtrar ${column.label}`;
    filterButton.setAttribute("aria-label", `Filtrar ${column.label}`);
    filterButton.addEventListener("click", (event) => {
      event.stopPropagation();
      openExcelColumnFilter(column, filterButton);
    });
    headerContent.append(filterButton);
    header.append(headerContent);
    elements.reservationHeader.append(header);
  }

  if (!reservations.length) {
    const row = makeElement("tr");
    const cell = makeElement("td", "empty-row",
      showAll
        ? "Nenhuma reserva encontrada no conteúdo completo."
        : "Nenhuma reserva encontrada neste período.");
    cell.colSpan = Math.max(1, visibleColumns.length);
    row.append(cell);
    elements.reservationRows.append(row);
    return;
  }

  for (const reservation of reservations) {
    const row = makeElement("tr");
    for (const column of visibleColumns) {
      const isNumeric = column.type === "currency" || column.type === "number";
      const cell = makeElement("td", isNumeric ? "numeric" : "");
      if (column.key === "guest") {
        const guestButton = makeElement("button", "table-booking", reservation.guest || "Hóspede sem nome");
        guestButton.type = "button";
        guestButton.addEventListener("click", () => openReservation(reservation));
        cell.append(guestButton);
        const editButton = makeElement("button", "table-edit-button", "✎");
        editButton.type = "button";
        editButton.title = "Editar todos os campos da reserva";
        editButton.setAttribute("aria-label", `Editar reserva de ${reservation.guest || "hóspede sem nome"}`);
        editButton.addEventListener("click", (event) => {
          event.stopPropagation();
          openReservationEditor(reservation);
        });
        cell.append(editButton);
      } else {
        cell.textContent = reservationColumnText(reservation, column);
      }
      row.append(cell);
    }
    elements.reservationRows.append(row);
  }
}

function renderCleanings() {
  if (!dataset) return;
  const { year, month } = selectedMonthParts();
  const start = isoDate(new Date(year, month, 1, 12));
  const end = isoDate(new Date(year, month + 1, 0, 12));
  const dates = datesBetween(start, end);
  const checkouts = cleaningModel.checkoutKeys(dataset.reservations);
  let totalCents = 0;
  let missingPrices = 0;
  elements.cleaningsRows.replaceChildren();
  elements.cleaningsCount.textContent = `${dates.length} dias em ${monthNames[month]} de ${year}`;

  for (const date of dates) {
    const row = makeElement("tr");
    const dateCell = makeElement("td");
    dateCell.append(document.createTextNode(formatDate(date)));
    const hasCustomPrice = dataset.units.some((unit) => (
      ["cleaning", "laundry"].some((service) => (
        cleaningSettings.overrides[`${date}|${unit}|${service}`]?.price != null
      ))
    ));
    const edit = makeElement("button", "cleaning-price-button", hasCustomPrice ? "✎*" : "✎");
    edit.type = "button";
    edit.setAttribute("aria-label", `Editar valores de ${formatDate(date)}`);
    edit.title = hasCustomPrice ? "Editar valores (há valores avulsos)" : "Editar valores do dia";
    edit.addEventListener("click", () => openCleaningPriceEditor(date));
    dateCell.append(edit);
    row.append(dateCell);
    let rowCents = 0;
    let rowMissingPrices = 0;
    for (const service of ["cleaning", "laundry"]) {
      for (const unit of dataset.units) {
        const key = `${date}|${unit}|${service}`;
        const item = cleaningModel.serviceState(
          date, unit, service, checkouts, importedCleaningExtras,
          cleaningSettings.overrides, cleaningSettings.rates,
        );
        if (item.checked) {
          if (item.price === null) {
            rowMissingPrices += 1;
          } else {
            rowCents += Math.round(item.price * 100);
          }
        }
        const cell = makeElement("td", "cleaning-service-cell");
        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.checked = item.checked;
        const serviceLabel = service === "cleaning" ? "Limpeza" : "Lavagem de enxoval";
        checkbox.setAttribute("aria-label", `${serviceLabel} ${unit}, ${formatDate(date)}`);
        checkbox.addEventListener("change", () => {
          const overrides = { ...cleaningSettings.overrides };
          overrides[key] = { ...overrides[key], checked: checkbox.checked };
          if (saveCleaningSettings({ ...cleaningSettings, overrides })) renderCleanings();
          else checkbox.checked = !checkbox.checked;
        });
        cell.append(checkbox);
        row.append(cell);
      }
    }
    const total = makeElement("td", "numeric", `${formatCurrency(rowCents / 100)}${rowMissingPrices ? " *" : ""}`);
    row.append(total);
    elements.cleaningsRows.append(row);
    totalCents += rowCents;
    missingPrices += rowMissingPrices;
  }
  elements.cleaningsTotal.textContent = `${formatCurrency(totalCents / 100)}${missingPrices ? " (parcial)" : ""}`;
  elements.cleaningsWarning.hidden = !missingPrices;
  elements.cleaningsWarning.textContent = missingPrices
    ? `* ${missingPrices} serviço(s) sem valor definido não foram incluídos no total. Cadastre um valor por período ou avulso.`
    : "";
}

function openCleaningPriceEditor(date) {
  document.querySelector("#cleaning-price-title").textContent = `Valores de ${formatDate(date)}`;
  elements.cleaningPriceFields.replaceChildren();
  const rate = cleaningSettings.rates.find((entry) => (
    entry.start <= date && (!entry.end || date <= entry.end)
  ));
  for (const unit of dataset.units) {
    const group = makeElement("fieldset", "cleaning-price-group");
    group.append(makeElement("legend", "", unit));
    for (const [service, label] of [["cleaning", "Limpeza"], ["laundry", "Lavagem de enxoval"]]) {
      const key = `${date}|${unit}|${service}`;
      const field = makeElement("label", "edit-field");
      const defaultPrice = rate ? formatCurrency(rate[service]) : "não definido";
      field.append(makeElement("span", "", `${label} (padrão: ${defaultPrice})`));
      const input = document.createElement("input");
      input.type = "number";
      input.min = "0";
      input.step = "0.01";
      input.dataset.cleaningKey = key;
      input.value = cleaningSettings.overrides[key]?.price ?? "";
      input.placeholder = "Usar valor do período";
      field.append(input);
      group.append(field);
    }
    elements.cleaningPriceFields.append(group);
  }
  elements.cleaningPriceDialog.showModal();
}

function saveCleaningSettings(settings) {
  try {
    if (usingReservationSnapshot) {
      localStorage.setItem(reservationSnapshotStorageKey, JSON.stringify({
        reservations: dataset.reservations, cleaningSettings: settings, lastImportedFileName,
      }));
    } else {
      localStorage.setItem(cleaningStorageKey, JSON.stringify(settings));
    }
    cleaningSettings = settings;
    return true;
  } catch (error) {
    alert(`Não foi possível salvar as alterações de limpeza neste navegador: ${error.message}`);
    return false;
  }
}

function renderCleaningRates() {
  elements.cleaningRatesRows.replaceChildren();
  for (const rate of cleaningSettings.rates) {
    const row = makeElement("tr");
    for (const value of [
      formatDate(rate.start), rate.end ? formatDate(rate.end) : "Sem data final",
      formatCurrency(rate.cleaning), formatCurrency(rate.laundry),
    ]) row.append(makeElement("td", "", value));
    elements.cleaningRatesRows.append(row);
  }
}

function reservationColumnText(reservation, column) {
  const value = reservation[column.key];
  if (column.key === "guests") {
    const total = Number(reservation.adults || 0) + Number(reservation.children || 0);
    return total ? String(total) : "—";
  }
  if (column.type === "date") return value ? formatDate(value) : "—";
  if (column.type === "currency") return formatCurrency(value);
  if (column.type === "status") return statusLabels[value] || value || "Sem status";
  if (column.type === "number") return value === null || value === undefined || value === "" ? "—" : String(value);
  return value === null || value === undefined || value === "" ? "—" : String(value);
}

function openReservationEditor(reservation) {
  editingReservationId = reservation.id;
  elements.editDialogTitle.textContent = reservation.guest || "Editar reserva";
  elements.editFields.replaceChildren();

  for (const column of reservationColumns) {
    if (column.key === "guests") continue;
    const field = makeElement("label", "edit-field");
    field.append(makeElement("span", "", column.label));
    const isCalculated = calculatedReservationFields.has(column.key);
    let input;

    if (isCalculated) {
      input = makeElement("input", "");
      input.type = "text";
      input.readOnly = true;
    } else if (column.type === "date") {
      input = makeElement("input", "");
      input.type = "date";
    } else if (column.type === "number" || column.type === "currency") {
      input = makeElement("input", "");
      input.type = "number";
      input.step = column.type === "currency" ? "0.01" : "1";
    } else if (column.key === "status" || column.key === "paymentStatus") {
      input = makeElement("select", "");
      const statusOptions = column.key === "status"
        ? ["OK", "CANCELADA", "REPASSADA", "BLOQUEADO"]
        : ["RECEBIDO", "PENDENTE", "-"];
      for (const optionValue of statusOptions) {
        input.append(new Option(statusLabels[optionValue] || optionValue, optionValue));
      }
    } else if (column.key === "notes") {
      input = makeElement("textarea", "");
      input.rows = 3;
    } else {
      input = makeElement("input", "");
      input.type = "text";
    }

    input.name = column.key;
    input.value = isCalculated
      ? reservationColumnText(reservation, column)
      : reservation[column.key] ?? "";
    if (isCalculated) input.classList.add("is-calculated");
    field.append(input);
    elements.editFields.append(field);
  }

  elements.editDialog.showModal();
}

function calculateReservationFields(reservation) {
  if (reservation.checkIn && reservation.checkOut) {
    const nights = (localDate(reservation.checkOut) - localDate(reservation.checkIn)) / 86400000;
    reservation.nights = Number.isFinite(nights) ? Math.max(0, nights) : null;
  } else {
    reservation.nights = null;
  }

  reservation.net = (Number(reservation.price || 0)
    - Number(reservation.commission || 0)
    - Number(reservation.cleaningFee || 0));

  if (reservation.checkOut) {
    const date = localDate(reservation.checkOut);
    reservation.month = `${date.getMonth() + 1}_${date.getFullYear()}`;
  }

  if (reservation.status === "OK") {
    const guests = Number(reservation.adults || 0) + Number(reservation.children || 0);
    reservation.support = guests ? ` - ${guests} pessoas` : "";
  } else {
    reservation.support = "";
  }

  reservation.check = Number(reservation.receivedAmount || 0) - Number(reservation.net || 0);
  reservation.paymentStatus = reservation.status === "CANCELADA"
    || reservation.status === "BLOQUEADO"
    || !reservation.status
      ? "-"
      : reservation.check >= 0
        ? "RECEBIDO"
        : "PENDENTE";
}

function saveReservationOverrides() {
  if (usingReservationSnapshot) {
    localStorage.setItem(reservationSnapshotStorageKey, JSON.stringify({
      reservations: dataset.reservations, cleaningSettings, lastImportedFileName,
    }));
    return;
  }
  let overrides = {};
  try {
    overrides = JSON.parse(localStorage.getItem(reservationEditStorageKey) || "{}");
  } catch (_error) {
    overrides = {};
  }
  overrides[editingReservationId] = dataset.reservations.find(
    (reservation) => reservation.id === editingReservationId,
  );
  localStorage.setItem(reservationEditStorageKey, JSON.stringify(overrides));
}

function findReservationConflict(unit, checkIn, checkOut, ignoredId = null) {
  if (!unit || !checkIn || !checkOut) return null;
  return dataset.reservations.find((reservation) => (
    reservation.id !== ignoredId
    && reservation.unit === unit
    && ["OK", "REPASSADA", "BLOQUEADO"].includes(reservation.status)
    && reservation.checkIn
    && reservation.checkOut
    && checkIn < reservation.checkOut
    && checkOut > reservation.checkIn
  )) || null;
}

function saveNewReservations() {
  if (usingReservationSnapshot) {
    localStorage.setItem(reservationSnapshotStorageKey, JSON.stringify({
      reservations: dataset.reservations, cleaningSettings, lastImportedFileName,
    }));
    return;
  }
  const newReservations = dataset.reservations.filter((reservation) => (
    reservation.isNewPortalReservation
  ));
  localStorage.setItem(reservationNewStorageKey, JSON.stringify(newReservations));
}

function exportReservationsSpreadsheet() {
  const csv = reservationCsv.serialize(dataset.reservations, cleaningSettings);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "DADOS RESERVAS.csv";
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function openExcelDateFilter(column, button) {
  const popover = makeElement("div", "excel-filter-popover excel-date-filter");
  popover.setAttribute("role", "dialog");
  popover.setAttribute("aria-label", `Filtrar ${column.label}`);

  const heading = makeElement("div", "excel-filter-heading");
  heading.append(makeElement("strong", "", column.label));
  const closeButton = makeElement("button", "excel-filter-close", "×");
  closeButton.type = "button";
  closeButton.setAttribute("aria-label", "Fechar filtro");
  closeButton.addEventListener("click", () => popover.remove());
  heading.append(closeButton);
  popover.append(heading);

  const sourceReservations = reservationsInCurrentScope();
  const values = [...new Set(sourceReservations
    .map((reservation) => reservation[column.key])
    .filter(Boolean))]
    .sort();
  const selectedDates = new Set(reservationColumnDateSelections[column.key] || values);

  const search = makeElement("input", "excel-filter-search");
  search.type = "search";
  search.placeholder = "Pesquisar";
  popover.append(search);

  const actions = makeElement("div", "excel-filter-actions");
  const selectAll = makeElement("button", "", "Selecionar tudo");
  const clearAll = makeElement("button", "", "Limpar");
  selectAll.type = "button";
  clearAll.type = "button";
  actions.append(selectAll, clearAll);
  popover.append(actions);

  const tree = makeElement("div", "excel-date-tree");
  popover.append(tree);

  const grouped = new Map();
  for (const value of values) {
    const [year, month, day] = value.split("-");
    if (!grouped.has(year)) grouped.set(year, new Map());
    if (!grouped.get(year).has(month)) grouped.get(year).set(month, []);
    grouped.get(year).get(month).push({ iso: value, day });
  }

  function setDescendants(container, checked) {
    for (const checkbox of container.querySelectorAll('input[type="checkbox"]')) {
      checkbox.checked = checked;
      checkbox.indeterminate = false;
    }
  }

  function syncDescendantsFromCheckbox(checkbox, container) {
    setDescendants(container, checkbox.checked);
  }

  function renderTree() {
    const searchText = escapeFilterText(search.value);
    tree.replaceChildren();
    for (const [year, months] of [...grouped.entries()].sort((a, b) => b[0].localeCompare(a[0]))) {
      const yearRow = makeElement("div", "excel-date-year");
      const yearDetails = makeElement("details", "excel-date-node");
      const yearSummary = makeElement("summary", "excel-date-summary");
      const yearCheckbox = makeElement("input", "");
      yearCheckbox.type = "checkbox";
      const yearDates = [...months.values()].flat().map((item) => item.iso);
      yearCheckbox.checked = yearDates.every((value) => selectedDates.has(value));
      yearCheckbox.indeterminate = !yearCheckbox.checked
        && yearDates.some((value) => selectedDates.has(value));
      yearSummary.append(yearCheckbox);
      yearSummary.append(makeElement("span", "", year));
      yearDetails.append(yearSummary);

      for (const [month, dates] of [...months.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
        const monthDetails = makeElement("details", "excel-date-node excel-date-month");
        const monthSummary = makeElement("summary", "excel-date-summary");
        const monthCheckbox = makeElement("input", "");
        monthCheckbox.type = "checkbox";
        const monthDates = dates.map((item) => item.iso);
        monthCheckbox.checked = monthDates.every((value) => selectedDates.has(value));
        monthCheckbox.indeterminate = !monthCheckbox.checked
          && monthDates.some((value) => selectedDates.has(value));
        monthSummary.append(monthCheckbox);
        monthSummary.append(makeElement("span", "", monthNames[Number(month) - 1]));
        monthDetails.append(monthSummary);

        for (const item of dates) {
          if (searchText) {
            const formatted = formatDate(item.iso);
            if (!escapeFilterText(formatted).includes(searchText)
              && !escapeFilterText(item.day).includes(searchText)
              && !escapeFilterText(monthNames[Number(month) - 1]).includes(searchText)
              && !escapeFilterText(year).includes(searchText)) continue;
          }
          const dayRow = makeElement("label", "excel-date-day");
          const dayCheckbox = makeElement("input", "");
          dayCheckbox.type = "checkbox";
          dayCheckbox.checked = selectedDates.has(item.iso);
          dayCheckbox.addEventListener("change", () => {
            if (dayCheckbox.checked) selectedDates.add(item.iso);
            else selectedDates.delete(item.iso);
          });
          dayRow.append(dayCheckbox);
          dayRow.append(makeElement("span", "", formatDate(item.iso)));
          monthDetails.append(dayRow);
        }

        yearCheckbox.addEventListener("change", () => {
          syncDescendantsFromCheckbox(yearCheckbox, yearDetails);
          for (const iso of yearDates) {
            if (yearCheckbox.checked) selectedDates.add(iso);
            else selectedDates.delete(iso);
          }
        });
        monthCheckbox.addEventListener("change", () => {
          syncDescendantsFromCheckbox(monthCheckbox, monthDetails);
          for (const iso of monthDates) {
            if (monthCheckbox.checked) selectedDates.add(iso);
            else selectedDates.delete(iso);
          }
        });
        yearDetails.append(monthDetails);
      }
      yearRow.append(yearDetails);
      tree.append(yearRow);
    }
  }

  search.addEventListener("input", renderTree);
  selectAll.addEventListener("click", () => {
    for (const value of values) selectedDates.add(value);
    renderTree();
  });
  clearAll.addEventListener("click", () => {
    selectedDates.clear();
    renderTree();
  });

  const apply = makeElement("button", "excel-filter-apply", "Aplicar");
  apply.addEventListener("click", () => {
    reservationColumnDateSelections[column.key] = selectedDates.size === values.length
      ? null
      : new Set(selectedDates);
    popover.remove();
    renderReservations();
  });

  document.body.append(popover);
  positionExcelFilterPopover(popover, button);
  renderTree();
  search.focus();

  const closeOnOutside = (event) => {
    if (!popover.contains(event.target)) {
      popover.remove();
      document.removeEventListener("click", closeOnOutside);
    }
  };
  document.addEventListener("click", closeOnOutside);
}

function positionExcelFilterPopover(popover, button) {
  const buttonRect = (button || document.activeElement)?.getBoundingClientRect();
  if (buttonRect) {
    const left = Math.min(
      window.innerWidth - 280,
      Math.max(12, buttonRect.left),
    );
    popover.style.left = `${left}px`;
    popover.style.top = `${Math.min(window.innerHeight - 220, buttonRect.bottom + 6)}px`;
  }
}

function openExcelColumnFilter(column, button) {
  const existing = document.querySelector(".excel-filter-popover");
  if (existing) existing.remove();

  if (column.type === "date") {
    openExcelDateFilter(column, button);
    return;
  }

  const sourceReservations = reservationsInCurrentScope();
  const allValues = uniqueColumnValues(sourceReservations, column);
  const selectedValues = new Set(reservationColumnFilterValues[column.key] || allValues);

  const popover = makeElement("div", "excel-filter-popover");
  popover.setAttribute("role", "dialog");
  popover.setAttribute("aria-label", `Filtrar ${column.label}`);

  const heading = makeElement("div", "excel-filter-heading");
  heading.append(makeElement("strong", "", column.label));
  const closeButton = makeElement("button", "excel-filter-close", "×");
  closeButton.type = "button";
  closeButton.setAttribute("aria-label", "Fechar filtro");
  closeButton.addEventListener("click", () => popover.remove());
  heading.append(closeButton);
  popover.append(heading);

  const search = makeElement("input", "excel-filter-search");
  search.type = "search";
  search.placeholder = "Pesquisar valores";
  popover.append(search);

  const actions = makeElement("div", "excel-filter-actions");
  const selectAll = makeElement("button", "", "Selecionar tudo");
  const clearAll = makeElement("button", "", "Limpar");
  selectAll.type = "button";
  clearAll.type = "button";
  actions.append(selectAll, clearAll);
  popover.append(actions);

  const options = makeElement("div", "excel-filter-options");
  popover.append(options);

  function renderOptions() {
    const searchText = escapeFilterText(search.value);
    options.replaceChildren();
    for (const value of allValues) {
      if (searchText && !escapeFilterText(value).includes(searchText)) continue;
      const option = makeElement("label", "excel-filter-option");
      const checkbox = makeElement("input", "");
      checkbox.type = "checkbox";
      checkbox.checked = selectedValues.has(value);
      checkbox.addEventListener("change", () => {
        if (checkbox.checked) selectedValues.add(value);
        else selectedValues.delete(value);
      });
      option.append(checkbox);
      option.append(makeElement("span", "", value));
      options.append(option);
    }
  }

  search.addEventListener("input", renderOptions);
  selectAll.addEventListener("click", () => {
    for (const value of allValues) selectedValues.add(value);
    renderOptions();
  });
  clearAll.addEventListener("click", () => {
    selectedValues.clear();
    renderOptions();
  });

  const apply = makeElement("button", "excel-filter-apply", "Aplicar");
  apply.type = "button";
  apply.addEventListener("click", () => {
    if (selectedValues.size === allValues.length) {
      reservationColumnFilterValues[column.key] = null;
    } else {
      reservationColumnFilterValues[column.key] = new Set(selectedValues);
    }
    popover.remove();
    renderReservations();
  });
  popover.append(apply);

  document.body.append(popover);
  positionExcelFilterPopover(popover, button);
  renderOptions();
  search.focus();

  const closeOnOutside = (event) => {
    if (!popover.contains(event.target)) {
      popover.remove();
      document.removeEventListener("click", closeOnOutside);
    }
  };
  document.addEventListener("click", closeOnOutside);
}

function addDetail(label, value) {
  const item = makeElement("div", "detail-item");
  item.append(makeElement("span", "", label));
  item.append(makeElement("strong", "", value === "" ? "—" : value));
  elements.dialogDetails.append(item);
}

function openReservation(reservation) {
  elements.dialog.dataset.reservationId = reservation.id || "";
  const guestName = reservation.guest || "Hóspede sem nome";
  elements.dialogGuest.textContent = guestName;
  elements.dialogSubtitle.textContent = [
    reservation.unit || "Unidade não designada",
    `${formatDate(reservation.checkIn)} – ${formatDate(reservation.checkOut)}`,
  ].join(" · ");
  elements.dialogDetails.replaceChildren();

  const totalGuests = Number(reservation.adults || 0) + Number(reservation.children || 0);
  const details = [
    ["Status", statusLabels[reservation.status] || reservation.status || "Sem status"],
    ["Origem", reservation.source],
    ["Hóspedes", totalGuests ? `${totalGuests} (${reservation.adults || 0} adultos, ${reservation.children || 0} crianças)` : "—"],
    ["Diárias", reservation.nights],
    ["Data da reserva", formatDate(reservation.reservationDate)],
    ["Preço", formatCurrency(reservation.price)],
    ["Comissão", formatCurrency(reservation.commission)],
    ["Limpeza", formatCurrency(reservation.cleaningFee)],
    ["Líquido", formatCurrency(reservation.net)],
    ["Valor recebido", formatCurrency(reservation.receivedAmount)],
    ["Recebimento", statusLabels[reservation.paymentStatus] || reservation.paymentStatus],
    ["Pagamento esperado", formatDate(reservation.expectedPayment)],
  ];
  for (const [label, value] of details) addDetail(label, String(value ?? ""));

  elements.dialogNotes.textContent = reservation.notes || "Sem observações.";
  elements.dialogNotesWrap.hidden = !reservation.notes;
  elements.dialog.showModal();
}

function renderAll() {
  renderSummary();
  renderCalendar();
  renderSelectedDate();
  renderReservations();
  if (!elements.cleaningsView.hidden) renderCleanings();
}

function changeMonth(offset) {
  const { year, month } = selectedMonthParts();
  const next = new Date(year, month + offset, 1, 12);
  elements.monthPicker.value = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}`;
  selectedDate = isoDate(next);
  renderAll();
}

function setActiveView(view) {
  activeView = view;
  elements.calendarView.hidden = view !== "calendar";
  elements.reservationsView.hidden = view !== "reservations";
  elements.cleaningsView.hidden = view !== "cleanings";
  if (view === "cleanings") renderCleanings();
  for (const button of document.querySelectorAll(".tab-button")) {
    const isActive = button.dataset.view === view;
    button.classList.toggle("is-active", isActive);
    button.setAttribute("aria-pressed", String(isActive));
  }
}

function initialMonth() {
  const today = new Date();
  const thisMonth = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`;
  const months = [...new Set(dataset.reservations
    .flatMap((reservation) => [reservation.checkIn, reservation.checkOut])
    .filter(Boolean)
    .map((day) => day.slice(0, 7)))]
    .sort();
  if (months.includes(thisMonth)) return thisMonth;
  return months.at(-1) || thisMonth;
}

async function initialize() {
  try {
    const response = await fetch("./data.json");
    if (!response.ok) throw new Error(`Não foi possível carregar os dados (HTTP ${response.status}).`);
    dataset = await response.json();
    if (!Array.isArray(dataset.units) || !Array.isArray(dataset.reservations)) {
      throw new Error("O arquivo de dados está incompleto ou em formato inválido.");
    }
    importedCleaningExtras = cleaningModel.importedExtras(dataset.cleanings || [], dataset.reservations);
    const savedCleanings = localStorage.getItem(cleaningStorageKey);
    if (savedCleanings) {
      const settings = JSON.parse(savedCleanings);
      if (!Array.isArray(settings.rates) || !settings.overrides || typeof settings.overrides !== "object") {
        throw new Error("Os ajustes de limpeza salvos neste navegador estão em formato inválido.");
      }
      cleaningSettings = settings;
    }
    const snapshot = localStorage.getItem(reservationSnapshotStorageKey);
    if (snapshot !== null) {
      const saved = JSON.parse(snapshot);
      const reservations = Array.isArray(saved) ? saved : saved.reservations;
      if (!Array.isArray(reservations) || !reservations.every((record) => record && typeof record.id === "string")) {
        throw new Error("A lista de reservas importada neste navegador é inválida.");
      }
      dataset.reservations = reservations;
      if (!Array.isArray(saved)) {
        cleaningSettings = cleaningModel.validateSettings(saved.cleaningSettings);
        if (typeof saved.lastImportedFileName === "string") lastImportedFileName = saved.lastImportedFileName;
      }
      usingReservationSnapshot = true;
    } else {
      try {
        const newReservations = JSON.parse(localStorage.getItem(reservationNewStorageKey) || "[]");
        if (Array.isArray(newReservations)) {
          dataset.reservations.push(...newReservations);
        }
      } catch (_error) {
        localStorage.removeItem(reservationNewStorageKey);
      }
      try {
        const savedOverrides = JSON.parse(localStorage.getItem(reservationEditStorageKey) || "{}");
        for (const reservation of dataset.reservations) {
          if (savedOverrides[reservation.id]) {
            Object.assign(reservation, savedOverrides[reservation.id]);
          }
        }
      } catch (_error) {
        localStorage.removeItem(reservationEditStorageKey);
      }
    }

    elements.generatedAt.textContent = dataset.generatedAt
      ? formatDate(dataset.generatedAt.slice(0, 10))
      : "data não informada";
    for (const unit of dataset.units) {
      elements.unitFilter.append(new Option(unit, unit));
    }
    renderReservationColumnSelector();
    elements.monthPicker.value = initialMonth();
    elements.monthPicker.disabled = false;
    elements.importReservationsButton.disabled = false;
    elements.startupLastImport.textContent = lastImportedFileName
      ? `Último CSV importado neste navegador: ${lastImportedFileName}`
      : "Nome do último CSV importado não disponível neste navegador.";
    elements.cleaningScheduleButton.disabled = false;
    elements.unitFilter.disabled = false;
    elements.previousMonth.disabled = false;
    elements.nextMonth.disabled = false;

    const { year, month } = selectedMonthParts();
    const monthStart = isoDate(new Date(year, month, 1, 12));
    const monthEnd = isoDate(new Date(year, month + 1, 0, 12));
    elements.periodStart.value = monthStart;
    elements.periodEnd.value = monthEnd;
    const today = new Date();
    selectedDate = today.getFullYear() === year && today.getMonth() === month
      ? isoDate(today)
      : isoDate(new Date(year, month, 1, 12));
    renderAll();
    elements.startupImport.disabled = false;
  } catch (error) {
    elements.loadError.hidden = false;
    elements.loadError.textContent = `${error.message} Gere novamente o arquivo data.json e recarregue a página.`;
    elements.startupLastImport.textContent = "Não foi possível carregar os dados locais. Feche esta janela para ver o erro.";
  }
}

elements.startupImport.addEventListener("click", () => {
  elements.startupDialog.close();
  elements.importReservationsFile.click();
});
document.querySelector("#startup-view").addEventListener("click", () => elements.startupDialog.close());
elements.unitFilter.addEventListener("change", renderAll);
elements.monthPicker.addEventListener("change", () => {
  const { year, month } = selectedMonthParts();
  selectedDate = isoDate(new Date(year, month, 1, 12));
  renderAll();
});
elements.previousMonth.addEventListener("click", () => changeMonth(-1));
elements.nextMonth.addEventListener("click", () => changeMonth(1));
elements.reservationSearch.addEventListener("input", renderReservations);
elements.cleaningScheduleButton.addEventListener("click", () => {
  const text = cleaningModel.monthlySchedule(dataset.reservations, dataset.units, elements.monthPicker.value);
  elements.cleaningScheduleText.value = text;
  elements.cleaningScheduleMessage.textContent = text ? "" : "Nenhuma entrada ou saída neste mês.";
  elements.cleaningScheduleDialog.showModal();
});
document.querySelector("#close-cleaning-schedule").addEventListener("click", () => elements.cleaningScheduleDialog.close());
document.querySelector("#copy-cleaning-schedule").addEventListener("click", async () => {
  if (!elements.cleaningScheduleText.value) {
    elements.cleaningScheduleMessage.textContent = "Não há conteúdo para copiar.";
    return;
  }
  try {
    if (!navigator.clipboard?.writeText) throw new Error("Área de transferência indisponível.");
    await navigator.clipboard.writeText(elements.cleaningScheduleText.value);
    elements.cleaningScheduleMessage.textContent = "Conteúdo copiado.";
  } catch (_error) {
    elements.cleaningScheduleText.focus();
    elements.cleaningScheduleText.select();
    elements.cleaningScheduleMessage.textContent = "Não foi possível copiar automaticamente. Copie o texto selecionado manualmente.";
  }
});
document.querySelector("#cleaning-rates-button").addEventListener("click", () => {
  renderCleaningRates();
  elements.cleaningRatesForm.reset();
  elements.cleaningRatesForm.elements.start.value = `${elements.monthPicker.value}-01`;
  document.querySelector("#cleaning-rates-error").hidden = true;
  elements.cleaningRatesDialog.showModal();
});
document.querySelector("#close-cleaning-rates").addEventListener("click", () => elements.cleaningRatesDialog.close());
elements.cleaningRatesForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const form = elements.cleaningRatesForm;
  const start = form.elements.start.value;
  const end = form.elements.end.value || null;
  const error = document.querySelector("#cleaning-rates-error");
  if (end && end < start) {
    error.textContent = "A data final deve ser igual ou posterior à inicial.";
    error.hidden = false;
    return;
  }
  const replacement = {
    start, end,
    cleaning: Number(form.elements.cleaning.value),
    laundry: Number(form.elements.laundry.value),
  };
  const rates = cleaningModel.replaceRates(cleaningSettings.rates, replacement);
  if (saveCleaningSettings({ ...cleaningSettings, rates })) {
    error.hidden = true;
    renderCleaningRates();
    renderCleanings();
  }
});
document.querySelector("#close-cleaning-price").addEventListener("click", () => elements.cleaningPriceDialog.close());
elements.cleaningPriceForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const overrides = { ...cleaningSettings.overrides };
  for (const input of elements.cleaningPriceFields.querySelectorAll("input[data-cleaning-key]")) {
    const key = input.dataset.cleaningKey;
    const entry = { ...overrides[key] };
    if (input.value === "") delete entry.price;
    else entry.price = Number(input.value);
    if (Object.keys(entry).length) overrides[key] = entry;
    else delete overrides[key];
  }
  if (saveCleaningSettings({ ...cleaningSettings, overrides })) {
    elements.cleaningPriceDialog.close();
    renderCleanings();
  }
});
elements.newReservationButton.addEventListener("click", () => {
  const form = document.querySelector("#new-reservation-form");
  form.reset();
  form.elements.reservationDate.value = isoDate(new Date());
  form.elements.adults.value = "1";
  form.elements.children.value = "0";
  form.elements.status.value = "OK";
  form.elements.price.value = "0";
  form.elements.commission.value = "0";
  form.elements.cleaningFee.value = "0";
  form.elements.receivedAmount.value = "0";
  document.querySelector("#new-reservation-error").hidden = true;
  document.querySelector("#new-reservation-dialog").showModal();
});
document.querySelector("#close-new-reservation").addEventListener("click", () => {
  document.querySelector("#new-reservation-dialog").close();
});
document.querySelector("#cancel-new-reservation").addEventListener("click", () => {
  document.querySelector("#new-reservation-dialog").close();
});
elements.exportReservationsButton.addEventListener("click", exportReservationsSpreadsheet);
elements.importReservationsButton.addEventListener("click", () => elements.importReservationsFile.click());
elements.importReservationsFile.addEventListener("change", async () => {
  const file = elements.importReservationsFile.files[0];
  if (!file) return;
  try {
    const imported = reservationCsv.parse(await file.text());
    pendingReservationImport = reservationCsv.compare(
      imported, dataset.reservations, () => `import-${crypto.randomUUID()}`,
    );
    pendingReservationImport.fileName = file.name;
    const sourceSettings = imported.cleaningSettings
      ? cleaningModel.validateSettings(imported.cleaningSettings) : cleaningSettings;
    pendingReservationImport.cleaningSettings = cleaningModel.reconcileImport(
      dataset.reservations, pendingReservationImport.records, sourceSettings, importedCleaningExtras, dataset.units,
    );
    const { added, changed, removed } = pendingReservationImport;
    elements.importReservationsSummary.textContent =
      `${added.length} adicionada(s), ${changed.length} alterada(s), ${removed.length} removida(s).`
      + (imported.hasIds ? "" : " CSV antigo sem IDs: confira possíveis adições e remoções que sejam a mesma reserva.");
    elements.importReservationsDifferences.replaceChildren();
    const describe = (record) => `${record.guest || "Sem hóspede"} · ${record.unit || "sem unidade"} · ${record.checkIn ? formatDate(record.checkIn) : "sem check-in"}`;
    function section(title, items, render) {
      if (!items.length) return;
      const heading = makeElement("h3", "", title);
      const list = makeElement("ul");
      for (const item of items) {
        const li = makeElement("li");
        render(li, item);
        list.append(li);
      }
      elements.importReservationsDifferences.append(heading, list);
    }
    section("Adicionadas pelo CSV", added, (li, item) => { li.textContent = describe(item); });
    section("Removidas da lista local", removed, (li, item) => { li.textContent = describe(item); });
    section("Alteradas pelo CSV", changed, (li, item) => {
      li.append(makeElement("strong", "", describe(item.before)));
      const details = makeElement("ul");
      for (const difference of item.differences) {
        const value = (entry) => entry == null || entry === "" ? "(vazio)" : String(entry);
        details.append(makeElement("li", "", `${difference.label}: ${value(difference.before)} → ${value(difference.after)}`));
      }
      li.append(details);
    });
    const newSettings = pendingReservationImport.cleaningSettings;
    const beforeCheckouts = cleaningModel.checkoutKeys(dataset.reservations.filter((item) => dataset.units.includes(item.unit)));
    const afterCheckouts = cleaningModel.checkoutKeys(pendingReservationImport.records.filter((item) => dataset.units.includes(item.unit)));
    const checkoutChanges = [...new Set([...beforeCheckouts, ...afterCheckouts])].sort()
      .filter((key) => beforeCheckouts.has(key) !== afterCheckouts.has(key))
      .map((key) => {
        const [date, unit] = key.split("|");
        return `${formatDate(date)} · ${unit}: ${afterCheckouts.has(key) ? "incluir serviços com valores do período" : "retirar serviços previstos"}`;
      });
    section("Programação por check-out", checkoutChanges, (li, item) => { li.textContent = item; });
    const rateDescription = (rate) =>
      `${formatDate(rate.start)} a ${rate.end ? formatDate(rate.end) : "sem fim"}: limpeza ${formatCurrency(rate.cleaning)}, enxoval ${formatCurrency(rate.laundry)}`;
    const oldRates = cleaningSettings.rates.map(rateDescription);
    const newRates = newSettings.rates.map(rateDescription);
    const rateDifferences = [
      ...oldRates.filter((rate) => !newRates.includes(rate)).map((rate) => `Removido: ${rate}`),
      ...newRates.filter((rate) => !oldRates.includes(rate)).map((rate) => `Novo: ${rate}`),
    ];
    section("Valores de limpeza por período", rateDifferences, (li, item) => { li.textContent = item; });
    const overrideDescription = (entry) => {
      if (!entry || !Object.keys(entry).length) return "padrão automático";
      const state = entry.checked === undefined ? "marcação automática" : entry.checked ? "marcado" : "desmarcado";
      return `${state}; ${entry.price === undefined ? "valor do período" : formatCurrency(entry.price)}`;
    };
    const keys = new Set([...Object.keys(cleaningSettings.overrides), ...Object.keys(newSettings.overrides)]);
    const cleaningDifferences = [...keys].sort().flatMap((key) => {
      const before = overrideDescription(cleaningSettings.overrides[key]);
      const after = overrideDescription(newSettings.overrides[key]);
      return before === after ? [] : [{ key, before, after }];
    });
    section("Ajustes pontuais de limpeza", cleaningDifferences, (li, item) => {
      const [date, unit, service] = item.key.split("|");
      li.textContent = `${formatDate(date)} · ${unit} · ${service === "cleaning" ? "Limpeza" : "Enxoval"}: ${item.before} → ${item.after}`;
    });
    if (!added.length && !changed.length && !removed.length && !checkoutChanges.length && !rateDifferences.length && !cleaningDifferences.length) {
      elements.importReservationsDifferences.append(makeElement("p", "", "Nenhuma divergência encontrada."));
    }
    if (!imported.cleaningSettings) {
      elements.importReservationsDifferences.prepend(makeElement("p", "", "CSV antigo sem ajustes de limpeza: valores e marcações locais serão mantidos, exceto nas saídas alteradas."));
    }
    elements.importReservationsError.hidden = true;
    elements.importReservationsDialog.showModal();
  } catch (error) {
    alert(`Não foi possível importar o CSV: ${error.message}`);
  } finally {
    elements.importReservationsFile.value = "";
  }
});
function closeReservationImport() {
  pendingReservationImport = null;
  elements.importReservationsDialog.close();
}
document.querySelector("#close-reservation-import").addEventListener("click", closeReservationImport);
document.querySelector("#cancel-reservation-import").addEventListener("click", closeReservationImport);
document.querySelector("#confirm-reservation-import").addEventListener("click", () => {
  if (!pendingReservationImport) return;
  try {
    localStorage.setItem(reservationSnapshotStorageKey, JSON.stringify({
      reservations: pendingReservationImport.records,
      cleaningSettings: pendingReservationImport.cleaningSettings,
      lastImportedFileName: pendingReservationImport.fileName,
    }));
  } catch (error) {
    elements.importReservationsError.textContent = `Não foi possível salvar neste navegador: ${error.message}`;
    elements.importReservationsError.hidden = false;
    return;
  }
  dataset.reservations = pendingReservationImport.records;
  cleaningSettings = pendingReservationImport.cleaningSettings;
  lastImportedFileName = pendingReservationImport.fileName;
  usingReservationSnapshot = true;
  elements.importReservationsStatus.textContent = `${dataset.reservations.length} reserva(s) e ajustes de limpeza salvos neste navegador.`;
  closeReservationImport();
  renderAll();
});
document.querySelector("#new-reservation-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const formData = new FormData(form);
  const checkIn = formData.get("checkIn");
  const checkOut = formData.get("checkOut");
  const unit = formData.get("unit");
  const errorElement = document.querySelector("#new-reservation-error");

  if (!checkIn || !checkOut) {
    errorElement.textContent = "Informe as datas de check-in e check-out.";
    errorElement.hidden = false;
    return;
  }
  if (checkOut <= checkIn) {
    errorElement.textContent = "O check-out deve ser posterior ao check-in.";
    errorElement.hidden = false;
    return;
  }

  const status = formData.get("status");
  if (["OK", "REPASSADA", "BLOQUEADO"].includes(status)) {
    const conflict = findReservationConflict(unit, checkIn, checkOut);
    if (conflict) {
      errorElement.textContent =
        `Conflito de unidade ${unit}: já existe reserva de `
        + `${formatDate(conflict.checkIn)} até ${formatDate(conflict.checkOut)} `
        + `(${conflict.guest || "hóspede sem nome"}).`;
      errorElement.hidden = false;
      return;
    }
  }

  const reservation = {
    id: `portal-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    sheetRow: null,
    guest: String(formData.get("guest")).trim(),
    checkIn,
    checkOut,
    adults: Number(formData.get("adults") || 0),
    children: Number(formData.get("children") || 0),
    nights: null,
    reservationDate: formData.get("reservationDate") || isoDate(new Date()),
    status,
    unit,
    price: Number(formData.get("price") || 0),
    commission: Number(formData.get("commission") || 0),
    cleaningFee: Number(formData.get("cleaningFee") || 0),
    net: null,
    notes: String(formData.get("notes") || ""),
    source: String(formData.get("source") || ""),
    expectedPayment: null,
    receivedAmount: Number(formData.get("receivedAmount") || 0),
    paymentStatus: "-",
    month: "",
    support: "",
    date: null,
    check: null,
    distribution: null,
    checkText: "",
    isNewPortalReservation: true,
  };
  calculateReservationFields(reservation);
  dataset.reservations.push(reservation);
  try {
    saveNewReservations();
  } catch (error) {
    dataset.reservations.pop();
    errorElement.textContent = `Não foi possível salvar a reserva neste navegador: ${error.message}`;
    errorElement.hidden = false;
    return;
  }
  document.querySelector("#new-reservation-dialog").close();
  renderAll();
});
elements.reservationPeriodMode?.addEventListener("change", () => {
  renderReservations();
});
const newReservationForm = document.querySelector("#new-reservation-form");
newReservationForm.elements.status.addEventListener("change", () => {
  if (newReservationForm.elements.status.value === "BLOQUEADO") {
    if (!newReservationForm.elements.guest.value) {
      newReservationForm.elements.guest.value = "Bloqueio Proprietário";
    }
    newReservationForm.elements.adults.value = "5";
    newReservationForm.elements.children.value = "0";
    newReservationForm.elements.price.value = "0";
    newReservationForm.elements.commission.value = "0";
    newReservationForm.elements.cleaningFee.value = "0";
    newReservationForm.elements.source.value = "Bloqueado";
  }
});
elements.columnSelectorButton.addEventListener("click", () => {
  const isHidden = elements.columnSelector.hidden;
  elements.columnSelector.hidden = !isHidden;
  elements.columnSelectorButton.setAttribute("aria-expanded", String(isHidden));
});
document.addEventListener("click", (event) => {
  if (
    !elements.columnSelector.hidden
    && !elements.columnSelector.contains(event.target)
    && event.target !== elements.columnSelectorButton
  ) {
    elements.columnSelector.hidden = true;
    elements.columnSelectorButton.setAttribute("aria-expanded", "false");
  }
});
elements.calendarFormat.addEventListener("change", () => {
  activeCalendarFormat = elements.calendarFormat.value;
  renderAll();
});
elements.customPeriodToggle.addEventListener("change", () => {
  const active = elements.customPeriodToggle.checked;
  elements.periodStart.disabled = !active;
  elements.periodEnd.disabled = !active;
  elements.periodDates.classList.toggle("is-active", active);
  elements.monthPicker.disabled = active;
  elements.previousMonth.disabled = active;
  elements.nextMonth.disabled = active;
  if (active && (!elements.periodStart.value || !elements.periodEnd.value)) {
    const period = activePeriod();
    elements.periodStart.value = period.start;
    elements.periodEnd.value = period.end;
  }
  if (active && elements.periodStart.value <= elements.periodEnd.value) {
    selectedDate = elements.periodStart.value;
  }
  renderAll();
});
elements.periodStart.addEventListener("change", () => {
  if (elements.periodStart.value > elements.periodEnd.value) {
    elements.periodEnd.value = elements.periodStart.value;
  }
  selectedDate = elements.periodStart.value;
  renderAll();
});
elements.periodEnd.addEventListener("change", () => {
  if (elements.periodEnd.value < elements.periodStart.value) {
    elements.periodStart.value = elements.periodEnd.value;
  }
  selectedDate = elements.periodStart.value;
  renderAll();
});
document.querySelector("#close-dialog").addEventListener("click", () => elements.dialog.close());
document.querySelector("#edit-from-details").addEventListener("click", () => {
  const reservationId = elements.dialog.dataset.reservationId;
  const reservation = dataset.reservations.find((item) => item.id === reservationId);
  if (!reservation) return;
  elements.dialog.close();
  openReservationEditor(reservation);
});
const closeEditDialog = document.querySelector("#close-edit-dialog");
const cancelEdit = document.querySelector("#cancel-edit");
const cancelReservation = document.querySelector("#cancel-reservation");
closeEditDialog.addEventListener("click", () => elements.editDialog.close());
cancelEdit.addEventListener("click", () => elements.editDialog.close());
cancelReservation.addEventListener("click", () => {
  const reservation = dataset.reservations.find((item) => item.id === editingReservationId);
  if (!reservation) return;
  if (!window.confirm("Cancelar esta reserva?")) return;

  const previous = { ...reservation };
  reservation.status = "CANCELADA";
  reservation.unit = "-";
  reservation.price = 0;
  reservation.commission = 0;
  reservation.cleaningFee = 0;
  reservation.net = 0;
  reservation.receivedAmount = 0;
  calculateReservationFields(reservation);
  try {
    saveReservationOverrides();
  } catch (error) {
    Object.assign(reservation, previous);
    alert(`Não foi possível salvar o cancelamento neste navegador: ${error.message}`);
    return;
  }
  elements.editDialog.close();
  renderAll();
});
elements.editForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const reservation = dataset.reservations.find((item) => item.id === editingReservationId);
  if (!reservation) return;

  const previous = { ...reservation };
  for (const column of reservationColumns) {
    if (column.key === "guests" || calculatedReservationFields.has(column.key)) continue;
    const input = elements.editForm.elements.namedItem(column.key);
    if (!input) continue;
    if (column.type === "number" || column.type === "currency") {
      reservation[column.key] = input.value === "" ? null : Number(input.value);
    } else if (column.key === "status") {
      reservation.status = input.value;
    } else if (column.key === "paymentStatus") {
      reservation.paymentStatus = input.value;
    } else {
      reservation[column.key] = input.value;
    }
  }

  calculateReservationFields(reservation);
  try {
    saveReservationOverrides();
  } catch (error) {
    Object.assign(reservation, previous);
    alert(`Não foi possível salvar a reserva neste navegador: ${error.message}`);
    return;
  }
  elements.editDialog.close();
  renderAll();
});
for (const button of document.querySelectorAll(".tab-button")) {
  button.addEventListener("click", () => setActiveView(button.dataset.view));
}

elements.startupDialog.showModal();
initialize();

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
  CANCELADO: "Cancelada",
  REPASSADA: "Repassada",
  "": "Sem status",
};

const elements = {
  generatedAt: document.querySelector("#generated-at"),
  unitFilter: document.querySelector("#unit-filter"),
  monthPicker: document.querySelector("#month-picker"),
  previousMonth: document.querySelector("#previous-month"),
  nextMonth: document.querySelector("#next-month"),
  summaryReservations: document.querySelector("#summary-reservations"),
  summaryOccupied: document.querySelector("#summary-occupied"),
  summaryFree: document.querySelector("#summary-free"),
  calendarTitle: document.querySelector("#calendar-title"),
  calendarGrid: document.querySelector("#calendar-grid"),
  selectedDateTitle: document.querySelector("#selected-date-title"),
  selectedDateContent: document.querySelector("#selected-date-content"),
  reservationSearch: document.querySelector("#reservation-search"),
  reservationCount: document.querySelector("#reservation-count"),
  reservationRows: document.querySelector("#reservation-rows"),
  calendarView: document.querySelector("#calendar-view"),
  reservationsView: document.querySelector("#reservations-view"),
  loadError: document.querySelector("#load-error"),
  dialog: document.querySelector("#reservation-dialog"),
  dialogGuest: document.querySelector("#dialog-guest"),
  dialogSubtitle: document.querySelector("#dialog-subtitle"),
  dialogDetails: document.querySelector("#dialog-details"),
  dialogNotesWrap: document.querySelector("#dialog-notes-wrap"),
  dialogNotes: document.querySelector("#dialog-notes"),
};

let dataset;
let selectedDate;
let activeView = "calendar";

function localDate(isoDate) {
  return new Date(`${isoDate}T12:00:00`);
}

function isoDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatDate(value, options = { day: "2-digit", month: "short", year: "numeric" }) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("pt-BR", options).format(localDate(value));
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
    if (!isConfirmed(reservation) || !reservation.checkIn || !reservation.checkOut) {
      return false;
    }
    return reservation.unit === unit
      && reservation.checkIn <= day
      && day < reservation.checkOut;
  });
}

function makeElement(tag, className, content) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (content !== undefined && content !== null) node.textContent = content;
  return node;
}

function unitStatus(day, unit) {
  return dataset.calendar[day]?.[unit] ?? { state: "unknown", rate: null };
}

function displayState(day, unit) {
  const status = unitStatus(day, unit);
  const hasBooking = reservationsForDate(day, unit).length > 0;
  return hasBooking && status.state !== "reserved" ? "conflict" : status.state;
}

function calendarStatusLabel(day, unit) {
  const status = unitStatus(day, unit);
  const bookings = reservationsForDate(day, unit);
  if (bookings.length > 0 && status.state !== "reserved") {
    return `${stateLabels.conflict} · ${bookings[0].guest || "Reserva"}`;
  }
  if (status.state === "reserved" && bookings.length > 0) {
    return `Reserva · ${bookings[0].guest || "Hóspede"}`;
  }
  return stateLabels[status.state] || stateLabels.unknown;
}

function reservationsForUnitMonth(unit, year, month) {
  return dataset.reservations
    .filter((reservation) => (
      reservation.unit === unit
      && isConfirmed(reservation)
      && overlapsMonth(reservation, year, month)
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
  if (source.includes("airbnb")) return "source-airbnb";
  if (source.includes("booking")) return "source-booking";
  if (source.includes("direto")) return "source-direct";
  return "source-default";
}

function renderCalendar() {
  const { year, month } = selectedMonthParts();
  elements.calendarTitle.textContent = `${monthNames[month][0].toUpperCase()}${monthNames[month].slice(1)} ${year}`;
  elements.calendarGrid.replaceChildren();

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const units = selectedUnit() === "all" ? dataset.units : [selectedUnit()];
  const gridTemplate = `var(--unit-width) repeat(${daysInMonth}, var(--day-width))`;
  const header = makeElement("div", "timeline-header");
  header.style.gridTemplateColumns = gridTemplate;
  header.setAttribute("role", "row");
  const unitHeading = makeElement("div", "timeline-unit-heading", "UNIDADE");
  unitHeading.setAttribute("role", "columnheader");
  header.append(unitHeading);

  for (let dayNumber = 1; dayNumber <= daysInMonth; dayNumber += 1) {
    const current = new Date(year, month, dayNumber, 12);
    const day = isoDate(current);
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
    heading.append(makeElement("strong", "", String(dayNumber)));
    heading.append(makeElement("span", "", weekDays[current.getDay()]));
    heading.addEventListener("click", () => selectCalendarDate(day));
    header.append(heading);
  }
  elements.calendarGrid.append(header);

  const body = makeElement("div", "timeline-body");
  for (const unit of units) {
    const reservations = reservationsForUnitMonth(unit, year, month);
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
      laneRow.style.gridTemplateColumns = `repeat(${daysInMonth}, var(--day-width))`;
      laneRow.setAttribute("role", "row");

      for (let dayNumber = 1; dayNumber <= daysInMonth; dayNumber += 1) {
        const day = isoDate(new Date(year, month, dayNumber, 12));
        const state = displayState(day, unit);
        const cell = makeElement("button", `timeline-cell ${state}`);
        cell.type = "button";
        cell.style.gridColumn = String(dayNumber);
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
        const monthStart = `${year}-${String(month + 1).padStart(2, "0")}-01`;
        const monthEnd = isoDate(new Date(year, month, daysInMonth, 12));
        const visibleStart = reservation.checkIn < monthStart ? monthStart : reservation.checkIn;
        const visibleEnd = reservation.checkOut > monthEnd ? monthEnd : reservation.checkOut;
        const startDay = Number(visibleStart.slice(8, 10));
        const endDay = Number(visibleEnd.slice(8, 10));
        const spanDays = Math.max(1, endDay - startDay + (reservation.checkOut > monthEnd ? 1 : 0));
        const bar = makeElement("button", `timeline-reservation ${reservationTone(reservation)}`);
        bar.type = "button";
        bar.style.setProperty("--start-day", String(startDay - 1));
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
        `A reserva está confirmada em DADOS RESERVAS, mas o calendário marca esta data como ${stateLabels[status.state] || stateLabels.unknown}.`,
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

function renderSummary() {
  const { year, month } = selectedMonthParts();
  const unit = selectedUnit();
  const unitReservations = dataset.reservations.filter((reservation) => (
    (unit === "all" || reservation.unit === unit)
    && isConfirmed(reservation)
    && overlapsMonth(reservation, year, month)
  ));
  let occupied = 0;
  let free = 0;

  for (const [day, unitData] of Object.entries(dataset.calendar)) {
    const date = localDate(day);
    if (date.getFullYear() !== year || date.getMonth() !== month) continue;
    const units = unit === "all" ? dataset.units : [unit];
    for (const code of units) {
      const hasBooking = reservationsForDate(day, code).length > 0;
      if (unitData[code]?.state === "reserved" || hasBooking) occupied += 1;
      if (unitData[code]?.state === "free" && !hasBooking) free += 1;
    }
  }

  elements.summaryReservations.textContent = String(unitReservations.length);
  elements.summaryOccupied.textContent = String(occupied);
  elements.summaryFree.textContent = String(free);
}

function renderReservations() {
  const { year, month } = selectedMonthParts();
  const unit = selectedUnit();
  const query = elements.reservationSearch.value.trim().toLocaleLowerCase("pt-BR");
  const reservations = dataset.reservations
    .filter((reservation) => (
      (unit === "all" || reservation.unit === unit)
      && overlapsMonth(reservation, year, month)
      && [
        reservation.guest,
        reservation.unit,
        reservation.source,
        reservation.status,
        reservation.notes,
      ].join(" ").toLocaleLowerCase("pt-BR").includes(query)
    ))
    .sort((left, right) => (left.checkIn || "").localeCompare(right.checkIn || ""));

  elements.reservationRows.replaceChildren();
  elements.reservationCount.textContent = `${reservations.length} ${reservations.length === 1 ? "reserva" : "reservas"} no período`;

  if (!reservations.length) {
    const row = makeElement("tr");
    const cell = makeElement("td", "empty-row", "Nenhuma reserva encontrada neste período.");
    cell.colSpan = 8;
    row.append(cell);
    elements.reservationRows.append(row);
    return;
  }

  for (const reservation of reservations) {
    const row = makeElement("tr");
    const guestCell = makeElement("td");
    const guestButton = makeElement("button", "table-booking", reservation.guest || "Hóspede sem nome");
    guestButton.type = "button";
    guestButton.addEventListener("click", () => openReservation(reservation));
    guestCell.append(guestButton);

    const totalGuests = Number(reservation.adults || 0) + Number(reservation.children || 0);
    const status = reservation.status || "";
    const cells = [
      guestCell,
      makeElement("td", "", reservation.unit || "—"),
      makeElement("td", "", formatDate(reservation.checkIn)),
      makeElement("td", "", formatDate(reservation.checkOut)),
      makeElement("td", "", totalGuests ? String(totalGuests) : "—"),
      makeElement("td", "", statusLabels[status] || status || "Sem status"),
      makeElement("td", "", reservation.source || "—"),
      makeElement("td", "numeric", formatCurrency(reservation.net)),
    ];
    for (const cell of cells) row.append(cell);
    elements.reservationRows.append(row);
  }
}

function addDetail(label, value) {
  const item = makeElement("div", "detail-item");
  item.append(makeElement("span", "", label));
  item.append(makeElement("strong", "", value === "" ? "—" : value));
  elements.dialogDetails.append(item);
}

function openReservation(reservation) {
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
  for (const button of document.querySelectorAll(".tab-button")) {
    const isActive = button.dataset.view === view;
    button.classList.toggle("is-active", isActive);
    button.setAttribute("aria-pressed", String(isActive));
  }
}

function initialMonth(calendar) {
  const today = new Date();
  const thisMonth = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`;
  const months = [...new Set(Object.keys(calendar).map((day) => day.slice(0, 7)))].sort();
  if (months.includes(thisMonth)) return thisMonth;
  return months.at(-1) || thisMonth;
}

async function initialize() {
  try {
    const response = await fetch("./data.json");
    if (!response.ok) throw new Error(`Não foi possível carregar os dados (HTTP ${response.status}).`);
    dataset = await response.json();
    if (!Array.isArray(dataset.units) || !Array.isArray(dataset.reservations) || !dataset.calendar) {
      throw new Error("O arquivo de dados está incompleto ou em formato inválido.");
    }

    elements.generatedAt.textContent = dataset.generatedAt
      ? formatDate(dataset.generatedAt.slice(0, 10))
      : "data não informada";
    for (const unit of dataset.units) {
      elements.unitFilter.append(new Option(unit, unit));
    }
    elements.monthPicker.value = initialMonth(dataset.calendar);
    elements.monthPicker.disabled = false;
    elements.unitFilter.disabled = false;
    elements.previousMonth.disabled = false;
    elements.nextMonth.disabled = false;

    const { year, month } = selectedMonthParts();
    const today = new Date();
    selectedDate = today.getFullYear() === year && today.getMonth() === month
      ? isoDate(today)
      : isoDate(new Date(year, month, 1, 12));
    renderAll();
  } catch (error) {
    elements.loadError.hidden = false;
    elements.loadError.textContent = `${error.message} Gere novamente o arquivo data.json e recarregue a página.`;
  }
}

elements.unitFilter.addEventListener("change", renderAll);
elements.monthPicker.addEventListener("change", () => {
  const { year, month } = selectedMonthParts();
  selectedDate = isoDate(new Date(year, month, 1, 12));
  renderAll();
});
elements.previousMonth.addEventListener("click", () => changeMonth(-1));
elements.nextMonth.addEventListener("click", () => changeMonth(1));
elements.reservationSearch.addEventListener("input", renderReservations);
document.querySelector("#close-dialog").addEventListener("click", () => elements.dialog.close());
for (const button of document.querySelectorAll(".tab-button")) {
  button.addEventListener("click", () => setActiveView(button.dataset.view));
}

initialize();

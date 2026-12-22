const cleaningModel = (() => {
  const defaultRates = [
    { start: "2024-01-01", end: "2024-01-31", cleaning: 70, laundry: 50 },
    { start: "2024-02-01", end: "2025-07-31", cleaning: 60, laundry: 50 },
    { start: "2025-08-01", end: "2026-09-30", cleaning: 60, laundry: 60 },
    { start: "2026-10-01", end: null, cleaning: 65, laundry: 65 },
  ];

  function adjacentDay(date, offset) {
    const value = new Date(`${date}T12:00:00Z`);
    value.setUTCDate(value.getUTCDate() + offset);
    return value.toISOString().slice(0, 10);
  }

  function replaceRates(rates, replacement) {
    const result = [];
    for (const rate of rates) {
      if ((rate.end && rate.end < replacement.start)
          || (replacement.end && rate.start > replacement.end)) {
        result.push(rate);
        continue;
      }
      if (rate.start < replacement.start) {
        result.push({ ...rate, end: adjacentDay(replacement.start, -1) });
      }
      if (replacement.end && (!rate.end || rate.end > replacement.end)) {
        result.push({ ...rate, start: adjacentDay(replacement.end, 1) });
      }
    }
    result.push(replacement);
    return result.sort((a, b) => a.start.localeCompare(b.start));
  }

  function isScheduled(reservation) {
    return ["OK", "BLOQUEADO", "REPASSADA"].includes(reservation.status);
  }

  function checkoutKeys(reservations) {
    return new Set(reservations
      .filter((reservation) => (
        isScheduled(reservation) && reservation.checkOut && reservation.unit
      ))
      .map((reservation) => `${reservation.checkOut}|${reservation.unit}`));
  }

  function monthlySchedule(reservations, units, month) {
    const days = new Map();
    const knownUnits = new Set(units);
    for (const reservation of reservations) {
      if (!isScheduled(reservation) || !knownUnits.has(reservation.unit)) continue;
      for (const [field, section] of [["checkOut", "departures"], ["checkIn", "arrivals"]]) {
        const date = reservation[field];
        if (!date || date.slice(0, 7) !== month) continue;
        if (!days.has(date)) days.set(date, { departures: new Set(), arrivals: [] });
        const day = days.get(date);
        if (section === "departures") day.departures.add(reservation.unit);
        else day.arrivals.push(reservation);
      }
    }

    return [...days.keys()].sort().map((date) => {
      const { departures, arrivals } = days.get(date);
      const dayName = new Intl.DateTimeFormat("pt-BR", {
        weekday: "long", timeZone: "UTC",
      }).format(new Date(`${date}T12:00:00Z`));
      const title = `*${dayName}, ${date.slice(8, 10)}/${date.slice(5, 7)}*`;
      const outgoing = units.filter((unit) => departures.has(unit)).map((unit) => `• ${unit}`);
      arrivals.sort((a, b) => units.indexOf(a.unit) - units.indexOf(b.unit));
      const incoming = arrivals.map((reservation) => {
        const { adults, children } = reservation;
        const total = Number(adults) + Number(children);
        const guests = adults == null || children == null
          ? "número de pessoas não informado"
          : `${total} ${total === 1 ? "pessoa" : "pessoas"}`;
        const sameDay = departures.has(reservation.unit) ? " (mesmo dia)" : "";
        return `• ${reservation.unit} - ${guests}${sameDay}`;
      });
      const sections = [];
      if (outgoing.length) sections.push(["Saídas:", ...outgoing].join("\n"));
      if (incoming.length) sections.push(["Entradas:", ...incoming].join("\n"));
      return `${title}\n${sections.join("\n\n")}`;
    }).join("\n\n");
  }

  function importedExtras(records, reservations) {
    const checkouts = checkoutKeys(reservations);
    const extras = new Set();
    for (const record of records) {
      const key = `${record.date}|${record.unit}`;
      if (checkouts.has(key)) continue;
      for (const service of ["cleaning", "laundry"]) {
        if (record[service]) extras.add(`${key}|${service}`);
      }
    }
    return extras;
  }

  function serviceState(date, unit, service, checkouts, extras, overrides, rates) {
    const key = `${date}|${unit}|${service}`;
    const saved = overrides[key] || {};
    const checked = saved.checked ?? (
      checkouts.has(`${date}|${unit}`) || extras.has(key)
    );
    const rate = rates.find((entry) => entry.start <= date && (!entry.end || date <= entry.end));
    const price = saved.price ?? rate?.[service] ?? null;
    return { checked, price, customized: saved.price != null };
  }

  return { defaultRates, replaceRates, checkoutKeys, monthlySchedule, importedExtras, serviceState };
})();

if (typeof module !== "undefined") module.exports = cleaningModel;

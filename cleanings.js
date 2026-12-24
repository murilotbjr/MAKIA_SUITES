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

  function validateSettings(settings) {
    const validDate = (date) => {
      if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
      const value = new Date(`${date}T00:00:00Z`);
      return !Number.isNaN(value.valueOf()) && value.toISOString().slice(0, 10) === date;
    };
    const validAmount = (value) => typeof value === "number" && Number.isFinite(value) && value >= 0;
    if (!settings || typeof settings !== "object" || !Array.isArray(settings.rates)
        || !settings.rates.length || !settings.overrides
        || typeof settings.overrides !== "object" || Array.isArray(settings.overrides)) {
      throw new Error("Os ajustes de limpeza estão em formato inválido.");
    }
    let previousEnd = "";
    for (const rate of settings.rates) {
      if (!rate || !validDate(rate.start) || (rate.end !== null && !validDate(rate.end))
          || (rate.end && rate.end < rate.start) || !validAmount(rate.cleaning)
          || !validAmount(rate.laundry) || previousEnd === null
          || (previousEnd && rate.start <= previousEnd)) {
        throw new Error("Os valores de limpeza por período são inválidos ou sobrepostos.");
      }
      previousEnd = rate.end;
    }
    for (const [key, entry] of Object.entries(settings.overrides)) {
      const parts = key.split("|");
      if (parts.length !== 3 || !validDate(parts[0]) || !parts[1]
          || !["cleaning", "laundry"].includes(parts[2])
          || !entry || typeof entry !== "object" || Array.isArray(entry)
          || Object.keys(entry).some((name) => !["checked", "price"].includes(name))
          || ("checked" in entry && typeof entry.checked !== "boolean")
          || ("price" in entry && !validAmount(entry.price))) {
        throw new Error(`Ajuste de limpeza inválido: ${key}.`);
      }
    }
    return settings;
  }

  function reconcileImport(previous, next, settings, extras, units) {
    const before = checkoutKeys(previous.filter((reservation) => units.includes(reservation.unit)));
    const after = checkoutKeys(next.filter((reservation) => units.includes(reservation.unit)));
    const overrides = { ...settings.overrides };
    for (const key of new Set([...before, ...after])) {
      if (before.has(key) === after.has(key)) continue;
      for (const service of ["cleaning", "laundry"]) {
        const serviceKey = `${key}|${service}`;
        const entry = { ...overrides[serviceKey] };
        if (!after.has(key) && extras.has(serviceKey)) entry.checked = false;
        else delete entry.checked;
        if (after.has(key)) delete entry.price;
        if (Object.keys(entry).length) overrides[serviceKey] = entry;
        else delete overrides[serviceKey];
      }
    }
    return { ...settings, overrides };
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

  return { defaultRates, replaceRates, checkoutKeys, validateSettings, reconcileImport, monthlySchedule, importedExtras, serviceState };
})();

if (typeof module !== "undefined") module.exports = cleaningModel;

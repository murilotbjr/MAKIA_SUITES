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

  function checkoutKeys(reservations) {
    return new Set(reservations
      .filter((reservation) => (
        ["OK", "BLOQUEADO", "REPASSADA"].includes(reservation.status)
        && reservation.checkOut && reservation.unit
      ))
      .map((reservation) => `${reservation.checkOut}|${reservation.unit}`));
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

  return { defaultRates, replaceRates, checkoutKeys, importedExtras, serviceState };
})();

if (typeof module !== "undefined") module.exports = cleaningModel;

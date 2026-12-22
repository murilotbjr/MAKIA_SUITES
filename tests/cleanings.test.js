const test = require("node:test");
const assert = require("node:assert/strict");
const model = require("../cleanings.js");

test("os preços substituídos preservam os períodos anteriores e posteriores", () => {
  const rates = model.replaceRates(model.defaultRates, {
    start: "2025-07-15", end: "2025-08-15", cleaning: 80, laundry: 40,
  });
  assert.deepEqual(rates.slice(1, 4), [
    { start: "2024-02-01", end: "2025-07-14", cleaning: 60, laundry: 50 },
    { start: "2025-07-15", end: "2025-08-15", cleaning: 80, laundry: 40 },
    { start: "2025-08-16", end: "2026-09-30", cleaning: 60, laundry: 60 },
  ]);
  const open = model.replaceRates(rates, {
    start: "2026-01-01", end: null, cleaning: 90, laundry: 30,
  });
  assert.deepEqual(open.at(-1), {
    start: "2026-01-01", end: null, cleaning: 90, laundry: 30,
  });
  assert.equal(open.at(-2).end, "2025-12-31");
});

test("check-out gera serviços; cancelamento remove a programação automática", () => {
  const reservation = { unit: "306A", checkOut: "2025-08-01", status: "OK" };
  const state = (reservations, overrides = {}) => model.serviceState(
    "2025-08-01", "306A", "laundry", model.checkoutKeys(reservations),
    new Set(), overrides, model.defaultRates,
  );
  assert.deepEqual(state([reservation]), { checked: true, price: 60, customized: false });
  assert.equal(state([{ ...reservation, status: "CANCELADA" }]).checked, false);
  assert.equal(state([reservation], { "2025-08-01|306A|laundry": { checked: false } }).checked, false);
  assert.deepEqual(state([reservation], { "2025-08-01|306A|laundry": { price: 0 } }),
    { checked: true, price: 0, customized: true });
  assert.equal(state([{ ...reservation, status: "BLOQUEADO" }]).checked, true);
});

test("serviços importados avulsos são preservados sem congelar check-outs", () => {
  const reservations = [{ unit: "306A", checkOut: "2024-01-01", status: "OK" }];
  const extras = model.importedExtras([
    { date: "2024-01-01", unit: "306A", cleaning: true, laundry: true },
    { date: "2024-01-01", unit: "103C", cleaning: false, laundry: true },
  ], reservations);
  assert.deepEqual([...extras], ["2024-01-01|103C|laundry"]);
  const checkouts = model.checkoutKeys([]);
  assert.equal(model.serviceState("2024-01-01", "306A", "cleaning", checkouts, extras, {}, model.defaultRates).checked, false);
  assert.equal(model.serviceState("2024-01-01", "103C", "laundry", checkouts, extras, {}, model.defaultRates).checked, true);
});

test("valores anteriores ao histórico ficam indefinidos", () => {
  const item = model.serviceState(
    "2023-12-01", "306A", "cleaning", new Set(["2023-12-01|306A"]),
    new Set(), {}, model.defaultRates,
  );
  assert.equal(item.checked, true);
  assert.equal(item.price, null);
});

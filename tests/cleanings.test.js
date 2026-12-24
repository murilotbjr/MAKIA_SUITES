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

test("importação prioriza novas saídas e cancelamentos sem apagar outros serviços", () => {
  const before = [
    { status: "OK", unit: "306A", checkOut: "2026-01-03" },
    { status: "OK", unit: "103C", checkOut: "2026-01-03" },
  ];
  const after = [
    { status: "CANCELADA", unit: "-", checkOut: "2026-01-03" },
    { status: "OK", unit: "103C", checkOut: "2026-01-03" },
    { status: "OK", unit: "109C", checkOut: "2026-01-04" },
  ];
  const settings = { rates: model.defaultRates, overrides: {
    "2026-01-03|306A|cleaning": { checked: true, price: 99 },
    "2026-01-03|103C|cleaning": { checked: false, price: 20 },
    "2026-01-04|109C|cleaning": { checked: false, price: 33 },
    "2026-01-04|109C|laundry": { checked: false, price: 44 },
  } };
  const extras = new Set(["2026-01-03|306A|cleaning"]);
  const result = model.reconcileImport(before, after, settings, extras, ["306A", "103C", "109C", "215D"]);
  const checkouts = model.checkoutKeys(after);
  assert.deepEqual(result.overrides["2026-01-03|306A|cleaning"], { checked: false, price: 99 });
  assert.equal(model.serviceState("2026-01-03", "306A", "cleaning", checkouts, extras, result.overrides, result.rates).checked, false);
  assert.deepEqual(result.overrides["2026-01-03|103C|cleaning"], { checked: false, price: 20 });
  for (const service of ["cleaning", "laundry"]) {
    const state = model.serviceState("2026-01-04", "109C", service, checkouts, extras, result.overrides, result.rates);
    assert.deepEqual(state, { checked: true, price: 60, customized: false });
  }
  assert.equal(settings.overrides["2026-01-04|109C|cleaning"].price, 33);
});

test("valida ajustes e rejeita períodos sobrepostos e preços inválidos", () => {
  assert.doesNotThrow(() => model.validateSettings({ rates: model.defaultRates, overrides: {} }));
  assert.throws(() => model.validateSettings({ rates: [{ start: "2026-02-30", end: null, cleaning: 1, laundry: 1 }], overrides: {} }), /inválidos/);
  assert.throws(() => model.validateSettings({ rates: [...model.defaultRates, model.defaultRates[0]], overrides: {} }), /sobrepostos/);
  assert.throws(() => model.validateSettings({ rates: model.defaultRates, overrides: { "2026-01-01|306A|cleaning": { price: -1 } } }), /inválido/);
});

test("programação mensal ordena datas e marca apenas entradas com saída da mesma unidade", () => {
  const reservations = [
    { status: "OK", unit: "306A", checkOut: "2026-12-13", checkIn: "2026-12-01", adults: 2, children: 0 },
    { status: "OK", unit: "109C", checkOut: "2026-12-13", checkIn: "2026-12-01", adults: 2, children: 0 },
    { status: "OK", unit: "215D", checkOut: "2026-12-13", checkIn: "2026-12-01", adults: 2, children: 0 },
    { status: "OK", unit: "306A", checkIn: "2026-12-13", checkOut: "2026-12-15", adults: 2, children: 1 },
    { status: "OK", unit: "109C", checkIn: "2026-12-13", checkOut: "2026-12-15", adults: 3, children: 1 },
    { status: "OK", unit: "215D", checkIn: "2026-12-15", checkOut: "2027-01-03", adults: 3, children: 0 },
    { status: "CANCELADA", unit: "103C", checkIn: "2026-12-15", checkOut: "2026-12-16", adults: 2, children: 0 },
    { status: "OK", unit: "-", checkIn: "2026-12-16", checkOut: "2026-12-17", adults: 2, children: 0 },
  ];
  assert.equal(model.monthlySchedule(reservations, ["306A", "103C", "109C", "215D"], "2026-12"),
    `*terça-feira, 01/12*
Entradas:
• 306A - 2 pessoas
• 109C - 2 pessoas
• 215D - 2 pessoas

*domingo, 13/12*
Saídas:
• 306A
• 109C
• 215D

Entradas:
• 306A - 3 pessoas (mesmo dia)
• 109C - 4 pessoas (mesmo dia)

*terça-feira, 15/12*
Saídas:
• 306A
• 109C

Entradas:
• 215D - 3 pessoas`);
});

test("programação trata saída sem entrada e identifica quantidade desconhecida", () => {
  const reservations = [
    { status: "BLOQUEADO", unit: "306A", checkOut: "2026-02-01" },
    { status: "REPASSADA", unit: "103C", checkIn: "2026-02-02", adults: null, children: 1 },
  ];
  assert.equal(model.monthlySchedule(reservations, ["306A", "103C"], "2026-02"),
    `*domingo, 01/02*
Saídas:
• 306A

*segunda-feira, 02/02*
Entradas:
• 103C - número de pessoas não informado`);
  assert.equal(model.monthlySchedule(reservations, ["306A", "103C"], "2026-03"), "");
});

const test = require("node:test");
const assert = require("node:assert/strict");
const csv = require("../reservation-csv.js");

const record = {
  id: "res-1", guest: "Teste", checkIn: "2026-01-02", checkOut: "2026-01-05",
  adults: 2, children: 1, nights: 3, reservationDate: "2025-12-01",
  status: "OK", price: 250.5, commission: 10, cleaningFee: 0, unit: "306A",
  net: 240.5, notes: 'linha 1; "teste"\r\nlinha 2', source: "Direto",
  expectedPayment: null, month: "1_2026", support: "", date: null,
  receivedAmount: 0, check: -240.5, paymentStatus: "PENDENTE",
  distribution: null, checkText: "observação", sheetRow: 6,
};

test("exportação e importação preservam valores, IDs, aspas e quebras de linha", () => {
  const parsed = csv.parse(csv.serialize([record]));
  const result = csv.compare(parsed, [record], () => { throw new Error("ID inesperado"); });
  assert.deepEqual(result.records, [record]);
  assert.deepEqual([result.added.length, result.changed.length, result.removed.length], [0, 0, 0]);
});

test("CSV preserva ajustes de limpeza mesmo quando divididos em múltiplas células", () => {
  const overrides = {};
  for (let i = 0; i < 1000; i++) overrides[`2026-01-01|flat${i}😀|cleaning`] = { checked: false, price: i };
  const settings = { rates: [{ start: "2024-01-01", end: null, cleaning: 70, laundry: 50 }], overrides };
  const content = csv.serialize([record], settings);
  const parsed = csv.parse(content);
  assert.deepEqual(parsed.cleaningSettings, settings);
  assert.equal(parsed.records.length, 1);
  assert.ok(content.includes("2/"));
  assert.throws(() => csv.parse(content.replace(/2\/\d+:/, "1/9999:")), /incompletos|duplicados/);
});

test("compara alterações, adições e remoções por identificador", () => {
  const updated = { ...record, status: "CANCELADA", unit: "-", price: 0 };
  const added = { ...record, id: "portal-2", guest: "Outro" };
  const removed = { ...record, id: "res-3", guest: "Removido" };
  const result = csv.compare(csv.parse(csv.serialize([updated, added])), [record, removed], () => "unused");
  assert.equal(result.changed.length, 1);
  assert.deepEqual(result.changed[0].differences.map((item) => item.label), ["Status", "Preço", "Apartamento Designado"]);
  assert.equal(result.added[0].id, "portal-2");
  assert.equal(result.removed[0].id, "res-3");
});

test("CSV antigo identifica alteração única e preserva campo não exportado", () => {
  const updated = { ...record, status: "CANCELADA", unit: "-" };
  const simpleLegacy = csv.serialize([{ ...updated, notes: "" }]).split("\r\n").map((line) =>
    line.replace(/;ID;CHECAGEM$/, "").replace(/;res-1;observação$/, "")).join("\r\n");
  const result = csv.compare(csv.parse(simpleLegacy), [{ ...record, notes: "" }], () => "new");
  assert.equal(result.changed.length, 1);
  assert.equal(result.records[0].id, "res-1");
  assert.equal(result.records[0].checkText, "observação");
});

test("não identifica por suposição quando reservas antigas são ambíguas", () => {
  const same = { ...record, notes: "" };
  const legacy = csv.serialize([same]).split("\r\n").map((line) =>
    line.replace(/;ID;CHECAGEM$/, "").replace(/;res-1;observação$/, "")).join("\r\n");
  const result = csv.compare(csv.parse(legacy), [same, { ...same, id: "res-2" }], () => "new");
  assert.equal(result.added.length, 1);
  assert.equal(result.removed.length, 2);
});

test("rejeita CSV vazio, incompleto, datas inválidas e IDs duplicados", () => {
  assert.throws(() => csv.parse(""), /vazio/);
  assert.throws(() => csv.parse("Hóspede Principal;Check-in\nNome;2026-01-01"), /Coluna obrigatória/);
  assert.throws(() => csv.parse(csv.serialize([{ ...record, checkIn: "2026-02-30" }])), /data inválida/);
  assert.throws(() => csv.parse(csv.serialize([record, record])), /ID repetido/);
  assert.throws(() => csv.parse(csv.serialize([{ ...record, notes: "abc" }]).replace("abc", '"abc')), /aspas/);
  assert.throws(() => csv.parse(csv.serialize([record]).replace("ID;CHECAGEM", "ID;CHECAGEM;Extra")), /Coluna não reconhecida/);
});

const reservationCsv = (() => {
  const fields = [
    ["Hóspede Principal", "guest"], ["Check-in", "checkIn", "date"],
    ["Check-out", "checkOut", "date"], ["Hóspedes Adultos", "adults", "number"],
    ["Crianças", "children", "number"], ["Diárias", "nights", "number"],
    ["Data Reserva", "reservationDate", "date"], ["Status", "status"],
    ["Preço", "price", "number"], ["Comissão", "commission", "number"],
    ["Valor Limpeza", "cleaningFee", "number"], ["Apartamento Designado", "unit"],
    ["Líquido", "net", "number"], ["Observações / Solicitações", "notes"],
    ["Fonte", "source"], ["Data PG esperado", "expectedPayment", "date"],
    ["Mês", "month"], ["Apoio", "support"], ["Data", "date", "date"],
    ["Valor Recebido", "receivedAmount", "number"], ["Check", "check", "number"],
    ["Recebimento", "paymentStatus"], ["Distribuição", "distribution", "date"],
  ];
  const optionalFields = [["ID", "id"], ["CHECAGEM", "checkText"]];
  const cleaningColumn = "AJUSTES LIMPEZAS";

  function csvCell(value) {
    const text = value == null ? "" : String(value);
    return /[;"\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  }

  function serialize(reservations, cleaningSettings) {
    const columns = [...fields, ...optionalFields];
    const header = columns.map(([label]) => label);
    const rows = reservations.map((reservation) => columns.map(([, key]) => reservation[key]));
    if (cleaningSettings !== undefined) {
      header.push(cleaningColumn);
      const characters = Array.from(JSON.stringify({ version: 1, settings: cleaningSettings }));
      const count = Math.ceil(characters.length / 12000);
      for (let index = 0; index < count; index++) {
        if (!rows[index]) rows[index] = Array(columns.length).fill("");
        rows[index].push(`${index + 1}/${count}:${characters.slice(index * 12000, (index + 1) * 12000).join("")}`);
      }
      for (const row of rows) if (row.length === columns.length) row.push("");
    }
    return "\ufeff" + [header, ...rows].map((row) => row.map(csvCell).join(";")).join("\r\n");
  }

  function parseRows(text) {
    const rows = [];
    let row = [];
    let cell = "";
    let quoted = false;
    let closed = false;
    text = text.replace(/^\ufeff/, "");
    for (let i = 0; i < text.length; i++) {
      const char = text[i];
      if (quoted) {
        if (char === '"' && text[i + 1] === '"') { cell += '"'; i++; }
        else if (char === '"') { quoted = false; closed = true; }
        else cell += char;
      } else if (char === ";" || char === "\n" || char === "\r") {
        row.push(cell);
        cell = "";
        closed = false;
        if (char !== ";") {
          rows.push(row);
          row = [];
          if (char === "\r" && text[i + 1] === "\n") i++;
        }
      } else if (char === '"' && !cell && !closed) {
        quoted = true;
      } else if (char === '"' || closed) {
        throw new Error("CSV inválido: aspas ou caracteres inesperados.");
      } else {
        cell += char;
      }
    }
    if (quoted) throw new Error("CSV inválido: campo entre aspas não foi fechado.");
    if (cell || row.length || closed) rows.push([...row, cell]);
    return rows;
  }

  function parse(text) {
    const rows = parseRows(text);
    if (!rows.length) throw new Error("O arquivo está vazio.");
    const header = rows.shift();
    if (new Set(header).size !== header.length) throw new Error("O CSV contém colunas repetidas.");
    for (const [label] of fields) {
      if (!header.includes(label)) throw new Error(`Coluna obrigatória ausente: ${label}.`);
    }
    const supported = new Set([...fields, ...optionalFields].map(([label]) => label).concat(cleaningColumn));
    const unexpected = header.find((label) => !supported.has(label));
    if (unexpected !== undefined) throw new Error(`Coluna não reconhecida: ${unexpected}.`);
    const columns = [...fields, ...optionalFields].filter(([label]) => header.includes(label));
    const ids = new Set();
    const chunks = new Map();
    let chunkCount = null;
    const records = [];
    rows.filter((row) => row.some((value) => value !== "")).forEach((row, index) => {
      if (row.length !== header.length) throw new Error(`Linha ${index + 2}: quantidade de colunas incorreta.`);
      if (header.includes(cleaningColumn)) {
        const chunk = row[header.indexOf(cleaningColumn)];
        if (chunk) {
          const parts = chunk.match(/^(\d+)\/(\d+):([\s\S]*)$/);
          if (!parts) throw new Error("Os ajustes de limpeza no CSV estão inválidos.");
          const position = Number(parts[1]);
          const total = Number(parts[2]);
          if (!Number.isSafeInteger(position) || !Number.isSafeInteger(total) || total < 1
              || total > rows.length || position < 1 || position > total
              || (chunkCount !== null && chunkCount !== total) || chunks.has(position)) {
            throw new Error("Os ajustes de limpeza no CSV estão incompletos ou duplicados.");
          }
          chunkCount = total;
          chunks.set(position, parts[3]);
        }
      }
      if (columns.every(([label]) => row[header.indexOf(label)] === "")) return;
      const record = {};
      for (const [label, key, type] of columns) {
        let value = row[header.indexOf(label)];
        if (type === "number") {
          if (value !== "" && (!/^-?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(value) || !Number.isFinite(Number(value)))) {
            throw new Error(`Linha ${index + 2}: valor numérico inválido em ${label}.`);
          }
          value = value === "" ? null : Number(value);
        } else if (type === "date") {
          if (value !== "") {
            const parts = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
            const parsed = parts && new Date(`${value}T00:00:00Z`);
            if (!parsed || Number.isNaN(parsed.valueOf()) || parsed.toISOString().slice(0, 10) !== value) {
              throw new Error(`Linha ${index + 2}: data inválida em ${label}; use a exportação original.`);
            }
          } else value = null;
        }
        record[key] = value;
      }
      if (record.id) {
        if (ids.has(record.id)) throw new Error(`Linha ${index + 2}: ID repetido no arquivo.`);
        ids.add(record.id);
      }
      records.push(record);
    });
    if (!records.length) throw new Error("O CSV não contém reservas; a lista local não foi alterada.");
    let cleaningSettings = null;
    if (header.includes(cleaningColumn)) {
      if (chunkCount === null || chunks.size !== chunkCount) {
        throw new Error("Os ajustes de limpeza no CSV estão incompletos.");
      }
      let payload;
      try {
        payload = JSON.parse(Array.from({ length: chunkCount }, (_, index) => chunks.get(index + 1)).join(""));
      } catch (_error) {
        throw new Error("Os ajustes de limpeza no CSV não são válidos.");
      }
      if (!payload || payload.version !== 1 || !payload.settings) {
        throw new Error("Versão ou formato dos ajustes de limpeza não reconhecido.");
      }
      cleaningSettings = payload.settings;
    }
    return { records, hasIds: header.includes("ID"), hasCheckText: header.includes("CHECAGEM"), cleaningSettings };
  }

  function compare(imported, current, makeId) {
    const available = new Set(current.map((_, index) => index));
    const matches = new Map();
    const currentIds = new Map(current.map((record, index) => [record.id, index]));
    imported.records.forEach((record, index) => {
      if (record.id && currentIds.has(record.id)) {
        const found = currentIds.get(record.id);
        matches.set(index, found);
        available.delete(found);
      }
    });
    function matchUnique(keyFor) {
      const oldGroups = new Map();
      const newGroups = new Map();
      function add(groups, key, index) {
        if (key == null) return;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(index);
      }
      for (const index of available) add(oldGroups, keyFor(current[index]), index);
      imported.records.forEach((record, index) => {
        if (!matches.has(index) && !record.id) add(newGroups, keyFor(record), index);
      });
      for (const [key, newIndexes] of newGroups) {
        const oldIndexes = oldGroups.get(key);
        if (newIndexes.length === 1 && oldIndexes?.length === 1) {
          matches.set(newIndexes[0], oldIndexes[0]);
          available.delete(oldIndexes[0]);
        }
      }
    }
    matchUnique((record) => JSON.stringify(fields.map(([, key]) => record[key] ?? "")));
    matchUnique((record) => record.guest && record.checkIn
      ? JSON.stringify([record.guest, record.checkIn]) : null);
    matchUnique((record) => record.unit && record.unit !== "-" && record.checkIn && record.checkOut
      ? JSON.stringify([record.unit, record.checkIn, record.checkOut]) : null);

    const added = [];
    const changed = [];
    const records = imported.records.map((record, index) => {
      const old = matches.has(index) ? current[matches.get(index)] : null;
      const result = { ...old, ...record, id: record.id || old?.id || makeId() };
      if (!imported.hasCheckText && !old) result.checkText = "";
      if (!old) added.push(result);
      else {
        const differences = [...fields, ...(imported.hasCheckText ? [optionalFields[1]] : [])]
          .filter(([, key]) => String(old[key] ?? "") !== String(result[key] ?? ""))
          .map(([label, key]) => ({ label, before: old[key], after: result[key] }));
        if (differences.length) changed.push({ before: old, after: result, differences });
      }
      return result;
    });
    return { records, added, changed, removed: [...available].map((index) => current[index]) };
  }

  return { serialize, parse, compare };
})();

if (typeof module !== "undefined") module.exports = reservationCsv;

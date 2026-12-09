#!/usr/bin/env python3
"""Export the CALENDÁRIO and DADOS RESERVAS sheets to the static portal dataset."""

import argparse
import json
import posixpath
import sys
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from zipfile import BadZipFile, ZipFile
from xml.etree import ElementTree as ET


MAIN_NS = "http://schemas.openxmlformats.org/spreadsheetml/2006/main"
REL_NS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
PKG_REL_NS = "http://schemas.openxmlformats.org/package/2006/relationships"
UNITS = ("306A", "103C", "109C", "215D")


def column_number(cell_reference):
    letters = "".join(character for character in cell_reference if character.isalpha())
    number = 0
    for character in letters:
        number = number * 26 + ord(character.upper()) - ord("A") + 1
    return number


def numeric(value):
    if value is None:
        return None
    try:
        number = float(value)
    except (TypeError, ValueError):
        return None
    return int(number) if number.is_integer() else number


def excel_date(value):
    number = numeric(value)
    if number is None:
        return None
    try:
        return (datetime(1899, 12, 30) + timedelta(days=number)).date().isoformat()
    except (OverflowError, ValueError):
        return None


def read_sheet(archive, target, shared_strings):
    if target.startswith("/"):
        path = target.lstrip("/")
    elif target.startswith("xl/"):
        path = target
    else:
        path = posixpath.normpath(posixpath.join("xl", target))

    root = ET.fromstring(archive.read(path))
    sheet_data = root.find(f"{{{MAIN_NS}}}sheetData")
    rows = []
    if sheet_data is None:
        return rows

    for row_element in sheet_data:
        row = {"_number": int(row_element.attrib["r"])}
        for cell in row_element.findall(f"{{{MAIN_NS}}}c"):
            value_element = cell.find(f"{{{MAIN_NS}}}v")
            value = value_element.text if value_element is not None else None
            cell_type = cell.attrib.get("t")

            if cell_type == "s" and value is not None:
                value = shared_strings[int(value)]
            elif cell_type == "inlineStr":
                value = "".join(
                    text.text or ""
                    for text in cell.iter(f"{{{MAIN_NS}}}t")
                )
            elif cell_type == "b" and value is not None:
                value = value == "1"
            elif cell_type == "str" and value is not None:
                value = value.strip()
            elif value is not None:
                value = numeric(value)

            if value is not None:
                row[column_number(cell.attrib["r"])] = value
        rows.append(row)
    return rows


def read_workbook(path):
    with ZipFile(path) as archive:
        workbook = ET.fromstring(archive.read("xl/workbook.xml"))
        relationships = ET.fromstring(archive.read("xl/_rels/workbook.xml.rels"))
        relationship_targets = {
            relation.attrib["Id"]: relation.attrib["Target"]
            for relation in relationships.findall(f"{{{PKG_REL_NS}}}Relationship")
        }

        strings_path = "xl/sharedStrings.xml"
        if strings_path in archive.namelist():
            strings_root = ET.fromstring(archive.read(strings_path))
            shared_strings = [
                "".join(text.text or "" for text in item.iter(f"{{{MAIN_NS}}}t"))
                for item in strings_root
            ]
        else:
            shared_strings = []

        sheets = {}
        for sheet in workbook.find(f"{{{MAIN_NS}}}sheets"):
            name = sheet.attrib["name"]
            if name in ("DADOS RESERVAS", "CALENDÁRIO"):
                relation_id = sheet.attrib[f"{{{REL_NS}}}id"]
                sheets[name] = read_sheet(
                    archive, relationship_targets[relation_id], shared_strings
                )

    missing = {"DADOS RESERVAS", "CALENDÁRIO"} - sheets.keys()
    if missing:
        raise ValueError(f"Abas não encontradas: {', '.join(sorted(missing))}")
    return sheets


def value(row, column):
    return row.get(column)


def text(value_to_format):
    if value_to_format is None:
        return ""
    return str(value_to_format).strip()


def export_reservations(rows):
    reservations = []
    for row in rows:
        if row["_number"] < 6:
            continue

        guest = text(value(row, 1))
        check_in = excel_date(value(row, 2))
        check_out = excel_date(value(row, 3))
        status = text(value(row, 8))
        unit = text(value(row, 12))
        source = text(value(row, 15))

        if not any((guest, check_in, check_out, status, unit, source)):
            continue

        nights = numeric(value(row, 6))
        if nights is None and check_in and check_out:
            nights = (date.fromisoformat(check_out) - date.fromisoformat(check_in)).days

        reservations.append(
            {
                "id": f"res-{row['_number']}",
                "sheetRow": row["_number"],
                "guest": guest,
                "checkIn": check_in,
                "checkOut": check_out,
                "adults": numeric(value(row, 4)),
                "children": numeric(value(row, 5)),
                "nights": nights,
                "reservationDate": excel_date(value(row, 7)),
                "status": status.upper(),
                "unit": unit,
                "price": numeric(value(row, 9)),
                "commission": numeric(value(row, 10)),
                "cleaningFee": numeric(value(row, 11)),
                "net": numeric(value(row, 13)),
                "notes": text(value(row, 14)),
                "source": source,
                "expectedPayment": excel_date(value(row, 16)),
                "receivedAmount": numeric(value(row, 20)),
                "paymentStatus": text(value(row, 22)).upper(),
                "month": text(value(row, 17)),
                "support": text(value(row, 18)),
                "date": excel_date(value(row, 19)),
                "check": numeric(value(row, 21)),
                "distribution": excel_date(value(row, 23)),
                "checkText": text(value(row, 26)),
            }
        )
    return reservations


def calendar_date_row(row):
    dates = [excel_date(value(row, column)) for column in range(3, 10)]
    if any(day is None for day in dates):
        return None
    parsed = [date.fromisoformat(day) for day in dates]
    if any((parsed[index] - parsed[index - 1]).days != 1 for index in range(1, 7)):
        return None
    return dates


def calendar_state(cell_value):
    if cell_value is None:
        return "unknown", None
    if isinstance(cell_value, (int, float)):
        return "reserved", cell_value

    code = str(cell_value).strip().lower()
    if code in ("l", "livre"):
        return "free", None
    if code in ("b", "bloqueado"):
        return "blocked", None
    if code in ("r", "reservado"):
        return "reserved", None
    return "unknown", None


def export_calendar(rows):
    dated_rows = []
    for index, row in enumerate(rows):
        dates = calendar_date_row(row)
        if dates:
            dated_rows.append((index, row["_number"], dates))

    calendar = {}
    for position, (row_index, row_number, dates) in enumerate(dated_rows):
        next_index = (
            dated_rows[position + 1][0]
            if position + 1 < len(dated_rows)
            else len(rows)
        )
        unit_rows = {
            text(value(candidate, 1)): candidate
            for candidate in rows[row_index + 1 : next_index]
            if text(value(candidate, 1)) in UNITS
        }
        missing_units = set(UNITS) - unit_rows.keys()
        if missing_units:
            raise ValueError(
                f"Calendário sem unidades {', '.join(sorted(missing_units))} "
                f"após a linha {row_number}"
            )

        for day_index, day in enumerate(dates):
            daily_units = calendar.setdefault(day, {})
            column = day_index + 3
            for unit in UNITS:
                state, rate = calendar_state(value(unit_rows[unit], column))
                daily_units[unit] = {"state": state, "rate": rate}

    if not calendar:
        raise ValueError("Não foram encontradas datas na aba CALENDÁRIO")
    return calendar


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "workbook",
        nargs="?",
        type=Path,
        default=Path("MAKIA SUITES - GESTÃO.xlsx"),
        help="arquivo .xlsx de origem",
    )
    parser.add_argument(
        "-o",
        "--output",
        type=Path,
        default=Path("data.json"),
        help="arquivo JSON gerado (padrão: data.json)",
    )
    args = parser.parse_args()

    try:
        sheets = read_workbook(args.workbook)
        reservations = export_reservations(sheets["DADOS RESERVAS"])
        calendar = export_calendar(sheets["CALENDÁRIO"])
        dataset = {
            "generatedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
            "units": list(UNITS),
            "reservations": reservations,
            "calendar": calendar,
        }
        args.output.write_text(
            json.dumps(dataset, ensure_ascii=False, separators=(",", ":")) + "\n",
            encoding="utf-8",
        )
    except (OSError, BadZipFile, ET.ParseError, KeyError, ValueError) as error:
        print(f"Erro ao exportar planilha: {error}", file=sys.stderr)
        return 1

    print(
        f"Exportadas {len(reservations)} reservas e {len(calendar)} dias "
        f"de calendário para {args.output}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

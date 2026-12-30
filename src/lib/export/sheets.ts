import "server-only";

import writeExcelFile from "write-excel-file/node";

/** Eén tabel van de administratie. Wordt een tabblad in Excel en een eigen CSV-bestand. */

type Value = string | number | null;
export type Column<Row> = {
  header: string;
  /** Datums zijn tekst als "2026-12-31". */
  type?: "text" | "date" | "money" | "price" | "number";
  width?: number;
  value: (row: Row) => Value;
};
export type Sheet = { title: string; file: string; columns: Column<never>[]; rows: unknown[] };

export const defineSheet = <Row>(title: string, file: string, rows: Row[], columns: Column<Row>[]): Sheet => ({ title, file, rows, columns: columns as Column<never>[] });

const MAX_CELL = 32_767;
const widths = { text: 20, date: 12, money: 13, price: 13, number: 10 };
const formats = { money: "#,##0.00", price: "#,##0.00##", number: "#,##0.##" };
// Deze tekens zijn in een Excel-bestand niet toegestaan en komen soms mee met geplakte tekst.
const clean = (value: string) => value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "").replace(/\r\n?/g, "\n").toWellFormed();
const valueOf = (column: Column<never>, row: unknown) => {
  const value = column.value(row as never);
  return typeof value === "string" ? clean(value) : value;
};

export function toExcel(sheets: Sheet[]): Promise<Buffer> {
  return writeExcelFile(
    sheets.map(({ title, columns, rows }) => ({
      sheet: title,
      stickyRowsCount: 1,
      autoFilter: { from: { row: 1, column: 1 }, to: { row: rows.length + 1, column: columns.length } },
      columns: columns.map(({ width, type = "text" }) => ({ width: width ?? widths[type] })),
      data: [
        columns.map(({ header, type = "text" }) => ({ value: header, fontWeight: "bold" as const, align: type === "text" || type === "date" ? ("left" as const) : ("right" as const) })),
        ...rows.map((row) =>
          columns.map((column) => {
            const { type = "text" } = column;
            const value = valueOf(column, row);
            if (value === null || value === "") return null;
            if (type === "date") return { value: new Date(`${value}T00:00:00Z`), type: Date, format: "dd-mm-yyyy", align: "left" as const };
            if (type === "text") return { value: String(value).slice(0, MAX_CELL), type: String };
            return { value: Number(value), type: Number, format: formats[type] };
          }),
        ),
      ],
    })),
  ).toBuffer();
}

/** Excel voert tekst uit die met een van deze tekens begint. Een telefoonnummer als +31 6 1234 is onschuldig. */
const isFormula = (value: string) => /^[=+\-@\t\n]/.test(value) && !/^[+-]?[\d\s().-]+$/.test(value);

function toCsvField(value: Value, type: Column<never>["type"]) {
  if (value === null) return "";
  if (type === "money") return Number(value).toFixed(2).replace(".", ",");
  if (type === "price" || type === "number") return String(Number(value)).replace(".", ",");
  const text = isFormula(String(value)) ? `'${value}` : String(value);
  return /[";\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

/** Puntkomma en decimale komma, zoals de Nederlandse Excel verwacht. Het begin vertelt Excel dat er letters met accenten in staan. */
export function toCsv({ columns, rows }: Sheet) {
  const lines = [columns.map((column) => toCsvField(column.header, "text")), ...rows.map((row) => columns.map((column) => toCsvField(valueOf(column, row), column.type)))];
  return Buffer.from(`\uFEFF${lines.map((line) => line.join(";")).join("\r\n")}\r\n`, "utf8");
}

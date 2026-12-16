import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { saveAs } from "file-saver";
import { viewJsPdf } from "./viewJsPdf";

export type ExportCell = string | number | null | undefined;

/**
 * Text is always quoted so Excel cannot reinterpret values such as 007 or 08:24; numbers are written
 * bare so they stay numeric and can be summed in the spreadsheet.
 */
const csvCell = (v: ExportCell) =>
  typeof v === "number" ? String(v) : `"${String(v ?? "").replace(/"/g, '""')}"`;

/** Downloads rows as CSV, with a UTF-8 BOM so Excel on Windows reads non-ASCII names correctly. */
export const downloadCsv = (filename: string, rows: ExportCell[][]) => {
  const body = rows.map((r) => r.map(csvCell).join(",")).join("\r\n");
  saveAs(new Blob(["﻿" + body], { type: "text/csv;charset=utf-8" }), filename);
};

export interface PdfTableOptions {
  filename: string;
  title: string;
  subtitle?: string;
  head: string[];
  body: ExportCell[][];
  /** Optional closing totals row. */
  foot?: ExportCell[];
  orientation?: "portrait" | "landscape";
  /** Indexes of body rows to draw bold on a tinted background (e.g. department headings). */
  emphasisRows?: number[];
  /** Columns from this index onward are centred (the numeric columns). */
  centerFromColumn?: number;
}

/** Downloads a titled table as an A4 PDF with page numbers. */
export const downloadPdfTable = (o: PdfTableOptions) => {
  const doc = new jsPDF({ orientation: o.orientation ?? "portrait", unit: "mm", format: "a4" });
  const emphasis = new Set(o.emphasisRows ?? []);

  doc.setFontSize(14);
  doc.text(o.title, 14, 16);
  let startY = 22;
  if (o.subtitle) {
    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.text(o.subtitle, 14, 22);
    doc.setTextColor(0);
    startY = 28;
  }

  autoTable(doc, {
    startY,
    head: [o.head],
    body: o.body.map((r) => r.map((c) => c ?? "")),
    foot: o.foot ? [o.foot.map((c) => c ?? "")] : undefined,
    showFoot: "lastPage",
    styles: { fontSize: 8, cellPadding: 2 },
    headStyles: { fillColor: [24, 144, 255], textColor: 255 },
    footStyles: { fillColor: [240, 245, 255], textColor: 0, fontStyle: "bold" },
    didParseCell: (d) => {
      if (o.centerFromColumn !== undefined && d.column.index >= o.centerFromColumn) {
        d.cell.styles.halign = "center";
      }
      if (d.section === "body" && emphasis.has(d.row.index)) {
        d.cell.styles.fontStyle = "bold";
        d.cell.styles.fillColor = [240, 245, 255];
      }
    },
  });

  const pages: number = (doc as any).internal.getNumberOfPages();
  const w = doc.internal.pageSize.getWidth();
  const h = doc.internal.pageSize.getHeight();
  doc.setFontSize(8);
  doc.setTextColor(120);
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.text(`Page ${i} of ${pages}`, w - 14, h - 8, { align: "right" });
  }
  viewJsPdf(doc, o.filename);
};

export interface ExcelReportOptions {
  filename: string;
  sheetName: string;
  /** Heading lines above the table (company, report name, period, filters, totals). The first two are bold. */
  titleLines: string[];
  columns: { head: string; width: number }[];
  rows: ExportCell[][];
}

/** Downloads a titled table as an .xlsx sheet with a filterable header row that stays on screen. */
export const downloadExcelReport = async (o: ExcelReportOptions) => {
  // Loaded on demand: the library is large and only needed when someone exports.
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(o.sheetName);

  o.titleLines.forEach((line, i) => {
    const row = ws.addRow([line]);
    if (i < 2) row.font = { bold: true, size: i === 0 ? 14 : 11 };
  });
  ws.addRow([]);

  const header = ws.addRow(o.columns.map((c) => c.head));
  header.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF182B49" } };
  });
  o.rows.forEach((r) => ws.addRow(r.map((c) => c ?? "")));
  o.columns.forEach((c, i) => { ws.getColumn(i + 1).width = c.width; });
  ws.autoFilter = { from: { row: header.number, column: 1 }, to: { row: ws.rowCount, column: o.columns.length } };
  ws.views = [{ state: "frozen", ySplit: header.number }];

  saveAs(new Blob([await wb.xlsx.writeBuffer()]), o.filename);
};

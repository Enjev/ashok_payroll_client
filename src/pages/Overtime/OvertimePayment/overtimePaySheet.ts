import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

export interface PaySheetRow {
  id: number;
  empNo: string;
  empName: string;
  division?: string;
  department?: string;
  overtimeHours: number;
  hourlySalary: number;
  dailySalary: number;
  rateMultiplier: string;
  overtimeAmount: number;
  isSaved: boolean;
}

/**
 * The row as it is paid: at the override multiplier if one is chosen, then rounded up to the next
 * multiple of roundTo rupees (0 = no round off). A payment saved earlier stays as it was saved.
 */
export const toPayable = <T extends PaySheetRow>(row: T, override: string | undefined, roundTo: number): T => {
  if (row.isSaved) return row;

  // Whole paise, so that 170.00 is not pushed up to 175 by a floating point remainder.
  const paise = override
    ? Math.round((Math.round(row.hourlySalary * 100) * Math.round(row.overtimeHours * 100) * parseFloat(override)) / 100)
    : Math.round(Number(row.overtimeAmount || 0) * 100);

  return {
    ...row,
    rateMultiplier: override || row.rateMultiplier,
    overtimeAmount: roundTo > 0 ? Math.ceil(paise / (roundTo * 100)) * roundTo : paise / 100,
  };
};

/** Ordered by division, department, then employee ID. */
export const sortPaySheetRows = <T extends PaySheetRow>(rows: T[]): T[] => {
  const compare = (a?: string, b?: string) => (a || "").localeCompare(b || "", undefined, { numeric: true });
  return [...rows].sort(
    (a, b) => compare(a.division, b.division) || compare(a.department, b.department) || compare(a.empNo, b.empNo)
  );
};

const money = (value: number) =>
  Number(value || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const buildOvertimePaySheet = (rows: PaySheetRow[], companyName: string, payMonth: string): jsPDF => {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  const drawHeading = () => {
    doc.setFont("helvetica", "bold");
    doc.setTextColor(24, 43, 73);
    doc.setFontSize(15);
    doc.text(companyName, pageWidth / 2, 13, { align: "center" });
    doc.setFontSize(11);
    doc.text(`Overtime Payment Sheet - ${payMonth}`, pageWidth / 2, 20, { align: "center" });
  };

  const totalHours = rows.reduce((sum, r) => sum + Number(r.overtimeHours || 0), 0);
  const totalAmount = rows.reduce((sum, r) => sum + Number(r.overtimeAmount || 0), 0);

  autoTable(doc, {
    head: [[
      "S.No", "Employee ID", "Employee Name", "Division", "Department",
      "OT Hours", "Per Day Salary (Rs.)", "OT Pay Amount (Rs.)", "Employee Signature",
    ]],
    body: rows.map((r, index) => [
      index + 1,
      r.empNo,
      r.empName || "-",
      r.division || "-",
      r.department || "-",
      Number(r.overtimeHours || 0).toFixed(2),
      money(r.dailySalary),
      money(r.overtimeAmount),
      "",
    ]),
    foot: [["", "", "", "", "TOTAL", totalHours.toFixed(2), "", money(totalAmount), ""]],
    // The total belongs after the last employee, not under every page.
    showFoot: "lastPage",
    theme: "grid",
    // A signature must not be split across two pages.
    rowPageBreak: "avoid",
    margin: { left: 10, right: 10, top: 26, bottom: 30 },
    styles: {
      fontSize: 8.5,
      cellPadding: 2,
      valign: "middle",
      textColor: [30, 41, 59],
      lineColor: [150, 150, 150],
      lineWidth: 0.15,
    },
    headStyles: { fillColor: [24, 43, 73], textColor: [255, 255, 255], halign: "center" },
    footStyles: { fillColor: [240, 240, 240], textColor: [30, 41, 59], halign: "right" },
    // Tall enough to sign in.
    bodyStyles: { minCellHeight: 12 },
    columnStyles: {
      0: { halign: "center", cellWidth: 11 },
      1: { halign: "center", cellWidth: 22 },
      2: { cellWidth: 46 },
      3: { cellWidth: 32 },
      4: { cellWidth: 36 },
      5: { halign: "right", cellWidth: 19 },
      6: { halign: "right", cellWidth: 26 },
      7: { halign: "right", cellWidth: 29 },
      8: { cellWidth: 56 },
    },
    didDrawPage: (data) => {
      drawHeading();
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.5);
      doc.setTextColor(140);
      doc.text(`Page ${data.pageNumber}`, pageWidth - 10, pageHeight - 6, { align: "right" });
    },
  });

  // Authorising signatures under the table; the bottom margin keeps room for them.
  const y = (doc as any).lastAutoTable.finalY + 19;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(24, 43, 73);
  doc.setDrawColor(120);
  doc.setLineWidth(0.4);
  [["Supervisor", 40], ["Manager", pageWidth / 2], ["General Manager", pageWidth - 40]].forEach(([label, x]) => {
    doc.line(Number(x) - 22, y - 6, Number(x) + 22, y - 6);
    doc.text(String(label), Number(x), y, { align: "center" });
  });

  return doc;
};

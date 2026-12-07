import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

export interface PaySheetRow {
  id: number;
  empNo: string;
  empName: string;
  division?: string;
  department?: string;
  overtimeHours: number;
  dailySalary: number;
  overtimeAmount: number;
  status: string;
  isSaved: boolean;
}

/**
 * Who goes on the sheet. Ticked employees go on it once their amount has been calculated; with
 * nothing ticked, only saved payments do. Ordered by division, department, then employee ID.
 */
export const pickPaySheetRows = <T extends PaySheetRow>(rows: T[], selectedIds: unknown[]): T[] => {
  const picked = selectedIds.length > 0
    ? rows.filter((r) => selectedIds.includes(r.id) && (r.isSaved || r.status === "CALCULATED"))
    : rows.filter((r) => r.isSaved);

  const compare = (a?: string, b?: string) => (a || "").localeCompare(b || "", undefined, { numeric: true });
  return [...picked].sort(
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

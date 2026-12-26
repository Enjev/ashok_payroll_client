import dayjs, { Dayjs } from 'dayjs';
import ExcelJS from 'exceljs';

export interface AutomaticReportRow {
    punchId: number;
    empNo: string;
    empName: string;
    salaryCategory: string;
    division: string;
    department: string;
    designation: string;
    branchId: number;
    branchName: string;
    shiftId: number;
    shiftName: string;
    punchTime: string;
    punchDirection: string; // IN, OUT
    deviceId: string;
    deviceName: string;
    punchLocation: string;
    punchSource: string;
}

/** A machine the report can be filtered by. */
export interface ReportDevice {
    deviceId: number;
    deviceName: string;
    deviceNo?: number | null;
    esslSerial?: string | null;
    status?: string;
}

export const deviceLabel = (d: ReportDevice): string =>
    `${d.deviceName}${d.deviceNo != null ? ` (No ${d.deviceNo})` : ''}${d.status === 'ARCHIVED' ? ' – archived' : ''}`;

// Excel stores a date as days since 30-12-1899 and a time as the fraction of a day. Writing the numbers
// directly keeps the wall-clock time exactly as punched, whatever the browser's time zone.
const EXCEL_EPOCH_UTC = Date.UTC(1899, 11, 30);
const excelDate = (d: Dayjs): number => (Date.UTC(d.year(), d.month(), d.date()) - EXCEL_EPOCH_UTC) / 86400000;
const excelTime = (d: Dayjs): number => (d.hour() * 3600 + d.minute() * 60 + d.second()) / 86400;

const byEmployeeThenTime = (a: AutomaticReportRow, b: AutomaticReportRow): number => {
    const na = Number(a.empNo);
    const nb = Number(b.empNo);
    const byEmp = Number.isFinite(na) && Number.isFinite(nb) ? na - nb : String(a.empNo).localeCompare(String(b.empNo));
    if (byEmp !== 0) return byEmp;
    return dayjs(a.punchTime).valueOf() - dayjs(b.punchTime).valueOf();
};

/**
 * One month of raw punches as a workbook: one row per punch, grouped by employee and in time order,
 * so a person's month reads top to bottom. Date and time are real Excel values, so they sort and filter.
 */
export const buildMonthlyRawWorkbook = (
    rows: AutomaticReportRow[],
    month: Dayjs,
    filterNote: string
): ExcelJS.Workbook => {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet(`Punches ${month.format('MMM YYYY')}`, {
        views: [{ state: 'frozen', xSplit: 3, ySplit: 4 }],
    });

    const columns: { header: string; key: string; width: number }[] = [
        { header: 'S.No', key: 'sno', width: 7 },
        { header: 'Emp ID', key: 'empNo', width: 10 },
        { header: 'Employee Name', key: 'empName', width: 28 },
        { header: 'Department', key: 'department', width: 20 },
        { header: 'Designation', key: 'designation', width: 22 },
        { header: 'Division', key: 'division', width: 16 },
        { header: 'Salary Category', key: 'salaryCategory', width: 18 },
        { header: 'Date', key: 'date', width: 12 },
        { header: 'Day', key: 'day', width: 6 },
        { header: 'Punch Time', key: 'time', width: 13 },
        { header: 'Direction', key: 'direction', width: 10 },
        { header: 'Machine', key: 'machine', width: 20 },
        { header: 'Shift', key: 'shift', width: 16 },
        { header: 'Branch', key: 'branch', width: 14 },
        { header: 'Source', key: 'source', width: 14 },
    ];
    sheet.columns = columns.map((c) => ({ key: c.key, width: c.width }));

    sheet.mergeCells(1, 1, 1, columns.length);
    sheet.getCell(1, 1).value = `Ashok Textile Mills Pvt Ltd — Biometric raw punches, ${month.format('MMMM YYYY')}`;
    sheet.getCell(1, 1).font = { bold: true, size: 14, color: { argb: 'FF182B49' } };
    sheet.mergeCells(2, 1, 2, columns.length);
    sheet.getCell(2, 1).value =
        `${filterNote} | ${rows.length} punches | ${new Set(rows.map((r) => r.empNo)).size} employees | Generated ${dayjs().format('DD-MM-YYYY hh:mm A')}`;
    sheet.getCell(2, 1).font = { size: 10, color: { argb: 'FF64748B' } };

    const header = sheet.getRow(4);
    columns.forEach((c, i) => {
        const cell = header.getCell(i + 1);
        cell.value = c.header;
        cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2980B9' } };
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
    });
    header.height = 20;
    sheet.autoFilter = { from: { row: 4, column: 1 }, to: { row: 4, column: columns.length } };

    const sorted = [...rows].sort(byEmployeeThenTime);
    let shaded = false;
    let previousEmp: string | null = null;
    sorted.forEach((r, idx) => {
        const t = dayjs(r.punchTime);
        if (r.empNo !== previousEmp) {
            shaded = previousEmp === null ? false : !shaded;
            previousEmp = r.empNo;
        }
        const row = sheet.addRow({
            sno: idx + 1,
            empNo: r.empNo,
            empName: r.empName,
            department: r.department && r.department !== '-' ? r.department : '',
            designation: r.designation && r.designation !== '-' ? r.designation : '',
            division: r.division && r.division !== '-' ? r.division : '',
            salaryCategory: r.salaryCategory && r.salaryCategory !== '-' ? r.salaryCategory : '',
            date: r.punchTime ? excelDate(t) : '',
            day: r.punchTime ? t.format('ddd') : '',
            time: r.punchTime ? excelTime(t) : '',
            direction: r.punchDirection || '',
            machine: r.deviceName || '',
            shift: r.shiftName && r.shiftName !== '-' ? r.shiftName : '',
            branch: r.branchName && r.branchName !== '-' ? r.branchName : '',
            source: r.punchSource || '',
        });
        row.getCell('date').numFmt = 'dd-mm-yyyy';
        row.getCell('time').numFmt = 'hh:mm:ss AM/PM';
        row.getCell('empNo').alignment = { horizontal: 'center' };
        row.getCell('day').alignment = { horizontal: 'center' };
        row.getCell('direction').alignment = { horizontal: 'center' };
        row.getCell('direction').font = {
            bold: true,
            color: { argb: r.punchDirection === 'OUT' ? 'FFD97706' : 'FF16A34A' },
        };
        if (shaded) {
            row.eachCell({ includeEmpty: true }, (cell) => {
                cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
            });
        }
    });

    return workbook;
};

import dayjs from 'dayjs';
import { buildMonthlyRawWorkbook, deviceLabel, AutomaticReportRow } from './monthlyRawWorkbook';

const row = (over: Partial<AutomaticReportRow>): AutomaticReportRow => ({
    punchId: 1,
    empNo: '1',
    empName: 'A',
    salaryCategory: 'Staff',
    division: 'Office',
    department: 'Admin',
    designation: '-',
    branchId: 1,
    branchName: 'UNIT-1',
    shiftId: 1,
    shiftName: 'General',
    punchTime: '2026-12-26T09:00:00',
    punchDirection: 'IN',
    deviceId: 'eSSL-X',
    deviceName: 'MD HOUSE',
    punchLocation: '',
    punchSource: 'ESSL',
    ...over,
});

describe('monthly raw data workbook', () => {
    it('groups punches by employee number and puts each person in time order', () => {
        const wb = buildMonthlyRawWorkbook(
            [
                row({ punchId: 1, empNo: '11506', punchTime: '2026-12-26T15:48:25', punchDirection: 'OUT' }),
                row({ punchId: 2, empNo: '240', punchTime: '2026-12-02T08:00:00' }),
                row({ punchId: 3, empNo: '11506', punchTime: '2026-12-01T07:05:33' }),
            ],
            dayjs('2026-12-01'),
            'Machine: MD HOUSE (No 20)'
        );
        const sheet = wb.worksheets[0];
        expect(sheet.name).toBe('Punches Dec 2026');
        expect(sheet.getRow(4).getCell(2).value).toBe('Emp ID');
        expect(String(sheet.getCell(2, 1).value)).toContain('Machine: MD HOUSE (No 20)');

        // 240 sorts before 11506 as a number, not as text
        expect([5, 6, 7].map((r) => sheet.getRow(r).getCell(2).value)).toEqual(['240', '11506', '11506']);
        // 11506's 1st-of-month punch comes before the 26th
        const date = (r: number) => sheet.getRow(r).getCell(8).value as number;
        expect(date(6)).toBeLessThan(date(7));
    });

    it('writes the wall-clock date and time as Excel values', () => {
        const wb = buildMonthlyRawWorkbook(
            [row({ punchTime: '2026-12-26T15:48:25' })],
            dayjs('2026-12-01'),
            'All machines and employees'
        );
        const r = wb.worksheets[0].getRow(5);
        // 26-12-2026 is Excel day 46382; 15:48:25 is 56905 seconds into the day
        expect(r.getCell(8).value).toBe(46382);
        expect(r.getCell(10).value).toBeCloseTo(56905 / 86400, 10);
        expect(r.getCell(9).value).toBe('Sat');
        expect(r.getCell(5).value).toBe(''); // "-" designation left blank
    });

    it('labels machines with their number and marks archived ones', () => {
        expect(deviceLabel({ deviceId: 20, deviceName: 'MD HOUSE', deviceNo: 20, status: 'APPROVED' })).toBe('MD HOUSE (No 20)');
        expect(deviceLabel({ deviceId: 19, deviceName: 'MD-House', deviceNo: null, status: 'ARCHIVED' })).toBe('MD-House – archived');
    });
});

import React, { memo, useMemo } from 'react';

export interface ExceptionGridRow {
    empNo: string;
    empName: string;
    totalAbsentDays: number;
    absentDates: string[];
}

interface Props {
    rows: ExceptionGridRow[];
    daysInMonth: number;
}

/** Day of month from "YYYY-MM-DD" without building a date object. */
const dayOf = (iso: string) => parseInt(iso.slice(8, 10), 10);

const GridRow = memo(({ row, days }: { row: ExceptionGridRow; days: number[] }) => {
    const marked = new Set((row.absentDates || []).map(dayOf));
    return (
        <tr>
            <td className="eg-sticky eg-id">{row.empNo}</td>
            <td className="eg-sticky eg-name">{row.empName}</td>
            {days.map((d) => (
                <td key={d} className="eg-day">
                    {marked.has(d) ? <span className="exception-mark">!</span> : 'x'}
                </td>
            ))}
            <td className="eg-total">{row.totalAbsentDays}</td>
        </tr>
    );
});

/**
 * Plain table instead of an Ant Design Table: with hundreds of employees and a column per day,
 * the generic table's per-cell machinery made the page freeze.
 */
const ExceptionGrid: React.FC<Props> = ({ rows, daysInMonth }) => {
    const days = useMemo(() => Array.from({ length: daysInMonth }, (_, i) => i + 1), [daysInMonth]);
    return (
        <div className="eg-wrap">
            <table className="eg-table">
                <thead>
                    <tr>
                        <th className="eg-sticky eg-id">Emp ID</th>
                        <th className="eg-sticky eg-name">Name</th>
                        {days.map((d) => <th key={d} className="eg-day">{d}</th>)}
                        <th className="eg-total">Total</th>
                    </tr>
                </thead>
                <tbody>
                    {rows.map((r) => <GridRow key={r.empNo} row={r} days={days} />)}
                </tbody>
            </table>
        </div>
    );
};

export default memo(ExceptionGrid);

import React, { useState, useEffect, useRef } from 'react';
import { Card, Col, Row, Typography, DatePicker, Select, Button, Table, Flex, Breadcrumb, Tag, Grid, Input, Empty, Spin } from 'antd';
import { HomeOutlined, SearchOutlined, ReloadOutlined, ArrowLeftOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import dayjs, { Dayjs } from 'dayjs';
import quarterOfYear from "dayjs/plugin/quarterOfYear";
import weekOfYear from "dayjs/plugin/weekOfYear";
import advancedFormat from "dayjs/plugin/advancedFormat";
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { superAdmin } from '../../../services/api.services';
import toastService from '../../../utils/toastService';
import { usePermissions } from '../../../hooks/usePermission';
import { ApiGroup, GroupedResult, GroupedView, collectGroupKeys, levelTitle } from '../../Dashboard/PerformanceDashboard/PerformanceGroups';
import ReportToolbar, { ViewType } from '../../Dashboard/PerformanceDashboard/ReportToolbar';
import { downloadExcelReport } from '../../../utils/tableExport';
import './WorkValidationReport.css';
import { viewJsPdf } from '../../../utils/viewJsPdf';

dayjs.extend(quarterOfYear);
dayjs.extend(weekOfYear);
dayjs.extend(advancedFormat);

const { Title } = Typography;
const { RangePicker } = DatePicker;
const { Option } = Select;
const { useBreakpoint } = Grid;

type ViewMode = "daily" | "weekly" | "monthly" | "quarterly" | "custom";

type GroupBy = 'OVERALL' | 'CATEGORY' | 'SHIFT';

const ORDER_BY_OPTIONS: { value: GroupBy, label: string }[] = [
    { value: 'OVERALL', label: 'Division, Department & Shift' },
    { value: 'CATEGORY', label: 'Salary Category' },
    { value: 'SHIFT', label: 'Shift' },
];

// The group headers already show these, so the tables under them leave them out.
const HIDDEN_BY_GROUPING: Record<GroupBy, string[]> = {
    OVERALL: ['sno', 'machineDivision', 'department', 'categoryName', 'shiftName'],
    CATEGORY: ['sno', 'categoryName'],
    SHIFT: ['sno', 'shiftName'],
};

const machineOrTask = (r: WorkValidationData) =>
    r.workType === 'TASK' && r.taskRating && r.taskRating !== '-' ? `${r.allocatedMachines} (${r.taskRating}/10)` : r.allocatedMachines;

const getDateRange = (
    mode: ViewMode,
    selectedDate: Dayjs,
    dateRange: [Dayjs | null, Dayjs | null]
): { startDate: string, endDate: string } => {
    switch (mode) {
        case "daily":
            return { startDate: selectedDate.format("YYYY-MM-DD"), endDate: selectedDate.format("YYYY-MM-DD") };
        case "weekly":
            return {
                startDate: selectedDate.startOf("week").format("YYYY-MM-DD"),
                endDate: selectedDate.endOf("week").format("YYYY-MM-DD")
            };
        case "monthly":
            return {
                startDate: selectedDate.startOf("month").format("YYYY-MM-DD"),
                endDate: selectedDate.endOf("month").format("YYYY-MM-DD")
            };
        case "quarterly":
            return {
                startDate: selectedDate.startOf("quarter").format("YYYY-MM-DD"),
                endDate: selectedDate.endOf("quarter").format("YYYY-MM-DD")
            };
        case "custom":
            return {
                startDate: dateRange[0]?.format("YYYY-MM-DD") || selectedDate.format("YYYY-MM-DD"),
                endDate: dateRange[1]?.format("YYYY-MM-DD") || selectedDate.format("YYYY-MM-DD")
            };
        default:
            return { startDate: selectedDate.format("YYYY-MM-DD"), endDate: selectedDate.format("YYYY-MM-DD") };
    }
};

export interface WorkValidationData {
    empNo: string;
    empName: string;
    attendDate: string;
    shiftName: string;
    attendanceStatus: string;
    firstInTime: string;
    lastOutTime: string;
    workHours: string;
    loggedHours: string;
    allocatedMachines: string;
    workGradeId?: number;
    workGrade?: string;
    performance: string;
    efficiencyText: string;
    workType?: 'MACHINE' | 'TASK' | null;
    taskNames?: string;
    taskTeamRating?: string;
    taskRating?: string;
    taskEfficiency?: string;
    assignmentStatus: string;
    division: string;
    department: string;
    departmentId: number;
    categoryName: string;
    shiftId: number;
    branchId: number;
    branchName: string;
}

/** Totals the API computes for a group of validation rows. */
interface WorkValidationStats {
    total: number;
    worked: number;
    presentNoAssignment: number;
    assignedAbsent: number;
    absent: number;
    better: number;
    good: number;
    bad: number;
}

type ValidationGrouped = GroupedResult<WorkValidationData, WorkValidationStats>;

const EMPTY_STATS: WorkValidationStats = { total: 0, worked: 0, presentNoAssignment: 0, assignedAbsent: 0, absent: 0, better: 0, good: 0, bad: 0 };
const EMPTY_GROUPED: ValidationGrouped = { summary: EMPTY_STATS, groups: [] };

/** The validation totals shown on a group header, and on the summary line. */
const renderValidationStats = (s: WorkValidationStats) => (
    <>
        {s.worked > 0 && <Tag color="success" style={{ margin: 0 }}>Worked {s.worked}</Tag>}
        {s.presentNoAssignment > 0 && <Tag color="warning" style={{ margin: 0 }}>Present - No Assignment {s.presentNoAssignment}</Tag>}
        {s.assignedAbsent > 0 && <Tag color="error" style={{ margin: 0 }}>Assigned - Absent {s.assignedAbsent}</Tag>}
        {s.absent > 0 && <Tag style={{ margin: 0 }}>Absent {s.absent}</Tag>}
        {s.better > 0 && <Tag color="green" style={{ margin: 0 }}>Better {s.better}</Tag>}
        {s.good > 0 && <Tag color="blue" style={{ margin: 0 }}>Good {s.good}</Tag>}
        {s.bad > 0 && <Tag color="red" style={{ margin: 0 }}>Bad {s.bad}</Tag>}
    </>
);

const WorkValidationReport: React.FC = () => {
    const navigate = useNavigate();
    const screens = useBreakpoint();
    const isMobile = !screens.md;
    const { hasAnyPermission } = usePermissions();
    const canExport = hasAnyPermission([
        "REPORT_WORK_VALIDATION:EXPORT",
        "REPORT_WORK_VALIDATION:VIEW_ALL",
        "ATTENDANCE:VIEW_ALL",
    ]);

    const [loading, setLoading] = useState<boolean>(false);
    const [data, setData] = useState<WorkValidationData[]>([]);
    
    // Filters
    const [viewMode, setViewMode] = useState<ViewMode>("daily");
    const [selectedDate, setSelectedDate] = useState<Dayjs>(dayjs().subtract(1, 'day'));
    const [dateRange, setDateRange] = useState<[Dayjs | null, Dayjs | null]>([dayjs().startOf("week"), dayjs()]);
    
    // Master data for filters
    const [branches, setBranches] = useState<{ id: number, name: string }[]>([]);
    const [divisions, setDivisions] = useState<{ id: number, name: string }[]>([]);
    const [departments, setDepartments] = useState<{ id: number, name: string }[]>([]);
    const [shifts, setShifts] = useState<{ id: number, name: string }[]>([]);
    const [categories, setCategories] = useState<{ id: number, name: string }[]>([]);
    
    // Selected states
    const [selectedBranch, setSelectedBranch] = useState<number | undefined>();
    const [selectedDivision, setSelectedDivision] = useState<number | undefined>();
    const [selectedDepartment, setSelectedDepartment] = useState<number | undefined>();
    const [selectedShift, setSelectedShift] = useState<number | undefined>();
    const [selectedCategory, setSelectedCategory] = useState<string | undefined>();
    const [selectedStatus, setSelectedStatus] = useState<string | undefined>();
    const [selectedAttendanceStatus, setSelectedAttendanceStatus] = useState<string | undefined>();
    const [searchTerm, setSearchTerm] = useState<string>('');
    const [appliedSearchTerm, setAppliedSearchTerm] = useState<string>('');
    
    const [exportingPdf, setExportingPdf] = useState(false);
    const [exportingExcel, setExportingExcel] = useState(false);
    // How the API groups and orders the report: on screen, in the PDF and in Excel.
    const [groupBy, setGroupBy] = useState<GroupBy>('OVERALL');
    // Changing the order quickly can bring replies back out of turn; only the latest one is used.
    const latestRequest = useRef(0);

    // Grouped view: the API arranges Division > Department > Shift and totals each group.
    const [viewType, setViewType] = useState<ViewType>('grouped');
    const [grouped, setGrouped] = useState<ValidationGrouped>(EMPTY_GROUPED);
    const [expandedKeys, setExpandedKeys] = useState<string[]>([]);
    
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [totalRecords, setTotalRecords] = useState(0);
    const [appliedFilters, setAppliedFilters] = useState<any>(null);
    const [hasSearched, setHasSearched] = useState(false);

    const handleApply = () => {
        setAppliedSearchTerm(searchTerm);
        const filters = {
            viewMode, selectedDate, dateRange,
            branchId: selectedBranch,
            divisionId: selectedDivision,
            departmentId: selectedDepartment,
            shiftId: selectedShift,
            categoryName: selectedCategory,
            status: selectedStatus,
            attendanceStatus: selectedAttendanceStatus,
            searchTerm
        };
        setAppliedFilters(filters);
        setCurrentPage(1);
        setHasSearched(true);
    };

    const reportParams = (filters: any) => {
        const { startDate, endDate } = getDateRange(filters.viewMode, filters.selectedDate, filters.dateRange);
        return {
            startDate,
            endDate,
            includeAbsent: true,
            branchId: filters.branchId ?? undefined,
            divisionId: filters.divisionId ?? undefined,
            departmentId: filters.departmentId ?? undefined,
            shiftId: filters.shiftId ?? undefined,
            categoryName: filters.categoryName ?? undefined,
            status: filters.status ?? undefined,
            attendanceStatus: filters.attendanceStatus ?? undefined,
            searchTerm: filters.searchTerm || undefined,
            groupBy,
        };
    };

    const fetchGrouped = async (filters: any) => {
        const request = ++latestRequest.current;
        setLoading(true);
        try {
            const response = await superAdmin.getWorkValidationGrouped(reportParams(filters));
            if (request !== latestRequest.current) return;
            setGrouped(response || EMPTY_GROUPED);
        } catch (error) {
            if (request !== latestRequest.current) return;
            console.error("Error fetching grouped work validation data", error);
            toastService.error(typeof error === 'string' ? error : "Failed to fetch work validation report data.");
            setGrouped(EMPTY_GROUPED);
        } finally {
            if (request === latestRequest.current) setLoading(false);
        }
    };

    // Apply (or switching view or order) loads what the showing view needs: every group, or one page of rows.
    useEffect(() => {
        if (!appliedFilters) return;
        if (viewType === 'grouped') fetchGrouped(appliedFilters);
        else fetchReportData(currentPage, pageSize, appliedFilters);
    }, [appliedFilters, viewType, groupBy]);

    // Open the divisions whenever new groups arrive.
    useEffect(() => {
        setExpandedKeys(grouped.groups.map(g => g.key));
    }, [grouped]);

    const fetchReportData = async (page: number, size: number, filters: any = appliedFilters) => {
        if (!filters) return;
        const request = ++latestRequest.current;
        setLoading(true);
        try {
            const response = await superAdmin.getWorkValidationData({ ...reportParams(filters), page: page - 1, size });
            if (request !== latestRequest.current) return;
            
            if (response && response.content !== undefined) {
                setData(response.content);
                setTotalRecords(response.totalElements || response.content.length);
            } else {
                const arr = Array.isArray(response) ? response : [];
                setData(arr);
                setTotalRecords(arr.length);
            }
        } catch (error) {
            if (request !== latestRequest.current) return;
            console.error("Error fetching work validation data", error);
            toastService.error("Failed to fetch work validation report data.");
            setData([]);
            setTotalRecords(0);
        } finally {
            if (request === latestRequest.current) setLoading(false);
        }
    };

    const fetchFilters = async () => {
        try {
            const extractData = (res: any) => {
                if (!res) return [];
                if (Array.isArray(res)) return res;
                if (res.data && Array.isArray(res.data)) return res.data;
                if (res.content && Array.isArray(res.content)) return res.content;
                if (res.data && res.data.content && Array.isArray(res.data.content)) return res.data.content;
                return [];
            };

            const branchRes = await superAdmin.getBranches();
            const branchesData = extractData(branchRes);
            setBranches(branchesData.map((b: any) => ({ id: b.branchId ?? b.id, name: b.branchName ?? b.name })));

            const divRes = await superAdmin.getDivisions();
            const divData = extractData(divRes);
            setDivisions(divData.map((d: any) => ({ id: d.lookupId ?? d.id, name: d.lookupValue ?? d.name })));

            const deptRes = await superAdmin.getDepartments();
            const deptData = extractData(deptRes);
            setDepartments(deptData.map((d: any) => ({ id: d.lookupId ?? d.id, name: d.lookupValue ?? d.name })));
            
            const shiftRes = await superAdmin.getAllShifts();
            const shiftData = extractData(shiftRes);
            setShifts(shiftData.map((s: any) => ({ id: s.shiftId ?? s.id, name: s.shiftName ?? s.name })));

            const catRes = await superAdmin.getAllCategories();
            const catData = extractData(catRes);
            setCategories(catData.map((c: any) => ({ id: c.id, name: c.categoryName })));
        } catch (error) {
            console.error("Failed to load filters", error);
        }
    };

    useEffect(() => {
        fetchFilters();
    }, []);

    const getStatusColor = (status: string) => {
        switch (status) {
            case "Worked": return "success";
            case "Present - No Assignment": return "warning";
            case "Assigned - Absent": return "error";
            case "Absent": return "default";
            default: return "default";
        }
    };

    const getAttendanceStatusColor = (status: string): string => {
        switch (status?.toUpperCase()) {
            case 'PRESENT': return 'green';
            case 'HALF_DAY': return 'volcano';
            case 'ABSENT': return 'red';
            case 'WEEK_OFF':
            case 'WEEKOFF': return 'cyan';
            case 'HOLIDAY': return 'purple';
            case 'LEAVE': return 'gold';
            default: return 'default';
        }
    };

    const columns = [
        {
            title: 'S.No',
            key: 'sno',
            width: 70,
            render: (_text: any, _record: any, index: number) => (currentPage - 1) * pageSize + index + 1,
        },
        {
            title: 'Emp ID',
            dataIndex: 'empNo',
            key: 'empNo',
            width: 100,
        },
        {
            title: 'Emp Name',
            dataIndex: 'empName',
            key: 'empName',
            width: 150,
        },
        {
            title: 'Division',
            dataIndex: 'division',
            key: 'machineDivision',
            width: 130,
        },
        {
            title: 'Department',
            dataIndex: 'department',
            key: 'department',
            width: 140,
        },
        {
            title: 'Salary Category',
            dataIndex: 'categoryName',
            key: 'categoryName',
            width: 130,
            render: (text: string) => text || '-',
        },
        {
            title: 'Date',
            dataIndex: 'attendDate',
            key: 'attendDate',
            width: 120,
        },
        {
            title: 'Shift',
            dataIndex: 'shiftName',
            key: 'shiftName',
            width: 100,
        },
        {
            title: 'In Time',
            dataIndex: 'firstInTime',
            key: 'firstInTime',
            width: 100,
        },
        {
            title: 'Out Time',
            dataIndex: 'lastOutTime',
            key: 'lastOutTime',
            width: 100,
        },
        {
            title: 'Machine / Task',
            dataIndex: 'allocatedMachines',
            key: 'allocatedMachines',
            width: 220,
            render: (text: string, record: WorkValidationData) =>
                record.workType === 'TASK' ? (
                    <span><Tag color="purple" style={{ marginRight: 6 }}>Task</Tag>{record.taskNames || text}</span>
                ) : text,
        },
        {
            title: 'Task Rating (own / team)',
            key: 'taskRating',
            width: 150,
            render: (_: unknown, record: WorkValidationData) =>
                record.workType === 'TASK' && record.taskRating && record.taskRating !== '-'
                    ? <span><strong>{record.taskRating}</strong> / {record.taskTeamRating} <span style={{ color: '#8c8c8c' }}>(of 10)</span></span>
                    : '-',
        },
        {
            title: 'Working Grade',
            dataIndex: 'workGrade',
            key: 'workGrade',
            width: 120,
            render: (text: string) => text || '-'
        },
        {
            title: 'Working Hrs',
            dataIndex: 'workHours',
            key: 'workHours',
            width: 100,
        },
        {
            title: 'Logged Hrs',
            dataIndex: 'loggedHours',
            key: 'loggedHours',
            width: 100,
        },
        {
            title: 'Present / WeekOff',
            dataIndex: 'attendanceStatus',
            key: 'attendanceStatus',
            width: 120,
            render: (text: string) => <Tag color={getAttendanceStatusColor(text)}>{text}</Tag>
        },
        {
            title: 'Performance',
            dataIndex: 'performance',
            key: 'performance',
            width: 120,
        },
        {
            title: 'Status',
            dataIndex: 'assignmentStatus',
            key: 'assignmentStatus',
            width: 180,
            render: (text: string) => <Tag color={getStatusColor(text)}>{text}</Tag>
        },
    ];

    const leafColumns = columns.filter(c => !HIDDEN_BY_GROUPING[groupBy].includes(c.key as string));

    const periodText = () => {
        const { startDate, endDate } = getDateRange(appliedFilters.viewMode, appliedFilters.selectedDate, appliedFilters.dateRange);
        return startDate === endDate ? `Date: ${startDate}` : `Date: ${startDate} to ${endDate}`;
    };

    const describeFilters = () => {
        const f = appliedFilters;
        const name = (id: number, list: { id: number, name: string }[]) => list.find(x => x.id === id)?.name ?? id;
        const parts: string[] = [];
        if (f.branchId != null) parts.push(`Branch: ${name(f.branchId, branches)}`);
        if (f.divisionId != null) parts.push(`Division: ${name(f.divisionId, divisions)}`);
        if (f.departmentId != null) parts.push(`Department: ${name(f.departmentId, departments)}`);
        if (f.shiftId != null) parts.push(`Shift: ${name(f.shiftId, shifts)}`);
        if (f.categoryName) parts.push(`Salary Category: ${f.categoryName}`);
        if (f.attendanceStatus) parts.push(`Attendance: ${f.attendanceStatus}`);
        if (f.status) parts.push(`Status: ${f.status}`);
        if (f.searchTerm) parts.push(`Search: "${f.searchTerm}"`);
        return parts.join(" | ");
    };

    // One flat sheet, rows in the chosen order, so it can be filtered and totalled in Excel.
    const handleDownloadExcel = async () => {
        if (!appliedFilters) return;
        try {
            setExportingExcel(true);
            const rows: WorkValidationData[] = await superAdmin.getWorkValidationDataAll(reportParams(appliedFilters));
            if (!rows || rows.length === 0) {
                toastService.warning("No data available to export.");
                return;
            }

            const sheetColumns: { head: string, width: number, value: (r: WorkValidationData, i: number) => string | number | undefined }[] = [
                { head: "S.No", width: 7, value: (_, i) => i + 1 },
                { head: "Division", width: 18, value: r => r.division },
                { head: "Department", width: 20, value: r => r.department },
                { head: "Shift", width: 14, value: r => r.shiftName },
                { head: "Salary Category", width: 18, value: r => r.categoryName || "-" },
                { head: "Emp ID", width: 11, value: r => r.empNo },
                { head: "Emp Name", width: 26, value: r => r.empName },
                { head: "Date", width: 13, value: r => r.attendDate },
                { head: "In Time", width: 10, value: r => r.firstInTime },
                { head: "Out Time", width: 10, value: r => r.lastOutTime },
                { head: "Machine / Task", width: 30, value: r => (r.workType === 'TASK' ? `Task: ${r.taskNames || r.allocatedMachines}` : r.allocatedMachines) },
                { head: "Task Rating (own)", width: 17, value: r => (r.workType === 'TASK' ? r.taskRating : "-") },
                { head: "Task Rating (team)", width: 18, value: r => (r.workType === 'TASK' ? r.taskTeamRating : "-") },
                { head: "Working Grade", width: 15, value: r => r.workGrade || "-" },
                { head: "Working Hrs", width: 13, value: r => r.workHours },
                { head: "Logged Hrs", width: 12, value: r => r.loggedHours },
                { head: "Attendance", width: 14, value: r => r.attendanceStatus },
                { head: "Performance", width: 14, value: r => r.performance },
                { head: "Validation Status", width: 26, value: r => r.assignmentStatus },
            ];
            const count = (status: string) => rows.filter(r => r.assignmentStatus === status).length;
            const filtersText = describeFilters();

            await downloadExcelReport({
                filename: `Work_Validation_${dayjs().format('YYYYMMDD_HHmm')}.xlsx`,
                sheetName: "Work Validation",
                titleLines: [
                    "Ashok Textile Mills Pvt Ltd",
                    "Work Validation Report",
                    `${periodText()}  |  Order by: ${ORDER_BY_OPTIONS.find(o => o.value === groupBy)?.label}`,
                    ...(filtersText ? [`Filters: ${filtersText}`] : []),
                    `Total ${rows.length}  |  Worked ${count("Worked")}, Present - No Assignment ${count("Present - No Assignment")}, Assigned - Absent ${count("Assigned - Absent")}, Absent ${count("Absent")}`,
                ],
                columns: sheetColumns,
                rows: rows.map((r, i) => sheetColumns.map(c => c.value(r, i))),
            });
            toastService.success("Excel report ready");
        } catch (error) {
            console.error("Failed to generate Excel:", error);
            toastService.error(typeof error === 'string' ? error : "Failed to generate Excel");
        } finally {
            setExportingExcel(false);
        }
    };

    const handleDownloadPDF = async () => {
        if (!appliedFilters) {
            toastService.warning("Please apply filters before exporting.");
            return;
        }

        try {
            setExportingPdf(true);
            const groupedExport: ValidationGrouped | null = await superAdmin.getWorkValidationGrouped(reportParams(appliedFilters));
            if (!groupedExport || groupedExport.summary.total === 0) {
                toastService.warning("No data available to export.");
                return;
            }

            // The same columns as the screen: whatever the group headers already say is left out.
            const pdfColumns: { head: string, value: (r: WorkValidationData, i: number) => string | number, hideIn: GroupBy[] }[] = [
                { head: "S.No", value: (_, i) => i + 1, hideIn: ['OVERALL'] },
                { head: "Emp ID", value: r => r.empNo, hideIn: [] },
                { head: "Emp Name", value: r => r.empName, hideIn: [] },
                { head: "Salary Category", value: r => r.categoryName || "-", hideIn: ['OVERALL', 'CATEGORY'] },
                { head: "Date", value: r => r.attendDate, hideIn: [] },
                { head: "Shift", value: r => r.shiftName, hideIn: ['OVERALL', 'SHIFT'] },
                { head: "In", value: r => r.firstInTime, hideIn: [] },
                { head: "Out", value: r => r.lastOutTime, hideIn: [] },
                { head: "Machine / Task", value: machineOrTask, hideIn: [] },
                { head: "Grade", value: r => r.workGrade || "-", hideIn: [] },
                { head: "Work Hrs", value: r => r.workHours, hideIn: [] },
                { head: "Logged Hrs", value: r => r.loggedHours, hideIn: [] },
                { head: "Attendance", value: r => r.attendanceStatus, hideIn: [] },
                { head: "Performance", value: r => r.performance, hideIn: [] },
                { head: "Validation Status", value: r => r.assignmentStatus, hideIn: [] },
            ];
            const shownColumns = pdfColumns.filter(c => !c.hideIn.includes(groupBy));

            const doc = new jsPDF({ orientation: "landscape" });
            const pageWidth = doc.internal.pageSize.getWidth();
            const pageHeight = doc.internal.pageSize.getHeight();

            // Header Banner
            doc.setFontSize(20);
            doc.setTextColor(24, 43, 73);
            doc.setFont("helvetica", "bold");
            doc.text("Ashok Textile Mills Pvt Ltd", 14, 18);
            
            doc.setFontSize(14);
            doc.setTextColor(71, 85, 105);
            doc.setFont("helvetica", "normal");
            doc.text("Work Validation Report", 14, 26);

            doc.setFontSize(9);
            doc.setTextColor(100, 116, 139);
            doc.text(periodText(), 14, 32);
            const filtersText = describeFilters();
            if (filtersText) doc.text(`Filters: ${filtersText}`, 14, 37);

            let currentY = 45;
            // Same layout as the screen: the groups as the API arranged them, each headed by its own
            // totals, with one employee table in each innermost group.
            const headFont = [[24, 43, 73], [51, 65, 85], [71, 85, 105]];
                const drawGroup = (nodes: ApiGroup<WorkValidationData, WorkValidationStats>[], level: number) => {
                    nodes.forEach(node => {
                        if (currentY > pageHeight - (node.children?.length ? 30 : 45)) {
                            doc.addPage();
                            currentY = 20;
                        }
                        const c = headFont[level] || headFont[2];
                        const x = 14 + level * 4;
                        const st = node.stats;

                        doc.setFontSize(level === 0 ? 12 : 10.5);
                        doc.setTextColor(c[0], c[1], c[2]);
                        doc.setFont("helvetica", "bold");
                        const title = `${levelTitle(node.level)}: ${node.label}`;
                        doc.text(title, x, currentY);
                        const titleWidth = doc.getTextWidth(title);

                        const parts = [`${st.total} ${st.total === 1 ? 'employee' : 'employees'}`];
                        if (st.worked) parts.push(`Worked ${st.worked}`);
                        if (st.presentNoAssignment) parts.push(`Present - No Assignment ${st.presentNoAssignment}`);
                        if (st.assignedAbsent) parts.push(`Assigned - Absent ${st.assignedAbsent}`);
                        if (st.absent) parts.push(`Absent ${st.absent}`);
                        doc.setFont("helvetica", "normal");
                        doc.setFontSize(9);
                        doc.setTextColor(100, 116, 139);
                        doc.text(parts.join("  |  "), x + titleWidth + 4, currentY);

                        if (node.children && node.children.length) {
                            currentY += 7;
                            drawGroup(node.children, level + 1);
                            return;
                        }

                        autoTable(doc, {
                            startY: currentY + 3,
                            head: [shownColumns.map(col => col.head)],
                            body: (node.rows || []).map((r, i) => shownColumns.map(col => col.value(r, i))),
                            styles: { fontSize: 8, cellPadding: 3 },
                            headStyles: { fillColor: [41, 128, 185], textColor: 255 },
                            alternateRowStyles: { fillColor: [245, 247, 250] },
                            margin: { left: x, right: 14 },
                        });
                        currentY = (doc as any).lastAutoTable.finalY + 8;
                    });
                    currentY += 2;
                };

                drawGroup(groupedExport.groups, 0);

            // Signatures Section - anchored near the bottom with ample signing space
            if (currentY > pageHeight - 45) {
                doc.addPage();
                currentY = 30;
            }

            const sigLineY = Math.max(currentY + 35, pageHeight - 32);
            const sigTextY = sigLineY + 6;

            doc.setFontSize(10);
            doc.setTextColor(24, 43, 73);
            doc.setFont("helvetica", "bold");
            doc.setDrawColor(120, 140, 160);
            doc.setLineWidth(0.75);

            // Supervisor (Left) - centered around 50mm
            doc.line(20, sigLineY, 80, sigLineY);
            doc.text("Supervisor", 50, sigTextY, { align: "center" });

            // Manager (Center) - centered around pageWidth / 2
            doc.line(pageWidth / 2 - 30, sigLineY, pageWidth / 2 + 30, sigLineY);
            doc.text("Manager", pageWidth / 2, sigTextY, { align: "center" });

            // General Manager (Right) - centered around pageWidth - 50mm
            doc.line(pageWidth - 80, sigLineY, pageWidth - 20, sigLineY);
            doc.text("General Manager", pageWidth - 50, sigTextY, { align: "center" });

            // Footer
            const pageCount = (doc as any).internal.getNumberOfPages();
            for (let i = 1; i <= pageCount; i++) {
                doc.setPage(i);
                doc.setFontSize(8);
                doc.setTextColor(150);
                doc.text(
                    `Page ${i} of ${pageCount}`,
                    pageWidth / 2,
                    pageHeight - 10,
                    { align: 'center' }
                );
            }

            viewJsPdf(doc, `Work_Validation_${dayjs().format('YYYYMMDD_HHmm')}.pdf`);
            toastService.success("Report ready");
        } catch (error) {
            console.error("Failed to generate PDF:", error);
            toastService.error("Failed to generate PDF");
        } finally {
            setExportingPdf(false);
        }
    };

    return (
        <div className="reports-overview-container">
            <div style={{ marginBottom: 24, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '16px' }}>
                <Flex align="center" gap="large">
                    <span
                        onClick={() => navigate(-1)}
                        style={{ cursor: "pointer", color: "black", display: "flex", alignItems: "center", gap: "8px", fontSize: "16px", fontWeight: 500 }}
                    >
                        <ArrowLeftOutlined /> Back
                    </span>
                    <div>
                        <Title level={2} style={{ margin: 0 }}>Work Validation Report</Title>
                        <Breadcrumb
                            style={{ marginTop: 8 }}
                            items={[
                                { title: <HomeOutlined />, onClick: () => navigate('/') },
                                { title: <span style={{ cursor: 'pointer' }} onClick={() => navigate('/reports')}>Reports</span> },
                                { title: 'Work Validation' },
                            ]}
                        />
                    </div>
                </Flex>
            </div>

            <div style={{ background: "#fff", borderRadius: 12, border: "1px solid rgba(144,144,144,0.08)", boxShadow: "0 4px 20px rgba(0,0,0,0.02)", padding: "16px 20px", marginBottom: 24 }}>
                {/* view mode |date | branch | divison | shift  | depatemnt | salary category | include absent tick box | apply  | reset */}
                <div
                    className="filter-bar"
                    onKeyDown={(e) => {
                        if (e.key === "Enter") {
                            handleApply();
                        }
                    }}
                >
                    <div className="field">
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>View Mode</div>
                        <Select
                            value={viewMode}
                            onChange={(value) => setViewMode(value)}
                            style={{ width: "100%", height: 32 }}
                            options={[
                                { value: "daily", label: "Daily" },
                                { value: "weekly", label: "Weekly" },
                                { value: "monthly", label: "Monthly" },
                                { value: "quarterly", label: "3 Months" },
                                { value: "custom", label: "Custom" },
                            ]}
                        />
                    </div>

                    <div className={`field ${viewMode === "custom" ? "custom-date-field" : "date-field"}`}>
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Date</div>
                        {viewMode === "custom" ? (
                            <RangePicker
                                value={dateRange}
                                onChange={(dates) => setDateRange(dates as [Dayjs | null, Dayjs | null])}
                                style={{ width: "100%", height: 32 }}
                            />
                        ) : (
                            <DatePicker
                                value={selectedDate}
                                onChange={(date) => setSelectedDate(date || dayjs())}
                                picker={viewMode === "daily" ? "date" : viewMode === "weekly" ? "week" : viewMode === "monthly" ? "month" : "quarter"}
                                style={{ width: "100%", height: 32 }}
                                allowClear={false}
                            />
                        )}
                    </div>

                    <div className="field">
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Branch</div>
                        <Select
                            placeholder="All Branches"
                            allowClear
                            value={selectedBranch}
                            onChange={setSelectedBranch}
                            style={{ width: "100%", height: 32 }}
                            options={branches.map(b => ({ value: b.id, label: b.name }))}
                        />
                    </div>
                    
                    <div className="field">
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Division</div>
                        <Select
                            placeholder="All Divisions"
                            allowClear
                            value={selectedDivision}
                            onChange={setSelectedDivision}
                            style={{ width: "100%", height: 32 }}
                            options={divisions.map(d => ({ value: d.id, label: d.name }))}
                        />
                    </div>
                    
                    <div className="field">
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Shift</div>
                        <Select
                            placeholder="All Shifts"
                            allowClear
                            value={selectedShift}
                            onChange={setSelectedShift}
                            style={{ width: "100%", height: 32 }}
                            options={shifts.map(s => ({ value: s.id, label: s.name }))}
                        />
                    </div>

                    <div className="field">
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Department</div>
                        <Select
                            placeholder="All Departments"
                            allowClear
                            value={selectedDepartment}
                            onChange={setSelectedDepartment}
                            style={{ width: "100%", height: 32 }}
                            options={departments.map(d => ({ value: d.id, label: d.name }))}
                        />
                    </div>

                    <div className="field">
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Salary Category</div>
                        <Select
                            placeholder="All Categories"
                            allowClear
                            value={selectedCategory}
                            onChange={setSelectedCategory}
                            style={{ width: "100%", height: 32 }}
                            options={categories.map(c => ({ value: c.name, label: c.name }))}
                        />
                    </div>
                    
                    <div className="field">
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Attendance</div>
                        <Select
                            placeholder="All Statuses"
                            allowClear
                            value={selectedAttendanceStatus}
                            onChange={setSelectedAttendanceStatus}
                            style={{ width: "100%", height: 32 }}
                            options={[
                                { value: "PRESENT", label: "Present" },
                                { value: "ABSENT", label: "Absent" },
                                { value: "HALF_DAY", label: "Half Day" },
                                { value: "WEEK_OFF", label: "Week Off" },
                                { value: "HOLIDAY", label: "Holiday" },
                                { value: "LEAVE", label: "Leave" }
                            ]}
                        />
                    </div>
                    
                    <div className="field">
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Status</div>
                        <Select
                            placeholder="All Statuses"
                            allowClear
                            value={selectedStatus}
                            onChange={setSelectedStatus}
                            style={{ width: "100%", height: 32 }}
                            options={[
                                { value: "Worked", label: "Worked" },
                                { value: "Present - No Assignment", label: "Present - No Assignment" },
                                { value: "Assigned - Absent", label: "Assigned - Absent" }
                            ]}
                        />
                    </div>

                    <div className="field search-field" style={{ width: 180, flex: "0 0 180px" }}>
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Search Employee</div>
                        <Input
                            placeholder="Search employee, ID, machine..."
                            allowClear
                            autoComplete="off"
                            prefix={<SearchOutlined style={{ color: "#bfbfbf" }} />}
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            onPressEnter={handleApply}
                            style={{ width: "100%", height: 32 }}
                        />
                    </div>

                    <div className="actions" style={{ display: 'flex', alignItems: 'flex-end', gap: '8px' }}>
                        <Button
                            type="primary"
                            icon={<SearchOutlined />}
                            onClick={handleApply}
                            style={{ height: 32 }}
                            loading={loading}
                        >
                            Apply
                        </Button>
                        <Button
                            icon={<ReloadOutlined />}
                            onClick={() => {
                                setViewMode("daily");
                                setSelectedDate(dayjs().subtract(1, 'day'));
                                setDateRange([dayjs().startOf("week"), dayjs()]);
                                setSelectedBranch(undefined);
                                setSelectedDivision(undefined);
                                setSelectedDepartment(undefined);
                                setSelectedShift(undefined);
                                setSelectedCategory(undefined);
                                setSelectedStatus(undefined);
                                setSelectedAttendanceStatus(undefined);
                                setSearchTerm('');
                                setAppliedSearchTerm('');
                                setCurrentPage(1);
                                setAppliedFilters(null);
                                setHasSearched(false);
                                setData([]);
                                setTotalRecords(0);
                                setGrouped(EMPTY_GROUPED);
                            }}
                            style={{ height: 32 }}
                        >
                            Reset
                        </Button>
                    </div>
                </div>
            </div>

            <div style={{ background: "#fff", borderRadius: 12, border: "1px solid rgba(144,144,144,0.08)", boxShadow: "0 4px 20px rgba(0,0,0,0.02)", padding: "16px 20px" }}>
                <Flex justify="space-between" align="center" wrap="wrap" gap="small" style={{ marginBottom: 16 }}>
                    <Title level={4} style={{ margin: 0 }}>
                        Validation Records {(viewType === 'grouped' ? grouped.summary.total : totalRecords) > 0 ? `(${viewType === 'grouped' ? grouped.summary.total : totalRecords})` : ''}
                    </Title>
                </Flex>

                <ReportToolbar
                    orderBy={{
                        value: groupBy,
                        options: ORDER_BY_OPTIONS,
                        onChange: (value) => {
                            setGroupBy(value as GroupBy);
                            setCurrentPage(1);
                        },
                    }}
                    viewType={viewType}
                    onViewTypeChange={setViewType}
                    onExpandAll={() => setExpandedKeys(collectGroupKeys(grouped.groups))}
                    onCollapseAll={() => setExpandedKeys([])}
                    onExcel={handleDownloadExcel}
                    onPdf={handleDownloadPDF}
                    excelLoading={exportingExcel}
                    pdfLoading={exportingPdf}
                    exportDisabled={!canExport || !hasSearched}
                />

                {viewType === 'grouped' && grouped.summary.total > 0 && (
                    <Flex gap={8} wrap="wrap" align="center" style={{ marginBottom: 12 }}>
                        <span style={{ fontSize: 12, color: '#595959', fontWeight: 500 }}>All groups:</span>
                        {renderValidationStats(grouped.summary)}
                    </Flex>
                )}

                {viewType === 'grouped' ? (
                    <Spin spinning={loading}>
                        {grouped.groups.length > 0 ? (
                            <GroupedView<WorkValidationData, WorkValidationStats>
                                groups={grouped.groups}
                                expandedKeys={expandedKeys}
                                onExpandedChange={setExpandedKeys}
                                renderStats={renderValidationStats}
                                renderLeaf={(rows) => (
                                    <Table
                                        columns={leafColumns}
                                        dataSource={rows}
                                        rowKey={(record) => `${record.empNo}_${record.attendDate}`}
                                        size="small"
                                        pagination={false}
                                        scroll={{ x: 'max-content' }}
                                        bordered
                                    />
                                )}
                            />
                        ) : (
                            <Empty description={hasSearched ? "No validation records for the selected filters" : "Apply the filters to load the report"} />
                        )}
                    </Spin>
                ) : (
                <Table
                    columns={columns}
                    dataSource={data}
                    rowKey={(record) => `${record.empNo}_${record.attendDate}`}
                    loading={loading}
                    pagination={{
                        current: currentPage,
                        pageSize: pageSize,
                        total: totalRecords,
                        showSizeChanger: true,
                        pageSizeOptions: ['10', '20', '50', '100'],
                        onChange: (page, size) => {
                            setCurrentPage(page);
                            if (size) {
                                setPageSize(size);
                                fetchReportData(page, size);
                            } else {
                                fetchReportData(page, pageSize);
                            }
                        }
                    }}
                    scroll={{ x: 'max-content' }}
                    bordered
                />
                )}
            </div>
        </div>
    );
};

export default WorkValidationReport;

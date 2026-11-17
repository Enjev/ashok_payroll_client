import React, { useState, useEffect, useMemo } from 'react';
import { Card, Col, Row, Typography, DatePicker, Select, Button, Table, Flex, Breadcrumb, Tag, Grid, Input, Segmented, Empty, Spin } from 'antd';
import { HomeOutlined, SearchOutlined, FilePdfOutlined, ReloadOutlined, ArrowLeftOutlined } from '@ant-design/icons';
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
import { ApiGroup, GroupedResult, GroupedView, collectGroupKeys } from '../../Dashboard/PerformanceDashboard/PerformanceGroups';
import './WorkValidationReport.css';

dayjs.extend(quarterOfYear);
dayjs.extend(weekOfYear);
dayjs.extend(advancedFormat);

const { Title } = Typography;
const { RangePicker } = DatePicker;
const { Option } = Select;
const { useBreakpoint } = Grid;

type ViewMode = "daily" | "weekly" | "monthly" | "quarterly" | "custom";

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
    const [selectedReportType, setSelectedReportType] = useState<'overall' | 'category' | 'shift'>('overall');

    // Grouped view: the API arranges Division > Department > Shift and totals each group.
    const [viewType, setViewType] = useState<'grouped' | 'table'>('grouped');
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

    const fetchGrouped = async (filters: any) => {
        setLoading(true);
        try {
            const { startDate, endDate } = getDateRange(filters.viewMode, filters.selectedDate, filters.dateRange);
            const response = await superAdmin.getWorkValidationGrouped({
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
            });
            setGrouped(response || EMPTY_GROUPED);
        } catch (error) {
            console.error("Error fetching grouped work validation data", error);
            toastService.error(typeof error === 'string' ? error : "Failed to fetch work validation report data.");
            setGrouped(EMPTY_GROUPED);
        } finally {
            setLoading(false);
        }
    };

    // Apply (or switching view) loads what the showing view needs: every group, or one page of rows.
    useEffect(() => {
        if (!appliedFilters) return;
        if (viewType === 'grouped') fetchGrouped(appliedFilters);
        else fetchReportData(currentPage, pageSize, appliedFilters);
    }, [appliedFilters, viewType]);

    // Open the divisions whenever new groups arrive.
    useEffect(() => {
        setExpandedKeys(grouped.groups.map(g => g.key));
    }, [grouped]);

    const fetchReportData = async (page: number, size: number, filters: any = appliedFilters) => {
        if (!filters) return;
        setLoading(true);
        try {
            const { startDate, endDate } = getDateRange(filters.viewMode, filters.selectedDate, filters.dateRange);
            const response = await superAdmin.getWorkValidationData({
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
                page: page - 1,
                size: size
            });
            
            if (response && response.content !== undefined) {
                setData(response.content);
                setTotalRecords(response.totalElements || response.content.length);
            } else {
                const arr = Array.isArray(response) ? response : [];
                setData(arr);
                setTotalRecords(arr.length);
            }
        } catch (error) {
            console.error("Error fetching work validation data", error);
            toastService.error("Failed to fetch work validation report data.");
            setData([]);
            setTotalRecords(0);
        } finally {
            setLoading(false);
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

    // Under a shift the headers already show the shift; S.No and salary category are left out.
    const leafColumns = columns.filter(c => !['sno', 'categoryName', 'shiftName'].includes(c.key as string));

    const handleDownloadPDF = async (reportType: 'overall' | 'category' | 'shift' = 'overall') => {
        if (!appliedFilters) {
            toastService.warning("Please apply filters before exporting.");
            return;
        }

        try {
            setExportingPdf(true);
            const { startDate, endDate } = getDateRange(appliedFilters.viewMode, appliedFilters.selectedDate, appliedFilters.dateRange);
            const exportParams = {
                startDate,
                endDate,
                includeAbsent: true,
                branchId: appliedFilters.branchId ?? undefined,
                divisionId: appliedFilters.divisionId ?? undefined,
                departmentId: appliedFilters.departmentId ?? undefined,
                shiftId: appliedFilters.shiftId ?? undefined,
                categoryName: appliedFilters.categoryName ?? undefined,
                status: appliedFilters.status ?? undefined,
                attendanceStatus: appliedFilters.attendanceStatus ?? undefined,
                searchTerm: appliedFilters.searchTerm || undefined,
            };

            let allData: WorkValidationData[] = [];
            let groupedExport: ValidationGrouped | null = null;
            if (reportType === 'overall') {
                groupedExport = await superAdmin.getWorkValidationGrouped(exportParams);
                if (!groupedExport || groupedExport.summary.total === 0) {
                    toastService.warning("No data available to export.");
                    setExportingPdf(false);
                    return;
                }
            } else {
                allData = await superAdmin.getWorkValidationDataAll(exportParams);
                if (!allData || allData.length === 0) {
                    toastService.warning("No data available to export.");
                    setExportingPdf(false);
                    return;
                }
            }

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
            const dateStr = startDate === endDate ? startDate : `${startDate} to ${endDate}`;
            doc.text(`Date: ${dateStr}`, 14, 32);

            let currentY = 45;
            if (groupedExport) {
                // Same layout as the screen: Division > Department > Shift as the API grouped them, each
                // group headed by its own totals, one employee table per shift.
                const headFont = [[24, 43, 73], [51, 65, 85], [71, 85, 105]];
                const levelName = { DIVISION: "Division", DEPARTMENT: "Department", SHIFT: "Shift" };
                const drawGroup = (nodes: ApiGroup<WorkValidationData, WorkValidationStats>[], level: number) => {
                    nodes.forEach(node => {
                        if (currentY > pageHeight - (node.level === 'SHIFT' ? 45 : 30)) {
                            doc.addPage();
                            currentY = 20;
                        }
                        const c = headFont[level] || headFont[2];
                        const x = 14 + level * 4;
                        const st = node.stats;

                        doc.setFontSize(level === 0 ? 12 : 10.5);
                        doc.setTextColor(c[0], c[1], c[2]);
                        doc.setFont("helvetica", "bold");
                        const title = `${levelName[node.level]}: ${node.label}`;
                        doc.text(title, x, currentY);

                        const parts = [`${st.total} ${st.total === 1 ? 'employee' : 'employees'}`];
                        if (st.worked) parts.push(`Worked ${st.worked}`);
                        if (st.presentNoAssignment) parts.push(`Present - No Assignment ${st.presentNoAssignment}`);
                        if (st.assignedAbsent) parts.push(`Assigned - Absent ${st.assignedAbsent}`);
                        if (st.absent) parts.push(`Absent ${st.absent}`);
                        doc.setFont("helvetica", "normal");
                        doc.setFontSize(9);
                        doc.setTextColor(100, 116, 139);
                        doc.text(parts.join("  |  "), x + doc.getTextWidth(title) + 4, currentY);

                        if (node.children && node.children.length) {
                            currentY += 7;
                            drawGroup(node.children, level + 1);
                            return;
                        }

                        autoTable(doc, {
                            startY: currentY + 3,
                            head: [["Emp ID", "Emp Name", "Date", "In", "Out", "Machine / Task", "Grade", "Work Hrs", "Logged Hrs", "Attendance", "Performance", "Validation Status"]],
                            body: (node.rows || []).map(r => [
                                r.empNo, r.empName, r.attendDate, r.firstInTime, r.lastOutTime,
                                (r.workType === 'TASK' && r.taskRating && r.taskRating !== '-' ? `${r.allocatedMachines} (${r.taskRating}/10)` : r.allocatedMachines),
                                r.workGrade || "-", r.workHours, r.loggedHours, r.attendanceStatus, r.performance, r.assignmentStatus
                            ]),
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
            } else {
                // Grouping Logic
                let dataToProcess = [...allData];
                if (reportType === 'category') {
                    dataToProcess.sort((a, b) => (a.categoryName || "").localeCompare(b.categoryName || ""));
                }

                const groupedData = dataToProcess.reduce((acc, curr) => {
                    let groupKey = "All Employees";
                    
                    if (reportType === 'shift') {
                        groupKey = curr.shiftName || "Unknown Shift";
                    } else if (reportType === 'category') {
                        groupKey = curr.categoryName || "Unknown Category";
                    }

                    if (!acc[groupKey]) {
                        acc[groupKey] = [];
                    }
                    acc[groupKey].push(curr);
                    return acc;
                }, {} as Record<string, WorkValidationData[]>);


                const tableColumns = [
                    { header: "S.No", dataKey: "sno" },
                    { header: "Emp ID", dataKey: "empNo" },
                    { header: "Emp Name", dataKey: "empName" },
                    { header: "Salary Category", dataKey: "categoryName" },
                    { header: "Date", dataKey: "attendDate" },
                    { header: "Shift", dataKey: "shiftName" },
                    { header: "In", dataKey: "firstInTime" },
                    { header: "Out", dataKey: "lastOutTime" },
                    { header: "Machine / Task", dataKey: "allocatedMachines" },
                    { header: "Grade", dataKey: "workGrade" },
                    { header: "Work Hrs", dataKey: "workHours" },
                    { header: "Logged Hrs", dataKey: "loggedHours" },
                    { header: "Attendance", dataKey: "attendanceStatus" },
                    { header: "Performance", dataKey: "performance" },
                    { header: "Validation Status", dataKey: "assignmentStatus" },
                ];

                (Object.entries(groupedData) as [string, any[]][]).forEach(([groupName, groupRecords], index) => {
                    if (index > 0) {
                        currentY += 15;
                        if (currentY > pageHeight - 30) {
                            doc.addPage();
                            currentY = 20;
                        }
                    }

                    doc.setFontSize(12);
                    doc.setTextColor(24, 43, 73);
                    doc.setFont("helvetica", "bold");
                    
                    let labelPrefix = "";
                    if (reportType === 'shift') labelPrefix = "Shift: ";
                    else if (reportType === 'category') labelPrefix = "Salary Category: ";

                    if (reportType === 'overall') {
                        doc.text("Overall Report", 14, currentY);
                    } else {
                        doc.text(`${labelPrefix}${groupName}`, 14, currentY);
                    }
                    currentY += 5;

                    autoTable(doc, {
                        startY: currentY,
                        head: [tableColumns.map(c => c.header)],
                        body: (groupRecords as WorkValidationData[]).map((r, i) => [
                            i + 1, r.empNo, r.empName, r.categoryName || "-", r.attendDate, r.shiftName, r.firstInTime, r.lastOutTime,
                            (r.workType === 'TASK' && r.taskRating && r.taskRating !== '-' ? `${r.allocatedMachines} (${r.taskRating}/10)` : r.allocatedMachines), r.workGrade || "-", r.workHours, r.loggedHours, r.attendanceStatus, r.performance, r.assignmentStatus
                        ]),
                        styles: { fontSize: 8, cellPadding: 3 },
                        headStyles: { fillColor: [41, 128, 185], textColor: 255 },
                        alternateRowStyles: { fillColor: [245, 247, 250] },
                        margin: { left: 14, right: 14 },
                        didDrawPage: (data) => {
                            currentY = data.cursor ? data.cursor.y : currentY;
                        }
                    });
                });

            }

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

            doc.save(`Work_Validation_${dayjs().format('YYYYMMDD_HHmm')}.pdf`);
            toastService.success("Report downloaded successfully");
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
                <Flex gap="small" align="center">
                    <Select
                        value={selectedReportType}
                        onChange={(value: 'overall' | 'category' | 'shift') => setSelectedReportType(value)}
                        style={{ width: 250 }}
                        options={[
                            { value: "overall", label: "Overall (Division, Dept & Shift)" },
                            { value: "category", label: "Group by Salary Category" },
                            { value: "shift", label: "Group by Shift" }
                        ]}
                    />
                    <Button
                        type="primary"
                        ghost
                        icon={<FilePdfOutlined />}
                        onClick={() => handleDownloadPDF(selectedReportType)}
                        loading={exportingPdf}
                        disabled={!canExport || !hasSearched}
                    >
                        Export PDF
                    </Button>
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
                    <Flex align="center" gap="small" wrap="wrap">
                        <Segmented
                            size="small"
                            value={viewType}
                            onChange={(v) => setViewType(v as 'grouped' | 'table')}
                            options={[
                                { label: 'Grouped', value: 'grouped' },
                                { label: 'Table', value: 'table' },
                            ]}
                        />
                        {viewType === 'grouped' && (
                            <>
                                <Button size="small" onClick={() => setExpandedKeys(collectGroupKeys(grouped.groups))}>Expand all</Button>
                                <Button size="small" onClick={() => setExpandedKeys([])}>Collapse all</Button>
                            </>
                        )}
                    </Flex>
                </Flex>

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

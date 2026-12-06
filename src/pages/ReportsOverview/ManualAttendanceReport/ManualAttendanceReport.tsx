import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
    Row,
    Col,
    Typography,
    Card,
    DatePicker,
    Button,
    Table,
    Tag,
    Space,
    Input,
    Select,
    Breadcrumb,
    Flex,
    Grid,
    Tooltip
} from 'antd';
import {
    ReloadOutlined,
    SearchOutlined,
    UserOutlined,
    CheckCircleOutlined,
    ClockCircleOutlined,
    HomeOutlined,
    ArrowLeftOutlined,
    FilePdfOutlined,
    DownloadOutlined,
    FormOutlined,
    LoginOutlined,
    LogoutOutlined
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import dayjs, { Dayjs } from 'dayjs';
import quarterOfYear from 'dayjs/plugin/quarterOfYear';
import weekOfYear from 'dayjs/plugin/weekOfYear';
import advancedFormat from 'dayjs/plugin/advancedFormat';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import ExcelJS from 'exceljs';
import { saveAs } from 'file-saver';
import { superAdmin } from '../../../services/api.services';
import type { ManualAttendanceReportRow } from '../../../types';
import toastService from '../../../utils/toastService';
import { usePageTitle } from '../../../hooks/usePageTitle';
import { usePermissions } from '../../../hooks/usePermission';
import './ManualAttendanceReport.css';
import { getErrorMessage } from '../../../utils/errorMessage';
import { viewJsPdf } from '../../../utils/viewJsPdf';

dayjs.extend(quarterOfYear);
dayjs.extend(weekOfYear);
dayjs.extend(advancedFormat);

const { Title, Text } = Typography;
const NOT_RECORDED_LABEL = 'Not recorded';
const { RangePicker } = DatePicker;
const { useBreakpoint } = Grid;

type ViewMode = 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'custom';

const getDateRange = (
    mode: ViewMode,
    selectedDate: Dayjs,
    dateRange: [Dayjs | null, Dayjs | null]
): { startDate: string; endDate: string } => {
    const fmt = 'YYYY-MM-DD';
    switch (mode) {
        case 'daily':
            return { startDate: selectedDate.format(fmt), endDate: selectedDate.format(fmt) };
        case 'weekly':
            return {
                startDate: selectedDate.startOf('week').format(fmt),
                endDate: selectedDate.endOf('week').format(fmt),
            };
        case 'monthly':
            return {
                startDate: selectedDate.startOf('month').format(fmt),
                endDate: selectedDate.endOf('month').format(fmt),
            };
        case 'quarterly':
            return {
                startDate: selectedDate.startOf('quarter').format(fmt),
                endDate: selectedDate.endOf('quarter').format(fmt),
            };
        case 'custom':
            return {
                startDate: dateRange[0]?.format(fmt) || dayjs().subtract(7, 'd').format(fmt),
                endDate: dateRange[1]?.format(fmt) || dayjs().format(fmt),
            };
        default:
            return {
                startDate: selectedDate.format(fmt),
                endDate: selectedDate.format(fmt),
            };
    }
};

const ManualAttendanceReport: React.FC = () => {
    usePageTitle('Manual Attendance Report');
    const navigate = useNavigate();
    const screens = useBreakpoint();
    const isMobile = !screens.md;
    const { hasAnyPermission } = usePermissions();
    const canExport = hasAnyPermission([
        "REPORT_MANUAL_ATTENDANCE:EXPORT",
        "REPORT_MANUAL_ATTENDANCE:VIEW_ALL",
        "ATTENDANCE:VIEW_ALL",
    ]);

    // View mode & Period state
    const [viewMode, setViewMode] = useState<ViewMode>('daily');
    const [selectedDate, setSelectedDate] = useState<Dayjs>(dayjs());
    const [dateRange, setDateRange] = useState<[Dayjs | null, Dayjs | null]>([
        dayjs().subtract(7, 'd'),
        dayjs(),
    ]);

    // Filters state (Same filters as Biometric Report)
    const [selectedBranch, setSelectedBranch] = useState<number | undefined>();
    const [selectedDivision, setSelectedDivision] = useState<number | undefined>();
    const [selectedDepartment, setSelectedDepartment] = useState<number | undefined>();
    const [selectedShift, setSelectedShift] = useState<number | undefined>();
    const [selectedDesignation, setSelectedDesignation] = useState<number | undefined>();
    const [selectedCategory, setSelectedCategory] = useState<number | undefined>();
    const [searchTerm, setSearchTerm] = useState<string>('');
    // Filters as they were when the user last pressed Apply: the table and the PDF export both read this,
    // never the live dropdown state.
    const [appliedFilters, setAppliedFilters] = useState<{ startDate: string; endDate: string } | null>(null);

    // Lookups
    const [branches, setBranches] = useState<{ id: number; name: string }[]>([]);
    const [divisions, setDivisions] = useState<{ id: number; name: string }[]>([]);
    const [departments, setDepartments] = useState<{ id: number; name: string; parentId?: number }[]>([]);
    const [shifts, setShifts] = useState<{ id: number; name: string }[]>([]);
    const [designations, setDesignations] = useState<{ id: number; name: string }[]>([]);
    const [categories, setCategories] = useState<{ id: number; name: string }[]>([]);

    // Data & loading
    const [loading, setLoading] = useState<boolean>(false);
    const [data, setData] = useState<ManualAttendanceReportRow[]>([]);

    // Pagination
    const [currentPage, setCurrentPage] = useState<number>(1);
    const [pageSize, setPageSize] = useState<number>(20);

    // Grouping & export
    const [selectedReportType, setSelectedReportType] = useState<'division_dept' | 'shift' | 'category'>('division_dept');
    const [exportingPdf, setExportingPdf] = useState<boolean>(false);

    useEffect(() => {
        fetchLookups();
    }, []);

    const extractApiData = (res: any): any[] => {
        if (!res) return [];
        if (Array.isArray(res)) return res;
        if (Array.isArray(res?.data)) return res.data;
        if (Array.isArray(res?.content)) return res.content;
        if (Array.isArray(res?.data?.content)) return res.data.content;
        return [];
    };

    const processLookup = (res: any): { id: number; name: string; parentId?: number }[] => {
        const raw = extractApiData(res);
        return raw.map((item: any) => ({
            id: item.lookupId ?? item.id,
            name: item.lookupValue ?? item.name,
            parentId: item.parentLookupId ?? item.parentId,
        })).filter(item => item.id != null && item.name != null);
    };

    const fetchLookups = async () => {
        try {
            const [deptRes, desigRes, catRes, branchRes, divRes, shiftRes] = await Promise.allSettled([
                superAdmin.getCommonLookups('DEPT'),
                superAdmin.getCommonLookups('DESG'),
                superAdmin.getAllCategories(),
                superAdmin.getActiveBranches(),
                superAdmin.getCommonLookups('DIV'),
                superAdmin.getShifts(),
            ]);

            if (deptRes.status === 'fulfilled') {
                setDepartments(processLookup(deptRes.value));
            }
            if (desigRes.status === 'fulfilled') {
                setDesignations(processLookup(desigRes.value));
            }
            if (catRes.status === 'fulfilled') {
                const rawCats = extractApiData(catRes.value);
                setCategories(rawCats.map((c: any) => ({
                    id: c.id ?? c.lookupId,
                    name: c.categoryName ?? c.name ?? c.lookupValue,
                })).filter((c: any) => c.id != null && c.name != null));
            }
            if (branchRes.status === 'fulfilled') {
                const rawBranches = extractApiData(branchRes.value);
                setBranches(rawBranches.map((b: any) => ({
                    id: b.branchId || b.id,
                    name: b.branchName || b.name,
                })));
            }
            if (divRes.status === 'fulfilled') {
                setDivisions(processLookup(divRes.value));
            }
            if (shiftRes.status === 'fulfilled') {
                const rawShifts = extractApiData(shiftRes.value);
                setShifts(rawShifts.map((s: any) => ({
                    id: s.shiftId || s.id,
                    name: s.shiftName || s.name,
                })));
            }
        } catch (error) {
            console.error('Error fetching lookups:', error);
        }
    };

    const filteredDepartments = useMemo(() => {
        if (!selectedDivision) return departments;
        return departments.filter(d => d.parentId === selectedDivision);
    }, [departments, selectedDivision]);

    const fetchData = useCallback(async () => {
        setLoading(true);
        try {
            const { startDate, endDate } = getDateRange(viewMode, selectedDate, dateRange);
            const response = await superAdmin.getManualAttendanceReportData({
                startDate,
                endDate,
                branchId: selectedBranch,
                divisionId: selectedDivision,
                departmentId: selectedDepartment,
                shiftId: selectedShift,
                designationId: selectedDesignation,
                salaryCategoryId: selectedCategory,
                searchTerm: searchTerm || undefined,
            });
            const records: ManualAttendanceReportRow[] = extractApiData(response);
            setAppliedFilters({ startDate, endDate });
            setData(records);
            setCurrentPage(1);
        } catch (error: any) {
            console.error('Error fetching manual attendance report data:', error);
            toastService.error(getErrorMessage(error, 'Failed to fetch manual attendance report data.'));
        } finally {
            setLoading(false);
        }
    }, [viewMode, selectedDate, dateRange, selectedBranch, selectedDivision, selectedDepartment, selectedShift, selectedDesignation, selectedCategory, searchTerm]);

    useEffect(() => {
        fetchData();
    }, []);

    const handleReset = () => {
        setSelectedBranch(undefined);
        setSelectedDivision(undefined);
        setSelectedDepartment(undefined);
        setSelectedShift(undefined);
        setSelectedDesignation(undefined);
        setSelectedCategory(undefined);
        setSearchTerm('');
        setSelectedDate(dayjs());
        setViewMode('daily');
    };

    const getDatePicker = () => {
        switch (viewMode) {
            case 'daily':
                return (
                    <DatePicker
                        value={selectedDate}
                        onChange={(d) => setSelectedDate(d || dayjs())}
                        allowClear={false}
                        style={{ width: '100%' }}
                    />
                );
            case 'weekly':
                return (
                    <DatePicker
                        picker="week"
                        value={selectedDate}
                        onChange={(d) => setSelectedDate(d || dayjs())}
                        allowClear={false}
                        style={{ width: '100%' }}
                    />
                );
            case 'monthly':
                return (
                    <DatePicker
                        picker="month"
                        value={selectedDate}
                        onChange={(d) => setSelectedDate(d || dayjs())}
                        allowClear={false}
                        style={{ width: '100%' }}
                    />
                );
            case 'quarterly':
                return (
                    <DatePicker
                        picker="quarter"
                        value={selectedDate}
                        onChange={(d) => setSelectedDate(d || dayjs())}
                        allowClear={false}
                        style={{ width: '100%' }}
                    />
                );
            case 'custom':
                return (
                    <RangePicker
                        value={dateRange}
                        onChange={(dates) => {
                            if (dates && dates[0] && dates[1]) {
                                setDateRange([dates[0], dates[1]]);
                            }
                        }}
                        style={{ width: '100%' }}
                    />
                );
            default:
                return null;
        }
    };

    // Metrics calculations
    const totalRecords = data.length;
    const inCount = useMemo(() => data.filter(r => r.punchDirection === 'IN').length, [data]);
    const outCount = useMemo(() => data.filter(r => r.punchDirection === 'OUT').length, [data]);
    const uniqueEmployeesCount = useMemo(() => new Set(data.map(r => r.empNo)).size, [data]);

    // Grouping for PDF export
    const groupedData = useMemo(() => {
        const groups: { [key: string]: ManualAttendanceReportRow[] } = {};

        data.forEach(item => {
            let key = '';
            if (selectedReportType === 'division_dept') {
                key = `${item.division || 'No Division'} - ${item.department || 'No Dept'}`;
            } else if (selectedReportType === 'category') {
                key = item.salaryCategory || 'Uncategorized';
            } else if (selectedReportType === 'shift') {
                key = item.shiftName || 'Unassigned Shift';
            } else {
                key = 'All Records';
            }

            if (!groups[key]) {
                groups[key] = [];
            }
            groups[key].push(item);
        });

        return groups;
    }, [data, selectedReportType]);

    // Format status as 'X' or readable text (Image 4 shows 'X' for Present)
    const formatStatusDisplay = (status?: string) => {
        if (!status) return 'X';
        const s = status.trim().toUpperCase();
        if (s === 'PRESENT') return 'X';
        // The report returns UNKNOWN when the punch has no attendance record for that day
        if (s === 'UNKNOWN') return NOT_RECORDED_LABEL;
        return s;
    };
    const STATUS_LEGEND = `X = Present. ${NOT_RECORDED_LABEL} = no attendance record exists for that day yet (the punch was entered manually but the day has not been processed).`;

    // Format date in D-M-YYYY style like Image 4 (e.g. 1-9-2026)
    const formatDateDisplay = (dateVal?: string) => {
        if (!dateVal) return '-';
        const d = dayjs(dateVal);
        return d.isValid() ? d.format('D-M-YYYY') : dateVal;
    };

    // PDF Export matching Image 4
    const handleDownloadPDF = async () => {
        if (data.length === 0) {
            toastService.warning('No data available to export.');
            return;
        }

        try {
            setExportingPdf(true);
            const { startDate, endDate } = appliedFilters ?? getDateRange(viewMode, selectedDate, dateRange);

            const doc = new jsPDF({
                orientation: 'portrait',
                unit: 'mm',
                format: 'a4',
            });

            const pageHeight = doc.internal.pageSize.getHeight();
            const pageWidth = doc.internal.pageSize.getWidth();

            // Header - ASHOK TEXTILE MILLS (P) LTD
            doc.setFontSize(16);
            doc.setTextColor(24, 43, 73);
            doc.setFont('helvetica', 'bold');
            doc.text('ASHOK TEXTILE MILLS (P) LTD', pageWidth / 2, 16, { align: 'center' });

            // Subtitle - Manual Attendance Details From DD/MM/YYYY To DD/MM/YYYY
            const formattedStart = dayjs(startDate).format('DD/MM/YYYY');
            const formattedEnd = dayjs(endDate).format('DD/MM/YYYY');
            doc.setFontSize(11);
            doc.setFont('helvetica', 'bold');
            doc.setTextColor(40, 40, 40);
            doc.text(
                `Manual Attendance Details From ${formattedStart} To ${formattedEnd}`,
                pageWidth / 2,
                23,
                { align: 'center' }
            );

            let currentY = 30;

            const tableHeaders = [
                'S.No',
                'Emp No',
                'Employee Name',
                'Department',
                'Date',
                'Status',
                'Shift',
                'Punch Status'
            ];

            Object.entries(groupedData).forEach(([groupName, groupRecords], index) => {
                if (index > 0) {
                    currentY += 12;
                    if (currentY > pageHeight - 35) {
                        doc.addPage();
                        currentY = 20;
                    }
                }

                doc.setFontSize(10);
                doc.setTextColor(24, 43, 73);
                doc.setFont('helvetica', 'bold');

                let labelPrefix = '';
                if (selectedReportType === 'division_dept') labelPrefix = 'Division & Dept: ';
                else if (selectedReportType === 'category') labelPrefix = 'Salary Category: ';
                else if (selectedReportType === 'shift') labelPrefix = 'Shift: ';

                doc.text(`${labelPrefix}${groupName}`, 14, currentY);
                currentY += 4;

                autoTable(doc, {
                    startY: currentY,
                    head: [tableHeaders],
                    body: (groupRecords as any[]).map((r: any, i: number) => [
                        i + 1,
                        r.empNo,
                        r.empName,
                        r.department || '-',
                        formatDateDisplay(r.attendDate || r.punchTime),
                        formatStatusDisplay(r.status),
                        r.shiftName || '-',
                        'Manual'
                    ]),
                    styles: {
                        fontSize: 9,
                        cellPadding: 3,
                        lineColor: [200, 200, 200],
                        lineWidth: 0.1,
                    },
                    headStyles: {
                        fillColor: [240, 240, 240],
                        textColor: [20, 20, 20],
                        fontStyle: 'bold',
                        halign: 'center',
                    },
                    columnStyles: {
                        0: { halign: 'center', cellWidth: 14 },
                        1: { halign: 'center', cellWidth: 20 },
                        2: { halign: 'left', cellWidth: 46 },
                        3: { halign: 'left', cellWidth: 30 },
                        4: { halign: 'center', cellWidth: 22 },
                        5: { halign: 'center', cellWidth: 16 },
                        6: { halign: 'center', cellWidth: 20 },
                        7: { halign: 'center', cellWidth: 22 },
                    },
                    alternateRowStyles: { fillColor: [255, 255, 255] },
                    margin: { left: 14, right: 14 },
                    didDrawPage: (pageData) => {
                        currentY = pageData.cursor ? pageData.cursor.y : currentY;
                    }
                });
            });

            // Legend for the Status column
            const legendY = (((doc as any).lastAutoTable?.finalY as number | undefined) ?? currentY) + 8;
            doc.setFontSize(8);
            doc.setTextColor(90, 90, 90);
            doc.text(doc.splitTextToSize(`Status legend: ${STATUS_LEGEND}`, doc.internal.pageSize.getWidth() - 28), 14, legendY);

            viewJsPdf(doc, `Manual_Attendance_Report_${dayjs().format('YYYYMMDD_HHmm')}.pdf`);
            toastService.success('Manual attendance report PDF ready');
        } catch (error) {
            console.error('Failed to generate PDF:', error);
            toastService.error('Failed to generate PDF');
        } finally {
            setExportingPdf(false);
        }
    };

    // Excel Export
    const handleDownloadExcel = async () => {
        if (data.length === 0) {
            toastService.warning('No data available to export.');
            return;
        }

        try {
            const workbook = new ExcelJS.Workbook();
            const worksheet = workbook.addWorksheet('Manual Attendance Details');

            worksheet.columns = [
                { header: 'S.No', key: 'sno', width: 8 },
                { header: 'Emp No', key: 'empNo', width: 14 },
                { header: 'Employee Name', key: 'empName', width: 26 },
                { header: 'Department', key: 'department', width: 20 },
                { header: 'Division', key: 'division', width: 18 },
                { header: 'Salary Category', key: 'salaryCategory', width: 18 },
                { header: 'Date', key: 'date', width: 16 },
                { header: 'Status', key: 'status', width: 12 },
                { header: 'Shift', key: 'shiftName', width: 18 },
                { header: 'Punch Direction', key: 'punchDirection', width: 16 },
                { header: 'Punch Time', key: 'punchTime', width: 22 },
                { header: 'Punch Status', key: 'punchStatus', width: 16 },
            ];

            data.forEach((r, idx) => {
                worksheet.addRow({
                    sno: idx + 1,
                    empNo: r.empNo,
                    empName: r.empName,
                    department: r.department || '-',
                    division: r.division || '-',
                    salaryCategory: r.salaryCategory || '-',
                    date: formatDateDisplay(r.attendDate || r.punchTime),
                    status: formatStatusDisplay(r.status),
                    shiftName: r.shiftName || '-',
                    punchDirection: r.punchDirection || '-',
                    punchTime: r.punchTime ? dayjs(r.punchTime).format('hh:mm:ss A') : '-',
                    punchStatus: 'Manual',
                });
            });

            worksheet.getRow(1).font = { bold: true };

            const buffer = await workbook.xlsx.writeBuffer();
            const blob = new Blob([buffer], {
                type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            });
            saveAs(blob, `Manual_Attendance_Report_${dayjs().format('YYYYMMDD_HHmm')}.xlsx`);
            toastService.success('Excel report downloaded successfully');
        } catch (error) {
            console.error('Failed to generate Excel:', error);
            toastService.error('Failed to export Excel report');
        }
    };

    // Table Columns matching Image 4
    const columns = [
        {
            title: 'S.No',
            key: 'sno',
            width: 70,
            align: 'center' as const,
            render: (_: any, __: any, index: number) => (currentPage - 1) * pageSize + index + 1,
        },
        {
            title: 'Emp No',
            dataIndex: 'empNo',
            key: 'empNo',
            width: 120,
            align: 'center' as const,
            render: (text: string) => (
                <Tag color="purple" style={{ fontWeight: 600, fontSize: 13, padding: '2px 8px' }}>
                    {text}
                </Tag>
            ),
        },
        {
            title: 'Employee Name',
            dataIndex: 'empName',
            key: 'empName',
            width: 200,
            render: (text: string, record: ManualAttendanceReportRow) => (
                <div>
                    <div style={{ fontWeight: 600, color: '#0f172a' }}>{text}</div>
                    {record.designation && record.designation !== '-' && (
                        <div style={{ fontSize: 11, color: '#64748b' }}>{record.designation}</div>
                    )}
                </div>
            ),
        },
        {
            title: 'Department',
            dataIndex: 'department',
            key: 'department',
            width: 140,
            render: (text: string) => text || '-',
        },
        {
            title: 'Date',
            dataIndex: 'attendDate',
            key: 'attendDate',
            width: 130,
            align: 'center' as const,
            render: (val: string, record: ManualAttendanceReportRow) => (
                <span style={{ fontWeight: 500 }}>
                    {formatDateDisplay(val || record.punchTime)}
                </span>
            ),
        },
        {
            title: 'Status',
            dataIndex: 'status',
            key: 'status',
            width: 100,
            align: 'center' as const,
            render: (val: string) => {
                const display = formatStatusDisplay(val);
                return (
                    <Tag color={display === NOT_RECORDED_LABEL ? 'warning' : 'success'} style={{ fontWeight: 700, fontSize: 13, minWidth: 28, textAlign: 'center' }}>
                        {display}
                    </Tag>
                );
            },
        },
        {
            title: 'Shift',
            dataIndex: 'shiftName',
            key: 'shiftName',
            width: 140,
            align: 'center' as const,
            render: (text: string) => (
                <Tag color="blue" style={{ fontWeight: 500 }}>
                    {text || '-'}
                </Tag>
            ),
        },
        {
            title: 'Direction',
            dataIndex: 'punchDirection',
            key: 'punchDirection',
            width: 120,
            align: 'center' as const,
            render: (dir: string) => {
                const isIN = dir === 'IN';
                return (
                    <Tag
                        color={isIN ? 'green' : 'orange'}
                        icon={isIN ? <LoginOutlined /> : <LogoutOutlined />}
                        style={{ fontWeight: 600, fontSize: 12, padding: '2px 8px' }}
                    >
                        {dir || '-'}
                    </Tag>
                );
            },
        },
        {
            title: 'Punch Time',
            dataIndex: 'punchTime',
            key: 'punchTime',
            width: 130,
            align: 'center' as const,
            render: (val: string) => (
                <span style={{ color: '#2563eb', fontWeight: 600 }}>
                    {val ? dayjs(val).format('hh:mm:ss A') : '-'}
                </span>
            ),
        },
        {
            title: 'Punch Status',
            key: 'punchStatus',
            width: 120,
            align: 'center' as const,
            render: () => (
                <Tag color="geekblue" style={{ fontWeight: 600 }}>
                    Manual
                </Tag>
            ),
        },
    ];

    return (
        <div className="manual-attendance-report-container">
            {/* Header */}
            <Row gutter={[16, 16]} align="middle" style={{ marginBottom: 24 }}>
                <Col span={24}>
                    {isMobile ? (
                        <Flex vertical gap="middle">
                            <Flex justify="space-between" align="center" wrap="wrap" gap="small">
                                <Flex align="center" gap="large">
                                    <span
                                        onClick={() => navigate(-1)}
                                        style={{ cursor: 'pointer', color: 'black', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '16px', fontWeight: 500 }}
                                    >
                                        <ArrowLeftOutlined /> Back
                                    </span>
                                    <div>
                                        <Title level={3} style={{ margin: 0 }}>
                                            Manual Attendance Report
                                        </Title>
                                        <Breadcrumb
                                            style={{ marginTop: '4px' }}
                                            items={[
                                                { title: <HomeOutlined />, onClick: () => navigate('/') },
                                                { title: 'Reports', onClick: () => navigate('/reports') },
                                                { title: 'Manual Attendance Report' },
                                            ]}
                                        />
                                    </div>
                                </Flex>
                                <Space size="small" wrap>
                                    <Select
                                        value={selectedReportType}
                                        onChange={(val) => setSelectedReportType(val)}
                                        style={{ width: 180 }}
                                        size="small"
                                        options={[
                                            { value: 'division_dept', label: 'Group by Div & Dept' },
                                            { value: 'shift', label: 'Group by Shift' },
                                            { value: 'category', label: 'Group by Category' },
                                        ]}
                                    />
                                    <Button
                                        type="primary"
                                        icon={<FilePdfOutlined />}
                                        onClick={handleDownloadPDF}
                                        loading={exportingPdf}
                                        disabled={data.length === 0 || !canExport}
                                        size="small"
                                    >
                                        PDF
                                    </Button>
                                    <Button
                                        icon={<DownloadOutlined />}
                                        onClick={handleDownloadExcel}
                                        disabled={data.length === 0 || !canExport}
                                        size="small"
                                    >
                                        Excel
                                    </Button>
                                </Space>
                            </Flex>
                        </Flex>
                    ) : (
                        <Flex justify="space-between" align="center" wrap="wrap" gap="middle">
                            <Flex align="center" gap="large">
                                <span
                                    onClick={() => navigate(-1)}
                                    style={{ cursor: 'pointer', color: 'black', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '16px', fontWeight: 500 }}
                                >
                                    <ArrowLeftOutlined /> Back
                                </span>
                                <div>
                                    <Title level={2} style={{ margin: 0 }}>
                                        Manual Attendance Report
                                    </Title>
                                    <Breadcrumb
                                        style={{ marginTop: '4px' }}
                                        items={[
                                            { title: <HomeOutlined />, onClick: () => navigate('/') },
                                            { title: 'Reports', onClick: () => navigate('/reports') },
                                            { title: 'Manual Attendance Report' },
                                        ]}
                                    />
                                </div>
                            </Flex>
                            <Space size="middle" wrap>
                                <Select
                                    value={selectedReportType}
                                    onChange={(val) => setSelectedReportType(val)}
                                    style={{ width: 230 }}
                                    options={[
                                        { value: 'division_dept', label: 'Group by Division & Department...' },
                                        { value: 'shift', label: 'Group by Shift' },
                                        { value: 'category', label: 'Group by Salary Category' },
                                    ]}
                                />
                                <Button
                                    type="primary"
                                    icon={<FilePdfOutlined />}
                                    onClick={handleDownloadPDF}
                                    loading={exportingPdf}
                                    disabled={data.length === 0 || !canExport}
                                >
                                    View / Print PDF
                                </Button>
                                <Button
                                    icon={<DownloadOutlined />}
                                    onClick={handleDownloadExcel}
                                    disabled={data.length === 0 || !canExport}
                                >
                                    Excel
                                </Button>
                            </Space>
                        </Flex>
                    )}
                </Col>
            </Row>

            {/* Filter Card (Same filters as Biometric Report) */}
            <Card variant="borderless" className="manual-filter-card" style={{ marginBottom: 24 }}>
                <div
                    style={{ display: 'flex', alignItems: 'flex-end', gap: 16, flexWrap: 'wrap' }}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                            fetchData();
                        }
                    }}
                >
                    <div>
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500 }}>View Mode</div>
                        <Select
                            value={viewMode}
                            onChange={(value) => setViewMode(value)}
                            style={{ width: 120 }}
                            options={[
                                { value: 'daily', label: 'Daily' },
                                { value: 'weekly', label: 'Weekly' },
                                { value: 'monthly', label: 'Monthly' },
                                { value: 'quarterly', label: '3 Months' },
                                { value: 'custom', label: 'Custom' },
                            ]}
                        />
                    </div>

                    <div>
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500 }}>Select Period</div>
                        {getDatePicker()}
                    </div>

                    <div>
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500 }}>Branch</div>
                        <Select
                            placeholder="All Branches"
                            allowClear
                            showSearch
                            optionFilterProp="label"
                            style={{ width: 160 }}
                            value={selectedBranch}
                            onChange={(v) => setSelectedBranch(v ?? undefined)}
                            options={branches.map((b) => ({ label: b.name, value: b.id }))}
                        />
                    </div>

                    <div>
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500 }}>Division</div>
                        <Select
                            placeholder="All Divisions"
                            allowClear
                            showSearch
                            optionFilterProp="label"
                            style={{ width: 160 }}
                            value={selectedDivision}
                            onChange={(v) => {
                                setSelectedDivision(v ?? undefined);
                                setSelectedDepartment(undefined);
                            }}
                            options={divisions.map((d) => ({ label: d.name, value: d.id }))}
                        />
                    </div>

                    <div>
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500 }}>Shift</div>
                        <Select
                            placeholder="All Shifts"
                            allowClear
                            showSearch
                            optionFilterProp="label"
                            style={{ width: 160 }}
                            value={selectedShift}
                            onChange={(v) => setSelectedShift(v ?? undefined)}
                            options={shifts.map((s) => ({ label: s.name, value: s.id }))}
                        />
                    </div>

                    <div>
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500 }}>Department</div>
                        <Select
                            placeholder="All Departments"
                            allowClear
                            showSearch
                            optionFilterProp="label"
                            style={{ width: 160 }}
                            value={selectedDepartment}
                            onChange={(v) => setSelectedDepartment(v ?? undefined)}
                            options={filteredDepartments.map((d) => ({ label: d.name, value: d.id }))}
                        />
                    </div>

                    <div>
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500 }}>Designation</div>
                        <Select
                            placeholder="All Designations"
                            allowClear
                            showSearch
                            optionFilterProp="label"
                            style={{ width: 160 }}
                            value={selectedDesignation}
                            onChange={(v) => setSelectedDesignation(v ?? undefined)}
                            options={designations.map((d) => ({ label: d.name, value: d.id }))}
                        />
                    </div>

                    <div>
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500 }}>Salary Category</div>
                        <Select
                            placeholder="All Categories"
                            allowClear
                            showSearch
                            optionFilterProp="label"
                            style={{ width: 160 }}
                            value={selectedCategory}
                            onChange={(v) => setSelectedCategory(v ?? undefined)}
                            options={categories.map((c) => ({ label: c.name, value: c.id }))}
                        />
                    </div>

                    <div style={{ width: 180 }}>
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500 }}>Search Employee</div>
                        <Input
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            onPressEnter={fetchData}
                            prefix={<SearchOutlined />}
                            placeholder="Search employee name or ID..."
                            allowClear
                            autoComplete="off"
                            style={{ width: '100%', height: '32px' }}
                        />
                    </div>

                    <div>
                        <Space>
                            <Button type="primary" icon={<SearchOutlined />} onClick={fetchData} loading={loading}>
                                Apply
                            </Button>
                            <Button icon={<ReloadOutlined />} onClick={handleReset}>
                                Reset
                            </Button>
                        </Space>
                    </div>
                </div>
            </Card>

            {/* Metrics Cards */}
            <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
                <Col xs={12} sm={8} md={4} lg={4}>
                    <Card variant="borderless" className="manual-report-stat-card" styles={{ body: { padding: '16px 20px' } }}>
                        <div style={{ color: '#595959', fontSize: 12, fontWeight: 500, marginBottom: 4 }}>Total Records</div>
                        <div style={{ fontSize: 24, fontWeight: 700, color: '#0f172a' }}>{totalRecords}</div>
                    </Card>
                </Col>

                <Col xs={12} sm={8} md={5} lg={5}>
                    <Card variant="borderless" className="manual-report-stat-card" styles={{ body: { padding: '16px 20px' } }}>
                        <div style={{ color: '#595959', fontSize: 12, fontWeight: 500, marginBottom: 4 }}>In Punches</div>
                        <div style={{ fontSize: 24, fontWeight: 700, color: '#16a34a', display: 'flex', alignItems: 'center', gap: 8 }}>
                            <CheckCircleOutlined style={{ fontSize: 20 }} />
                            {inCount}
                        </div>
                    </Card>
                </Col>

                <Col xs={12} sm={8} md={5} lg={5}>
                    <Card variant="borderless" className="manual-report-stat-card" styles={{ body: { padding: '16px 20px' } }}>
                        <div style={{ color: '#595959', fontSize: 12, fontWeight: 500, marginBottom: 4 }}>Out Punches</div>
                        <div style={{ fontSize: 24, fontWeight: 700, color: '#d97706', display: 'flex', alignItems: 'center', gap: 8 }}>
                            <ClockCircleOutlined style={{ fontSize: 20 }} />
                            {outCount}
                        </div>
                    </Card>
                </Col>

                <Col xs={12} sm={8} md={5} lg={5}>
                    <Card variant="borderless" className="manual-report-stat-card" styles={{ body: { padding: '16px 20px' } }}>
                        <div style={{ color: '#595959', fontSize: 12, fontWeight: 500, marginBottom: 4 }}>Total Employees</div>
                        <div style={{ fontSize: 24, fontWeight: 700, color: '#7c3aed', display: 'flex', alignItems: 'center', gap: 8 }}>
                            <UserOutlined style={{ fontSize: 20 }} />
                            {uniqueEmployeesCount}
                        </div>
                    </Card>
                </Col>

                <Col xs={12} sm={8} md={5} lg={5}>
                    <Card variant="borderless" className="manual-report-stat-card" styles={{ body: { padding: '16px 20px' } }}>
                        <div style={{ color: '#595959', fontSize: 12, fontWeight: 500, marginBottom: 4 }}>Punch Source</div>
                        <div style={{ fontSize: 20, fontWeight: 700, color: '#2563eb', display: 'flex', alignItems: 'center', gap: 8 }}>
                            <Tag color="purple" style={{ fontSize: 14, padding: '4px 12px', fontWeight: 600 }}>
                                Manual
                            </Tag>
                        </div>
                    </Card>
                </Col>
            </Row>

            {/* Table */}
            <Card variant="borderless" style={{ borderRadius: 8, boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
                <Text type="secondary" style={{ display: 'block', marginBottom: 12, fontSize: 12 }}>
                    Status legend: {STATUS_LEGEND}
                </Text>
                <Table
                    columns={columns}
                    dataSource={data}
                    rowKey="punchId"
                    loading={loading}
                    pagination={{
                        current: currentPage,
                        pageSize: pageSize,
                        total: data.length,
                        showSizeChanger: true,
                        pageSizeOptions: ['10', '20', '50', '100'],
                        onChange: (page, size) => {
                            setCurrentPage(page);
                            setPageSize(size);
                        },
                        showTotal: (total, range) => `${range[0]}-${range[1]} of ${total} records`,
                    }}
                    scroll={{ x: 1000 }}
                />
            </Card>
        </div>
    );
};

export default ManualAttendanceReport;

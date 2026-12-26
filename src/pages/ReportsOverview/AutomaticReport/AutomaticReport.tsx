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
    Dropdown,
    Modal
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
    DesktopOutlined,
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
import toastService from '../../../utils/toastService';
import { usePageTitle } from '../../../hooks/usePageTitle';
import { usePermissions } from '../../../hooks/usePermission';
import './AutomaticReport.css';
import { getErrorMessage } from '../../../utils/errorMessage';
import { viewJsPdf } from '../../../utils/viewJsPdf';

dayjs.extend(quarterOfYear);
dayjs.extend(weekOfYear);
dayjs.extend(advancedFormat);

const { Title, Text } = Typography;
const { RangePicker } = DatePicker;
const { Option } = Select;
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

import {
    AutomaticReportRow,
    ReportDevice,
    deviceLabel,
    buildMonthlyRawWorkbook,
} from './monthlyRawWorkbook';

const AutomaticReport: React.FC = () => {
    usePageTitle('Biometric Report');
    const navigate = useNavigate();
    const screens = useBreakpoint();
    const isMobile = !screens.md;
    const { hasAnyPermission } = usePermissions();
    const canExport = hasAnyPermission([
        "REPORT_AUTOMATIC:EXPORT",
        "REPORT_AUTOMATIC:VIEW_ALL",
        "ATTENDANCE:VIEW_ALL",
    ]);

    // View mode & Period state (defaults to today or yesterday)
    const [viewMode, setViewMode] = useState<ViewMode>('daily');
    const [selectedDate, setSelectedDate] = useState<Dayjs>(dayjs());
    const [dateRange, setDateRange] = useState<[Dayjs | null, Dayjs | null]>([
        dayjs().subtract(7, 'd'),
        dayjs(),
    ]);

    // Filters state
    const [selectedBranch, setSelectedBranch] = useState<number | undefined>();
    const [selectedDivision, setSelectedDivision] = useState<number | undefined>();
    const [selectedDepartment, setSelectedDepartment] = useState<number | undefined>();
    const [selectedShift, setSelectedShift] = useState<number | undefined>();
    const [selectedDesignation, setSelectedDesignation] = useState<number | undefined>();
    const [selectedCategory, setSelectedCategory] = useState<number | undefined>();
    const [selectedDevice, setSelectedDevice] = useState<number | undefined>();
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
    const [devices, setDevices] = useState<ReportDevice[]>([]);

    // Data & loading
    const [loading, setLoading] = useState<boolean>(false);
    const [data, setData] = useState<AutomaticReportRow[]>([]);

    // Pagination
    const [currentPage, setCurrentPage] = useState<number>(1);
    const [pageSize, setPageSize] = useState<number>(20);

    // Grouping & export
    const [selectedReportType, setSelectedReportType] = useState<'division_dept' | 'shift' | 'category' | 'device'>('division_dept');
    const [exportingPdf, setExportingPdf] = useState<boolean>(false);
    const [monthlyOpen, setMonthlyOpen] = useState<boolean>(false);
    const [monthlyMonth, setMonthlyMonth] = useState<Dayjs>(dayjs());
    const [exportingMonthly, setExportingMonthly] = useState<boolean>(false);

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
            const [deptRes, desigRes, catRes, branchRes, divRes, shiftRes, deviceRes] = await Promise.allSettled([
                superAdmin.getCommonLookups("DEPT"),
                superAdmin.getCommonLookups("DESG"),
                superAdmin.getAllCategories(),
                superAdmin.getActiveBranches(),
                superAdmin.getCommonLookups("DIV"),
                superAdmin.getShifts(),
                superAdmin.getAutomaticReportDevices(),
            ]);
            if (deviceRes.status === 'fulfilled') {
                setDevices(extractApiData(deviceRes.value) as ReportDevice[]);
            }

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
            const response = await superAdmin.getAutomaticReportData({
                startDate,
                endDate,
                branchId: selectedBranch,
                divisionId: selectedDivision,
                departmentId: selectedDepartment,
                shiftId: selectedShift,
                designationId: selectedDesignation,
                salaryCategoryId: selectedCategory,
                searchTerm: searchTerm || undefined,
                deviceId: selectedDevice,
            });
            const records: AutomaticReportRow[] = extractApiData(response);
            setAppliedFilters({ startDate, endDate });
            setData(records);
            setCurrentPage(1);
        } catch (error: any) {
            console.error('Error fetching automatic report data:', error);
            toastService.error(getErrorMessage(error, 'Failed to fetch automatic report data.'));
        } finally {
            setLoading(false);
        }
    }, [viewMode, selectedDate, dateRange, selectedBranch, selectedDivision, selectedDepartment, selectedShift, selectedDesignation, selectedCategory, searchTerm, selectedDevice]);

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
        setSelectedDevice(undefined);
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
                        onChange={(dates) => setDateRange(dates as any)}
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
    const uniqueDevicesCount = useMemo(() => new Set(data.map(r => r.deviceName).filter(Boolean)).size, [data]);

    // Columns requested by user:
    // Employee ID, Employee Name, Salary Category, Division, Department, Punch In Time, Punch Direction, Device Name
    const columns = [
        {
            title: 'S.No',
            key: 'sno',
            width: 70,
            align: 'center' as const,
            render: (_: any, __: any, index: number) => (currentPage - 1) * pageSize + index + 1,
        },
        {
            title: 'Employee ID',
            dataIndex: 'empNo',
            key: 'empNo',
            width: 120,
            align: 'center' as const,
            render: (text: string) => (
                <Tag color="blue" style={{ fontWeight: 600, fontSize: 13, padding: '2px 8px' }}>
                    {text}
                </Tag>
            ),
        },
        {
            title: 'Employee Name',
            dataIndex: 'empName',
            key: 'empName',
            width: 200,
            render: (text: string, record: AutomaticReportRow) => (
                <div>
                    <div style={{ fontWeight: 600, color: '#0f172a' }}>{text}</div>
                    {record.designation && record.designation !== '-' && (
                        <div style={{ fontSize: 11, color: '#64748b' }}>{record.designation}</div>
                    )}
                </div>
            ),
        },
        {
            title: 'Salary Category',
            dataIndex: 'salaryCategory',
            key: 'salaryCategory',
            width: 130,
            align: 'center' as const,
            render: (text: string) => (
                <Tag color={text === 'Staff' ? 'geekblue' : 'default'} style={{ fontSize: 12 }}>
                    {text || '-'}
                </Tag>
            ),
        },
        {
            title: 'Division',
            dataIndex: 'division',
            key: 'division',
            width: 130,
            render: (text: string) => text || '-',
        },
        {
            title: 'Department',
            dataIndex: 'department',
            key: 'department',
            width: 140,
            render: (text: string) => text || '-',
        },
        {
            title: 'Punch In Time',
            dataIndex: 'punchTime',
            key: 'punchTime',
            width: 180,
            align: 'center' as const,
            render: (val: string) => {
                if (!val) return '-';
                const dt = dayjs(val);
                return (
                    <div style={{ lineHeight: 1.3 }}>
                        <div style={{ fontWeight: 600, color: '#0f172a', fontSize: 13 }}>
                            {dt.format('DD MMM YYYY')}
                        </div>
                        <div style={{ fontSize: 12, color: '#2563eb', fontWeight: 600 }}>
                            {dt.format('hh:mm:ss A')}
                        </div>
                    </div>
                );
            },
        },
        {
            title: 'Punch Direction',
            dataIndex: 'punchDirection',
            key: 'punchDirection',
            width: 130,
            align: 'center' as const,
            render: (dir: string) => {
                const isIN = dir === 'IN';
                return (
                    <Tag
                        color={isIN ? 'success' : 'warning'}
                        icon={isIN ? <LoginOutlined /> : <LogoutOutlined />}
                        style={{ fontWeight: 600, fontSize: 12, padding: '2px 10px', borderRadius: 4 }}
                    >
                        {dir || '-'}
                    </Tag>
                );
            },
        },
        {
            title: 'Device Name',
            dataIndex: 'deviceName',
            key: 'deviceName',
            width: 160,
            render: (dev: string) => (
                <span style={{ fontWeight: 500, color: '#334155' }}>
                    <DesktopOutlined style={{ marginRight: 6, color: '#64748b' }} />
                    {dev || 'Biometric Device'}
                </span>
            ),
        },
    ];

    // PDF Export matching Image 3 (Work Validation Report layout)
    const handleDownloadPDF = () => {
        if (data.length === 0) {
            toastService.warning('No data available to export.');
            return;
        }

        try {
            setExportingPdf(true);
            const doc = new jsPDF({ orientation: 'landscape' });
            const pageWidth = doc.internal.pageSize.getWidth();
            const pageHeight = doc.internal.pageSize.getHeight();

            // Header Banner
            doc.setFontSize(20);
            doc.setTextColor(24, 43, 73);
            doc.setFont('helvetica', 'bold');
            doc.text('Ashok Textile Mills Pvt Ltd', 14, 18);

            doc.setFontSize(14);
            doc.setTextColor(71, 85, 105);
            doc.setFont('helvetica', 'normal');
            doc.text('Biometric Report', 14, 26);

            doc.setFontSize(9);
            doc.setTextColor(100, 116, 139);
            const { startDate, endDate } = appliedFilters ?? getDateRange(viewMode, selectedDate, dateRange);
            const dateStr = startDate === endDate ? startDate : `${startDate} to ${endDate}`;
            doc.text(`Period: ${dateStr} | Generated: ${dayjs().format('YYYY-MM-DD hh:mm A')}`, 14, 32);

            // Grouping Logic matching Work Validation Report
            const groupedData = data.reduce((acc, curr) => {
                let groupKey = 'Unknown';
                if (selectedReportType === 'division_dept') {
                    const div = curr.division || 'Unknown Division';
                    const dept = curr.department || 'Unknown Department';
                    groupKey = `${div} - ${dept}`;
                } else if (selectedReportType === 'category') {
                    groupKey = curr.salaryCategory || 'Unknown Category';
                } else if (selectedReportType === 'shift') {
                    groupKey = curr.shiftName || 'Unknown Shift';
                } else if (selectedReportType === 'device') {
                    groupKey = curr.deviceName || 'Unknown Machine';
                }

                if (!acc[groupKey]) {
                    acc[groupKey] = [];
                }
                acc[groupKey].push(curr);
                return acc;
            }, {} as Record<string, AutomaticReportRow[]>);

            let currentY = 42;

            const tableHeaders = [
                'S.No',
                'Emp ID',
                'Emp Name',
                'Salary Category',
                'Division',
                'Department',
                'Shift',
                'Punch Time',
                'Direction',
                'Device Name'
            ];

            Object.entries(groupedData).forEach(([groupName, groupRecords], index) => {
                if (index > 0) {
                    currentY += 15;
                    if (currentY > pageHeight - 35) {
                        doc.addPage();
                        currentY = 20;
                    }
                }

                doc.setFontSize(11);
                doc.setTextColor(24, 43, 73);
                doc.setFont('helvetica', 'bold');

                let labelPrefix = '';
                if (selectedReportType === 'division_dept') labelPrefix = 'Division & Dept: ';
                else if (selectedReportType === 'category') labelPrefix = 'Salary Category: ';
                else if (selectedReportType === 'shift') labelPrefix = 'Shift: ';
                else if (selectedReportType === 'device') labelPrefix = 'Machine: ';

                doc.text(`${labelPrefix}${groupName}`, 14, currentY);
                currentY += 4;

                autoTable(doc, {
                    startY: currentY,
                    head: [tableHeaders],
                    body: (groupRecords as any[]).map((r: any, i: number) => [
                        i + 1,
                        r.empNo,
                        r.empName,
                        r.salaryCategory,
                        r.division,
                        r.department,
                        r.shiftName || '-',
                        r.punchTime ? dayjs(r.punchTime).format('YYYY-MM-DD hh:mm:ss A') : '-',
                        r.punchDirection || '-',
                        r.deviceName || 'Biometric Device'
                    ]),
                    styles: { fontSize: 8, cellPadding: 2.5 },
                    headStyles: { fillColor: [41, 128, 185], textColor: 255 },
                    alternateRowStyles: { fillColor: [245, 247, 250] },
                    margin: { left: 14, right: 14 },
                    didDrawPage: (pageData) => {
                        currentY = pageData.cursor ? pageData.cursor.y : currentY;
                    }
                });
            });

            // Signatures Section - anchored near bottom with ample signing space
            if (currentY > pageHeight - 45) {
                doc.addPage();
                currentY = 30;
            }

            const sigLineY = Math.max(currentY + 35, pageHeight - 32);
            const sigTextY = sigLineY + 6;

            doc.setFontSize(10);
            doc.setTextColor(24, 43, 73);
            doc.setFont('helvetica', 'bold');
            doc.setDrawColor(120, 140, 160);
            doc.setLineWidth(0.75);

            // Supervisor (Left) - centered around 50mm
            doc.line(20, sigLineY, 80, sigLineY);
            doc.text('Supervisor', 50, sigTextY, { align: 'center' });

            // Manager (Center) - centered around pageWidth / 2
            doc.line(pageWidth / 2 - 30, sigLineY, pageWidth / 2 + 30, sigLineY);
            doc.text('Manager', pageWidth / 2, sigTextY, { align: 'center' });

            // General Manager (Right) - centered around pageWidth - 50mm
            doc.line(pageWidth - 80, sigLineY, pageWidth - 20, sigLineY);
            doc.text('General Manager', pageWidth - 50, sigTextY, { align: 'center' });

            // Footer with page numbering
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

            viewJsPdf(doc, `Biometric_Report_${dayjs().format('YYYYMMDD_HHmm')}.pdf`);
            toastService.success('Biometric report PDF ready');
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
            const worksheet = workbook.addWorksheet('Biometric Report');

            worksheet.columns = [
                { header: 'S.No', key: 'sno', width: 8 },
                { header: 'Employee ID', key: 'empNo', width: 16 },
                { header: 'Employee Name', key: 'empName', width: 26 },
                { header: 'Salary Category', key: 'salaryCategory', width: 18 },
                { header: 'Division', key: 'division', width: 20 },
                { header: 'Department', key: 'department', width: 20 },
                { header: 'Punch In Time', key: 'punchTime', width: 24 },
                { header: 'Punch Direction', key: 'punchDirection', width: 16 },
                { header: 'Device Name', key: 'deviceName', width: 24 },
            ];

            data.forEach((r, idx) => {
                worksheet.addRow({
                    sno: idx + 1,
                    empNo: r.empNo,
                    empName: r.empName,
                    salaryCategory: r.salaryCategory,
                    division: r.division,
                    department: r.department,
                    punchTime: r.punchTime ? dayjs(r.punchTime).format('YYYY-MM-DD hh:mm:ss A') : '-',
                    punchDirection: r.punchDirection,
                    deviceName: r.deviceName || 'Biometric Device',
                });
            });

            worksheet.getRow(1).font = { bold: true };

            const buffer = await workbook.xlsx.writeBuffer();
            const blob = new Blob([buffer], {
                type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            });
            saveAs(blob, `Biometric_Report_${dayjs().format('YYYYMMDD_HHmm')}.xlsx`);
            toastService.success('Excel report downloaded successfully');
        } catch (error) {
            console.error('Failed to generate Excel:', error);
            toastService.error('Failed to export Excel report');
        }
    };

    /** The filters chosen above, in words, for the monthly file's heading. */
    const filterNote = (): string => {
        const nameOf = (list: { id: number; name: string }[], id?: number) => list.find((x) => x.id === id)?.name;
        const device = devices.find((d) => d.deviceId === selectedDevice);
        const parts = [
            device ? `Machine: ${deviceLabel(device)}` : null,
            selectedBranch ? `Branch: ${nameOf(branches, selectedBranch) ?? selectedBranch}` : null,
            selectedDivision ? `Division: ${nameOf(divisions, selectedDivision) ?? selectedDivision}` : null,
            selectedDepartment ? `Department: ${nameOf(departments, selectedDepartment) ?? selectedDepartment}` : null,
            selectedShift ? `Shift: ${nameOf(shifts, selectedShift) ?? selectedShift}` : null,
            selectedDesignation ? `Designation: ${nameOf(designations, selectedDesignation) ?? selectedDesignation}` : null,
            selectedCategory ? `Salary category: ${nameOf(categories, selectedCategory) ?? selectedCategory}` : null,
            searchTerm ? `Search: ${searchTerm}` : null,
        ].filter(Boolean);
        return parts.length ? parts.join(', ') : 'All machines and employees';
    };

    // Monthly raw data: the whole month, fetched fresh, with the filters chosen above
    const handleDownloadMonthlyRaw = async () => {
        setExportingMonthly(true);
        try {
            const response = await superAdmin.getAutomaticReportData({
                startDate: monthlyMonth.startOf('month').format('YYYY-MM-DD'),
                endDate: monthlyMonth.endOf('month').format('YYYY-MM-DD'),
                branchId: selectedBranch,
                divisionId: selectedDivision,
                departmentId: selectedDepartment,
                shiftId: selectedShift,
                designationId: selectedDesignation,
                salaryCategoryId: selectedCategory,
                searchTerm: searchTerm || undefined,
                deviceId: selectedDevice,
            });
            const rows: AutomaticReportRow[] = extractApiData(response);
            if (rows.length === 0) {
                toastService.warning(`No punches in ${monthlyMonth.format('MMMM YYYY')} for these filters.`);
                return;
            }
            const workbook = buildMonthlyRawWorkbook(rows, monthlyMonth, filterNote());
            const buffer = await workbook.xlsx.writeBuffer();
            const device = devices.find((d) => d.deviceId === selectedDevice);
            const suffix = device ? `_${device.deviceName.replace(/[^A-Za-z0-9-]+/g, '_')}` : '';
            saveAs(
                new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
                `Biometric_Raw_Data_${monthlyMonth.format('YYYY-MM')}${suffix}.xlsx`
            );
            toastService.success(`${rows.length} punches downloaded`);
            setMonthlyOpen(false);
        } catch (error: any) {
            console.error('Failed to export monthly raw data:', error);
            toastService.error(getErrorMessage(error, 'Failed to download the monthly raw data'));
        } finally {
            setExportingMonthly(false);
        }
    };

    const excelMenu = {
        items: [
            { key: 'view', label: 'This view (what is on screen)' },
            { key: 'monthly', label: 'Monthly raw data…' },
        ],
        onClick: ({ key }: { key: string }) => {
            if (key === 'view') handleDownloadExcel();
            else setMonthlyOpen(true);
        },
    };

    return (
        <div className="automatic-report-container">
            {/* Header */}
            <Row gutter={[16, 16]} align="middle" style={{ marginBottom: 24 }}>
                <Col span={24}>
                    {isMobile ? (
                        <Flex vertical gap="middle">
                            <Flex justify="space-between" align="center" wrap="wrap" gap="small">
                                <Flex align="center" gap="large">
                                    <span
                                        onClick={() => navigate(-1)}
                                        style={{ cursor: "pointer", color: "black", display: "flex", alignItems: "center", gap: "8px", fontSize: "16px", fontWeight: 500 }}
                                    >
                                        <ArrowLeftOutlined /> Back
                                    </span>
                                    <div>
                                        <Title level={3} style={{ margin: 0 }}>
                                            Biometric Report
                                        </Title>
                                        <Breadcrumb
                                            style={{ marginTop: '4px' }}
                                            items={[
                                                { title: <HomeOutlined />, onClick: () => navigate('/') },
                                                { title: 'Reports', onClick: () => navigate('/reports') },
                                                { title: 'Biometric Report' },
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
                                            { value: 'device', label: 'Group by Machine' },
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
                                    <Dropdown menu={excelMenu} disabled={!canExport} trigger={['click']}>
                                        <Button icon={<DownloadOutlined />} size="small">
                                            Excel
                                        </Button>
                                    </Dropdown>
                                </Space>
                            </Flex>
                        </Flex>
                    ) : (
                        <Flex justify="space-between" align="center" wrap="wrap" gap="middle">
                            <Flex align="center" gap="large">
                                <span
                                    onClick={() => navigate(-1)}
                                    style={{ cursor: "pointer", color: "black", display: "flex", alignItems: "center", gap: "8px", fontSize: "16px", fontWeight: 500 }}
                                >
                                    <ArrowLeftOutlined /> Back
                                </span>
                                <div>
                                    <Title level={2} style={{ margin: 0 }}>
                                        Biometric Report
                                    </Title>
                                    <Breadcrumb
                                        style={{ marginTop: '4px' }}
                                        items={[
                                            { title: <HomeOutlined />, onClick: () => navigate('/') },
                                            { title: 'Reports', onClick: () => navigate('/reports') },
                                            { title: 'Biometric Report' },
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
                                        { value: 'device', label: 'Group by Machine' },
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
                                <Dropdown menu={excelMenu} disabled={!canExport} trigger={['click']}>
                                    <Button icon={<DownloadOutlined />}>
                                        Excel
                                    </Button>
                                </Dropdown>
                            </Space>
                        </Flex>
                    )}
                </Col>
            </Row>

            {/* Filter Card */}
            <Card variant="borderless" className="automatic-filter-card" style={{ marginBottom: 24 }}>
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
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500 }}>Machine</div>
                        <Select
                            placeholder="All Machines"
                            allowClear
                            showSearch
                            optionFilterProp="label"
                            style={{ width: 200 }}
                            value={selectedDevice}
                            onChange={(v) => setSelectedDevice(v ?? undefined)}
                            options={devices.map((d) => ({ label: deviceLabel(d), value: d.deviceId }))}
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
                    <Card variant="borderless" className="auto-report-stat-card" styles={{ body: { padding: '16px 20px' } }}>
                        <div style={{ color: '#595959', fontSize: 12, fontWeight: 500, marginBottom: 4 }}>Total Records</div>
                        <div style={{ fontSize: 24, fontWeight: 700, color: '#0f172a' }}>{totalRecords}</div>
                    </Card>
                </Col>

                <Col xs={12} sm={8} md={5} lg={5}>
                    <Card variant="borderless" className="auto-report-stat-card" styles={{ body: { padding: '16px 20px' } }}>
                        <div style={{ color: '#595959', fontSize: 12, fontWeight: 500, marginBottom: 4 }}>In Punches</div>
                        <div style={{ fontSize: 24, fontWeight: 700, color: '#16a34a', display: 'flex', alignItems: 'center', gap: 8 }}>
                            <CheckCircleOutlined style={{ fontSize: 20 }} />
                            {inCount}
                        </div>
                    </Card>
                </Col>

                <Col xs={12} sm={8} md={5} lg={5}>
                    <Card variant="borderless" className="auto-report-stat-card" styles={{ body: { padding: '16px 20px' } }}>
                        <div style={{ color: '#595959', fontSize: 12, fontWeight: 500, marginBottom: 4 }}>Out Punches</div>
                        <div style={{ fontSize: 24, fontWeight: 700, color: '#d97706', display: 'flex', alignItems: 'center', gap: 8 }}>
                            <ClockCircleOutlined style={{ fontSize: 20 }} />
                            {outCount}
                        </div>
                    </Card>
                </Col>

                <Col xs={12} sm={8} md={5} lg={5}>
                    <Card variant="borderless" className="auto-report-stat-card" styles={{ body: { padding: '16px 20px' } }}>
                        <div style={{ color: '#595959', fontSize: 12, fontWeight: 500, marginBottom: 4 }}>Total Employees</div>
                        <div style={{ fontSize: 24, fontWeight: 700, color: '#2563eb', display: 'flex', alignItems: 'center', gap: 8 }}>
                            <UserOutlined style={{ fontSize: 20 }} />
                            {uniqueEmployeesCount}
                        </div>
                    </Card>
                </Col>

                <Col xs={12} sm={8} md={5} lg={5}>
                    <Card variant="borderless" className="auto-report-stat-card" styles={{ body: { padding: '16px 20px' } }}>
                        <div style={{ color: '#595959', fontSize: 12, fontWeight: 500, marginBottom: 4 }}>Active Devices</div>
                        <div style={{ fontSize: 24, fontWeight: 700, color: '#7c3aed', display: 'flex', alignItems: 'center', gap: 8 }}>
                            <DesktopOutlined style={{ fontSize: 20 }} />
                            {uniqueDevicesCount}
                        </div>
                    </Card>
                </Col>
            </Row>

            {/* Data Table */}
            <Card variant="borderless" style={{ borderRadius: 8, boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.05)' }}>
                    <Table
                        columns={columns}
                        dataSource={data.slice((currentPage - 1) * pageSize, currentPage * pageSize)}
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
                    scroll={{ x: 1200 }}
                />
            </Card>

            <Modal
                title="Download monthly raw data"
                open={monthlyOpen}
                okText="Download Excel"
                confirmLoading={exportingMonthly}
                onOk={handleDownloadMonthlyRaw}
                onCancel={() => setMonthlyOpen(false)}
            >
                <p>Every punch in the month, one row each, grouped by employee in time order.</p>
                <DatePicker
                    picker="month"
                    value={monthlyMonth}
                    onChange={(d) => setMonthlyMonth(d || dayjs())}
                    allowClear={false}
                    disabledDate={(d) => d.isAfter(dayjs(), 'month')}
                    format="MMMM YYYY"
                    style={{ width: '100%', marginBottom: 12 }}
                />
                <div style={{ fontSize: 12, color: '#64748b' }}>
                    Uses the filters chosen above: {filterNote()}
                </div>
            </Modal>
        </div>
    );
};

export default AutomaticReport;

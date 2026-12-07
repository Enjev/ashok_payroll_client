import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
    Row,
    Col,
    Typography,
    Card,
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
    DollarOutlined,
    HomeOutlined,
    ArrowLeftOutlined,
    FilePdfOutlined,
    DownloadOutlined,
    BankOutlined,
    PercentageOutlined,
    CalendarOutlined
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import ExcelJS from 'exceljs';
import { saveAs } from 'file-saver';
import { superAdmin } from '../../../services/api.services';
import type { CurrentSalaryDetailItem, CurrentSalaryReportResponse } from '../../../types';
import toastService from '../../../utils/toastService';
import { usePageTitle } from '../../../hooks/usePageTitle';
import { usePermissions } from '../../../hooks/usePermission';
import './CurrentSalaryReport.css';
import { fetchAllPages } from '../../../utils/fetchAllPages';
import { viewJsPdf } from '../../../utils/viewJsPdf';

const { Title, Text } = Typography;
const { useBreakpoint } = Grid;

const CurrentSalaryReport: React.FC = () => {
    usePageTitle('Current Salary Detail Report');
    const navigate = useNavigate();
    const screens = useBreakpoint();
    const isMobile = !screens.md;
    const { hasAnyPermission } = usePermissions();
    const canExport = hasAnyPermission([
        "REPORT_CURRENT_SALARY:EXPORT",
        "REPORT_CURRENT_SALARY:VIEW_ALL",
        "SALARY:VIEW_ALL",
    ]);

    // Filters state (Same as Biometric Report)
    const [selectedBranch, setSelectedBranch] = useState<number | undefined>();
    const [selectedDivision, setSelectedDivision] = useState<number | undefined>();
    const [selectedDepartment, setSelectedDepartment] = useState<number | undefined>();
    const [selectedDesignation, setSelectedDesignation] = useState<number | undefined>();
    const [selectedCategory, setSelectedCategory] = useState<number | undefined>();
    const [selectedGrade, setSelectedGrade] = useState<string | undefined>();
    const [searchTerm, setSearchTerm] = useState<string>('');

    // Lookups
    const [branches, setBranches] = useState<{ id: number; name: string }[]>([]);
    const [divisions, setDivisions] = useState<{ id: number; name: string }[]>([]);
    const [departments, setDepartments] = useState<{ id: number; name: string; parentId?: number }[]>([]);
    const [designations, setDesignations] = useState<{ id: number; name: string }[]>([]);
    const [categories, setCategories] = useState<{ id: number; name: string }[]>([]);
    const [grades, setGrades] = useState<{ id: number; name: string }[]>([]);

    // Data & dynamic master variables
    const [loading, setLoading] = useState<boolean>(false);
    const [data, setData] = useState<CurrentSalaryDetailItem[]>([]);
    const [masterVariables, setMasterVariables] = useState<string[]>(['Basic', 'DA', 'HRA', 'WA', 'SI']);

    // Pagination
    const [currentPage, setCurrentPage] = useState<number>(1);
    const [pageSize, setPageSize] = useState<number>(20);

    // Grouping & export
    const [selectedReportType, setSelectedReportType] = useState<'division_dept' | 'grade' | 'category'>('division_dept');
    const [exportingPdf, setExportingPdf] = useState<boolean>(false);

    useEffect(() => {
        fetchLookups();
    }, []);

    const extractApiData = (res: any): any => {
        if (!res) return null;
        if (res.data !== undefined) return res.data;
        return res;
    };

    const processLookup = (res: any): { id: number; name: string; parentId?: number }[] => {
        const raw = Array.isArray(res) ? res : (res?.data?.content || res?.content || res?.data || []);
        return raw.map((item: any) => ({
            id: item.lookupId ?? item.id ?? item.workGradeId,
            name: item.lookupValue ?? item.name ?? item.grade ?? item.workGradeName,
            parentId: item.parentLookupId ?? item.parentId ?? item.divisionId,
        })).filter((item: any) => item.id != null && item.name != null);
    };

    const fetchLookups = async () => {
        try {
            const [deptRes, desigRes, catRes, branchRes, divRes, gradeRes] = await Promise.allSettled([
                superAdmin.getCommonLookups('DEPT'),
                superAdmin.getCommonLookups('DESG'),
                superAdmin.getAllCategories(),
                superAdmin.getActiveBranches(),
                superAdmin.getCommonLookups('DIV'),
                fetchAllPages((p, s) => superAdmin.searchWorkGrade('', p, s)),
            ]);

            if (deptRes.status === 'fulfilled') {
                setDepartments(processLookup(deptRes.value));
            }
            if (desigRes.status === 'fulfilled') {
                setDesignations(processLookup(desigRes.value));
            }
            if (catRes.status === 'fulfilled') {
                const rawCats = Array.isArray(catRes.value) ? catRes.value : (catRes.value?.data || []);
                setCategories(rawCats.map((c: any) => ({
                    id: c.id ?? c.lookupId,
                    name: c.categoryName ?? c.name ?? c.lookupValue,
                })).filter((c: any) => c.id != null && c.name != null));
            }
            if (branchRes.status === 'fulfilled') {
                const rawBranches = Array.isArray(branchRes.value) ? branchRes.value : (branchRes.value?.data || []);
                setBranches(rawBranches.map((b: any) => ({
                    id: b.branchId || b.id,
                    name: b.branchName || b.name,
                })));
            }
            if (divRes.status === 'fulfilled') {
                setDivisions(processLookup(divRes.value));
            }
            if (gradeRes.status === 'fulfilled') {
                setGrades(processLookup(gradeRes.value));
            }
        } catch (error) {
            console.error('Error fetching lookups:', error);
        }
    };



    const fetchData = useCallback(async () => {
        setLoading(true);
        try {
            const response = await superAdmin.getCurrentSalaryReportData({
                branchId: selectedBranch,
                divisionId: selectedDivision,
                departmentId: selectedDepartment,
                designationId: selectedDesignation,
                salaryCategoryId: selectedCategory,
                grade: selectedGrade || undefined,
                searchTerm: searchTerm || undefined,
            });

            const apiData: CurrentSalaryReportResponse = extractApiData(response);
            if (apiData) {
                setData(apiData.records || []);
                if (apiData.masterVariables && apiData.masterVariables.length > 0) {
                    setMasterVariables(apiData.masterVariables);
                }
            } else {
                setData([]);
            }
            setCurrentPage(1);
        } catch (error: any) {
            console.error('Error fetching current salary report data:', error);
            toastService.error(typeof error === 'string' ? error : 'Failed to fetch current salary report data.');
        } finally {
            setLoading(false);
        }
    }, [selectedBranch, selectedDivision, selectedDepartment, selectedDesignation, selectedCategory, selectedGrade, searchTerm]);

    useEffect(() => {
        fetchData();
    }, []);

    const handleReset = () => {
        setSelectedBranch(undefined);
        setSelectedDivision(undefined);
        setSelectedDepartment(undefined);
        setSelectedDesignation(undefined);
        setSelectedCategory(undefined);
        setSelectedGrade(undefined);
        setSearchTerm('');
    };

    // Format currency amount (e.g. 190.75 or 105,000.00)
    const formatAmount = (val?: number) => {
        if (val == null || isNaN(val)) return '0.00';
        return Number(val).toLocaleString('en-IN', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        });
    };

    // Format date in D-M-YYYY or DD-MM-YYYY
    const formatDateDisplay = (dateVal?: string) => {
        if (!dateVal) return '-';
        const d = dayjs(dateVal);
        return d.isValid() ? d.format('DD-MM-YYYY') : dateVal;
    };

    // Metric Calculations
    const totalEmployees = data.length;
    const totalBasic = useMemo(() => data.reduce((acc, r) => acc + (Number(r.basic) || 0), 0), [data]);
    const totalDA = useMemo(() => data.reduce((acc, r) => acc + (Number(r.da) || 0), 0), [data]);
    const totalHRA = useMemo(() => data.reduce((acc, r) => acc + (Number(r.hra) || 0), 0), [data]);
    const totalWAAndOther = useMemo(() => data.reduce((acc, r) => acc + (Number(r.waAndOther) || 0), 0), [data]);
    const totalGross = useMemo(() => data.reduce((acc, r) => acc + (Number(r.total) || 0), 0), [data]);

    // Grouping for PDF export
    const groupedData = useMemo(() => {
        const groups: { [key: string]: CurrentSalaryDetailItem[] } = {};

        data.forEach(item => {
            let key = '';
            if (selectedReportType === 'division_dept') {
                key = `${item.division || 'No Division'} - ${item.department || 'No Dept'}`;
            } else if (selectedReportType === 'category') {
                key = item.salaryCategory || 'Uncategorized';
            } else if (selectedReportType === 'grade') {
                key = item.grade || 'Unassigned Grade';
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

    // PDF Export
    const handleDownloadPDF = async () => {
        if (data.length === 0) {
            toastService.warning('No data available to export.');
            return;
        }

        try {
            setExportingPdf(true);
            const doc = new jsPDF({
                orientation: 'landscape',
                unit: 'mm',
                format: 'a4',
            });

            const pageHeight = doc.internal.pageSize.getHeight();
            const pageWidth = doc.internal.pageSize.getWidth();

            // Header - ASHOK TEXTILE MILLS (P) LTD
            doc.setFontSize(16);
            doc.setTextColor(24, 43, 73);
            doc.setFont('helvetica', 'bold');
            doc.text('ASHOK TEXTILE MILLS (P) LTD', pageWidth / 2, 14, { align: 'center' });

            // Subtitle - Current Salary Detail Report
            doc.setFontSize(11);
            doc.setFont('helvetica', 'bold');
            doc.setTextColor(50, 50, 50);
            doc.text('Current Salary Detail Report', pageWidth / 2, 21, { align: 'center' });

            let currentY = 28;

            const tableHeaders = [
                'S.No',
                'Employee No.',
                'Employee Name',
                'Department',
                'Grade',
                'DOS',
                'DOJ',
                'Basic',
                'D.A.',
                'H.R.A.',
                'Allowance',
                'Other Allowance',
                'Total'
            ];

            Object.entries(groupedData).forEach(([groupName, groupRecords], index) => {
                if (index > 0) {
                    currentY += 12;
                    if (currentY > pageHeight - 35) {
                        doc.addPage();
                        currentY = 18;
                    }
                }

                doc.setFontSize(10);
                doc.setTextColor(24, 43, 73);
                doc.setFont('helvetica', 'bold');

                let labelPrefix = '';
                if (selectedReportType === 'division_dept') labelPrefix = 'Division & Dept: ';
                else if (selectedReportType === 'category') labelPrefix = 'Salary Category: ';
                else if (selectedReportType === 'grade') labelPrefix = 'Grade: ';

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
                        r.grade || '-',
                        formatDateDisplay(r.dos),
                        formatDateDisplay(r.doj),
                        formatAmount(r.basic),
                        formatAmount(r.da),
                        formatAmount(r.hra),
                        formatAmount(r.variables?.['WA'] || 0),
                        formatAmount((Number(r.waAndOther) || 0) - (r.variables?.['WA'] || 0)),
                        formatAmount(r.total)
                    ]),
                    styles: {
                        fontSize: 8,
                        cellPadding: 2,
                        lineColor: [210, 210, 210],
                        lineWidth: 0.1,
                    },
                    headStyles: {
                        fillColor: [30, 64, 175],
                        textColor: [255, 255, 255],
                        fontStyle: 'bold',
                        halign: 'center',
                    },
                    columnStyles: {
                        0: { halign: 'center', cellWidth: 10 },
                        1: { halign: 'center', cellWidth: 20 },
                        2: { halign: 'left', cellWidth: 38 },
                        3: { halign: 'left', cellWidth: 28 },
                        4: { halign: 'center', cellWidth: 18 },
                        5: { halign: 'center', cellWidth: 18 },
                        6: { halign: 'center', cellWidth: 18 },
                        7: { halign: 'right', cellWidth: 20 },
                        8: { halign: 'right', cellWidth: 18 },
                        9: { halign: 'right', cellWidth: 18 },
                        10: { halign: 'right', cellWidth: 20 },
                        11: { halign: 'right', cellWidth: 20 },
                        12: { halign: 'right', cellWidth: 24 },
                    },
                    alternateRowStyles: { fillColor: [248, 250, 252] },
                    margin: { left: 12, right: 12 },
                    didDrawPage: (pageData) => {
                        currentY = pageData.cursor ? pageData.cursor.y : currentY;
                    }
                });
            });

            viewJsPdf(doc, `Current_Salary_Detail_Report_${dayjs().format('YYYYMMDD_HHmm')}.pdf`);
            toastService.success('Current salary report PDF ready');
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
            const worksheet = workbook.addWorksheet('Current Salary Details');

            worksheet.columns = [
                { header: 'S.No', key: 'sno', width: 8 },
                { header: 'Employee No.', key: 'empNo', width: 16 },
                { header: 'Employee Name', key: 'empName', width: 26 },
                { header: 'Department', key: 'department', width: 22 },
                { header: 'Division', key: 'division', width: 18 },
                { header: 'Designation', key: 'designation', width: 20 },
                { header: 'Salary Category', key: 'salaryCategory', width: 18 },
                { header: 'Grade', key: 'grade', width: 16 },
                { header: 'Last Date of Increment (DOS)', key: 'dos', width: 24 },
                { header: 'Date of Joining (DOJ)', key: 'doj', width: 20 },
                { header: 'Basic', key: 'basic', width: 16 },
                { header: 'D.A.', key: 'da', width: 16 },
                { header: 'H.R.A.', key: 'hra', width: 16 },
                { header: 'Allowance', key: 'allowance', width: 16 },
                { header: 'Other Allowance', key: 'otherAllowance', width: 20 },
                { header: 'Total', key: 'total', width: 18 },
            ];

            data.forEach((r, idx) => {
                worksheet.addRow({
                    sno: idx + 1,
                    empNo: r.empNo,
                    empName: r.empName,
                    department: r.department || '-',
                    division: r.division || '-',
                    designation: r.designation || '-',
                    salaryCategory: r.salaryCategory || '-',
                    grade: r.grade || '-',
                    dos: formatDateDisplay(r.dos),
                    doj: formatDateDisplay(r.doj),
                    basic: Number(r.basic) || 0,
                    da: Number(r.da) || 0,
                    hra: Number(r.hra) || 0,
                    allowance: Number(r.variables?.['WA']) || 0,
                    otherAllowance: (Number(r.waAndOther) || 0) - (Number(r.variables?.['WA']) || 0),
                    total: Number(r.total) || 0,
                });
            });

            worksheet.getRow(1).font = { bold: true };

            const buffer = await workbook.xlsx.writeBuffer();
            const blob = new Blob([buffer], {
                type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            });
            saveAs(blob, `Current_Salary_Detail_Report_${dayjs().format('YYYYMMDD_HHmm')}.xlsx`);
            toastService.success('Excel report downloaded successfully');
        } catch (error) {
            console.error('Failed to generate Excel:', error);
            toastService.error('Failed to export Excel report');
        }
    };

    // Columns matching User Specification
    const columns = [
        {
            title: 'S.No',
            key: 'sno',
            width: 70,
            align: 'center' as const,
            render: (_: any, __: any, index: number) => (currentPage - 1) * pageSize + index + 1,
        },
        {
            title: 'Employee No.',
            dataIndex: 'empNo',
            key: 'empNo',
            width: 130,
            align: 'center' as const,
            render: (text: string) => (
                <Tag color="cyan" style={{ fontWeight: 600, fontSize: 13, padding: '2px 8px' }}>
                    {text}
                </Tag>
            ),
        },
        {
            title: 'Employee Name',
            dataIndex: 'empName',
            key: 'empName',
            width: 200,
            render: (text: string, record: CurrentSalaryDetailItem) => (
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
            title: 'Grade',
            dataIndex: 'grade',
            key: 'grade',
            width: 120,
            align: 'center' as const,
            render: (text: string) => (
                <Tag color="purple" style={{ fontWeight: 600 }}>
                    {text || '-'}
                </Tag>
            ),
        },
        {
            title: 'Last Date of Increment (DOS)',
            dataIndex: 'dos',
            key: 'dos',
            width: 170,
            align: 'center' as const,
            render: (val: string) => (
                <span style={{ color: '#475569', fontWeight: 500 }}>
                    {formatDateDisplay(val)}
                </span>
            ),
        },
        {
            title: 'Date of Joining (DOJ)',
            dataIndex: 'doj',
            key: 'doj',
            width: 150,
            align: 'center' as const,
            render: (val: string) => (
                <span style={{ color: '#475569', fontWeight: 500 }}>
                    {formatDateDisplay(val)}
                </span>
            ),
        },
        {
            title: 'Basic',
            dataIndex: 'basic',
            key: 'basic',
            width: 120,
            align: 'right' as const,
            render: (val: number) => (
                <span style={{ fontWeight: 600, color: '#0f172a' }}>
                    {formatAmount(val)}
                </span>
            ),
        },
        {
            title: 'D.A.',
            dataIndex: 'da',
            key: 'da',
            width: 110,
            align: 'right' as const,
            render: (val: number) => (
                <span style={{ fontWeight: 500, color: '#334155' }}>
                    {formatAmount(val)}
                </span>
            ),
        },
        {
            title: 'H.R.A.',
            dataIndex: 'hra',
            key: 'hra',
            width: 110,
            align: 'right' as const,
            render: (val: number) => (
                <span style={{ fontWeight: 500, color: '#334155' }}>
                    {formatAmount(val)}
                </span>
            ),
        },
        {
            title: 'Allowance',
            key: 'allowance',
            width: 120,
            align: 'right' as const,
            render: (_: any, record: CurrentSalaryDetailItem) => {
                const allowance = record.variables?.['WA'] || 0;
                return (
                    <span style={{ fontWeight: 500, color: '#334155' }}>
                        {formatAmount(allowance)}
                    </span>
                );
            },
        },
        {
            title: 'Other Allowance',
            key: 'otherAllowance',
            width: 140,
            align: 'right' as const,
            render: (_: any, record: CurrentSalaryDetailItem) => {
                const allowance = record.variables?.['WA'] || 0;
                const otherAllowance = (Number(record.waAndOther) || 0) - allowance;
                return (
                    <span style={{ fontWeight: 500, color: '#334155' }}>
                        {formatAmount(otherAllowance)}
                    </span>
                );
            },
        },
        {
            title: 'Total',
            dataIndex: 'total',
            key: 'total',
            width: 130,
            align: 'right' as const,
            render: (val: number) => (
                <Tag color="green" style={{ fontSize: 13, fontWeight: 700, padding: '2px 10px' }}>
                    ₹ {formatAmount(val)}
                </Tag>
            ),
        },
    ];

    return (
        <div className="current-salary-report-container">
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
                                            Current Salary Detail Report
                                        </Title>
                                        <Breadcrumb
                                            style={{ marginTop: '4px' }}
                                            items={[
                                                { title: <HomeOutlined />, onClick: () => navigate('/') },
                                                { title: 'Reports', onClick: () => navigate('/reports') },
                                                { title: 'Current Salary Detail Report' },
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
                                            { value: 'grade', label: 'Group by Grade' },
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
                                        Current Salary Detail Report
                                    </Title>
                                    <Breadcrumb
                                        style={{ marginTop: '4px' }}
                                        items={[
                                            { title: <HomeOutlined />, onClick: () => navigate('/') },
                                            { title: 'Reports', onClick: () => navigate('/reports') },
                                            { title: 'Current Salary Detail Report' },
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
                                        { value: 'grade', label: 'Group by Grade' },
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

            {/* Filter Card (Biometric Report style) */}
            <Card variant="borderless" className="current-salary-filter-card" style={{ marginBottom: 24 }}>
                <div
                    style={{ display: 'flex', alignItems: 'flex-end', gap: 16, flexWrap: 'wrap' }}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                            fetchData();
                        }
                    }}
                >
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
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500 }}>Department</div>
                        <Select
                            placeholder="All Departments"
                            allowClear
                            showSearch
                            optionFilterProp="label"
                            style={{ width: 160 }}
                            value={selectedDepartment}
                            onChange={(v) => setSelectedDepartment(v ?? undefined)}
                            options={departments.map((d) => ({ label: d.name, value: d.id }))}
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

                    <div>
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500 }}>Grade</div>
                        <Select
                            placeholder="All Grades"
                            allowClear
                            showSearch
                            optionFilterProp="label"
                            style={{ width: 160 }}
                            value={selectedGrade}
                            onChange={(v) => setSelectedGrade(v ?? undefined)}
                            options={grades.map((g) => ({ label: g.name, value: g.name }))}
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
                    <Card variant="borderless" className="current-salary-stat-card" styles={{ body: { padding: '16px 20px' } }}>
                        <div style={{ color: '#595959', fontSize: 12, fontWeight: 500, marginBottom: 4 }}>Total Employees</div>
                        <div style={{ fontSize: 24, fontWeight: 700, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 8 }}>
                            <UserOutlined style={{ fontSize: 20, color: '#3b82f6' }} />
                            {totalEmployees}
                        </div>
                    </Card>
                </Col>

                <Col xs={12} sm={8} md={5} lg={5}>
                    <Card variant="borderless" className="current-salary-stat-card" styles={{ body: { padding: '16px 20px' } }}>
                        <div style={{ color: '#595959', fontSize: 12, fontWeight: 500, marginBottom: 4 }}>Total Basic</div>
                        <div style={{ fontSize: 22, fontWeight: 700, color: '#0284c7' }}>
                            ₹ {formatAmount(totalBasic)}
                        </div>
                    </Card>
                </Col>

                <Col xs={12} sm={8} md={5} lg={5}>
                    <Card variant="borderless" className="current-salary-stat-card" styles={{ body: { padding: '16px 20px' } }}>
                        <div style={{ color: '#595959', fontSize: 12, fontWeight: 500, marginBottom: 4 }}>Total D.A.</div>
                        <div style={{ fontSize: 22, fontWeight: 700, color: '#6366f1' }}>
                            ₹ {formatAmount(totalDA)}
                        </div>
                    </Card>
                </Col>

                <Col xs={12} sm={8} md={5} lg={5}>
                    <Card variant="borderless" className="current-salary-stat-card" styles={{ body: { padding: '16px 20px' } }}>
                        <div style={{ color: '#595959', fontSize: 12, fontWeight: 500, marginBottom: 4 }}>Total Allowances</div>
                        <div style={{ fontSize: 22, fontWeight: 700, color: '#d97706' }}>
                            ₹ {formatAmount(totalHRA + totalWAAndOther)}
                        </div>
                    </Card>
                </Col>

                <Col xs={12} sm={8} md={5} lg={5}>
                    <Card variant="borderless" className="current-salary-stat-card" styles={{ body: { padding: '16px 20px' } }}>
                        <div style={{ color: '#595959', fontSize: 12, fontWeight: 500, marginBottom: 4 }}>Total Gross Salary</div>
                        <div style={{ fontSize: 22, fontWeight: 700, color: '#16a34a' }}>
                            ₹ {formatAmount(totalGross)}
                        </div>
                    </Card>
                </Col>
            </Row>

            {/* Dynamic Master Variables banner */}
            <div style={{ marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <Text type="secondary" style={{ fontSize: 13, fontWeight: 500 }}>Master Salary Variables:</Text>
                {masterVariables.map((v) => (
                    <Tag key={v} color="geekblue" style={{ fontSize: 12 }}>
                        {v}
                    </Tag>
                ))}
            </div>

            {/* Table */}
            <Card variant="borderless" style={{ borderRadius: 8, boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
                <Table
                    columns={columns}
                    dataSource={data}
                    rowKey="empNo"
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
                        showTotal: (total, range) => `${range[0]}-${range[1]} of ${total} employees`,
                    }}
                    scroll={{ x: 1400 }}
                />
            </Card>
        </div>
    );
};

export default CurrentSalaryReport;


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
    DatePicker,
    Breadcrumb,
    Flex,
    Grid,
    Tooltip,
    Alert
} from 'antd';
import {
    ReloadOutlined,
    SearchOutlined,
    UserOutlined,
    FileTextOutlined,
    HomeOutlined,
    ArrowLeftOutlined,
    FilePdfOutlined,
    DownloadOutlined,
    RiseOutlined,
    FallOutlined,
    DollarOutlined
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import dayjs, { Dayjs } from 'dayjs';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import ExcelJS from 'exceljs';
import { saveAs } from 'file-saver';
import { superAdmin } from '../../../services/api.services';
import type { AllowanceDeductionReportItem, AllowanceDeductionReportResponse } from '../../../types';
import toastService from '../../../utils/toastService';
import { usePageTitle } from '../../../hooks/usePageTitle';
import { usePermissions } from '../../../hooks/usePermission';
import './AllowanceDeductionReport.css';
import { fetchAllPages } from '../../../utils/fetchAllPages';
import { viewJsPdf } from '../../../utils/viewJsPdf';

const { Title, Text } = Typography;
const { useBreakpoint } = Grid;

const AllowanceDeductionReport: React.FC = () => {
    usePageTitle('Allowance & Deduction Periodical Report');
    const navigate = useNavigate();
    const screens = useBreakpoint();
    const isMobile = !screens.md;
    const { hasAnyPermission } = usePermissions();
    const canExport = hasAnyPermission([
        "REPORT_ALLOWANCE_DEDUCTION:EXPORT",
        "REPORT_ALLOWANCE_DEDUCTION:VIEW_ALL",
        "ALLOWANCE_DEDUCTION:VIEW_ALL",
        "SALARY:VIEW_ALL",
    ]);

    // Filters state (matching Assign Allowance & Deductions filter layout)
    const [selectedBranch, setSelectedBranch] = useState<number | undefined>();
    const [selectedDivision, setSelectedDivision] = useState<number | undefined>();
    const [selectedDepartment, setSelectedDepartment] = useState<number | undefined>();
    const [selectedDesignation, setSelectedDesignation] = useState<number | undefined>();
    const [selectedGender, setSelectedGender] = useState<string | undefined>();
    const [selectedAccommodation, setSelectedAccommodation] = useState<string | undefined>();
    const [selectedCategory, setSelectedCategory] = useState<number | undefined>();
    const [searchTerm, setSearchTerm] = useState<string>('');
    const [selectedVariableType, setSelectedVariableType] = useState<string | undefined>();
    const [selectedVariableName, setSelectedVariableName] = useState<string | undefined>();
    const [selectedMonth, setSelectedMonth] = useState<Dayjs>(dayjs());

    // Lookups
    const [branches, setBranches] = useState<{ id: number; name: string }[]>([]);
    const [divisions, setDivisions] = useState<{ id: number; name: string }[]>([]);
    const [departments, setDepartments] = useState<{ id: number; name: string; parentId?: number }[]>([]);
    const [designations, setDesignations] = useState<{ id: number; name: string }[]>([]);
    const [categories, setCategories] = useState<{ id: number; name: string }[]>([]);
    const [genders, setGenders] = useState<{ id: string | number; name: string }[]>([]);
    const [accommodations, setAccommodations] = useState<{ id: string | number; name: string }[]>([]);
    const [allVariables, setAllVariables] = useState<any[]>([]);
    const [categoryVariables, setCategoryVariables] = useState<any[]>([]);

    // Data state
    const [loading, setLoading] = useState<boolean>(false);
    const [data, setData] = useState<AllowanceDeductionReportItem[]>([]);
    const [truncationWarning, setTruncationWarning] = useState<string | null>(null);
    const [summary, setSummary] = useState({
        totalRecords: 0,
        totalEmployees: 0,
        totalIncentives: 0,
        totalDeductions: 0,
        netAmount: 0,
    });

    // Pagination
    const [currentPage, setCurrentPage] = useState<number>(1);
    const [pageSize, setPageSize] = useState<number>(20);

    // Exporting state
    const [exportingPdf, setExportingPdf] = useState<boolean>(false);

    useEffect(() => {
        fetchLookups();
        fetchMasterVariables();
    }, []);

    // Fetch category specific variables when category changes
    useEffect(() => {
        if (selectedCategory) {
            superAdmin.getCategoryWithVariables(Number(selectedCategory))
                .then((res: any) => {
                    const catData = res?.data || res;
                    const vars = catData?.variables || [];
                    setCategoryVariables(vars);
                })
                .catch(() => {
                    setCategoryVariables([]);
                });
        } else {
            setCategoryVariables([]);
        }
    }, [selectedCategory]);

    const extractApiData = (res: any): any => {
        if (!res) return null;
        if (res.data !== undefined) return res.data;
        return res;
    };

    const processLookup = (res: any): { id: number; name: string; parentId?: number }[] => {
        const raw = Array.isArray(res) ? res : (res?.data?.content || res?.content || res?.data || []);
        return raw.map((item: any) => ({
            id: item.lookupId ?? item.id,
            name: item.lookupValue ?? item.name,
            parentId: item.parentLookupId ?? item.parentId ?? item.divisionId,
        })).filter((item: any) => item.id != null && item.name != null);
    };

    const fetchLookups = async () => {
        try {
            const [deptRes, desigRes, catRes, branchRes, divRes, genderRes, accomRes] = await Promise.allSettled([
                superAdmin.getCommonLookups('DEPT'),
                superAdmin.getCommonLookups('DESG'),
                superAdmin.getAllCategories(),
                superAdmin.getActiveBranches(),
                superAdmin.getCommonLookups('DIV'),
                superAdmin.getCommonLookups('GENDER'),
                superAdmin.getCommonLookups('ACCOMMODATION'),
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
            if (genderRes.status === 'fulfilled') {
                setGenders(processLookup(genderRes.value));
            }
            if (accomRes.status === 'fulfilled') {
                setAccommodations(processLookup(accomRes.value));
            }
        } catch (error) {
            console.error('Error fetching lookups:', error);
        }
    };

    const fetchMasterVariables = async () => {
        try {
            const res = await fetchAllPages((p, s) => superAdmin.searchVariables('', p, s));
            const vars = res?.data?.content || res?.content || res?.data || [];
            // Filter only Incentives (type 1) and Deductions (type 2)
            const filtered = vars.filter((v: any) => v.type === 1 || v.type === 2);
            setAllVariables(filtered);
        } catch (error) {
            console.error('Error fetching master variables:', error);
        }
    };

    const filteredDepartments = useMemo(() => {
        if (!selectedDivision) return departments;
        return departments.filter(d => d.parentId === selectedDivision);
    }, [departments, selectedDivision]);

    // Available variables for dropdown based on category & type
    const availableVariables = useMemo(() => {
        let pool = categoryVariables.length > 0 ? categoryVariables : allVariables;
        if (selectedVariableType) {
            const expectedType = selectedVariableType.toUpperCase() === 'INCENTIVE' ? 1 : 2;
            pool = pool.filter((v: any) => v.type === expectedType);
        }
        return pool.map((v: any) => ({
            id: v.variableId || v.id,
            name: v.variableName || v.name,
            type: v.type,
        })).filter((v: any) => v.name);
    }, [categoryVariables, allVariables, selectedVariableType]);

    const fetchData = useCallback(async () => {
        setLoading(true);
        try {
            const payMonthStr = selectedMonth ? selectedMonth.format('YYYY-MM') : dayjs().format('YYYY-MM');

            const response = await superAdmin.getAllowanceDeductionReport({
                payMonth: payMonthStr,
                branchId: selectedBranch,
                divisionId: selectedDivision,
                departmentId: selectedDepartment,
                designationId: selectedDesignation,
                gender: selectedGender,
                accommodation: selectedAccommodation,
                categoryId: selectedCategory,
                variableType: selectedVariableType,
                variableName: selectedVariableName,
                searchTerm: searchTerm || undefined,
            });

            const apiData: AllowanceDeductionReportResponse = extractApiData(response);
            setTruncationWarning(
                apiData?.truncated
                    ? apiData.warning || 'The report is incomplete: too many employees were scanned. Narrow the filters and run it again.'
                    : null
            );
            if (apiData && apiData.records) {
                setData(apiData.records);
                setSummary({
                    totalRecords: apiData.totalRecords || apiData.records.length,
                    totalEmployees: apiData.totalEmployees || 0,
                    totalIncentives: Number(apiData.totalIncentives) || 0,
                    totalDeductions: Number(apiData.totalDeductions) || 0,
                    netAmount: Number(apiData.netAmount) || 0,
                });
            } else {
                setData([]);
                setSummary({ totalRecords: 0, totalEmployees: 0, totalIncentives: 0, totalDeductions: 0, netAmount: 0 });
            }
            setCurrentPage(1);
        } catch (error: any) {
            console.error('Error fetching allowance deduction report data:', error);
            toastService.error(typeof error === 'string' ? error : 'Failed to fetch allowance & deduction report data.');
        } finally {
            setLoading(false);
        }
    }, [
        selectedMonth,
        selectedBranch,
        selectedDivision,
        selectedDepartment,
        selectedDesignation,
        selectedGender,
        selectedAccommodation,
        selectedCategory,
        selectedVariableType,
        selectedVariableName,
        searchTerm
    ]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    const handleReset = () => {
        setSelectedBranch(undefined);
        setSelectedDivision(undefined);
        setSelectedDepartment(undefined);
        setSelectedDesignation(undefined);
        setSelectedGender(undefined);
        setSelectedAccommodation(undefined);
        setSelectedCategory(undefined);
        setSelectedVariableType(undefined);
        setSelectedVariableName(undefined);
        setSelectedMonth(dayjs());
        setSearchTerm('');
    };

    const formatAmount = (val?: number) => {
        if (val == null || isNaN(val)) return '0.00';
        return Number(val).toLocaleString('en-IN', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        });
    };

    const monthDisplay = useMemo(() => {
        return selectedMonth ? selectedMonth.format('MMMM-YYYY') : dayjs().format('MMMM-YYYY');
    }, [selectedMonth]);

    // PDF Export matching Image 1 layout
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

            const pageWidth = doc.internal.pageSize.getWidth();

            // Header - Ashok Textile Mills Pvt Ltd
            doc.setFontSize(16);
            doc.setTextColor(24, 43, 73);
            doc.setFont('helvetica', 'bold');
            doc.text('Ashok Textile Mills Pvt Ltd', pageWidth / 2, 14, { align: 'center' });

            // Subtitle - Incentive / Deduction Report for the month of [Month-YYYY]
            doc.setFontSize(11);
            doc.setFont('helvetica', 'bold');
            doc.setTextColor(60, 60, 60);
            doc.text(`Incentive / Deduction Report for the month of ${monthDisplay}`, pageWidth / 2, 21, { align: 'center' });

            const tableHeaders = [
                'S.No.',
                'Emp.No',
                'Employee Name',
                'Category',
                'Department',
                'Division',
                'Variable Name',
                'Amount',
                'Variable Type'
            ];

            const tableRows = data.map((r, i) => [
                r.sno ?? (i + 1),
                r.empNo,
                r.empName,
                r.category || '-',
                r.department || '-',
                r.division || '-',
                r.variableName,
                formatAmount(r.amount),
                r.variableType
            ]);

            autoTable(doc, {
                startY: 27,
                head: [tableHeaders],
                body: tableRows,
                styles: {
                    fontSize: 8.5,
                    cellPadding: 2.5,
                    lineColor: [200, 200, 200],
                    lineWidth: 0.1,
                },
                headStyles: {
                    fillColor: [30, 64, 175],
                    textColor: [255, 255, 255],
                    fontStyle: 'bold',
                    halign: 'center',
                },
                columnStyles: {
                    0: { halign: 'center', cellWidth: 14 },
                    1: { halign: 'center', cellWidth: 26 },
                    2: { halign: 'left', cellWidth: 48 },
                    3: { halign: 'left', cellWidth: 32 },
                    4: { halign: 'left', cellWidth: 36 },
                    5: { halign: 'left', cellWidth: 34 },
                    6: { halign: 'left', cellWidth: 42 },
                    7: { halign: 'right', cellWidth: 24 },
                    8: { halign: 'center', cellWidth: 24 },
                },
                alternateRowStyles: { fillColor: [248, 250, 252] },
                margin: { left: 10, right: 10 },
            });

            viewJsPdf(doc, `Incentive_Deduction_Report_${selectedMonth.format('YYYY_MM')}.pdf`);
            toastService.success('Report PDF ready');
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
            const worksheet = workbook.addWorksheet('Incentive & Deduction Report');

            // Header titles
            worksheet.addRow(['Ashok Textile Mills Pvt Ltd']);
            worksheet.addRow([`Incentive / Deduction Report for the month of ${monthDisplay}`]);
            worksheet.addRow([]);

            worksheet.getRow(1).font = { bold: true, size: 14 };
            worksheet.getRow(2).font = { bold: true, size: 11 };

            // Table columns
            worksheet.addRow([
                'S.No.',
                'Emp.No',
                'Employee Name',
                'Category',
                'Department',
                'Division',
                'Variable Name',
                'Amount',
                'Variable Type'
            ]);
            worksheet.getRow(4).font = { bold: true };

            data.forEach((r, idx) => {
                worksheet.addRow([
                    r.sno ?? (idx + 1),
                    r.empNo,
                    r.empName,
                    r.category || '-',
                    r.department || '-',
                    r.division || '-',
                    r.variableName,
                    Number(r.amount) || 0,
                    r.variableType
                ]);
            });

            worksheet.columns = [
                { width: 8 },
                { width: 16 },
                { width: 28 },
                { width: 20 },
                { width: 22 },
                { width: 20 },
                { width: 26 },
                { width: 16 },
                { width: 16 },
            ];

            const buffer = await workbook.xlsx.writeBuffer();
            const blob = new Blob([buffer], {
                type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            });
            saveAs(blob, `Incentive_Deduction_Report_${selectedMonth.format('YYYY_MM')}.xlsx`);
            toastService.success('Excel report downloaded successfully');
        } catch (error) {
            console.error('Failed to generate Excel:', error);
            toastService.error('Failed to export Excel report');
        }
    };

    // Table Columns matching Image 1 exactly
    const columns = [
        {
            title: 'S.No.',
            key: 'sno',
            width: 70,
            align: 'center' as const,
            render: (_: any, record: AllowanceDeductionReportItem, index: number) =>
                record.sno ?? (currentPage - 1) * pageSize + index + 1,
        },
        {
            title: 'Emp.No',
            dataIndex: 'empNo',
            key: 'empNo',
            width: 120,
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
            width: 220,
            render: (text: string, record: AllowanceDeductionReportItem) => (
                <div>
                    <div style={{ fontWeight: 600, color: '#0f172a' }}>{text}</div>
                    {record.designation && record.designation !== '-' && (
                        <div style={{ fontSize: 11, color: '#64748b' }}>{record.designation}</div>
                    )}
                </div>
            ),
        },
        {
            title: 'Category',
            dataIndex: 'category',
            key: 'category',
            width: 150,
            render: (text: string) => text || '-',
        },
        {
            title: 'Department',
            dataIndex: 'department',
            key: 'department',
            width: 160,
            render: (text: string) => text || '-',
        },
        {
            title: 'Division',
            dataIndex: 'division',
            key: 'division',
            width: 150,
            render: (text: string) => text || '-',
        },
        {
            title: 'Variable Name',
            dataIndex: 'variableName',
            key: 'variableName',
            width: 190,
            render: (text: string, record: AllowanceDeductionReportItem) => (
                <div>
                    <span style={{ fontWeight: 600, color: '#1e293b' }}>{text}</span>
                    {record.calculationDetail && (
                        <div style={{ fontSize: 11, color: '#64748b' }}>
                            <Tooltip title={record.calculationDetail}>
                                <span>{record.calculationDetail}</span>
                            </Tooltip>
                        </div>
                    )}
                </div>
            ),
        },
        {
            title: 'Amount',
            dataIndex: 'amount',
            key: 'amount',
            width: 140,
            align: 'right' as const,
            render: (val: number, record: AllowanceDeductionReportItem) => (
                <span
                    style={{
                        fontWeight: 700,
                        color: record.variableType === 'Incentive' ? '#16a34a' : '#dc2626',
                    }}
                >
                    ₹ {formatAmount(val)}
                </span>
            ),
        },
        {
            title: 'Variable Type',
            dataIndex: 'variableType',
            key: 'variableType',
            width: 130,
            align: 'center' as const,
            render: (val: string) => {
                const isIncentive = val?.toLowerCase() === 'incentive';
                return (
                    <Tag
                        color={isIncentive ? 'success' : 'error'}
                        style={{ fontWeight: 600, borderRadius: 4, padding: '2px 10px' }}
                    >
                        {val || '-'}
                    </Tag>
                );
            },
        },
    ];

    return (
        <div className="allowance-deduction-report-container">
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
                                            Allowance &amp; Deduction Periodical Report
                                        </Title>
                                        <Breadcrumb
                                            style={{ marginTop: '4px' }}
                                            items={[
                                                { title: <HomeOutlined />, onClick: () => navigate('/') },
                                                { title: 'Reports', onClick: () => navigate('/reports') },
                                                { title: 'Allowance & Deduction Report' },
                                            ]}
                                        />
                                    </div>
                                </Flex>
                                <Space size="small" wrap>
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
                                        Allowance &amp; Deduction Periodical Report
                                    </Title>
                                    <Breadcrumb
                                        style={{ marginTop: '4px' }}
                                        items={[
                                            { title: <HomeOutlined />, onClick: () => navigate('/') },
                                            { title: 'Reports', onClick: () => navigate('/reports') },
                                            { title: 'Allowance & Deduction Report' },
                                        ]}
                                    />
                                </div>
                            </Flex>
                            <Space size="middle" wrap>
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

            {/* Filter Section */}
            <Card variant="borderless" className="allowance-deduction-filter-card" style={{ marginBottom: 24 }}>
                <div
                    style={{ display: 'flex', alignItems: 'flex-end', gap: 16, flexWrap: 'wrap' }}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                            fetchData();
                        }
                    }}
                >
                    <div>
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Pay Month</div>
                        <DatePicker
                            picker="month"
                            style={{ width: 140, height: 32 }}
                            value={selectedMonth}
                            onChange={(m) => setSelectedMonth(m || dayjs())}
                            format="YYYY-MM"
                            allowClear={false}
                        />
                    </div>

                    <div>
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Branch</div>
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
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Division</div>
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
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Department</div>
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
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Designation</div>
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
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Salary Category</div>
                        <Select
                            placeholder="All Categories"
                            allowClear
                            showSearch
                            optionFilterProp="label"
                            style={{ width: 160 }}
                            value={selectedCategory}
                            onChange={(v) => {
                                setSelectedCategory(v ?? undefined);
                                setSelectedVariableName(undefined);
                            }}
                            options={categories.map((c) => ({ label: c.name, value: c.id }))}
                        />
                    </div>

                    <div>
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Variable Type</div>
                        <Select
                            placeholder="All Types"
                            allowClear
                            style={{ width: 140 }}
                            value={selectedVariableType}
                            onChange={(v) => {
                                setSelectedVariableType(v ?? undefined);
                                setSelectedVariableName(undefined);
                            }}
                            options={[
                                { label: 'All Types', value: undefined },
                                { label: 'Incentive', value: 'INCENTIVE' },
                                { label: 'Deduction', value: 'DEDUCTION' },
                            ]}
                        />
                    </div>

                    <div>
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Variable Name</div>
                        <Select
                            placeholder={selectedCategory ? 'Variable Name' : 'Select Category first'}
                            allowClear
                            showSearch
                            optionFilterProp="label"
                            style={{ width: 170 }}
                            value={selectedVariableName}
                            onChange={(v) => setSelectedVariableName(v ?? undefined)}
                            options={availableVariables.map((v) => ({ label: v.name, value: v.name }))}
                        />
                    </div>

                    <div>
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Gender</div>
                        <Select
                            placeholder="All Genders"
                            allowClear
                            style={{ width: 130 }}
                            value={selectedGender}
                            onChange={(v) => setSelectedGender(v ?? undefined)}
                            options={genders.map((g) => ({ label: g.name, value: g.name }))}
                        />
                    </div>

                    <div>
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Accommodation</div>
                        <Select
                            placeholder="All Accommodations"
                            allowClear
                            style={{ width: 160 }}
                            value={selectedAccommodation}
                            onChange={(v) => setSelectedAccommodation(v ?? undefined)}
                            options={accommodations.map((a) => ({ label: a.name, value: a.name }))}
                        />
                    </div>

                    <div style={{ width: 180 }}>
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Search Employee</div>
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

            {/* KPI Metric Cards */}
            <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
                <Col xs={12} sm={8} md={4} lg={4}>
                    <Card variant="borderless" className="allowance-deduction-stat-card" styles={{ body: { padding: '16px 20px' } }}>
                        <div style={{ color: '#595959', fontSize: 12, fontWeight: 500, marginBottom: 4 }}>Total Employees</div>
                        <div style={{ fontSize: 24, fontWeight: 700, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 8 }}>
                            <UserOutlined style={{ fontSize: 20, color: '#3b82f6' }} />
                            {summary.totalEmployees}
                        </div>
                    </Card>
                </Col>

                <Col xs={12} sm={8} md={5} lg={5}>
                    <Card variant="borderless" className="allowance-deduction-stat-card" styles={{ body: { padding: '16px 20px' } }}>
                        <div style={{ color: '#595959', fontSize: 12, fontWeight: 500, marginBottom: 4 }}>Total Records</div>
                        <div style={{ fontSize: 22, fontWeight: 700, color: '#475569', display: 'flex', alignItems: 'center', gap: 8 }}>
                            <FileTextOutlined style={{ fontSize: 18, color: '#6366f1' }} />
                            {summary.totalRecords}
                        </div>
                    </Card>
                </Col>

                <Col xs={12} sm={8} md={5} lg={5}>
                    <Card variant="borderless" className="allowance-deduction-stat-card" styles={{ body: { padding: '16px 20px' } }}>
                        <div style={{ color: '#595959', fontSize: 12, fontWeight: 500, marginBottom: 4 }}>Total Incentives</div>
                        <div style={{ fontSize: 22, fontWeight: 700, color: '#16a34a', display: 'flex', alignItems: 'center', gap: 8 }}>
                            <RiseOutlined style={{ fontSize: 18, color: '#16a34a' }} />
                            ₹ {formatAmount(summary.totalIncentives)}
                        </div>
                    </Card>
                </Col>

                <Col xs={12} sm={8} md={5} lg={5}>
                    <Card variant="borderless" className="allowance-deduction-stat-card" styles={{ body: { padding: '16px 20px' } }}>
                        <div style={{ color: '#595959', fontSize: 12, fontWeight: 500, marginBottom: 4 }}>Total Deductions</div>
                        <div style={{ fontSize: 22, fontWeight: 700, color: '#dc2626', display: 'flex', alignItems: 'center', gap: 8 }}>
                            <FallOutlined style={{ fontSize: 18, color: '#dc2626' }} />
                            ₹ {formatAmount(summary.totalDeductions)}
                        </div>
                    </Card>
                </Col>

                <Col xs={12} sm={8} md={5} lg={5}>
                    <Card variant="borderless" className="allowance-deduction-stat-card" styles={{ body: { padding: '16px 20px' } }}>
                        <div style={{ color: '#595959', fontSize: 12, fontWeight: 500, marginBottom: 4 }}>Net Periodical Amount</div>
                        <div style={{ fontSize: 22, fontWeight: 700, color: summary.netAmount >= 0 ? '#0284c7' : '#e11d48', display: 'flex', alignItems: 'center', gap: 8 }}>
                            <DollarOutlined style={{ fontSize: 18, color: '#0284c7' }} />
                            ₹ {formatAmount(summary.netAmount)}
                        </div>
                    </Card>
                </Col>
            </Row>

            {/* Table */}
            {truncationWarning && (
                <Alert type="warning" showIcon message="Report may be incomplete" description={truncationWarning} style={{ marginBottom: 16 }} />
            )}
            <Card variant="borderless" style={{ borderRadius: 8, boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
                <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text strong style={{ fontSize: 14 }}>
                        Report Period: <span style={{ color: '#2563eb' }}>{monthDisplay}</span>
                    </Text>
                    <Tag color="blue">{data.length} records</Tag>
                </div>
                <Table
                    columns={columns}
                    dataSource={data}
                    rowKey={(record) => `${record.empNo}_${record.variableName}_${record.amount}`}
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
        </div>
    );
};

export default AllowanceDeductionReport;

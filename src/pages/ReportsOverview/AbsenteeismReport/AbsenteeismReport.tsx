import React, { useState, useEffect, useRef } from 'react';
import {
    Row, Col, Card, Table, Button, DatePicker, Select, Input,
    Typography, Space, Tag, Breadcrumb, Flex, Grid,
    InputNumber, Form, Spin, Empty, Modal
} from 'antd';
import {
    SearchOutlined, ReloadOutlined, HomeOutlined,
    ArrowLeftOutlined, WarningOutlined, CalendarOutlined, EyeOutlined, FilePdfOutlined
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import dayjs, { Dayjs } from 'dayjs';
import { superAdmin } from '../../../services/api.services';
import toastService from '../../../utils/toastService';
import { usePageTitle } from '../../../hooks/usePageTitle';
import { usePermissions } from '../../../hooks/usePermission';
import { ENTITY, OP, perm } from '../../../constants/permissions';
import './AbsenteeismReport.css';

const { Title, Text } = Typography;
const { RangePicker } = DatePicker;
const { useBreakpoint } = Grid;

type QueryType = 'CONTINUOUS' | 'TOTAL_IN_PERIOD' | 'LATE_IN' | 'EARLY_OUT' | 'LATE_OUT' | 'EARLY_IN';
type ReportGroupType = 'overall' | 'division_dept' | 'category' | 'shift';

interface AbsenteeismRecord {
    empNo: string;
    empName: string;
    categoryName: string;
    branchName?: string;
    departmentName: string;
    divisionName: string;
    designationName: string;
    shiftName: string;
    totalAbsentDays: number;
    absentDates: string[];
    maxConsecutiveDays?: number;
}


const getQueryTypeLabel = (qt: QueryType) => {
    switch (qt) {
        case 'CONTINUOUS': return 'Continuous Absence';
        case 'TOTAL_IN_PERIOD': return 'Total Absent in Period';
        case 'LATE_IN': return 'Late In';
        case 'EARLY_OUT': return 'Early Out';
        case 'LATE_OUT': return 'Late Out';
        case 'EARLY_IN': return 'Early In';
        default: return '';
    }
};

const getUnitLabel = (qt: QueryType, count: number) => {
    const isAbsent = qt === 'CONTINUOUS' || qt === 'TOTAL_IN_PERIOD';
    const singular = isAbsent ? 'day' : 'time';
    const plural = isAbsent ? 'days' : 'times';
    return count === 1 ? singular : plural;
};

const AbsenteeismReport: React.FC = () => {
    usePageTitle('Attendance & Exception Report');
    const navigate = useNavigate();
    const screens = useBreakpoint();
    const isMobile = !screens.md;
    const { hasAnyPermission } = usePermissions();
    // Mirrors the backend gate on AbsenteeismReportController (REPORT_ABSENTEEISM:EXPORT or
    // ATTENDANCE:VIEW_ALL); VIEW_ALL kept so existing viewers are not locked out.
    const canExport = hasAnyPermission([
        perm(ENTITY.REPORT_ABSENTEEISM, OP.EXPORT),
        perm(ENTITY.REPORT_ABSENTEEISM, OP.VIEW_ALL),
        perm(ENTITY.ATTENDANCE, OP.VIEW_ALL),
    ]);

    const [branches, setBranches] = useState<any[]>([]);
    const [divisions, setDivisions] = useState<any[]>([]);
    const [departments, setDepartments] = useState<any[]>([]);
    const [designations, setDesignations] = useState<any[]>([]);
    const [categories, setCategories] = useState<any[]>([]);
    const [shifts, setShifts] = useState<any[]>([]);

    const [queryType, setQueryType] = useState<QueryType>('CONTINUOUS');
    const [selectedMonth, setSelectedMonth] = useState<Dayjs | null>(dayjs());
    const [threshold, setThreshold] = useState<number>(3);
    const [selectedBranch, setSelectedBranch] = useState<number | null>(null);
    const [selectedDivision, setSelectedDivision] = useState<number | null>(null);
    const [selectedDept, setSelectedDept] = useState<number | null>(null);
    const [selectedDesignation, setSelectedDesignation] = useState<number | null>(null);
    const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
    const [selectedShift, setSelectedShift] = useState<number | null>(null);
    const [searchTerm, setSearchTerm] = useState('');
    const searchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const [currentPage, setCurrentPage] = useState<number>(1);
    const [pageSize, setPageSize] = useState<number>(10);
    const [appliedFilters, setAppliedFilters] = useState<{ queryType: QueryType; from: Dayjs; to: Dayjs; threshold: number } | null>(null);
    const [selectedReportType, setSelectedReportType] = useState<ReportGroupType>('overall');
    const [exportingPdf, setExportingPdf] = useState<boolean>(false);
    const [data, setData] = useState<AbsenteeismRecord[]>([]);
    const [totalRecords, setTotalRecords] = useState<number>(0);
    const [loading, setLoading] = useState(false);
    const [hasSearched, setHasSearched] = useState(false);

    const [isModalVisible, setIsModalVisible] = useState(false);
    const [selectedRecord, setSelectedRecord] = useState<AbsenteeismRecord | null>(null);

    useEffect(() => {
        (async () => {
            try {
                const [branchRes, divRes, deptRes, desgRes, catRes, shiftRes] = await Promise.all([
                    superAdmin.getActiveBranches(),
                    superAdmin.getCommonLookups('DIV'),
                    superAdmin.getCommonLookups('DEPT'),
                    superAdmin.getCommonLookups('DESG'),
                    superAdmin.getAllCategories(),
                    superAdmin.getAllShifts(),
                ]);
                setBranches((branchRes?.data?.result || branchRes?.data || branchRes || []).map((b: any) => ({ id: b.branchId ?? b.id, name: b.branchName ?? b.name })));
                setDivisions((divRes?.data?.result || divRes?.data || divRes || []).map((x: any) => ({ id: x.lookupId ?? x.id, name: x.lookupValue ?? x.name })));
                setDepartments((deptRes?.data?.result || deptRes?.data || deptRes || []).map((x: any) => ({ id: x.lookupId ?? x.id, name: x.lookupValue ?? x.name })));
                setDesignations((desgRes?.data?.result || desgRes?.data || desgRes || []).map((x: any) => ({ id: x.lookupId ?? x.id, name: x.lookupValue ?? x.name })));
                setCategories((catRes?.data?.content || catRes?.data || catRes || []).map((c: any) => ({ id: c.categoryId ?? c.id, name: c.categoryName ?? c.name })));
                setShifts((shiftRes?.data?.result || shiftRes?.data?.content || shiftRes?.data || shiftRes?.content || shiftRes || []).map((s: any) => ({ id: s.shiftId ?? s.id, name: s.shiftName ?? s.name })));
            } catch (_) {}
        })();
    }, []);



    /** Pure data-fetcher: does NOT validate — call only after handleApply has passed. */
    const fetchReportData = async (page: number, size: number, searchOverride?: string) => {
        if (!appliedFilters) return; // Guard: never call before a successful Apply
        setLoading(true);
        const effectiveSearch = searchOverride !== undefined ? searchOverride : searchTerm;
        try {
            const result = await superAdmin.getAbsenteeismReport({
                queryType: appliedFilters.queryType,
                startDate: appliedFilters.from.format('YYYY-MM-DD'),
                endDate:   appliedFilters.to.format('YYYY-MM-DD'),
                threshold: (appliedFilters.queryType === 'CONTINUOUS' || appliedFilters.queryType === 'TOTAL_IN_PERIOD') ? appliedFilters.threshold : undefined,
                branchId:      selectedBranch      ?? undefined,
                divisionId:    selectedDivision    ?? undefined,
                departmentId:  selectedDept        ?? undefined,
                designationId: selectedDesignation ?? undefined,
                categoryId:    selectedCategory    ?? undefined,
                shiftId:       selectedShift       ?? undefined,
                searchTerm:    effectiveSearch || undefined,
                page: page - 1,
                size: size
            });
            if (result && result.content !== undefined) {
                setData(result.content);
                setTotalRecords(result.totalElements || result.content.length);
            } else {
                const arr = Array.isArray(result) ? result : [];
                setData(arr);
                setTotalRecords(arr.length);
            }
        } catch (err: any) {
            toastService.error(typeof err === 'string' ? err : 'Failed to fetch report data');
            setData([]);
            setTotalRecords(0);
        } finally {
            setLoading(false);
        }
    };

    const handleApply = async () => {
        if (!selectedMonth) { toastService.error('Please select a month'); return; }
        if ((queryType === 'CONTINUOUS' || queryType === 'TOTAL_IN_PERIOD') && (!threshold || threshold < 1)) {
            toastService.error('Please enter a valid minimum days value');
            return;
        }
        if (!selectedBranch) {
            toastService.error('Please select a Branch');
            return;
        }
        if (!selectedCategory) {
            toastService.error('Please select a Salary Category');
            return;
        }
        const from = selectedMonth.startOf('month');
        const to = selectedMonth.endOf('month');
        const filters = { queryType, from, to, threshold };
        setAppliedFilters(filters);
        setCurrentPage(1);
        setHasSearched(true);
        setLoading(true);
        try {
            const result = await superAdmin.getAbsenteeismReport({
                queryType,
                startDate: from.format('YYYY-MM-DD'),
                endDate:   to.format('YYYY-MM-DD'),
                threshold: (queryType === 'CONTINUOUS' || queryType === 'TOTAL_IN_PERIOD') ? threshold : undefined,
                branchId:      selectedBranch      ?? undefined,
                divisionId:    selectedDivision    ?? undefined,
                departmentId:  selectedDept        ?? undefined,
                designationId: selectedDesignation ?? undefined,
                categoryId:    selectedCategory    ?? undefined,
                shiftId:       selectedShift       ?? undefined,
                searchTerm:    searchTerm || undefined,
                page: 0,
                size: pageSize
            });
            if (result && result.content !== undefined) {
                setData(result.content);
                setTotalRecords(result.totalElements || result.content.length);
            } else {
                const arr = Array.isArray(result) ? result : [];
                setData(arr);
                setTotalRecords(arr.length);
            }
        } catch (err: any) {
            toastService.error(typeof err === 'string' ? err : 'Failed to fetch report data');
            setData([]);
            setTotalRecords(0);
        } finally {
            setLoading(false);
        }
    };


    const handleReset = () => {
        setQueryType('CONTINUOUS');
        setSelectedMonth(dayjs());
        setThreshold(3);
        setSelectedBranch(null); setSelectedDivision(null); setSelectedDept(null);
        setSelectedDesignation(null); setSelectedCategory(null); setSelectedShift(null); setSearchTerm('');
        setCurrentPage(1); setPageSize(10); setTotalRecords(0);
        setData([]); setAppliedFilters(null); setHasSearched(false);
    };

    const handleDownload = async () => {
        if (!data || data.length === 0 || !appliedFilters) {
            toastService.warning('No data available to download.');
            return;
        }

        setExportingPdf(true);
        try {
            // Call the backend endpoint to generate the PDF
            const pdfBlob = await superAdmin.exportAbsenteeismReportPdf({
                queryType: appliedFilters.queryType,
                startDate: appliedFilters.from.format('YYYY-MM-DD'),
                endDate:   appliedFilters.to.format('YYYY-MM-DD'),
                threshold: (appliedFilters.queryType === 'CONTINUOUS' || appliedFilters.queryType === 'TOTAL_IN_PERIOD') ? appliedFilters.threshold : undefined,
                branchId:      selectedBranch      ?? undefined,
                divisionId:    selectedDivision    ?? undefined,
                departmentId:  selectedDept        ?? undefined,
                designationId: selectedDesignation ?? undefined,
                categoryId:    selectedCategory    ?? undefined,
                shiftId:       selectedShift       ?? undefined,
                groupType:     selectedReportType
            });

            const queryLabel = getQueryTypeLabel(appliedFilters.queryType);
            const monthYear = appliedFilters.from.format('MMMM-YYYY');
            const fileName = `${queryLabel.replace(/\s+/g, '_')}_${selectedReportType}_${monthYear}.pdf`;

            // Trigger the download
            const url = window.URL.createObjectURL(new Blob([pdfBlob]));
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', fileName);
            document.body.appendChild(link);
            link.click();
            
            // Clean up
            link.parentNode?.removeChild(link);
            window.URL.revokeObjectURL(url);

            toastService.success('Report downloaded successfully!');
        } catch (error) {
            console.error('Failed to generate PDF:', error);
            toastService.error('Failed to generate report PDF');
        } finally {
            setExportingPdf(false);
        }
    };

    const columns = [
        { 
            title: 'EMP ID', 
            dataIndex: 'empNo', 
            key: 'empNo', 
            width: 100,
        },
        { 
            title: 'NAME', 
            dataIndex: 'empName', 
            key: 'empName', 
            width: 220,
            ellipsis: true,
        },
        { 
            title: 'SALARY CATEGORY', 
            dataIndex: 'categoryName', 
            key: 'categoryName', 
            width: 160, 
            render: (v: string) => v || '-' 
        },
        { 
            title: 'DEPARTMENT', 
            dataIndex: 'departmentName', 
            key: 'departmentName', 
            width: 140, 
            render: (v: string) => v || '-' 
        },
        { 
            title: 'DIVISION', 
            dataIndex: 'divisionName', 
            key: 'divisionName', 
            width: 130, 
            render: (v: string) => v || '-' 
        },
        { 
            title: 'DESIGNATION', 
            dataIndex: 'designationName', 
            key: 'designationName', 
            width: 140, 
            render: (v: string) => v || '-' 
        },
        {
            title: queryType === 'CONTINUOUS' || queryType === 'TOTAL_IN_PERIOD' ? 'TOTAL ABSENT DAYS' : 'TOTAL OCCURRENCES',
            dataIndex: 'totalAbsentDays',
            key: 'totalAbsentDays',
            width: 180,
            align: 'center' as const,
            sorter: (a: AbsenteeismRecord, b: AbsenteeismRecord) => a.totalAbsentDays - b.totalAbsentDays,
            render: (count: number) => (
                <Tag color="red" style={{ fontWeight: 600, fontSize: 13, borderRadius: 4 }}>
                    <WarningOutlined style={{ marginRight: 4 }} />{count} {getUnitLabel(queryType, count)}
                </Tag>
            ),
        },
        {
            title: queryType === 'CONTINUOUS' || queryType === 'TOTAL_IN_PERIOD' ? 'ABSENT DATES' : 'EXCEPTION DATES',
            dataIndex: 'absentDates', 
            key: 'absentDates',
            align: 'center' as const,
            width: 140,
            render: (dates: string[], record: AbsenteeismRecord) => (
                <Button 
                    type="link" 
                    icon={<EyeOutlined />} 
                    onClick={() => { setSelectedRecord(record); setIsModalVisible(true); }}
                >
                    View Dates
                </Button>
            ),
        },
    ];

    return (
        <div className="absenteeism-container">
            <Row gutter={[16, 16]} align="middle" style={{ marginBottom: 24 }}>
                <Col span={24}>
                    {isMobile ? (
                        <Flex vertical gap="middle">
<Flex align="center" gap="large">
                                <span
                                    onClick={() => navigate(-1)}
                                    style={{ cursor: "pointer", color: "black", display: "flex", alignItems: "center", gap: "8px", fontSize: "16px", fontWeight: 500 }}
                                >
                                    <ArrowLeftOutlined /> Back
                                </span>
                                <div>
                                    <Title level={3} style={{ margin: 0 }}>Absenteeism Report</Title>
                                    <Breadcrumb style={{ marginTop: 4 }} items={[
                                        { title: <HomeOutlined />, onClick: () => navigate('/') },
                                        { title: 'Reports', onClick: () => navigate('/reports') },
                                        { title: 'Absenteeism Report' },
                                    ]} />
                                </div>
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
                                    <Title level={2} style={{ margin: 0 }}>Attendance & Exception Report</Title>
                                    <Breadcrumb style={{ marginTop: 4 }} items={[
                                        { title: <HomeOutlined />, onClick: () => navigate('/') },
                                        { title: 'Reports', onClick: () => navigate('/reports') },
                                        { title: 'Attendance & Exception Report' },
                                    ]} />
                                </div>
                            </Flex>
                            {hasSearched && (
                                <Flex gap="small" align="center">
                                    <Select
                                        value={selectedReportType}
                                        onChange={(val: ReportGroupType) => setSelectedReportType(val)}
                                        style={{ width: 250 }}
                                        options={[
                                            { value: 'overall', label: 'Overall' },
                                            { value: 'division_dept', label: 'Group by Division & Department' },
                                            { value: 'category', label: 'Group by Salary Category' },
                                            { value: 'shift', label: 'Group by Shift' }
                                        ]}
                                    />
                                    <Button
                                        type="primary"
                                        ghost
                                        icon={<FilePdfOutlined />}
                                        onClick={handleDownload}
                                        loading={exportingPdf}
                                        disabled={!canExport}
                                    >
                                        Export PDF
                                    </Button>
                                </Flex>
                            )}
                        </Flex>
                    )}
                </Col>
            </Row>

            <Card className="absenteeism-filter-card" style={{ marginBottom: 24 }}>
                <Form layout="vertical">
                    <Row gutter={[16, 16]} align="bottom">
                        {/* Row 1: Core Parameters & Primary Scope */}
                        <Col xs={24} sm={12} md={8} lg={6}>
                            <Form.Item label="Query Type" required style={{ marginBottom: 0 }}>
                                <Select value={queryType} onChange={setQueryType} style={{ width: '100%' }}
                                    options={[
                                        { value: 'CONTINUOUS', label: 'Continuous Absence' },
                                        { value: 'TOTAL_IN_PERIOD', label: 'Total Absent in Period' },
                                        { value: 'LATE_IN', label: 'Late In' },
                                        { value: 'EARLY_OUT', label: 'Early Out' },
                                        { value: 'LATE_OUT', label: 'Late Out' },
                                        { value: 'EARLY_IN', label: 'Early In' },
                                    ]}
                                />
                            </Form.Item>
                        </Col>
                        <Col xs={24} sm={12} md={8} lg={6}>
                            <Form.Item label={queryType === 'CONTINUOUS' ? 'Month (check within)' : 'Month'} required style={{ marginBottom: 0 }}>
                                <DatePicker picker="month" value={selectedMonth} onChange={(val) => setSelectedMonth(val)}
                                    style={{ width: '100%' }} allowClear={false} disabledDate={(d) => d.isAfter(dayjs())} />
                            </Form.Item>
                        </Col>
                        {(queryType === 'CONTINUOUS' || queryType === 'TOTAL_IN_PERIOD') && (
                            <Col xs={24} sm={12} md={8} lg={6}>
                                <Form.Item label={queryType === 'CONTINUOUS' ? "Min Consecutive Days" : "Min Absent Days"} required style={{ marginBottom: 0 }}>
                                    <InputNumber min={1} max={365} value={threshold} onChange={(v) => setThreshold(v ?? 3)}
                                        style={{ width: '100%' }} placeholder="e.g. 3"
                                        prefix={<CalendarOutlined style={{ color: '#bfbfbf' }} />} />
                                </Form.Item>
                            </Col>
                        )}
                        <Col xs={24} sm={12} md={8} lg={6}>
                            <Form.Item label="Branch" required style={{ marginBottom: 0 }}>
                                <Select placeholder="Select Branch" allowClear showSearch optionFilterProp="label"
                                    value={selectedBranch} onChange={setSelectedBranch} style={{ width: '100%' }}
                                    options={branches.map(b => ({ value: b.id, label: b.name }))} />
                            </Form.Item>
                        </Col>
                        <Col xs={24} sm={12} md={8} lg={6}>
                            <Form.Item label="Division" style={{ marginBottom: 0 }}>
                                <Select placeholder="All Divisions" allowClear showSearch optionFilterProp="label"
                                    value={selectedDivision} onChange={(v) => { setSelectedDivision(v); setSelectedDept(null); }} style={{ width: '100%' }}
                                    options={divisions.map(d => ({ value: d.id, label: d.name }))} />
                            </Form.Item>
                        </Col>

                        {/* Row 2: Category, Department, Designation & Shift */}
                        <Col xs={24} sm={12} md={8} lg={6}>
                            <Form.Item label="Salary Category" required style={{ marginBottom: 0 }}>
                                <Select placeholder="Select Category" allowClear showSearch optionFilterProp="label"
                                    value={selectedCategory} onChange={setSelectedCategory} style={{ width: '100%' }}
                                    options={categories.map(c => ({ value: c.id, label: c.name }))} />
                            </Form.Item>
                        </Col>
                        <Col xs={24} sm={12} md={8} lg={6}>
                            <Form.Item label="Department" style={{ marginBottom: 0 }}>
                                <Select placeholder="All Departments" allowClear showSearch optionFilterProp="label"
                                    value={selectedDept} onChange={setSelectedDept} style={{ width: '100%' }}
                                    options={departments.map(d => ({ value: d.id, label: d.name }))} />
                            </Form.Item>
                        </Col>
                        <Col xs={24} sm={12} md={8} lg={6}>
                            <Form.Item label="Designation" style={{ marginBottom: 0 }}>
                                <Select placeholder="All Designations" allowClear showSearch optionFilterProp="label"
                                    value={selectedDesignation} onChange={setSelectedDesignation} style={{ width: '100%' }}
                                    options={designations.map(d => ({ value: d.id, label: d.name }))} />
                            </Form.Item>
                        </Col>
                        <Col xs={24} sm={12} md={8} lg={6}>
                            <Form.Item label="Shift" style={{ marginBottom: 0 }}>
                                <Select placeholder="All Shifts" allowClear showSearch optionFilterProp="label"
                                    value={selectedShift} onChange={setSelectedShift} style={{ width: '100%' }}
                                    options={shifts.map(s => ({ value: s.id, label: s.name }))} />
                            </Form.Item>
                        </Col>

                        {/* Row 3: Search Employee & Actions */}
                        <Col xs={24} sm={12} md={queryType === 'CONTINUOUS' ? 8 : 12} lg={queryType === 'CONTINUOUS' ? 12 : 8}>
                            <Form.Item label="Search Employee" style={{ marginBottom: 0 }}>
                                <Input 
                                    style={{ height: 32 }}
                                    value={searchTerm} 
                                    onChange={(e) => { 
                                        const val = e.target.value;
                                        setSearchTerm(val);
                                        setCurrentPage(1);
                                        // Debounce backend search: wait 500ms after user stops typing
                                        if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
                                        if (hasSearched) {
                                            searchDebounceRef.current = setTimeout(() => {
                                                // Pass val directly to avoid stale React state closure
                                                fetchReportData(1, pageSize, val);
                                            }, 500);
                                        }
                                    }}
                                    placeholder="Search by name or ID..." prefix={<SearchOutlined style={{ color: '#bfbfbf' }} />} allowClear />
                            </Form.Item>
                        </Col>
                        <Col xs={24} sm={12} md={queryType === 'CONTINUOUS' ? 8 : 12} lg={6}>
                            <Form.Item label=" " style={{ marginBottom: 0 }}>
                                <Space size="middle">
                                    <Button type="primary" icon={<SearchOutlined />} onClick={handleApply} loading={loading}>
                                        Apply
                                    </Button>
                                    <Button icon={<ReloadOutlined />} onClick={handleReset}>
                                        Reset
                                    </Button>
                                </Space>
                            </Form.Item>
                        </Col>
                    </Row>
                </Form>
            </Card>

            {loading ? (
                <div className="absenteeism-loading"><Spin size="large" /></div>
            ) : !hasSearched ? (
                <Card>
                    <Empty image={Empty.PRESENTED_IMAGE_SIMPLE}
                        description={<span>Select <strong>Branch</strong> and <strong>Salary Category</strong>, specify the <strong>Period</strong>, then click <strong>Apply</strong>.</span>} />
                </Card>
            ) : (
                <Card>
                    <Flex justify="space-between" align="center" style={{ marginBottom: 16 }} wrap="wrap" gap="small">
                        <Space>
                            <Text strong style={{ fontSize: 15 }}>Results</Text>
                            <Tag color={totalRecords > 0 ? 'red' : 'green'}>{totalRecords} employee{totalRecords !== 1 ? 's' : ''}</Tag>
                        </Space>
                        {isMobile && (
                            <Flex gap="small" align="center" wrap="wrap">
                                <Select
                                    size="small"
                                    value={selectedReportType}
                                    onChange={(val: ReportGroupType) => setSelectedReportType(val)}
                                    style={{ width: 190 }}
                                    options={[
                                        { value: 'overall', label: 'Overall' },
                                        { value: 'division_dept', label: 'Group by Div & Dept' },
                                        { value: 'category', label: 'Group by Salary Cat' },
                                        { value: 'shift', label: 'Group by Shift' }
                                    ]}
                                />
                                <Button size="small" type="primary" ghost icon={<FilePdfOutlined />} onClick={handleDownload} loading={exportingPdf} disabled={!canExport}>
                                    Export PDF
                                </Button>
                            </Flex>
                        )}
                    </Flex>
                    <Table 
                        columns={columns} 
                        dataSource={data} 
                        rowKey="empNo" 
                        size="middle" 
                        scroll={{ x: 1220 }}
                        className="absenteeism-table"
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
                            },
                            showTotal: (total, range) => `${range[0]}-${range[1]} of ${total} employees`,
                        }}
                        locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No employees match the selected criteria." /> }}
                    />
                </Card>
            )}

            <Modal
                title={
                    <Space>
                        <CalendarOutlined />
                        {queryType === 'CONTINUOUS' || queryType === 'TOTAL_IN_PERIOD' ? 'Absent Dates' : 'Exception Dates'}
                        {selectedRecord && <Text type="secondary" style={{ fontSize: 14 }}>- {selectedRecord.empName}</Text>}
                    </Space>
                }
                open={isModalVisible}
                onCancel={() => { setIsModalVisible(false); setSelectedRecord(null); }}
                footer={null}
                width={400}
            >
                {selectedRecord && (
                    <div className="absent-dates-cell" style={{ marginTop: 16 }}>
                        {selectedRecord.absentDates.map(d => (
                            <Tag key={d} color="volcano" className="absent-date-tag" style={{ marginBottom: 8, padding: '4px 8px', fontSize: 13 }}>
                                {dayjs(d).format('DD MMM YYYY')}
                            </Tag>
                        ))}
                    </div>
                )}
            </Modal>
        </div>
    );
};

export default AbsenteeismReport;

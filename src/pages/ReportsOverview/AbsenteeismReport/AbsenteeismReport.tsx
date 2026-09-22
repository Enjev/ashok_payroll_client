import React, { useState, useEffect, useMemo } from 'react';
import {
    Row, Col, Card, Table, Button, DatePicker, Select, Input,
    Typography, Space, Tag, Breadcrumb, Flex, Tooltip, Grid,
    InputNumber, Form, Divider, Spin, Empty, Modal
} from 'antd';
import {
    SearchOutlined, ReloadOutlined, HomeOutlined,
    ArrowLeftOutlined, DownloadOutlined, WarningOutlined, CalendarOutlined, EyeOutlined, FilePdfOutlined
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import dayjs, { Dayjs } from 'dayjs';
import { superAdmin } from '../../../services/api.services';
import toastService from '../../../utils/toastService';
import { usePageTitle } from '../../../hooks/usePageTitle';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import './AbsenteeismReport.css';

const { Title, Text } = Typography;
const { RangePicker } = DatePicker;
const { Option } = Select;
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

    const [branches, setBranches] = useState<any[]>([]);
    const [divisions, setDivisions] = useState<any[]>([]);
    const [departments, setDepartments] = useState<any[]>([]);
    const [designations, setDesignations] = useState<any[]>([]);
    const [categories, setCategories] = useState<any[]>([]);
    const [shifts, setShifts] = useState<any[]>([]);

    const [queryType, setQueryType] = useState<QueryType>('CONTINUOUS');
    const [dateRange, setDateRange] = useState<[Dayjs, Dayjs]>([dayjs().subtract(30, 'day'), dayjs()]);
    const [threshold, setThreshold] = useState<number>(3);
    const [selectedBranch, setSelectedBranch] = useState<number | null>(null);
    const [selectedDivision, setSelectedDivision] = useState<number | null>(null);
    const [selectedDept, setSelectedDept] = useState<number | null>(null);
    const [selectedDesignation, setSelectedDesignation] = useState<number | null>(null);
    const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
    const [selectedShift, setSelectedShift] = useState<number | null>(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [currentPage, setCurrentPage] = useState<number>(1);
    const [pageSize, setPageSize] = useState<number>(10);
    const [appliedFilters, setAppliedFilters] = useState<{ queryType: QueryType; from: Dayjs; to: Dayjs; threshold: number } | null>(null);
    const [selectedReportType, setSelectedReportType] = useState<ReportGroupType>('overall');
    const [exportingPdf, setExportingPdf] = useState<boolean>(false);
    const [data, setData] = useState<AbsenteeismRecord[]>([]);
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

    const displayedData = useMemo(() => {
        if (!searchTerm.trim()) return data;
        const q = searchTerm.trim().toLowerCase();
        return data.filter(r => r.empNo.toLowerCase().includes(q) || r.empName.toLowerCase().includes(q));
    }, [data, searchTerm]);

    const handleApply = async () => {
        if (!dateRange[0] || !dateRange[1]) { toastService.error('Please select a date range'); return; }
        if (queryType === 'CONTINUOUS' && (!threshold || threshold < 1)) {
            toastService.error('Please enter a valid minimum consecutive days value');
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
        setLoading(true);
        setHasSearched(true);
        setCurrentPage(1);
        setAppliedFilters({ queryType, from: dateRange[0], to: dateRange[1], threshold });

        try {
            const result = await superAdmin.getAbsenteeismReport({
                queryType,
                startDate: dateRange[0].format('YYYY-MM-DD'),
                endDate:   dateRange[1].format('YYYY-MM-DD'),
                threshold: queryType === 'CONTINUOUS' ? threshold : undefined,
                branchId:      selectedBranch      ?? undefined,
                divisionId:    selectedDivision    ?? undefined,
                departmentId:  selectedDept        ?? undefined,
                designationId: selectedDesignation ?? undefined,
                categoryId:    selectedCategory    ?? undefined,
                shiftId:       selectedShift       ?? undefined,
            });
            setData(Array.isArray(result) ? result : []);
        } catch (err: any) {
            toastService.error(typeof err === 'string' ? err : 'Failed to fetch report data');
            setData([]);
        } finally {
            setLoading(false);
        }
    };


    const handleReset = () => {
        setQueryType('CONTINUOUS');
        setDateRange([dayjs().subtract(30, 'day'), dayjs()]);
        setThreshold(3);
        setSelectedBranch(null); setSelectedDivision(null); setSelectedDept(null);
        setSelectedDesignation(null); setSelectedCategory(null); setSelectedShift(null); setSearchTerm('');
        setCurrentPage(1); setPageSize(10);
        setData([]); setAppliedFilters(null); setHasSearched(false);
    };

    const handleDownload = () => {
        if (!data || data.length === 0 || !appliedFilters) {
            toastService.warning('No data available to download.');
            return;
        }

        setExportingPdf(true);
        try {
            const doc = new jsPDF('landscape', 'pt', 'a4');
            const pageWidth = doc.internal.pageSize.getWidth();
            const pageHeight = doc.internal.pageSize.getHeight();
            const monthYear = appliedFilters.from.format('MMMM-YYYY');
            const isAbsentQuery = appliedFilters.queryType === 'CONTINUOUS' || appliedFilters.queryType === 'TOTAL_IN_PERIOD';
            const queryLabel = getQueryTypeLabel(appliedFilters.queryType);

            // Grouping and sorting logic
            let dataToProcess = [...data];
            if (selectedReportType === 'category') {
                dataToProcess.sort((a, b) => (a.categoryName || "").localeCompare(b.categoryName || ""));
            }

            const groupedData = dataToProcess.reduce((acc, curr) => {
                let groupKey = "All Employees";
                if (selectedReportType === 'division_dept') {
                    const div = curr.divisionName || "Unknown Division";
                    const dept = curr.departmentName || "Unknown Department";
                    groupKey = `${div} - ${dept}`;
                } else if (selectedReportType === 'shift') {
                    groupKey = curr.shiftName || "Unknown Shift";
                }

                if (!acc[groupKey]) {
                    acc[groupKey] = [];
                }
                acc[groupKey].push(curr);
                return acc;
            }, {} as Record<string, AbsenteeismRecord[]>);

            // Header Banner
            doc.setFontSize(16);
            doc.setFont('helvetica', 'bold');
            doc.setTextColor(24, 43, 73);
            doc.text('ASHOK TEXTILE MILLS PVT LTD', pageWidth / 2, 35, { align: 'center' });
            
            doc.setFontSize(11);
            doc.setFont('helvetica', 'normal');
            doc.setTextColor(71, 85, 105);
            doc.text(
                `${queryLabel} Report for the period of ${appliedFilters.from.format('DD MMM YYYY')} to ${appliedFilters.to.format('DD MMM YYYY')}`,
                pageWidth / 2,
                52,
                { align: 'center' }
            );

            // Generate Dates
            const totalDays = appliedFilters.to.diff(appliedFilters.from, 'day') + 1;
            const dates: Dayjs[] = [];
            for (let i = 0; i < totalDays && i <= 31; i++) {
                dates.push(appliedFilters.from.add(i, 'day'));
            }

            const tableColumn = [
                'E.No',
                'Employee Name',
                'Category',
                ...dates.map(d => d.format('DD')),
                isAbsentQuery ? 'Total Abs.' : 'Occurrences',
                'Dept'
            ];

            let currentY = 70;

            Object.entries(groupedData).forEach(([groupName, groupRecords], index) => {
                if (index > 0) {
                    currentY += 18;
                    if (currentY > pageHeight - 60) {
                        doc.addPage();
                        currentY = 40;
                    }
                }

                doc.setFontSize(10);
                doc.setTextColor(24, 43, 73);
                doc.setFont('helvetica', 'bold');

                let labelPrefix = '';
                if (selectedReportType === 'division_dept') labelPrefix = 'Division & Dept: ';
                else if (selectedReportType === 'shift') labelPrefix = 'Shift: ';

                if (selectedReportType === 'overall') {
                    doc.text('Overall Report', 30, currentY);
                } else if (selectedReportType === 'category') {
                    doc.text('Ordered by Salary Category', 30, currentY);
                } else {
                    doc.text(`${labelPrefix}${groupName}`, 30, currentY);
                }
                currentY += 6;

                const tableRows = groupRecords.map(emp => {
                    const rowData: any[] = [
                        emp.empNo,
                        emp.empName,
                        emp.categoryName || '-',
                    ];
                    
                    dates.forEach(d => {
                        const dateStr = d.format('YYYY-MM-DD');
                        if (emp.absentDates.includes(dateStr)) {
                            rowData.push({ content: isAbsentQuery ? 'A' : '!', styles: { textColor: [220, 38, 38], fontStyle: 'bold' } });
                        } else if (d.day() === 0) {
                            rowData.push({ content: 'WO', styles: { textColor: [156, 163, 175] } });
                        } else {
                            rowData.push({ content: 'X', styles: { textColor: [107, 114, 128] } });
                        }
                    });

                    rowData.push(
                        { content: emp.totalAbsentDays.toString(), styles: { fontStyle: 'bold' } },
                        emp.departmentName || '-'
                    );
                    return rowData;
                });

                autoTable(doc, {
                    head: [tableColumn],
                    body: tableRows,
                    startY: currentY,
                    theme: 'grid',
                    margin: { left: 30, right: 30 },
                    styles: {
                        fontSize: 7.5,
                        cellPadding: 2.5,
                        halign: 'center',
                        valign: 'middle'
                    },
                    headStyles: {
                        fillColor: [41, 128, 185],
                        textColor: [255, 255, 255],
                        fontStyle: 'bold',
                        halign: 'center'
                    },
                    columnStyles: {
                        0: { halign: 'left', fontStyle: 'bold', cellWidth: 40 },
                        1: { halign: 'left', cellWidth: 80 },
                        2: { halign: 'left', cellWidth: 55 },
                        [tableColumn.length - 1]: { halign: 'left' }
                    },
                    alternateRowStyles: {
                        fillColor: [249, 250, 251]
                    },
                    didDrawPage: (hookData) => {
                        currentY = hookData.cursor ? hookData.cursor.y : currentY;
                    }
                });
            });

            // Signatures Section - anchored near the bottom with ample signing space
            if (currentY > pageHeight - 110) {
                doc.addPage();
                currentY = 50;
            }

            const sigLineY = Math.max(currentY + 50, pageHeight - 85);
            const sigTextY = sigLineY + 16;

            doc.setFontSize(10);
            doc.setTextColor(24, 43, 73);
            doc.setFont('helvetica', 'bold');
            doc.setDrawColor(120, 140, 160);
            doc.setLineWidth(0.75);

            // Supervisor (Left) - centered around 100pt
            doc.line(40, sigLineY, 160, sigLineY);
            doc.text('Supervisor', 100, sigTextY, { align: 'center' });

            // Manager (Center) - centered around pageWidth / 2
            doc.line(pageWidth / 2 - 60, sigLineY, pageWidth / 2 + 60, sigLineY);
            doc.text('Manager', pageWidth / 2, sigTextY, { align: 'center' });

            // General Manager (Right) - centered around pageWidth - 100pt
            doc.line(pageWidth - 160, sigLineY, pageWidth - 40, sigLineY);
            doc.text('General Manager', pageWidth - 100, sigTextY, { align: 'center' });

            // Footer Page Numbers
            const pageCount = (doc as any).internal.getNumberOfPages();
            for (let i = 1; i <= pageCount; i++) {
                doc.setPage(i);
                doc.setFontSize(8);
                doc.setTextColor(150);
                doc.text(
                    `Page ${i} of ${pageCount}`,
                    pageWidth / 2,
                    pageHeight - 15,
                    { align: 'center' }
                );
            }

            const fileName = `${queryLabel.replace(/\s+/g, '_')}_${selectedReportType}_${monthYear}.pdf`;
            doc.save(fileName);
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
            render: (_: any, r: any) => r.categoryName || r.salaryCategoryName || '-' 
        },
        { 
            title: 'DIVISION', 
            dataIndex: 'divisionName', 
            key: 'divisionName', 
            width: 130, 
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
                            <span onClick={() => navigate('/reports')} className="absenteeism-back-link"><ArrowLeftOutlined /> Back</span>
                            <div>
                                <Title level={3} style={{ margin: 0 }}>Attendance & Exception Report</Title>
                                <Breadcrumb style={{ marginTop: 4 }} items={[
                                    { title: <HomeOutlined />, onClick: () => navigate('/') },
                                    { title: 'Reports', onClick: () => navigate('/reports') },
                                    { title: 'Attendance & Exception Report' },
                                ]} />
                            </div>
                        </Flex>
                    ) : (
                        <Flex justify="space-between" align="center" wrap="wrap" gap="middle">
                            <Flex align="center" gap="large">
                                <span onClick={() => navigate('/reports')} className="absenteeism-back-link-desktop"><ArrowLeftOutlined /> Back</span>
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
                                            { value: 'category', label: 'Order by Salary Category' },
                                            { value: 'shift', label: 'Group by Shift' }
                                        ]}
                                    />
                                    <Button
                                        type="primary"
                                        ghost
                                        icon={<FilePdfOutlined />}
                                        onClick={handleDownload}
                                        loading={exportingPdf}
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
                                <Select value={queryType} onChange={setQueryType} style={{ width: '100%' }}>
                                    <Option value="CONTINUOUS">Continuous Absence</Option>
                                    <Option value="TOTAL_IN_PERIOD">Total Absent in Period</Option>
                                    <Option value="LATE_IN">Late In</Option>
                                    <Option value="EARLY_OUT">Early Out</Option>
                                    <Option value="LATE_OUT">Late Out</Option>
                                    <Option value="EARLY_IN">Early In</Option>
                                </Select>
                            </Form.Item>
                        </Col>
                        <Col xs={24} sm={12} md={8} lg={6}>
                            <Form.Item label={queryType === 'CONTINUOUS' ? 'Period (check within)' : 'Period'} required style={{ marginBottom: 0 }}>
                                <RangePicker value={dateRange} onChange={(vals) => vals && setDateRange([vals[0]!, vals[1]!])}
                                    style={{ width: '100%' }} allowClear={false} disabledDate={(d) => d.isAfter(dayjs())} />
                            </Form.Item>
                        </Col>
                        {queryType === 'CONTINUOUS' && (
                            <Col xs={24} sm={12} md={8} lg={6}>
                                <Form.Item label="Min Consecutive Days" required style={{ marginBottom: 0 }}>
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
                                <Input value={searchTerm} onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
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
                            <Tag color={displayedData.length > 0 ? 'red' : 'green'}>{displayedData.length} employee{displayedData.length !== 1 ? 's' : ''}</Tag>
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
                                        { value: 'category', label: 'Order by Salary Cat' },
                                        { value: 'shift', label: 'Group by Shift' }
                                    ]}
                                />
                                <Button size="small" type="primary" ghost icon={<FilePdfOutlined />} onClick={handleDownload} loading={exportingPdf}>
                                    Export PDF
                                </Button>
                            </Flex>
                        )}
                    </Flex>
                    <Table 
                        columns={columns} 
                        dataSource={displayedData} 
                        rowKey="empNo" 
                        size="middle" 
                        scroll={{ x: 1220 }}
                        className="absenteeism-table"
                        pagination={{
                            current: currentPage,
                            pageSize: pageSize,
                            total: displayedData.length,
                            showSizeChanger: true,
                            pageSizeOptions: ['10', '20', '50', '100'],
                            onChange: (page, size) => {
                                setCurrentPage(page);
                                if (size) setPageSize(size);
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

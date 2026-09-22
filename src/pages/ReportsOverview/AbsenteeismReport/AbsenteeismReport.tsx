import React, { useState, useEffect, useMemo } from 'react';
import {
    Row, Col, Card, Table, Button, DatePicker, Select, Input,
    Typography, Space, Tag, Breadcrumb, Flex, Tooltip, Grid,
    InputNumber, Form, Divider, Spin, Empty, Modal
} from 'antd';
import {
    SearchOutlined, ReloadOutlined, HomeOutlined,
    ArrowLeftOutlined, DownloadOutlined, WarningOutlined, CalendarOutlined, EyeOutlined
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

interface AbsenteeismRecord {
    empNo: string;
    empName: string;
    branchName: string;
    departmentName: string;
    divisionName: string;
    designationName: string;
    shiftName: string;
    totalAbsentDays: number;
    absentDates: string[];
    maxConsecutiveDays?: number;
}

function generateMockData(queryType: QueryType, threshold: number, from: Dayjs, to: Dayjs): AbsenteeismRecord[] {
    const seed: Omit<AbsenteeismRecord, 'totalAbsentDays' | 'absentDates' | 'maxConsecutiveDays'>[] = [
        { empNo: '10063', empName: 'Chandra Manivannan',    branchName: 'Head Office', divisionName: 'North', departmentName: 'Operations',  designationName: 'Operator',   shiftName: 'General Shift' },
        { empNo: '10115', empName: 'Aswath Nivash',         branchName: 'Head Office', divisionName: 'South', departmentName: 'Production',  designationName: 'Technician', shiftName: 'Morning Shift' },
        { empNo: '10159', empName: 'Praphakaran Thangavel', branchName: 'Branch B',    divisionName: 'North', departmentName: 'Maintenance', designationName: 'Helper',     shiftName: 'Night Shift' },
        { empNo: '10187', empName: 'Ramya M Prasath',       branchName: 'Head Office', divisionName: 'East',  departmentName: 'Admin',       designationName: 'Executive',  shiftName: 'General Shift' },
        { empNo: '12968', empName: 'Rajendra Bindhani',     branchName: 'Branch C',    divisionName: 'West',  departmentName: 'Quality',     designationName: 'Inspector',  shiftName: 'Morning Shift' },
        { empNo: '13145', empName: 'Soundharya Raja',       branchName: 'Head Office', divisionName: 'North', departmentName: 'Production',  designationName: 'Supervisor', shiftName: 'General Shift' },
        { empNo: 'ADMIN001', empName: 'Madhu Admin',        branchName: 'Head Office', divisionName: 'South', departmentName: 'HR',          designationName: 'Manager',    shiftName: 'General Shift' },
    ];
    const totalDays = to.diff(from, 'day') + 1;
    return seed.map((emp, idx) => {
        const exceptionDates: string[] = [];
        if (queryType === 'CONTINUOUS') {
            const streakLength = threshold + (idx % 4);
            const startOffset = idx % Math.max(1, totalDays - streakLength);
            for (let i = 0; i < streakLength && startOffset + i < totalDays; i++) {
                exceptionDates.push(from.add(startOffset + i, 'day').format('YYYY-MM-DD'));
            }
        } else {
            const count = threshold + (idx % 5);
            const offsets: number[] = [];
            for (let i = 0; i < Math.min(count, totalDays); i++) offsets.push((i * 3 + idx) % totalDays);
            Array.from(new Set(offsets)).sort((a, b) => a - b).forEach(off => {
                exceptionDates.push(from.add(off, 'day').format('YYYY-MM-DD'));
            });
        }
        return { ...emp, totalAbsentDays: exceptionDates.length, absentDates: exceptionDates, maxConsecutiveDays: queryType === 'CONTINUOUS' ? exceptionDates.length : undefined };
    }).filter(r => r.totalAbsentDays >= threshold);
}

const getQueryTypeLabel = (qt: QueryType) => {
    switch (qt) {
        case 'CONTINUOUS': return 'Continuous Absence';
        case 'TOTAL_IN_PERIOD': return 'Total Absent in Period';
        case 'LATE_IN': return 'Arrived Late (Late In)';
        case 'EARLY_OUT': return 'Left Early (Early Out)';
        case 'LATE_OUT': return 'Left Late (Late Out)';
        case 'EARLY_IN': return 'Arrived Early (Early In)';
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
    usePageTitle('Absenteeism Report');
    const navigate = useNavigate();
    const screens = useBreakpoint();
    const isMobile = !screens.md;

    const [branches, setBranches] = useState<any[]>([]);
    const [divisions, setDivisions] = useState<any[]>([]);
    const [departments, setDepartments] = useState<any[]>([]);
    const [designations, setDesignations] = useState<any[]>([]);
    const [categories, setCategories] = useState<any[]>([]);

    const [queryType, setQueryType] = useState<QueryType>('CONTINUOUS');
    const [dateRange, setDateRange] = useState<[Dayjs, Dayjs]>([dayjs().subtract(30, 'day'), dayjs()]);
    const [threshold, setThreshold] = useState<number>(3);
    const [selectedBranch, setSelectedBranch] = useState<number | null>(null);
    const [selectedDivision, setSelectedDivision] = useState<number | null>(null);
    const [selectedDept, setSelectedDept] = useState<number | null>(null);
    const [selectedDesignation, setSelectedDesignation] = useState<number | null>(null);
    const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [appliedFilters, setAppliedFilters] = useState<{ queryType: QueryType; from: Dayjs; to: Dayjs; threshold: number } | null>(null);
    const [data, setData] = useState<AbsenteeismRecord[]>([]);
    const [loading, setLoading] = useState(false);
    const [hasSearched, setHasSearched] = useState(false);

    const [isModalVisible, setIsModalVisible] = useState(false);
    const [selectedRecord, setSelectedRecord] = useState<AbsenteeismRecord | null>(null);

    useEffect(() => {
        (async () => {
            try {
                const [branchRes, divRes, deptRes, desgRes, catRes] = await Promise.all([
                    superAdmin.getActiveBranches(),
                    superAdmin.getCommonLookups('DIV'),
                    superAdmin.getCommonLookups('DEPT'),
                    superAdmin.getCommonLookups('DESG'),
                    superAdmin.getAllCategories(),
                ]);
                setBranches((branchRes?.data?.result || branchRes?.data || branchRes || []).map((b: any) => ({ id: b.branchId ?? b.id, name: b.branchName ?? b.name })));
                setDivisions((divRes?.data?.result || divRes?.data || divRes || []).map((x: any) => ({ id: x.lookupId ?? x.id, name: x.lookupValue ?? x.name })));
                setDepartments((deptRes?.data?.result || deptRes?.data || deptRes || []).map((x: any) => ({ id: x.lookupId ?? x.id, name: x.lookupValue ?? x.name })));
                setDesignations((desgRes?.data?.result || desgRes?.data || desgRes || []).map((x: any) => ({ id: x.lookupId ?? x.id, name: x.lookupValue ?? x.name })));
                setCategories((catRes?.data?.content || catRes?.data || catRes || []).map((c: any) => ({ id: c.categoryId ?? c.id, name: c.categoryName ?? c.name })));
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
        if (!threshold || threshold < 1) { toastService.error('Please enter a valid minimum absent days value'); return; }
        setLoading(true);
        setHasSearched(true);
        setAppliedFilters({ queryType, from: dateRange[0], to: dateRange[1], threshold });
        
        // Simulate network call
        await new Promise(r => setTimeout(r, 700));
        const effectiveThreshold = (queryType === 'CONTINUOUS') ? threshold : 1;
        setData(generateMockData(queryType, effectiveThreshold, dateRange[0], dateRange[1]));
        setLoading(false);
    };

    const handleReset = () => {
        setQueryType('CONTINUOUS');
        setDateRange([dayjs().subtract(30, 'day'), dayjs()]);
        setThreshold(3);
        setSelectedBranch(null); setSelectedDivision(null); setSelectedDept(null);
        setSelectedDesignation(null); setSelectedCategory(null); setSearchTerm('');
        setData([]); setAppliedFilters(null); setHasSearched(false);
    };

    const handleDownload = () => {
        if (!data || data.length === 0 || !appliedFilters) {
            toastService.warning('No data available to download.');
            return;
        }

        const doc = new jsPDF('landscape', 'pt', 'a4');
        const monthYear = appliedFilters.from.format('MMMM-YYYY');
        
        // Header
        doc.setFontSize(16);
        doc.setFont('helvetica', 'bold');
        doc.text('ASHOK TEXTILE MILLS PVT LTD', doc.internal.pageSize.getWidth() / 2, 40, { align: 'center' });
        
        doc.setFontSize(12);
        doc.setFont('helvetica', 'normal');
        doc.text(`Attendance Register for the period of ${appliedFilters.from.format('DD MMM')} to ${appliedFilters.to.format('DD MMM YYYY')}`, doc.internal.pageSize.getWidth() / 2, 60, { align: 'center' });

        // Generate Dates
        const totalDays = appliedFilters.to.diff(appliedFilters.from, 'day') + 1;
        const dates: Dayjs[] = [];
        for (let i = 0; i < totalDays && i <= 31; i++) { // Limit to 31 cols to avoid overflow
            dates.push(appliedFilters.from.add(i, 'day'));
        }

        const tableColumn = [
            'E.No',
            'Employee Name',
            ...dates.map(d => d.format('DD')),
            'Total Abs.',
            'Dept'
        ];

        const tableRows = data.map(emp => {
            const rowData: any[] = [
                emp.empNo,
                emp.empName,
            ];
            
            dates.forEach(d => {
                const dateStr = d.format('YYYY-MM-DD');
                if (emp.absentDates.includes(dateStr)) {
                    rowData.push({ content: 'A', styles: { textColor: [220, 38, 38], fontStyle: 'bold' } }); // Red A
                } else if (d.day() === 0) { // Sunday Week-off
                    rowData.push({ content: 'WO', styles: { textColor: [156, 163, 175] } }); // Gray WO
                } else {
                    rowData.push({ content: 'X', styles: { textColor: [107, 114, 128] } }); // Dim X for present
                }
            });

            rowData.push(
                { content: emp.totalAbsentDays.toString(), styles: { fontStyle: 'bold' } },
                emp.departmentName
            );
            return rowData;
        });

        autoTable(doc, {
            head: [tableColumn],
            body: tableRows,
            startY: 80,
            theme: 'grid',
            styles: {
                fontSize: 8,
                cellPadding: 3,
                halign: 'center',
                valign: 'middle'
            },
            headStyles: {
                fillColor: [41, 128, 185], // Beautiful blue header
                textColor: [255, 255, 255],
                fontStyle: 'bold',
                halign: 'center'
            },
            columnStyles: {
                0: { halign: 'left', fontStyle: 'bold', cellWidth: 40 },
                1: { halign: 'left', cellWidth: 90 },
                // The last column is Dept
                [tableColumn.length - 1]: { halign: 'left' }
            },
            alternateRowStyles: {
                fillColor: [249, 250, 251] // subtle gray for zebra striping
            }
        });

        doc.save(`Attendance_Register_${monthYear}.pdf`);
        toastService.success('Report downloaded successfully!');
    };

    const columns = [
        { title: 'EMP ID', dataIndex: 'empNo', key: 'empNo', width: 130 },
        { title: 'NAME', dataIndex: 'empName', key: 'empName' },
        { title: 'BRANCH', dataIndex: 'branchName', key: 'branchName', width: 130 },
        { title: 'DIVISION', dataIndex: 'divisionName', key: 'divisionName', width: 130, render: (v: string) => v || '---' },
        { title: 'DEPARTMENT', dataIndex: 'departmentName', key: 'departmentName', width: 130, render: (v: string) => v || '---' },
        { title: 'DESIGNATION', dataIndex: 'designationName', key: 'designationName', width: 130, render: (v: string) => v || '---' },
        { title: 'SHIFT', dataIndex: 'shiftName', key: 'shiftName', width: 130, render: (v: string) => v || '---' },
        {
            title: queryType === 'CONTINUOUS' || queryType === 'TOTAL_IN_PERIOD' ? 'TOTAL ABSENT DAYS' : 'TOTAL OCCURRENCES',
            dataIndex: 'totalAbsentDays',
            key: 'totalAbsentDays',
            width: 180,
            align: 'center' as const,
            sorter: (a: AbsenteeismRecord, b: AbsenteeismRecord) => a.totalAbsentDays - b.totalAbsentDays,
            render: (count: number) => (
                <Tag color="red" style={{ fontWeight: 600, fontSize: 13 }}>
                    <WarningOutlined style={{ marginRight: 4 }} />{count} {getUnitLabel(queryType, count)}
                </Tag>
            ),
        },
        {
            title: queryType === 'CONTINUOUS' || queryType === 'TOTAL_IN_PERIOD' ? 'ABSENT DATES' : 'EXCEPTION DATES',
            dataIndex: 'absentDates', key: 'absentDates',
            align: 'center' as const,
            width: 150,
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
                                    <Title level={2} style={{ margin: 0 }}>Absenteeism Report</Title>
                                    <Breadcrumb style={{ marginTop: 4 }} items={[
                                        { title: <HomeOutlined />, onClick: () => navigate('/') },
                                        { title: 'Reports', onClick: () => navigate('/reports') },
                                        { title: 'Absenteeism Report' },
                                    ]} />
                                </div>
                            </Flex>
                            {hasSearched && (
                                <Tooltip title="Download report (available once backend API is ready)">
                                    <Button icon={<DownloadOutlined />} onClick={handleDownload}>Download Report</Button>
                                </Tooltip>
                            )}
                        </Flex>
                    )}
                </Col>
            </Row>

            <Card className="absenteeism-filter-card" style={{ marginBottom: 24 }}>
                <Form layout="vertical">
                    <Row gutter={[16, 16]} align="bottom">
                        <Col xs={24} sm={12} md={8} lg={6} xl={5}>
                            <Form.Item label="Query Type" style={{ marginBottom: 0 }}>
                                <Select value={queryType} onChange={setQueryType} style={{ width: '100%' }}>
                                    <Option value="CONTINUOUS">Continuous Absence</Option>
                                    <Option value="TOTAL_IN_PERIOD">Total Absent in Period</Option>
                                    <Option value="LATE_IN">Arrived Late (Late In)</Option>
                                    <Option value="EARLY_OUT">Left Early (Early Out)</Option>
                                    <Option value="LATE_OUT">Left Late (Late Out)</Option>
                                    <Option value="EARLY_IN">Arrived Early (Early In)</Option>
                                </Select>
                            </Form.Item>
                        </Col>
                        <Col xs={24} sm={12} md={8} lg={7} xl={6}>
                            <Form.Item label={queryType === 'CONTINUOUS' ? 'Period (check within)' : 'Period'} style={{ marginBottom: 0 }}>
                                <RangePicker value={dateRange} onChange={(vals) => vals && setDateRange([vals[0]!, vals[1]!])}
                                    style={{ width: '100%' }} allowClear={false} disabledDate={(d) => d.isAfter(dayjs())} />
                            </Form.Item>
                        </Col>
                        {queryType === 'CONTINUOUS' && (
                            <Col xs={24} sm={12} md={8} lg={5} xl={4}>
                                <Form.Item label="Min Consecutive Days" style={{ marginBottom: 0 }}>
                                    <InputNumber min={1} max={365} value={threshold} onChange={(v) => setThreshold(v ?? 3)}
                                        style={{ width: '100%' }} placeholder="e.g. 3"
                                        prefix={<CalendarOutlined style={{ color: '#bfbfbf' }} />} />
                                </Form.Item>
                            </Col>
                        )}
                        <Col xs={24}><Divider style={{ margin: '0 0 4px' }} dashed /></Col>
                        <Col xs={24} sm={12} md={8} lg={6} xl={4}>
                            <Form.Item label="Branch" style={{ marginBottom: 0 }}>
                                <Select placeholder="All Branches" allowClear showSearch optionFilterProp="label"
                                    value={selectedBranch} onChange={setSelectedBranch}
                                    options={branches.map(b => ({ value: b.id, label: b.name }))} />
                            </Form.Item>
                        </Col>
                        <Col xs={24} sm={12} md={8} lg={6} xl={4}>
                            <Form.Item label="Division" style={{ marginBottom: 0 }}>
                                <Select placeholder="All Divisions" allowClear showSearch optionFilterProp="label"
                                    value={selectedDivision} onChange={(v) => { setSelectedDivision(v); setSelectedDept(null); }}
                                    options={divisions.map(d => ({ value: d.id, label: d.name }))} />
                            </Form.Item>
                        </Col>
                        <Col xs={24} sm={12} md={8} lg={6} xl={4}>
                            <Form.Item label="Department" style={{ marginBottom: 0 }}>
                                <Select placeholder="All Departments" allowClear showSearch optionFilterProp="label"
                                    value={selectedDept} onChange={setSelectedDept}
                                    options={departments.map(d => ({ value: d.id, label: d.name }))} />
                            </Form.Item>
                        </Col>
                        <Col xs={24} sm={12} md={8} lg={6} xl={4}>
                            <Form.Item label="Designation" style={{ marginBottom: 0 }}>
                                <Select placeholder="All Designations" allowClear showSearch optionFilterProp="label"
                                    value={selectedDesignation} onChange={setSelectedDesignation}
                                    options={designations.map(d => ({ value: d.id, label: d.name }))} />
                            </Form.Item>
                        </Col>
                        <Col xs={24} sm={12} md={8} lg={6} xl={4}>
                            <Form.Item label="Salary Category" style={{ marginBottom: 0 }}>
                                <Select placeholder="All Categories" allowClear showSearch optionFilterProp="label"
                                    value={selectedCategory} onChange={setSelectedCategory}
                                    options={categories.map(c => ({ value: c.id, label: c.name }))} />
                            </Form.Item>
                        </Col>
                        <Col xs={24} sm={12} md={8} lg={6} xl={5}>
                            <Form.Item label="Search Employee" style={{ marginBottom: 0 }}>
                                <Input value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)}
                                    placeholder="Search name or ID..." prefix={<SearchOutlined style={{ color: '#bfbfbf' }} />} allowClear />
                            </Form.Item>
                        </Col>
                        <Col xs={24} sm={12} md={8} lg={6} xl={3}>
                            <Form.Item label=" " style={{ marginBottom: 0 }}>
                                <Space>
                                    <Button type="primary" icon={<SearchOutlined />} onClick={handleApply} loading={loading}>Apply</Button>
                                    <Button icon={<ReloadOutlined />} onClick={handleReset}>Reset</Button>
                                </Space>
                            </Form.Item>
                        </Col>
                    </Row>
                </Form>
                {appliedFilters && (
                    <div className="absenteeism-context-chip">
                        <Text type="secondary" style={{ fontSize: 13 }}>
                            {appliedFilters.queryType === 'CONTINUOUS'
                                ? <>Showing employees with at least {appliedFilters.threshold} consecutive absent days</>
                                : <>Showing all employees who were <Text strong style={{ fontSize: 13 }}>{getQueryTypeLabel(appliedFilters.queryType)}</Text></>
                            }
                            {' '}between{' '}
                            <Text strong style={{ fontSize: 13 }}>{appliedFilters.from.format('DD MMM YYYY')}</Text>
                            {' and '}
                            <Text strong style={{ fontSize: 13 }}>{appliedFilters.to.format('DD MMM YYYY')}</Text>.
                            {(appliedFilters.queryType === 'CONTINUOUS' || appliedFilters.queryType === 'TOTAL_IN_PERIOD') && (
                                <> Week-offs are <Text strong style={{ fontSize: 13 }}>not counted</Text> as absences.</>
                            )}
                        </Text>
                    </div>
                )}
            </Card>

            {loading ? (
                <div className="absenteeism-loading"><Spin size="large" /></div>
            ) : !hasSearched ? (
                <Card>
                    <Empty image={Empty.PRESENTED_IMAGE_SIMPLE}
                        description={<span>Set the <strong>Query Type</strong>, <strong>Period</strong>, and <strong>Min Days</strong>, then click <strong>Apply</strong>.</span>} />
                </Card>
            ) : (
                <Card>
                    <Flex justify="space-between" align="center" style={{ marginBottom: 16 }} wrap="wrap" gap="small">
                        <Space>
                            <Text strong style={{ fontSize: 15 }}>Results</Text>
                            <Tag color={displayedData.length > 0 ? 'red' : 'green'}>{displayedData.length} employee{displayedData.length !== 1 ? 's' : ''}</Tag>
                        </Space>
                        {isMobile && <Button size="small" icon={<DownloadOutlined />} onClick={handleDownload}>Download</Button>}
                    </Flex>
                    <Table columns={columns} dataSource={displayedData} rowKey="empNo" size="small" scroll={{ x: 900 }}
                        pagination={{ pageSize: 20, showSizeChanger: true, showTotal: (total, range) => `${range[0]}-${range[1]} of ${total} employees` }}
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

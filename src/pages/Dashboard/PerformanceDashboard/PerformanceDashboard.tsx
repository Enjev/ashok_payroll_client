import React, { useState, useEffect } from 'react';
import { Card, Col, Row, Typography, DatePicker, Select, Button, Table, Flex, Statistic, Breadcrumb, Space, Input } from 'antd';
import { Pie, Column } from '@ant-design/plots';
import { HomeOutlined, ArrowLeftOutlined, SearchOutlined, CheckCircleOutlined, CloseCircleOutlined, InfoCircleOutlined, UserOutlined, ReloadOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import dayjs, { Dayjs } from 'dayjs';
import quarterOfYear from "dayjs/plugin/quarterOfYear";
import weekOfYear from "dayjs/plugin/weekOfYear";
import advancedFormat from "dayjs/plugin/advancedFormat";
import { superAdmin } from '../../../services/api.services';
import './PerformanceDashboard.css';

dayjs.extend(quarterOfYear);
dayjs.extend(weekOfYear);
dayjs.extend(advancedFormat);

const { Title } = Typography;
const { RangePicker } = DatePicker;
const { Option } = Select;

type ViewMode = "daily" | "weekly" | "monthly" | "quarterly" | "custom";

const getDateRange = (
    mode: ViewMode,
    selectedDate: Dayjs,
    dateRange: [Dayjs | null, Dayjs | null]
): { startDate: string; endDate: string } => {
    const fmt = "YYYY-MM-DD";
    switch (mode) {
        case "daily":
            return { startDate: selectedDate.format(fmt), endDate: selectedDate.format(fmt) };
        case "weekly":
            return {
                startDate: selectedDate.startOf("week").format(fmt),
                endDate: selectedDate.endOf("week").format(fmt),
            };
        case "monthly":
            return {
                startDate: selectedDate.startOf("month").format(fmt),
                endDate: selectedDate.endOf("month").format(fmt),
            };
        case "quarterly":
            return {
                startDate: selectedDate.startOf("quarter").format(fmt),
                endDate: selectedDate.endOf("quarter").format(fmt),
            };
        case "custom":
            return {
                startDate: dateRange[0]?.format(fmt) || dayjs().subtract(7, "d").format(fmt),
                endDate: dateRange[1]?.format(fmt) || dayjs().format(fmt),
            };
        default:
            return {
                startDate: selectedDate.format(fmt),
                endDate: selectedDate.format(fmt),
            };
    }
};

interface PerformanceData {
  id: string;
  division: string;
  department: string;
  empNo: string;
  empName: string;
  shiftName: string;
  machineNo: string;
  workHours: string;
  efficiencyText: string;
  performance: string;
  grade?: string;
}

const PerformanceDashboard: React.FC = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<PerformanceData[]>([]);
  
  const [viewMode, setViewMode] = useState<ViewMode>("daily");
  const [selectedDate, setSelectedDate] = useState<Dayjs>(dayjs());
  const [dateRange, setDateRange] = useState<[Dayjs | null, Dayjs | null]>([dayjs().subtract(7, "d"), dayjs()]);
  
  const [searchTerm, setSearchTerm] = useState("");
  const [departments, setDepartments] = useState<any[]>([]);
  const [designations, setDesignations] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [machines, setMachines] = useState<any[]>([]);
  const [grades, setGrades] = useState<any[]>([]);
  const [selectedDept, setSelectedDept] = useState<string | null>(null);
  const [selectedDesig, setSelectedDesig] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
  const [selectedBranch, setSelectedBranch] = useState<number | null>(null);
  const [selectedMachine, setSelectedMachine] = useState<string | null>(null);
  const [selectedGrade, setSelectedGrade] = useState<number | null>(null);

  useEffect(() => {
    fetchLookups();
  }, []);

  const fetchLookups = async () => {
        try {
            const results = await Promise.allSettled([
                superAdmin.getCommonLookups("DEPT"),
                superAdmin.getCommonLookups("DESG"),
                superAdmin.getAllCategories(),
                superAdmin.getActiveBranches(),
                superAdmin.getAllActiveMachines(),
                superAdmin.searchWorkGrade("", 0, 100),
            ]);

            const [deptRes, desigRes, catRes, branchRes, machineRes, gradeRes] = results;

            const extractApiData = (response: any) => {
                if (!response) return [];
                if (Array.isArray(response)) return response;
                if (response.data !== undefined && Array.isArray(response.data)) return response.data;
                if (response.data !== undefined && response.data.content !== undefined && Array.isArray(response.data.content)) return response.data.content;
                return response;
            };

            const processLookup = (res: any) => {
                const raw = extractApiData(res);
                return raw.map((item: any) => ({
                    id: item.lookupId ?? item.id ?? item.value,
                    name: item.lookupValue ?? item.name ?? item.label ?? item.value
                })).filter((item: any) => item.id != null && item.name != null);
            };

            if (deptRes.status === "fulfilled" && deptRes.value?.status) {
                setDepartments(processLookup(deptRes.value));
            }
            if (desigRes.status === "fulfilled" && desigRes.value?.status) {
                setDesignations(processLookup(desigRes.value));
            }
            if (catRes.status === "fulfilled" && catRes.value?.status) {
                const rawCats = extractApiData(catRes.value);
                setCategories(rawCats.map((c: any) => ({ id: c.id, name: c.categoryName })));
            }
            if (branchRes.status === "fulfilled" && branchRes.value?.status) {
                const rawBranches = extractApiData(branchRes.value);
                setBranches(rawBranches.map((b: any) => ({ id: b.branchId || b.id, name: b.branchName || b.name, companyName: b.companyName })));
            }
            if (machineRes.status === "fulfilled" && machineRes.value) {
                const rawMachines = extractApiData(machineRes.value);
                setMachines(rawMachines.map((m: any) => ({ id: m.machineId || m.id, name: m.machineName || m.name, machineNo: m.machineNo })));
            }
            if (gradeRes.status === "fulfilled" && gradeRes.value?.data) {
                const rawGrades = extractApiData(gradeRes.value.data);
                setGrades(rawGrades.map((g: any) => ({ id: g.id || g.workGradeId, name: g.workGradeName || g.name })));
            }
        } catch (error) {
            console.error("Error fetching lookups:", error);
        }
  };

  useEffect(() => {
    fetchData();
  }, [viewMode, selectedDate, dateRange]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const { startDate, endDate } = getDateRange(viewMode, selectedDate, dateRange);
      const response = await superAdmin.getPerformanceDashboardData(startDate, endDate);
      setData(response || []);
    } catch (error) {
      console.error("Error fetching performance data", error);
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
        setViewMode("daily");
        setSelectedDate(dayjs());
        setDateRange([dayjs().subtract(7, "d"), dayjs()]);
        setSearchTerm("");
        setSelectedDept(null);
        setSelectedDesig(null);
        setSelectedCategory(null);
        setSelectedBranch(null);
        setSelectedMachine(null);
        setSelectedGrade(null);
  };

  const getDatePicker = () => {
        switch (viewMode) {
            case "daily":
                return (
                    <DatePicker
                        value={selectedDate}
                        onChange={(d) => setSelectedDate(d || dayjs())}
                        allowClear={false}
                        style={{ width: 220 }}
                    />
                );
            case "weekly":
                return (
                    <DatePicker
                        picker="week"
                        value={selectedDate}
                        onChange={(d) => setSelectedDate(d || dayjs())}
                        allowClear={false}
                        style={{ width: 220 }}
                    />
                );
            case "monthly":
                return (
                    <DatePicker
                        picker="month"
                        value={selectedDate}
                        onChange={(d) => setSelectedDate(d || dayjs())}
                        allowClear={false}
                        style={{ width: 220 }}
                    />
                );
            case "quarterly":
                return (
                    <DatePicker
                        picker="quarter"
                        value={selectedDate}
                        onChange={(d) => setSelectedDate(d || dayjs())}
                        allowClear={false}
                        style={{ width: 220 }}
                    />
                );
            case "custom":
                return (
                    <RangePicker
                        value={dateRange}
                        onChange={(dates) => setDateRange(dates as any)}
                        style={{ width: 260 }}
                    />
                );
            default:
                return null;
        }
  };

  const filteredData = data.filter(d => {
    let match = true;
    if (selectedDept && d.department !== selectedDept) match = false;
    if (selectedMachine && d.machineNo !== selectedMachine) match = false;
    if (selectedGrade) {
        const gradeObj = grades.find(g => g.id === selectedGrade);
        if (gradeObj && d.grade !== gradeObj.name) match = false;
    }
    // Note: designation, category, branch are not present in PerformanceData yet, so we don't filter them locally for now
    if (searchTerm) {
        const q = searchTerm.toLowerCase();
        if (
            !(d.empNo || "").toLowerCase().includes(q) &&
            !(d.empName || "").toLowerCase().includes(q) &&
            !(d.machineNo || "").toLowerCase().includes(q)
        ) {
            match = false;
        }
    }
    return match;
  });

  const totalEmployees = filteredData.length;
  const betterCount = filteredData.filter(d => d.performance === 'Better').length;
  const goodCount = filteredData.filter(d => d.performance === 'Good').length;
  const badCount = filteredData.filter(d => d.performance === 'Bad').length;

  const pieData = [
    { type: 'Better', value: betterCount },
    { type: 'Good', value: goodCount },
    { type: 'Bad', value: badCount },
  ];

  const pieConfig = {
    data: pieData,
    angleField: 'value',
    colorField: 'type',
    radius: 0.8,
    innerRadius: 0.5,
    label: {
      type: 'inner',
      offset: '-50%',
      content: '{value}',
      style: {
        textAlign: 'center',
        fontSize: 14,
      },
    },
    interactions: [{ type: 'element-active' }],
    color: ['#52c41a', '#1890ff', '#f5222d'],
  };

  // Group data for column chart by department and performance
  const columnData = filteredData.reduce((acc: any[], curr) => {
    const existing = acc.find(item => item.department === curr.department && item.performance === curr.performance);
    if (existing) {
      existing.count += 1;
    } else {
      acc.push({
        department: curr.department,
        performance: curr.performance,
        count: 1
      });
    }
    return acc;
  }, []);

  const columnConfig = {
    data: columnData,
    xField: 'department',
    yField: 'count',
    seriesField: 'performance',
    isGroup: true,
    color: ['#52c41a', '#1890ff', '#f5222d'],
  };

  // Group data for column chart by machine and performance
  const machineColumnData = filteredData.reduce((acc: any[], curr) => {
    const existing = acc.find(item => item.machineNo === curr.machineNo && item.performance === curr.performance);
    if (existing) {
      existing.count += 1;
    } else {
      acc.push({
        machineNo: curr.machineNo || 'Unknown',
        performance: curr.performance,
        count: 1
      });
    }
    return acc;
  }, []);

  const machineColumnConfig = {
    data: machineColumnData,
    xField: 'machineNo',
    yField: 'count',
    seriesField: 'performance',
    isGroup: true,
    color: ['#52c41a', '#1890ff', '#f5222d'],
  };

  // Group data for column chart by grade and performance
  const gradeColumnData = filteredData.reduce((acc: any[], curr) => {
    const existing = acc.find(item => item.grade === curr.grade && item.performance === curr.performance);
    if (existing) {
      existing.count += 1;
    } else {
      acc.push({
        grade: curr.grade || 'Unknown',
        performance: curr.performance,
        count: 1
      });
    }
    return acc;
  }, []);

  const gradeColumnConfig = {
    data: gradeColumnData,
    xField: 'grade',
    yField: 'count',
    seriesField: 'performance',
    isGroup: true,
    color: ['#52c41a', '#1890ff', '#f5222d'],
  };

  const columns = [
    { title: 'Emp ID', dataIndex: 'empNo', key: 'empNo' },
    { title: 'Name', dataIndex: 'empName', key: 'empName' },
    { title: 'Department', dataIndex: 'department', key: 'department' },
    { title: 'Grade', dataIndex: 'grade', key: 'grade' },
    { title: 'Machine', dataIndex: 'machineNo', key: 'machineNo' },
    { title: 'Work Hours', dataIndex: 'workHours', key: 'workHours' },
    { title: 'Efficiency', dataIndex: 'efficiencyText', key: 'efficiencyText' },
    { 
      title: 'Performance', 
      dataIndex: 'performance', 
      key: 'performance',
      render: (val: string) => {
        let color = val === 'Better' ? 'success' : (val === 'Good' ? 'processing' : 'error');
        return <Typography.Text type={color as any} strong>{val}</Typography.Text>;
      }
    }
  ];

  return (
    <div className="performance-dashboard-container">
      <Row className="header-row">
        <Col span={24}>
          <Flex justify="space-between" align="center" wrap="wrap" gap="middle">
            <Flex align="center" gap="large">
              <div>
                <Title level={2} className="header-title">
                  <ArrowLeftOutlined className="back-icon" onClick={() => navigate(-1)} />
                  Performance Dashboard
                </Title>
                <Breadcrumb
                  className="breadcrumb-nav"
                  items={[
                    { title: <a onClick={() => navigate("/")}><HomeOutlined /></a> },
                    { title: "Dashboard" },
                    { title: "Performance" },
                  ]}
                />
              </div>
            </Flex>
          </Flex>
        </Col>
      </Row>

      <Card variant="borderless" className="filter-card" style={{ marginBottom: 24 }}>
                <div style={{ display: "flex", alignItems: "flex-end", gap: 16, flexWrap: "wrap" }}>
                    <div>
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500 }}>View Mode</div>
                        <Select
                            value={viewMode}
                            onChange={(value) => setViewMode(value)}
                            style={{ width: 120 }}
                            options={[
                                { value: "daily", label: "Daily" },
                                { value: "weekly", label: "Weekly" },
                                { value: "monthly", label: "Monthly" },
                                { value: "quarterly", label: "3 Months" },
                                { value: "custom", label: "Custom" },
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
                            onChange={(v) => setSelectedBranch(v ?? null)}
                            options={branches.map((b) => ({ label: b.name, value: b.id }))}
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
                            value={selectedDept}
                            onChange={(v) => setSelectedDept(v ?? null)}
                            options={departments.map((d) => ({ label: d.name, value: d.name }))}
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
                            value={selectedDesig}
                            onChange={(v) => setSelectedDesig(v ?? null)}
                            options={designations.map((d) => ({ label: d.name, value: d.name }))}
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
                            onChange={(v) => setSelectedCategory(v ?? null)}
                            options={categories.map((c) => ({ label: c.name, value: c.id }))}
                        />
                    </div>

                    <div>
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500 }}>Machine</div>
                        <Select
                            placeholder="All Machines"
                            allowClear
                            showSearch
                            optionFilterProp="label"
                            style={{ width: 160 }}
                            value={selectedMachine}
                            onChange={(v) => setSelectedMachine(v ?? null)}
                            options={machines.map((m) => ({ label: m.machineNo || m.name, value: m.machineNo || m.name }))}
                        />
                    </div>

                    <div>
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500 }}>Work Grade</div>
                        <Select
                            placeholder="All Grades"
                            allowClear
                            showSearch
                            optionFilterProp="label"
                            style={{ width: 160 }}
                            value={selectedGrade}
                            onChange={(v) => setSelectedGrade(v ?? null)}
                            options={grades.map((g) => ({ label: g.name, value: g.id }))}
                        />
                    </div>

                    <div style={{ flex: 1, minWidth: 200 }}>
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500 }}>Search</div>
                        <Input
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            onPressEnter={fetchData}
                            prefix={<SearchOutlined />}
                            placeholder="Search employee or machine..."
                            allowClear
                            style={{ width: "100%", height: "32px" }}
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

      <Row gutter={[16, 16]} style={{ marginBottom: '24px' }}>
        <Col xs={24} sm={12} md={6}>
          <Card bordered={false} className="metric-card-total">
            <Statistic 
              title="Total Logged Employees" 
              value={totalEmployees} 
              prefix={<UserOutlined />} 
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card bordered={false} className="metric-card-excellent">
            <Statistic 
              title="Better Performance" 
              value={betterCount} 
              prefix={<CheckCircleOutlined />} 
              valueStyle={{ color: '#389e0d' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card bordered={false} className="metric-card-good">
            <Statistic 
              title="Good Performance" 
              value={goodCount} 
              prefix={<InfoCircleOutlined />} 
              valueStyle={{ color: '#0958d9' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card bordered={false} className="metric-card-bad">
            <Statistic 
              title="Bad Performance" 
              value={badCount} 
              prefix={<CloseCircleOutlined />} 
              valueStyle={{ color: '#cf1322' }}
            />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginBottom: '24px' }}>
        <Col xs={24} md={10}>
          <Card title="Performance Breakdown" className="chart-card">
            {totalEmployees > 0 ? <Pie {...pieConfig} /> : <div style={{ textAlign: 'center', padding: '50px' }}>No Data Available</div>}
          </Card>
        </Col>
        <Col xs={24} md={14}>
          <Card title="Performance by Department" className="chart-card">
            {totalEmployees > 0 ? <Column {...columnConfig} /> : <div style={{ textAlign: 'center', padding: '50px' }}>No Data Available</div>}
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginBottom: '24px' }}>
        <Col xs={24} md={12}>
          <Card title="Performance by Machine" className="chart-card">
            {totalEmployees > 0 ? <Column {...machineColumnConfig} /> : <div style={{ textAlign: 'center', padding: '50px' }}>No Data Available</div>}
          </Card>
        </Col>
        <Col xs={24} md={12}>
          <Card title="Performance by Grade" className="chart-card">
            {totalEmployees > 0 ? <Column {...gradeColumnConfig} /> : <div style={{ textAlign: 'center', padding: '50px' }}>No Data Available</div>}
          </Card>
        </Col>
      </Row>

      <Card title="Individual Employee Performance" className="employee-table-card">
        <Table
          columns={columns}
          dataSource={filteredData}
          rowKey="id"
          loading={loading}
          pagination={{ pageSize: 10 }}
          scroll={{ x: 'max-content' }}
        />
      </Card>
    </div>
  );
};

export default PerformanceDashboard;

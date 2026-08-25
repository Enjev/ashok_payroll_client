import React, { useState, useEffect, useMemo } from 'react';
import { Card, Col, Row, Typography, DatePicker, Select, Button, Table, Flex, Statistic, Breadcrumb, Space, Input, message } from 'antd';
import { Pie, Column } from '@ant-design/plots';
import { HomeOutlined, ArrowLeftOutlined, SearchOutlined, CheckCircleOutlined, CloseCircleOutlined, InfoCircleOutlined, UserOutlined, ReloadOutlined, FilePdfOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import dayjs, { Dayjs } from 'dayjs';
import quarterOfYear from "dayjs/plugin/quarterOfYear";
import weekOfYear from "dayjs/plugin/weekOfYear";
import advancedFormat from "dayjs/plugin/advancedFormat";
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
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
  attendDate: string;
  punchInTime: string;
  division: string;
  department: string;
  empNo: string;
  empName: string;
  shiftName: string;
  machineNo: string;
  expectedMachineCount: number;
  actualMachineCount: number;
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
  const [divisions, setDivisions] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [designations, setDesignations] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [machines, setMachines] = useState<any[]>([]);
  const [grades, setGrades] = useState<any[]>([]);
  const [selectedDivision, setSelectedDivision] = useState<string[]>([]);
  const [selectedDept, setSelectedDept] = useState<string[]>([]);
  const [selectedDesig, setSelectedDesig] = useState<string[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<number[]>([]);
  const [selectedBranch, setSelectedBranch] = useState<number[]>([]);
  const [selectedMachine, setSelectedMachine] = useState<string[]>([]);
  const [selectedGrade, setSelectedGrade] = useState<number[]>([]);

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
                superAdmin.getCommonLookups("DIV"),
            ]);

            const [deptRes, desigRes, catRes, branchRes, machineRes, gradeRes, divRes] = results;

            const extractApiData = (response: any) => {
                if (!response) return [];
                if (Array.isArray(response)) return response;
                if (response?.data !== undefined) {
                    if (Array.isArray(response.data)) return response.data;
                    if (response.data?.content !== undefined && Array.isArray(response.data.content)) return response.data.content;
                }
                if (response?.content !== undefined && Array.isArray(response.content)) return response.content;
                return [];
            };

            const processLookup = (res: any) => {
                const raw = extractApiData(res);
                return raw.map((item: any) => ({
                    id: item.lookupId ?? item.id ?? item.value,
                    name: item.lookupValue ?? item.name ?? item.label ?? item.value,
                    label: item.lookupValue ?? item.name ?? item.label ?? item.value,
                    value: item.lookupValue ?? item.name ?? item.label ?? item.value
                })).filter((item: any) => item.name != null && item.name !== "");
            };

            if (deptRes.status === "fulfilled" && deptRes.value) {
                setDepartments(processLookup(deptRes.value));
            }
            if (desigRes.status === "fulfilled" && desigRes.value) {
                setDesignations(processLookup(desigRes.value));
            }
            if (catRes.status === "fulfilled" && catRes.value) {
                const rawCats = extractApiData(catRes.value);
                setCategories(rawCats.map((c: any) => ({ id: c.id, name: c.categoryName })));
            }
            if (branchRes.status === "fulfilled" && branchRes.value) {
                const rawBranches = extractApiData(branchRes.value);
                setBranches(rawBranches.map((b: any) => ({ id: b.branchId || b.id, name: b.branchName || b.name, companyName: b.companyName })));
            }
            if (machineRes.status === "fulfilled" && machineRes.value) {
                const rawMachines = extractApiData(machineRes.value);
                setMachines(rawMachines.map((m: any) => ({ id: m.machineId || m.id, name: m.machineName || m.name, machineNo: m.machineNo })));
            }
            if (gradeRes.status === "fulfilled" && gradeRes.value) {
                const rawGrades = extractApiData(gradeRes.value);
                setGrades(rawGrades.map((g: any) => ({ id: g.id || g.workGradeId, name: g.workGradeName || g.name })));
            }
            if (divRes.status === "fulfilled" && divRes.value) {
                setDivisions(processLookup(divRes.value));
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
        setSelectedDivision([]);
        setSelectedDept([]);
        setSelectedDesig([]);
        setSelectedCategory([]);
        setSelectedBranch([]);
        setSelectedMachine([]);
        setSelectedGrade([]);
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
    if (selectedDivision.length > 0 && !selectedDivision.some(v => (d.division || "").trim().toLowerCase() === v.trim().toLowerCase())) match = false;
    if (selectedDept.length > 0 && !selectedDept.includes(d.department)) match = false;
    if (selectedMachine.length > 0) {
        const assignedMachines = (d.machineNo || "").split(",").map(m => m.trim());
        const hasMachine = selectedMachine.some(m => assignedMachines.includes(m));
        if (!hasMachine) match = false;
    }
    if (selectedGrade.length > 0) {
        const gradeNames = selectedGrade.map(id => grades.find(g => g.id === id)?.name).filter(Boolean);
        if (!gradeNames.includes(d.grade)) match = false;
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

  const pieData = useMemo(() => {
    return [
      { type: 'Better', value: betterCount },
      { type: 'Good', value: goodCount },
      { type: 'Bad', value: badCount },
    ].filter(d => d.value > 0);
  }, [betterCount, goodCount, badCount]);

  const pieConfig = {
    data: pieData,
    angleField: 'value',
    colorField: 'type',
    radius: 0.8,
    innerRadius: 0.6,
    label: {
      text: 'value',
      position: 'inside',
      style: {
        fontSize: 13,
        fill: '#fff',
        textAlign: 'center',
      },
    },
    legend: {
      position: 'bottom' as const,
    },
    scale: {
      color: {
        domain: ['Better', 'Good', 'Bad'],
        range: ['#52c41a', '#1890ff', '#f5222d'],
      },
    },
  };

  // Group data for column chart by department and performance
  const columnData = useMemo(() => {
    return filteredData.reduce((acc: any[], curr) => {
      const dept = curr.department || 'Unknown';
      const perf = curr.performance || 'Other';
      const existing = acc.find(item => item.department === dept && item.performance === perf);
      if (existing) {
        existing.count += 1;
      } else {
        acc.push({
          department: dept,
          performance: perf,
          count: 1
        });
      }
      return acc;
    }, []);
  }, [filteredData]);

  const columnConfig = {
    data: columnData,
    xField: 'department',
    yField: 'count',
    colorField: 'performance',
    group: true,
    scale: {
      color: {
        domain: ['Better', 'Good', 'Bad'],
        range: ['#52c41a', '#1890ff', '#f5222d'],
      },
    },
    legend: {
      position: 'top-right' as const,
    },
  };

  // Group data for column chart by machine and performance
  const machineColumnData = useMemo(() => {
    return filteredData.reduce((acc: any[], curr) => {
      const machine = curr.machineNo || 'Unknown';
      const perf = curr.performance || 'Other';
      const existing = acc.find(item => item.machineNo === machine && item.performance === perf);
      if (existing) {
        existing.count += 1;
      } else {
        acc.push({
          machineNo: machine,
          performance: perf,
          count: 1
        });
      }
      return acc;
    }, []);
  }, [filteredData]);

  const machineColumnConfig = {
    data: machineColumnData,
    xField: 'machineNo',
    yField: 'count',
    colorField: 'performance',
    group: true,
    scale: {
      color: {
        domain: ['Better', 'Good', 'Bad'],
        range: ['#52c41a', '#1890ff', '#f5222d'],
      },
    },
    legend: {
      position: 'top-right' as const,
    },
  };

  // Group data for column chart by grade and performance
  const gradeColumnData = useMemo(() => {
    return filteredData.reduce((acc: any[], curr) => {
      const gr = curr.grade || 'Unknown';
      const perf = curr.performance || 'Other';
      const existing = acc.find(item => item.grade === gr && item.performance === perf);
      if (existing) {
        existing.count += 1;
      } else {
        acc.push({
          grade: gr,
          performance: perf,
          count: 1
        });
      }
      return acc;
    }, []);
  }, [filteredData]);

  const gradeColumnConfig = {
    data: gradeColumnData,
    xField: 'grade',
    yField: 'count',
    colorField: 'performance',
    group: true,
    scale: {
      color: {
        domain: ['Better', 'Good', 'Bad'],
        range: ['#52c41a', '#1890ff', '#f5222d'],
      },
    },
    legend: {
      position: 'top-right' as const,
    },
  };

  const columns = [
    { title: 'Date', dataIndex: 'attendDate', key: 'attendDate' },
    { title: 'Punch In', dataIndex: 'punchInTime', key: 'punchInTime' },
    { title: 'Emp ID', dataIndex: 'empNo', key: 'empNo' },
    { title: 'Name', dataIndex: 'empName', key: 'empName' },
    { title: 'Division', dataIndex: 'division', key: 'division' },
    { title: 'Department', dataIndex: 'department', key: 'department' },
    { title: 'Grade', dataIndex: 'grade', key: 'grade' },
    { title: 'Expected M/C', dataIndex: 'expectedMachineCount', key: 'expectedMachineCount' },
    { title: 'Assigned M/C', dataIndex: 'actualMachineCount', key: 'actualMachineCount' },
    { title: 'Machines', dataIndex: 'machineNo', key: 'machineNo' },
    { title: 'Work Hours', dataIndex: 'workHours', key: 'workHours' },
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

  const [exportingPdf, setExportingPdf] = useState(false);

  const handleDownloadPDF = () => {
    if (filteredData.length === 0) {
      message.warning("No data available to export.");
      return;
    }

    try {
      setExportingPdf(true);
      const doc = new jsPDF({ orientation: "landscape" });
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();

      // Header Banner
      doc.setFontSize(18);
      doc.setTextColor(24, 43, 73);
      doc.text("Work Performance Comprehensive Report", 14, 18);

      doc.setFontSize(9);
      doc.setTextColor(100, 116, 139);
      const { startDate, endDate } = getDateRange(viewMode, selectedDate, dateRange);
      const periodText = viewMode === "daily" 
        ? `Date: ${selectedDate.format("YYYY-MM-DD")}` 
        : `Period: ${startDate} to ${endDate} (${viewMode.toUpperCase()})`;
      doc.text(`Generated: ${dayjs().format("DD/MM/YYYY HH:mm")}  |  ${periodText}`, 14, 25);

      // Active filters line
      const activeFilterList: string[] = [];
      if (selectedBranch.length > 0) {
        const brNames = selectedBranch.map(id => branches.find(b => b.id === id)?.name).filter(Boolean).join(", ");
        if (brNames) activeFilterList.push(`Branch: ${brNames}`);
      }
      if (selectedDivision.length > 0) activeFilterList.push(`Division: ${selectedDivision.join(", ")}`);
      if (selectedDept.length > 0) activeFilterList.push(`Department: ${selectedDept.join(", ")}`);
      if (selectedMachine.length > 0) activeFilterList.push(`Machine: ${selectedMachine.join(", ")}`);
      if (selectedGrade.length > 0) {
        const grNames = selectedGrade.map(id => grades.find(g => g.id === id)?.name).filter(Boolean).join(", ");
        if (grNames) activeFilterList.push(`Grade: ${grNames}`);
      }
      if (searchTerm) activeFilterList.push(`Search: "${searchTerm}"`);

      if (activeFilterList.length > 0) {
        doc.text(`Filters Applied: ${activeFilterList.join(" | ")}`, 14, 30);
      }

      // Summary Metric Boxes
      const boxY = activeFilterList.length > 0 ? 35 : 30;
      const boxHeight = 16;
      const boxWidth = (pageWidth - 28 - 24) / 4;

      const metrics = [
        { label: "Total Logged Employees", value: totalEmployees, color: [24, 144, 255] },
        { label: "Better Performance", value: betterCount, color: [56, 158, 13] },
        { label: "Good Performance", value: goodCount, color: [9, 88, 217] },
        { label: "Bad Performance", value: badCount, color: [207, 19, 34] },
      ];

      metrics.forEach((m, idx) => {
        const x = 14 + idx * (boxWidth + 8);
        doc.setFillColor(248, 250, 252);
        doc.setDrawColor(226, 232, 240);
        doc.roundedRect(x, boxY, boxWidth, boxHeight, 2, 2, "FD");

        doc.setFontSize(8);
        doc.setTextColor(100, 116, 139);
        doc.text(m.label, x + 6, boxY + 6);

        doc.setFontSize(12);
        doc.setTextColor(m.color[0], m.color[1], m.color[2]);
        doc.text(String(m.value), x + 6, boxY + 13);
      });

      // Table Data
      const tableStartY = boxY + boxHeight + 8;
      const tableRows = filteredData.map(d => [
        d.attendDate || "-",
        d.punchInTime || "-",
        d.empNo || "-",
        d.empName || "-",
        d.division || "-",
        d.department || "-",
        d.grade || "-",
        String(d.expectedMachineCount || 0),
        String(d.actualMachineCount || 0),
        d.machineNo || "-",
        d.performance || "-"
      ]);

      autoTable(doc, {
        startY: tableStartY,
        head: [["Date", "Punch In", "Emp ID", "Name", "Division", "Department", "Grade", "Exp M/C", "Act M/C", "Machines", "Performance"]],
        body: tableRows,
        styles: {
          fontSize: 8,
          cellPadding: 2.5,
          textColor: [30, 41, 59],
          lineColor: [226, 232, 240],
          lineWidth: 0.2,
        },
        headStyles: {
          fillColor: [24, 43, 73],
          textColor: [255, 255, 255],
          fontStyle: "bold",
          fontSize: 8.5,
        },
        alternateRowStyles: {
          fillColor: [248, 250, 252],
        },
        didParseCell: (data) => {
          if (data.section === 'body' && data.column.index === 10) {
            const val = String(data.cell.raw || "");
            if (val === 'Better') {
              data.cell.styles.textColor = [56, 158, 13];
              data.cell.styles.fontStyle = 'bold';
            } else if (val === 'Good') {
              data.cell.styles.textColor = [9, 88, 217];
              data.cell.styles.fontStyle = 'bold';
            } else if (val === 'Bad') {
              data.cell.styles.textColor = [207, 19, 34];
              data.cell.styles.fontStyle = 'bold';
            }
          }
        },
        didDrawPage: (data) => {
          doc.setFontSize(8);
          doc.setTextColor(148, 163, 184);
          doc.text(`Page ${data.pageNumber}`, pageWidth - 28, pageHeight - 8);
          doc.text("Work Performance Report - Confidential", 14, pageHeight - 8);
        }
      });

      const fileName = `Work_Performance_Report_${dayjs().format("YYYY-MM-DD_HHmm")}.pdf`;
      doc.save(fileName);
      message.success("PDF report downloaded successfully!");
    } catch (err) {
      console.error("Error generating PDF:", err);
      message.error("Failed to generate PDF report.");
    } finally {
      setExportingPdf(false);
    }
  };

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
                    { title: <a onClick={() => navigate("/reports")}>Reports</a> },
                    { title: "Performance" },
                  ]}
                />
              </div>
            </Flex>
            <Flex align="center" gap="middle">
              <Button
                type="primary"
                icon={<FilePdfOutlined />}
                onClick={handleDownloadPDF}
                loading={exportingPdf}
              >
                Download PDF
              </Button>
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
                            mode="multiple"
                            maxTagCount="responsive"
                            maxCount={3}
                            placeholder="All Branches"
                            allowClear
                            showSearch
                            optionFilterProp="label"
                            style={{ width: 160 }}
                            value={selectedBranch}
                            onChange={(v) => setSelectedBranch(v || [])}
                            options={branches.map((b) => ({ label: b.name, value: b.id }))}
                        />
                    </div>

                    <div>
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500 }}>Division</div>
                        <Select
                            mode="multiple"
                            maxTagCount="responsive"
                            maxCount={3}
                            placeholder="All Divisions"
                            allowClear
                            showSearch
                            optionFilterProp="label"
                            style={{ width: 160 }}
                            value={selectedDivision}
                            onChange={(v) => setSelectedDivision(v || [])}
                            options={divisions.map((d) => ({ label: d.name, value: d.name }))}
                        />
                    </div>

                    <div>
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500 }}>Department</div>
                        <Select
                            mode="multiple"
                            maxTagCount="responsive"
                            maxCount={3}
                            placeholder="All Departments"
                            allowClear
                            showSearch
                            optionFilterProp="label"
                            style={{ width: 160 }}
                            value={selectedDept}
                            onChange={(v) => setSelectedDept(v || [])}
                            options={departments.map((d) => ({ label: d.name, value: d.name }))}
                        />
                    </div>

                    <div>
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500 }}>Designation</div>
                        <Select
                            mode="multiple"
                            maxTagCount="responsive"
                            maxCount={3}
                            placeholder="All Designations"
                            allowClear
                            showSearch
                            optionFilterProp="label"
                            style={{ width: 160 }}
                            value={selectedDesig}
                            onChange={(v) => setSelectedDesig(v || [])}
                            options={designations.map((d) => ({ label: d.name, value: d.name }))}
                        />
                    </div>

                    <div>
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500 }}>Salary Category</div>
                        <Select
                            mode="multiple"
                            maxTagCount="responsive"
                            maxCount={3}
                            placeholder="All Categories"
                            allowClear
                            showSearch
                            optionFilterProp="label"
                            style={{ width: 160 }}
                            value={selectedCategory}
                            onChange={(v) => setSelectedCategory(v || [])}
                            options={categories.map((c) => ({ label: c.name, value: c.id }))}
                        />
                    </div>

                    <div>
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500 }}>Machine</div>
                        <Select
                            mode="multiple"
                            maxTagCount="responsive"
                            maxCount={5}
                            placeholder="All Machines"
                            allowClear
                            showSearch
                            optionFilterProp="label"
                            style={{ width: 160 }}
                            value={selectedMachine}
                            onChange={(v) => setSelectedMachine(v || [])}
                            options={machines.map((m) => ({ label: m.machineNo || m.name, value: m.machineNo || m.name }))}
                        />
                    </div>

                    <div>
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500 }}>Work Grade</div>
                        <Select
                            mode="multiple"
                            maxTagCount="responsive"
                            maxCount={3}
                            placeholder="All Grades"
                            allowClear
                            showSearch
                            optionFilterProp="label"
                            style={{ width: 160 }}
                            value={selectedGrade}
                            onChange={(v) => setSelectedGrade(v || [])}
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
                            <Button icon={<FilePdfOutlined />} onClick={handleDownloadPDF} loading={exportingPdf}>
                                PDF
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
            {pieData.length > 0 ? <Pie {...pieConfig} /> : <div style={{ textAlign: 'center', padding: '50px' }}>No Data Available</div>}
          </Card>
        </Col>
        <Col xs={24} md={14}>
          <Card title="Performance by Department" className="chart-card">
            {columnData.length > 0 ? <Column {...columnConfig} /> : <div style={{ textAlign: 'center', padding: '50px' }}>No Data Available</div>}
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginBottom: '24px' }}>
        <Col xs={24} md={12}>
          <Card title="Performance by Machine" className="chart-card">
            {machineColumnData.length > 0 ? <Column {...machineColumnConfig} /> : <div style={{ textAlign: 'center', padding: '50px' }}>No Data Available</div>}
          </Card>
        </Col>
        <Col xs={24} md={12}>
          <Card title="Performance by Grade" className="chart-card">
            {gradeColumnData.length > 0 ? <Column {...gradeColumnConfig} /> : <div style={{ textAlign: 'center', padding: '50px' }}>No Data Available</div>}
          </Card>
        </Col>
      </Row>

      <Card 
        title="Individual Employee Performance" 
        className="employee-table-card"
        extra={
          <Button
            type="primary"
            ghost
            icon={<FilePdfOutlined />}
            onClick={handleDownloadPDF}
            loading={exportingPdf}
            size="small"
          >
            Export PDF
          </Button>
        }
      >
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

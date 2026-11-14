import React, { useState, useEffect, useMemo } from 'react';
import { Card, Col, Row, Typography, DatePicker, Select, Button, Table, Flex, Statistic, Breadcrumb, Input, Tooltip, Divider, Grid, Radio, InputNumber, Segmented, Empty, Spin } from 'antd';
import TaskPerformanceView from './TaskPerformanceView';
import { GroupedView, GroupLevel, GroupNode, buildGroupTree, collectGroupKeys, sortByLevels } from './PerformanceGroups';
import { MachineIcon, LabourerIcon } from '../../Employee/MachineAssignment/workModeIcons';
import { Pie, Column, Line } from '@ant-design/plots';
import { HomeOutlined, ArrowLeftOutlined, SearchOutlined, CheckCircleOutlined, CloseCircleOutlined, InfoCircleOutlined, UserOutlined, ReloadOutlined, FilePdfOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import dayjs, { Dayjs } from 'dayjs';
import quarterOfYear from "dayjs/plugin/quarterOfYear";
import weekOfYear from "dayjs/plugin/weekOfYear";
import advancedFormat from "dayjs/plugin/advancedFormat";
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { superAdmin } from '../../../services/api.services';
import toastService from '../../../utils/toastService';
import './PerformanceDashboard.css';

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
  shiftId?: number;
  machineNo: string;
  expectedMachineCount: number;
  actualMachineCount: number;
  machineCompareStatus: string;
  efficiencyText: string;
  workHours: string;
  performance: string;
  remarks?: string;
  machineDivision?: string;
  machineDepartment?: string;
  grade?: string;
  categoryName?: string;
}

// Grouping hierarchy for the advanced view, outermost first.
const GROUP_LEVELS: GroupLevel<PerformanceData>[] = [
  { title: 'Division', value: d => (d.machineDivision && d.machineDivision !== '-') ? d.machineDivision : 'Unassigned' },
  { title: 'Salary Category', value: d => (d.categoryName && d.categoryName !== '-') ? d.categoryName : 'Unassigned' },
  { title: 'Department', value: d => (d.machineDepartment && d.machineDepartment !== '-') ? d.machineDepartment : 'Unassigned' },
  { title: 'Shift', value: d => (d.shiftName && d.shiftName !== '-') ? d.shiftName : 'Unassigned' },
];

const PerformanceDashboard: React.FC = () => {
  const navigate = useNavigate();
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<PerformanceData[]>([]);
  
  const [workMode, setWorkMode] = useState<'machine' | 'task'>('machine');
  const [taskReloadKey, setTaskReloadKey] = useState(0);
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
  const [selectedWorkLoad, setSelectedWorkLoad] = useState<string[]>([]);
  const [shifts, setShifts] = useState<any[]>([]);
  const [selectedShift, setSelectedShift] = useState<number[]>([]);
  const [effMin, setEffMin] = useState<number | null>(null);
  const [effMax, setEffMax] = useState<number | null>(null);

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
                superAdmin.getAllShifts(),
            ]);

            const [deptRes, desigRes, catRes, branchRes, machineRes, gradeRes, divRes, shiftRes] = results;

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
                setMachines(rawMachines.map((m: any) => ({ 
                  id: m.machineId || m.id, 
                  name: m.machineName || m.name, 
                  machineNo: m.machineNo,
                  divisionName: m.divisionName,
                  departmentName: m.departmentName
                })));
            }
            if (gradeRes.status === "fulfilled" && gradeRes.value) {
                const rawGrades = extractApiData(gradeRes.value);
                setGrades(rawGrades.map((g: any) => ({ id: g.workGradeId ?? g.id, name: g.grade ?? g.workGradeName ?? g.name ?? String(g.workGradeId ?? g.id) })));
            }
            if (divRes.status === "fulfilled" && divRes.value) {
                setDivisions(processLookup(divRes.value));
            }
            if (shiftRes.status === "fulfilled" && shiftRes.value) {
                const rawShifts = extractApiData(shiftRes.value);
                setShifts(rawShifts.map((sh: any) => ({ id: sh.shiftId ?? sh.id, name: sh.shiftName ?? sh.name })).filter((sh: any) => sh.id != null && sh.name != null));
            }
        } catch (error) {
            console.error("Error fetching lookups:", error);
        }
  };

  useEffect(() => {
    fetchReportData();
  }, [viewMode, selectedDate, dateRange]);

  const fetchReportData = async () => {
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

  const handleApply = () => {
    setAppliedFilters({
      division: selectedDivision,
      dept: selectedDept,
      machine: selectedMachine,
      grade: selectedGrade,
      workLoad: selectedWorkLoad,
      shift: selectedShift,
      effMin,
      effMax,
      searchTerm: searchTerm
    });
    setTaskReloadKey((k) => k + 1);
    fetchReportData();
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
        setSelectedWorkLoad([]);
        setSelectedShift([]);
        setEffMin(null);
        setEffMax(null);
        setAppliedFilters({
          division: [],
          dept: [],
          machine: [],
          grade: [],
          workLoad: [],
          shift: [],
          effMin: null,
          effMax: null,
          searchTerm: ""
        });
  };

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const getDatePicker = () => {
        switch (viewMode) {
            case "daily":
                return (
                    <DatePicker
                        value={selectedDate}
                        onChange={(d) => setSelectedDate(d || dayjs())}
                        allowClear={false}
                        style={{ width: "100%", height: 32 }}
                    />
                );
            case "weekly":
                return (
                    <DatePicker
                        picker="week"
                        value={selectedDate}
                        onChange={(d) => setSelectedDate(d || dayjs())}
                        allowClear={false}
                        style={{ width: "100%", height: 32 }}
                    />
                );
            case "monthly":
                return (
                    <DatePicker
                        picker="month"
                        value={selectedDate}
                        onChange={(d) => setSelectedDate(d || dayjs())}
                        allowClear={false}
                        style={{ width: "100%", height: 32 }}
                    />
                );
            case "quarterly":
                return (
                    <DatePicker
                        picker="quarter"
                        value={selectedDate}
                        onChange={(d) => setSelectedDate(d || dayjs())}
                        allowClear={false}
                        style={{ width: "100%", height: 32 }}
                    />
                );
            case "custom":
                return (
                    <RangePicker
                        value={dateRange}
                        onChange={(dates) => setDateRange(dates as any)}
                        style={{ width: "100%", height: 32 }}
                    />
                );
            default:
                return null;
        }
  };

  const [appliedFilters, setAppliedFilters] = useState({
    division: [] as string[],
    dept: [] as string[],
    machine: [] as string[],
    grade: [] as number[],
    workLoad: [] as string[],
    shift: [] as number[],
    effMin: null as number | null,
    effMax: null as number | null,
    searchTerm: ""
  });

  const filteredData = useMemo(() => {
    return data.filter(d => {
      let match = true;
      if (appliedFilters.division.length > 0 && !appliedFilters.division.some(v => (d.division || "").trim().toLowerCase() === v.trim().toLowerCase())) match = false;
      if (appliedFilters.dept.length > 0 && !appliedFilters.dept.includes(d.department)) match = false;
      if (appliedFilters.machine.length > 0) {
          const assignedMachines = (d.machineNo || "").split(",").map(m => m.trim());
          const hasMachine = appliedFilters.machine.some(m => assignedMachines.includes(m));
          if (!hasMachine) match = false;
      }
      if (appliedFilters.grade.length > 0) {
          const gradeNames = appliedFilters.grade.map(id => grades.find(g => g.id === id)?.name).filter(Boolean);
          if (!gradeNames.includes(d.grade)) match = false;
      }
      // Work Load is the machine-capacity status shown in the table: High, Equal or Low.
      if (appliedFilters.workLoad.length > 0 && !appliedFilters.workLoad.includes(d.machineCompareStatus)) match = false;
      if (appliedFilters.shift.length > 0 && !(d.shiftId != null && appliedFilters.shift.includes(d.shiftId))) match = false;
      if (appliedFilters.effMin != null || appliedFilters.effMax != null) {
          // Efficiency is logged as free text ("90", "88.00", "92%"); rows without a number can't match a range.
          const eff = parseFloat(d.efficiencyText);
          if (Number.isNaN(eff)) match = false;
          else {
              if (appliedFilters.effMin != null && eff < appliedFilters.effMin) match = false;
              if (appliedFilters.effMax != null && eff > appliedFilters.effMax) match = false;
          }
      }
      if (appliedFilters.searchTerm) {
          const q = appliedFilters.searchTerm.toLowerCase();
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
  }, [data, appliedFilters, grades]);

  useEffect(() => {
    setCurrentPage(1);
  }, [filteredData]);

  // Order: Division > Salary Category > Department > Shift > Employee.
  const sortedData = useMemo(() => {
    return sortByLevels(filteredData, GROUP_LEVELS, (a, b) =>
      (a.empNo || '').localeCompare(b.empNo || '', undefined, { numeric: true }));
  }, [filteredData]);

  const [viewType, setViewType] = useState<'table' | 'grouped'>('grouped');
  const [expandedKeys, setExpandedKeys] = useState<string[]>([]);

  const groupTree = useMemo(() => buildGroupTree(sortedData, GROUP_LEVELS), [sortedData]);

  // Open the top level (divisions) whenever the data changes.
  useEffect(() => {
    setExpandedKeys(groupTree.map(n => n.key));
  }, [groupTree]);

  const allGroupKeys = useMemo(() => collectGroupKeys(groupTree), [groupTree]);

  const totalEmployees = filteredData.length;
  const betterCount = filteredData.filter(d => d.performance === 'Better').length;
  const goodCount = filteredData.filter(d => d.performance === 'Good').length;
  const badCount = filteredData.filter(d => d.performance === 'Bad').length;
  
  const highCapacityCount = filteredData.filter(d => d.machineCompareStatus === 'High').length;
  const lowCapacityCount = filteredData.filter(d => d.machineCompareStatus === 'Low').length;
  const equalCapacityCount = filteredData.filter(d => d.machineCompareStatus === 'Equal').length;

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

  // Pivoted line data: every department has an entry for 'Better' and 'Good' performance types
  const lineData = useMemo(() => {
    const departments = Array.from(new Set(filteredData.map(d => d.department || 'Unknown'))).sort();
    const performanceTypes = ['Better', 'Good'];
    const counts: Record<string, Record<string, number>> = {};
    filteredData.forEach(d => {
      const dept = d.department || 'Unknown';
      const perf = d.performance || 'Other';
      if (!counts[dept]) counts[dept] = {};
      counts[dept][perf] = (counts[dept][perf] || 0) + 1;
    });
    const result: any[] = [];
    departments.forEach(dept => {
      performanceTypes.forEach(perf => {
        result.push({
          department: dept,
          performance: perf,
          count: (counts[dept] && counts[dept][perf]) || 0,
        });
      });
    });
    return result;
  }, [filteredData]);

  const lineConfig = {
    data: lineData,
    xField: 'department',
    yField: 'count',
    colorField: 'performance',
    style: {
      lineWidth: 2,
    },
    scale: {
      color: {
        domain: ['Better', 'Good'],
        range: ['#52c41a', '#fa8c16'],
      },
      y: {
        min: 0,
        tickCount: 5,
      }
    },
    legend: {
      color: {
        position: 'bottom',
        layout: 'horizontal',
      }
    },
    tooltip: {
      title: 'department',
    },
    axis: {
      y: {
        title: false,
        grid: true,
        gridStroke: '#f0f0f0',
        gridLineWidth: 1,
        labelFormatter: (v: number) => Math.round(v),
      },
      x: {
        title: false,
        labelAutoRotate: false,
        labelAutoHide: true,
      },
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
    {
      title: 'S.No',
      key: 'sno',
      width: 60,
      render: (_: any, __: any, index: number) => (currentPage - 1) * pageSize + index + 1,
    },
    { 
      title: 'Division', 
      dataIndex: 'machineDivision',
      key: 'machineDivision'
    },
    { title: 'Salary Category', dataIndex: 'categoryName', key: 'categoryName', render: (v: string) => v || '-' },
    {
      title: 'Department',
      dataIndex: 'machineDepartment',
      key: 'machineDepartment'
    },
    { title: 'Shift', dataIndex: 'shiftName', key: 'shiftName', render: (v: string) => v || '-' },
    { title: 'Emp ID', dataIndex: 'empNo', key: 'empNo' },
    { title: 'Name', dataIndex: 'empName', key: 'empName' },
    { title: 'Date', dataIndex: 'attendDate', key: 'attendDate' },
    { title: 'Punch In', dataIndex: 'punchInTime', key: 'punchInTime' },
    { title: 'Grade', dataIndex: 'grade', key: 'grade' },
    { title: 'Grade M/C', dataIndex: 'expectedMachineCount', key: 'expectedMachineCount' },
    { title: 'Assigned M/C', dataIndex: 'actualMachineCount', key: 'actualMachineCount' },
    { 
      title: 'Work Load', 
      dataIndex: 'machineCompareStatus',
      key: 'machineCompareStatus',
      render: (val: string) => {
        if (val === 'Low') return <Typography.Text type="danger">Low</Typography.Text>;
        if (val === 'High') return <Typography.Text type="success">High</Typography.Text>;
        return <Typography.Text type="secondary">Equal</Typography.Text>;
      }
    },
    { title: 'Machines', dataIndex: 'machineNo', key: 'machineNo' },
    { title: 'Work Hours', dataIndex: 'workHours', key: 'workHours' },
    { title: 'Efficiency', dataIndex: 'efficiencyText', key: 'efficiencyText' },
    { title: 'Remarks', dataIndex: 'remarks', key: 'remarks', width: 220, ellipsis: true, render: (val: string) => val || '-' },
    { 
      title: 'Performance', 
      dataIndex: 'performance', 
      key: 'performance',
      render: (val: string) => {
        let color = val === 'Better' ? 'success' : (val === 'Bad' ? 'danger' : undefined);
        return <Typography.Text type={color as any} strong>{val}</Typography.Text>;
      }
    }
  ];

  const [exportingPdf, setExportingPdf] = useState(false);
  const [selectedReportType, setSelectedReportType] = useState<'overall' | 'division' | 'grade' | 'machine' | 'category'>('overall');

  const handleDownloadPDF = (reportType: 'overall' | 'division' | 'grade' | 'machine' | 'category' = 'overall') => {
    if (filteredData.length === 0) {
      toastService.warning("No data available to export.");
      return;
    }

    try {
      setExportingPdf(true);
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
      doc.text("Work Performance Comprehensive Report", 14, 26);

      doc.setFontSize(9);
      doc.setTextColor(100, 116, 139);
      const { startDate, endDate } = getDateRange(viewMode, selectedDate, dateRange);
      const periodText = viewMode === "daily" 
        ? `Date: ${selectedDate.format("YYYY-MM-DD")}` 
        : `Period: ${startDate} to ${endDate} (${viewMode.toUpperCase()})`;
      doc.text(periodText, 14, 33);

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
      if (selectedWorkLoad.length > 0) activeFilterList.push(`Work Load: ${selectedWorkLoad.join(", ")}`);
      if (selectedShift.length > 0) {
        const shNames = selectedShift.map(id => shifts.find(sh => sh.id === id)?.name).filter(Boolean).join(", ");
        if (shNames) activeFilterList.push(`Shift: ${shNames}`);
      }
      if (searchTerm) activeFilterList.push(`Search: "${searchTerm}"`);

      if (activeFilterList.length > 0) {
        doc.text(`Filters Applied: ${activeFilterList.join(" | ")}`, 14, 38);
      }

      let nextY = activeFilterList.length > 0 ? 43 : 38;
      const checkPageBreak = (neededHeight: number) => {
        if (nextY + neededHeight > pageHeight - 15) {
          doc.addPage();
          nextY = 20;
        }
      };

      // Summary Metric Boxes (displayed for all report types)
      const boxY = nextY;
      const boxHeight = 16;
      const gap = 4;
      const totalGaps = 6 * gap;
      const boxWidth = (pageWidth - 28 - totalGaps) / 7;

      const metrics = [
        { label: "Total Logged", value: totalEmployees, color: [24, 144, 255] },
        { label: "Better Performance", value: betterCount, color: [56, 158, 13] },
        { label: "Good Performance", value: goodCount, color: [9, 88, 217] },
        { label: "Bad Performance", value: badCount, color: [207, 19, 34] },
        { label: "High Capacity", value: highCapacityCount, color: [56, 158, 13] },
        { label: "Equal Capacity", value: equalCapacityCount, color: [100, 116, 139] },
        { label: "Low Capacity", value: lowCapacityCount, color: [207, 19, 34] },
      ];

      metrics.forEach((m, idx) => {
        const x = 14 + idx * (boxWidth + gap);
        doc.setFillColor(248, 250, 252);
        doc.setDrawColor(226, 232, 240);
        doc.roundedRect(x, boxY, boxWidth, boxHeight, 2, 2, "FD");

        doc.setFontSize(7);
        doc.setTextColor(100, 116, 139);
        doc.text(m.label, x + 4, boxY + 6);

        doc.setFontSize(11);
        doc.setTextColor(m.color[0], m.color[1], m.color[2]);
        doc.text(String(m.value), x + 4, boxY + 13);
      });

      nextY = boxY + boxHeight + 8;

      if (reportType === 'overall') {
      // Table Data
      const tableStartY = nextY;
      const tableRows = sortedData.map((d, index) => [
        String(index + 1),
        d.machineDivision || "-",
        d.categoryName || "-",
        d.machineDepartment || "-",
        d.shiftName || "-",
        d.attendDate || "-",
        d.punchInTime || "-",
        d.empNo || "-",
        d.empName || "-",
        d.grade || "-",
        String(d.expectedMachineCount || 0),
        String(d.actualMachineCount || 0),
        d.machineCompareStatus || "-",
        d.machineNo || "-",
        d.workHours || "-",
        d.efficiencyText || "-",
        d.performance || "-",
        d.remarks || "-"
      ]);

      autoTable(doc, {
        startY: tableStartY,
        head: [["S.No", "Division", "Salary Category", "Department", "Shift", "Date", "Punch In", "Emp ID", "Name", "Grade", "Grade M/C", "Assigned M/C", "Work Load", "Machines", "Work Hrs", "Efficiency", "Performance", "Remarks"]],
        body: tableRows,
        columnStyles: { 17: { cellWidth: 40 } },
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
        bodyStyles: {
          textColor: [71, 85, 105],
        },
        alternateRowStyles: {
          fillColor: [248, 250, 252],
        },
        didParseCell: (data) => {
          if (data.section === 'body') {
            if (data.column.index === 12) { // M/C Compare
              const val = String(data.cell.raw || "");
              if (val === 'Low') data.cell.styles.textColor = [207, 19, 34];
              else if (val === 'High') data.cell.styles.textColor = [56, 158, 13];
            }
            if (data.column.index === 16) { // Performance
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
          }
        },
        didDrawPage: (data) => {
          doc.setFontSize(8);
          doc.setTextColor(148, 163, 184);
          doc.text(`Page ${data.pageNumber}`, pageWidth - 28, pageHeight - 8);
          doc.text("Work Performance Report - Confidential", 14, pageHeight - 8);
        }
      });

      nextY = (doc as any).lastAutoTable.finalY + 15;

      } else if (reportType === 'division') {
      // Group by Division > Salary Category > Department > Shift, one table per shift.
      const pdfTree = buildGroupTree(sortedData, GROUP_LEVELS);
      const headFont = [[24, 43, 73], [51, 65, 85], [71, 85, 105], [100, 116, 139]];

      const drawGroup = (nodes: GroupNode<PerformanceData>[], level: number) => {
        nodes.forEach(node => {
          checkPageBreak(level === GROUP_LEVELS.length - 1 ? 40 : 20);
          doc.setFontSize(level === 0 ? 12 : 10.5);
          const c = headFont[level] || headFont[3];
          doc.setTextColor(c[0], c[1], c[2]);
          doc.setFont("helvetica", "bold");
          doc.text(`${GROUP_LEVELS[level].title}: ${node.label}  (${node.rows.length})`, 14 + level * 4, nextY);

          if (node.children) {
            nextY += 7;
            drawGroup(node.children, level + 1);
            return;
          }

          const rows = node.rows.map((e, index) => [
            String(index + 1),
            e.empNo || "-",
            e.empName || "-",
            e.attendDate || "-",
            e.punchInTime || "-",
            e.grade || "-",
            String(e.expectedMachineCount || 0),
            String(e.actualMachineCount || 0),
            e.machineCompareStatus || "-",
            e.machineNo || "-",
            e.workHours || "-",
            e.efficiencyText || "-",
            e.performance || "-",
            e.remarks || "-"
          ]);

          autoTable(doc, {
            startY: nextY + 3,
            margin: { left: 14 + level * 4 },
            head: [["S.No", "Emp ID", "Name", "Date", "Punch In", "Grade", "Grade M/C", "Assigned M/C", "Work Load", "Machines", "Work Hrs", "Efficiency", "Performance", "Remarks"]],
            body: rows,
            columnStyles: { 13: { cellWidth: 45 } },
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
            bodyStyles: {
              textColor: [71, 85, 105],
            },
            alternateRowStyles: {
              fillColor: [248, 250, 252],
            },
            didParseCell: (data) => {
              if (data.section === 'body') {
                if (data.column.index === 8) { // Work Load
                  const val = String(data.cell.raw || "");
                  if (val === 'Low') data.cell.styles.textColor = [207, 19, 34];
                  else if (val === 'High') data.cell.styles.textColor = [56, 158, 13];
                }
                if (data.column.index === 12) { // Performance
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
              }
            }
          });
          nextY = (doc as any).lastAutoTable.finalY + 8;
        });
        nextY += 2;
      };

      drawGroup(pdfTree, 0);

      } else if (reportType === 'machine') {
      // 2. Group by Machine
      const groupedByMachine: Record<string, any[]> = {};
      filteredData.forEach(d => {
        const mac = d.machineNo || "Unassigned Machine";
        if (!groupedByMachine[mac]) groupedByMachine[mac] = [];
        groupedByMachine[mac].push(d);
      });

      Object.keys(groupedByMachine).sort().forEach(mac => {
        checkPageBreak(30);
        doc.setFontSize(11);
        doc.setTextColor(15, 23, 42);
        doc.setFont("helvetica", "bold");
        doc.text(`Machine: ${mac}`, 14, nextY);

        const employees = groupedByMachine[mac];
        const rows = employees.map((e, index) => [
            String(index + 1),
            e.empNo || "-", 
            e.empName || "-", 
            e.machineDivision || "-",
            e.machineDepartment || "-",
            e.attendDate || "-",
            e.punchInTime || "-",
            e.grade || "-",
            String(e.expectedMachineCount || 0),
            String(e.actualMachineCount || 0),
            e.machineCompareStatus || "-",
            e.workHours || "-",
            e.efficiencyText || "-",
            e.performance || "-"
        ]);

        autoTable(doc, {
            startY: nextY + 4,
            head: [["S.No", "Emp ID", "Name", "Division", "Department", "Date", "Punch In", "Grade", "Grade M/C", "Assigned M/C", "Work Load", "Work Hrs", "Efficiency", "Performance"]],
            body: rows,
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
            bodyStyles: {
              textColor: [71, 85, 105],
            },
            alternateRowStyles: {
              fillColor: [248, 250, 252],
            },
            didParseCell: (data) => {
              if (data.section === 'body') {
                if (data.column.index === 10) { // M/C Compare
                  const val = String(data.cell.raw || "");
                  if (val === 'Low') data.cell.styles.textColor = [207, 19, 34];
                  else if (val === 'High') data.cell.styles.textColor = [56, 158, 13];
                }
                if (data.column.index === 13) { // Performance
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
              }
            }
        });
        nextY = (doc as any).lastAutoTable.finalY + 10;
      });

      } else if (reportType === 'grade') {
      // 3. Group by Grade
      const groupedByGrade: Record<string, any[]> = {};
      filteredData.forEach(d => {
        const grd = d.grade || "Unassigned Grade";
        if (!groupedByGrade[grd]) groupedByGrade[grd] = [];
        groupedByGrade[grd].push(d);
      });

      Object.keys(groupedByGrade).sort().forEach(grd => {
        checkPageBreak(30);
        doc.setFontSize(11);
        doc.setTextColor(15, 23, 42);
        doc.setFont("helvetica", "bold");
        doc.text(`Grade: ${grd}`, 14, nextY);

        const employees = groupedByGrade[grd];
        const rows = employees.map((e, index) => [
            String(index + 1),
            e.empNo || "-", 
            e.empName || "-", 
            e.machineDivision || "-",
            e.machineDepartment || "-",
            e.attendDate || "-",
            e.punchInTime || "-",
            String(e.expectedMachineCount || 0),
            String(e.actualMachineCount || 0),
            e.machineCompareStatus || "-",
            e.machineNo || "-",
            e.workHours || "-",
            e.efficiencyText || "-",
            e.performance || "-"
        ]);

        autoTable(doc, {
            startY: nextY + 4,
            head: [["S.No", "Emp ID", "Name", "Division", "Department", "Date", "Punch In", "Grade M/C", "Assigned M/C", "Work Load", "Machines", "Work Hrs", "Efficiency", "Performance"]],
            body: rows,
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
            bodyStyles: {
              textColor: [71, 85, 105],
            },
            alternateRowStyles: {
              fillColor: [248, 250, 252],
            },
            didParseCell: (data) => {
              if (data.section === 'body') {
                if (data.column.index === 9) { // M/C Compare
                  const val = String(data.cell.raw || "");
                  if (val === 'Low') data.cell.styles.textColor = [207, 19, 34];
                  else if (val === 'High') data.cell.styles.textColor = [56, 158, 13];
                }
                if (data.column.index === 13) { // Performance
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
              }
            }
        });
        nextY = (doc as any).lastAutoTable.finalY + 10;
      });
      } else if (reportType === 'category') {
      // 5. Group by Salary Category
      const groupedByCategory: Record<string, any[]> = {};
      filteredData.forEach(d => {
        const cat = d.categoryName || "Unassigned Category";
        if (!groupedByCategory[cat]) groupedByCategory[cat] = [];
        groupedByCategory[cat].push(d);
      });

      Object.keys(groupedByCategory).sort().forEach(cat => {
        checkPageBreak(30);
        doc.setFontSize(11);
        doc.setTextColor(15, 23, 42);
        doc.setFont("helvetica", "bold");
        doc.text(`Salary Category: ${cat}`, 14, nextY);

        const employees = groupedByCategory[cat];
        const rows = employees.map((e, index) => [
            String(index + 1),
            e.empNo || "-", 
            e.empName || "-", 
            e.machineDivision || "-",
            e.machineDepartment || "-",
            e.grade || "-",
            e.attendDate || "-",
            e.punchInTime || "-",
            String(e.expectedMachineCount || 0),
            String(e.actualMachineCount || 0),
            e.machineCompareStatus || "-",
            e.machineNo || "-",
            e.workHours || "-",
            e.efficiencyText || "-",
            e.performance || "-"
        ]);

        autoTable(doc, {
            startY: nextY + 4,
            head: [["S.No", "Emp ID", "Name", "Division", "Department", "Grade", "Date", "Punch In", "Grade M/C", "Assigned M/C", "Work Load", "Machines", "Work Hrs", "Efficiency", "Performance"]],
            body: rows,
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
            bodyStyles: {
              textColor: [71, 85, 105],
            },
            alternateRowStyles: {
              fillColor: [248, 250, 252],
            },
            didParseCell: (data) => {
              if (data.section === 'body') {
                if (data.column.index === 10) { // M/C Compare
                  const val = String(data.cell.raw || "");
                  if (val === 'Low') data.cell.styles.textColor = [207, 19, 34];
                  else if (val === 'High') data.cell.styles.textColor = [56, 158, 13];
                }
                if (data.column.index === 14) { // Performance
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
              }
            }
        });
        nextY = (doc as any).lastAutoTable.finalY + 10;
      });
      }

      doc.setFont("helvetica", "normal");

      let finalY = (doc as any).lastAutoTable?.finalY || nextY || 40;
      const currentPageHeight = doc.internal.pageSize.getHeight();
      if (finalY + 50 > currentPageHeight) {
          doc.addPage();
          finalY = 40;
      } else {
          finalY += 40;
      }

      doc.setFontSize(10);
      doc.setTextColor(24, 43, 73);
      doc.setFont("helvetica", "bold");
      
      const lineY = finalY - 8;
      doc.setDrawColor(100);
      doc.setLineWidth(0.5);
      
      // Supervisor (Left)
      doc.text("Supervisor", 40, finalY, { align: "center" });
      doc.line(20, lineY, 60, lineY);
      
      // Manager (Center)
      doc.text("Manager", pageWidth / 2, finalY, { align: "center" });
      doc.line(pageWidth / 2 - 25, lineY, pageWidth / 2 + 25, lineY);
      
      // General Manager (Right)
      doc.text("General Manager", pageWidth - 40, finalY, { align: "center" });
      doc.line(pageWidth - 65, lineY, pageWidth - 15, lineY);

      const fileName = `Work_Performance_Report_${dayjs().format("YYYY-MM-DD_HHmm")}.pdf`;
      doc.save(fileName);
      toastService.success("PDF report downloaded successfully!");
    } catch (err) {
      console.error("Error generating PDF:", err);
      toastService.error("Failed to generate PDF report.");
    } finally {
      setExportingPdf(false);
    }
  };

  // Leaf table: the grouping columns are shown by the headers, so drop them here.
  const leafColumns = useMemo(() => {
    const hidden = ['machineDivision', 'categoryName', 'machineDepartment', 'shiftName'];
    return columns
      .filter(c => !hidden.includes(c.key as string))
      .map(c => c.key === 'sno' ? { ...c, render: (_: any, __: any, index: number) => index + 1 } : c);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPage, pageSize]);

  return (
    <div className="performance-dashboard-container">
      <Row className="header-row">
        <Col span={24}>
          <Flex justify="space-between" align="center" wrap="wrap" gap="middle">
            <Flex align="center" gap="large">
              <span
                onClick={() => navigate("/reports")}
                style={{
                  cursor: "pointer",
                  color: "black",
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  fontSize: "16px",
                  fontWeight: 500,
                }}
              >
                <ArrowLeftOutlined /> Back
              </span>
              <div>
                <Title level={2} style={{ margin: 0 }}>
                  Performance Reports
                </Title>
                <Breadcrumb
                  style={{ marginTop: "4px" }}
                  items={[
                    { title: <HomeOutlined style={{ cursor: "pointer" }} />, onClick: () => navigate("/") },
                    { title: <a onClick={() => navigate("/reports")}>Reports</a> },
                    { title: "Performance Reports" },
                  ]}
                />
              </div>
            </Flex>
            <Flex align="center" gap="small">
              <Radio.Group value={workMode} onChange={(e) => setWorkMode(e.target.value)} optionType="button" buttonStyle="solid">
                <Radio.Button value="machine"><MachineIcon /> Machine Work</Radio.Button>
                <Radio.Button value="task"><LabourerIcon /> Task Work</Radio.Button>
              </Radio.Group>
              <Select
                value={selectedReportType}
                onChange={(val) => setSelectedReportType(val)}
                style={{ width: 220 }}
                options={[
                  { value: 'overall', label: 'Overall' },
                  { value: 'division', label: 'Order by Division, Category, Dept & Shift' },
                  { value: 'grade', label: 'Order by Grade' },
                  { value: 'machine', label: 'Order by Machine' },
                  { value: 'category', label: 'Order by Salary Category' },
                ]}
              />
              <Button
                type="primary"
                icon={<FilePdfOutlined />}
                loading={exportingPdf}
                onClick={() => handleDownloadPDF(selectedReportType)}
              >
                Export Report
              </Button>
            </Flex>
          </Flex>
        </Col>
      </Row>

      <div style={{ background: "#fff", borderRadius: 12, border: "1px solid rgba(144,144,144,0.08)", boxShadow: "0 4px 20px rgba(0,0,0,0.02)", padding: "16px 20px", marginBottom: 0 }}>
        <div className="filter-bar">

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

          <div className={`field ${viewMode === 'custom' ? 'date-period' : ''}`}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Select Period</div>
            <div style={{ width: "100%" }}>{getDatePicker()}</div>
          </div>

          <div className="field">
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Branch</div>
            <Select
              mode="multiple"
              maxTagCount="responsive"
              placeholder="All Branches"
              allowClear
              showSearch
              optionFilterProp="label"
              style={{ width: "100%", height: 32 }}
              value={selectedBranch}
              onChange={(v) => setSelectedBranch(v || [])}
              options={branches.map((b) => ({ label: b.name, value: b.id }))}
            />
          </div>

          <div className="field">
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Division</div>
            <Select
              mode="multiple"
              maxTagCount="responsive"
              placeholder="All Divisions"
              allowClear
              showSearch
              optionFilterProp="label"
              style={{ width: "100%", height: 32 }}
              value={selectedDivision}
              onChange={(v) => setSelectedDivision(v || [])}
              options={divisions.map((d) => ({ label: d.name, value: d.name }))}
            />
          </div>

          <div className="field">
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Department</div>
            <Select
              mode="multiple"
              maxTagCount="responsive"
              placeholder="All Departments"
              allowClear
              showSearch
              optionFilterProp="label"
              style={{ width: "100%", height: 32 }}
              value={selectedDept}
              onChange={(v) => setSelectedDept(v || [])}
              options={departments.map((d) => ({ label: d.name, value: d.name }))}
            />
          </div>

          <div className="field">
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Designation</div>
            <Select
              mode="multiple"
              maxTagCount="responsive"
              placeholder="All Designations"
              allowClear
              showSearch
              optionFilterProp="label"
              style={{ width: "100%", height: 32 }}
              value={selectedDesig}
              onChange={(v) => setSelectedDesig(v || [])}
              options={designations.map((d) => ({ label: d.name, value: d.name }))}
            />
          </div>

          <div className="field">
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Salary Category</div>
            <Select
              mode="multiple"
              maxTagCount="responsive"
              placeholder="All Categories"
              allowClear
              showSearch
              optionFilterProp="label"
              style={{ width: "100%", height: 32 }}
              value={selectedCategory}
              onChange={(v) => setSelectedCategory(v || [])}
              options={categories.map((c) => ({ label: c.name, value: c.id }))}
            />
          </div>

          <div className="field">
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Machine</div>
            <Select
              mode="multiple"
              maxTagCount="responsive"
              placeholder="All Machines"
              allowClear
              showSearch
              optionFilterProp="label"
              style={{ width: "100%", height: 32 }}
              value={selectedMachine}
              onChange={(v) => setSelectedMachine(v || [])}
              options={machines.map((m) => ({ label: m.machineNo || m.name, value: m.machineNo || m.name }))}
            />
          </div>

          <div className="field">
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Work Grade</div>
            <Select
              mode="multiple"
              maxTagCount="responsive"
              placeholder="All Grades"
              allowClear
              showSearch
              optionFilterProp="label"
              style={{ width: "100%", height: 32 }}
              value={selectedGrade}
              onChange={(v) => setSelectedGrade(v || [])}
              options={grades.map((g) => ({ label: g.name, value: g.id }))}
            />
          </div>

          <div className="field">
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Work Load</div>
            <Select
              mode="multiple"
              maxTagCount="responsive"
              placeholder="All Loads"
              allowClear
              style={{ width: "100%", height: 32 }}
              value={selectedWorkLoad}
              onChange={(v) => setSelectedWorkLoad(v || [])}
              options={[
                { label: "High", value: "High" },
                { label: "Equal", value: "Equal" },
                { label: "Low", value: "Low" },
              ]}
            />
          </div>

          <div className="field">
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Shift</div>
            <Select
              mode="multiple"
              maxTagCount="responsive"
              placeholder="All Shifts"
              allowClear
              showSearch
              optionFilterProp="label"
              style={{ width: "100%", height: 32 }}
              value={selectedShift}
              onChange={(v) => setSelectedShift(v || [])}
              options={shifts.map((sh) => ({ label: sh.name, value: sh.id }))}
            />
          </div>

          <div className="field">
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Efficiency ≥</div>
            <InputNumber
              value={effMin}
              onChange={(v) => setEffMin(v)}
              onPressEnter={handleApply}
              placeholder="Min"
              style={{ width: "100%", height: 32 }}
            />
          </div>

          <div className="field">
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Efficiency ≤</div>
            <InputNumber
              value={effMax}
              onChange={(v) => setEffMax(v)}
              onPressEnter={handleApply}
              placeholder="Max"
              style={{ width: "100%", height: 32 }}
            />
          </div>

          <div className="field search" style={{ gridColumn: "span 2" }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Search</div>
            <Input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onPressEnter={handleApply}
              prefix={<SearchOutlined style={{ color: "#bfbfbf" }} />}
              placeholder="Search employee or machine..."
              allowClear
              autoComplete="off"
              style={{ width: "100%", height: "32px" }}
            />
          </div>

          <div className="actions">
            <Tooltip title="Apply Filters">
              <Button
                type="primary"
                className="apply-btn"
                icon={<SearchOutlined />}
                onClick={handleApply}
                loading={loading}
                style={{ minWidth: 'auto', whiteSpace: 'nowrap' }}
              >
                {!isMobile && <span className="btn-text">Apply</span>}
              </Button>
            </Tooltip>
            <Tooltip title="Reset all filters">
              <Button
                className="reset-btn"
                icon={<ReloadOutlined />}
                onClick={handleReset}
                style={{ minWidth: 'auto', whiteSpace: 'nowrap' }}
              >
                {!isMobile && <span className="btn-text">Reset</span>}
              </Button>
            </Tooltip>
          </div>

        </div>
      </div>

      <Divider style={{ margin: "24px 0" }} />

      {workMode === 'task' ? (
        <TaskPerformanceView
          startDate={getDateRange(viewMode, selectedDate, dateRange).startDate}
          endDate={getDateRange(viewMode, selectedDate, dateRange).endDate}
          reloadKey={taskReloadKey}
          divisions={appliedFilters.division}
          departments={appliedFilters.dept}
          searchTerm={appliedFilters.searchTerm}
        />
      ) : (<>
      <Row gutter={[16, 16]} style={{ marginBottom: '24px' }}>
        <Col xs={12} sm={8} md={3} lg={3}>
          <Card variant="borderless" styles={{ body: { padding: '16px 20px' } }}>
            <div style={{ color: '#595959', fontSize: 12, fontWeight: 500, marginBottom: 4 }}>Total Logged</div>
            <div style={{ fontSize: 24, fontWeight: 600, color: '#262626', display: 'flex', alignItems: 'center', gap: 8 }}>
              <UserOutlined style={{ color: '#1890ff', fontSize: 20 }} />
              {totalEmployees}
            </div>
          </Card>
        </Col>
        <Col xs={12} sm={8} md={3} lg={3}>
          <Card variant="borderless" styles={{ body: { padding: '16px 20px' } }}>
            <div style={{ color: '#595959', fontSize: 12, fontWeight: 500, marginBottom: 4 }}>Better Performance</div>
            <div style={{ fontSize: 24, fontWeight: 600, color: '#262626', display: 'flex', alignItems: 'center', gap: 8 }}>
              <CheckCircleOutlined style={{ color: '#389e0d', fontSize: 20 }} />
              {betterCount}
            </div>
          </Card>
        </Col>
        <Col xs={12} sm={8} md={3} lg={3}>
          <Card variant="borderless" styles={{ body: { padding: '16px 20px' } }}>
            <div style={{ color: '#595959', fontSize: 12, fontWeight: 500, marginBottom: 4 }}>Good Performance</div>
            <div style={{ fontSize: 24, fontWeight: 600, color: '#262626', display: 'flex', alignItems: 'center', gap: 8 }}>
              <InfoCircleOutlined style={{ color: '#0958d9', fontSize: 20 }} />
              {goodCount}
            </div>
          </Card>
        </Col>
        <Col xs={12} sm={8} md={3} lg={3}>
          <Card variant="borderless" styles={{ body: { padding: '16px 20px' } }}>
            <div style={{ color: '#595959', fontSize: 12, fontWeight: 500, marginBottom: 4 }}>Bad Performance</div>
            <div style={{ fontSize: 24, fontWeight: 600, color: '#262626', display: 'flex', alignItems: 'center', gap: 8 }}>
              <CloseCircleOutlined style={{ color: '#cf1322', fontSize: 20 }} />
              {badCount}
            </div>
          </Card>
        </Col>
        <Col xs={12} sm={8} md={4} lg={4}>
          <Card variant="borderless" styles={{ body: { padding: '16px 20px' } }}>
            <div style={{ color: '#595959', fontSize: 12, fontWeight: 500, marginBottom: 4 }}>High Capacity</div>
            <div style={{ fontSize: 24, fontWeight: 600, color: '#262626', display: 'flex', alignItems: 'center', gap: 8 }}>
              <CheckCircleOutlined style={{ color: '#389e0d', fontSize: 20 }} />
              {highCapacityCount}
            </div>
          </Card>
        </Col>
        <Col xs={12} sm={8} md={4} lg={4}>
          <Card variant="borderless" styles={{ body: { padding: '16px 20px' } }}>
            <div style={{ color: '#595959', fontSize: 12, fontWeight: 500, marginBottom: 4 }}>Equal Capacity</div>
            <div style={{ fontSize: 24, fontWeight: 600, color: '#262626', display: 'flex', alignItems: 'center', gap: 8 }}>
              <InfoCircleOutlined style={{ color: '#8c8c8c', fontSize: 20 }} />
              {equalCapacityCount}
            </div>
          </Card>
        </Col>
        <Col xs={12} sm={8} md={4} lg={4}>
          <Card variant="borderless" styles={{ body: { padding: '16px 20px' } }}>
            <div style={{ color: '#595959', fontSize: 12, fontWeight: 500, marginBottom: 4 }}>Low Capacity</div>
            <div style={{ fontSize: 24, fontWeight: 600, color: '#262626', display: 'flex', alignItems: 'center', gap: 8 }}>
              <CloseCircleOutlined style={{ color: '#cf1322', fontSize: 20 }} />
              {lowCapacityCount}
            </div>
          </Card>
        </Col>
      </Row>



      <Card 
        title="Individual Employee Performance" 
        className="employee-table-card"
        extra={
          <Flex align="center" gap="small" wrap="wrap">
            <Segmented
              size="small"
              value={viewType}
              onChange={(v) => setViewType(v as 'table' | 'grouped')}
              options={[
                { label: 'Grouped', value: 'grouped' },
                { label: 'Table', value: 'table' },
              ]}
            />
            {viewType === 'grouped' && (
              <>
                <Button size="small" onClick={() => setExpandedKeys(allGroupKeys)}>Expand all</Button>
                <Button size="small" onClick={() => setExpandedKeys([])}>Collapse all</Button>
              </>
            )}
            <Button
              type="primary"
              ghost
              icon={<FilePdfOutlined />}
              onClick={() => handleDownloadPDF('overall')}
              loading={exportingPdf}
              size="small"
            >
              Export PDF
            </Button>
          </Flex>
        }
      >
        {viewType === 'grouped' ? (
          <Spin spinning={loading}>
            {groupTree.length > 0
              ? (
                <GroupedView<PerformanceData>
                  tree={groupTree}
                  levels={GROUP_LEVELS}
                  expandedKeys={expandedKeys}
                  onExpandedChange={setExpandedKeys}
                  performanceOf={(r) => r.performance}
                  renderLeaf={(rows) => (
                    <Table
                      columns={leafColumns}
                      dataSource={rows}
                      rowKey="id"
                      size="small"
                      pagination={false}
                      scroll={{ x: 'max-content' }}
                      bordered
                    />
                  )}
                />
              )
              : <Empty description="No performance records for the selected filters" />}
          </Spin>
        ) : (
          <Table
            columns={columns}
            dataSource={sortedData}
            rowKey="id"
            loading={loading}
            pagination={{
              current: currentPage,
              pageSize: pageSize,
              showSizeChanger: true,
              pageSizeOptions: ['10', '20', '50', '100'],
              onChange: (page, size) => {
                setCurrentPage(page);
                if (size) setPageSize(size);
              }
            }}
            scroll={{ x: 'max-content' }}
            bordered
          />
        )}
      </Card>
      </>)}
    </div>
  );
};

export default PerformanceDashboard;

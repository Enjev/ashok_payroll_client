import React, { useState, useEffect, useMemo } from 'react';
import { Card, Col, Row, Typography, DatePicker, Select, Button, Table, Flex, Statistic, Breadcrumb, Input, Tooltip, Divider, Grid, Radio, InputNumber, Empty, Spin } from 'antd';
import ReportToolbar, { OrderByControl, ViewType } from './ReportToolbar';
import TaskPerformanceView from './TaskPerformanceView';
import { ApiGroup, EMPTY_RESULT, GroupedResult, GroupedView, collectGroupKeys, flattenRows, levelTitle } from './PerformanceGroups';
import { MachineIcon, LabourerIcon } from '../../Employee/MachineAssignment/workModeIcons';
import { Pie, Column, Line } from '@ant-design/plots';
import { HomeOutlined, ArrowLeftOutlined, SearchOutlined, CheckCircleOutlined, CloseCircleOutlined, InfoCircleOutlined, UserOutlined, ReloadOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import dayjs, { Dayjs } from 'dayjs';
import quarterOfYear from "dayjs/plugin/quarterOfYear";
import weekOfYear from "dayjs/plugin/weekOfYear";
import advancedFormat from "dayjs/plugin/advancedFormat";
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { superAdmin } from '../../../services/api.services';
import type { PerformanceFilterRequest } from '../../../services/api.services';
import toastService from '../../../utils/toastService';
import './PerformanceDashboard.css';
import { viewJsPdf } from '../../../utils/viewJsPdf';
import { downloadExcelReport } from '../../../utils/tableExport';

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
  performance: string;
  remarks?: string;
  machineDivision?: string;
  machineDepartment?: string;
  grade?: string;
  categoryName?: string;
}

// The filters as last applied; they go to the API, which filters and groups.
interface AppliedFilters {
  branch: number[];
  division: string[];
  dept: string[];
  desig: string[];
  category: number[];
  machine: string[];
  grade: number[];
  workLoad: string[];
  shift: number[];
  effMin: number | null;
  effMax: number | null;
  searchTerm: string;
}

const EMPTY_FILTERS: AppliedFilters = {
  branch: [], division: [], dept: [], desig: [], category: [], machine: [], grade: [], workLoad: [], shift: [],
  effMin: null, effMax: null, searchTerm: "",
};

const PerformanceDashboard: React.FC = () => {
  const navigate = useNavigate();
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  const [loading, setLoading] = useState(false);
  const [grouped, setGrouped] = useState<GroupedResult<PerformanceData>>(EMPTY_RESULT<PerformanceData>());
  
  const [workMode, setWorkMode] = useState<'machine' | 'task'>('machine');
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

  const handleApply = () => {
    setAppliedFilters({
      branch: selectedBranch,
      division: selectedDivision,
      dept: selectedDept,
      desig: selectedDesig,
      category: selectedCategory,
      machine: selectedMachine,
      grade: selectedGrade,
      workLoad: selectedWorkLoad,
      shift: selectedShift,
      effMin,
      effMax,
      searchTerm,
    });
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
        setAppliedFilters(EMPTY_FILTERS);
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

  const [appliedFilters, setAppliedFilters] = useState<AppliedFilters>(EMPTY_FILTERS);

  // How the API groups and orders the report. It drives the screen and the exported PDF alike.
  type ReportType = 'overall' | 'grade' | 'machine' | 'category' | 'employee';
  const [selectedReportType, setSelectedReportType] = useState<ReportType>('overall');
  // Grade and machine grouping only exist for machine work.
  const reportType: ReportType =
    workMode === 'task' && (selectedReportType === 'grade' || selectedReportType === 'machine') ? 'overall' : selectedReportType;

  // Everything the API needs. It filters and groups, so a new object means a fresh fetch.
  const request = useMemo<PerformanceFilterRequest>(() => {
    const { startDate, endDate } = getDateRange(viewMode, selectedDate, dateRange);
    return {
      startDate,
      endDate,
      branchIds: appliedFilters.branch,
      divisions: appliedFilters.division,
      departments: appliedFilters.dept,
      designations: appliedFilters.desig,
      categoryIds: appliedFilters.category,
      shiftIds: appliedFilters.shift,
      machines: appliedFilters.machine,
      gradeIds: appliedFilters.grade,
      workLoads: appliedFilters.workLoad,
      effMin: appliedFilters.effMin,
      effMax: appliedFilters.effMax,
      search: appliedFilters.searchTerm.trim() || undefined,
      groupBy: reportType.toUpperCase() as NonNullable<PerformanceFilterRequest['groupBy']>,
    };
  }, [viewMode, selectedDate, dateRange, appliedFilters, reportType]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    superAdmin
      .getPerformanceGrouped(request)
      .then((res: GroupedResult<PerformanceData>) => {
        if (!cancelled) setGrouped(res || EMPTY_RESULT<PerformanceData>());
      })
      .catch((error: any) => {
        if (!cancelled) toastService.error(typeof error === 'string' ? error : 'Failed to load performance data');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [request]);

  // The employees in the order the API sent them: Division > Department > Shift > employee.
  const flatRows = useMemo(() => flattenRows(grouped.groups), [grouped]);
  const filteredData = flatRows;

  useEffect(() => {
    setCurrentPage(1);
  }, [flatRows]);

  const [viewType, setViewType] = useState<ViewType>('grouped');
  const [expandedKeys, setExpandedKeys] = useState<string[]>([]);

  // Open the divisions whenever new data arrives.
  useEffect(() => {
    setExpandedKeys(grouped.groups.map(g => g.key));
  }, [grouped]);

  const allGroupKeys = useMemo(() => collectGroupKeys(grouped.groups), [grouped]);

  const totalEmployees = grouped.summary.total;
  const betterCount = grouped.summary.better;
  const goodCount = grouped.summary.good;
  const badCount = grouped.summary.bad;

  const highCapacityCount = grouped.summary.highCapacity;
  const lowCapacityCount = grouped.summary.lowCapacity;
  const equalCapacityCount = grouped.summary.equalCapacity;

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
    {
      title: 'Department',
      dataIndex: 'machineDepartment',
      key: 'machineDepartment'
    },
    { title: 'Shift', dataIndex: 'shiftName', key: 'shiftName', render: (v: string) => v || '-' },
    { title: 'Emp ID', dataIndex: 'empNo', key: 'empNo' },
    { title: 'Name', dataIndex: 'empName', key: 'empName' },
    { title: 'Salary Category', dataIndex: 'categoryName', key: 'categoryName', render: (v: string) => v || '-' },
    { title: 'Date', dataIndex: 'attendDate', key: 'attendDate' },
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
  const [exportingExcel, setExportingExcel] = useState(false);

  const orderBy: OrderByControl = {
    value: reportType,
    onChange: (value) => setSelectedReportType(value as ReportType),
    options: [
      { value: 'overall', label: 'Division, Department & Shift' },
      ...(workMode === 'machine' ? [
        { value: 'grade', label: 'Grade' },
        { value: 'machine', label: 'Machine' },
      ] : []),
      { value: 'category', label: 'Salary Category' },
      { value: 'employee', label: 'Employee & Shift' },
    ],
  };

  const periodText = () => {
    const { startDate, endDate } = getDateRange(viewMode, selectedDate, dateRange);
    return viewMode === "daily"
      ? `Date: ${startDate}`
      : `Period: ${startDate} to ${endDate} (${viewMode.toUpperCase()})`;
  };

  // The filters behind the rows on screen (not ones picked but not yet applied), for the exports.
  const describeFilters = () => {
    const f = appliedFilters;
    const names = (ids: number[], list: any[]) => ids.map(id => list.find(x => x.id === id)?.name ?? id).join(", ");
    const parts: string[] = [];
    if (f.branch.length) parts.push(`Branch: ${names(f.branch, branches)}`);
    if (f.division.length) parts.push(`Division: ${f.division.join(", ")}`);
    if (f.dept.length) parts.push(`Department: ${f.dept.join(", ")}`);
    if (f.desig.length) parts.push(`Designation: ${f.desig.join(", ")}`);
    if (f.category.length) parts.push(`Salary Category: ${names(f.category, categories)}`);
    if (f.machine.length) parts.push(`Machine: ${f.machine.join(", ")}`);
    if (f.grade.length) parts.push(`Grade: ${names(f.grade, grades)}`);
    if (f.workLoad.length) parts.push(`Work Load: ${f.workLoad.join(", ")}`);
    if (f.shift.length) parts.push(`Shift: ${names(f.shift, shifts)}`);
    if (f.effMin != null) parts.push(`Efficiency >= ${f.effMin}`);
    if (f.effMax != null) parts.push(`Efficiency <= ${f.effMax}`);
    if (f.searchTerm.trim()) parts.push(`Search: "${f.searchTerm.trim()}"`);
    return parts.join(" | ");
  };

  // One flat sheet, rows in the chosen order, so it can be filtered and totalled in Excel.
  const handleDownloadExcel = async () => {
    if (flatRows.length === 0) {
      toastService.warning("No data available to export.");
      return;
    }

    try {
      setExportingExcel(true);

      const sheetColumns: { head: string; width: number; value: (e: PerformanceData, i: number) => string | number }[] = [
        { head: "S.No", width: 7, value: (_, i) => i + 1 },
        { head: "Division", width: 18, value: e => e.machineDivision || "-" },
        { head: "Department", width: 20, value: e => e.machineDepartment || "-" },
        { head: "Shift", width: 14, value: e => e.shiftName || "-" },
        { head: "Salary Category", width: 18, value: e => e.categoryName || "-" },
        { head: "Emp ID", width: 11, value: e => e.empNo || "-" },
        { head: "Name", width: 26, value: e => e.empName || "-" },
        { head: "Date", width: 13, value: e => e.attendDate || "-" },
        { head: "Grade", width: 9, value: e => e.grade || "-" },
        { head: "Grade M/C", width: 11, value: e => e.expectedMachineCount || 0 },
        { head: "Assigned M/C", width: 13, value: e => e.actualMachineCount || 0 },
        { head: "Work Load", width: 11, value: e => e.machineCompareStatus || "-" },
        { head: "Machines", width: 22, value: e => e.machineNo || "-" },
        { head: "Efficiency", width: 11, value: e => e.efficiencyText || "-" },
        { head: "Remarks", width: 40, value: e => e.remarks || "-" },
        { head: "Performance", width: 14, value: e => e.performance || "-" },
      ];

      const filtersText = describeFilters();
      await downloadExcelReport({
        filename: `Work_Performance_Report_${dayjs().format("YYYY-MM-DD_HHmm")}.xlsx`,
        sheetName: "Work Performance",
        titleLines: [
          "Ashok Textile Mills Pvt Ltd",
          "Work Performance Report",
          `${periodText()}  |  Order by: ${orderBy.options.find(o => o.value === reportType)?.label}`,
          ...(filtersText ? [`Filters: ${filtersText}`] : []),
          `Total ${totalEmployees}  |  Better ${betterCount}, Good ${goodCount}, Bad ${badCount}  |  Load: High ${highCapacityCount}, Equal ${equalCapacityCount}, Low ${lowCapacityCount}`,
        ],
        columns: sheetColumns,
        rows: flatRows.map((e, i) => sheetColumns.map(c => c.value(e, i))),
      });
      toastService.success("Excel report ready");
    } catch (err) {
      console.error("Error generating Excel:", err);
      toastService.error("Failed to generate Excel report.");
    } finally {
      setExportingExcel(false);
    }
  };

  const handleDownloadPDF = () => {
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
      doc.text(periodText(), 14, 33);

      // Active filters line
      const filtersText = describeFilters();
      if (filtersText) {
        doc.text(`Filters Applied: ${filtersText}`, 14, 38);
      }

      let nextY = filtersText ? 43 : 38;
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

      // The API already grouped and ordered the rows for the chosen report; this only draws that tree.
      const tree = grouped;
      if (!tree.groups.length) {
        toastService.warning("No data available to export.");
        return;
      }

      type PdfColumn = { head: string; value: (e: PerformanceData) => string; hideIn: ReportType[] };
      const allColumns: PdfColumn[] = [
        { head: "Emp ID", value: e => e.empNo || "-", hideIn: ['employee'] },
        { head: "Name", value: e => e.empName || "-", hideIn: ['employee'] },
        { head: "Division", value: e => e.machineDivision || "-", hideIn: ['overall'] },
        { head: "Department", value: e => e.machineDepartment || "-", hideIn: ['overall'] },
        { head: "Shift", value: e => e.shiftName || "-", hideIn: ['overall', 'employee'] },
        { head: "Date", value: e => e.attendDate || "-", hideIn: [] },
        { head: "Grade", value: e => e.grade || "-", hideIn: ['grade'] },
        { head: "Grade M/C", value: e => String(e.expectedMachineCount || 0), hideIn: [] },
        { head: "Assigned M/C", value: e => String(e.actualMachineCount || 0), hideIn: [] },
        { head: "Work Load", value: e => e.machineCompareStatus || "-", hideIn: [] },
        { head: "Machines", value: e => e.machineNo || "-", hideIn: ['machine'] },
        { head: "Efficiency", value: e => e.efficiencyText || "-", hideIn: [] },
        { head: "Remarks", value: e => e.remarks || "-", hideIn: ['grade', 'machine', 'category', 'employee'] },
        { head: "Performance", value: e => e.performance || "-", hideIn: [] },
      ];
      const columns = allColumns.filter(c => !c.hideIn.includes(reportType));
      const loadCol = columns.findIndex(c => c.head === "Work Load");
      const perfCol = columns.findIndex(c => c.head === "Performance");
      const remarksCol = columns.findIndex(c => c.head === "Remarks");
      const headFont = [[24, 43, 73], [51, 65, 85], [71, 85, 105]];

      const drawGroup = (nodes: ApiGroup<PerformanceData>[], level: number) => {
        nodes.forEach(node => {
          checkPageBreak(node.children && node.children.length ? 20 : 40);
          const c = headFont[level] || headFont[2];
          const x = 14 + level * 4;
          const st = node.stats;

          doc.setFontSize(level === 0 ? 12 : 10.5);
          doc.setTextColor(c[0], c[1], c[2]);
          doc.setFont("helvetica", "bold");
          const title = `${levelTitle(node.level)}: ${node.label}`;
          doc.text(title, x, nextY);
          const titleWidth = doc.getTextWidth(title);

          const parts = [`${st.total} ${st.total === 1 ? 'employee' : 'employees'}`];
          if (st.better) parts.push(`Better ${st.better}`);
          if (st.good) parts.push(`Good ${st.good}`);
          if (st.bad) parts.push(`Bad ${st.bad}`);
          if (st.avgEfficiency != null) parts.push(`Avg efficiency ${st.avgEfficiency}%`);
          if (st.highCapacity || st.equalCapacity || st.lowCapacity) {
            parts.push(`Load: High ${st.highCapacity} / Equal ${st.equalCapacity} / Low ${st.lowCapacity}`);
          }
          doc.setFont("helvetica", "normal");
          doc.setFontSize(9);
          doc.setTextColor(100, 116, 139);
          doc.text(parts.join("  |  "), x + titleWidth + 4, nextY);

          if (node.children && node.children.length) {
            nextY += 7;
            drawGroup(node.children, level + 1);
            return;
          }

          autoTable(doc, {
            startY: nextY + 3,
            margin: { left: x },
            head: [columns.map(col => col.head)],
            body: (node.rows || []).map(e => columns.map(col => col.value(e))),
            columnStyles: remarksCol >= 0 ? { [remarksCol]: { cellWidth: 45 } } : {},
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
                const val = String(data.cell.raw || "");
                if (data.column.index === loadCol) {
                  if (val === 'Low') data.cell.styles.textColor = [207, 19, 34];
                  else if (val === 'High') data.cell.styles.textColor = [56, 158, 13];
                }
                if (data.column.index === perfCol) {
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
          nextY = (doc as any).lastAutoTable.finalY + 8;
        });
        nextY += 2;
      };

      drawGroup(tree.groups, 0);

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
      viewJsPdf(doc, fileName);
      toastService.success("PDF report ready");
    } catch (err) {
      console.error("Error generating PDF:", err);
      toastService.error("Failed to generate PDF report.");
    } finally {
      setExportingPdf(false);
    }
  };

  // Employee table under a shift: the headers already show division, department and shift, and the
  // serial number, salary category, punch-in and work hours are left out of this view.
  const hiddenLeafColumns: Record<ReportType, string[]> = {
    overall: ['machineDivision', 'machineDepartment', 'shiftName'],
    employee: ['empNo', 'empName', 'shiftName'],
    grade: ['grade'],
    machine: ['machineNo'],
    category: [],
  };
  // Salary category is a column of the flat table only.
  const leafColumns = columns.filter(
    c => c.key !== 'sno' && c.key !== 'categoryName' && !hiddenLeafColumns[reportType].includes(c.key as string)
  );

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
            <Radio.Group value={workMode} onChange={(e) => setWorkMode(e.target.value)} optionType="button" buttonStyle="solid">
              <Radio.Button value="machine"><MachineIcon /> Machine Work</Radio.Button>
              <Radio.Button value="task"><LabourerIcon /> Task Work</Radio.Button>
            </Radio.Group>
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
        <TaskPerformanceView request={request} orderBy={orderBy} />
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
      >
        <ReportToolbar
          orderBy={orderBy}
          viewType={viewType}
          onViewTypeChange={setViewType}
          onExpandAll={() => setExpandedKeys(allGroupKeys)}
          onCollapseAll={() => setExpandedKeys([])}
          onExcel={handleDownloadExcel}
          onPdf={handleDownloadPDF}
          excelLoading={exportingExcel}
          pdfLoading={exportingPdf}
          exportDisabled={loading || flatRows.length === 0}
        />
        {viewType === 'grouped' ? (
          <Spin spinning={loading}>
            {grouped.groups.length > 0
              ? (
                <GroupedView<PerformanceData>
                  groups={grouped.groups}
                  expandedKeys={expandedKeys}
                  onExpandedChange={setExpandedKeys}
                  capacityLabel="Load"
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
            dataSource={flatRows}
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

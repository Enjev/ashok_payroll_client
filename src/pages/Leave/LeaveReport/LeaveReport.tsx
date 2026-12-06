import React, { useState, useCallback, useMemo, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Card, Typography, Row, Col, DatePicker, Button, Table, Space, Input, Select, Tooltip, Breadcrumb, Flex, Modal, Divider, Grid, Spin } from "antd";
import { SearchOutlined, ReloadOutlined, FileExcelOutlined, FilePdfOutlined, UserOutlined, ArrowLeftOutlined, HomeOutlined, AuditOutlined, TeamOutlined, CheckCircleFilled, ClockCircleFilled, CloseCircleFilled } from "@ant-design/icons";
import dayjs, { Dayjs } from "dayjs";
import { Pie, Column, Bar } from "@ant-design/plots";
import "./LeaveReport.css";
import { leaveService, superAdmin } from "../../../services/api.services";
import { useGridFiller } from "../../../hooks/useGridFiller";
import toastService from "../../../utils/toastService";
import { getErrorMessage } from "../../../utils/errorMessage";
import { useAuth } from "../../../route/AppContext";
import * as ExcelJS from 'exceljs';
import { saveAs } from 'file-saver';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

import quarterOfYear from "dayjs/plugin/quarterOfYear";
import weekOfYear from "dayjs/plugin/weekOfYear";
import advancedFormat from "dayjs/plugin/advancedFormat";

import isSameOrBefore from "dayjs/plugin/isSameOrBefore";
import isSameOrAfter from "dayjs/plugin/isSameOrAfter";
import { viewJsPdf } from '../../../utils/viewJsPdf';

dayjs.extend(quarterOfYear);
dayjs.extend(weekOfYear);
dayjs.extend(advancedFormat);
dayjs.extend(isSameOrBefore);
dayjs.extend(isSameOrAfter);

const { Title, Text } = Typography;
const { RangePicker } = DatePicker;

type ViewMode = 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'custom';

interface LeaveFilters {
  search: string;
  status?: string;
  branchId?: number;
  divisionId?: number;
  departmentId?: number;
  designationId?: number;
  leaveTypeId?: number;
}

const initialFilters: LeaveFilters = {
  search: "",
  status: undefined,
  branchId: undefined,
  divisionId: undefined,
  departmentId: undefined,
  designationId: undefined,
  leaveTypeId: undefined
};

const LeaveReport: React.FC = () => {
  const filterBarRef = useRef<HTMLDivElement>(null);
  useGridFiller(filterBarRef, '.field, .actions');

  const navigate = useNavigate();
  const [viewMode, setViewMode] = useState<ViewMode>('monthly');
  const [selectedDate, setSelectedDate] = useState<Dayjs>(dayjs());
  const [dateRange, setDateRange] = useState<[Dayjs | null, Dayjs | null]>([dayjs().startOf('month'), dayjs()]);
  
  const [selectedFilters, setSelectedFilters] = useState<LeaveFilters>(initialFilters);
  const [appliedFilters, setAppliedFilters] = useState<LeaveFilters>(initialFilters);

  const screens = Grid.useBreakpoint();
  const isMobile = !screens.md;
  
  const [branches, setBranches] = useState<{ label: string, value: number }[]>([]);
  const [divisions, setDivisions] = useState<{ label: string, value: number }[]>([]);
  const [departments, setDepartments] = useState<{ label: string, value: number, parentId?: number, divisionName?: string }[]>([]);
  const [designations, setDesignations] = useState<{ label: string, value: number }[]>([]);
  const [leaveTypes, setLeaveTypes] = useState<{ label: string, value: number }[]>([]);
  const reportTableRef = useRef<HTMLDivElement>(null);
  const leaveTypeChartRef = useRef<any>(null);
  const statusChartRef = useRef<any>(null);
  const deptChartRef = useRef<any>(null);

  const [employeeOptions, setEmployeeOptions] = useState<{ label: string, value: string }[]>([]);
  const searchTimeoutRef = useRef<any>(null);

  const { user, isLoadingPermissions, hasPermission } = useAuth(); // Monitor permissions state
  const isFetchingRef = useRef(false);

  const [selectedRecord, setSelectedRecord] = useState<any>(null);
  const [detailsVisible, setDetailsVisible] = useState(false);

  const canViewReport =
    hasPermission("LEAVE_REPORT:VIEW_ALL") ||
    hasPermission("LEAVE:VIEW_ALL");
  const canExportReport =
    hasPermission("LEAVE_REPORT:EXPORT") ||
    hasPermission("LEAVE:EXPORT") ||
    hasPermission("LEAVE:VIEW_ALL");

  const [loading, setLoading] = useState(false);
  const [leaveHistory, setLeaveHistory] = useState<any[]>([]);
  const [filteredReport, setFilteredReport] = useState<any[]>([]);
  const [summary, setSummary] = useState({
    total: 0,
    pending: 0,
    approved: 0,
    rejected: 0,
    onLeaveToday: 0,
    byStatus: {} as Record<string, number>,
    byLeaveType: {} as Record<string, number>,
    byDepartment: {} as Record<string, number>,
  });
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0,
  });



  const fetchMetaData = useCallback(async () => {
    try {
      const branchResp = await superAdmin.getActiveBranches();
      const branchData = branchResp?.data || (Array.isArray(branchResp) ? branchResp : []);
      if (branchData) {
        setBranches(branchData.map((b: any) => ({ label: b.branchName, value: b.branchId })));
      }

      const divResp = await superAdmin.getCommonLookups('DIV');
      const divData = divResp?.data || (Array.isArray(divResp) ? divResp : []);
      if (divData) {
        setDivisions(divData.map((d: any) => ({
          label: d.lookupValue || d.name || d.label,
          value: d.lookupId || d.id || d.value,
        })));
      }

      const deptResp = await superAdmin.getCommonLookups('DEPT');
      const deptData = deptResp?.data || (Array.isArray(deptResp) ? deptResp : []);
      if (deptData) {
        setDepartments(deptData.map((d: any) => ({ 
          label: d.lookupValue || d.name || d.label, 
          value: d.lookupId || d.id || d.value, 
          parentId: d.parentId || d.parentLookupId || d.divId || d.divisionId || d.parentLookup?.lookupId,
          divisionName: d.divisionName || d.divName || d.parentLookup?.lookupValue
        })));
      }

      const typeResp = await leaveService.getActiveLeaveTypes();
      const typeData = typeResp?.data || (Array.isArray(typeResp) ? typeResp : []);
      if (typeData) {
        setLeaveTypes(typeData.map((t: any) => ({
          label: t.leaveName,
          value: t.id || t.leaveTypeId
        })));
      }

      const desigResp = await superAdmin.getCommonLookups('DESG');
      const desigData = desigResp?.data || (Array.isArray(desigResp) ? desigResp : []);
      if (desigData) {
        setDesignations(desigData.map((d: any) => ({
          label: d.lookupValue || d.name || d.label,
          value: d.lookupId || d.id || d.value,
        })));
      }
    } catch (e: any) {
      console.error("Error fetching metadata:", e);
      toastService.error("Failed to load report filter options");
    }
  }, []);

  const mapLeaveRow = (row: any, idx: number) => ({
    key: row.leaveRequestId || row.id || idx,
    empId: row.empNo,
    empName: row.empName || (row.employee ? row.employee.empName : "Unknown"),
    department: row.deptName || (row.department ? row.department.deptName : "N/A"),
    appliedDate: dayjs(row.createdDateTime).format('DD MMM YYYY'),
    leaveType: row.leaveName || (row.leaveType ? row.leaveType.leaveName : "Unknown"),
    fromDate: row.fromDate,
    toDate: row.toDate,
    duration: (row.numberOfDays || row.totalDays) + " Days",
    status: row.status,
    approver: row.approverName || "System",
    departmentId: row.departmentId || row.department?.lookupId,
    designationId: row.designationId || row.designation?.lookupId,
    id: row.id || row.leaveRequestId,
    leaveTypeId: row.leaveTypeId || row.leaveType?.id
  });

  const applyClientFiltersRef = useRef<(rows: any[], f?: LeaveFilters) => any[]>((rows) => rows);

  // The period the user picked (view mode + date / custom range) as yyyy-MM-dd bounds. A request is
  // included when its leave period overlaps this range. Sent to the list, summary and export alike.
  const periodRange = useMemo(() => {
    const fmt = (d: Dayjs | null | undefined) => (d ? d.format('YYYY-MM-DD') : undefined);
    switch (viewMode) {
      case 'daily':
        return { fromDate: fmt(selectedDate), toDate: fmt(selectedDate) };
      case 'weekly':
        return { fromDate: fmt(selectedDate.startOf('week')), toDate: fmt(selectedDate.endOf('week')) };
      case 'monthly':
        return { fromDate: fmt(selectedDate.startOf('month')), toDate: fmt(selectedDate.endOf('month')) };
      case 'quarterly':
        return { fromDate: fmt(selectedDate.startOf('quarter')), toDate: fmt(selectedDate.endOf('quarter')) };
      case 'custom':
        return { fromDate: fmt(dateRange?.[0]), toDate: fmt(dateRange?.[1]) };
      default:
        return { fromDate: undefined, toDate: undefined };
    }
  }, [viewMode, selectedDate, dateRange]);
  const periodRangeRef = useRef(periodRange);
  periodRangeRef.current = periodRange;

  const serverFilterParams = (f: LeaveFilters, range: { fromDate?: string; toDate?: string } = periodRangeRef.current) => ({
    branchId: f.branchId,
    search: f.search || undefined,
    status: f.status,
    departmentId: f.departmentId,
    fromDate: range.fromDate,
    toDate: range.toDate,
  });

  const countBy = (rows: any[], pick: (r: any) => string | undefined) =>
    rows.reduce((acc: Record<string, number>, r: any) => {
      const k = pick(r);
      if (k && k !== 'undefined') acc[k] = (acc[k] || 0) + 1;
      return acc;
    }, {});

  const summarize = (rows: any[]) => {
    const today = dayjs().startOf('day');
    return {
      byStatus: countBy(rows, r => r.status),
      byLeaveType: countBy(rows, r => r.leaveType),
      byDepartment: countBy(rows, r => (r.department && r.department !== 'N/A' ? r.department : undefined)),
      total: rows.length,
      pending: rows.filter(i => i.status === 'PENDING').length,
      approved: rows.filter(i => i.status === 'APPROVED').length,
      rejected: rows.filter(i => i.status === 'REJECTED').length,
      onLeaveToday: rows.filter(i => i.status === 'APPROVED' && today.isSameOrAfter(dayjs(i.fromDate).startOf('day')) && today.isSameOrBefore(dayjs(i.toDate).endOf('day'))).length,
    };
  };

  // Every row matching the applied filters (server export, chunked on the server) with the same
  // client-side narrowing the table applies. Used by the exports and the tiles.
  const loadAllMatchingRows = async (f: LeaveFilters, range?: { fromDate?: string; toDate?: string }): Promise<{ rows: any[]; truncated: boolean }> => {
    const resp = await leaveService.getLeaveReportExport(serverFilterParams(f, range));
    const body = resp?.data ?? {};
    const rows = (body.rows || []).map(mapLeaveRow);
    return { rows: applyClientFiltersRef.current(rows, f), truncated: !!body.truncated };
  };

  // Tiles cover ALL matching rows, not the loaded page. When the table narrows rows client-side
  // (name regex, leave type, designation) the tiles are computed from the same full row set.
  const loadSummary = async (f: LeaveFilters, range?: { fromDate?: string; toDate?: string }) => {
    try {
      const needsClientNarrowing = !!(f.search || f.leaveTypeId || f.designationId);
      if (needsClientNarrowing) {
        const { rows } = await loadAllMatchingRows(f, range);
        setSummary(summarize(rows));
      } else {
        const resp = await leaveService.getLeaveReportSummary(serverFilterParams(f, range));
        const d = resp?.data;
        if (d) setSummary({
          total: d.total ?? 0, pending: d.pending ?? 0, approved: d.approved ?? 0, rejected: d.rejected ?? 0, onLeaveToday: d.onLeaveToday ?? 0,
          byStatus: d.byStatus ?? {}, byLeaveType: d.byLeaveType ?? {}, byDepartment: d.byDepartment ?? {},
        });
      }
    } catch (e: any) {
      toastService.error(getErrorMessage(e, "Failed to load report totals"));
    }
  };


  const fetchData = useCallback(async (page?: number, pageSize?: number, filtersToUse?: LeaveFilters, rangeToUse?: { fromDate?: string; toDate?: string }) => {
    const pageNum = typeof page === "number" ? page : pagination.current;
    const sizeNum = typeof pageSize === "number" ? pageSize : pagination.pageSize;
    const activeFilters = filtersToUse || appliedFilters;
    const range = rangeToUse || periodRange;
    setLoading(true);
    try {
      const resp = await leaveService.getLeaveReport({ 
        branchId: activeFilters.branchId, 
        search: activeFilters.search,
        status: activeFilters.status,
        departmentId: activeFilters.departmentId,
        fromDate: range.fromDate,
        toDate: range.toDate,
        page: pageNum - 1,
        size: sizeNum,
      });
      
      let data: any[] = [];
      let totalCount = 0;
      let respPage = pageNum;
      // Backend returns a Spring Page<T>: { data: { content: [...], totalElements, ... } }
      if (resp?.data?.content && Array.isArray(resp.data.content)) {
        data = resp.data.content;
        totalCount = resp.data.totalElements ?? data.length;
        respPage = (resp.data.number ?? (pageNum - 1)) + 1;
      } else if (resp?.content && Array.isArray(resp.content)) {
        data = resp.content;
        totalCount = resp.totalElements ?? data.length;
        respPage = (resp.number ?? (pageNum - 1)) + 1;
      } else if (resp && Array.isArray(resp.data)) {
        // Fallback: flat array directly in data (legacy or non-paginated shape)
        data = resp.data;
        totalCount = data.length;
      } else if (Array.isArray(resp)) {
        // Fallback: bare array response
        data = resp;
        totalCount = data.length;
      }

      const mapped = data.map(mapLeaveRow);

      setLeaveHistory(mapped);
      setPagination({
        current: respPage,
        pageSize: sizeNum,
        total: totalCount,
      });
      void loadSummary(activeFilters, range);

      // Auto-scroll to results if searching
      if ((activeFilters.search || activeFilters.branchId || activeFilters.departmentId) && reportTableRef.current) {
        reportTableRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    } catch (e: any) {
      toastService.error(getErrorMessage(e, "Failed to fetch report data"));
    } finally {
      setLoading(false);
    }
  }, [appliedFilters, periodRange]);

  const handleApplyFilters = useCallback(() => {
    setAppliedFilters(selectedFilters);
    setPagination(prev => ({ ...prev, current: 1 }));
    fetchData(1, pagination.pageSize, selectedFilters);
  }, [selectedFilters, pagination.pageSize, fetchData]);


  React.useEffect(() => {
    if (isLoadingPermissions || !canViewReport) {
      return;
    }

    // 2. Use a ref to prevent double execution in StrictMode or overlapping renders
    if (isFetchingRef.current) {
        return;
    }

    const loadAllData = async () => {
        isFetchingRef.current = true;
        try {
            await Promise.all([
                fetchMetaData(),
                fetchData()
            ]);
        } finally {
            isFetchingRef.current = false;
        }
    };

    loadAllData();
  }, [fetchMetaData, fetchData, selectedDate, dateRange, viewMode, isLoadingPermissions, canViewReport]);

  const filteredDepartments = useMemo(() => {
    if (!appliedFilters.divisionId && !selectedFilters.divisionId) return departments;
    const currentDivId = selectedFilters.divisionId || appliedFilters.divisionId;
    return departments.filter(d => d.parentId === currentDivId);
  }, [departments, appliedFilters.divisionId, selectedFilters.divisionId]);




  // Client-side narrowing the table applies on top of the server filters (name regex, leave type, designation).
  // Exports use the same function so they match the table.
  const applyClientFilters = (rows: any[], f: LeaveFilters = appliedFilters): any[] => {
    let filtered = [...rows];

    // Branch Search Enhancement (Regex-based on Employee Name only)
    if (f.search) {
      try {
        const regex = new RegExp(f.search, 'i');
        filtered = filtered.filter(f => 
          regex.test(f.empName)
        );
      } catch (e) {
        // Fallback to simpler search if regex is invalid
        const lowerSearch = f.search.toLowerCase();
        filtered = filtered.filter(f => 
          f.empName.toLowerCase().includes(lowerSearch)
        );
      }
    }

    // 2. Status Filter (Case-insensitive)
    if (f.status) {
      const statusToMatch = f.status.toUpperCase();
      filtered = filtered.filter(f => 
        (f.status && f.status.toUpperCase() === statusToMatch)
      );
    }

    // 3. Department Filter (Robust ID and Name matching)
    if (f.departmentId) {
      const targetDeptId = f.departmentId;
      const targetDept = departments.find(d => d.value == targetDeptId);
      
      filtered = filtered.filter(f => {
        const idMatch = f.departmentId == targetDeptId;
        const nameMatch = targetDept ? (f.department === targetDept.label) : false;
        return idMatch || nameMatch;
      });
    }

    // 4. Leave Type Filter
    if (f.leaveTypeId) {
      const targetLeaveTypeId = f.leaveTypeId;
      const targetLeaveType = leaveTypes.find(t => t.value == targetLeaveTypeId);

      filtered = filtered.filter(f => {
        const idMatch = f.leaveTypeId == targetLeaveTypeId;
        const nameMatch = targetLeaveType ? (f.leaveType === targetLeaveType.label) : false;
        return idMatch || nameMatch;
      });
    }

    // 5. Designation Filter
    if (f.designationId) {
      filtered = filtered.filter(f => f.designationId == f.designationId);
    }

    return filtered;
  };

  applyClientFiltersRef.current = applyClientFilters;

  const handleResetFilters = () => {
    setSelectedFilters(initialFilters);
    setAppliedFilters(initialFilters);
    setViewMode('monthly');
    setSelectedDate(dayjs());
    setDateRange([dayjs().startOf('month'), dayjs()]);
    setPagination(prev => ({ ...prev, current: 1 }));
    fetchData(1, pagination.pageSize, initialFilters, {
      fromDate: dayjs().startOf('month').format('YYYY-MM-DD'),
      toDate: dayjs().endOf('month').format('YYYY-MM-DD'),
    });
  };

  React.useEffect(() => {
    setFilteredReport(applyClientFilters(leaveHistory));
  }, [appliedFilters, leaveHistory, departments, leaveTypes]);

  const handleExportExcel = async () => {
    let exportRows: any[] = [];
    let truncated = false;
    try {
      ({ rows: exportRows, truncated } = await loadAllMatchingRows(appliedFilters));
    } catch (e: any) {
      toastService.error(getErrorMessage(e, "Failed to load leave records for export"));
      return;
    }
    if (exportRows.length === 0) {
      toastService.info("No data available to export");
      return;
    }

    Modal.confirm({
      title: 'Confirm Excel Export',
      content: `You are about to export ${exportRows.length} leave records (all pages matching the applied filters) to an Excel file.${truncated ? ' The export limit was reached, so some records are not included.' : ''} Do you want to proceed?`,
      okText: 'Export Now',
      cancelText: 'Cancel',
      width: 450,
      icon: <FileExcelOutlined style={{ color: '#107c41' }} />,
      onOk: async () => {
        try {
          const workbook = new ExcelJS.Workbook();
          const worksheet = workbook.addWorksheet('Leave Report');

          // Define columns
          worksheet.columns = [
            { header: 'Employee ID', key: 'empId', width: 15 },
            { header: 'Employee Name', key: 'empName', width: 25 },
            { header: 'Department', key: 'department', width: 20 },
            { header: 'Applied Date', key: 'appliedDate', width: 15 },
            { header: 'Leave Type', key: 'leaveType', width: 20 },
            { header: 'Duration', key: 'duration', width: 15 },
            { header: 'Status', key: 'status', width: 12 },
            { header: 'Approver', key: 'approver', width: 15 },
          ];

          // Add data
          exportRows.forEach(item => {
            worksheet.addRow({
              empId: item.empId,
              empName: item.empName,
              department: item.department,
              appliedDate: item.appliedDate,
              leaveType: item.leaveType,
              duration: item.duration,
              status: item.status,
              approver: item.approver,
            });
          });

          // Style header
          worksheet.getRow(1).font = { bold: true };
          worksheet.getRow(1).fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FFE0E0E0' }
          };

          // Generate file
          const buffer = await workbook.xlsx.writeBuffer();
          const data = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
          saveAs(data, `Leave_Report_${dayjs().format('YYYY-MM-DD')}.xlsx`);
          toastService.success("Excel report exported successfully");
        } catch (error) {
          console.error("Export failed:", error);
          toastService.error("Failed to export Excel report");
        }
      }
    });
  };

  const handleExportPDF = async () => {
    try {
      const { rows: exportRows, truncated: exportTruncated } = await loadAllMatchingRows(appliedFilters);
      if (exportRows.length === 0) {
        toastService.info("No data available to export");
        return;
      }
      if (exportTruncated) toastService.warning("Export limit reached; some records are not included.");
      const exportSummary = summarize(exportRows);
      const doc = new jsPDF({ orientation: "landscape" });
      const pageWidth = doc.internal.pageSize.getWidth();
      
      // Header Section
      doc.setFontSize(20);
      doc.setTextColor(24, 43, 73);
      doc.setFont("helvetica", "bold");
      doc.text("Ashok Textile Mills Pvt Ltd", 14, 18);
      
      doc.setFontSize(14);
      doc.setTextColor(71, 85, 105);
      doc.setFont("helvetica", "normal");
      doc.text("Leave Management Comprehensive Report", 14, 26);
      
      doc.setFontSize(9);
      doc.setTextColor(100, 116, 139);
      const isFiltered = (appliedFilters.search || appliedFilters.status || appliedFilters.branchId || appliedFilters.departmentId);
      doc.text(`Report Period: ${isFiltered ? 'Filtered Results' : 'System-wide'}`, 14, 33);
      
      const boxY = 40;
      const boxHeight = 16;
      const gap = 4;

      const summaries = [
        { label: "Total", value: exportSummary.total, color: [24, 144, 255] },
        { label: "Approved", value: exportSummary.approved, color: [82, 196, 26] },
        { label: "Pending", value: exportSummary.pending, color: [250, 173, 20] },
        { label: "Rejected", value: exportSummary.rejected, color: [245, 34, 45] },
        { label: "On Leave", value: exportSummary.onLeaveToday, color: [114, 46, 209] }
      ];

      const totalGaps = (summaries.length - 1) * gap;
      const boxWidth = (pageWidth - 28 - totalGaps) / Math.max(5, summaries.length);

      summaries.forEach((m, idx) => {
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

      let currentY = boxY + boxHeight + 15;

      // 3. Detailed Data Table
      doc.setFontSize(12);
      doc.setTextColor(40);
      doc.text("Comprehensive Leave Transaction Records", 14, currentY);

      const tableData = exportRows.map(item => [
        item.empId,
        item.empName,
        item.department,
        item.appliedDate,
        item.leaveType,
        item.duration,
        item.status
      ]);

      const headers = [["Emp ID", "Employee", "Department", "Applied", "Type", "Days", "Status"]];

      autoTable(doc, {
        head: headers,
        body: tableData,
        startY: currentY + 5,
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
        margin: { top: 40 },
        didDrawPage: (data) => {
          doc.setFontSize(8);
          doc.setTextColor(150);
          doc.text(`Page ${data.pageNumber}`, pageWidth - 25, doc.internal.pageSize.height - 10);
          doc.text("Payroll & Leave Management System - Confidential", 14, doc.internal.pageSize.height - 10);
        }
      });

      let finalY = (doc as any).lastAutoTable.finalY || 40;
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

      viewJsPdf(doc, `Leave_Full_Report_${dayjs().format('YYYY-MM-DD')}.pdf`);
      toastService.success("Full PDF report exported successfully");
    } catch (error) {
      console.error("Full PDF Export failed:", error);
      toastService.error(getErrorMessage(error, "Failed to export full PDF report"));
    }
  };



  // Charts use the server summary (all rows in the selected period), not just the loaded page.
  const leaveTypeChartData = useMemo(
    () => Object.entries(summary.byLeaveType).map(([type, value]) => ({ type, value })),
    [summary.byLeaveType]
  );

  // Departmental distribution (department is the organisational grouping the rows carry).
  const branchChartData = useMemo(
    () => Object.entries(summary.byDepartment).map(([org, count]) => ({ org, count })),
    [summary.byDepartment]
  );

  const statusChartData = useMemo(
    () => Object.entries(summary.byStatus).map(([status, value]) => ({ status, value })),
    [summary.byStatus]
  );

  const getDatePicker = () => {
    switch (viewMode) {
      case 'daily':
        return <DatePicker value={selectedDate} onChange={(d) => setSelectedDate(d || dayjs())} allowClear={false} style={{ width: "100%" }} />;
      case 'weekly':
        return <DatePicker picker="week" value={selectedDate} onChange={(d) => setSelectedDate(d || dayjs())} allowClear={false} style={{ width: "100%" }} />;
      case 'monthly':
        return <DatePicker picker="month" value={selectedDate} onChange={(d) => setSelectedDate(d || dayjs())} allowClear={false} style={{ width: "100%" }} />;
      case 'quarterly':
        return <DatePicker picker="quarter" value={selectedDate} onChange={(d) => setSelectedDate(d || dayjs())} allowClear={false} style={{ width: "100%" }} />;
      case 'custom':
        return <RangePicker value={dateRange} onChange={(dates) => setDateRange(dates as [Dayjs | null, Dayjs | null])} style={{ width: "100%" }} />;
      default:
        return null;
    }
  };

  if (!isLoadingPermissions && !canViewReport) {
    return (
      <div style={{ padding: 40, textAlign: 'center' }}>
        <Card variant="borderless" className="unauthorized-card">
          <Row justify="center">
            <Col>
               <CloseCircleFilled style={{ fontSize: 60, color: '#ff4d4f', marginBottom: 20 }} />
               <Typography.Title level={3}>Access Denied</Typography.Title>
               <Typography.Text type="secondary" style={{ display: 'block', marginBottom: 24 }}>
                 You do not have the necessary permissions (LEAVE:VIEW_OWN) to view this report. 
                 Please contact your administrator if you believe this is an error.
               </Typography.Text>
               <Button type="primary" onClick={() => navigate("/")}>Go to Dashboard</Button>
            </Col>
          </Row>
        </Card>
      </div>
    );
  }

  return (
    <Flex vertical className="leave-report-container" style={{ minHeight: "100vh", padding: "24px", background: "#ffffff", gap: "24px" }}>
      {/* Header Section */}
      <Row gutter={[16, 16]} align="middle">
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
                                    Leave Management Report
                                  </Title>
                                  <Breadcrumb
                                    style={{ marginTop: "4px" }}
                                    items={[
                                      { title: <HomeOutlined style={{ cursor: 'pointer' }} />, onClick: () => navigate("/") },
                                      { title: <span style={{ cursor: 'pointer' }} onClick={() => navigate("/reports")}>Reports</span> },
                                      { title: "Leave Report" },
                                    ]}
                                  />
                                </div>
                </Flex>
                <Flex align="center" gap="small">
                                  {canExportReport && (
                                  <Button
                                    type="primary"
                                    icon={<FilePdfOutlined />}
                                    onClick={handleExportPDF}
                                  >
                                    Export Report
                                  </Button>
                                  )}
                                </Flex>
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
                    Leave Management Report
                  </Title>
                  <Breadcrumb
                    style={{ marginTop: "4px" }}
                    items={[
                      { title: <HomeOutlined style={{ cursor: 'pointer' }} />, onClick: () => navigate("/") },
                      { title: <span style={{ cursor: 'pointer' }} onClick={() => navigate("/reports")}>Reports</span> },
                      { title: "Leave Report" },
                    ]}
                  />
                </div>
              </Flex>
              <Flex align="center" gap="small">
                {canExportReport && (
                <Button
                  type="primary"
                  icon={<FilePdfOutlined />}
                  onClick={handleExportPDF}
                >
                  Export Report
                </Button>
                )}
              </Flex>
            </Flex>
          )}
        </Col>
      </Row>

      {/* Filters */}
      <div className="filter-bar" ref={filterBarRef}>
        <div className="field">
          <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>View Mode</div>
          <Select
            value={viewMode}
            onChange={(value) => setViewMode(value)}
            style={{ width: "100%", height: 32 }}
            options={[
              { value: 'daily', label: 'Daily' },
              { value: 'weekly', label: 'Weekly' },
              { value: 'monthly', label: 'Monthly' },
              { value: 'quarterly', label: '3 Months' },
              { value: 'custom', label: 'Custom' },
            ]}
          />
        </div>

        <div className="field">
          <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Select Period</div>
          <div style={{ width: "100%" }}>
            {getDatePicker()}
          </div>
        </div>

        <div className="field">
          <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Branch</div>
          <Select
            placeholder="All Branches"
            style={{ width: "100%", height: 32 }}
            allowClear
            showSearch
            optionFilterProp="label"
            value={selectedFilters.branchId}
            onChange={(val) => setSelectedFilters(prev => ({ ...prev, branchId: val }))}
            options={branches}
            dropdownStyle={{ maxHeight: '300px', overflowY: 'auto' }}
          />
        </div>

        <div className="field">
          <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Division</div>
          <Select
            placeholder="All Divisions"
            style={{ width: "100%", height: 32 }}
            allowClear
            showSearch
            optionFilterProp="label"
            value={selectedFilters.divisionId}
            onChange={(val) => setSelectedFilters(prev => ({ ...prev, divisionId: val, departmentId: undefined }))}
            options={divisions}
          />
        </div>

        <div className="field">
          <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Department</div>
          <Select
            placeholder="All Departments"
            style={{ width: "100%", height: 32 }}
            allowClear
            showSearch
            optionFilterProp="label"
            value={selectedFilters.departmentId}
            onChange={(val) => setSelectedFilters(prev => ({ ...prev, departmentId: val }))}
            options={filteredDepartments}
          />
        </div>

        <div className="field">
          <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Designation</div>
          <Select
            placeholder="All Designations"
            style={{ width: "100%", height: 32 }}
            allowClear
            showSearch
            optionFilterProp="label"
            value={selectedFilters.designationId}
            onChange={(val) => setSelectedFilters(prev => ({ ...prev, designationId: val }))}
            options={designations}
          />
        </div>

        <div className="field search">
          <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Employee Search</div>
          <Input
            prefix={<SearchOutlined style={{ color: '#bfbfbf' }} />}
            placeholder="Search by Name..."
            value={selectedFilters.search}
            onChange={e => setSelectedFilters(prev => ({ ...prev, search: e.target.value }))}
            style={{ width: "100%", height: "32px" }}
          />
        </div>

        <div className="field">
          <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Leave Type</div>
          <Select
            placeholder="All Types"
            style={{ width: "100%", height: 32 }}
            allowClear
            showSearch
            optionFilterProp="label"
            value={selectedFilters.leaveTypeId}
            onChange={(val) => setSelectedFilters(prev => ({ ...prev, leaveTypeId: val }))}
            options={leaveTypes}
          />
        </div>

        <div className="field">
          <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Status</div>
          <Select
            placeholder="All Status"
            style={{ width: "100%", height: 32 }}
            allowClear
            showSearch
            optionFilterProp="label"
            value={selectedFilters.status}
            onChange={(val) => setSelectedFilters(prev => ({ ...prev, status: val }))}
            options={[
              { value: 'PENDING', label: 'Pending' },
              { value: 'APPROVED', label: 'Approved' },
              { value: 'REJECTED', label: 'Rejected' },
              { value: 'WITHDRAWN', label: 'Withdrawn' },
            ]}
          />
        </div>

        <div className="actions">
          <Tooltip title="Apply Filters">
            <Button 
              type="primary" 
              className="apply-btn"
              icon={<SearchOutlined />}
              onClick={handleApplyFilters}
              style={{ whiteSpace: 'nowrap', minWidth: 'auto' }}
            >
              {!isMobile && <span className="btn-text">Apply</span>}
            </Button>
          </Tooltip>
          <Tooltip title="Reset all filters">
            <Button 
              className="reset-btn"
              icon={<ReloadOutlined />} 
              onClick={handleResetFilters}
              style={{ whiteSpace: 'nowrap', minWidth: 'auto' }}
            >
              {!isMobile && <span className="btn-text">Reset</span>}
            </Button>
          </Tooltip>
        </div>
      </div>

      {/* Summary Cards */}
        <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
          <Col xs={12} sm={8} md={4} lg={4}>
            <Card variant="borderless" styles={{ body: { padding: '16px 20px' } }}>
              <div style={{ color: '#595959', fontSize: 12, fontWeight: 500, marginBottom: 4 }}>Total Requests</div>
              <div style={{ fontSize: 24, fontWeight: 600, color: '#262626' }}>{summary.total}</div>
            </Card>
          </Col>
          <Col xs={12} sm={8} md={5} lg={5}>
            <Card variant="borderless" styles={{ body: { padding: '16px 20px' } }}>
              <div style={{ color: '#595959', fontSize: 12, fontWeight: 500, marginBottom: 4 }}>Approved</div>
              <div style={{ fontSize: 24, fontWeight: 600, color: '#262626', display: 'flex', alignItems: 'center', gap: 8 }}>
                <CheckCircleFilled style={{ color: '#3f8600', fontSize: 20 }} />
                {summary.approved}
              </div>
            </Card>
          </Col>
          <Col xs={12} sm={8} md={5} lg={5}>
            <Card variant="borderless" styles={{ body: { padding: '16px 20px' } }}>
              <div style={{ color: '#595959', fontSize: 12, fontWeight: 500, marginBottom: 4 }}>Pending</div>
              <div style={{ fontSize: 24, fontWeight: 600, color: '#262626', display: 'flex', alignItems: 'center', gap: 8 }}>
                <ClockCircleFilled style={{ color: '#faad14', fontSize: 20 }} />
                {summary.pending}
              </div>
            </Card>
          </Col>
          <Col xs={12} sm={8} md={5} lg={5}>
            <Card variant="borderless" styles={{ body: { padding: '16px 20px' } }}>
              <div style={{ color: '#595959', fontSize: 12, fontWeight: 500, marginBottom: 4 }}>Rejected</div>
              <div style={{ fontSize: 24, fontWeight: 600, color: '#262626', display: 'flex', alignItems: 'center', gap: 8 }}>
                <CloseCircleFilled style={{ color: '#cf1322', fontSize: 20 }} />
                {summary.rejected}
              </div>
            </Card>
          </Col>
          <Col xs={12} sm={8} md={5} lg={5}>
            <Card variant="borderless" styles={{ body: { padding: '16px 20px' } }}>
              <div style={{ color: '#595959', fontSize: 12, fontWeight: 500, marginBottom: 4 }}>On Leave Today</div>
              <div style={{ fontSize: 24, fontWeight: 600, color: '#262626', display: 'flex', alignItems: 'center', gap: 8 }}>
                <TeamOutlined style={{ color: '#722ed1', fontSize: 20 }} />
                {summary.onLeaveToday}
              </div>
            </Card>
          </Col>
        </Row>

        {/* Visual Analytics Row */}
        <Row gutter={[24, 24]} style={{ marginBottom: 24 }}>
          {/* Leaves by Type (Donut) */}
          <Col xs={24} md={12} lg={8}>
            <Card title="Leave Type Distribution" variant="borderless" styles={{ body: { height: 320, padding: '10px 0' } }}>
              {leaveTypeChartData.length > 0 ? (
                <Pie
                  data={leaveTypeChartData}
                  onReady={(chart) => leaveTypeChartRef.current = chart}
                  angleField="value"
                  colorField="type"
                  radius={0.8}
                  innerRadius={0.6}
                  label={{
                    text: 'value',
                    position: 'inside',
                    style: { fontSize: 12, fill: '#fff', textAlign: 'center' },
                  }}
                  legend={{ position: 'bottom' }}
                />
              ) : (
                <Flex align="center" justify="center" style={{ height: '100%' }}>
                  <Text type="secondary">No data for type distribution</Text>
                </Flex>
              )}
            </Card>
          </Col>

          {/* Org/Department View (Bar) */}
          <Col xs={24} md={12} lg={10}>
            <Card title="Departmental Distribution" variant="borderless" styles={{ body: { height: 320, padding: '10px 20px' } }}>
              {branchChartData.length > 0 ? (
                <Column
                  data={branchChartData}
                  onReady={(chart) => deptChartRef.current = chart}
                  xField="org"
                  yField="count"
                  seriesField="org"
                  legend={false}
                  label={{
                    position: 'top',
                    style: { fill: '#8c8c8c', opacity: 0.8 },
                  }}
                  color={['#1890ff', '#2fc25b', '#facc14', '#223273', '#8543e0']}
                  columnStyle={{
                    radius: [4, 4, 0, 0]
                  }}
                />
              ) : (
                <Flex align="center" justify="center" style={{ height: '100%' }}>
                  <Text type="secondary">No organizational data</Text>
                </Flex>
              )}
            </Card>
          </Col>

          {/* Status Breakdown (Pie) */}
          <Col xs={24} md={12} lg={6}>
            <Card title="Request Status" variant="borderless" styles={{ body: { height: 320, padding: '10px 0' } }}>
              {statusChartData.length > 0 ? (
                <Pie
                  data={statusChartData}
                  onReady={(chart) => statusChartRef.current = chart}
                  angleField="value"
                  colorField="status"
                  radius={0.8}
                  label={{
                    text: 'value',
                    position: 'outside',
                  }}
                  color={({ status }: any) => {
                    if (status === 'APPROVED') return '#52c41a';
                    if (status === 'REJECTED') return '#f5222d';
                    return '#faad14';
                  }}
                  legend={{ position: 'bottom' }}
                />
              ) : (
                <Flex align="center" justify="center" style={{ height: '100%' }}>
                  <Text type="secondary">No status data</Text>
                </Flex>
              )}
            </Card>
          </Col>
        </Row>

        {/* Main Table Row */}
        <Row gutter={[24, 24]} style={{ marginBottom: 24 }} ref={reportTableRef}>
          <Col xs={24}>
            <Card 
              title="Comprehensive Leave Transaction Records" 
              className="content-card" 
              variant="borderless" 
              styles={{ body: { padding: 0 } }}
              extra={
                canExportReport ? (
                <Button 
                  type="default" 
                  size="small" 
                  icon={<FileExcelOutlined style={{ color: '#107c41' }} />} 
                  onClick={handleExportExcel}
                  className="table-export-btn"
                >
                  Export Excel
                </Button>
                ) : null
              }
            >
              <Table
                className="custom-table"
                dataSource={filteredReport}
                loading={loading}
                pagination={{
                  current: pagination.current,
                  pageSize: pagination.pageSize,
                  total: pagination.total,
                  showSizeChanger: true,
                  pageSizeOptions: ["10", "20", "50", "100"],
                  showQuickJumper: false,
                  showTotal: (total, range) => `${range[0]}-${range[1]} of ${total} records`,
                  position: ['bottomRight'],
                  onChange: (page, pageSize) => {
                    setPagination(prev => ({ ...prev, current: page, pageSize }));
                    fetchData(page, pageSize);
                  },
                  onShowSizeChange: (_current, size) => {
                    setPagination(prev => ({ ...prev, current: 1, pageSize: size }));
                    fetchData(1, size);
                  },
                }}
                scroll={{ x: true }}
                columns={[
                  { title: "Emp ID", dataIndex: "empId", key: "empId", width: 100 },
                  {
                    title: "Employee",
                    dataIndex: "empName",
                    key: "empName",
                    render: (text, record) => (
                      <Space>
                        <UserOutlined style={{ color: '#1890ff' }} />
                        <Typography.Link 
                          onClick={() => {
                            setSelectedRecord(record);
                            setDetailsVisible(true);
                          }}
                          style={{ fontWeight: 600 }}
                        >
                          {text}
                        </Typography.Link>
                      </Space>
                    )
                  },
                  { title: "Dept", dataIndex: "department", key: "department" },
                  { title: "Applied", dataIndex: "appliedDate", key: "appliedDate" },
                  { title: "Type", dataIndex: "leaveType", key: "leaveType" },
                  { title: "Duration", dataIndex: "duration", key: "duration" },
                  {
                    title: "Status", dataIndex: "status", key: "status",
                    render: (status: string) => {
                      let colorClass = "";
                      if (status === "APPROVED") colorClass = "status-approved";
                      else if (status === "PENDING") colorClass = "status-pending";
                      else if (status === "REJECTED") colorClass = "status-rejected";
                      return <span className={`status-tag ${colorClass}`}>{status}</span>;
                    }
                  }
                ]}
              />
            </Card>
          </Col>
        </Row>


      {/* Leave Details Modal */}
      <Modal
        title={<Space><AuditOutlined style={{ color: '#1890ff' }} />Comprehensive Leave Details</Space>}
        open={detailsVisible}
        onCancel={() => setDetailsVisible(false)}
        footer={[
          <Button key="close" onClick={() => setDetailsVisible(false)}>Close</Button>
        ]}
        width={500}
      >
        {selectedRecord && (
          <div style={{ padding: '4px 0' }}>
            <Card size="small" style={{ marginBottom: 16, border: '1px solid #f0f0f0' }}>
               <Row gutter={[16, 12]}>
                  <Col span={24}>
                     <Typography.Text type="secondary" style={{ fontSize: 12 }}>Employee Name</Typography.Text>
                     <div style={{ fontWeight: 600, fontSize: 16 }}>{selectedRecord.empName} <span style={{ color: '#8c8c8c', fontWeight: 400, fontSize: 12 }}>({selectedRecord.empId})</span></div>
                  </Col>
                  <Col span={12}>
                     <Typography.Text type="secondary" style={{ fontSize: 12 }}>Department</Typography.Text>
                     <div style={{ fontWeight: 500 }}>{selectedRecord.department}</div>
                  </Col>
                  <Col span={12}>
                     <Typography.Text type="secondary" style={{ fontSize: 12 }}>Leave Type</Typography.Text>
                     <div style={{ fontWeight: 500, color: '#1890ff' }}>{selectedRecord.leaveType}</div>
                  </Col>
               </Row>
            </Card>

            <Typography.Text strong style={{ display: 'block', marginBottom: 12 }}>Duration & Context</Typography.Text>
            <Row gutter={[16, 16]} style={{ marginBottom: 20 }}>
               <Col span={12}>
                  <div style={{ background: '#f9f9f9', padding: 12, borderRadius: 8 }}>
                     <Typography.Text type="secondary" style={{ fontSize: 11 }}>Applied Date</Typography.Text>
                     <div style={{ fontWeight: 500 }}>{selectedRecord.appliedDate}</div>
                  </div>
               </Col>
               <Col span={12}>
                  <div style={{ background: '#f0f7ff', padding: 12, borderRadius: 8 }}>
                     <Typography.Text type="secondary" style={{ fontSize: 11 }}>Duration</Typography.Text>
                     <div style={{ fontWeight: 500, color: '#0050b3' }}>{selectedRecord.duration}</div>
                  </div>
               </Col>
            </Row>

            <Row gutter={[16, 12]}>
               <Col span={12}>
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>Request Status</Typography.Text>
                  <div style={{ marginTop: 4 }}>
                    {(() => {
                        let colorClass = "";
                        const status = selectedRecord.status;
                        if (status === "APPROVED") colorClass = "status-approved";
                        else if (status === "PENDING") colorClass = "status-pending";
                        else if (status === "REJECTED") colorClass = "status-rejected";
                        return <span className={`status-tag ${colorClass}`}>{status}</span>;
                    })()}
                  </div>
               </Col>
               <Col span={12}>
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>Reviewed By</Typography.Text>
                  <div style={{ fontWeight: 500, marginTop: 4 }}>{selectedRecord.approver}</div>
               </Col>
            </Row>
          </div>
        )}
      </Modal>
    </Flex>
  );
};

export default LeaveReport;

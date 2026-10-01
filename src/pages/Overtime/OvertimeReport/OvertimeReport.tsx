import React, { useState, useCallback, useMemo, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  Card,
  Typography,
  Row,
  Col,
  DatePicker,
  Button,
  Table,
  Space,
  Input,
  Select,
  Tooltip,
  Breadcrumb,
  Flex,
  Modal,
  Divider,
  Grid,
  Tag
} from "antd";
import {
  SearchOutlined,
  ReloadOutlined,
  FileExcelOutlined,
  FilePdfOutlined,
  UserOutlined,
  ArrowLeftOutlined,
  HomeOutlined,
  AuditOutlined,
  TeamOutlined,
  CheckCircleFilled,
  ClockCircleFilled,
  CloseCircleFilled
} from "@ant-design/icons";
import dayjs, { Dayjs } from "dayjs";
import "./OvertimeReport.css";
import { overtimeService, superAdmin } from "../../../services/api.services";
import { useGridFiller } from "../../../hooks/useGridFiller";
import toastService from "../../../utils/toastService";
import { useAuth } from "../../../route/AppContext";
import * as ExcelJS from 'exceljs';
import { saveAs } from 'file-saver';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

import quarterOfYear from "dayjs/plugin/quarterOfYear";
import weekOfYear from "dayjs/plugin/weekOfYear";
import advancedFormat from "dayjs/plugin/advancedFormat";
import customParseFormat from "dayjs/plugin/customParseFormat";
import isSameOrBefore from "dayjs/plugin/isSameOrBefore";
import isSameOrAfter from "dayjs/plugin/isSameOrAfter";

dayjs.extend(quarterOfYear);
dayjs.extend(weekOfYear);
dayjs.extend(advancedFormat);
dayjs.extend(customParseFormat);
dayjs.extend(isSameOrBefore);
dayjs.extend(isSameOrAfter);

const { Title, Text } = Typography;
const { RangePicker } = DatePicker;
const { useBreakpoint } = Grid;

type ViewMode = 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'custom';

interface OvertimeFilters {
  search: string;
  status?: string;
  branchId?: number;
  divisionId?: number;
  departmentId?: number;
  designationId?: number;
}

const initialFilters: OvertimeFilters = {
  search: "",
  status: undefined,
  branchId: undefined,
  divisionId: undefined,
  departmentId: undefined,
  designationId: undefined
};

export interface OvertimeReportRecord {
  key: string | number;
  sno: number;
  empId: string;
  empName: string;
  division: string;
  department: string;
  rawDate: string;
  overtimeDate: string;
  shift: string;
  otHours: string;
  otStartTime: string;
  otEndTime: string;
  otRateMultiplier: string;
  status: string;
  approver: string;
  departmentId?: number;
  divisionId?: number;
  id?: number | string;
  branchName: string;
  reason: string;
  approverRemarks: string;
  createdDateTime: string;
}

const OvertimeReport: React.FC = () => {
  const filterBarRef = useRef<HTMLDivElement>(null);
  useGridFiller(filterBarRef, '.field, .actions');

  const navigate = useNavigate();
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  const [viewMode, setViewMode] = useState<ViewMode>('monthly');
  const [selectedDate, setSelectedDate] = useState<Dayjs>(dayjs());
  const [dateRange, setDateRange] = useState<[Dayjs | null, Dayjs | null]>([dayjs().startOf('month'), dayjs()]);

  const [selectedFilters, setSelectedFilters] = useState<OvertimeFilters>(initialFilters);
  const [appliedFilters, setAppliedFilters] = useState<OvertimeFilters>(initialFilters);

  const [branches, setBranches] = useState<{ label: string, value: number }[]>([]);
  const [divisions, setDivisions] = useState<{ label: string, value: number }[]>([]);
  const [departments, setDepartments] = useState<{ label: string, value: number, parentId?: number, divisionName?: string }[]>([]);
  const [designations, setDesignations] = useState<{ label: string, value: number }[]>([]);
  const reportTableRef = useRef<HTMLDivElement>(null);

  const { isLoadingPermissions, hasPermission } = useAuth();
  const isFetchingRef = useRef(false);

  const [selectedRecord, setSelectedRecord] = useState<OvertimeReportRecord | null>(null);
  const [detailsVisible, setDetailsVisible] = useState(false);

  const canViewReport =
    hasPermission("OVERTIME_REPORT:VIEW_ALL") ||
    hasPermission("OVERTIME:VIEW_ALL");
  const canExportReport =
    hasPermission("OVERTIME_REPORT:EXPORT") ||
    hasPermission("OVERTIME:EXPORT") ||
    hasPermission("OVERTIME:VIEW_ALL");

  const [loading, setLoading] = useState(false);
  const [overtimeHistory, setOvertimeHistory] = useState<OvertimeReportRecord[]>([]);
  const [filteredReport, setFilteredReport] = useState<OvertimeReportRecord[]>([]);
  const [summary, setSummary] = useState({
    total: 0,
    pending: 0,
    approved: 0,
    rejected: 0,
    pendingHours: 0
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

      const desigResp = await superAdmin.getCommonLookups('DESG');
      const desigData = desigResp?.data || (Array.isArray(desigResp) ? desigResp : []);
      if (desigData) {
        setDesignations(desigData.map((d: any) => ({
          label: d.lookupValue || d.name || d.label,
          value: d.lookupId || d.id || d.value,
        })));
      }
    } catch (e) {
      console.error("Error fetching metadata:", e);
    }
  }, []);

  const calculateSummary = useCallback((data: OvertimeReportRecord[]) => {
    const stats = {
      total: data.length,
      pending: data.filter(i => i.status === 'PENDING').length,
      approved: data.filter(i => i.status === 'APPROVED').length,
      rejected: data.filter(i => i.status === 'REJECTED').length,
      pendingHours: data.filter(i => i.status === 'PENDING').reduce((sum, i) => sum + (parseFloat(i.otHours) || 0), 0)
    };
    setSummary(stats);
  }, []);

  const fetchData = useCallback(async (page?: number, pageSize?: number, filtersToUse?: typeof appliedFilters) => {
    const pageNum = typeof page === "number" ? page : pagination.current;
    const sizeNum = typeof pageSize === "number" ? pageSize : pagination.pageSize;
    const activeFilters = filtersToUse || appliedFilters;
    setLoading(true);
    try {
      let startDate: string | undefined;
      let endDate: string | undefined;
      if (viewMode === 'daily') {
        startDate = selectedDate.format('YYYY-MM-DD');
        endDate = selectedDate.format('YYYY-MM-DD');
      } else if (viewMode === 'weekly') {
        startDate = selectedDate.startOf('week').format('YYYY-MM-DD');
        endDate = selectedDate.endOf('week').format('YYYY-MM-DD');
      } else if (viewMode === 'monthly') {
        startDate = selectedDate.startOf('month').format('YYYY-MM-DD');
        endDate = selectedDate.endOf('month').format('YYYY-MM-DD');
      } else if (viewMode === 'quarterly') {
        startDate = selectedDate.startOf('quarter').format('YYYY-MM-DD');
        endDate = selectedDate.endOf('quarter').format('YYYY-MM-DD');
      } else if (viewMode === 'custom' && dateRange[0] && dateRange[1]) {
        startDate = dateRange[0].format('YYYY-MM-DD');
        endDate = dateRange[1].format('YYYY-MM-DD');
      }

      const resp = await overtimeService.getOvertimeReport({
        branchId: activeFilters.branchId,
        divisionId: activeFilters.divisionId,
        departmentId: activeFilters.departmentId,
        designationId: activeFilters.designationId,
        search: activeFilters.search,
        status: activeFilters.status,
        startDate,
        endDate,
        page: pageNum - 1,
        size: sizeNum
      } as any);

      let data: any[] = [];
      let totalCount = 0;
      let respPage = pageNum;
      if (resp?.data?.content && Array.isArray(resp.data.content)) {
        data = resp.data.content;
        totalCount = resp.data.totalElements ?? data.length;
        respPage = (resp.data.number ?? (pageNum - 1)) + 1;
      } else if (resp?.content && Array.isArray(resp.content)) {
        data = resp.content;
        totalCount = resp.totalElements ?? data.length;
        respPage = (resp.number ?? (pageNum - 1)) + 1;
      } else if (resp && Array.isArray(resp.data)) {
        data = resp.data;
        totalCount = data.length;
      } else if (Array.isArray(resp)) {
        data = resp;
        totalCount = data.length;
      }

      const mapped: OvertimeReportRecord[] = data.map((row: any, idx: number) => {
        const rawDate = row.overtimeDate || row.date || "";
        const formattedDate = rawDate ? dayjs(rawDate).format('DD/MM/YYYY') : "N/A";

        let otHours = "0.00";
        if (row.otHoursFormatted && !row.otHoursFormatted.includes(':')) {
          otHours = Number(row.otHoursFormatted).toFixed(2);
        } else if (row.otMinutes != null) {
          otHours = (Number(row.otMinutes) / 60).toFixed(2);
        } else if (row.otHours != null) {
          otHours = Number(row.otHours).toFixed(2);
        } else if (row.otHoursFormatted && row.otHoursFormatted.includes(':')) {
          const parts = row.otHoursFormatted.split(':');
          const hours = parseInt(parts[0], 10) || 0;
          const mins = parseInt(parts[1], 10) || 0;
          otHours = (hours + mins / 60).toFixed(2);
        }

        const division = row.division || (row.employee?.jobDetail?.division?.lookupValue) || "-";
        const department = row.deptName || (row.department ? row.department.deptName || row.department.lookupValue : (row.employee?.jobDetail?.department?.lookupValue || "-"));
        const shift = row.shift || row.shiftName || (row.dailySummary?.shift?.shiftName || "-");

        return {
          key: row.overtimeId || row.id || idx,
          sno: (pageNum - 1) * sizeNum + idx + 1,
          empId: row.empNo || row.employeeId || "-",
          empName: row.empName || (row.employee ? row.employee.empName : "Unknown"),
          division: division,
          department: department,
          rawDate: rawDate,
          overtimeDate: formattedDate,
          shift: shift,
          otHours: otHours,
          otStartTime: row.otStartTime || "N/A",
          otEndTime: row.otEndTime || "N/A",
          otRateMultiplier: row.otRateMultiplier ? `${row.otRateMultiplier}x` : "1x",
          status: row.status || "PENDING",
          approver: row.approverName || "Pending",
          departmentId: row.departmentId || row.department?.lookupId,
          divisionId: row.divisionId || row.employee?.jobDetail?.division?.lookupId,
          id: row.id || row.overtimeId,
          branchName: row.branchName || "N/A",
          reason: row.reason || "N/A",
          approverRemarks: row.approverRemarks || row.comments || "N/A",
          createdDateTime: row.createdDateTime || "N/A"
        };
      });

      setOvertimeHistory(mapped);
      setPagination({
        current: respPage,
        pageSize: sizeNum,
        total: totalCount,
      });
      calculateSummary(mapped);

      if ((activeFilters.search || activeFilters.branchId || activeFilters.departmentId) && reportTableRef.current) {
        reportTableRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    } catch (e: any) {
      toastService.error(e.message || "Failed to fetch report data");
    } finally {
      setLoading(false);
    }
  }, [appliedFilters, calculateSummary, viewMode, selectedDate, dateRange]);

  useEffect(() => {
    if (isLoadingPermissions || !canViewReport) {
      return;
    }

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
  }, [fetchMetaData, fetchData, isLoadingPermissions, canViewReport]);

  const filteredDepartments = selectedFilters.divisionId
    ? departments.filter(d => d.parentId === selectedFilters.divisionId)
    : departments;

  const handleApplyFilters = () => {
    setAppliedFilters(selectedFilters);
    setPagination(prev => ({ ...prev, current: 1 }));
    fetchData(1, pagination.pageSize, selectedFilters);
  };

  const handleResetFilters = () => {
    setSelectedFilters(initialFilters);
    setAppliedFilters(initialFilters);
    setViewMode('monthly');
    setSelectedDate(dayjs());
    setDateRange([dayjs().startOf('month'), dayjs()]);
    setPagination(prev => ({ ...prev, current: 1 }));
    fetchData(1, pagination.pageSize, initialFilters);
  };

  // Synchronize client-side filtering and strict ordering by Date, Division, and Department
  useEffect(() => {
    let filtered = [...overtimeHistory];

    if (appliedFilters.search) {
      try {
        const regex = new RegExp(appliedFilters.search, 'i');
        filtered = filtered.filter(f =>
          regex.test(f.empName) || regex.test(f.empId)
        );
      } catch (e) {
        const lowerSearch = appliedFilters.search.toLowerCase();
        filtered = filtered.filter(f =>
          f.empName.toLowerCase().includes(lowerSearch) ||
          f.empId.toLowerCase().includes(lowerSearch)
        );
      }
    }

    if (appliedFilters.status) {
      const statusToMatch = appliedFilters.status.toUpperCase();
      filtered = filtered.filter(f =>
        (f.status && f.status.toUpperCase() === statusToMatch)
      );
    }

    if (appliedFilters.divisionId) {
      const deptIds = departments.filter(d => d.parentId === appliedFilters.divisionId).map(d => d.value);
      filtered = filtered.filter(f =>
        f.divisionId === appliedFilters.divisionId ||
        (f.departmentId && deptIds.includes(f.departmentId))
      );
    }

    if (appliedFilters.departmentId) {
      const targetDeptId = appliedFilters.departmentId;
      const targetDept = departments.find(d => d.value === targetDeptId);

      filtered = filtered.filter(f => {
        const idMatch = f.departmentId === targetDeptId;
        const nameMatch = targetDept ? (f.department === targetDept.label) : false;
        return idMatch || nameMatch;
      });
    }

    // Required Ordering: Date, Division, Department
    filtered.sort((a, b) => {
      // 1. Date
      const dateA = a.rawDate ? dayjs(a.rawDate).valueOf() : (a.overtimeDate ? dayjs(a.overtimeDate, 'DD/MM/YYYY').valueOf() : 0);
      const dateB = b.rawDate ? dayjs(b.rawDate).valueOf() : (b.overtimeDate ? dayjs(b.overtimeDate, 'DD/MM/YYYY').valueOf() : 0);
      if (dateA !== dateB) {
        return dateA - dateB;
      }
      // 2. Division
      const divA = (a.division || '').toLowerCase();
      const divB = (b.division || '').toLowerCase();
      const divComp = divA.localeCompare(divB);
      if (divComp !== 0) {
        return divComp;
      }
      // 3. Department
      const deptA = (a.department || '').toLowerCase();
      const deptB = (b.department || '').toLowerCase();
      const deptComp = deptA.localeCompare(deptB);
      if (deptComp !== 0) {
        return deptComp;
      }
      // 4. Employee ID
      return String(a.empId || '').localeCompare(String(b.empId || ''));
    });

    // Re-index S.No based on order
    const ordered = filtered.map((item, index) => ({
      ...item,
      sno: index + 1
    }));

    setFilteredReport(ordered);
    calculateSummary(ordered);
  }, [appliedFilters, overtimeHistory, departments, calculateSummary]);

  // Excel Export matching report structure & order
  const handleExportExcel = async () => {
    if (filteredReport.length === 0) {
      toastService.info("No data available to export");
      return;
    }

    Modal.confirm({
      title: 'Confirm Excel Export',
      content: `You are about to export ${filteredReport.length} overtime records to an Excel file. Do you want to proceed?`,
      okText: 'Export Now',
      cancelText: 'Cancel',
      width: 450,
      icon: <FileExcelOutlined style={{ color: '#107c41' }} />,
      onOk: async () => {
        try {
          const workbook = new ExcelJS.Workbook();
          const worksheet = workbook.addWorksheet('Overtime Report');

          worksheet.columns = [
            { header: 'S.No', key: 'sno', width: 8 },
            { header: 'Employee ID', key: 'empId', width: 16 },
            { header: 'Employee Name', key: 'empName', width: 28 },
            { header: 'Division', key: 'division', width: 22 },
            { header: 'Department', key: 'department', width: 24 },
            { header: 'Date', key: 'overtimeDate', width: 16 },
            { header: 'Shift', key: 'shift', width: 18 },
            { header: 'OT Hours', key: 'otHours', width: 15 },
          ];

          let totalHours = 0;
          filteredReport.forEach((item, index) => {
            const hrs = parseFloat(item.otHours) || 0;
            totalHours += hrs;
            worksheet.addRow({
              sno: index + 1,
              empId: item.empId,
              empName: item.empName,
              division: item.division || '-',
              department: item.department || '-',
              overtimeDate: item.overtimeDate,
              shift: item.shift || '-',
              otHours: hrs,
            });
          });

          // Summary Total Row
          const totalRow = worksheet.addRow({
            sno: '',
            empId: '',
            empName: '',
            division: '',
            department: '',
            overtimeDate: '',
            shift: 'TOTAL',
            otHours: Number(totalHours.toFixed(2)),
          });
          totalRow.font = { bold: true };

          // Header styling
          worksheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
          worksheet.getRow(1).fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FF182B49' }
          };

          // Borders & alignments
          worksheet.eachRow((row, rowNumber) => {
            row.eachCell((cell, colNumber) => {
              cell.border = {
                top: { style: 'thin', color: { argb: 'FFE0E0E0' } },
                left: { style: 'thin', color: { argb: 'FFE0E0E0' } },
                bottom: { style: 'thin', color: { argb: 'FFE0E0E0' } },
                right: { style: 'thin', color: { argb: 'FFE0E0E0' } },
              };
              if (rowNumber > 1) {
                if ([1, 2, 6, 7].includes(colNumber)) {
                  cell.alignment = { horizontal: 'center' };
                } else if (colNumber === 8) {
                  cell.alignment = { horizontal: 'right' };
                  if (typeof cell.value === 'number') {
                    cell.numFmt = '0.00';
                  }
                }
              } else {
                cell.alignment = { horizontal: 'center', vertical: 'middle' };
              }
            });
          });

          const buffer = await workbook.xlsx.writeBuffer();
          const data = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
          saveAs(data, `Overtime_Report_${dayjs().format('YYYY-MM-DD')}.xlsx`);
          toastService.success("Excel report exported successfully");
        } catch (error) {
          console.error("Export failed:", error);
          toastService.error("Failed to export Excel report");
        }
      }
    });
  };

  // PDF Export matching Image 3 & Image 4 reference design:
  // - Clean layout with centered company name and report subtitle
  // - Metric cards row REMOVED as requested in Image 3
  // - Clean tabular layout ordered by Date, Division, and Department
  // - Signatures block preserved at bottom: Supervisor, Manager, General Manager
  const handleExportPDF = () => {
    try {
      const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();

      // Company Name (Centered, bold - Image 4)
      doc.setFontSize(15);
      doc.setTextColor(24, 43, 73);
      doc.setFont("helvetica", "bold");
      doc.text("ASHOK TEXTILE MILLS (P) LTD", pageWidth / 2, 14, { align: "center" });

      // Subtitle / Report Title
      doc.setFontSize(11);
      doc.setTextColor(51, 65, 85);
      doc.setFont("helvetica", "bold");
      doc.text("Overtime Report", pageWidth / 2, 20, { align: "center" });

      // Period Information
      doc.setFontSize(8.5);
      doc.setTextColor(100, 116, 139);
      doc.setFont("helvetica", "normal");
      let periodText = "Period: System-wide";
      if (viewMode === 'monthly') {
        periodText = `Period: Month of ${selectedDate.format('MMMM YYYY')}`;
      } else if (viewMode === 'daily') {
        periodText = `Period: Date ${selectedDate.format('DD/MM/YYYY')}`;
      } else if (viewMode === 'weekly') {
        periodText = `Period: ${selectedDate.startOf('week').format('DD/MM/YYYY')} to ${selectedDate.endOf('week').format('DD/MM/YYYY')}`;
      } else if (viewMode === 'quarterly') {
        periodText = `Period: Q${selectedDate.quarter()} ${selectedDate.year()}`;
      } else if (viewMode === 'custom' && dateRange[0] && dateRange[1]) {
        periodText = `Period: ${dateRange[0].format('DD/MM/YYYY')} to ${dateRange[1].format('DD/MM/YYYY')}`;
      }
      doc.text(periodText, pageWidth / 2, 25, { align: "center" });

      // Table Headers matching specification: Employee ID, Employee Name, Division, Department, Date, Shift, OT Hours
      const headers = [
        ["S.No", "Employee ID", "Employee Name", "Division", "Department", "Date", "Shift", "OT Hours"]
      ];

      const tableData = filteredReport.map((item, index) => [
        index + 1,
        item.empId,
        item.empName,
        item.division || "-",
        item.department || "-",
        item.overtimeDate,
        item.shift || "-",
        Number(item.otHours || 0).toFixed(2)
      ]);

      const totalOtHours = filteredReport.reduce((acc, curr) => acc + (parseFloat(curr.otHours) || 0), 0);

      // Summary Total Row
      tableData.push([
        "",
        "",
        "",
        "",
        "",
        "",
        "TOTAL",
        totalOtHours.toFixed(2)
      ]);

      // Direct Table rendering (metric boxes removed as requested in Image 3)
      autoTable(doc, {
        head: headers,
        body: tableData,
        startY: 29,
        styles: {
          fontSize: 8,
          cellPadding: 2.2,
          textColor: [30, 41, 59],
          lineColor: [180, 180, 180],
          lineWidth: 0.1,
        },
        headStyles: {
          fillColor: [24, 43, 73],
          textColor: [255, 255, 255],
          fontStyle: "bold",
          fontSize: 8,
          halign: "center",
        },
        columnStyles: {
          0: { halign: "center", cellWidth: 12 }, // S.No
          1: { halign: "center", cellWidth: 22 }, // Employee ID
          2: { halign: "left", cellWidth: 38 },   // Employee Name
          3: { halign: "left", cellWidth: 26 },   // Division
          4: { halign: "left", cellWidth: 28 },   // Department
          5: { halign: "center", cellWidth: 22 }, // Date
          6: { halign: "center", cellWidth: 22 }, // Shift
          7: { halign: "right", cellWidth: 18 },  // OT Hours
        },
        alternateRowStyles: {
          fillColor: [250, 250, 250],
        },
        didParseCell: (data) => {
          // Format the last total row
          if (data.row.index === tableData.length - 1) {
            data.cell.styles.fontStyle = 'bold';
            data.cell.styles.fillColor = [240, 240, 240];
            if (data.column.index === 6) {
              data.cell.styles.halign = 'right';
            }
          }
        },
        margin: { left: 11, right: 11, top: 29, bottom: 22 },
        didDrawPage: (data) => {
          doc.setFontSize(7.5);
          doc.setTextColor(140);
          doc.text(`Page ${data.pageNumber}`, pageWidth - 20, pageHeight - 8);
          doc.text("Ashok Textile Mills (P) Ltd - Confidential", 12, pageHeight - 8);
        }
      });

      // Signature section (Supervisor, Manager, General Manager)
      let finalY = (doc as any).lastAutoTable.finalY || 40;
      if (finalY + 35 > pageHeight) {
        doc.addPage();
        finalY = 32;
      } else {
        finalY += 30;
      }

      doc.setFontSize(9);
      doc.setTextColor(24, 43, 73);
      doc.setFont("helvetica", "bold");

      const lineY = finalY - 7;
      doc.setDrawColor(120);
      doc.setLineWidth(0.4);

      // Supervisor (Left)
      doc.text("Supervisor", 36, finalY, { align: "center" });
      doc.line(16, lineY, 56, lineY);

      // Manager (Center)
      doc.text("Manager", pageWidth / 2, finalY, { align: "center" });
      doc.line(pageWidth / 2 - 20, lineY, pageWidth / 2 + 20, lineY);

      // General Manager (Right)
      doc.text("General Manager", pageWidth - 36, finalY, { align: "center" });
      doc.line(pageWidth - 56, lineY, pageWidth - 16, lineY);

      doc.save(`Overtime_Report_${dayjs().format('YYYY-MM-DD')}.pdf`);
      toastService.success("Overtime report PDF exported successfully");
    } catch (error) {
      console.error("PDF Export failed:", error);
      toastService.error("Failed to export PDF report");
    }
  };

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
                You do not have the necessary permissions (OVERTIME:VIEW_ALL) to view this report.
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
    <div className="overtime-report-container" style={{ minHeight: "100vh", padding: 0, background: "#ffffff" }}>
      <div style={{ padding: isMobile ? "16px" : "24px" }}>
        <Row gutter={[16, 16]} align="middle" style={{ marginBottom: 24 }}>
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
                        Overtime Management Report
                      </Title>
                      <Breadcrumb
                        style={{ marginTop: 4 }}
                        items={[
                          { title: <HomeOutlined style={{ cursor: 'pointer' }} />, onClick: () => navigate("/") },
                          { title: <a onClick={() => navigate("/reports")}>Reports</a> },
                          { title: "Overtime Report" },
                        ]}
                      />
                    </div>
                  </Flex>
                  {canExportReport && (
                  <Button
                    type="primary"
                    icon={<FilePdfOutlined />}
                    onClick={handleExportPDF}
                    size="small"
                  >
                    Export Report
                  </Button>
                  )}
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
                      Overtime Management Report
                    </Title>
                    <Breadcrumb
                      style={{ marginTop: "4px" }}
                      items={[
                        { title: <HomeOutlined style={{ cursor: 'pointer' }} />, onClick: () => navigate("/") },
                        { title: <a onClick={() => navigate("/reports")}>Reports</a> },
                        { title: "Overtime Report" },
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

        {/* Filter Bar */}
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
              placeholder="Search by ID or Name..."
              value={selectedFilters.search}
              onChange={e => setSelectedFilters(prev => ({ ...prev, search: e.target.value }))}
              onPressEnter={handleApplyFilters}
              allowClear
              style={{ width: "100%", height: "32px" }}
            />
          </div>

          <div className="field">
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Status</div>
            <Select
              placeholder="All Status"
              style={{ width: "100%", height: 32 }}
              allowClear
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
                style={{ minWidth: 'auto', whiteSpace: 'nowrap' }}
              >
                {!isMobile && <span className="btn-text">Apply</span>}
              </Button>
            </Tooltip>
            <Tooltip title="Reset all filters">
              <Button
                className="reset-btn"
                icon={<ReloadOutlined />}
                onClick={handleResetFilters}
                style={{ minWidth: 'auto', whiteSpace: 'nowrap' }}
              >
                {!isMobile && <span className="btn-text">Reset</span>}
              </Button>
            </Tooltip>
          </div>
        </div>

        <Divider style={{ margin: "24px 0" }} />

        {/* Metric Summary Cards */}
        <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
          <Col xs={12} sm={8} md={4} lg={4}>
            <Card variant="borderless" className="auto-report-stat-card" styles={{ body: { padding: '16px 20px' } }}>
              <div style={{ color: '#595959', fontSize: 12, fontWeight: 500, marginBottom: 4 }}>Total Requests</div>
              <div style={{ fontSize: 24, fontWeight: 700, color: '#0f172a' }}>{summary.total}</div>
            </Card>
          </Col>

          <Col xs={12} sm={8} md={5} lg={5}>
            <Card variant="borderless" className="auto-report-stat-card" styles={{ body: { padding: '16px 20px' } }}>
              <div style={{ color: '#595959', fontSize: 12, fontWeight: 500, marginBottom: 4 }}>Approved</div>
              <div style={{ fontSize: 24, fontWeight: 700, color: '#16a34a', display: 'flex', alignItems: 'center', gap: 8 }}>
                <CheckCircleFilled style={{ fontSize: 20 }} />
                {summary.approved}
              </div>
            </Card>
          </Col>

          <Col xs={12} sm={8} md={5} lg={5}>
            <Card variant="borderless" className="auto-report-stat-card" styles={{ body: { padding: '16px 20px' } }}>
              <div style={{ color: '#595959', fontSize: 12, fontWeight: 500, marginBottom: 4 }}>Pending</div>
              <div style={{ fontSize: 24, fontWeight: 700, color: '#d97706', display: 'flex', alignItems: 'center', gap: 8 }}>
                <ClockCircleFilled style={{ fontSize: 20 }} />
                {summary.pending}
              </div>
            </Card>
          </Col>

          <Col xs={12} sm={8} md={5} lg={5}>
            <Card variant="borderless" className="auto-report-stat-card" styles={{ body: { padding: '16px 20px' } }}>
              <div style={{ color: '#595959', fontSize: 12, fontWeight: 500, marginBottom: 4 }}>Rejected</div>
              <div style={{ fontSize: 24, fontWeight: 700, color: '#dc2626', display: 'flex', alignItems: 'center', gap: 8 }}>
                <CloseCircleFilled style={{ fontSize: 20 }} />
                {summary.rejected}
              </div>
            </Card>
          </Col>

          <Col xs={12} sm={8} md={5} lg={5}>
            <Card variant="borderless" className="auto-report-stat-card" styles={{ body: { padding: '16px 20px' } }}>
              <div style={{ color: '#595959', fontSize: 12, fontWeight: 500, marginBottom: 4 }}>Pending Hours</div>
              <div style={{ fontSize: 24, fontWeight: 700, color: '#7c3aed', display: 'flex', alignItems: 'center', gap: 8 }}>
                <TeamOutlined style={{ fontSize: 20 }} />
                {summary.pendingHours.toFixed(2)}
              </div>
            </Card>
          </Col>
        </Row>

        {/* Table Records (Charts row removed as marked in Image 1: "i maeked remove it") */}
        <Row gutter={[24, 24]} style={{ marginBottom: 24 }} ref={reportTableRef}>
          <Col xs={24}>
            <Card
              title="Comprehensive Overtime Transaction Records"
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
                  showTotal: (total, range) => `${range[0]}-${range[1]} of ${total} records (Ordered by Date, Division, Department)`,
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
                scroll={{ x: 'max-content' }}
                size="middle"
                columns={[
                  {
                    title: "S.No",
                    dataIndex: "sno",
                    key: "sno",
                    width: 70,
                    align: "center",
                    render: (_: any, record: OvertimeReportRecord) => record.sno
                  },
                  {
                    title: "Employee ID",
                    dataIndex: "empId",
                    key: "empId",
                    width: 130,
                    align: "center",
                    render: (text: string) => (
                      <Tag color="cyan" style={{ fontWeight: 600, fontSize: 13, padding: '2px 8px' }}>
                        {text}
                      </Tag>
                    )
                  },
                  {
                    title: "Employee Name",
                    dataIndex: "empName",
                    key: "empName",
                    width: 220,
                    render: (text: string, record: OvertimeReportRecord) => (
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
                  {
                    title: "Division",
                    dataIndex: "division",
                    key: "division",
                    width: 160,
                    render: (div: string) => div || "-"
                  },
                  {
                    title: "Department",
                    dataIndex: "department",
                    key: "department",
                    width: 170,
                    render: (dept: string) => dept || "-"
                  },
                  {
                    title: "Date",
                    dataIndex: "overtimeDate",
                    key: "overtimeDate",
                    width: 120,
                    align: "center",
                    render: (date: string) => (
                      <span style={{ fontWeight: 500 }}>{date}</span>
                    )
                  },
                  {
                    title: "Shift",
                    dataIndex: "shift",
                    key: "shift",
                    width: 140,
                    align: "center",
                    render: (shift: string) => (
                      <Tag color="blue" style={{ borderRadius: 4, padding: '1px 8px', fontWeight: 500 }}>
                        {shift || "-"}
                      </Tag>
                    )
                  },
                  {
                    title: "OT Hours",
                    dataIndex: "otHours",
                    key: "otHours",
                    width: 110,
                    align: "right",
                    render: (hrs: string) => (
                      <span style={{ fontWeight: 700, color: '#182b49' }}>
                        {Number(hrs || 0).toFixed(2)}
                      </span>
                    )
                  },
                  {
                    title: "Status",
                    dataIndex: "status",
                    key: "status",
                    width: 120,
                    align: "center",
                    render: (status: string) => {
                      let colorClass = "";
                      if (status === "APPROVED") colorClass = "status-approved";
                      else if (status === "PENDING") colorClass = "status-pending";
                      else if (status === "REJECTED") colorClass = "status-rejected";
                      return <span className={`status-tag ${colorClass}`}>{status}</span>;
                    }
                  }
                ]}
                summary={(pageData) => {
                  let pageTotalOt = 0;
                  pageData.forEach(({ otHours }) => {
                    pageTotalOt += parseFloat(otHours) || 0;
                  });
                  return (
                    <Table.Summary fixed>
                      <Table.Summary.Row style={{ backgroundColor: '#fafafa', fontWeight: 600 }}>
                        <Table.Summary.Cell index={0} colSpan={7} align="right">
                          Total OT Hours (This Page)
                        </Table.Summary.Cell>
                        <Table.Summary.Cell index={1} align="right">
                          <span style={{ color: '#182b49', fontWeight: 700 }}>{pageTotalOt.toFixed(2)}</span>
                        </Table.Summary.Cell>
                        <Table.Summary.Cell index={2} />
                      </Table.Summary.Row>
                    </Table.Summary>
                  );
                }}
              />
            </Card>
          </Col>
        </Row>
      </div>

      {/* Details Modal */}
      <Modal
        title={<Space><AuditOutlined style={{ color: '#1890ff' }} />Comprehensive Overtime Details</Space>}
        open={detailsVisible}
        onCancel={() => setDetailsVisible(false)}
        footer={[
          <Button key="close" onClick={() => setDetailsVisible(false)}>Close</Button>
        ]}
        width={540}
      >
        {selectedRecord && (
          <div style={{ padding: '4px 0' }}>
            <Card size="small" style={{ marginBottom: 16, border: '1px solid #f0f0f0' }}>
              <Row gutter={[16, 12]}>
                <Col span={24}>
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>Employee Name</Typography.Text>
                  <div style={{ fontWeight: 600, fontSize: 16 }}>
                    {selectedRecord.empName} <span style={{ color: '#8c8c8c', fontWeight: 400, fontSize: 12 }}>({selectedRecord.empId})</span>
                  </div>
                </Col>
                <Col span={12}>
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>Division</Typography.Text>
                  <div style={{ fontWeight: 500 }}>{selectedRecord.division}</div>
                </Col>
                <Col span={12}>
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>Department</Typography.Text>
                  <div style={{ fontWeight: 500 }}>{selectedRecord.department}</div>
                </Col>
                <Col span={12}>
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>Branch</Typography.Text>
                  <div style={{ fontWeight: 500, color: '#1890ff' }}>{selectedRecord.branchName}</div>
                </Col>
                <Col span={12}>
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>Shift</Typography.Text>
                  <div style={{ fontWeight: 500 }}>{selectedRecord.shift}</div>
                </Col>
              </Row>
            </Card>

            <Typography.Text strong style={{ display: 'block', marginBottom: 12 }}>Overtime Information</Typography.Text>
            <Row gutter={[16, 16]} style={{ marginBottom: 20 }}>
              <Col span={12}>
                <div style={{ background: '#f9f9f9', padding: 12, borderRadius: 8 }}>
                  <Typography.Text type="secondary" style={{ fontSize: 11 }}>Date</Typography.Text>
                  <div style={{ fontWeight: 500 }}>{selectedRecord.overtimeDate}</div>
                </div>
              </Col>
              <Col span={12}>
                <div style={{ background: '#f0f7ff', padding: 12, borderRadius: 8 }}>
                  <Typography.Text type="secondary" style={{ fontSize: 11 }}>OT Hours</Typography.Text>
                  <div style={{ fontWeight: 500, color: '#0050b3' }}>{selectedRecord.otHours} hrs</div>
                </div>
              </Col>
            </Row>

            <Row gutter={[16, 16]} style={{ marginBottom: 20 }}>
              <Col span={12}>
                <div style={{ background: '#f9f9f9', padding: 12, borderRadius: 8 }}>
                  <Typography.Text type="secondary" style={{ fontSize: 11 }}>Start Time</Typography.Text>
                  <div style={{ fontWeight: 500 }}>{selectedRecord.otStartTime}</div>
                </div>
              </Col>
              <Col span={12}>
                <div style={{ background: '#f9f9f9', padding: 12, borderRadius: 8 }}>
                  <Typography.Text type="secondary" style={{ fontSize: 11 }}>End Time</Typography.Text>
                  <div style={{ fontWeight: 500 }}>{selectedRecord.otEndTime}</div>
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
                <Typography.Text type="secondary" style={{ fontSize: 12 }}>Rate Multiplier</Typography.Text>
                <div style={{ fontWeight: 500, marginTop: 4 }}>{selectedRecord.otRateMultiplier}</div>
              </Col>
            </Row>

            <Divider style={{ margin: '16px 0' }} />

            <Typography.Text type="secondary" style={{ fontSize: 12 }}>Approver Remarks</Typography.Text>
            <div style={{ background: '#fafafa', padding: 12, borderRadius: 8, marginTop: 8 }}>
              <Typography.Paragraph style={{ whiteSpace: 'pre-wrap', marginBottom: 0 }}>
                {selectedRecord.approverRemarks || 'No remarks provided'}
              </Typography.Paragraph>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default OvertimeReport;

import React, { useState, useCallback, useMemo, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Card, Typography, Row, Col, DatePicker, Button, Table, Space, Input, Select, Tooltip, Breadcrumb, Flex, Modal, Divider, Grid } from "antd";
import { SearchOutlined, ReloadOutlined, FileExcelOutlined, FilePdfOutlined, UserOutlined, ArrowLeftOutlined, HomeOutlined, AuditOutlined, TeamOutlined, CheckCircleFilled, ClockCircleFilled, CloseCircleFilled } from "@ant-design/icons";
import dayjs, { Dayjs } from "dayjs";
import { Pie, Column, Bar } from "@ant-design/plots";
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

import isSameOrBefore from "dayjs/plugin/isSameOrBefore";
import isSameOrAfter from "dayjs/plugin/isSameOrAfter";

dayjs.extend(quarterOfYear);
dayjs.extend(weekOfYear);
dayjs.extend(advancedFormat);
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
  const otTypeChartRef = useRef<any>(null);
  const statusChartRef = useRef<any>(null);
  const deptChartRef = useRef<any>(null);

  const { user, isLoadingPermissions, hasPermission } = useAuth();
  const isFetchingRef = useRef(false);

  const [selectedRecord, setSelectedRecord] = useState<any>(null);
  const [detailsVisible, setDetailsVisible] = useState(false);

  const canViewReport = hasPermission("OVERTIME:VIEW_ALL");

  const [loading, setLoading] = useState(false);
  const [overtimeHistory, setOvertimeHistory] = useState<any[]>([]);
  const [filteredReport, setFilteredReport] = useState<any[]>([]);
  const [summary, setSummary] = useState({
    total: 0,
    pending: 0,
    approved: 0,
    rejected: 0,
    pendingHours: 0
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

  const calculateSummary = useCallback((data: any[]) => {
    const stats = {
      total: data.length,
      pending: data.filter(i => i.status === 'PENDING').length,
      approved: data.filter(i => i.status === 'APPROVED').length,
      rejected: data.filter(i => i.status === 'REJECTED').length,
      pendingHours: data.filter(i => i.status === 'PENDING').reduce((sum, i) => sum + (parseFloat(i.otHours) || 0), 0)
    };
    setSummary(stats);
  }, []);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const resp = await overtimeService.getOvertimeReport({
        branchId: appliedFilters.branchId,
        search: appliedFilters.search,
        status: appliedFilters.status,
        departmentId: appliedFilters.departmentId,
        designationId: appliedFilters.designationId
      } as any);

      let data: any[] = [];
      if (resp?.data?.content && Array.isArray(resp.data.content)) {
        data = resp.data.content;
      } else if (resp && Array.isArray(resp.data)) {
        data = resp.data;
      } else if (Array.isArray(resp)) {
        data = resp;
      }

      const mapped = data.map((row: any, idx: number) => ({
        key: row.overtimeId || row.id || idx,
        empId: row.empNo,
        empName: row.empName || (row.employee ? row.employee.empName : "Unknown"),
        department: row.deptName || (row.department ? row.department.deptName : "N/A"),
        overtimeDate: row.overtimeDate ? dayjs(row.overtimeDate).format('DD MMM YYYY') : "N/A",
        otStartTime: row.otStartTime || "N/A",
        otEndTime: row.otEndTime || "N/A",
        otHours: row.otHoursFormatted || row.otMinutes ? (row.otMinutes / 60).toFixed(2) : "0",
        otRateMultiplier: row.otRateMultiplier || "1x",
        status: row.status,
        approver: row.approverName || "Pending",
        departmentId: row.departmentId || row.department?.lookupId,
        id: row.id || row.overtimeId,
        branchName: row.branchName || "N/A",
        reason: row.reason || "N/A",
        approverRemarks: row.approverRemarks || "N/A",
        createdDateTime: row.createdDateTime || "N/A"
      }));

      setOvertimeHistory(mapped);
      calculateSummary(mapped);

      if ((appliedFilters.search || appliedFilters.branchId || appliedFilters.departmentId) && reportTableRef.current) {
        reportTableRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    } catch (e: any) {
      toastService.error(e.message || "Failed to fetch report data");
    } finally {
      setLoading(false);
    }
  }, [appliedFilters, calculateSummary]);

  React.useEffect(() => {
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
  }, [fetchMetaData, fetchData, selectedDate, dateRange, viewMode, isLoadingPermissions, canViewReport]);

  const filteredDepartments = selectedFilters.divisionId
    ? departments.filter(d => d.parentId === selectedFilters.divisionId)
    : departments;

  const handleApplyFilters = () => {
    setAppliedFilters(selectedFilters);
  };

  const handleResetFilters = () => {
    setSelectedFilters(initialFilters);
    setAppliedFilters(initialFilters);
    setViewMode('monthly');
    setSelectedDate(dayjs());
    setDateRange([dayjs().startOf('month'), dayjs()]);
  };

  React.useEffect(() => {
    let filtered = [...overtimeHistory];

    if (appliedFilters.search) {
      try {
        const regex = new RegExp(appliedFilters.search, 'i');
        filtered = filtered.filter(f =>
          regex.test(f.empName)
        );
      } catch (e) {
        const lowerSearch = appliedFilters.search.toLowerCase();
        filtered = filtered.filter(f =>
          f.empName.toLowerCase().includes(lowerSearch)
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
      filtered = filtered.filter(f => deptIds.includes(f.departmentId));
    }

    if (appliedFilters.departmentId) {
      const targetDeptId = appliedFilters.departmentId;
      const targetDept = departments.find(d => d.value == targetDeptId);

      filtered = filtered.filter(f => {
        const idMatch = f.departmentId == targetDeptId;
        const nameMatch = targetDept ? (f.department === targetDept.label) : false;
        return idMatch || nameMatch;
      });
    }

    setFilteredReport(filtered);
  }, [appliedFilters, overtimeHistory, departments]);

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
            { header: 'Employee ID', key: 'empId', width: 15 },
            { header: 'Employee Name', key: 'empName', width: 25 },
            { header: 'Department', key: 'department', width: 20 },
            { header: 'Overtime Date', key: 'overtimeDate', width: 15 },
            { header: 'Start Time', key: 'otStartTime', width: 12 },
            { header: 'End Time', key: 'otEndTime', width: 12 },
            { header: 'Hours', key: 'otHours', width: 10 },
            { header: 'Rate Multiplier', key: 'otRateMultiplier', width: 12 },
            { header: 'Status', key: 'status', width: 12 },
            { header: 'Approver', key: 'approver', width: 15 },
          ];

          filteredReport.forEach(item => {
            worksheet.addRow({
              empId: item.empId,
              empName: item.empName,
              department: item.department,
              overtimeDate: item.overtimeDate,
              otStartTime: item.otStartTime,
              otEndTime: item.otEndTime,
              otHours: item.otHours,
              otRateMultiplier: item.otRateMultiplier,
              status: item.status,
              approver: item.approver,
            });
          });

          worksheet.getRow(1).font = { bold: true };
          worksheet.getRow(1).fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FFE0E0E0' }
          };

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

  const handleExportPDF = () => {
    try {
      const doc = new jsPDF();
      const pageWidth = doc.internal.pageSize.getWidth();

      doc.setFontSize(20);
      doc.setTextColor(24, 43, 73);
      doc.setFont("helvetica", "bold");
      doc.text("Ashok Textile Mills Pvt Ltd", 14, 18);
      
      doc.setFontSize(14);
      doc.setTextColor(71, 85, 105);
      doc.setFont("helvetica", "normal");
      doc.text("Overtime Management Comprehensive Report", 14, 26);

      doc.setFontSize(9);
      doc.setTextColor(100, 116, 139);
      const isFiltered = (appliedFilters.search || appliedFilters.status || appliedFilters.branchId || appliedFilters.departmentId);
      doc.text(`Report Period: ${isFiltered ? 'Filtered Results' : 'System-wide'}`, 14, 33);

      const boxY = 40;
      const boxHeight = 16;
      const gap = 4;

      const summaries = [
        { label: "Total", value: summary.total, color: [24, 144, 255] },
        { label: "Approved", value: summary.approved, color: [82, 196, 26] },
        { label: "Pending", value: summary.pending, color: [250, 173, 20] },
        { label: "Rejected", value: summary.rejected, color: [245, 34, 45] },
        { label: "Pending Hrs", value: summary.pendingHours.toFixed(2), color: [114, 46, 209] }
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

      doc.setFontSize(12);
      doc.setTextColor(40);
      doc.text("Comprehensive Overtime Transaction Records", 14, currentY);

      const tableData = filteredReport.map(item => [
        item.empId,
        item.empName,
        item.department,
        item.overtimeDate,
        item.otStartTime,
        item.otEndTime,
        item.otHours,
        item.otRateMultiplier,
        item.status
      ]);

      const headers = [["Emp ID", "Employee", "Department", "Date", "Start", "End", "Hours", "Rate", "Status"]];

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
          doc.text("Payroll & Overtime Management System - Confidential", 14, doc.internal.pageSize.height - 10);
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

      doc.save(`Overtime_Full_Report_${dayjs().format('YYYY-MM-DD')}.pdf`);
      toastService.success("Full PDF report exported successfully");
    } catch (error) {
      console.error("Full PDF Export failed:", error);
      toastService.error("Failed to export full PDF report");
    }
  };

  const otHoursChartData = useMemo(() => {
    const dist = filteredReport.reduce((acc: any, curr: any) => {
      acc[curr.status] = (acc[curr.status] || 0) + parseFloat(curr.otHours);
      return acc;
    }, {});
    return Object.keys(dist)
      .filter(key => key !== 'undefined')
      .map(key => ({ type: key, value: parseFloat(dist[key].toFixed(2)) }));
  }, [filteredReport]);

  const deptChartData = useMemo(() => {
    const dist = filteredReport.reduce((acc: any, curr: any) => {
      acc[curr.department] = (acc[curr.department] || 0) + parseFloat(curr.otHours);
      return acc;
    }, {});
    return Object.keys(dist)
      .filter(key => key !== 'undefined' && key !== 'N/A')
      .map(key => ({ org: key, count: parseFloat(dist[key].toFixed(2)) }));
  }, [filteredReport]);

  const statusChartData = useMemo(() => {
    const dist = filteredReport.reduce((acc: any, curr: any) => {
      acc[curr.status] = (acc[curr.status] || 0) + 1;
      return acc;
    }, {});
    return Object.keys(dist).map(key => ({ status: key, value: dist[key] }));
  }, [filteredReport]);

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
                  <Button
                                      type="primary"
                                      icon={<FilePdfOutlined />}
                                      onClick={handleExportPDF}
                                      size="small"
                                    >
                                      Export Report
                                    </Button>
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
                  <Button
                    type="primary"
                    icon={<FilePdfOutlined />}
                    onClick={handleExportPDF}
                  >
                    Export Report
                  </Button>
                </Flex>
              </Flex>
            )}
          </Col>
        </Row>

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

        <Row gutter={[24, 24]} style={{ marginBottom: 24 }}>
          <Col xs={24} md={12} lg={8}>
            <Card title="Overtime Hours by Status" variant="borderless" styles={{ body: { height: 320, padding: '10px 0' } }}>
              {otHoursChartData.length > 0 ? (
                <Pie
                  data={otHoursChartData}
                  onReady={(chart) => otTypeChartRef.current = chart}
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
                  <Text type="secondary">No data for hours distribution</Text>
                </Flex>
              )}
            </Card>
          </Col>

          <Col xs={24} md={12} lg={10}>
            <Card title="Departmental Hours Distribution" variant="borderless" styles={{ body: { height: 320, padding: '10px 20px' } }}>
              {deptChartData.length > 0 ? (
                <Column
                  data={deptChartData}
                  onReady={(chart) => deptChartRef.current = chart}
                  xField="org"
                  yField="count"
                  legend={false}
                  label={{
                    position: 'top',
                    style: { fill: '#333', fontSize: 12, fontWeight: 500 },
                  }}
                  color="#1890ff"
                  columnStyle={{
                    radius: [6, 6, 0, 0]
                  }}
                  tooltip={{
                    formatter: (datum: any) => {
                      return {
                        name: 'Total Hours',
                        value: datum.count.toFixed(2)
                      };
                    }
                  }}
                  smooth={false}
                  animation={{ appear: { animation: 'scale-in-y', duration: 500 } }}
                />
              ) : (
                <Flex align="center" justify="center" style={{ height: '100%' }}>
                  <Text type="secondary">No organizational data</Text>
                </Flex>
              )}
            </Card>
          </Col>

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

        <Row gutter={[24, 24]} style={{ marginBottom: 24 }} ref={reportTableRef}>
          <Col xs={24}>
            <Card
              title="Comprehensive Overtime Transaction Records"
              className="content-card"
              variant="borderless"
              styles={{ body: { padding: 0 } }}
              extra={
                <Button
                  type="default"
                  size="small"
                  icon={<FileExcelOutlined style={{ color: '#107c41' }} />}
                  onClick={handleExportExcel}
                  className="table-export-btn"
                >
                  Export Excel
                </Button>
              }
            >
              <Table
                className="custom-table"
                dataSource={filteredReport}
                loading={loading}
                pagination={{
                  pageSize: 10,
                  showSizeChanger: true,
                  showQuickJumper: false,
                  showTotal: (total, range) => `${range[0]}-${range[1]} of ${total} records`,
                  position: ['bottomRight']
                }}
                scroll={{ x: true }}
                size="middle"
                columns={[
                  { title: "Emp ID", dataIndex: "empId", key: "empId", width: 100, align: "center" as const },
                  {
                    title: "Employee",
                    dataIndex: "empName",
                    key: "empName",
                    width: 180,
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
                  { title: "Dept", dataIndex: "department", key: "department", width: 130 },
                  { title: "Date", dataIndex: "overtimeDate", key: "overtimeDate", width: 110, align: "center" as const },
                  { title: "Start Time", dataIndex: "otStartTime", key: "otStartTime", width: 100, align: "center" as const },
                  { title: "End Time", dataIndex: "otEndTime", key: "otEndTime", width: 100, align: "center" as const },
                  { title: "Hours", dataIndex: "otHours", key: "otHours", width: 80, align: "right" as const },
                  { title: "Rate", dataIndex: "otRateMultiplier", key: "otRateMultiplier", width: 80, align: "center" as const },
                  {
                    title: "Status", dataIndex: "status", key: "status", width: 110, align: "center" as const,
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
      </div>

      <Modal
        title={<Space><AuditOutlined style={{ color: '#1890ff' }} />Comprehensive Overtime Details</Space>}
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
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>Branch</Typography.Text>
                  <div style={{ fontWeight: 500, color: '#1890ff' }}>{selectedRecord.branchName}</div>
                </Col>
              </Row>
            </Card>

            <Typography.Text strong style={{ display: 'block', marginBottom: 12 }}>Overtime Details</Typography.Text>
            <Row gutter={[16, 16]} style={{ marginBottom: 20 }}>
              <Col span={12}>
                <div style={{ background: '#f9f9f9', padding: 12, borderRadius: 8 }}>
                  <Typography.Text type="secondary" style={{ fontSize: 11 }}>Overtime Date</Typography.Text>
                  <div style={{ fontWeight: 500 }}>{selectedRecord.overtimeDate}</div>
                </div>
              </Col>
              <Col span={12}>
                <div style={{ background: '#f0f7ff', padding: 12, borderRadius: 8 }}>
                  <Typography.Text type="secondary" style={{ fontSize: 11 }}>Hours</Typography.Text>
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

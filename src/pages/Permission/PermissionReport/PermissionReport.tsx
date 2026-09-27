import React, { useState, useCallback, useMemo, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Card, Typography, Row, Col, DatePicker, Button, Table, Space, Input, Select, Tooltip, Breadcrumb, Flex, Modal, Divider, Tag, Grid } from "antd";
import { SearchOutlined, ReloadOutlined, FileExcelOutlined, FilePdfOutlined, UserOutlined, ArrowLeftOutlined, HomeOutlined, AuditOutlined, TeamOutlined, CheckCircleFilled, ClockCircleFilled, CloseCircleFilled } from "@ant-design/icons";
import dayjs, { Dayjs } from "dayjs";
import { Pie, Column } from "@ant-design/plots";
import "./PermissionReport.css";
import { permissionService, superAdmin } from "../../../services/api.services";
import { useGridFiller } from "../../../hooks/useGridFiller";
import toastService from "../../../utils/toastService";
import { useAuth } from "../../../route/AppContext";
import { ENTITY, OP, perm } from "../../../constants/permissions";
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

interface PermissionFilters {
  search: string;
  status?: string;
  reqType?: string;
  branchId?: number;
  divisionId?: number;
  departmentId?: number;
  designationId?: number;
}

const initialFilters: PermissionFilters = {
  search: "",
  status: undefined,
  reqType: undefined,
  branchId: undefined,
  divisionId: undefined,
  departmentId: undefined,
  designationId: undefined
};

const PermissionReport: React.FC = () => {
  const filterBarRef = useRef<HTMLDivElement>(null);
  useGridFiller(filterBarRef, '.field, .actions');

  const navigate = useNavigate();
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  const [viewMode, setViewMode] = useState<ViewMode>('monthly');
  const [selectedDate, setSelectedDate] = useState<Dayjs>(dayjs());
  const [dateRange, setDateRange] = useState<[Dayjs | null, Dayjs | null]>([dayjs().startOf('month'), dayjs()]);
  
  const [selectedFilters, setSelectedFilters] = useState<PermissionFilters>(initialFilters);
  const [appliedFilters, setAppliedFilters] = useState<PermissionFilters>(initialFilters);
  
  const [branches, setBranches] = useState<{ label: string, value: number }[]>([]);
  const [divisions, setDivisions] = useState<{ label: string, value: number }[]>([]);
  const [departments, setDepartments] = useState<{ label: string, value: number, parentId?: number, divisionName?: string }[]>([]);
  const [designations, setDesignations] = useState<{ label: string, value: number }[]>([]);
  const reportTableRef = useRef<HTMLDivElement>(null);
  const durationChartRef = useRef<any>(null);
  const typeChartRef = useRef<any>(null);
  const statusChartRef = useRef<any>(null);

  const { user, isLoadingPermissions, hasPermission } = useAuth();
  const isFetchingRef = useRef(false);

  const [selectedRecord, setSelectedRecord] = useState<any>(null);
  const [detailsVisible, setDetailsVisible] = useState(false);

  const canViewReport = hasPermission(perm(ENTITY.ON_DUTY, OP.VIEW_ALL));
  const canExportReport =
    hasPermission(perm(ENTITY.ON_DUTY, OP.EXPORT)) ||
    hasPermission(perm(ENTITY.ON_DUTY, OP.VIEW_ALL));

  const [loading, setLoading] = useState(false);
  const [permissionHistory, setPermissionHistory] = useState<any[]>([]);
  const [filteredReport, setFilteredReport] = useState<any[]>([]);
  const [summary, setSummary] = useState({
    total: 0,
    pending: 0,
    approved: 0,
    rejected: 0,
    pendingDuration: 0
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
      pendingDuration: data.filter(i => i.status === 'PENDING').reduce((sum, i) => sum + (parseFloat(i.durationHours) || 0), 0)
    };
    setSummary(stats);
  }, []);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const resp = await permissionService.getPermissionReport({ 
        branchId: appliedFilters.branchId, 
        search: appliedFilters.search,
        status: appliedFilters.status,
        reqType: appliedFilters.reqType,
        departmentId: appliedFilters.departmentId,
        designationId: appliedFilters.designationId
      });
      
      let data: any[] = [];
      if (resp?.data?.content && Array.isArray(resp.data.content)) {
        data = resp.data.content;
      } else if (resp && Array.isArray(resp.data)) {
        data = resp.data;
      } else if (Array.isArray(resp)) {
        data = resp;
      }

      const mapped = data.map((row: any, idx: number) => ({
        key: row.permId || row.id || idx,
        empId: row.empNo,
        empName: row.empName || (row.employee ? row.employee.empName : "Unknown"),
        department: row.deptName || (row.department ? row.department.deptName : "N/A"),
        reqDate: row.reqDate ? dayjs(row.reqDate).format('DD MMM YYYY') : "N/A",
        reqType: row.reqType || "N/A",
        fromTime: row.fromTime || "N/A",
        toTime: row.toTime || "N/A",
        durationHours: row.durationFormatted || row.durationMins ? (row.durationMins / 60).toFixed(2) : "0",
        status: row.status,
        approver: row.approverName || "Pending",
        departmentId: row.departmentId || row.department?.lookupId,
        id: row.id || row.permId,
        clientName: row.clientName || "N/A",
        reason: row.reason || "N/A",
        approverRemarks: row.comments || "N/A",
        createdDateTime: row.createdDateTime || "N/A"
      }));

      setPermissionHistory(mapped);
      setFilteredReport(mapped);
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

  const filteredDepartments = useMemo(() => {
    if (!appliedFilters.divisionId && !selectedFilters.divisionId) return departments;
    const currentDivId = selectedFilters.divisionId || appliedFilters.divisionId;
    return departments.filter(d => d.parentId === currentDivId);
  }, [departments, appliedFilters.divisionId, selectedFilters.divisionId]);

  const handleApplyFilters = () => {
    setAppliedFilters(selectedFilters);
  };

  const handleResetFilters = () => {
    setSelectedFilters(initialFilters);
    setAppliedFilters(initialFilters);
  };

  const durationChartData = useMemo(() => {
    const dist = filteredReport.reduce((acc: any, curr: any) => {
      acc[curr.department] = (acc[curr.department] || 0) + parseFloat(curr.durationHours);
      return acc;
    }, {});
    return Object.keys(dist)
      .filter(key => key !== 'undefined' && key !== 'N/A')
      .map(key => ({ org: key, count: parseFloat(dist[key].toFixed(2)) }));
  }, [filteredReport]);

  const typeChartData = useMemo(() => {
    const dist = filteredReport.reduce((acc: any, curr: any) => {
      acc[curr.reqType] = (acc[curr.reqType] || 0) + 1;
      return acc;
    }, {});
    return Object.keys(dist).map(key => ({ type: key, value: dist[key] }));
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
        return <RangePicker value={dateRange} onChange={(dates) => setDateRange([dates?.[0] || null, dates?.[1] || null])} style={{ width: "100%" }} />;
      default:
        return null;
    }
  };

  const handleExportExcel = async () => {
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Permission Report');

    worksheet.columns = [
      { header: 'Emp ID', key: 'empId', width: 12 },
      { header: 'Employee', key: 'empName', width: 18 },
      { header: 'Department', key: 'department', width: 18 },
      { header: 'Request Date', key: 'reqDate', width: 14 },
      { header: 'Type', key: 'reqType', width: 12 },
      { header: 'Duration', key: 'durationHours', width: 12 },
      { header: 'Status', key: 'status', width: 12 },
      { header: 'Approver', key: 'approver', width: 18 },
      { header: 'Created', key: 'createdDateTime', width: 16 },
    ];

    worksheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    worksheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1890FF' } };

    filteredReport.forEach((row) => {
      worksheet.addRow({
        empId: row.empId,
        empName: row.empName,
        department: row.department,
        reqDate: row.reqDate,
        reqType: row.reqType,
        durationHours: row.durationHours,
        status: row.status,
        approver: row.approver,
        createdDateTime: row.createdDateTime,
      });
    });

    const buffer = await workbook.xlsx.writeBuffer();
    saveAs(new Blob([buffer]), `Permission_Report_${dayjs().format('YYYY-MM-DD')}.xlsx`);
    toastService.success('Excel exported successfully');
  };

  const handleExportPDF = async () => {
    const pdf = new jsPDF({ orientation: "landscape" });
    const pageWidth = pdf.internal.pageSize.getWidth();

    // Header Banner
    pdf.setFontSize(20);
    pdf.setTextColor(24, 43, 73);
    pdf.setFont("helvetica", "bold");
    pdf.text("Ashok Textile Mills Pvt Ltd", 14, 18);

    pdf.setFontSize(14);
    pdf.setTextColor(71, 85, 105);
    pdf.setFont("helvetica", "normal");
    pdf.text("Permission & On-Duty Report", 14, 26);

    pdf.setFontSize(9);
    pdf.setTextColor(100, 116, 139);
    const isFiltered = (selectedFilters.search || selectedFilters.status || selectedFilters.branchId || selectedFilters.departmentId);
    pdf.text(`Report Period: ${isFiltered ? 'Filtered Results' : 'System-wide'}`, 14, 33);

    const boxY = 40;
    const boxHeight = 16;
    const gap = 4;

    const summaries = [
      { label: "Total", value: summary.total, color: [24, 144, 255] },
      { label: "Pending", value: summary.pending, color: [250, 173, 20] },
      { label: "Approved", value: summary.approved, color: [82, 196, 26] },
      { label: "Rejected", value: summary.rejected, color: [245, 34, 45] }
    ];

    const totalGaps = (summaries.length - 1) * gap;
    const boxWidth = (pageWidth - 28 - totalGaps) / Math.max(4, summaries.length);

    summaries.forEach((m, idx) => {
      const x = 14 + idx * (boxWidth + gap);
      pdf.setFillColor(248, 250, 252);
      pdf.setDrawColor(226, 232, 240);
      pdf.roundedRect(x, boxY, boxWidth, boxHeight, 2, 2, "FD");

      pdf.setFontSize(7);
      pdf.setTextColor(100, 116, 139);
      pdf.text(m.label, x + 4, boxY + 6);

      pdf.setFontSize(11);
      pdf.setTextColor(m.color[0], m.color[1], m.color[2]);
      pdf.text(String(m.value), x + 4, boxY + 13);
    });

    let yPos = boxY + boxHeight + 10;

    // Export table data
    const tableData = filteredReport.map(row => [
      row.empId,
      row.empName,
      row.department,
      row.reqDate,
      row.reqType,
      row.durationHours,
      row.status,
      row.approver
    ]);

    autoTable(pdf, {
      startY: yPos,
      head: [['Emp ID', 'Employee', 'Dept', 'Date', 'Type', 'Duration', 'Status', 'Approver']],
      body: tableData,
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
      margin: { left: 10, right: 10 },
      columnStyles: {
        0: { cellWidth: 15 },
        1: { cellWidth: 25 },
        2: { cellWidth: 20 },
        3: { cellWidth: 18 },
        4: { cellWidth: 15 },
        5: { cellWidth: 15 },
        6: { cellWidth: 15 },
        7: { cellWidth: 25 }
      },
    });

    const pageHeight = pdf.internal.pageSize.getHeight();
    let finalY = (pdf as any).lastAutoTable.finalY || 40;
    if (finalY + 50 > pageHeight) {
        pdf.addPage();
        finalY = 40;
    } else {
        finalY += 40;
    }

    pdf.setFontSize(10);
    pdf.setTextColor(24, 43, 73);
    pdf.setFont("helvetica", "bold");
    
    const lineY = finalY - 8;
    pdf.setDrawColor(100);
    pdf.setLineWidth(0.5);
    
    // Supervisor (Left)
    pdf.text("Supervisor", 40, finalY, { align: "center" });
    pdf.line(20, lineY, 60, lineY);
    
    // Manager (Center)
    pdf.text("Manager", pageWidth / 2, finalY, { align: "center" });
    pdf.line(pageWidth / 2 - 25, lineY, pageWidth / 2 + 25, lineY);
    
    // General Manager (Right)
    pdf.text("General Manager", pageWidth - 40, finalY, { align: "center" });
    pdf.line(pageWidth - 65, lineY, pageWidth - 15, lineY);

    pdf.save(`Permission_Report_${dayjs().format('YYYY-MM-DD')}.pdf`);
    toastService.success('PDF exported successfully');
  };

  const showDetails = (record: any) => {
    setSelectedRecord(record);
    setDetailsVisible(true);
  };

  const getStatusColor = (status: string): string => {
    switch (status?.toUpperCase()) {
      case 'PENDING':
        return 'gold';
      case 'APPROVED':
        return 'green';
      case 'REJECTED':
        return 'red';
      case 'WITHDRAWN':
        return 'orange';
      default:
        return 'blue';
    }
  };

  const columns = [
    { title: 'Emp ID', dataIndex: 'empId', key: 'empId', width: 100 },
    { title: 'Employee', dataIndex: 'empName', key: 'empName', width: 150 },
    { title: 'Department', dataIndex: 'department', key: 'department', width: 140 },
    { title: 'Date', dataIndex: 'reqDate', key: 'reqDate', width: 120 },
    { title: 'Type', dataIndex: 'reqType', key: 'reqType', width: 100, render: (text: string) => <Tag color={text === 'PERMISSION' ? 'blue' : 'cyan'}>{text}</Tag> },
    { title: 'Duration', dataIndex: 'durationHours', key: 'durationHours', width: 100, align: 'right' as const, render: (duration: string) => <Tag>{duration || '0:00'}</Tag> },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 120,
      render: (status: string) => (
        <Tag color={getStatusColor(status)} style={{ borderRadius: '6px' }}>
          {status?.toUpperCase()}
        </Tag>
      )
    },
    { title: 'Approver', dataIndex: 'approver', key: 'approver', width: 150 },
    {
      title: 'Action',
      width: 90,
      align: 'center' as const,
      render: (_: any, record: any) => (
        <Tooltip title="View Details">
          <Button type="link" size="small" onClick={() => showDetails(record)}>View</Button>
        </Tooltip>
      ),
    },
  ];

  if (!isLoadingPermissions && !canViewReport) {
    return (
      <div className="permission-report-container">
        <Row justify="center" align="middle" style={{ minHeight: '400px' }}>
          <Col>
            <CloseCircleFilled style={{ fontSize: 60, color: '#ff4d4f', marginBottom: 20 }} />
            <Typography.Title level={3}>Access Denied</Typography.Title>
            <Typography.Text type="secondary" style={{ display: 'block', marginBottom: 24 }}>
              You do not have the necessary permissions (ON_DUTY:VIEW_ALL) to view this report. 
              Please contact your administrator if you believe this is an error.
            </Typography.Text>
            <Button type="primary" onClick={() => navigate("/")}>Go to Dashboard</Button>
          </Col>
        </Row>
      </div>
    );
  }

  return (
    <div className="permission-report-container">
      {/* Breadcrumb & Header */}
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
                                    Permission & On-Duty Report
                                  </Title>
                                  <Breadcrumb
                                    style={{ marginTop: "4px" }}
                                    items={[
                                      { title: <HomeOutlined style={{ cursor: 'pointer' }} />, onClick: () => navigate("/") },
                                      { title: <span style={{ cursor: 'pointer' }} onClick={() => navigate("/reports")}>Reports</span> },
                                      { title: "Permission & On-Duty Report" },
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
                    Permission & On-Duty Report
                  </Title>
                  <Breadcrumb
                    style={{ marginTop: "4px" }}
                    items={[
                      { title: <HomeOutlined style={{ cursor: 'pointer' }} />, onClick: () => navigate("/") },
                      { title: <span style={{ cursor: 'pointer' }} onClick={() => navigate("/reports")}>Reports</span> },
                      { title: "Permission & On-Duty Report" },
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
          <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Request Type</div>
          <Select
            placeholder="All Types"
            style={{ width: "100%", height: 32 }}
            allowClear
            showSearch
            optionFilterProp="label"
            value={selectedFilters.reqType}
            onChange={(val) => setSelectedFilters(prev => ({ ...prev, reqType: val }))}
            options={[
              { value: 'PERMISSION', label: 'Permission' },
              { value: 'ON_DUTY', label: 'On-Duty' },
            ]}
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

      <br />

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
            <div style={{ color: '#595959', fontSize: 12, fontWeight: 500, marginBottom: 4 }}>Pending Hours</div>
            <div style={{ fontSize: 24, fontWeight: 600, color: '#262626', display: 'flex', alignItems: 'center', gap: 8 }}>
              <TeamOutlined style={{ color: '#722ed1', fontSize: 20 }} />
              {summary.pendingDuration.toFixed(2)}
            </div>
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={24} md={12} lg={8}>
          <Card title="Duration by Department" variant="borderless" styles={{ body: { height: 320, padding: '10px 20px' } }}>
            {durationChartData.length > 0 ? (
              <Column
                data={durationChartData}
                onReady={(chart) => durationChartRef.current = chart}
                xField="org"
                yField="count"
                legend={false}
                label={{
                  position: 'top',
                  style: { fill: '#8c8c8c', opacity: 0.8 },
                }}
                columnStyle={{
                  radius: [6, 6, 0, 0]
                }}
                animation={{ appear: { animation: 'path-in', duration: 1000 } }}
              />
            ) : (
              <Flex align="center" justify="center" style={{ height: '100%' }}>
                <Text type="secondary">No departmental data</Text>
              </Flex>
            )}
          </Card>
        </Col>

        <Col xs={24} md={12} lg={8}>
          <Card title="Request Type Distribution" variant="borderless" styles={{ body: { height: 320, padding: '10px 0' } }}>
            {typeChartData.length > 0 ? (
              <Pie
                data={typeChartData}
                onReady={(chart) => typeChartRef.current = chart}
                angleField="value"
                colorField="type"
                radius={0.8}
                innerRadius={0.6}
                label={{
                  text: (datum: any) => {
                    const sum = typeChartData.reduce((s: number, item: any) => s + item.value, 0);
                    const percentage = ((datum.value / sum) * 100).toFixed(0);
                    return `${percentage}%`;
                  },
                  position: 'inside',
                  style: { fontSize: 12, fill: '#fff', textAlign: 'center' },
                }}
                statistic={{
                  title: {
                    offsetY: 4,
                    content: 'Total',
                    style: { fontSize: '14px' },
                  },
                  content: {
                    offsetY: 4,
                    style: { fontSize: '22px' },
                    content: `${typeChartData.reduce((s, item) => s + item.value, 0)}`,
                  },
                }}
              />
            ) : (
              <Flex align="center" justify="center" style={{ height: '100%' }}>
                <Text type="secondary">No type data</Text>
              </Flex>
            )}
          </Card>
        </Col>

        <Col xs={24} md={12} lg={8}>
          <Card title="Request Status" variant="borderless" styles={{ body: { height: 320, padding: '10px 0' } }}>
            {statusChartData.length > 0 ? (
              <Pie
                data={statusChartData}
                onReady={(chart) => statusChartRef.current = chart}
                angleField="value"
                colorField="status"
                radius={0.8}
                label={{
                  text: (datum: any) => {
                    const sum = statusChartData.reduce((s: number, item: any) => s + item.value, 0);
                    const percentage = ((datum.value / sum) * 100).toFixed(0);
                    return `${percentage}%`;
                  },
                  position: 'inside',
                  style: { fontSize: 12, fill: '#fff', textAlign: 'center' },
                }}
                statistic={{
                  title: {
                    offsetY: 4,
                    content: 'Total',
                    style: { fontSize: '14px' },
                  },
                  content: {
                    offsetY: 4,
                    style: { fontSize: '22px' },
                    content: `${statusChartData.reduce((s, item) => s + item.value, 0)}`,
                  },
                }}
              />
            ) : (
              <Flex align="center" justify="center" style={{ height: '100%' }}>
                <Text type="secondary">No status data</Text>
              </Flex>
            )}
          </Card>
        </Col>
      </Row>

      <div ref={reportTableRef}>
        <Card 
          title="Permission & On-Duty Requests" 
          variant="borderless"
          extra={
            canExportReport ? (
            <Tooltip title="Export to Excel">
              <Button type="default" size="small" icon={<FileExcelOutlined style={{ color: '#31a24c' }} />} onClick={handleExportExcel} className="table-export-btn">
                Export Excel
              </Button>
            </Tooltip>
            ) : null
          }
        >
          <Table
            className="custom-table"
            columns={columns}
            dataSource={permissionHistory}
            loading={loading}
            pagination={{ pageSize: 20, showSizeChanger: true, showTotal: (total) => `Total ${total} records` }}
            scroll={{ x: 1200 }}
            size="small"
          />
        </Card>
      </div>

      <Modal
        title="Permission Details"
        open={detailsVisible}
        onCancel={() => setDetailsVisible(false)}
        footer={[<Button key="close" onClick={() => setDetailsVisible(false)}>Close</Button>]}
        width={700}
      >
        {selectedRecord && (
          <div>
            <Row gutter={[16, 16]}>
              <Col xs={24} sm={12}>
                <Text strong>Employee ID:</Text> {selectedRecord.empId}
              </Col>
              <Col xs={24} sm={12}>
                <Text strong>Employee Name:</Text> {selectedRecord.empName}
              </Col>
              <Col xs={24} sm={12}>
                <Text strong>Department:</Text> {selectedRecord.department}
              </Col>
              <Col xs={24} sm={12}>
                <Text strong>Request Date:</Text> {selectedRecord.reqDate}
              </Col>
              <Col xs={24} sm={12}>
                <Text strong>Request Type:</Text> {selectedRecord.reqType}
              </Col>
              <Col xs={24} sm={12}>
                <Text strong>Duration:</Text> {selectedRecord.durationHours} hours
              </Col>
              <Col xs={24} sm={12}>
                <Text strong>From Time:</Text> {selectedRecord.fromTime}
              </Col>
              <Col xs={24} sm={12}>
                <Text strong>To Time:</Text> {selectedRecord.toTime}
              </Col>
              <Col xs={24}>
                <Text strong>Reason:</Text>
                <div style={{ marginTop: 8, padding: '8px', backgroundColor: '#f5f5f5', borderRadius: 4 }}>
                  {selectedRecord.reason}
                </div>
              </Col>
              {selectedRecord.reqType === 'ON_DUTY' && (
                <>
                  <Col xs={24} sm={12}>
                    <Text strong>Client Name:</Text> {selectedRecord.clientName}
                  </Col>
                </>
              )}
              <Col xs={24} sm={12}>
                <Text strong>Status:</Text>
                <span style={{ marginLeft: 8 }} className={`status-badge ${
                  selectedRecord.status === 'APPROVED' ? 'status-approved' :
                  selectedRecord.status === 'PENDING' ? 'status-pending' :
                  selectedRecord.status === 'REJECTED' ? 'status-rejected' : ''
                }`}>
                  {selectedRecord.status}
                </span>
              </Col>
              <Col xs={24} sm={12}>
                <Text strong>Approver:</Text> {selectedRecord.approver}
              </Col>
              <Col xs={24}>
                <Text strong>Approver Remarks:</Text>
                <div style={{ marginTop: 8, padding: '8px', backgroundColor: '#f5f5f5', borderRadius: 4 }}>
                  {selectedRecord.approverRemarks}
                </div>
              </Col>
              <Col xs={24}>
                <Text strong>Created Date:</Text> {selectedRecord.createdDateTime}
              </Col>
            </Row>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default PermissionReport;

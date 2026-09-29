import React, { useEffect, useState, useCallback } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  CheckOutlined,
  CloseOutlined,
  ReloadOutlined,
  ArrowLeftOutlined,
  HomeOutlined,
  TableOutlined,
  AppstoreOutlined,
  UserOutlined,
  SearchOutlined,
  EyeOutlined,
} from "@ant-design/icons";
import {
  Button,
  Grid,
  Spin,
  Table,
  Tag,
  Typography,
  Modal,
  Input,
  Descriptions,
  Flex,
  Row,
  Col,
  Space,
  Select,
  DatePicker,
  Tabs,
  Breadcrumb,
  Switch,
  Avatar,
  Card,
  Divider,
  Tooltip,
  Badge,
  AutoComplete,
} from "antd";
import dayjs, { Dayjs } from "dayjs";
import weekOfYear from "dayjs/plugin/weekOfYear";
import quarterOfYear from "dayjs/plugin/quarterOfYear";
import advancedFormat from "dayjs/plugin/advancedFormat";
import isSameOrBefore from "dayjs/plugin/isSameOrBefore";
import isSameOrAfter from "dayjs/plugin/isSameOrAfter";
import toastService from "../../../utils/toastService";
import { leaveService, superAdmin } from "../../../services/api.services";
import { usePageTitle } from "../../../hooks/usePageTitle";
import { usePermissions } from "../../../hooks/usePermission";
import "./LeaveApprovals.css";

dayjs.extend(weekOfYear);
dayjs.extend(quarterOfYear);
dayjs.extend(advancedFormat);
dayjs.extend(isSameOrBefore);
dayjs.extend(isSameOrAfter);

const { Title, Text } = Typography;
const { TextArea } = Input;
const { useBreakpoint } = Grid;
const { RangePicker } = DatePicker;

type ViewMode = "daily" | "weekly" | "monthly" | "quarterly" | "custom";

interface LeaveApprovalRow {
  key: number;
  headerId: number;
  empNo: string;
  empName: string;
  deptName: string;
  departmentId: number | null;
  divisionId?: number | null;
  designationId?: number | null;
  salaryCategoryId?: number | null;
  gender?: string;
  accommodationId?: number | null;
  branchId?: number | null;
  leaveTypeName: string;
  fromDate: string;
  toDate: string;
  totalDays: number;
  reason: string;
  appliedDate: string;
  status: string;
  approverComments?: string;
  actionDate?: string;
}

const LeaveApprovals: React.FC = () => {
  const navigate = useNavigate();
  const { hasPermission } = usePermissions();
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  const [searchParams, setSearchParams] = useSearchParams();
  usePageTitle("Leave Approvals");

  const [approvals, setApprovals] = useState<LeaveApprovalRow[]>([]);
  const [historyApprovals, setHistoryApprovals] = useState<LeaveApprovalRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [approverEmpNo, setApproverEmpNo] = useState<string>("");
  const [actionModalOpen, setActionModalOpen] = useState(false);
  const [viewDetailModal, setViewDetailModal] = useState(false);
  const [actionType, setActionType] = useState<"approve" | "reject">("approve");
  const [selectedRecord, setSelectedRecord] = useState<LeaveApprovalRow | null>(null);
  const [remarks, setRemarks] = useState<string>("");

  // Period / View mode (for selecting time window)
  const [periodMode, setPeriodMode] = useState<ViewMode>("custom");
  const [selectedDate, setSelectedDate] = useState<Dayjs>(dayjs());
  const [customRange, setCustomRange] = useState<[Dayjs | null, Dayjs | null]>([null, null]);

  // Branch filter
  const [branchId, setBranchId] = useState<number | undefined>(undefined);
  const [branches, setBranches] = useState<{ label: string; value: number }[]>([]);

  // Division filter
  const [divisionId, setDivisionId] = useState<number | undefined>(undefined);
  const [divisions, setDivisions] = useState<{ label: string; value: number }[]>([]);

  // Department filter
  const [departmentId, setDepartmentId] = useState<number | undefined>(undefined);
  const [departments, setDepartments] = useState<{ label: string; value: number }[]>([]);

  // Designation filter
  const [designationId, setDesignationId] = useState<number | undefined>(undefined);
  const [designations, setDesignations] = useState<{ label: string; value: number }[]>([]);

  // Salary Category filter
  const [salaryCategoryId, setSalaryCategoryId] = useState<number | undefined>(undefined);
  const [categories, setCategories] = useState<{ label: string; value: number }[]>([]);

  // Gender filter
  const [gender, setGender] = useState<string | undefined>(undefined);
  const [genders, setGenders] = useState<{ label: string; value: string }[]>([]);

  // Accommodation filter
  const [accommodationId, setAccommodationId] = useState<number | undefined>(undefined);
  const [accommodations, setAccommodations] = useState<{ label: string; value: number }[]>([]);

  // Leave type filter
  const [leaveTypeId, setLeaveTypeId] = useState<number | undefined>(undefined);
  const [leaveTypeOptions, setLeaveTypeOptions] = useState<{ label: string; value: number }[]>([]);

  // Employee / Search filter
  const [searchFilter, setSearchFilter] = useState<string | undefined>(undefined);
  const [empOptions, setEmpOptions] = useState<{ value: string; label: string }[]>([]);

  const handleEmpSearch = async (val: string) => {
    if (!val || val.trim().length < 2) {
      setEmpOptions([]);
      return;
    }
    try {
      const res = await superAdmin.searchEmployeesQuickDebounced(val.trim());
      const raw = res?.data || (Array.isArray(res) ? res : []);
      if (Array.isArray(raw)) {
        setEmpOptions(
          raw.map((e: any) => ({
            value: e.empNo || e.employeeNo || String(e.id),
            label: `${e.empNo || e.employeeNo || e.id} - ${e.empName || e.name || ""}`.trim(),
          }))
        );
      }
    } catch {
      setEmpOptions([]);
    }
  };

  // View mode (table/card)
  const [viewMode, setViewMode] = useState<"table" | "card">("table");
  const [activeTab, setActiveTab] = useState<string>(searchParams.get("view") || "pending");

  // Filtered display list
  const [filteredApprovals, setFilteredApprovals] = useState<LeaveApprovalRow[]>([]);

  // ── Compute date range from period mode ───────────────────────────────────
  const getDateRange = useCallback((): { startDate?: string; endDate?: string } => {
    if (periodMode === "daily") {
      return {
        startDate: selectedDate.startOf("day").format("YYYY-MM-DD"),
        endDate: selectedDate.endOf("day").format("YYYY-MM-DD"),
      };
    }
    if (periodMode === "weekly") {
      return {
        startDate: selectedDate.startOf("week").format("YYYY-MM-DD"),
        endDate: selectedDate.endOf("week").format("YYYY-MM-DD"),
      };
    }
    if (periodMode === "monthly") {
      return {
        startDate: selectedDate.startOf("month").format("YYYY-MM-DD"),
        endDate: selectedDate.endOf("month").format("YYYY-MM-DD"),
      };
    }
    if (periodMode === "quarterly") {
      return {
        startDate: (selectedDate as any).startOf("quarter").format("YYYY-MM-DD"),
        endDate: (selectedDate as any).endOf("quarter").format("YYYY-MM-DD"),
      };
    }
    if (periodMode === "custom" && customRange[0] && customRange[1]) {
      return {
        startDate: customRange[0].format("YYYY-MM-DD"),
        endDate: customRange[1].format("YYYY-MM-DD"),
      };
    }
    return {};
  }, [periodMode, selectedDate, customRange]);

  // ── Fetch Lookups ────────────────────────────────────────────────────────
  const fetchLookups = async () => {
    try {
      // Dept
      const deptResp = await superAdmin.getCommonLookups("DEPT");
      const depts = deptResp?.data || (Array.isArray(deptResp) ? deptResp : []);
      setDepartments(
        depts.map((d: any) => ({
          label: d.lookupValue || d.name || d.label,
          value: d.lookupId || d.id || d.value,
        }))
      );

      // Designations
      const desigResp = await superAdmin.getCommonLookups("DESG");
      const desigs = desigResp?.data || (Array.isArray(desigResp) ? desigResp : []);
      setDesignations(
        desigs.map((d: any) => ({
          label: d.lookupValue || d.name || d.label,
          value: d.lookupId || d.id || d.value,
        }))
      );

      // Leave Types
      const ltResp = await leaveService.getAllLeaveTypes();
      const lts = ltResp?.data || (Array.isArray(ltResp) ? ltResp : []);
      setLeaveTypeOptions(
        lts.map((t: any) => ({
          label: t.leaveName || t.name,
          value: t.leaveTypeId || t.id,
        }))
      );

      // Branches
      const branchResp = await superAdmin.getActiveBranches();
      const branchData = branchResp?.data || (Array.isArray(branchResp) ? branchResp : []);
      setBranches(
        branchData.map((b: any) => ({
          label: b.branchName || b.name,
          value: b.branchId || b.id,
        }))
      );

      // Divisions
      const divResp = await superAdmin.getCommonLookups("DIV");
      const divs = divResp?.data || (Array.isArray(divResp) ? divResp : []);
      setDivisions(
        divs.map((d: any) => ({
          label: d.lookupValue || d.name || d.label,
          value: d.lookupId || d.id || d.value,
        }))
      );

      // Categories
      const catResp = await superAdmin.getAllCategories();
      const cats = catResp?.data || (Array.isArray(catResp) ? catResp : []);
      setCategories(
        cats.map((c: any) => ({
          label: c.categoryName || c.name,
          value: c.id,
        }))
      );

      // Gender
      const genderResp = await superAdmin.getCommonLookups("GENDER");
      const genData = genderResp?.data || (Array.isArray(genderResp) ? genderResp : []);
      if (Array.isArray(genData) && genData.length > 0) {
        setGenders(
          genData.map((g: any) => ({
            label: g.lookupValue || g.name || g.label,
            value: g.lookupValue || g.name || g.lookupId || g.id,
          }))
        );
      } else {
        setGenders([
          { label: "Male", value: "Male" },
          { label: "Female", value: "Female" },
          { label: "Other", value: "Other" },
        ]);
      }

      // Accommodation
      const accResp = await superAdmin.getCommonLookups("ACCOMMODATION");
      const accs = accResp?.data || (Array.isArray(accResp) ? accResp : []);
      setAccommodations(
        accs.map((a: any) => ({
          label: a.lookupValue || a.name || a.label,
          value: a.lookupId || a.id || a.value,
        }))
      );
    } catch (e: any) {
      console.warn("Could not fetch lookups:", e);
      toastService.error("Failed to load filter options");
    }
  };

  // ── Fetch approvals from API (server-side: Unified Action) ────────────────
  const fetchData = useCallback(async () => {
    if (!approverEmpNo) return;
    setLoading(true);
    try {
      const dateRange = getDateRange();
      const params: any = {};
      if (branchId) params.branchId = branchId;
      if (divisionId) params.divisionId = divisionId;
      if (departmentId) params.departmentId = departmentId;
      if (designationId) params.designationId = designationId;
      if (salaryCategoryId) params.salaryCategoryId = salaryCategoryId;
      if (gender) params.gender = gender;
      if (accommodationId) params.accommodationId = accommodationId;
      if (dateRange.startDate) params.startDate = dateRange.startDate;
      if (dateRange.endDate) params.endDate = dateRange.endDate;
      if (searchFilter) params.search = searchFilter;
      if (leaveTypeId) params.leaveTypeId = leaveTypeId;

      const resp = await leaveService.getAllApprovals(approverEmpNo, params);
      const raw =
        resp?.data && Array.isArray(resp.data) ? resp.data : Array.isArray(resp) ? resp : [];

      let mappedRows: LeaveApprovalRow[] = raw.map((row: any, index: number) => ({
        key: row.leaveRequestId || index,
        headerId: row.leaveRequestId,
        empNo: row.empNo,
        empName: row.empName || row.employee?.empName || "Unknown",
        deptName: row.deptName || "—",
        departmentId: row.departmentId || null,
        divisionId: row.divisionId || row.division?.id || null,
        designationId: row.designationId || row.designation?.id || null,
        salaryCategoryId: row.salaryCategoryId || row.salaryCategory?.id || null,
        gender: row.gender || row.employee?.gender || undefined,
        accommodationId: row.accommodationId || row.accommodation?.id || null,
        branchId: row.branchId || row.branch?.id || null,
        leaveTypeName: row.leaveName || row.leaveTypeName || "Unknown",
        fromDate: row.fromDate,
        toDate: row.toDate,
        totalDays: row.numberOfDays || row.totalDays,
        reason: row.reason,
        appliedDate: row.createdDateTime || row.appliedDate,
        status: row.status,
        approverComments: row.approverComments || row.approverRemarks || "",
        actionDate: row.updatedDateTime || row.updatedDate || row.processedDate,
      }));

      // Apply client-side filters as fallback
      if (branchId) mappedRows = mappedRows.filter(r => r.branchId === branchId);
      if (divisionId) mappedRows = mappedRows.filter(r => r.divisionId === divisionId);
      if (departmentId) mappedRows = mappedRows.filter(r => r.departmentId === departmentId);
      if (designationId) mappedRows = mappedRows.filter(r => r.designationId === designationId);
      if (salaryCategoryId) mappedRows = mappedRows.filter(r => r.salaryCategoryId === salaryCategoryId);
      if (gender) mappedRows = mappedRows.filter(r => r.gender && r.gender.toLowerCase() === gender.toLowerCase());
      if (accommodationId) mappedRows = mappedRows.filter(r => r.accommodationId === accommodationId);
      if (searchFilter) {
        const q = searchFilter.toLowerCase().trim();
        mappedRows = mappedRows.filter(r => (r.empNo && r.empNo.toLowerCase().includes(q)) || (r.empName && r.empName.toLowerCase().includes(q)));
      }

      const pending = mappedRows.filter((r) => r.status === "PENDING");
      const history = mappedRows.filter((r) => r.status === "APPROVED" || r.status === "REJECTED");

      setApprovals(pending);
      setHistoryApprovals(history);

      const source = activeTab === "pending" ? pending : history;
      setFilteredApprovals(source);
    } catch (e: any) {
      console.error("Error fetching approvals:", e);
      toastService.error("Failed to fetch approvals");
    } finally {
      setLoading(false);
    }
  }, [approverEmpNo, branchId, divisionId, departmentId, designationId, salaryCategoryId, gender, accommodationId, getDateRange, searchFilter, leaveTypeId, activeTab]);

  // ── Bootstrap ─────────────────────────────────────────────────────────────
  useEffect(() => {
    const userData = localStorage.getItem("user");
    if (userData) {
      const user = JSON.parse(userData);
      setApproverEmpNo(user.empNo || user.username);
    }
    fetchLookups();
  }, []);

  useEffect(() => {
    if (approverEmpNo) {
      fetchData();
    }
  }, [approverEmpNo]);

  useEffect(() => {
    const source = activeTab === "pending" ? approvals : historyApprovals;
    setFilteredApprovals([...source]);
  }, [approvals, historyApprovals, activeTab]);

  // ── Period picker ─────────────────────────────────────────────────────────
  const renderPeriodPicker = () => {
    switch (periodMode) {
      case "daily":
        return (
          <DatePicker
            value={selectedDate}
            onChange={(d) => setSelectedDate(d || dayjs())}
            allowClear={false}
            style={{ width: "100%" }}
          />
        );
      case "weekly":
        return (
          <DatePicker
            picker="week"
            value={selectedDate}
            onChange={(d) => setSelectedDate(d || dayjs())}
            allowClear={false}
            style={{ width: "100%" }}
          />
        );
      case "monthly":
        return (
          <DatePicker
            picker="month"
            value={selectedDate}
            onChange={(d) => setSelectedDate(d || dayjs())}
            allowClear={false}
            style={{ width: "100%" }}
          />
        );
      case "quarterly":
        return (
          <DatePicker
            picker="quarter"
            value={selectedDate}
            onChange={(d) => setSelectedDate(d || dayjs())}
            allowClear={false}
            style={{ width: "100%" }}
          />
        );
      case "custom":
        return (
          <RangePicker
            value={customRange}
            onChange={(dates) => setCustomRange(dates as [Dayjs | null, Dayjs | null])}
            format="DD MMM YYYY"
            style={{ width: "100%" }}
          />
        );
    }
  };

  // ── Actions ───────────────────────────────────────────────────────────────
  const handleOpenActionModal = (record: LeaveApprovalRow, type: "approve" | "reject") => {
    setSelectedRecord(record);
    setActionType(type);
    setRemarks("");
    setActionModalOpen(true);
  };

  const handleViewDetail = (record: LeaveApprovalRow) => {
    setSelectedRecord(record);
    setViewDetailModal(true);
  };

  const handleSubmitAction = async () => {
    if (!selectedRecord) return;
    try {
      const payload = { approverEmpNo, approverRemarks: remarks };
      let resp;
      if (actionType === "approve") {
        resp = await leaveService.approveLeave(selectedRecord.headerId, payload);
      } else {
        resp = await leaveService.rejectLeave(selectedRecord.headerId, payload);
      }

      if (resp?.status === "success" || resp?.data) {
        toastService.success(
          `Leave ${actionType === "approve" ? "approved" : "rejected"} successfully`
        );
        setActionModalOpen(false);
        fetchData();
      } else {
        toastService.error(resp?.message || `Failed to ${actionType} leave`);
      }
    } catch (e: any) {
      toastService.error(e.message || `Failed to ${actionType} leave`);
    }
  };

  const handleReset = async () => {
    setBranchId(undefined);
    setDivisionId(undefined);
    setDepartmentId(undefined);
    setDesignationId(undefined);
    setSalaryCategoryId(undefined);
    setGender(undefined);
    setAccommodationId(undefined);
    setLeaveTypeId(undefined);
    setSearchFilter(undefined);
    setEmpOptions([]);
    setPeriodMode("monthly");
    setSelectedDate(dayjs());
    setCustomRange([dayjs().startOf("month"), dayjs()]);

    if (!approverEmpNo) return;
    setLoading(true);
    try {
      const defaultStartDate = dayjs().startOf("month").format("YYYY-MM-DD");
      const defaultEndDate = dayjs().endOf("month").format("YYYY-MM-DD");

      const resp = await leaveService.getAllApprovals(approverEmpNo, {
        startDate: defaultStartDate,
        endDate: defaultEndDate
      });

      const raw = resp?.data && Array.isArray(resp.data) ? resp.data : Array.isArray(resp) ? resp : [];
      const mappedRows = raw.map((row: any, index: number) => ({
        key: row.leaveRequestId || index,
        headerId: row.leaveRequestId,
        empNo: row.empNo,
        empName: row.empName || row.employee?.empName || "Unknown",
        deptName: row.deptName || "—",
        departmentId: row.departmentId || null,
        leaveTypeName: row.leaveName || row.leaveTypeName || "Unknown",
        fromDate: row.fromDate,
        toDate: row.toDate,
        totalDays: row.numberOfDays || row.totalDays,
        reason: row.reason,
        appliedDate: row.createdDateTime || row.appliedDate,
        status: row.status,
        approverComments: row.approverComments || row.approverRemarks || "",
        actionDate: row.updatedDateTime || row.updatedDate || row.processedDate,
      }));

      const pending = mappedRows.filter((r: any) => r.status === "PENDING");
      const history = mappedRows.filter((r: any) => r.status === "APPROVED" || r.status === "REJECTED");

      setApprovals(pending);
      setHistoryApprovals(history);
      const source = activeTab === "pending" ? pending : history;
      setFilteredApprovals(source);
    } catch (e) {
      console.error("Error resetting data:", e);
    } finally {
      setLoading(false);
    }
  };

  const handleApply = () => {
    fetchData();
  };

  // ── Utils ─────────────────────────────────────────────────────────────────
  const getStatusColor = (status: string) => {
    if (status === "APPROVED") return "green";
    if (status === "REJECTED") return "red";
    if (status === "PENDING") return "gold";
    if (status === "WITHDRAWN") return "default";
    if (status === "CANCELLED") return "volcano";
    return "default";
  };

  // ── Table columns ─────────────────────────────────────────────────────────
  const columns = [
    {
      title: "Applied",
      dataIndex: "appliedDate",
      width: 108,
      render: (date: string) => dayjs(date).format("DD MMM YYYY"),
    },
    {
      title: "Employee",
      dataIndex: "empName",
      width: 200,
      render: (name: string, record: LeaveApprovalRow) => (
        <Space>
          <Avatar size="small" icon={<UserOutlined />} />
          <div>
            <div style={{ fontWeight: 500 }}>{name}</div>
            <Text type="secondary" style={{ fontSize: 11 }}>
              {record.empNo}
            </Text>
          </div>
        </Space>
      ),
    },
    {
      title: "Department",
      dataIndex: "deptName",
      width: 150,
      render: (dept: string) => (
        <Text style={{ fontSize: 12 }}>{dept || "—"}</Text>
      ),
    },
    {
      title: "Leave Type",
      dataIndex: "leaveTypeName",
      width: 130,
      render: (type: string) => <Tag color="blue">{type}</Tag>,
    },
    {
      title: "Period",
      key: "period",
      width: 210,
      render: (_: any, record: LeaveApprovalRow) => (
        <Text style={{ fontSize: "13px" }}>
          {dayjs(record.fromDate).format("DD MMM")} – {dayjs(record.toDate).format("DD MMM YYYY")}
        </Text>
      ),
    },
    {
      title: "Days",
      dataIndex: "totalDays",
      width: 70,
      render: (days: number) => (
        <Tag color="cyan">
          {days} {days === 1 ? "day" : "days"}
        </Tag>
      ),
    },
    {
      title: "Status",
      dataIndex: "status",
      width: 100,
      render: (status: string) => <Tag color={getStatusColor(status)}>{status}</Tag>,
    },
    {
      title: "Action",
      key: "action",
      width: isMobile ? 140 : 220,
      fixed: "right" as const,
      render: (_: any, record: LeaveApprovalRow) => (
        <Space size={12}>
          <Tooltip title="View Details">
            <Button
              type="text"
              className="btn-view-details"
              icon={<EyeOutlined />}
              onClick={() => handleViewDetail(record)}
              style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
            />
          </Tooltip>
          {record.status === "PENDING" && (
            <Button
              className="btn-approve"
              icon={<CheckOutlined />}
              onClick={() => handleOpenActionModal(record, "approve")}
              style={{ padding: isMobile ? 0 : undefined }}
            >
              {!isMobile && "Approve"}
            </Button>
          )}
          {record.status === "PENDING" && (
            <Button
              className="btn-reject"
              icon={<CloseOutlined />}
              onClick={() => handleOpenActionModal(record, "reject")}
              style={{ padding: isMobile ? 0 : undefined }}
            >
              {!isMobile && "Reject"}
            </Button>
          )}
        </Space>
      ),
    },
  ];

  const renderCardView = (data: LeaveApprovalRow[]) => {
    if (data.length === 0) {
      return (
        <div style={{ textAlign: "center", padding: 48, color: "#8c8c8c" }}>
          No records found matching your filters.
        </div>
      );
    }

    return (
      <Row gutter={[16, 16]} style={{ marginTop: 8 }}>
        {data.map((record) => (
          <Col xs={24} sm={12} md={8} lg={6} key={record.key}>
            <Card
              hoverable
              size="small"
              className="approval-card"
              title={
                <Space>
                  <Avatar size="small" icon={<UserOutlined />} />
                  <div>
                    <div style={{ fontWeight: 600 }}>{record.empName}</div>
                    {record.deptName && record.deptName !== "—" && (
                      <Text type="secondary" style={{ fontSize: 11 }}>
                        {record.deptName}
                      </Text>
                    )}
                  </div>
                </Space>
              }
              extra={<Tag color={getStatusColor(record.status)}>{record.status}</Tag>}
              style={{ borderRadius: 8, border: "1px solid #f0f0f0" }}
              actions={
                record.status === "PENDING"
                  ? [
                    <Button
                      key="view"
                      type="text"
                      className="btn-view-details"
                      icon={<EyeOutlined />}
                      onClick={() => handleViewDetail(record)}
                    />,
                    <Button
                      key="approve"
                      className="btn-approve"
                      icon={<CheckOutlined />}
                      onClick={() => handleOpenActionModal(record, "approve")}
                      style={{ padding: isMobile ? 0 : undefined }}
                    >
                      {!isMobile && "Approve"}
                    </Button>,
                    <Button
                      key="reject"
                      className="btn-reject"
                      icon={<CloseOutlined />}
                      onClick={() => handleOpenActionModal(record, "reject")}
                      style={{ padding: isMobile ? 0 : undefined }}
                    >
                      {!isMobile && "Reject"}
                    </Button>,
                  ]
                  : [
                    <Button
                      key="view"
                      type="text"
                      size="small"
                      icon={<EyeOutlined />}
                      onClick={() => handleViewDetail(record)}
                    >
                      View
                    </Button>,
                  ]
              }
            >
              <div style={{ fontSize: "13px", lineHeight: "1.9" }}>
                <Flex justify="space-between">
                  <Text type="secondary">Type:</Text>
                  <Tag color="blue" style={{ margin: 0 }}>
                    {record.leaveTypeName}
                  </Tag>
                </Flex>
                <Flex justify="space-between">
                  <Text type="secondary">Period:</Text>
                  <Text strong>
                    {dayjs(record.fromDate).format("DD MMM")} –{" "}
                    {dayjs(record.toDate).format("DD MMM YYYY")}
                  </Text>
                </Flex>
                <Flex justify="space-between">
                  <Text type="secondary">Days:</Text>
                  <Tag color="cyan" style={{ margin: 0 }}>
                    {record.totalDays} {record.totalDays === 1 ? "day" : "days"}
                  </Tag>
                </Flex>
                <Flex justify="space-between">
                  <Text type="secondary">Applied:</Text>
                  <Text>{dayjs(record.appliedDate).format("DD MMM YYYY")}</Text>
                </Flex>
                <Divider style={{ margin: "8px 0" }} />
                <div style={{ color: "#595959", fontSize: 12, minHeight: 32 }}>
                  <Text type="secondary">Reason: </Text>
                  {record.reason}
                </div>
                {record.approverComments && (
                  <div
                    style={{
                      marginTop: 8,
                      padding: "4px 8px",
                      background: "#f5f5f5",
                      borderRadius: 4,
                    }}
                  >
                    <Text type="secondary" style={{ fontSize: "11px" }}>
                      Remark:{" "}
                    </Text>
                    <Text style={{ fontSize: "11px" }} italic>
                      {record.approverComments}
                    </Text>
                  </div>
                )}
              </div>
            </Card>
          </Col>
        ))}
      </Row>
    );
  };

  // ── Permission guard ──────────────────────────────────────────────────────
  if (!hasPermission("LEAVE:APPROVE")) {
    return (
      <div style={{ padding: 24, textAlign: "center" }}>
        <Title level={4}>You do not have permission to view this page.</Title>
      </div>
    );
  }

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div
      style={{ padding: isMobile ? "16px" : "24px", minHeight: "100vh", background: "#ffffff" }}
    >
      {/* Header */}
      <Row gutter={[16, 16]} align="middle" style={{ marginBottom: 24 }}>
        <Col xs={24}>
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
                                    Leave Approvals
                                  </Title>
                                  <Breadcrumb
                                    style={{ marginTop: 4 }}
                                    items={[
                                      { title: <HomeOutlined />, onClick: () => navigate("/") },
                                      { title: <span style={{ cursor: "pointer" }} onClick={() => navigate("/leave/apply")}>Leave</span> },
                                      { title: "Approvals" },
                                    ]}
                                  />
                                </div>
                </Flex>
                <Space>
                                  <TableOutlined />
                                  <Switch
                                    checked={viewMode === "table"}
                                    onChange={(checked) =>
                                      setViewMode(checked ? "table" : "card")
                                    }
                                    checkedChildren="Table"
                                    unCheckedChildren="Card"
                                  />
                                  <AppstoreOutlined />
                                </Space>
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
                    Leave Approvals
                  </Title>
                  <Breadcrumb
                    style={{ marginTop: 4, cursor: "pointer" }}
                    items={[
                      { title: <HomeOutlined />, onClick: () => navigate("/") },
                      { title: <span style={{ cursor: "pointer" }} onClick={() => navigate("/leave/apply")}>Leave</span> },
                      { title: "Approvals" },
                    ]}
                  />
                </div>
              </Flex>
              <Flex gap="middle" align="center" wrap="wrap">
                <Space>
                  <TableOutlined />
                  <Switch
                    checked={viewMode === "table"}
                    onChange={(checked) =>
                      setViewMode(checked ? "table" : "card")
                    }
                    checkedChildren="Table"
                    unCheckedChildren="Card"
                  />
                  <AppstoreOutlined />
                </Space>
              </Flex>
            </Flex>
          )}
        </Col>
      </Row>

      {/* Filters Section */}
      <Card variant="borderless" style={{ marginBottom: 24, boxShadow: "0 2px 8px rgba(0,0,0,0.05)" }} styles={{ body: { padding: "16px 24px" } }}>
        {isMobile ? (
          <Flex vertical gap="middle">
            <div>
              <div style={{ marginBottom: 4, fontSize: 13, fontWeight: 500, color: '#595959' }}>View Mode</div>
              <Select
                value={periodMode}
                onChange={(value) => setPeriodMode(value)}
                style={{ width: '100%' }}
                options={[
                  { label: 'Daily', value: 'daily' },
                  { label: 'Weekly', value: 'weekly' },
                  { label: 'Monthly', value: 'monthly' },
                  { label: '3 Months', value: 'quarterly' },
                  { label: 'Custom', value: 'custom' },
                ]}
              />
            </div>
            <div>
              <div style={{ marginBottom: 4, fontSize: 13, fontWeight: 500, color: '#595959' }}>Select Period</div>
              {renderPeriodPicker()}
            </div>
            <div>
              <div style={{ marginBottom: 4, fontSize: 13, fontWeight: 500, color: '#595959' }}>Branch</div>
              <Select
                placeholder="All Branches"
                value={branchId}
                onChange={(value) => setBranchId(value)}
                allowClear
                showSearch
                optionFilterProp="label"
                style={{ width: "100%" }}
                options={branches}
              />
            </div>
            <div>
              <div style={{ marginBottom: 4, fontSize: 13, fontWeight: 500, color: '#595959' }}>Division</div>
              <Select
                placeholder="All Divisions"
                value={divisionId}
                onChange={(value) => setDivisionId(value)}
                allowClear
                showSearch
                optionFilterProp="label"
                style={{ width: "100%" }}
                options={divisions}
              />
            </div>
            <div>
              <div style={{ marginBottom: 4, fontSize: 13, fontWeight: 500, color: '#595959' }}>Department</div>
              <Select
                placeholder="All Departments"
                value={departmentId}
                onChange={(value) => setDepartmentId(value)}
                allowClear
                showSearch
                optionFilterProp="label"
                style={{ width: "100%" }}
                options={departments}
              />
            </div>
            <div>
              <div style={{ marginBottom: 4, fontSize: 13, fontWeight: 500, color: '#595959' }}>Designation</div>
              <Select
                placeholder="All Designations"
                value={designationId}
                onChange={(value) => setDesignationId(value)}
                allowClear
                showSearch
                optionFilterProp="label"
                style={{ width: "100%" }}
                options={designations}
              />
            </div>
            <div>
              <div style={{ marginBottom: 4, fontSize: 13, fontWeight: 500, color: '#595959' }}>Salary Category</div>
              <Select
                placeholder="All Categories"
                value={salaryCategoryId}
                onChange={(value) => setSalaryCategoryId(value)}
                allowClear
                showSearch
                optionFilterProp="label"
                style={{ width: "100%" }}
                options={categories}
              />
            </div>
            <div>
              <div style={{ marginBottom: 4, fontSize: 13, fontWeight: 500, color: '#595959' }}>Gender</div>
              <Select
                placeholder="Select Gender"
                value={gender}
                onChange={(value) => setGender(value)}
                allowClear
                showSearch
                optionFilterProp="label"
                style={{ width: "100%" }}
                options={genders}
              />
            </div>
            <div>
              <div style={{ marginBottom: 4, fontSize: 13, fontWeight: 500, color: '#595959' }}>Accommodation</div>
              <Select
                placeholder="Select Accommodation"
                value={accommodationId}
                onChange={(value) => setAccommodationId(value)}
                allowClear
                showSearch
                optionFilterProp="label"
                style={{ width: "100%" }}
                options={accommodations}
              />
            </div>
            <div>
              <div style={{ marginBottom: 4, fontSize: 13, fontWeight: 500, color: '#595959' }}>Leave Type</div>
              <Select
                placeholder="All Types"
                value={leaveTypeId}
                onChange={(value) => setLeaveTypeId(value)}
                allowClear
                showSearch
                optionFilterProp="label"
                style={{ width: "100%" }}
                options={leaveTypeOptions}
              />
            </div>
            <div>
              <div style={{ marginBottom: 4, fontSize: 13, fontWeight: 500, color: '#595959' }}>Search Employee</div>
              <AutoComplete
                options={empOptions}
                onSearch={handleEmpSearch}
                onSelect={(val: string) => setSearchFilter(val)}
                value={searchFilter}
                onChange={(val: string) => setSearchFilter(val)}
                style={{ width: "100%" }}
                popupMatchSelectWidth={false}
              >
                <Input
                  placeholder="Search by Emp No or Name..."
                  prefix={<SearchOutlined style={{ color: "#94a3b8" }} />}
                  allowClear
                  autoComplete="off"
                  style={{ width: "100%", height: "32px" }}
                  onPressEnter={handleApply}
                />
              </AutoComplete>
            </div>
            <Flex gap="small">
              <Button
                type="primary"
                icon={<SearchOutlined />}
                onClick={handleApply}
                style={{ borderRadius: 6, width: 40, height: 40, padding: 0 }}
              />
              <Button
                icon={<ReloadOutlined />}
                onClick={handleReset}
                style={{ borderRadius: 6, width: 40, height: 40, padding: 0 }}
              />
            </Flex>
          </Flex>
        ) : (
          <div style={{ display: "flex", alignItems: "flex-end", gap: 12, flexWrap: "wrap" }}>
            <div style={{ width: 100, flex: '0 0 auto' }}>
              <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>View Mode</div>
              <Select
                value={periodMode}
                onChange={(value) => setPeriodMode(value)}
                style={{ width: '100%' }}
                options={[
                  { label: 'Daily', value: 'daily' },
                  { label: 'Weekly', value: 'weekly' },
                  { label: 'Monthly', value: 'monthly' },
                  { label: '3 Months', value: 'quarterly' },
                  { label: 'Custom', value: 'custom' },
                ]}
              />
            </div>

            <div style={{ width: 260, flex: '0 0 auto' }}>
              <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Select Period</div>
              {renderPeriodPicker()}
            </div>

            <div style={{ width: 140, flex: '0 0 auto' }}>
              <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Branch</div>
              <Select
                placeholder="Branch"
                value={branchId}
                onChange={(value) => setBranchId(value)}
                allowClear
                showSearch
                optionFilterProp="label"
                style={{ width: "100%" }}
                options={branches}
              />
            </div>

            <div style={{ width: 140, flex: '0 0 auto' }}>
              <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Division</div>
              <Select
                placeholder="Division"
                value={divisionId}
                onChange={(value) => setDivisionId(value)}
                allowClear
                showSearch
                optionFilterProp="label"
                style={{ width: "100%" }}
                options={divisions}
              />
            </div>

            <div style={{ width: 140, flex: '0 0 auto' }}>
              <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Department</div>
              <Select
                placeholder="Department"
                value={departmentId}
                onChange={(value) => setDepartmentId(value)}
                allowClear
                showSearch
                optionFilterProp="label"
                style={{ width: "100%" }}
                options={departments}
              />
            </div>

            <div style={{ width: 140, flex: '0 0 auto' }}>
              <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Designation</div>
              <Select
                placeholder="Designation"
                value={designationId}
                onChange={(value) => setDesignationId(value)}
                allowClear
                showSearch
                optionFilterProp="label"
                style={{ width: "100%" }}
                options={designations}
              />
            </div>

            <div style={{ width: 140, flex: '0 0 auto' }}>
              <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Salary Category</div>
              <Select
                placeholder="Category"
                value={salaryCategoryId}
                onChange={(value) => setSalaryCategoryId(value)}
                allowClear
                showSearch
                optionFilterProp="label"
                style={{ width: "100%" }}
                options={categories}
              />
            </div>

            <div style={{ width: 120, flex: '0 0 auto' }}>
              <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Gender</div>
              <Select
                placeholder="Gender"
                value={gender}
                onChange={(value) => setGender(value)}
                allowClear
                showSearch
                optionFilterProp="label"
                style={{ width: "100%" }}
                options={genders}
              />
            </div>

            <div style={{ width: 140, flex: '0 0 auto' }}>
              <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Accommodation</div>
              <Select
                placeholder="Accommodation"
                value={accommodationId}
                onChange={(value) => setAccommodationId(value)}
                allowClear
                showSearch
                optionFilterProp="label"
                style={{ width: "100%" }}
                options={accommodations}
              />
            </div>

            <div style={{ width: 130, flex: '0 0 auto' }}>
              <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Type</div>
              <Select
                placeholder="Type"
                value={leaveTypeId}
                onChange={(value) => setLeaveTypeId(value)}
                allowClear
                showSearch
                optionFilterProp="label"
                style={{ width: "100%" }}
                options={leaveTypeOptions}
              />
            </div>

            <div style={{ flex: 1, minWidth: '180px' }}>
              <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Search Employee</div>
              <AutoComplete
                options={empOptions}
                onSearch={handleEmpSearch}
                onSelect={(val: string) => setSearchFilter(val)}
                value={searchFilter}
                onChange={(val: string) => setSearchFilter(val)}
                style={{ width: "100%" }}
                popupMatchSelectWidth={false}
              >
                <Input
                  placeholder="Search by Emp No or Name..."
                  prefix={<SearchOutlined style={{ color: "#94a3b8" }} />}
                  allowClear
                  autoComplete="off"
                  style={{ width: "100%", height: "32px" }}
                  onPressEnter={handleApply}
                />
              </AutoComplete>
            </div>

            <div style={{ display: 'flex', gap: 8, flex: '0 0 auto' }}>
              <Button
                type="primary"
                icon={<SearchOutlined />}
                onClick={handleApply}
                style={{ height: '32px' }}
              >
                Apply
              </Button>
              <Button
                icon={<ReloadOutlined />}
                onClick={handleReset}
                style={{ height: '32px' }}
              >
                Reset
              </Button>
            </div>
          </div>
        )}
      </Card>

      {/* Tabs */}
      <Tabs
        activeKey={activeTab}
        onChange={(key) => {
          setActiveTab(key);
          setSearchParams({ view: key });
        }}
        items={[
          {
            key: "pending",
            label: (
              <span>
                Approvals
                {approvals.length > 0 && (
                  <Badge count={approvals.length} style={{ marginLeft: 8 }} color="gold" />
                )}
              </span>
            ),
          },
          {
            key: "history",
            label: "History",
          },
        ]}
        tabBarStyle={{ background: "white", padding: 0, marginBottom: 0 }}
      />

      {/* Content */}
      <div style={{ marginTop: 16 }}>
        {loading ? (
          <div style={{ textAlign: "center", padding: 50 }}>
            <Spin size="large" tip="Loading data..." />
          </div>
        ) : viewMode === "table" ? (
          <div style={{ background: "white" }}>
            <Table
              rowKey="key"
              columns={columns}
              dataSource={filteredApprovals}
              pagination={{ pageSize: 12, showSizeChanger: true }}
              size="small"
              scroll={{ x: "max-content" }}
              locale={{
                emptyText: (
                  <div style={{ padding: 32, color: "#8c8c8c", textAlign: "center" }}>
                    No leave requests found for the selected filters.
                  </div>
                ),
              }}
            />
          </div>
        ) : (
          renderCardView(filteredApprovals)
        )}
      </div>

      {/* View Details Modal */}
      <Modal
        title="Leave Request Details"
        open={viewDetailModal}
        onCancel={() => {
          setViewDetailModal(false);
          setSelectedRecord(null);
        }}
        footer={
          selectedRecord?.status === "PENDING"
            ? [
              <Button
                key="approve"
                className="btn-approve"
                icon={<CheckOutlined />}
                onClick={() => {
                  setViewDetailModal(false);
                  handleOpenActionModal(selectedRecord!, "approve");
                }}
              >
                Approve
              </Button>,
              <Button
                key="reject"
                className="btn-reject"
                icon={<CloseOutlined />}
                onClick={() => {
                  setViewDetailModal(false);
                  handleOpenActionModal(selectedRecord!, "reject");
                }}
              >
                Reject
              </Button>,
              <Button
                key="close"
                onClick={() => setViewDetailModal(false)}
              >
                Close
              </Button>,
            ]
            : [<Button key="close" onClick={() => setViewDetailModal(false)}>Close</Button>]
        }
        width={560}
      >
        {selectedRecord && (
          <Descriptions column={1} bordered size="small">
            <Descriptions.Item label="Employee">
              <Space>
                <Avatar size="small" icon={<UserOutlined />} />
                <div>
                  <div style={{ fontWeight: 500 }}>{selectedRecord.empName}</div>
                  <Text type="secondary" style={{ fontSize: 11 }}>
                    {selectedRecord.empNo}
                  </Text>
                </div>
              </Space>
            </Descriptions.Item>
            <Descriptions.Item label="Department">
              {selectedRecord.deptName || "—"}
            </Descriptions.Item>
            <Descriptions.Item label="Leave Type">
              <Tag color="blue">{selectedRecord.leaveTypeName}</Tag>
            </Descriptions.Item>
            <Descriptions.Item label="Period">
              {dayjs(selectedRecord.fromDate).format("DD MMM YYYY")} to{" "}
              {dayjs(selectedRecord.toDate).format("DD MMM YYYY")}
            </Descriptions.Item>
            <Descriptions.Item label="Days">
              <Tag color="cyan">
                {selectedRecord.totalDays}{" "}
                {selectedRecord.totalDays === 1 ? "day" : "days"}
              </Tag>
            </Descriptions.Item>
            <Descriptions.Item label="Applied On">
              {dayjs(selectedRecord.appliedDate).format("DD MMM YYYY")}
            </Descriptions.Item>
            <Descriptions.Item label="Status">
              <Tag color={getStatusColor(selectedRecord.status)}>{selectedRecord.status}</Tag>
            </Descriptions.Item>
            <Descriptions.Item label="Reason">{selectedRecord.reason}</Descriptions.Item>
            {selectedRecord.approverComments && (
              <Descriptions.Item label="Approver Remark">
                <Text italic>{selectedRecord.approverComments}</Text>
              </Descriptions.Item>
            )}
          </Descriptions>
        )}
      </Modal>

      {/* Approve / Reject Modal */}
      <Modal
        title={actionType === "approve" ? "Approve Leave" : "Reject Leave"}
        open={actionModalOpen}
        onCancel={() => {
          setActionModalOpen(false);
          setSelectedRecord(null);
          setRemarks("");
        }}
        footer={[
          <Button key="cancel" onClick={() => setActionModalOpen(false)}>
            Cancel
          </Button>,
          <Button
            key="submit"
            loading={loading}
            className={actionType === "approve" ? "btn-approve" : "btn-reject"}
            icon={actionType === "approve" ? <CheckOutlined /> : <CloseOutlined />}
            onClick={handleSubmitAction}
          >
            {actionType === "approve" ? "Approve" : "Reject"}
          </Button>,
        ]}
      >
        {selectedRecord && (
          <>
            <Descriptions column={1} bordered size="small" style={{ marginBottom: 16 }}>
              <Descriptions.Item label="Employee">{selectedRecord.empName}</Descriptions.Item>
              {selectedRecord.deptName && selectedRecord.deptName !== "—" && (
                <Descriptions.Item label="Department">{selectedRecord.deptName}</Descriptions.Item>
              )}
              <Descriptions.Item label="Leave Type">{selectedRecord.leaveTypeName}</Descriptions.Item>
              <Descriptions.Item label="Period">
                {dayjs(selectedRecord.fromDate).format("DD MMM YYYY")} to{" "}
                {dayjs(selectedRecord.toDate).format("DD MMM YYYY")}
              </Descriptions.Item>
              <Descriptions.Item label="Days">{selectedRecord.totalDays}</Descriptions.Item>
              <Descriptions.Item label="Reason">{selectedRecord.reason}</Descriptions.Item>
            </Descriptions>

            <div style={{ marginTop: 16 }}>
              <Text strong>Approver Remarks:</Text>
              <TextArea
                rows={3}
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Enter your remarks (optional)"
                style={{ marginTop: 8 }}
                maxLength={255}
                showCount
              />
            </div>
          </>
        )}
      </Modal>
    </div>
  );
};

export default LeaveApprovals;

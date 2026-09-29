import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  CheckOutlined,
  CloseOutlined,
  ReloadOutlined,
  HomeOutlined,
  ClockCircleOutlined,
  TableOutlined,
  AppstoreOutlined,
  ArrowLeftOutlined,
  EnvironmentOutlined,
  UserOutlined,
  SearchOutlined,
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
  Breadcrumb,
  Select,
  DatePicker,
  Tabs,
  Card,
  Space,
  Switch,
  Avatar,
  Divider,
  AutoComplete,
} from "antd";
import dayjs, { Dayjs } from "dayjs";
import quarterOfYear from "dayjs/plugin/quarterOfYear";
import weekOfYear from "dayjs/plugin/weekOfYear";
import advancedFormat from "dayjs/plugin/advancedFormat";
import toastService from "../../../utils/toastService";
import { permissionService, superAdmin } from "../../../services/api.services";
import { usePageTitle } from "../../../hooks/usePageTitle";
import { usePermissions } from "../../../hooks/usePermission";
import "./PermissionApprovals.css";

dayjs.extend(quarterOfYear);
dayjs.extend(weekOfYear);
dayjs.extend(advancedFormat);

const { Title, Text } = Typography;
const { TextArea } = Input;
const { RangePicker } = DatePicker;
const { useBreakpoint } = Grid;

type ViewMode = "daily" | "weekly" | "monthly" | "quarterly" | "custom";

interface PermissionApprovalRow {
  key: number;
  permId: number;
  empNo: string;
  empName: string;
  permType: string;
  permDate: string;
  fromTime: string;
  toTime: string;
  durationMins: number;
  durationFormatted: string;
  reason: string;
  status: string;
  clientName?: string;
  clientLocation?: string;
  comments?: string;
  approvedAt?: string;
  branchId?: number;
  divisionId?: number;
  departmentId?: number;
  designationId?: number;
  salaryCategoryId?: number;
  gender?: string;
  accommodationId?: number;
}

// Helper: derive start/end dates from view mode selection
const getDateRange = (
  mode: ViewMode,
  selectedDate: Dayjs,
  dateRange: [Dayjs | null, Dayjs | null] | null
): { startDate: string | null; endDate: string | null } => {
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
      // Handle null dateRange
      if (!dateRange || !dateRange[0] || !dateRange[1]) {
        return {
          startDate: null,
          endDate: null,
        };
      }
      return {
        startDate: dateRange[0].format(fmt),
        endDate: dateRange[1].format(fmt),
      };
    default:
      return {
        startDate: selectedDate.format(fmt),
        endDate: selectedDate.format(fmt),
      };
  }
};

const PermissionApprovals: React.FC = () => {
  const navigate = useNavigate();
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  const { hasPermission } = usePermissions();
  usePageTitle("Attendance Approvals");

  const [approvals, setApprovals] = useState<PermissionApprovalRow[]>([]);
  const [historyApprovals, setHistoryApprovals] = useState<PermissionApprovalRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [approverEmpNo, setApproverEmpNo] = useState<string>("");
  const [actionModalOpen, setActionModalOpen] = useState(false);
  const [actionType, setActionType] = useState<"approve" | "reject">("approve");
  const [selectedRecord, setSelectedRecord] = useState<PermissionApprovalRow | null>(null);
  const [remarks, setRemarks] = useState<string>("");

  // Filter states
  const [displayMode, setDisplayMode] = useState<ViewMode>("custom");
  const [selectedDate, setSelectedDate] = useState<Dayjs>(dayjs());
  const [dateRange, setDateRange] = useState<[Dayjs | null, Dayjs | null]>([null, null]);
  const [selectedEmployeeNo, setSelectedEmployeeNo] = useState<string | undefined>(undefined);
  const [typeFilter, setTypeFilter] = useState<string | undefined>(undefined); // Permission or On Duty
  const [filteredApprovals, setFilteredApprovals] = useState<PermissionApprovalRow[]>([]);
  const [activeTab, setActiveTab] = useState<string>("pending");
  const [viewMode, setViewMode] = useState<"table" | "card">("table");
  const [employees, setEmployees] = useState<{ label: string, value: string }[]>([]);
  const [branches, setBranches] = useState<{ id: number; name: string }[]>([]);
  const [selectedBranch, setSelectedBranch] = useState<number | null>(null);
  const [divisions, setDivisions] = useState<{ id: number; name: string }[]>([]);
  const [selectedDivision, setSelectedDivision] = useState<number | null>(null);
  const [departments, setDepartments] = useState<any[]>([]);
  const [selectedDept, setSelectedDept] = useState<number | null>(null);
  const [designations, setDesignations] = useState<any[]>([]);
  const [selectedDesig, setSelectedDesig] = useState<number | null>(null);
  const [categories, setCategories] = useState<{ id: number; name: string }[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
  const [genders, setGenders] = useState<{ id: string; name: string }[]>([]);
  const [selectedGender, setSelectedGender] = useState<string | null>(null);
  const [accommodations, setAccommodations] = useState<{ id: number; name: string }[]>([]);
  const [selectedAccommodation, setSelectedAccommodation] = useState<number | null>(null);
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

  useEffect(() => {
    const userData = localStorage.getItem("user");
    if (userData) {
      const user = JSON.parse(userData);
      setApproverEmpNo(user.empNo || user.username);
    }
  }, []);

  useEffect(() => {
    if (approverEmpNo) {
      fetchApprovals();
      fetchHistory();
      fetchBranches();
      fetchDivisions();
      fetchDepartments();
      fetchDesignations();
      fetchCategories();
      fetchGenders();
      fetchAccommodations();
      fetchSubordinates();
    }
  }, [approverEmpNo]);

  useEffect(() => {
    const source = activeTab === "pending" ? approvals : historyApprovals;
    let filtered = [...source];

    // Filter by selected employee
    if (selectedEmployeeNo && selectedEmployeeNo.trim()) {
      const q = selectedEmployeeNo.trim().toLowerCase();
      filtered = filtered.filter(
        (item) =>
          item.empNo?.toLowerCase().includes(q) ||
          item.empName?.toLowerCase().includes(q)
      );
    }

    if (typeFilter) {
      filtered = filtered.filter((item) => item.permType === typeFilter);
    }

    if (selectedBranch) {
      filtered = filtered.filter((item) => !item.branchId || item.branchId === selectedBranch);
    }
    if (selectedDivision) {
      filtered = filtered.filter((item) => !item.divisionId || item.divisionId === selectedDivision);
    }
    if (selectedDept) {
      filtered = filtered.filter((item) => !item.departmentId || item.departmentId === selectedDept);
    }
    if (selectedDesig) {
      filtered = filtered.filter((item) => !item.designationId || item.designationId === selectedDesig);
    }
    if (selectedCategory) {
      filtered = filtered.filter((item) => !item.salaryCategoryId || item.salaryCategoryId === selectedCategory);
    }
    if (selectedGender) {
      filtered = filtered.filter((item) => !item.gender || item.gender.toLowerCase() === selectedGender.toLowerCase());
    }
    if (selectedAccommodation) {
      filtered = filtered.filter((item) => !item.accommodationId || item.accommodationId === selectedAccommodation);
    }

    // Apply date range filter based on view mode
    const { startDate, endDate } = getDateRange(displayMode, selectedDate, dateRange);

    if (startDate && endDate) {
      const start = dayjs(startDate);
      const end = dayjs(endDate);

      filtered = filtered.filter((item) => {
        const itemDate = dayjs(item.permDate);
        return itemDate.isSameOrAfter(start, 'day') && itemDate.isSameOrBefore(end, 'day');
      });
    }

    setFilteredApprovals(filtered);
  }, [
    approvals,
    historyApprovals,
    selectedEmployeeNo,
    typeFilter,
    selectedBranch,
    selectedDivision,
    selectedDept,
    selectedDesig,
    selectedCategory,
    selectedGender,
    selectedAccommodation,
    displayMode,
    selectedDate,
    dateRange,
    activeTab,
  ]);

  const mapRows = (data: any[]): PermissionApprovalRow[] =>
    data.map((row: any, index: number) => ({
      key: row.permId || index,
      permId: row.permId,
      empNo: row.empNo,
      empName: row.empName || row.empNo,
      permType: row.reqType || row.permType,
      permDate: row.reqDate || row.permDate,
      fromTime: row.fromTime,
      toTime: row.toTime,
      durationMins: row.durationMins || 0,
      durationFormatted: row.durationFormatted || "0:00",
      reason: row.reason,
      status: row.status,
      clientName: row.clientName,
      clientLocation: row.clientLocation,
      comments: row.comments,
      approvedAt: row.approvedAt,
      branchId: row.branchId || row.branch_id || row.Employee?.branchId,
      divisionId: row.divisionId || row.division_id || row.Employee?.divisionId,
      departmentId: row.departmentId || row.department_id || row.Employee?.departmentId,
      designationId: row.designationId || row.designation_id || row.Employee?.designationId,
      salaryCategoryId: row.salaryCategoryId || row.salary_category_id || row.categoryId || row.Employee?.salaryCategoryId,
      gender: row.gender || row.Employee?.gender,
      accommodationId: row.accommodationId || row.accommodation_id || row.Employee?.accommodationId,
    }));

  const fetchApprovals = async () => {
    if (!approverEmpNo) return;
    setLoading(true);
    try {
      const resp = await permissionService.getPendingApprovals(approverEmpNo);
      const raw = resp?.data && Array.isArray(resp.data) ? resp.data : Array.isArray(resp) ? resp : [];
      const mappedRows = mapRows(raw);
      setApprovals(mappedRows);
    } catch (e: any) {
      setApprovals([]);
    } finally {
      setLoading(false);
    }
  };

  const fetchHistory = async () => {
    if (!approverEmpNo) return;
    setHistoryLoading(true);
    try {
      const resp = await permissionService.getAllApprovals(approverEmpNo);
      const raw = resp?.data && Array.isArray(resp.data) ? resp.data : Array.isArray(resp) ? resp : [];
      const mappedRows = mapRows(raw).filter(r => r.status === "APPROVED" || r.status === "REJECTED");
      setHistoryApprovals(mappedRows);
    } catch (e: any) {
      setHistoryApprovals([]);
    } finally {
      setHistoryLoading(false);
    }
  };

  const fetchSubordinates = async () => {
    try {
      const resp = await superAdmin.getSubordinates();
      const raw = resp?.data && Array.isArray(resp.data) ? resp.data : Array.isArray(resp) ? resp : [];
      const subordinatesList = raw.map((emp: any) => ({
        label: `${emp.empName} (${emp.empNo})`,
        value: emp.empNo,
      }));
      setEmployees(subordinatesList);
    } catch (e: any) {
      setEmployees([]);
    }
  };

  const fetchBranches = async () => {
    try {
      const resp = await superAdmin.getActiveBranches();
      const raw = resp?.data && Array.isArray(resp.data) ? resp.data : Array.isArray(resp) ? resp : [];
      const branchList = raw.map((b: any) => ({
        id: b.branchId || b.id,
        name: b.branchName || b.name,
      }));
      setBranches(branchList);
    } catch (e: any) {
      setBranches([]);
    }
  };

  const fetchDepartments = async () => {
    try {
      const resp = await superAdmin.getCommonLookups("DEPT");
      const raw = resp?.data && Array.isArray(resp.data) ? resp.data : [];
      const deptList = raw.map((item: any) => ({
        id: item.lookupId ?? item.id,
        name: item.lookupValue ?? item.name
      })).filter((item: any) => item.id != null && item.name != null);
      setDepartments(deptList);
    } catch (e: any) {
      setDepartments([]);
    }
  };

  const fetchDesignations = async () => {
    try {
      const resp = await superAdmin.getCommonLookups("DESG");
      const raw = resp?.data && Array.isArray(resp.data) ? resp.data : [];
      const desigList = raw.map((item: any) => ({
        id: item.lookupId ?? item.id,
        name: item.lookupValue ?? item.name
      })).filter((item: any) => item.id != null && item.name != null);
      setDesignations(desigList);
    } catch (e: any) {
      setDesignations([]);
    }
  };

  const fetchDivisions = async () => {
    try {
      const resp = await superAdmin.getCommonLookups("DIV");
      const raw = resp?.data && Array.isArray(resp.data) ? resp.data : [];
      const divList = raw.map((item: any) => ({
        id: item.lookupId ?? item.id,
        name: item.lookupValue ?? item.name
      })).filter((item: any) => item.id != null && item.name != null);
      setDivisions(divList);
    } catch (e: any) {
      setDivisions([]);
    }
  };

  const fetchCategories = async () => {
    try {
      const resp = await superAdmin.getAllCategories();
      const raw = resp?.data && Array.isArray(resp.data) ? resp.data : (Array.isArray(resp) ? resp : []);
      const catList = raw.map((c: any) => ({
        id: c.salaryCatId ?? c.id,
        name: c.salaryCatName ?? c.name,
      })).filter((item: any) => item.id != null && item.name != null);
      setCategories(catList);
    } catch (e: any) {
      setCategories([]);
    }
  };

  const fetchGenders = async () => {
    try {
      const resp = await superAdmin.getCommonLookups("GENDER");
      const raw = resp?.data && Array.isArray(resp.data) ? resp.data : [];
      if (raw.length > 0) {
        setGenders(raw.map((item: any) => ({
          id: String(item.lookupValue || item.name || item.lookupId),
          name: String(item.lookupValue || item.name)
        })));
      } else {
        setGenders([
          { id: "Male", name: "Male" },
          { id: "Female", name: "Female" },
          { id: "Other", name: "Other" }
        ]);
      }
    } catch (e: any) {
      setGenders([
        { id: "Male", name: "Male" },
        { id: "Female", name: "Female" },
        { id: "Other", name: "Other" }
      ]);
    }
  };

  const fetchAccommodations = async () => {
    try {
      const resp = await superAdmin.getCommonLookups("ACCOMMODATION");
      const raw = resp?.data && Array.isArray(resp.data) ? resp.data : [];
      const accList = raw.map((item: any) => ({
        id: item.lookupId ?? item.id,
        name: item.lookupValue ?? item.name
      })).filter((item: any) => item.id != null && item.name != null);
      setAccommodations(accList);
    } catch (e: any) {
      setAccommodations([]);
    }
  };

  const handleOpenActionModal = (record: PermissionApprovalRow, type: "approve" | "reject") => {
    setSelectedRecord(record);
    setActionType(type);
    setRemarks("");
    setActionModalOpen(true);
  };

  const handleReset = () => {
    setSelectedEmployeeNo(undefined);
    setSelectedBranch(null);
    setSelectedDivision(null);
    setSelectedDept(null);
    setSelectedDesig(null);
    setSelectedCategory(null);
    setSelectedGender(null);
    setSelectedAccommodation(null);
    setDisplayMode("custom");
    setSelectedDate(dayjs());
    setDateRange([null, null]);
    setTypeFilter(undefined);
  };

  const handleSubmitAction = async () => {
    if (!selectedRecord) return;
    try {
      const payload = { approverEmpNo, comments: remarks };
      let resp;
      if (actionType === "approve") {
        resp = await permissionService.approvePermission(selectedRecord.permId, payload);
      } else {
        resp = await permissionService.rejectPermission(selectedRecord.permId, payload);
      }

      if (resp?.status === "success" || resp?.data) {
        toastService.success(`Request ${actionType === "approve" ? "approved" : "rejected"} successfully`);
        setActionModalOpen(false);
        setSelectedRecord(null);
        setRemarks("");
        fetchApprovals();
        fetchHistory();
      } else {
        toastService.error(resp?.message || `Failed to ${actionType} request`);
      }
    } catch (e: any) {
      toastService.error(e.message || `Failed to ${actionType} request`);
    }
  };

  const getStatusColor = (status: string) => {
    if (status === "APPROVED") return "green";
    if (status === "REJECTED") return "red";
    if (status === "PENDING") return "gold";
    if (status === "WITHDRAWN") return "gray";
    return "default";
  };

  const getDatePicker = () => {
    switch (displayMode) {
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
            value={dateRange && dateRange[0] && dateRange[1] ? (dateRange as [Dayjs, Dayjs]) : null}
            onChange={(dates) => setDateRange(dates ? (dates as [Dayjs, Dayjs]) : [null, null])}
            style={{ width: 260 }}
          />
        );
      default:
        return null;
    }
  };

  const columns = [
    {
      title: "Date",
      dataIndex: "permDate",
      width: 120,
      render: (date: string) => dayjs(date).format("DD MMM YYYY"),
    },
    {
      title: "Employee",
      dataIndex: "empName",
      width: 180,
      render: (name: string, record: PermissionApprovalRow) => (
        <Space>
          <Avatar size="small" icon={<UserOutlined />} />
          <div>
            <div style={{ fontWeight: 500 }}>{name}</div>
            <Text type="secondary" style={{ fontSize: 11 }}>{record.empNo}</Text>
          </div>
        </Space>
      ),
    },
    {
      title: "Type",
      dataIndex: "permType",
      width: 130,
      render: (type: string) => (
        <Tag color={type === "PERMISSION" ? "blue" : "purple"}>{type.replace("_", " ")}</Tag>
      ),
    },
    {
      title: "Time",
      key: "time",
      width: 160,
      render: (_: any, record: PermissionApprovalRow) => (
        <Tag style={{ margin: 0 }}>{record.fromTime} - {record.toTime}</Tag>
      ),
    },
    {
      title: "Duration",
      dataIndex: "durationFormatted",
      width: 100,
      render: (dur: string) => <Tag color="cyan">{dur}</Tag>,
    },
    {
      title: "Status",
      dataIndex: "status",
      width: 110,
      render: (status: string) => <Tag color={getStatusColor(status)}>{status}</Tag>,
    },
    {
      title: "Reason",
      dataIndex: "reason",
      width: 200,
      ellipsis: true,
    },
    {
      title: "Action",
      key: "action",
      width: 180,
      fixed: "right" as const,
      hidden: activeTab === "history",
      render: (_: any, record: PermissionApprovalRow) => {
        if (record.status !== "PENDING") return null;
        return (
          <Space size="small">
            <Button
              className="btn-approve"
              size="small"
              icon={<CheckOutlined />}
              onClick={() => handleOpenActionModal(record, "approve")}
            >
              Approve
            </Button>
            <Button
              className="btn-reject"
              size="small"
              icon={<CloseOutlined />}
              onClick={() => handleOpenActionModal(record, "reject")}
            >
              Reject
            </Button>
          </Space>
        );
      },
    },
  ].filter(col => !col.hidden);

  const renderCardView = (data: PermissionApprovalRow[]) => {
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
                  <span style={{ fontWeight: 600 }}>{record.empName}</span>
                </Space>
              }
              extra={<Tag color={getStatusColor(record.status)}>{record.status}</Tag>}
              style={{ borderRadius: 8, border: '1px solid #f0f0f0' }}
              actions={
                record.status === "PENDING" ? [
                  <Button
                    key="approve"
                    className="btn-approve"
                    size="small"
                    icon={<CheckOutlined />}
                    onClick={() => handleOpenActionModal(record, "approve")}
                  >
                    Approve
                  </Button>,
                  <Button
                    key="reject"
                    className="btn-reject"
                    size="small"
                    icon={<CloseOutlined />}
                    onClick={() => handleOpenActionModal(record, "reject")}
                  >
                    Reject
                  </Button>
                ] : []
              }
            >
              <div style={{ fontSize: "13px", lineHeight: "1.9" }}>
                <Flex justify="space-between">
                  <Text type="secondary">Type:</Text>
                  <Tag color={record.permType === "PERMISSION" ? "blue" : "purple"}>{record.permType}</Tag>
                </Flex>
                <Flex justify="space-between">
                  <Text type="secondary">Date:</Text>
                  <Text strong>{dayjs(record.permDate).format("DD MMM YYYY")}</Text>
                </Flex>
                <Flex justify="space-between">
                  <Text type="secondary">Time:</Text>
                  <Text>{record.fromTime} - {record.toTime}</Text>
                </Flex>
                <Flex justify="space-between">
                  <Text type="secondary">Duration:</Text>
                  <Tag color="cyan" style={{ margin: 0 }}>{record.durationFormatted}</Tag>
                </Flex>
                {record.clientLocation && (
                  <div style={{ marginTop: 4 }}>
                    <EnvironmentOutlined style={{ marginRight: 4, color: '#1890ff' }} />
                    <Text style={{ fontSize: '12px' }}>{record.clientLocation}</Text>
                  </div>
                )}
                <Divider style={{ margin: '8px 0' }} />
                <div style={{ color: '#595959', fontSize: 12, minHeight: 32 }}>
                  <Text type="secondary">Reason: </Text>
                  {record.reason}
                </div>
                {record.comments && (
                  <div style={{ marginTop: 8, padding: '4px 8px', background: '#f5f5f5', borderRadius: 4 }}>
                    <Text type="secondary" style={{ fontSize: '11px' }}>Approver: </Text>
                    <Text style={{ fontSize: '11px' }} italic>{record.comments}</Text>
                  </div>
                )}
              </div>
            </Card>
          </Col>
        ))}
      </Row>
    );
  };

  const isLoading = activeTab === 'pending' ? loading : historyLoading;

  return (
    <div className="permission-approvals-page" style={{ padding: isMobile ? "16px" : "24px" }}>
      {/* ── Header ──────────────────────────────── */}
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
                                                  <Title level={3} style={{ margin: 0 }}>Permission & OD Approvals</Title>
                                  <Breadcrumb style={{ marginTop: 4 }} items={[
                                    { title: <HomeOutlined />, onClick: () => navigate("/") },
                                    { title: "Approvals" },
                                  ]} />
                                </div>
                </Flex>
                <Space>
                                  <TableOutlined />
                                  <Switch
                                    checked={viewMode === "table"}
                                    onChange={(checked) => setViewMode(checked ? "table" : "card")}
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
                  <Title level={2} style={{ margin: 0 }}>Permission & OD Approvals</Title>
                  <Breadcrumb style={{ marginTop: 4, cursor: "pointer" }} items={[
                    { title: <HomeOutlined />, onClick: () => navigate("/") },
                    { title: "Approvals" },
                  ]} />
                </div>
              </Flex>
              <Flex gap="middle" align="center" wrap="wrap">
                <Space>
                  <TableOutlined />
                  <Switch
                    checked={viewMode === "table"}
                    onChange={(checked) => setViewMode(checked ? "table" : "card")}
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

      <Row style={{ marginBottom: 24 }}>
        <Col span={24}>
          <Card variant="borderless" styles={{ body: { padding: "16px 24px" } }}>
            <Flex gap={16} align="flex-end" wrap="wrap">
              <div style={{ width: 100 }}>
                <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>View Mode</div>
                <Select
                  value={displayMode}
                  onChange={(value) => setDisplayMode(value as ViewMode)}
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

              <div style={{ width: 260 }}>
                <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Select Period</div>
                {getDatePicker()}
              </div>

              <div style={{ width: 150 }}>
                <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Branch</div>
                <Select
                  placeholder="Select Branch"
                  value={selectedBranch}
                  onChange={(value) => setSelectedBranch(value)}
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  style={{ width: "100%" }}
                  options={branches.map(b => ({ label: b.name, value: b.id }))}
                />
              </div>

              <div style={{ width: 150 }}>
                <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Division</div>
                <Select
                  placeholder="Select Division"
                  value={selectedDivision}
                  onChange={(value) => setSelectedDivision(value)}
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  style={{ width: "100%" }}
                  options={divisions.map(d => ({ label: d.name, value: d.id }))}
                />
              </div>

              <div style={{ width: 150 }}>
                <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Department</div>
                <Select
                  placeholder="Select Department"
                  value={selectedDept}
                  onChange={(value) => setSelectedDept(value)}
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  style={{ width: "100%" }}
                  options={departments.map(d => ({ label: d.name, value: d.id }))}
                />
              </div>

              <div style={{ width: 150 }}>
                <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Designation</div>
                <Select
                  placeholder="Select Designation"
                  value={selectedDesig}
                  onChange={(value) => setSelectedDesig(value)}
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  style={{ width: "100%" }}
                  options={designations.map(d => ({ label: d.name, value: d.id }))}
                />
              </div>

              <div style={{ width: 150 }}>
                <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Category</div>
                <Select
                  placeholder="Select Category"
                  value={selectedCategory}
                  onChange={(value) => setSelectedCategory(value)}
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  style={{ width: "100%" }}
                  options={categories.map(c => ({ label: c.name, value: c.id }))}
                />
              </div>

              <div style={{ width: 120 }}>
                <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Gender</div>
                <Select
                  placeholder="Select Gender"
                  value={selectedGender}
                  onChange={(value) => setSelectedGender(value)}
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  style={{ width: "100%" }}
                  options={genders.map(g => ({ label: g.name, value: g.id }))}
                />
              </div>

              <div style={{ width: 150 }}>
                <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Accommodation</div>
                <Select
                  placeholder="Select Accommodation"
                  value={selectedAccommodation}
                  onChange={(value) => setSelectedAccommodation(value)}
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  style={{ width: "100%" }}
                  options={accommodations.map(a => ({ label: a.name, value: a.id }))}
                />
              </div>

              <div style={{ width: 120 }}>
                <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Type</div>
                <Select
                  placeholder="All Types"
                  value={typeFilter}
                  onChange={(value) => setTypeFilter(value)}
                  allowClear
                  style={{ width: "100%" }}
                  options={[
                    { label: "Permission", value: "PERMISSION" },
                    { label: "On Duty", value: "ON_DUTY" },
                  ]}
                />
              </div>

              <div style={{ minWidth: '220px', flex: 1 }}>
                <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Search Employee</div>
                <AutoComplete
                  options={empOptions}
                  onSearch={handleEmpSearch}
                  onSelect={(val: string) => setSelectedEmployeeNo(val)}
                  value={selectedEmployeeNo}
                  onChange={(val: string) => setSelectedEmployeeNo(val)}
                  style={{ width: "100%" }}
                  popupMatchSelectWidth={false}
                >
                  <Input
                    placeholder="Search by Emp No / Name"
                    prefix={<SearchOutlined style={{ color: "#94a3b8" }} />}
                    allowClear
                    autoComplete="off"
                    className="h-32"
                    onPressEnter={() => {
                      fetchApprovals();
                      fetchHistory();
                    }}
                  />
                </AutoComplete>
              </div>

              <Button
                type="primary"
                className="apply-btn"
                icon={<SearchOutlined />}
                onClick={() => {
                  fetchApprovals();
                  fetchHistory();
                }}
                style={{ height: '32px', padding: isMobile ? 0 : undefined }}
              >
                {!isMobile && "Apply"}
              </Button>
              <Button
                className="reset-btn"
                icon={<ReloadOutlined />}
                onClick={handleReset}
                style={{ height: '32px', padding: isMobile ? 0 : undefined }}
              >
                {!isMobile && "Reset"}
              </Button>
            </Flex>
          </Card>
        </Col>
      </Row>

      {/* ── Tabs ────────────────────────────────── */}
      <Tabs
        activeKey={activeTab}
        onChange={(key) => setActiveTab(key)}
        items={[
          {
            key: "pending",
            label: (
              <span>
                Approvals
                {approvals.length > 0 && (
                  <Tag color="gold" style={{ marginLeft: 8 }}>{approvals.length}</Tag>
                )}
              </span>
            ),
          },
          {
            key: "history",
            label: "History",
          },
        ]}
        tabBarStyle={{ background: "white", paddingLeft: 0 }}
      />

      {/* ── Content ─────────────────────────────── */}
      {isLoading ? (
        <div style={{ textAlign: "center", padding: 50 }}>
          <Spin size="large" tip="Loading data..." />
        </div>
      ) : (
        viewMode === "table" ? (
          <Table
            rowKey="key"
            columns={columns}
            dataSource={filteredApprovals}
            pagination={{ pageSize: 12, showSizeChanger: true, showTotal: (total: number, range: number[]) => `${range[0]}-${range[1]} of ${total} items` }}
            size="small"
            scroll={{ x: "max-content" }}
          />
        ) : (
          renderCardView(filteredApprovals)
        )
      )}

      {/* ── Action Modal ─────────────────────────── */}
      <Modal
        title={actionType === "approve" ? "Approve Request" : "Reject Request"}
        open={actionModalOpen}
        onCancel={() => {
          setActionModalOpen(false);
          setSelectedRecord(null);
          setRemarks("");
        }}
        onOk={handleSubmitAction}
        okText={actionType === "approve" ? "Approve" : "Reject"}
        okButtonProps={{ danger: actionType === "reject" }}
      >
        {selectedRecord && (
          <>
            <Descriptions column={1} bordered size="small" style={{ marginBottom: 16 }}>
              <Descriptions.Item label="Employee">{selectedRecord.empName}</Descriptions.Item>
              <Descriptions.Item label="Type">
                <Tag color={selectedRecord.permType === "PERMISSION" ? "blue" : "purple"}>
                  {selectedRecord.permType}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label="Date">{dayjs(selectedRecord.permDate).format("DD MMM YYYY")}</Descriptions.Item>
              <Descriptions.Item label="Time">{selectedRecord.fromTime} - {selectedRecord.toTime}</Descriptions.Item>
              <Descriptions.Item label="Duration">{selectedRecord.durationFormatted}</Descriptions.Item>
              <Descriptions.Item label="Reason">{selectedRecord.reason}</Descriptions.Item>
            </Descriptions>

            <div style={{ marginTop: 16 }}>
              <Text strong>Comments:</Text>
              <TextArea
                rows={3}
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Enter your comments (optional)"
                style={{ marginTop: 8 }}
                maxLength={500}
                showCount
              />
            </div>
          </>
        )}
      </Modal>
    </div>
  );
};

export default PermissionApprovals;

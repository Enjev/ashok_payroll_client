import React, { useEffect, useState } from "react";
import dayjs from "dayjs";
import {
  Table,
  Button,
  Card,
  Spin,
  Row,
  Col,
  Typography,
  Breadcrumb,
  Flex,
  Tag,
  Input,
  Select,
  Space,
  Tooltip,
  Popconfirm,
  Badge,
  Grid,
} from "antd";
import {
  HomeOutlined,
  CalendarOutlined,
  SearchOutlined,
  ReloadOutlined,
  EyeOutlined,
  EditOutlined,
  SyncOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  FileExcelOutlined,
  CalculatorOutlined,
  ClockCircleOutlined,
  DeleteOutlined,
  UndoOutlined,
  ArrowLeftOutlined,
} from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import { useNavigate } from "react-router-dom";
import { leaveService, superAdmin } from "../../../services/api.services";
import toastService from "../../../utils/toastService";
import { usePageTitle } from "../../../hooks/usePageTitle";
import ViewEarnedLeaveHistoryModal from "./Dialog/ViewEarnedLeaveHistoryModal";
import EditEarnedLeaveModal from "./Dialog/EditEarnedLeaveModal";
import "./EarnedLeave.css";

const { Title, Text } = Typography;
const { Option } = Select;

interface EarnedLeaveRow {
  id: number;
  empNo: string;
  empName: string;
  email?: string;
  phone?: string;
  department?: string;
  designation?: string;
  branch?: string;
  dateOfJoining?: string;
  category: string;
  totalWorkingDays: number;
  remainingDays: number;
  openingRemainingDays: number;
  calendarYearWorkingDays: number;
  eligibleMonthsCount: number;
  elDays: number;
  elAvailableDays: number;
  elTakenDays: number;
  elPaidDays: number;
  elBalanceDays: number;
  salaryRate: number;
  elPaidAmount: number;
  isEligible: boolean;
  isManuallyEdited: boolean;
  isPaid?: boolean;
  calculationDate?: string;
  remarks: string;
}

const EarnedLeave: React.FC = () => {
  usePageTitle("Earned Leave (EL) Calculation");
  const navigate = useNavigate();
  const screens = Grid.useBreakpoint();
  const isMobile = !screens.md;

  const currentYear = new Date().getFullYear();
  const [selectedYear, setSelectedYear] = useState<number>(currentYear);

  const [loading, setLoading] = useState<boolean>(false);
  const [syncing, setSyncing] = useState<boolean>(false);
  const [calculating, setCalculating] = useState<boolean>(false);
  const [resetting, setResetting] = useState<boolean>(false);
  const [records, setRecords] = useState<EarnedLeaveRow[]>([]);
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);

  // Filters
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [selectedBranch, setSelectedBranch] = useState<number | undefined>(undefined);
  const [selectedDept, setSelectedDept] = useState<number | undefined>(undefined);
  const [selectedEligibility, setSelectedEligibility] = useState<string | undefined>(undefined);

  // Lookups
  const [branches, setBranches] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);

  // Pagination
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0,
  });

  // Modals
  const [viewModalOpen, setViewModalOpen] = useState(false);
  const [selectedEmpNo, setSelectedEmpNo] = useState<string | null>(null);

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editRecord, setEditRecord] = useState<any | null>(null);

  useEffect(() => {
    loadLookups();
  }, []);

  useEffect(() => {
    setSelectedRowKeys([]);
    fetchEarnedLeaves(1, pagination.pageSize);
  }, [selectedYear]);

  const loadLookups = async () => {
    try {
      const [branchRes, deptRes] = await Promise.all([
        superAdmin.getActiveBranches(),
        superAdmin.getCommonLookups("DEPT"),
      ]);
      if (branchRes?.data && Array.isArray(branchRes.data)) {
        setBranches(branchRes.data);
      } else if (Array.isArray(branchRes)) {
        setBranches(branchRes);
      }

      if (deptRes?.data && Array.isArray(deptRes.data)) {
        setDepartments(deptRes.data);
      } else if (Array.isArray(deptRes)) {
        setDepartments(deptRes);
      }
    } catch (err) {
      console.error("Error loading lookups:", err);
    }
  };

  const fetchEarnedLeaves = async (page: number = 1, size: number = 10) => {
    setLoading(true);
    try {
      const params: any = {
        year: selectedYear,
        searchTerm: searchTerm.trim() || undefined,
        branchId: selectedBranch,
        departmentId: selectedDept,
        eligibilityStatus: selectedEligibility,
        page: page - 1,
        size,
      };

      const res = await leaveService.getEarnedLeaves(params);
      if (res?.status && res.data) {
        const list = res.data.content || [];
        setRecords(list);
        setPagination({
          current: (res.data.currentPage || 0) + 1,
          pageSize: res.data.pageSize || size,
          total: res.data.totalElements || 0,
        });
      } else {
        setRecords([]);
        setPagination({ current: 1, pageSize: size, total: 0 });
      }
    } catch (error: any) {
      toastService.error(error?.message || "Failed to load Earned Leave records");
      setRecords([]);
    } finally {
      setLoading(false);
    }
  };

  const handleSyncYear = async () => {
    setSyncing(true);
    try {
      const res = await leaveService.syncEarnedLeaves(selectedYear);
      if (res?.status || res?.data) {
        toastService.success(res?.message || `Successfully synced Earned Leave for year ${selectedYear}`);
        setSelectedRowKeys([]);
        fetchEarnedLeaves(1, pagination.pageSize);
      } else {
        toastService.error(res?.message || "Sync failed");
      }
    } catch (error: any) {
      toastService.error(error?.message || "Failed to sync Earned Leave records");
    } finally {
      setSyncing(false);
    }
  };

  const handleCalculatePayout = async () => {
    if (selectedRowKeys.length === 0) {
      toastService.warning("Please select at least one employee to calculate EL");
      return;
    }

    setCalculating(true);
    try {
      const selectedEmpNos = records
        .filter((r) => selectedRowKeys.includes(r.id))
        .map((r) => r.empNo);

      const res = await leaveService.calculateEarnedLeavePayout({
        calculationYear: selectedYear,
        empNos: selectedEmpNos,
      });

      if (res?.status || res?.data) {
        toastService.success(
          res?.message || `Successfully calculated EL for ${selectedEmpNos.length} employee(s)`
        );
        fetchEarnedLeaves(pagination.current, pagination.pageSize);
        setSelectedRowKeys([]);
      } else {
        toastService.error(res?.message || "Calculation failed");
      }
    } catch (error: any) {
      toastService.error(error?.message || "Failed to calculate Earned Leave");
    } finally {
      setCalculating(false);
    }
  };

  const handleResetPayout = async (targetEmpNos?: string[]) => {
    const empNosToReset =
      targetEmpNos && targetEmpNos.length > 0
        ? targetEmpNos
        : records.filter((r) => selectedRowKeys.includes(r.id)).map((r) => r.empNo);

    if (empNosToReset.length === 0) {
      toastService.warning("Please select at least one employee to reset");
      return;
    }

    setResetting(true);
    try {
      const res = await leaveService.resetEarnedLeavePayout({
        calculationYear: selectedYear,
        empNos: empNosToReset,
      });

      if (res?.status || res?.data !== undefined) {
        toastService.success(
          res?.message || `Successfully reset EL calculation for ${empNosToReset.length} employee(s)`
        );
        fetchEarnedLeaves(pagination.current, pagination.pageSize);
        setSelectedRowKeys((prev) =>
          prev.filter((id) => !records.some((r) => r.id === id && empNosToReset.includes(r.empNo)))
        );
      } else {
        toastService.error(res?.message || "Reset failed");
      }
    } catch (error: any) {
      toastService.error(error?.message || "Failed to reset Earned Leave");
    } finally {
      setResetting(false);
    }
  };

  const handleSearch = () => {
    setSelectedRowKeys([]);
    fetchEarnedLeaves(1, pagination.pageSize);
  };

  const handleResetFilters = () => {
    setSearchTerm("");
    setSelectedBranch(undefined);
    setSelectedDept(undefined);
    setSelectedEligibility(undefined);
    setSelectedRowKeys([]);
    setTimeout(() => {
      fetchEarnedLeaves(1, pagination.pageSize);
    }, 50);
  };

  const handleView = (record: EarnedLeaveRow) => {
    setSelectedEmpNo(record.empNo);
    setViewModalOpen(true);
  };

  const handleEdit = (record: EarnedLeaveRow) => {
    setEditRecord(record);
    setEditModalOpen(true);
  };
  const columns: ColumnsType<EarnedLeaveRow> = [
    {
      title: "Emp ID",
      dataIndex: "empNo",
      key: "empNo",
      width: 90,
      fixed: "left",
      render: (text) => (
        <span style={{ fontWeight: 600, color: "#0284c7" }}>
          {text}
        </span>
      ),
    },
    {
      title: "Employee Name",
      dataIndex: "empName",
      key: "empName",
      width: 170,
      fixed: "left",
      render: (text, record) => (
        <div>
          <div style={{ fontWeight: 500, color: "#0f172a" }}>{text}</div>
          {record.isManuallyEdited && (
            <Tag color="orange" style={{ fontSize: 10, padding: "0 4px", marginTop: 2 }}>
              Edited
            </Tag>
          )}
        </div>
      ),
    },
    {
      title: "Date of Joining",
      dataIndex: "dateOfJoining",
      key: "dateOfJoining",
      width: 140,
      render: (val) => (
        <span style={{ color: "#475569", fontSize: 13 }}>
          {val ? (dayjs(val).isValid() ? dayjs(val).format("DD MMM YYYY") : val) : "-"}
        </span>
      ),
    },
    {
      title: (
        <Tooltip title="Calculated from Present + On Duty + Holiday + Working + Half Day">
          <span style={{ cursor: "help" }}>Total Working Days</span>
        </Tooltip>
      ),
      dataIndex: "totalWorkingDays",
      key: "totalWorkingDays",
      width: 140,
      align: "center",
      render: (val, record) => (
        <div>
          <span style={{ fontWeight: 700, fontSize: 13, color: record.isEligible ? "#059669" : "#d97706" }}>
            {Number(val).toFixed(1)}
          </span>
          <div>
            {record.isEligible ? (
              <Tag color="success" style={{ fontSize: 10, margin: 0 }}>
                ≥ 240 Days
              </Tag>
            ) : (
              <Tag color="warning" style={{ fontSize: 10, margin: 0 }}>
                &lt; 240 Days
              </Tag>
            )}
          </div>
        </div>
      ),
    },
    {
      title: "Remaining Days",
      dataIndex: "remainingDays",
      key: "remainingDays",
      width: 120,
      align: "center",
      render: (val) => (
        <span style={{ fontWeight: 600, color: "#475569" }}>
          {Number(val || 0).toFixed(1)}
        </span>
      ),
    },
    {
      title: "Calendar Year Working Days",
      dataIndex: "calendarYearWorkingDays",
      key: "calendarYearWorkingDays",
      width: 160,
      align: "center",
      render: (val, record) => (
        <div>
          <span style={{ fontWeight: 600, color: "#2563eb" }}>
            {Number(val || 0).toFixed(1)}
          </span>
          <div style={{ fontSize: 11, color: "#64748b" }}>
            ({record.eligibleMonthsCount || 0} eligible mos)
          </div>
        </div>
      ),
    },
    {
      title: "EL Days",
      dataIndex: "elDays",
      key: "elDays",
      width: 100,
      align: "center",
      render: (val) => (
        <span style={{ fontWeight: 700, fontSize: 14, color: "#9333ea" }}>
          {Number(val || 0)}
        </span>
      ),
    },
    {
      title: "EL Avail",
      dataIndex: "elAvailableDays",
      key: "elAvailableDays",
      width: 130,
      align: "center",
      render: (val) => (
        <span style={{ fontWeight: 600, color: "#059669" }}>
          {Number(val || 0)}
        </span>
      ),
    },
    {
      title: "EL Balance Days",
      dataIndex: "elBalanceDays",
      key: "elBalanceDays",
      width: 120,
      align: "center",
      render: (val) => (
        <span style={{ fontWeight: 600, color: "#0284c7" }}>
          {Number(val || 0)}
        </span>
      ),
    },
    {
      title: "Present Salary Data",
      dataIndex: "salaryRate",
      key: "salaryRate",
      width: 130,
      align: "right",
      render: (val, record) => (
        <div>
          <div style={{ fontWeight: 600, color: "#0f172a" }}>
            ₹{Number(val || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
          </div>
          <div style={{ fontSize: 10, color: "#64748b" }}>
            {record.category?.toUpperCase()?.includes("STAFF") ? "30% Staff" : "Worker Rate"}
          </div>
        </div>
      ),
    },
    {
      title: "EL Paid Amount",
      dataIndex: "elPaidAmount",
      key: "elPaidAmount",
      width: 140,
      align: "right",
      render: (val, record) => (
        <div>
          <span style={{ fontWeight: 700, fontSize: 13, color: record.isPaid ? "#059669" : "#ea580c" }}>
            ₹{Number(val || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
          </span>
          {record.isPaid && (
            <div style={{ fontSize: 10, color: "#059669", fontWeight: 500 }}>
              Calculated
            </div>
          )}
        </div>
      ),
    },
    {
      title: "Status",
      dataIndex: "isPaid",
      key: "isPaid",
      width: 130,
      align: "center",
      render: (isPaid: boolean, record: EarnedLeaveRow) => (
        <div>
          {isPaid ? (
            <Tooltip
              title={
                record.calculationDate
                  ? `Calculated on: ${dayjs(record.calculationDate).format("DD MMM YYYY, hh:mm A")}`
                  : "Calculated"
              }
            >
              <Tag color="success" icon={<CheckCircleOutlined />} style={{ padding: "2px 8px", fontWeight: 500 }}>
                Calculated
              </Tag>
            </Tooltip>
          ) : (
            <Tag color="default" icon={<ClockCircleOutlined />} style={{ padding: "2px 8px" }}>
              Pending
            </Tag>
          )}
        </div>
      ),
    },
    {
      title: "Actions",
      key: "actions",
      fixed: "right",
      width: 140,
      align: "center",
      render: (_, record) => (
        <Space size={4}>
          <Tooltip title="View Month-wise History">
            <Button
              type="text"
              size="small"
              icon={<EyeOutlined style={{ color: "#2563eb", fontSize: 16 }} />}
              onClick={() => handleView(record)}
            />
          </Tooltip>
          <Tooltip title="Edit Calculation">
            <Button
              type="text"
              size="small"
              icon={<EditOutlined style={{ color: "#d97706", fontSize: 16 }} />}
              onClick={() => handleEdit(record)}
            />
          </Tooltip>
          {record.isPaid && (
            <Popconfirm
              title="Reset Calculation"
              description={`Reset EL calculation for ${record.empName}? Paid amount will be set to ₹0.00.`}
              onConfirm={() => handleResetPayout([record.empNo])}
              okText="Reset"
              cancelText="Cancel"
              okButtonProps={{ danger: true }}
            >
              <Tooltip title="Reset Calculation (Set amount to ₹0)">
                <Button
                  type="text"
                  size="small"
                  icon={<ReloadOutlined style={{ color: "#dc2626", fontSize: 14 }} />}
                />
              </Tooltip>
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  return (
    <div className="earned-leave-container">
      {/* Header Row */}
      <Row gutter={[16, 16]} align="middle" style={{ marginBottom: 24 }}>
        <Col xs={24}>
          {isMobile ? (
            <Flex vertical gap="middle">
              <Flex justify="space-between" align="center" wrap="wrap" gap="small">
                <span
                  onClick={() => navigate(-1)}
                  className="shift-back-link"
                >
                  <ArrowLeftOutlined /> Back
                </span>
                <Space size="middle" wrap>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, background: "#ffffff", padding: "4px 8px", borderRadius: 8, border: "1px solid #cbd5e1" }}>
                    <Text strong style={{ color: "#334155", fontSize: 12 }}>Year:</Text>
                    <Select
                      value={selectedYear}
                      onChange={(yr) => {
                        setSelectedYear(yr);
                        setSelectedRowKeys([]);
                      }}
                      style={{ width: 90 }}
                      size="small"
                    >
                      {[2024, 2025, 2026, 2027, 2028, 2029].map((yr) => (
                        <Option key={yr} value={yr}>
                          {yr}
                        </Option>
                      ))}
                    </Select>
                  </div>
                  <Button
                    type="primary"
                    icon={<SyncOutlined spin={syncing} />}
                    loading={syncing}
                    onClick={handleSyncYear}
                    size="small"
                    style={{ background: "#2563eb" }}
                  >
                    Sync
                  </Button>
                </Space>
              </Flex>
              <div>
                                <Title level={3} style={{ margin: 0 }}>
                  Earned Leave (EL) Calculation
                </Title>
                <Breadcrumb
                  style={{ marginTop: 4 }}
                  items={[
                    { title: <HomeOutlined />, onClick: () => navigate("/") },
                    { title: "Leave", onClick: () => navigate("/leave/calendar") },
                    { title: "Earned Leave Calculation" },
                  ]}
                />
              </div>
            </Flex>
          ) : (
            <Flex justify="space-between" align="center" wrap="wrap" gap="middle">
              <Flex align="center" gap="large">
                <span
                  onClick={() => navigate(-1)}
                  className="shift-back-link-desktop"
                >
                  <ArrowLeftOutlined /> Back
                </span>
                <div>
                  <Title level={2} style={{ margin: 0 }}>
                    Earned Leave (EL) Calculation
                  </Title>
                  <Breadcrumb
                    style={{ marginTop: 4 }}
                    items={[
                      { title: <HomeOutlined />, onClick: () => navigate("/") },
                      { title: "Leave", onClick: () => navigate("/leave/calendar") },
                      { title: "Earned Leave Calculation" },
                    ]}
                  />
                </div>
              </Flex>
              <Space size="middle">
                {/* Year Filter */}
                <div style={{ display: "flex", alignItems: "center", gap: 8, background: "#ffffff", padding: "6px 12px", borderRadius: 8, border: "1px solid #cbd5e1" }}>
                  <Text strong style={{ color: "#334155" }}>Calculation Year:</Text>
                  <Select
                    value={selectedYear}
                    onChange={(yr) => {
                      setSelectedYear(yr);
                      setSelectedRowKeys([]);
                    }}
                    style={{ width: 110 }}
                    size="middle"
                  >
                    {[2024, 2025, 2026, 2027, 2028, 2029].map((yr) => (
                      <Option key={yr} value={yr}>
                        {yr}
                      </Option>
                    ))}
                  </Select>
                </div>

                <Button
                  type="primary"
                  icon={<SyncOutlined spin={syncing} />}
                  loading={syncing}
                  onClick={handleSyncYear}
                  style={{ background: "#2563eb" }}
                >
                  Sync / Recalculate {selectedYear}
                </Button>
              </Space>
            </Flex>
          )}
        </Col>
      </Row>

      {/* Filter Bar */}
      <Card className="filter-card">
        <Row gutter={[16, 16]} align="middle">
          <Col xs={24} sm={12} md={7}>
            <Input
              placeholder="Search by Employee ID or Name"
              prefix={<SearchOutlined style={{ color: "#94a3b8" }} />}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onPressEnter={handleSearch}
              allowClear
            />
          </Col>
          <Col xs={12} sm={6} md={5}>
            <Select
              placeholder="All Branches"
              value={selectedBranch}
              onChange={setSelectedBranch}
              allowClear
              style={{ width: "100%" }}
            >
              {branches.map((b) => (
                <Option key={b.branchId || b.id} value={b.branchId || b.id}>
                  {b.branchName || b.name}
                </Option>
              ))}
            </Select>
          </Col>
          <Col xs={12} sm={6} md={5}>
            <Select
              placeholder="All Departments"
              value={selectedDept}
              onChange={setSelectedDept}
              allowClear
              style={{ width: "100%" }}
            >
              {departments.map((d) => (
                <Option key={d.lookupId || d.id} value={d.lookupId || d.id}>
                  {d.lookupValue || d.name}
                </Option>
              ))}
            </Select>
          </Col>
          <Col xs={12} sm={6} md={4}>
            <Select
              placeholder="Eligibility (240 Days)"
              value={selectedEligibility}
              onChange={setSelectedEligibility}
              allowClear
              style={{ width: "100%" }}
            >
              <Option value="ELIGIBLE">Eligible (≥ 240)</Option>
              <Option value="INELIGIBLE">Ineligible (&lt; 240)</Option>
            </Select>
          </Col>
          <Col xs={24} sm={12} md={3}>
            <Space>
              <Button type="primary" icon={<SearchOutlined />} onClick={handleSearch}>
                Search
              </Button>
              <Button icon={<ReloadOutlined />} onClick={handleResetFilters}>
                Reset
              </Button>
            </Space>
          </Col>
        </Row>
      </Card>

      {/* Main Table */}
      <Card className="el-table-card">
        {/* Table Card Toolbar with Calculate & Reset at the top-right corner */}
        <div className="el-table-card-toolbar">
          <Flex align="center" gap="middle">
            <Text strong style={{ fontSize: 15, color: "#0f172a" }}>
              Employee EL Calculations ({selectedYear})
            </Text>
            {selectedRowKeys.length > 0 && (
              <Flex align="center" gap="small">
                <Tag color="blue" style={{ borderRadius: 12, padding: "2px 10px", margin: 0, fontWeight: 500 }}>
                  {selectedRowKeys.length} employee(s) selected
                </Tag>
                <Button type="link" size="small" onClick={() => setSelectedRowKeys([])} style={{ padding: 0 }}>
                  Clear
                </Button>
              </Flex>
            )}
          </Flex>

          <Space size="middle">
            {/* Reset / Delete Calculation Button */}
            <Popconfirm
              title="Reset EL Calculation"
              description={`Are you sure you want to reset EL calculation for ${selectedRowKeys.length} selected employee(s)? Paid amount will be set to ₹0.00.`}
              onConfirm={() => handleResetPayout()}
              okText="Yes, Reset"
              cancelText="Cancel"
              okButtonProps={{ danger: true }}
              disabled={selectedRowKeys.length === 0 || resetting}
            >
              <Button
                danger
                icon={<DeleteOutlined />}
                loading={resetting}
                disabled={selectedRowKeys.length === 0 || resetting}
              >
                Reset Calculation {selectedRowKeys.length > 0 ? `(${selectedRowKeys.length})` : ""}
              </Button>
            </Popconfirm>

            {/* Calculate Button positioned at the top-right corner */}
            <Button
              type="primary"
              icon={<CalculatorOutlined />}
              loading={calculating}
              disabled={selectedRowKeys.length === 0 || calculating}
              onClick={handleCalculatePayout}
              style={{
                background: selectedRowKeys.length > 0 ? "#16a34a" : undefined,
                borderColor: selectedRowKeys.length > 0 ? "#16a34a" : undefined,
                fontWeight: 600,
              }}
            >
              Calculate {selectedRowKeys.length > 0 ? `(${selectedRowKeys.length})` : ""}
            </Button>
          </Space>
        </div>

        <Table
          className="el-table"
          rowKey="id"
          rowSelection={{
            selectedRowKeys,
            onChange: (keys: React.Key[]) => {
              setSelectedRowKeys(keys);
            },
            selections: [
              Table.SELECTION_ALL,
              Table.SELECTION_INVERT,
              Table.SELECTION_NONE,
            ],
          }}
          columns={columns}
          dataSource={records}
          loading={loading}
          pagination={{
            current: pagination.current,
            pageSize: pagination.pageSize,
            total: pagination.total,
            showSizeChanger: true,
            pageSizeOptions: ["10", "20", "50", "100"],
            showTotal: (total, range) =>
              `${range[0]}-${range[1]} of ${total} employees (${selectedYear}) ${
                selectedRowKeys.length > 0 ? `• ${selectedRowKeys.length} selected` : ""
              }`,
            onChange: (page, pageSize) => fetchEarnedLeaves(page, pageSize),
          }}
          scroll={{ x: 1650 }}
        />
      </Card>

      {/* View History Modal */}
      <ViewEarnedLeaveHistoryModal
        open={viewModalOpen}
        empNo={selectedEmpNo}
        initialYear={selectedYear}
        onCancel={() => {
          setViewModalOpen(false);
          setSelectedEmpNo(null);
        }}
      />

      {/* Edit Modal */}
      <EditEarnedLeaveModal
        open={editModalOpen}
        record={editRecord}
        onCancel={() => {
          setEditModalOpen(false);
          setEditRecord(null);
        }}
        onSuccess={() => fetchEarnedLeaves(pagination.current, pagination.pageSize)}
      />
    </div>
  );
};

export default EarnedLeave;

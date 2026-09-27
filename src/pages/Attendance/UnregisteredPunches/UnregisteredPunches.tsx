import React, { useState, useEffect, useCallback } from "react";
import {
  Row,
  Col,
  Card,
  Typography,
  Table,
  Button,
  Tag,
  Space,
  Input,
  Select,
  Tabs,
  Modal,
  Form,
  Breadcrumb,
  Tooltip,
  Badge,
  Alert,
  Statistic,
  Grid,
  Flex,
} from "antd";
import {
  SafetyCertificateOutlined,
  SyncOutlined,
  SearchOutlined,
  UserSwitchOutlined,
  DeleteOutlined,
  CheckCircleOutlined,
  ExclamationCircleOutlined,
  HomeOutlined,
  ClockCircleOutlined,
  TeamOutlined,
  SendOutlined,
  ReloadOutlined,
  ArrowLeftOutlined,
} from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import dayjs from "dayjs";
import { attendanceService, api } from "../../../services/api.services";
import toastService from "../../../utils/toastService";
import { usePermissions } from "../../../hooks/usePermission";
import { ENTITY, OP, perm } from "../../../constants/permissions";
import "./UnregisteredPunches.css";
import { useNavigate } from "react-router-dom";

const { Title, Text, Paragraph } = Typography;
const { useBreakpoint } = Grid;

interface UnregisteredSummary {
  employeeCode: string;
  pendingPunchCount: number;
  earliestPunchTime: string;
  latestPunchTime: string;
  employeeExistsInMaster: boolean;
  matchedEmployeeName?: string;
  matchedEmpNo?: string;
}

interface StagedPunch {
  id: number;
  employeeCode: string;
  deviceSerial: string;
  deviceId: string;
  punchTime: string;
  punchDirection: string;
  punchType: string;
  punchSource: string;
  status: "PENDING" | "RESOLVED" | "IGNORED";
  resolvedEmpNo?: string;
  resolvedEmployeeName?: string;
  resolvedAt?: string;
  resolvedBy?: string;
  notes?: string;
  createdAt: string;
}

const UnregisteredPunches: React.FC = () => {
  const navigate = useNavigate();
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  const { hasAnyPermission } = usePermissions();
  // All map / ignore / reconcile actions mutate staged punches -> UNREGISTERED_PUNCH:UPDATE
  // (ATTENDANCE:ADMIN kept as legacy fallback).
  const canModify = hasAnyPermission([
    perm(ENTITY.UNREGISTERED_PUNCH, OP.UPDATE),
    perm(ENTITY.ATTENDANCE, OP.ADMIN),
  ]);
  const [activeTab, setActiveTab] = useState<string>("summary");

  // Summary state
  const [summaryList, setSummaryList] = useState<UnregisteredSummary[]>([]);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [summarySearch, setSummarySearch] = useState("");

  // Ledger state
  const [punches, setPunches] = useState<StagedPunch[]>([]);
  const [punchLoading, setPunchLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>("PENDING");
  const [codeFilter, setCodeFilter] = useState<string>("");
  const [pagination, setPagination] = useState({ current: 1, pageSize: 20, total: 0 });

  // Reconciliation state
  const [reconcilingAll, setReconcilingAll] = useState(false);
  const [actionLoading, setActionLoading] = useState<Record<string, boolean>>({});

  // Mapping Modal
  const [mapModalVisible, setMapModalVisible] = useState(false);
  const [mappingSourceCode, setMappingSourceCode] = useState<string>("");
  const [mappingPunchId, setMappingPunchId] = useState<number | null>(null);
  const [mapForm] = Form.useForm();
  const [employeeOptions, setEmployeeOptions] = useState<{ value: string; label: string }[]>([]);
  const [searchEmpLoading, setSearchEmpLoading] = useState(false);

  // 1. Fetch Summary
  const fetchSummary = useCallback(async () => {
    setSummaryLoading(true);
    try {
      const res = await attendanceService.getUnregisteredSummary();
      if (res?.data) {
        setSummaryList(res.data);
      }
    } catch (err: any) {
      toastService.error(err?.message || "Failed to load unregistered employees summary");
    } finally {
      setSummaryLoading(false);
    }
  }, []);

  // 2. Fetch Staged Punches Ledger
  const fetchPunches = useCallback(
    async (page = 1, pageSize = 20) => {
      setPunchLoading(true);
      try {
        const res = await attendanceService.getUnregisteredPunches({
          status: statusFilter,
          employeeCode: codeFilter || undefined,
          page: page - 1,
          size: pageSize,
        });
        if (res?.data) {
          setPunches(res.data.content || []);
          setPagination({
            current: page,
            pageSize,
            total: res.data.totalElements || 0,
          });
        }
      } catch (err: any) {
        toastService.error(err?.message || "Failed to load staged punches");
      } finally {
        setPunchLoading(false);
      }
    },
    [statusFilter, codeFilter]
  );

  useEffect(() => {
    fetchSummary();
  }, [fetchSummary]);

  useEffect(() => {
    if (activeTab === "ledger") {
      fetchPunches(pagination.current, pagination.pageSize);
    }
  }, [activeTab, fetchPunches, pagination.current, pagination.pageSize]);

  // 3. Search employees for mapping modal
  const handleSearchEmployees = async (query: string) => {
    if (!query || query.length < 2) return;
    setSearchEmpLoading(true);
    try {
      const res = await api.get("employees", { params: { searchTerm: query, size: 10 } });
      const items = res?.data?.data?.content || res?.data?.content || [];
      setEmployeeOptions(
        items.map((emp: any) => ({
          value: emp.empNo,
          label: `${emp.empNo} - ${emp.firstName} ${emp.lastName || ""}`.trim(),
        }))
      );
    } catch (e: any) {
      toastService.error(e?.message || "Failed to search employees");
    } finally {
      setSearchEmpLoading(false);
    }
  };

  // 4. Reconcile All Matches
  const handleReconcileAll = async () => {
    setReconcilingAll(true);
    try {
      const res = await attendanceService.reconcileAllUnregistered();
      toastService.success(res?.message || "Reconciliation completed!");
      fetchSummary();
      if (activeTab === "ledger") fetchPunches(1, pagination.pageSize);
    } catch (err: any) {
      toastService.error(err?.message || "Reconciliation failed");
    } finally {
      setReconcilingAll(false);
    }
  };

  // 5. Reconcile Specific Employee Code
  const handleReconcileSingle = async (empNo: string) => {
    setActionLoading((prev) => ({ ...prev, [empNo]: true }));
    try {
      const res = await attendanceService.reconcileEmployeeUnregistered(empNo);
      toastService.success(res?.message || `Reconciled punches for ${empNo}`);
      fetchSummary();
      if (activeTab === "ledger") fetchPunches(pagination.current, pagination.pageSize);
    } catch (err: any) {
      toastService.error(err?.message || "Failed to reconcile employee punches");
    } finally {
      setActionLoading((prev) => ({ ...prev, [empNo]: false }));
    }
  };

  // 6. Open Map Modal
  const openMapModal = (code: string, punchId: number | null = null) => {
    setMappingSourceCode(code);
    setMappingPunchId(punchId);
    mapForm.resetFields();
    setMapModalVisible(true);
  };

  // 7. Submit Mapping
  const handleSaveMapping = async () => {
    try {
      const values = await mapForm.validateFields();
      if (mappingPunchId) {
        await attendanceService.mapSingleUnregisteredPunch(mappingPunchId, values.targetEmpNo, values.notes);
        toastService.success("Punch mapped successfully!");
      } else {
        await attendanceService.mapUnregisteredCode(mappingSourceCode, values.targetEmpNo, values.notes);
        toastService.success(`All punches for code '${mappingSourceCode}' mapped to ${values.targetEmpNo}!`);
      }
      setMapModalVisible(false);
      fetchSummary();
      if (activeTab === "ledger") fetchPunches(pagination.current, pagination.pageSize);
    } catch (err: any) {
      if (err?.errorFields) return;
      toastService.error(err?.message || "Failed to map punch");
    }
  };

  // 8. Ignore punch
  const handleIgnorePunch = (id: number) => {
    Modal.confirm({
      title: "Ignore Punch Record?",
      icon: <ExclamationCircleOutlined style={{ color: "#faad14" }} />,
      content: "This punch will be dismissed and excluded from attendance calculations.",
      okText: "Ignore Punch",
      okType: "danger",
      onOk: async () => {
        try {
          await attendanceService.ignoreUnregisteredPunch(id, "Manually ignored by admin");
          toastService.success("Punch marked as ignored");
          fetchPunches(pagination.current, pagination.pageSize);
        } catch (err: any) {
          toastService.error(err?.message || "Failed to ignore punch");
        }
      },
    });
  };

  // Compute KPI Metrics
  const totalPendingPunches = summaryList.reduce((acc, curr) => acc + curr.pendingPunchCount, 0);
  const totalUnregisteredCodes = summaryList.length;
  const readyToReconcileCount = summaryList.filter((s) => s.employeeExistsInMaster).length;

  const filteredSummary = summaryList.filter((item) =>
    item.employeeCode.toLowerCase().includes(summarySearch.toLowerCase()) ||
    (item.matchedEmployeeName && item.matchedEmployeeName.toLowerCase().includes(summarySearch.toLowerCase()))
  );

  // Columns for Summary Table
  const summaryColumns: ColumnsType<UnregisteredSummary> = [
    {
      title: "Biometric Employee Code",
      dataIndex: "employeeCode",
      key: "employeeCode",
      render: (code: string) => <span className="code-badge">{code}</span>,
    },
    {
      title: "Pending Punches",
      dataIndex: "pendingPunchCount",
      key: "pendingPunchCount",
      render: (count: number) => (
        <Badge
          count={count}
          overflowCount={999}
          style={{ backgroundColor: "#ea580c", fontSize: "12px", fontWeight: 600 }}
        />
      ),
      sorter: (a, b) => a.pendingPunchCount - b.pendingPunchCount,
    },
    {
      title: "Earliest Staged Punch",
      dataIndex: "earliestPunchTime",
      key: "earliestPunchTime",
      render: (time: string) => (time ? dayjs(time).format("DD MMM YYYY, hh:mm A") : "—"),
    },
    {
      title: "Latest Staged Punch",
      dataIndex: "latestPunchTime",
      key: "latestPunchTime",
      render: (time: string) => (time ? dayjs(time).format("DD MMM YYYY, hh:mm A") : "—"),
    },
    {
      title: "Enrollment & Match Status",
      key: "status",
      render: (_, record) => {
        if (record.employeeExistsInMaster) {
          return (
            <Tag color="success" icon={<CheckCircleOutlined />} style={{ padding: "4px 8px", borderRadius: "6px" }}>
              Enrolled: <strong>{record.matchedEmployeeName}</strong> ({record.matchedEmpNo})
            </Tag>
          );
        }
        return (
          <Tag color="warning" icon={<ClockCircleOutlined />} style={{ padding: "4px 8px", borderRadius: "6px" }}>
            Awaiting Payroll Enrollment
          </Tag>
        );
      },
    },
    {
      title: "Action",
      key: "action",
      render: (_, record) => {
        if (!canModify) return null;
        if (record.employeeExistsInMaster && record.matchedEmpNo) {
          return (
            <Button
              type="primary"
              size="small"
              icon={<SyncOutlined spin={actionLoading[record.matchedEmpNo]} />}
              loading={actionLoading[record.matchedEmpNo]}
              onClick={() => handleReconcileSingle(record.matchedEmpNo!)}
              style={{ backgroundColor: "#2563eb", borderColor: "#2563eb", color: "#ffffff" }}
            >
              Reconcile Punches
            </Button>
          );
        }
        return (
          <Button
            size="small"
            icon={<UserSwitchOutlined />}
            onClick={() => openMapModal(record.employeeCode)}
          >
            Map to Employee
          </Button>
        );
      },
    },
  ];

  // Columns for Ledger Table
  const ledgerColumns: ColumnsType<StagedPunch> = [
    {
      title: "ID",
      dataIndex: "id",
      key: "id",
      width: 70,
    },
    {
      title: "Biometric Code",
      dataIndex: "employeeCode",
      key: "employeeCode",
      render: (code: string) => <span className="code-badge">{code}</span>,
    },
    {
      title: "Punch Time",
      dataIndex: "punchTime",
      key: "punchTime",
      render: (t: string) => (t ? dayjs(t).format("DD MMM YYYY, hh:mm:ss A") : "—"),
      sorter: true,
    },
    {
      title: "Direction",
      dataIndex: "punchDirection",
      key: "punchDirection",
      render: (dir: string) => (
        <span className={dir === "IN" ? "punch-in-badge" : "punch-out-badge"} style={{ padding: "3px 8px" }}>
          {dir}
        </span>
      ),
    },
    {
      title: "Device",
      dataIndex: "deviceSerial",
      key: "deviceSerial",
      render: (serial: string, r) => (
        <div>
          <Text strong style={{ fontSize: "12px" }}>{serial || "—"}</Text>
          <div style={{ color: "#8c8c8c", fontSize: "11px" }}>{r.deviceId}</div>
        </div>
      ),
    },
    {
      title: "Status",
      dataIndex: "status",
      key: "status",
      render: (s: string) => {
        if (s === "RESOLVED") return <Tag color="success">RESOLVED</Tag>;
        if (s === "IGNORED") return <Tag color="default">IGNORED</Tag>;
        return <Tag color="warning">PENDING</Tag>;
      },
    },
    {
      title: "Resolution Details",
      key: "resolution",
      render: (_, r) => {
        if (r.status === "RESOLVED") {
          return (
            <div>
              <Text strong style={{ color: "#16a34a" }}>
                {r.resolvedEmployeeName || r.resolvedEmpNo}
              </Text>
              <div style={{ color: "#8c8c8c", fontSize: "11px" }}>
                By: {r.resolvedBy} on {dayjs(r.resolvedAt).format("DD/MM/YY hh:mm A")}
              </div>
            </div>
          );
        }
        if (r.status === "IGNORED") {
          return <Text type="secondary" italic>{r.notes || "Dismissed"}</Text>;
        }
        return <Text type="secondary">—</Text>;
      },
    },
    {
      title: "Action",
      key: "action",
      render: (_, r) => {
        if (r.status !== "PENDING" || !canModify) return null;
        return (
          <Space>
            <Tooltip title="Map this punch to an employee">
              <Button
                size="small"
                icon={<UserSwitchOutlined />}
                onClick={() => openMapModal(r.employeeCode, r.id)}
              />
            </Tooltip>
            <Tooltip title="Ignore / dismiss this punch">
              <Button
                size="small"
                danger
                icon={<DeleteOutlined />}
                onClick={() => handleIgnorePunch(r.id)}
              />
            </Tooltip>
          </Space>
        );
      },
    },
  ];

  return (
    <div className="unregistered-punches-container">
      {/* Header */}
      <Row gutter={[16, 16]} align="middle" style={{ marginBottom: 24 }}>
        <Col span={24}>
          {isMobile ? (
            <Flex vertical gap="middle">
              <Flex justify="space-between" align="center">
                <span
                  onClick={() => navigate(-1)}
                  style={{ cursor: "pointer", color: "black", display: "flex", alignItems: "center", gap: "8px", fontSize: "16px", fontWeight: 500 }}
                >
                  <ArrowLeftOutlined /> Back
                </span>
                <Space>
                  <Button size="small" icon={<ReloadOutlined />} onClick={() => { fetchSummary(); if (activeTab === "ledger") fetchPunches(1, pagination.pageSize); }}>
                    Refresh
                  </Button>
                </Space>
              </Flex>
              <div>
                                <Title level={3} style={{ margin: 0 }}>
                  Unregistered Employee Punches
                </Title>
                <Breadcrumb
                  style={{ marginTop: 4 }}
                  items={[
                    { title: <HomeOutlined />, onClick: () => navigate("/") },
                    { title: "Attendance", onClick: () => navigate("/attendance") },
                    { title: "Unregistered Punches" },
                  ]}
                />
              </div>
              <Flex justify="center">
                <Button
                  type="primary"
                  icon={<SendOutlined />}
                  loading={reconcilingAll}
                  disabled={readyToReconcileCount === 0 || !canModify}
                  onClick={handleReconcileAll}
                  style={{ backgroundColor: "#2563eb", borderColor: "#2563eb", color: "#ffffff" }}
                  size="small"
                >
                  Reconcile All Matches ({readyToReconcileCount})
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
                    Unregistered Employee Punches
                  </Title>
                  <Breadcrumb
                    style={{ marginTop: 4 }}
                    items={[
                      { title: <HomeOutlined />, onClick: () => navigate("/") },
                      { title: "Website Settings", onClick: () => navigate("/superadmin/website-settings") },
                      { title: "Unregistered Punches" },
                    ]}
                  />
                </div>
              </Flex>
              <Space>
                <Button icon={<ReloadOutlined />} onClick={() => { fetchSummary(); if (activeTab === "ledger") fetchPunches(1, pagination.pageSize); }}>
                  Refresh
                </Button>
                <Button
                  type="primary"
                  icon={<SendOutlined />}
                  loading={reconcilingAll}
                  disabled={readyToReconcileCount === 0 || !canModify}
                  onClick={handleReconcileAll}
                  style={{ backgroundColor: "#2563eb", borderColor: "#2563eb", color: "#ffffff" }}
                >
                  Reconcile All Matches ({readyToReconcileCount})
                </Button>
              </Space>
            </Flex>
          )}
        </Col>
      </Row>

      {/* Info Banner */}
      <Alert
        message="Biometric Punch Safety Staging"
        description="Punches from new or unenrolled employees are safely captured in this staging ledger rather than being rejected. When an employee is registered in payroll, their historical punches will automatically be matched and processed into daily attendance."
        type="info"
        showIcon
        icon={<SafetyCertificateOutlined />}
        style={{ marginBottom: 20, borderRadius: 8 }}
      />

      {/* KPI Cards */}
      <Row gutter={[16, 16]} style={{ marginBottom: 20 }}>
        <Col xs={24} sm={8}>
          <Card className="unregistered-stats-card">
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <div className="stat-icon-wrapper stat-icon-warning">
                <ClockCircleOutlined />
              </div>
              <Statistic title="Total Staged Punches" value={totalPendingPunches} />
            </div>
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card className="unregistered-stats-card">
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <div className="stat-icon-wrapper stat-icon-info">
                <TeamOutlined />
              </div>
              <Statistic title="Unregistered Employee Codes" value={totalUnregisteredCodes} />
            </div>
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card className="unregistered-stats-card">
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <div className="stat-icon-wrapper stat-icon-success">
                <CheckCircleOutlined />
              </div>
              <Statistic
                title="Enrolled & Ready to Match"
                value={readyToReconcileCount}
                valueStyle={{ color: "#16a34a" }}
              />
            </div>
          </Card>
        </Col>
      </Row>

      {/* Tabs */}
      <Card className="table-card">
        <Tabs
          activeKey={activeTab}
          onChange={setActiveTab}
          tabBarStyle={{ marginBottom: 20 }}
          items={[
            {
              key: "summary",
              label: (
                <span>
                  <TeamOutlined /> Grouped by Employee Code ({summaryList.length})
                </span>
              ),
              children: (
                <div style={{ paddingTop: 4 }}>
                  <Row justify="space-between" align="middle" style={{ marginBottom: 16 }}>
                    <Col xs={24} sm={8}>
                      <Input
                        placeholder="Search by biometric code or name..."
                        prefix={<SearchOutlined />}
                        value={summarySearch}
                        onChange={(e) => setSummarySearch(e.target.value)}
                        allowClear
                      />
                    </Col>
                  </Row>
                  <Table
                    columns={summaryColumns}
                    dataSource={filteredSummary}
                    rowKey="employeeCode"
                    loading={summaryLoading}
                    pagination={{ pageSize: 15 }}
                  />
                </div>
              ),
            },
            {
              key: "ledger",
              label: (
                <span>
                  <ClockCircleOutlined /> Detailed Punch Ledger
                </span>
              ),
              children: (
                <div style={{ paddingTop: 4 }}>
                  <Row gutter={[12, 12]} align="middle" style={{ marginBottom: 16 }}>
                    <Col xs={24} sm={6}>
                      <Select
                        value={statusFilter}
                        onChange={(val) => {
                          setStatusFilter(val);
                          setPagination((prev) => ({ ...prev, current: 1 }));
                        }}
                        style={{ width: "100%" }}
                        options={[
                          { label: "Status: Pending Only", value: "PENDING" },
                          { label: "Status: Resolved", value: "RESOLVED" },
                          { label: "Status: Ignored", value: "IGNORED" },
                          { label: "Status: All Punches", value: "ALL" },
                        ]}
                      />
                    </Col>
                    <Col xs={24} sm={6}>
                      <Input
                        placeholder="Filter by biometric code..."
                        prefix={<SearchOutlined />}
                        value={codeFilter}
                        onChange={(e) => setCodeFilter(e.target.value)}
                        onPressEnter={() => fetchPunches(1, pagination.pageSize)}
                        allowClear
                      />
                    </Col>
                    <Col>
                      <Button
                        type="primary"
                        onClick={() => fetchPunches(1, pagination.pageSize)}
                      >
                        Apply Filter
                      </Button>
                    </Col>
                  </Row>
                  <Table
                    columns={ledgerColumns}
                    dataSource={punches}
                    rowKey="id"
                    loading={punchLoading}
                    pagination={{
                      current: pagination.current,
                      pageSize: pagination.pageSize,
                      total: pagination.total,
                      showSizeChanger: true,
                      onChange: (page, size) => fetchPunches(page, size),
                    }}
                  />
                </div>
              ),
            },
          ]}
        />
      </Card>

      {/* Map to Employee Modal */}
      <Modal
        title={`Map Biometric Code '${mappingSourceCode}' to Payroll Employee`}
        open={mapModalVisible}
        onCancel={() => setMapModalVisible(false)}
        onOk={handleSaveMapping}
        okText="Map & Reconcile"
        destroyOnClose
      >
        <Paragraph type="secondary">
          Select an active payroll employee to link to biometric machine code <strong>{mappingSourceCode}</strong>. All historical pending punches for this code will be transferred and calculated.
        </Paragraph>
        <Form form={mapForm} layout="vertical">
          <Form.Item
            name="targetEmpNo"
            label="Target Employee"
            rules={[{ required: true, message: "Please select or type an employee number" }]}
          >
            <Select
              showSearch
              placeholder="Search employee by name or ID..."
              filterOption={false}
              onSearch={handleSearchEmployees}
              loading={searchEmpLoading}
              options={employeeOptions}
              notFoundContent={searchEmpLoading ? "Searching..." : "Type employee name or ID (min 2 chars)"}
            />
          </Form.Item>
          <Form.Item name="notes" label="Remarks / Handover Notes">
            <Input.TextArea placeholder="e.g. Machine code differed from payroll ID prefix" rows={2} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default UnregisteredPunches;

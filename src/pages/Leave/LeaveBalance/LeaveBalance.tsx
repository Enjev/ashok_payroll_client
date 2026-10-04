import React, { useEffect, useState } from "react";
import dayjs from "dayjs";
import { useNavigate } from "react-router-dom";
import {
  HomeOutlined,
  ReloadOutlined,
  ArrowLeftOutlined,
  AppstoreOutlined,
  TableOutlined,
  PlusOutlined,
} from "@ant-design/icons";
import {
  Breadcrumb,
  Button,
  Card,
  Col,
  Grid,
  Row,
  Spin,
  Tag,
  Typography,
  Select,
  Modal,
  Descriptions,
  Table,
  Empty,
  Flex,
  Switch,
  Space,
} from "antd";
import { PlusCircleOutlined } from "@ant-design/icons";
import toastService from "../../../utils/toastService";
import { leaveService } from "../../../services/api.services";
import "./LeaveBalance.css";
import { getErrorMessage } from '../../../utils/errorMessage';

const { Title } = Typography;
const { useBreakpoint } = Grid;

interface LeaveBalanceRow {
  key: string | number;
  balanceId: number;
  empNo: string;
  leaveTypeId: number;
  leaveTypeName: string;
  leaveCode: string;
  financialYear: string;
  openingBalance: number;
  accruedCount: number;
  utilizedCount: number;
  pendingCount: number;
  lapsedCount: number;
  encashedCount: number;
  closingBalance: number;
  availableBalance: number;
}

const getFinancialYear = (date: Date = new Date()) => {
  const month = date.getMonth() + 1; // 1-12
  const year = date.getFullYear();
  if (month >= 4) {
    return `${year}-${(year + 1).toString().slice(-2)}`;
  } else {
    return `${year - 1}-${year.toString().slice(-2)}`;
  }
};

const LeaveBalance: React.FC = () => {
  const navigate = useNavigate();
  const screens = useBreakpoint();
  const isMobile = !screens.md;

  const [balances, setBalances] = useState<LeaveBalanceRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [empNo, setEmpNo] = useState<string>("");
  const [financialYear, setFinancialYear] = useState<string>(getFinancialYear());
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [selectedBalance, setSelectedBalance] = useState<LeaveBalanceRow | null>(null);
  const [leaveHistory, setLeaveHistory] = useState<any[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [initLoading, setInitLoading] = useState(false);
  const [viewMode, setViewMode] = useState<'table' | 'card'>('card');

  useEffect(() => {
    const userData = localStorage.getItem("user");
    if (userData) {
      const user = JSON.parse(userData);
      setEmpNo(user.empNo || user.username);
    }
  }, []);

  useEffect(() => {
    if (empNo) {
      fetchBalances();
    }
  }, [empNo]);

  const fetchBalances = async () => {
    if (!empNo) return;

    setLoading(true);
    try {
      const resp = await leaveService.getLeaveBalance(empNo, financialYear);

      let resultData: LeaveBalanceRow[] = [];
      if (resp && Array.isArray(resp.data)) {
        resultData = resp.data;
      } else if (Array.isArray(resp)) {
        resultData = resp;
      }

      if (resultData && Array.isArray(resultData)) {
        const mappedRows = resultData.map((row: any, index: number) => ({
          key: row.balanceId || `${row.leaveTypeId}-${row.financialYear}`,
          balanceId: row.balanceId,
          empNo: row.empNo,
          leaveTypeId: row.leaveTypeId,
          leaveTypeName: row.leaveName || "Unknown",
          leaveCode: row.leaveCode,
          financialYear: row.financialYear,
          openingBalance: row.openingBalance || 0,
          accruedCount: row.accruedCount || 0,
          utilizedCount: row.utilizedCount || 0,
          pendingCount: row.pendingCount || 0,
          lapsedCount: row.lapsedCount || 0,
          encashedCount: row.encashedCount || 0,
          closingBalance: row.closingBalance || 0,
          availableBalance: row.availableBalance || 0,
        }));

        setBalances(mappedRows);
      } else {
        toastService.error(resp?.message || "No leave balance records found");
        setBalances([]);
      }
    } catch (e: any) {
      console.error("Error fetching leave balance:", e);
      toastService.error(getErrorMessage(e, "Failed to fetch leave balance"));
      setBalances([]);
    } finally {
      setLoading(false);
    }
  };

  const totalAvailable = balances.reduce((sum, b) => sum + b.availableBalance, 0);
  const totalUtilized = balances.reduce((sum, b) => sum + b.utilizedCount, 0);
  const totalPending = balances.reduce((sum, b) => sum + b.pendingCount, 0);

  const fetchLeaveHistory = async (typeId: number) => {
    if (!empNo) return;
    setHistoryLoading(true);
    try {
      // ApiResponse<Page>: rows are in data.content; the helper pages through all of them
      const resp = await leaveService.getEmployeeLeaveHistoryAll(empNo);
      const data: any[] = resp.data;

      // Derive standard Date for start & end of FY
      const startYear = parseInt(financialYear.substring(0, 4), 10);
      const fyStart = new Date(startYear, 3, 1); // April 1st
      const fyEnd = new Date(startYear + 1, 2, 31, 23, 59, 59); // March 31st end of day

      // Filter for this specific leave type AND within the selected financial year
      const filtered = data.filter((item: any) => {
        if (item.leaveTypeId !== typeId) return false;
        if (item.fromDate) {
           const d = new Date(item.fromDate);
           if (d >= fyStart && d <= fyEnd) return true;
        }
        return false;
      });
      setLeaveHistory(filtered);
    } catch (e: any) {
      console.error("Error fetching history:", e);
      toastService.error(getErrorMessage(e, "Failed to fetch transaction history"));
    } finally {
      setHistoryLoading(false);
    }
  };

  const handleInitializeAll = async () => {
    if (!empNo) return;
    setInitLoading(true);
    try {
      // 1. Get all active leave types
      const typesResp = await leaveService.getActiveLeaveTypes();
      const activeTypes = Array.isArray(typesResp.data) ? typesResp.data : (Array.isArray(typesResp) ? typesResp : []);

      if (activeTypes.length === 0) {
        toastService.error("No active leave types found to initialize");
        return;
      }

      const promises = activeTypes.map((type: any) =>
        leaveService.initializeLeaveBalance(empNo, type.leaveTypeId, financialYear)
      );

      const results = await Promise.allSettled(promises);
      const failed = results.filter(r => r.status === 'rejected');
      const succeeded = results.filter(r => r.status === 'fulfilled');

      if (failed.length > 0 && succeeded.length === 0) {
        toastService.error("Failed to initialize any leave balances.");
      } else if (failed.length > 0) {
        toastService.warning(`Initialized ${succeeded.length} balances, but ${failed.length} failed.`);
      } else {
        toastService.success("Leave balances initialized successfully!");
      }
      
      fetchBalances();
    } catch (e: any) {
      console.error("Error initializing balances:", e);
      toastService.error(getErrorMessage(e, "Failed to initialize balances"));
    } finally {
      setInitLoading(false);
    }
  };

  const handleViewDetails = (balance: LeaveBalanceRow) => {
    setSelectedBalance(balance);
    setDetailModalOpen(true);
    fetchLeaveHistory(balance.leaveTypeId);
  };

  // Mock transaction data for detailed view
  const getTransactions = () => {
    if (!selectedBalance) return [];
    return [
      {
        key: 1,
        transactionType: "Granted",
        postedOn: "01 Dec 2025",
        fromDate: "01 Dec 2025",
        toDate: "31 Dec 2025",
        days: 1,
        reason: `Monthly grant for the period 01...`,
        expiryDate: "-",
      },
      {
        key: 2,
        transactionType: "Availed",
        postedOn: "24 Oct 2025",
        fromDate: "17 Oct 2025",
        toDate: "17 Oct 2025",
        days: 1,
        reason: "Personal work",
        expiryDate: "-",
      },
    ];
  };

  const transactionColumns = [
    {
      title: "Status",
      dataIndex: "status",
      width: 100,
      render: (status: string) => {
        let color = "blue";
        if (status === "APPROVED") color = "green";
        if (status === "REJECTED") color = "red";
        if (status === "CANCELLED") color = "gray";
        return <Tag color={color}>{status}</Tag>;
      }
    },
    {
      title: "From",
      dataIndex: "fromDate",
      width: 120,
      render: (val: string) => val ? dayjs(val).format("DD MMM YYYY") : "-"
    },
    {
      title: "To",
      dataIndex: "toDate",
      width: 120,
      render: (val: string) => val ? dayjs(val).format("DD MMM YYYY") : "-"
    },
    { title: "Days", dataIndex: "numberOfDays", width: 80 },
    { title: "Reason", dataIndex: "reason" },
    {
      title: "Applied On",
      dataIndex: "createdDateTime",
      width: 120,
      render: (val: string) => val ? dayjs(val).format("DD MMM YYYY") : "-"
    },
  ];

  const columns = [
    {
      title: "Leave Type",
      dataIndex: "leaveTypeName",
      fixed: "left" as const,
      width: 200,
      render: (text: string, record: LeaveBalanceRow) => (
        <span>{text} <Typography.Text type="secondary" style={{ fontSize: 12 }}>({record.leaveCode})</Typography.Text></span>
      ),
    },
    {
      title: "Opening",
      dataIndex: "openingBalance",
      width: 100,
      render: (val: number) => <Tag color="default">{val}</Tag>,
    },
    {
      title: "Accrued",
      dataIndex: "accruedCount",
      width: 100,
      render: (val: number) => <Tag color="purple">+{val}</Tag>,
    },
    {
      title: "Utilized",
      dataIndex: "utilizedCount",
      width: 100,
      render: (val: number) => <Tag color="orange">{val}</Tag>,
    },
    {
      title: "Pending",
      dataIndex: "pendingCount",
      width: 100,
      render: (val: number) => val > 0 ? <Tag color="gold">{val}</Tag> : <Tag color="default">{val}</Tag>,
    },
    {
      title: "Encashed",
      dataIndex: "encashedCount",
      width: 100,
      render: (val: number) => val > 0 ? <Tag color="magenta">{val}</Tag> : "-",
    },
    {
      title: "Available",
      dataIndex: "availableBalance",
      width: 120,
      render: (val: number) => <Tag color={val > 0 ? "success" : "error"} style={{ fontSize: 14, fontWeight: 600 }}>{val}</Tag>,
    },
    {
      title: "Action",
      key: "action",
      width: 120,
      fixed: "right" as const,
      render: (_: any, record: LeaveBalanceRow) => (
        <Button
          type="primary"
          ghost
          size="small"
          onClick={() => handleViewDetails(record)}
        >
          History
        </Button>
      ),
    },
  ];

  return (
    <div className="leave-balance-tab-content" style={{ padding: 0, background: "#ffffff", minHeight: "100vh" }}>
      {/* Header */}
      <Row gutter={[16, 16]} align="middle" style={{ marginBottom: 24, padding: "24px 24px 0 24px" }}>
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
                                    Leave Balances
                                  </Title>
                                  <Breadcrumb
                                    style={{ marginTop: "4px" }}
                                    items={[
                                      { title: <HomeOutlined />, onClick: () => navigate("/") },
                                      { title: <span style={{ cursor: "pointer" }} onClick={() => navigate("/leave/apply")}>Leave</span> },
                                      { title: "Balances" },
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
                    Leave Balances
                  </Title>
                  <Breadcrumb
                    style={{ marginTop: "4px" }}
                    items={[
                      { title: <HomeOutlined />, onClick: () => navigate("/") },
                      { title: <span style={{ cursor: "pointer" }} onClick={() => navigate("/leave/apply")}>Leave</span> },
                      { title: "Balances" },
                    ]}
                  />
                </div>
              </Flex>
              <Flex align="center" gap="middle">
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

      {/* Content */}
      <div style={{ padding: 24 }}>
        {/* Header Actions */}
        <div style={{ marginBottom: 24, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
            <Select
              value={financialYear}
              style={{ width: 140 }}
              onChange={(val) => setFinancialYear(val)}
            >
              {[0, 1, 2, 3].map(offset => {
                const year = new Date().getFullYear() - offset;
                const fy = `${year}-${(year + 1).toString().slice(-2)}`;
                return <Select.Option key={fy} value={fy}>{fy}</Select.Option>;
              })}
            </Select>

          </div>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => navigate("/leave/apply")}>Apply Leave</Button>
        </div>

        {/* Leave Balance Content */}
        {loading ? (
          <Card style={{ borderRadius: 8 }}>
            <div style={{ textAlign: "center", padding: "40px 0" }}>
              <Spin size="large" />
            </div>
          </Card>
        ) : balances.length > 0 ? (
          viewMode === 'table' ? (
            <Card style={{ borderRadius: 8 }}>
              <Table
                columns={columns}
                dataSource={balances}
                pagination={false}
                bordered
                scroll={{ x: 800 }}
              />
            </Card>
          ) : (
            <Row gutter={[16, 16]}>
              {balances.map((balance) => (
                <Col xs={24} sm={12} md={8} lg={6} xl={6} key={balance.key}>
                  <Card
                    hoverable
                    size="small"
                    className="leave-balance-card"
                    actions={[
                      <Button type="link" size="small" onClick={() => handleViewDetails(balance)}>
                        View History
                      </Button>
                    ]}
                  >
                    <div style={{ textAlign: 'center', marginBottom: 8 }}>
                      <Typography.Title level={5} style={{ margin: 0 }}>
                        {balance.leaveTypeName}
                      </Typography.Title>
                      <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                        {balance.leaveCode}
                      </Typography.Text>
                    </div>

                    <div style={{ textAlign: 'center', marginBottom: 12 }}>
                      <Typography.Text type="secondary" style={{ fontSize: 12 }}>Current Balance</Typography.Text>
                      <div style={{
                        fontSize: 28,
                        fontWeight: 'bold',
                        color: balance.availableBalance > 0 ? '#52c41a' : '#ff4d4f',
                        lineHeight: 1,
                        marginTop: 4
                      }}>
                        {balance.availableBalance}
                      </div>
                    </div>
                  </Card>
                </Col>
              ))}
            </Row>
          )
        ) : (
          <Card style={{ borderRadius: 8 }}>
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description={
                <div style={{ maxWidth: 400, margin: "0 auto" }}>
                  <Typography.Text strong style={{ fontSize: 18, color: "#262626", display: "block" }}>
                    No Leave Balances Found
                  </Typography.Text>
                  <Typography.Text type="secondary" style={{ display: "block", marginTop: 8 }}>
                    It seems your leave balances haven't been set up for the financial year {financialYear}.
                  </Typography.Text>
                </div>
              }
            >
              <Button
                type="primary"
                size="large"
                icon={<PlusCircleOutlined />}
                onClick={handleInitializeAll}
                loading={initLoading}
                style={{ marginTop: 24, borderRadius: 8, height: 48, padding: "0 32px" }}
              >
                Initialize My Balances
              </Button>
            </Empty>
          </Card>
        )}

        {/* Detail Modal */}
        <Modal
          title={selectedBalance?.leaveTypeName}
          open={detailModalOpen}
          onCancel={() => setDetailModalOpen(false)}
          footer={null}
          width={900}
        >
          {selectedBalance && (
            <div>
              {/* Summary Stats */}
              <Card style={{ marginBottom: 16, background: "#fafafa" }}>
                <Row gutter={16}>
                  <Col span={6}>
                    <div style={{ textAlign: "center" }}>
                      <div style={{ fontSize: 20, fontWeight: "bold", color: "#52c41a" }}>
                        {selectedBalance.availableBalance}
                      </div>
                      <div style={{ color: "#999", fontSize: 11 }}>Available</div>
                    </div>
                  </Col>
                  <Col span={3}>
                    <div style={{ textAlign: "center" }}>
                      <div style={{ fontSize: 20, fontWeight: "bold" }}>
                        {selectedBalance.openingBalance}
                      </div>
                      <div style={{ color: "#999", fontSize: 11 }}>Opening</div>
                    </div>
                  </Col>
                  <Col span={3}>
                    <div style={{ textAlign: "center" }}>
                      <div style={{ fontSize: 20, fontWeight: "bold", color: "#1890ff" }}>
                        {selectedBalance.accruedCount}
                      </div>
                      <div style={{ color: "#999", fontSize: 11 }}>Accrued</div>
                    </div>
                  </Col>
                  <Col span={3}>
                    <div style={{ textAlign: "center" }}>
                      <div style={{ fontSize: 20, fontWeight: "bold", color: "#faad14" }}>
                        {selectedBalance.utilizedCount}
                      </div>
                      <div style={{ color: "#999", fontSize: 11 }}>Utilized</div>
                    </div>
                  </Col>
                  <Col span={3}>
                    <div style={{ textAlign: "center" }}>
                      <div style={{ fontSize: 20, fontWeight: "bold", color: "#faad14" }}>
                        {selectedBalance.pendingCount}
                      </div>
                      <div style={{ color: "#999", fontSize: 11 }}>Pending</div>
                    </div>
                  </Col>
                  <Col span={3}>
                    <div style={{ textAlign: "center" }}>
                      <div style={{ fontSize: 20, fontWeight: "bold", color: "#ff4d4f" }}>
                        {selectedBalance.lapsedCount}
                      </div>
                      <div style={{ color: "#999", fontSize: 11 }}>Lapsed</div>
                    </div>
                  </Col>
                  <Col span={3}>
                    <div style={{ textAlign: "center" }}>
                      <div style={{ fontSize: 20, fontWeight: "bold", color: "#722ed1" }}>
                        {selectedBalance.encashedCount}
                      </div>
                      <div style={{ color: "#999", fontSize: 11 }}>Encashed</div>
                    </div>
                  </Col>
                </Row>
              </Card>

              {/* Transaction Title */}
              <Title level={5} style={{ marginTop: 24, marginBottom: 16 }}>Transaction History</Title>

              {/* Transaction Table */}
              <Table
                columns={transactionColumns}
                dataSource={leaveHistory}
                rowKey="leaveRequestId"
                pagination={{ pageSize: 5 }}
                scroll={{ x: 800 }}
                size="small"
                loading={historyLoading}
              />
            </div>
          )}
        </Modal>
      </div>
    </div>
  );
};

export default LeaveBalance;

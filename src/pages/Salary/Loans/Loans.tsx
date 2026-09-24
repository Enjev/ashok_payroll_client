import React, { useEffect, useState, useMemo } from "react";
import {
  App,
  Breadcrumb,
  Button,
  Card,
  Col,
  Drawer,
  Flex,
  Form,
  Grid,
  Input,
  Row,
  Select,
  Space,
  Table,
  Typography,
  Tag,
  Dropdown,
  Popconfirm,
  Tooltip,
} from "antd";
import {
  ArrowLeftOutlined,
  HomeOutlined,
  PlusOutlined,
  SettingOutlined,
  EditOutlined,
  HistoryOutlined,
  DeleteOutlined,
  CheckCircleOutlined,
  SearchOutlined,
  ReloadOutlined,
  DollarOutlined
} from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import dayjs from "dayjs";
import { superAdmin, Salary } from "../../../services/api.services";
import { usePermissions } from "../../../hooks/usePermission";
import "./Loans.css";
import toastService from "../../../utils/toastService";

const { Title, Text } = Typography;
const { useBreakpoint } = Grid;

interface Loan {
  id: number;
  empNo: string;
  empName: string;
  loanType: string;
  principal: number;
  emiAmount: number;
  totalInstallments: number;
  status: string;
  outstandingBalance: number;
  sanctionedDate?: string;
}

const Loans: React.FC = () => {
  const navigate = useNavigate();
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  const { hasPermission } = usePermissions();

  const [loading, setLoading] = useState(false);
  const [scheduleLoading, setScheduleLoading] = useState(false);
  
  // Dialog visibilities
  const [openSchedule, setOpenSchedule] = useState(false);

  // Selected entities
  const [selectedLoan, setSelectedLoan] = useState<Loan | null>(null);

  const [loanTypes, setLoanTypes] = useState<any[]>([]);
  const [loans, setLoans] = useState<Loan[]>([]);
  const [schedule, setSchedule] = useState<any[]>([]);

  // Pagination
  const [currentPage, setCurrentPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [totalElements, setTotalElements] = useState(0);

  const canCreateLoan = hasPermission("LOAN:CREATE") || hasPermission("LOAN:VIEW_ALL");

  const fetchLoanTypes = async () => {
    try {
      const res = await superAdmin.getCommonLookups("LOAN_TYPE");
      setLoanTypes(res?.data || res || []);
    } catch (_err) {
      // Silently fail - loan types will be empty
    }
  };

  const fetchLoans = async (page = 0, size = 10) => {
    setLoading(true);
    try {
      const res = await Salary.listLoans({ page, size });
      const data = res?.data || res?.result || res;
      setLoans(data.content || []);
      setTotalElements(data.totalElements || 0);
    } catch (err) {
      toastService.error("Failed to fetch loans");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLoanTypes();
    fetchLoans(currentPage, pageSize);
  }, [currentPage, pageSize]);

  // Filter functionality
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedType, setSelectedType] = useState<string | undefined>(undefined);
  const [selectedStatus, setSelectedStatus] = useState<string | undefined>(undefined);

  const [appliedFilters, setAppliedFilters] = useState({
    search: "",
    type: undefined as string | undefined,
    status: undefined as string | undefined,
  });

  const handleApply = () => {
    setAppliedFilters({
      search: searchTerm,
      type: selectedType,
      status: selectedStatus
    });
  };

  const handleReset = () => {
    setSearchTerm("");
    setSelectedType(undefined);
    setSelectedStatus(undefined);
    setAppliedFilters({ search: "", type: undefined, status: undefined });
  };

  const filteredLoans = useMemo(() => {
    return loans.filter((loan) => {
      const matchSearch =
        (loan.empNo || "").toLowerCase().includes(appliedFilters.search.toLowerCase()) ||
        (loan.empName || "").toLowerCase().includes(appliedFilters.search.toLowerCase()) ||
        String(loan.id).toLowerCase().includes(appliedFilters.search.toLowerCase());
      const matchType = appliedFilters.type ? loan.loanType === appliedFilters.type : true;
      const matchStatus = appliedFilters.status ? loan.status === appliedFilters.status : true;
      return matchSearch && matchType && matchStatus;
    });
  }, [loans, appliedFilters]);

  // Main loan summary card details
  const loanStats = useMemo(() => {
    const totalPrincipal = loans.reduce((acc, curr) => acc + (curr.principal || 0), 0);
    const totalOutstanding = loans.reduce((acc, curr) => acc + (curr.outstandingBalance || 0), 0);
    const totalRepaid = totalPrincipal - totalOutstanding;
    return {
      totalPrincipal,
      totalOutstanding,
      totalRepaid,
      activeLoans: loans.filter((l) => l.status === "ACTIVE").length,
    };
  }, [loans]);

  const handleCloseLoan = async (loanId: number) => {
    try {
      await Salary.closeLoan(loanId);
      toastService.success("Loan closed successfully");
      fetchLoans(currentPage, pageSize);
    } catch (err) {
      toastService.error("Failed to close loan");
    }
  };

  const fetchSchedule = async (loanId: number) => {
    setScheduleLoading(true);
    try {
      const res = await Salary.getLoanSchedule(loanId);
      setSchedule(res?.data || res || []);
    } catch (err) {
      toastService.error("Failed to fetch loan schedule");
    } finally {
      setScheduleLoading(false);
    }
  };

  const handleViewSchedule = (record: Loan) => {
    setSelectedLoan(record);
    setOpenSchedule(true);
    fetchSchedule(record.id);
  };

  // Columns Configuration
  const columns = [
    {
      title: "Employee No",
      dataIndex: "empNo",
      key: "empNo",
      fixed: "left" as const,
      width: 130,
      render: (val: string) => <span style={{ fontWeight: 600, color: "#1890ff" }}>{val}</span>,
    },
    {
      title: "Employee Name",
      dataIndex: "empName",
      key: "empName",
      fixed: "left" as const,
      width: 170,
    },
    {
      title: "Loan Reference",
      dataIndex: "id",
      key: "id",
      width: 130,
      render: (val: any) => <Text strong>LN-{val}</Text>,
    },
    {
      title: "Loan Type",
      dataIndex: "loanType",
      key: "loanType",
      width: 160,
    },
    {
      title: "Principal (₹)",
      dataIndex: "principal",
      key: "principal",
      width: 140,
      render: (val: number) => `₹${(val || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`,
    },
    {
      title: "Outstanding Bal (₹)",
      dataIndex: "outstandingBalance",
      key: "outstandingBalance",
      width: 150,
      render: (val: number) => (
        <span style={{ color: val > 0 ? "#ff4d4f" : "#52c41a", fontWeight: 600 }}>
          ₹{(val || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
        </span>
      ),
    },
    {
      title: "Disbursement Date",
      dataIndex: "sanctionedDate",
      key: "sanctionedDate",
      width: 150,
    },
    {
      title: "Instalment (₹)",
      dataIndex: "emiAmount",
      key: "emiAmount",
      width: 130,
      render: (val: number) => `₹${(val || 0).toLocaleString("en-IN")}`,
    },
    {
      title: "Status",
      dataIndex: "status",
      key: "status",
      width: 120,
      render: (status: string) => {
        let color = "green";
        if (status === "PAUSED") color = "orange";
        if (status === "CLOSED" || status === "REPAID") color = "blue";
        return <Tag color={color} style={{ borderRadius: 6, fontWeight: 500 }}>{(status || "").toUpperCase()}</Tag>;
      },
    },
    {
      title: "Actions",
      key: "actions",
      fixed: "right" as const,
      width: 80,
      render: (_: any, record: Loan) => {
        const items = [
          {
            key: "schedule",
            label: "Repayment Schedule & History",
            icon: <HistoryOutlined />,
            onClick: () => handleViewSchedule(record),
          },
          ...(record.status !== "CLOSED" && record.status !== "REPAID"
            ? [
                {
                  key: "close",
                  label: (
                    <Popconfirm
                      title="Are you sure you want to manually close this loan?"
                      onConfirm={() => handleCloseLoan(record.id)}
                      okText="Yes"
                      cancelText="No"
                    >
                      <span style={{ color: "#fa8c16" }}>Close Loan</span>
                    </Popconfirm>
                  ),
                  icon: <CheckCircleOutlined style={{ color: "#fa8c16" }} />,
                },
                {
                  key: "repay",
                  label: <span style={{ color: "#1890ff" }}>Record Manual Payment</span>,
                  icon: <DollarOutlined style={{ color: "#1890ff" }} />,
                  onClick: () => navigate(`/salary/loans/record-payment/${record.id}`),
                },
              ]
            : []),
        ];

        return (
          <Dropdown menu={{ items }} trigger={["click"]}>
            <Tooltip title="Actions">
              <Button type="text" icon={<EditOutlined style={{ color: "#1890ff", fontSize: 16 }} />} />
            </Tooltip>
          </Dropdown>
        );
      },
    },
  ];

  return (
    <div style={{ padding: isMobile ? 16 : 24 }} className="salary-loans-page">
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
                      Loans & Advances
                    </Title>
                    <Breadcrumb
                      style={{ marginTop: 4 }}
                      items={[
                        { title: <HomeOutlined />, onClick: () => navigate("/") },
                        { title: <a onClick={(e) => { e.preventDefault(); navigate("/salary"); }}>Salary</a> },
                        { title: "Loans" },
                      ]}
                    />
                  </div>
                </Flex>
                <Space wrap>
                  <Button icon={<SettingOutlined />} onClick={() => navigate("/salary/loans/types")}>
                    Types
                  </Button>
                  {canCreateLoan && (
                    <Button type="primary" icon={<PlusOutlined />} onClick={() => navigate("/salary/loans/record")}>
                      Record Loan
                    </Button>
                  )}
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
                    Loans & Advances
                  </Title>
                  <Breadcrumb
                    style={{ marginTop: 4 }}
                    items={[
                      { title: <HomeOutlined />, onClick: () => navigate("/") },
                      { title: <a onClick={(e) => { e.preventDefault(); navigate("/salary"); }}>Salary</a> },
                      { title: "Loans" },
                    ]}
                  />
                </div>
              </Flex>
              <Space>
                <Button icon={<SettingOutlined />} onClick={() => navigate("/salary/loans/types")}>
                  Manage Loan Types
                </Button>
                {canCreateLoan && (
                  <Button type="primary" icon={<PlusOutlined />} onClick={() => navigate("/salary/loans/record")}>
                    Record Loan
                  </Button>
                )}
              </Space>
            </Flex>
          )}
        </Col>
      </Row>

      {/* Top Summary Cards */}
      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={24} sm={12} md={6}>
          <Card className="stat-card">
            <Statistic title={<span style={{ color: "rgba(0, 0, 0, 0.45)", fontWeight: 500 }}>Total Disbursed</span>} value={loanStats.totalPrincipal} prefix="₹" valueStyle={{ color: "#1890ff", fontWeight: 700 }} />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card className="stat-card">
            <Statistic title={<span style={{ color: "rgba(0, 0, 0, 0.45)", fontWeight: 500 }}>Outstanding Balance</span>} value={loanStats.totalOutstanding} prefix="₹" valueStyle={{ color: "#ff4d4f", fontWeight: 700 }} />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card className="stat-card">
            <Statistic title={<span style={{ color: "rgba(0, 0, 0, 0.45)", fontWeight: 500 }}>Total Recovered</span>} value={loanStats.totalRepaid} prefix="₹" valueStyle={{ color: "#52c41a", fontWeight: 700 }} />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card className="stat-card">
            <Statistic title={<span style={{ color: "rgba(0, 0, 0, 0.45)", fontWeight: 500 }}>Active Accounts</span>} value={loanStats.activeLoans} valueStyle={{ color: "#fa8c16", fontWeight: 700 }} />
          </Card>
        </Col>
      </Row>

      {/* Filter Bar */}
      <Card styles={{ body: { padding: 16 } }} style={{ marginBottom: 20 }}>
        <Row gutter={[16, 12]} align="middle">
          <Col xs={24} sm={8} md={6}>
            <Input
              placeholder="Search Employee No, Name, Loan Ref..."
              allowClear
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{ height: '38px' }}
            />
          </Col>

          <Col xs={24} sm={8} md={5}>
            <Select
              placeholder="Filter by Loan Type"
              allowClear
              style={{ width: "100%", height: '38px' }}
              value={selectedType}
              onChange={(val) => setSelectedType(val)}
              options={loanTypes.map((type) => ({ value: type.lookupValue, label: type.lookupValue }))}
            />
          </Col>

          <Col xs={24} sm={8} md={5}>
            <Select
              placeholder="Filter by Status"
              allowClear
              style={{ width: "100%", height: '38px' }}
              value={selectedStatus}
              onChange={(val) => setSelectedStatus(val)}
              options={[
                { value: "ACTIVE", label: "ACTIVE" },
                { value: "CLOSED", label: "CLOSED" },
              ]}
            />
          </Col>

          <Col xs={24} sm={24} md={8}>
            <Flex gap="small">
              <Button type="primary" onClick={handleApply} icon={<SearchOutlined />} style={{ height: '38px', minWidth: '80px' }}>
                Apply
              </Button>
              <Button onClick={handleReset} icon={<ReloadOutlined />} style={{ height: '38px', minWidth: '80px' }}>
                Reset
              </Button>
            </Flex>
          </Col>
        </Row>
      </Card>

      {/* Loan List Table */}
      <Card styles={{ body: { padding: 0 } }}>
        <Table
          rowKey="id"
          columns={columns}
          dataSource={filteredLoans}
          loading={loading}
          locale={{ emptyText: "No active employee loans match the selected filters." }}
          scroll={{ x: 1300 }}
          pagination={{ 
            current: currentPage + 1, 
            pageSize: pageSize,
            total: totalElements,
            showSizeChanger: true,
            onChange: (page, size) => {
              setCurrentPage(page - 1);
              setPageSize(size);
            }
          }}
        />
      </Card>

      {/* Repayment Drawer */}
      <Drawer
        title={
          <span style={{ fontSize: 18, fontWeight: 600 }}>
            Repayment Schedule & History
          </span>
        }
        open={openSchedule}
        onClose={() => {
          setOpenSchedule(false);
          setSelectedLoan(null);
        }}
        width={750}
        destroyOnHidden
      >
        {selectedLoan && (
          <div>
            <div style={{ marginBottom: 24, padding: 16, backgroundColor: "#fafafa", borderRadius: 8, border: "1px solid #f0f0f0" }}>
              <Row gutter={[16, 8]}>
                <Col span={12}>
                  <Text type="secondary">Employee Details:</Text>
                  <div><strong style={{ fontSize: 16 }}>{selectedLoan.empName}</strong> ({selectedLoan.empNo})</div>
                </Col>
                <Col span={12}>
                  <Text type="secondary">Loan Reference ID:</Text>
                  <div><strong style={{ fontSize: 16 }}>LN-{selectedLoan.id}</strong></div>
                </Col>
                <Col span={8}>
                  <Text type="secondary">Principal Loan:</Text>
                  <div style={{ fontWeight: 600 }}>₹{(selectedLoan.principal || 0).toLocaleString("en-IN")}</div>
                </Col>
                <Col span={8}>
                  <Text type="secondary">Outstanding Principal:</Text>
                  <div style={{ fontWeight: 600, color: "#f5222d" }}>
                    ₹{(selectedLoan.outstandingBalance || 0).toLocaleString("en-IN")}
                  </div>
                </Col>
                <Col span={8}>
                  <Text type="secondary">Monthly Instalment:</Text>
                  <div style={{ fontWeight: 600 }}>₹{(selectedLoan.emiAmount || 0).toLocaleString("en-IN")}</div>
                </Col>
              </Row>
            </div>

            <Title level={5} style={{ marginBottom: 12 }}>Detailed Installment History</Title>
            <Table
              size="small"
              dataSource={schedule}
              loading={scheduleLoading}
              rowKey="id"
              pagination={false}
              columns={[
                {
                  title: "Pay Month",
                  dataIndex: "payMonth",
                  key: "payMonth",
                  width: 120,
                },
                {
                  title: "EMI (₹)",
                  dataIndex: "emiAmount",
                  key: "emiAmount",
                  width: 130,
                  render: (val: number) => `₹${(val || 0).toLocaleString("en-IN")}`,
                },
                {
                  title: "Principal Paid (₹)",
                  dataIndex: "principalPaid",
                  key: "principalPaid",
                  width: 140,
                  render: (val: number) => `₹${(val || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`,
                },
                {
                  title: "Interest Paid (₹)",
                  dataIndex: "interestPaid",
                  key: "interestPaid",
                  width: 140,
                  render: (val: number) => `₹${(val || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`,
                },
                {
                  title: "Outstanding After (₹)",
                  dataIndex: "outstandingAfter",
                  key: "outstandingAfter",
                  width: 150,
                  render: (val: number) => `₹${(val || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`,
                },
                {
                  title: "Status",
                  dataIndex: "status",
                  key: "status",
                  render: (status: string) => {
                    let color = "default";
                    if (status === "PAID") color = "green";
                    if (status === "PENDING") color = "orange";
                    return <Tag color={color}>{status}</Tag>;
                  },
                },
              ]}
            />
          </div>
        )}
      </Drawer>
    </div>
  );
};

// Internal sub-helper to render clean labels
const Statistic: React.FC<{ title: React.ReactNode; value: number; prefix?: string; valueStyle?: React.CSSProperties }> = ({
  title,
  value,
  prefix,
  valueStyle,
}) => {
  return (
    <div>
      <div style={{ fontSize: 13, marginBottom: 4 }}>{title}</div>
      <div style={{ fontSize: 24, fontWeight: 700, ...valueStyle }}>
        {prefix}
        {(value || 0).toLocaleString("en-IN", { minimumFractionDigits: typeof value === "number" && value % 1 === 0 ? 0 : 2 })}
      </div>
    </div>
  );
};

export default Loans;

import React, { useState, useEffect } from "react";
import {
  Card,
  Table,
  Button,
  DatePicker,
  Input,
  Select,
  Row,
  Col,
  Typography,
  Space,
  Tag,
  Drawer,
  Divider,
  message,
  Flex,
  Breadcrumb,
  Grid
} from "antd";
import {
  SearchOutlined,
  PrinterOutlined,
  EyeOutlined,
  DownloadOutlined,
  FileTextOutlined,
  ArrowLeftOutlined,
  HomeOutlined,
  ReloadOutlined
} from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import dayjs from "dayjs";
import { superAdmin, api, payrollCalculationService } from "../../../services/api.services";
import { downloadBlobResponse } from "../../../utils/downloadBlobResponse";

const { Title, Text } = Typography;
const { useBreakpoint } = Grid;

const Payslips: React.FC = () => {
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  const navigate = useNavigate();

  const [payslips, setPayslips] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [filterMonth, setFilterMonth] = useState<any>(dayjs());
  
  const [drawerVisible, setDrawerVisible] = useState(false);
  const [selectedPayslip, setSelectedPayslip] = useState<any>(null);
  /** Real company name, so the slip never says "COMPANY NAME" to an employee. */
  const [companyName, setCompanyName] = useState<string>("");
  const [downloading, setDownloading] = useState<string | null>(null);

  useEffect(() => {
    fetchPayslips();
    fetchCompanyName();
  }, []);

  /**
   * The header used to be the literal string "COMPANY NAME". It is master data, so it is read from
   * master/company — the same source the server-side wage slip uses, which keeps the on-screen
   * preview and the printed PDF from disagreeing.
   */
  const fetchCompanyName = async () => {
    try {
      const res = await superAdmin.getCompanies();
      const list = res?.data ?? res;
      const first = Array.isArray(list) ? list[0] : null;
      if (first?.companyName) setCompanyName(first.companyName);
    } catch {
      // A missing name must not break the page; the heading simply falls back below.
    }
  };

  const fetchPayslips = async () => {
    setLoading(true);
    try {
      const monthStr = filterMonth ? filterMonth.format("YYYY-MM") : undefined;
      const response = await api.get("salary/payslips", {
        params: {
          empNo: searchText || undefined,
          month: monthStr,
          size: 100
        }
      });
      if (response.data && response.data.data && response.data.data.content) {
        setPayslips(response.data.data.content);
      } else {
        setPayslips([]);
      }
    } catch (_err: any) {
      message.error("Failed to load payslips");
    } finally {
      setLoading(false);
    }
  };

  const handleViewPayslip = async (record: any) => {
    try {
      const res = await api.get(`salary/payslips/${record.employee.empNo}/${record.payMonth}`);
      if (res.data && res.data.data) {
        setSelectedPayslip(res.data.data);
        setDrawerVisible(true);
      }
    } catch (err) {
      message.error("Failed to fetch payslip details");
    }
  };

  /**
   * Download the statutory wage slip for one payslip row.
   *
   * This page previously built its OWN PDF client-side with jsPDF — a blue/red two-table layout
   * with "COMPANY NAME" as the heading. That meant the app emitted two completely different
   * documents for the same payslip depending on which screen you downloaded it from, and only one
   * of them was the statutory form the business actually asked for.
   *
   * There is now a single source: the server-rendered Form 25-B wage slip, identical to the one
   * the Payroll Runs and Run Payroll screens produce. jsPDF is no longer used here.
   */
  const handleDownloadWageSlip = async (empNo?: string, payMonth?: string) => {
    if (!empNo || !payMonth) {
      message.error("This payslip is missing its employee or month, so it cannot be downloaded.");
      return;
    }
    const month = dayjs(payMonth).format("YYYY-MM");
    setDownloading(empNo);
    message.loading({ content: "Generating wage slip...", key: "slip" });
    try {
      const response = await payrollCalculationService.downloadPayslipPdf(empNo, month);
      downloadBlobResponse(response, `Wage-Slip_${empNo}_${month}.pdf`);
      message.success({ content: "Wage slip downloaded", key: "slip" });
    } catch (err: any) {
      message.error({
        content: typeof err === "string" ? err : "Failed to download the wage slip",
        key: "slip",
      });
    } finally {
      setDownloading(null);
    }
  };

  const columns = [
    {
      title: "Employee",
      render: (record: any) => (
        <div>
          <Text strong>{record.employee?.firstName} {record.employee?.lastName}</Text>
          <br />
          <Text type="secondary" style={{ fontSize: 12 }}>{record.employee?.empNo}</Text>
        </div>
      )
    },
    {
      title: "Pay Month",
      dataIndex: "payMonth",
      render: (val: string) => <Tag color="blue">{dayjs(val).format("MMM YYYY")}</Tag>
    },
    {
      title: "Net Pay",
      render: (record: any) => (
        <Text strong style={{ color: "#52c41a" }}>
          ₹{record.netPay?.toLocaleString() || 0}
        </Text>
      )
    },
    {
      title: "Status",
      dataIndex: "status",
      render: (val: string) => {
        let color = "default";
        if (val === "PUBLISHED") color = "success";
        else if (val === "NEEDS_REVIEW") color = "warning";
        else if (val === "DRAFT") color = "processing";
        return <Tag color={color}>{val?.replace("_", " ")}</Tag>;
      }
    },
    {
      title: "Action",
      render: (record: any) => (
        <Space>
          <Button type="text" icon={<EyeOutlined style={{ color: '#1890ff' }} />} onClick={() => handleViewPayslip(record)}>
            View
          </Button>
          <Button
            type="text"
            icon={<DownloadOutlined />}
            loading={downloading === record.employee?.empNo}
            onClick={() => handleDownloadWageSlip(record.employee?.empNo, record.payMonth)}
          />
        </Space>
      )
    }
  ];

  return (
    <div style={{ padding: isMobile ? "16px" : "24px" }}>
      <Row gutter={[16, 16]} align="middle" style={{ marginBottom: 24 }}>
        <Col span={24}>
          {isMobile ? (
            <Flex vertical gap="middle">
              <Flex justify="space-between" align="center" wrap="wrap" gap="small">
                <span
                  onClick={() => navigate(-1)}
                  className="shift-back-link"
                >
                  <ArrowLeftOutlined /> Back
                </span>
              </Flex>
              <div>
                                <Title level={3} style={{ margin: 0 }}>
                  Payslips
                </Title>
                <Breadcrumb
                  style={{ marginTop: 4 }}
                  items={[
                    { title: <HomeOutlined />, onClick: () => navigate("/") },
                    {
                      title: "Salary",
                      onClick: () => navigate("/salary"),
                    },
                    { title: "Payslips" },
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
                    Payslips
                  </Title>
                  <Breadcrumb
                    style={{ marginTop: "4px" }}
                    items={[
                      { title: <HomeOutlined />, onClick: () => navigate("/") },
                      {
                        title: "Salary",
                        onClick: () => navigate("/salary"),
                      },
                      { title: "Payslips" },
                    ]}
                  />
                </div>
              </Flex>
            </Flex>
          )}
        </Col>
      </Row>

      <Flex gap="small" style={{ marginBottom: 16 }}>
        <Input
          placeholder="Search by Emp No..."
          prefix={<SearchOutlined style={{ color: '#bfbfbf' }} />}
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          onPressEnter={fetchPayslips}
          allowClear
          style={{ height: "32px", flex: 1 }}
        />
        <DatePicker
          picker="month"
          format="MMMM YYYY"
          value={filterMonth}
          onChange={(val) => setFilterMonth(val)}
          style={{ height: "32px", width: 200 }}
          allowClear
          placeholder="Pay Month"
        />
        <Button
          type="primary"
          icon={<SearchOutlined />}
          onClick={fetchPayslips}
          style={{ height: "32px" }}
          loading={loading}
        >
          {!isMobile && "Search"}
        </Button>
        <Button
          icon={<ReloadOutlined />}
          onClick={() => {
            setSearchText("");
            setFilterMonth(dayjs());
          }}
          style={{ height: "32px" }}
        >
          {!isMobile && "Reset"}
        </Button>
      </Flex>

      <Card>
        <Table
          columns={columns}
          dataSource={payslips}
          rowKey="id"
          loading={loading}
          pagination={{ pageSize: 10 }}
        />
      </Card>

      <Drawer
        title="Payslip Details"
        width={800}
        open={drawerVisible}
        onClose={() => setDrawerVisible(false)}
        extra={
          <Space>
            <Button icon={<PrinterOutlined />} onClick={() => window.print()}>Print</Button>
            <Button
              type="primary"
              icon={<DownloadOutlined />}
              loading={downloading === selectedPayslip?.employee?.empNo}
              onClick={() => handleDownloadWageSlip(selectedPayslip?.employee?.empNo, selectedPayslip?.payMonth)}
            >
              Download PDF
            </Button>
          </Space>
        }
      >
        {selectedPayslip && (
          <div style={{ padding: "10px 20px" }}>
            <div style={{ textAlign: "center", marginBottom: 30 }}>
              <Title level={3} style={{ margin: 0 }}>{companyName || "Payslip"}</Title>
              <Text>Payslip for the month of {dayjs(selectedPayslip.payMonth).format("MMMM YYYY")}</Text>
            </div>

            <Row gutter={[32, 16]} style={{ marginBottom: 24 }}>
              <Col span={12}>
                <div style={{ display: "flex", justifyContent: "space-between", borderBottom: "1px solid #f0f0f0", paddingBottom: 4 }}>
                  <Text type="secondary">Employee Name:</Text>
                  <Text strong>{selectedPayslip.employee?.firstName} {selectedPayslip.employee?.lastName}</Text>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", borderBottom: "1px solid #f0f0f0", paddingBottom: 4, marginTop: 8 }}>
                  <Text type="secondary">Employee ID:</Text>
                  <Text strong>{selectedPayslip.employee?.empNo}</Text>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", borderBottom: "1px solid #f0f0f0", paddingBottom: 4, marginTop: 8 }}>
                  <Text type="secondary">Department:</Text>
                  <Text strong>{selectedPayslip.employee?.department || "N/A"}</Text>
                </div>
              </Col>
              <Col span={12}>
                <div style={{ display: "flex", justifyContent: "space-between", borderBottom: "1px solid #f0f0f0", paddingBottom: 4 }}>
                  <Text type="secondary">Total Working Days:</Text>
                  <Text strong>{selectedPayslip.workingDays}</Text>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", borderBottom: "1px solid #f0f0f0", paddingBottom: 4, marginTop: 8 }}>
                  <Text type="secondary">Paid Days:</Text>
                  <Text strong>{selectedPayslip.paidDays}</Text>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", borderBottom: "1px solid #f0f0f0", paddingBottom: 4, marginTop: 8 }}>
                  <Text type="secondary">LOP Days:</Text>
                  <Text strong type={selectedPayslip.lopDays > 0 ? "danger" : undefined}>{selectedPayslip.lopDays}</Text>
                </div>
              </Col>
            </Row>

            <Row gutter={32}>
              <Col span={12}>
                <Card size="small" title="EARNINGS" styles={{ header: { backgroundColor: "#fafafa" }, body: { padding: 0 } }}>
                  <Table
                    showHeader={false}
                    pagination={false}
                    dataSource={selectedPayslip.lines?.filter((l: any) => l.lineType === "EARNING")}
                    rowKey="id"
                    columns={[
                      { dataIndex: "variableName", key: "variableName" },
                      { dataIndex: "amount", key: "amount", align: "right", render: (val) => `₹${val.toLocaleString()}` }
                    ]}
                  />
                  <div style={{ padding: "12px 16px", backgroundColor: "#f0f2f5", display: "flex", justifyContent: "space-between", fontWeight: 600 }}>
                    <span>Total Earnings</span>
                    <span>₹{selectedPayslip.grossEarnings?.toLocaleString() || 0}</span>
                  </div>
                </Card>
              </Col>
              <Col span={12}>
                <Card size="small" title="DEDUCTIONS" styles={{ header: { backgroundColor: "#fafafa" }, body: { padding: 0 } }}>
                  <Table
                    showHeader={false}
                    pagination={false}
                    dataSource={selectedPayslip.lines?.filter((l: any) => l.lineType === "DEDUCTION")}
                    rowKey="id"
                    columns={[
                      { dataIndex: "variableName", key: "variableName" },
                      { dataIndex: "amount", key: "amount", align: "right", render: (val) => `₹${val.toLocaleString()}` }
                    ]}
                  />
                  <div style={{ padding: "12px 16px", backgroundColor: "#f0f2f5", display: "flex", justifyContent: "space-between", fontWeight: 600 }}>
                    <span>Total Deductions</span>
                    <span>₹{selectedPayslip.totalDeductions?.toLocaleString() || 0}</span>
                  </div>
                </Card>
              </Col>
            </Row>

            <div style={{ marginTop: 24, padding: "16px 24px", backgroundColor: "#f6ffed", border: "1px solid #b7eb8f", borderRadius: 8 }}>
              <Flex justify="space-between" align="center">
                <Title level={4} style={{ margin: 0, color: "#389e0d" }}>Net Pay</Title>
                <Title level={3} style={{ margin: 0, color: "#389e0d" }}>₹{selectedPayslip.netPay?.toLocaleString() || 0}</Title>
              </Flex>
            </div>
            
            <Divider />
            <div style={{ textAlign: "center" }}>
              <Text type="secondary" style={{ fontSize: 12 }}>This is a computer-generated payslip and does not require a signature.</Text>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
};

export default Payslips;

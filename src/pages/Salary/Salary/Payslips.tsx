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
  Flex
} from "antd";
import {
  SearchOutlined,
  PrinterOutlined,
  EyeOutlined,
  DownloadOutlined,
  FileTextOutlined
} from "@ant-design/icons";
import dayjs from "dayjs";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { superAdmin, api } from "../../../services/api.services";

const { Title, Text } = Typography;

const Payslips: React.FC = () => {
  const [payslips, setPayslips] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [filterMonth, setFilterMonth] = useState<any>(dayjs());
  
  const [drawerVisible, setDrawerVisible] = useState(false);
  const [selectedPayslip, setSelectedPayslip] = useState<any>(null);

  useEffect(() => {
    fetchPayslips();
  }, []);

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

  const generatePayslipPDF = (data: any) => {
    if (!data) return;
    const doc = new jsPDF();
    
    doc.setFontSize(18);
    doc.text("COMPANY NAME", 105, 15, { align: "center" });
    doc.setFontSize(11);
    doc.text(`Payslip for the month of ${dayjs(data.payMonth).format("MMMM YYYY")}`, 105, 22, { align: "center" });
    
    doc.line(14, 25, 196, 25);
    
    doc.setFontSize(10);
    doc.text(`Employee Name: ${data.employee?.firstName} ${data.employee?.lastName}`, 14, 35);
    doc.text(`Employee ID: ${data.employee?.empNo}`, 14, 42);
    doc.text(`Department: ${data.employee?.department || 'N/A'}`, 14, 49);
    
    doc.text(`Working Days: ${data.workingDays}`, 120, 35);
    doc.text(`Paid Days: ${data.paidDays}`, 120, 42);
    doc.text(`LOP Days: ${data.lopDays}`, 120, 49);
    
    doc.line(14, 55, 196, 55);

    const earnings = data.lines?.filter((l: any) => l.lineType === "EARNING") || [];
    const deductions = data.lines?.filter((l: any) => l.lineType === "DEDUCTION") || [];
    
    autoTable(doc, {
      startY: 60,
      head: [["Earnings", "Amount (INR)"]],
      body: earnings.map((e: any) => [e.variableName, e.amount?.toLocaleString()]),
      foot: [["Total Earnings", data.grossEarnings?.toLocaleString() || "0"]],
      theme: 'grid',
      headStyles: { fillColor: [41, 128, 185] }
    });
    
    const finalY = (doc as any).lastAutoTable.finalY || 60;
    
    autoTable(doc, {
      startY: finalY + 10,
      head: [["Deductions", "Amount (INR)"]],
      body: deductions.map((d: any) => [d.variableName, d.amount?.toLocaleString()]),
      foot: [["Total Deductions", data.totalDeductions?.toLocaleString() || "0"]],
      theme: 'grid',
      headStyles: { fillColor: [192, 57, 43] }
    });
    
    const finalY2 = (doc as any).lastAutoTable.finalY || finalY + 10;
    
    doc.setFontSize(12);
    doc.setTextColor(39, 174, 96);
    doc.text(`Net Pay: INR ${data.netPay?.toLocaleString() || 0}`, 14, finalY2 + 15);
    
    doc.setTextColor(0, 0, 0);
    doc.setFontSize(9);
    doc.text("This is a computer-generated payslip and does not require a signature.", 105, finalY2 + 30, { align: "center" });
    
    doc.save(`Payslip_${data.employee?.empNo}_${dayjs(data.payMonth).format("MMM_YYYY")}.pdf`);
  };

  const handleDownloadTable = async (record: any) => {
    try {
      message.loading({ content: "Generating PDF...", key: "pdf" });
      const res = await api.get(`salary/payslips/${record.employee.empNo}/${record.payMonth}`);
      if (res.data && res.data.data) {
        generatePayslipPDF(res.data.data);
        message.success({ content: "PDF Downloaded", key: "pdf" });
      }
    } catch (err) {
      message.error({ content: "Failed to download payslip", key: "pdf" });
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
          <Button type="text" icon={<DownloadOutlined />} onClick={() => handleDownloadTable(record)} />
        </Space>
      )
    }
  ];

  return (
    <div style={{ padding: 24 }}>
      <Flex justify="space-between" align="center" style={{ marginBottom: 24 }}>
        <div>
          <Title level={2} style={{ margin: 0 }}>Payslips</Title>
          <Text type="secondary">View and manage employee payslips</Text>
        </div>
      </Flex>

      <Card style={{ marginBottom: 24 }}>
        <Space size="large" wrap>
          <div>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Employee Search</div>
            <Input
              placeholder="Search by Emp No..."
              prefix={<SearchOutlined />}
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              onPressEnter={fetchPayslips}
              style={{ width: 250 }}
              allowClear
            />
          </div>
          <div>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Pay Month</div>
            <DatePicker
              picker="month"
              format="MMMM YYYY"
              value={filterMonth}
              onChange={(val) => setFilterMonth(val)}
              style={{ width: 200 }}
              allowClear
            />
          </div>
          <div style={{ marginTop: 22 }}>
            <Button type="primary" onClick={fetchPayslips} loading={loading}>
              Search
            </Button>
          </div>
        </Space>
      </Card>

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
            <Button type="primary" icon={<DownloadOutlined />} onClick={() => generatePayslipPDF(selectedPayslip)}>Download PDF</Button>
          </Space>
        }
      >
        {selectedPayslip && (
          <div style={{ padding: "10px 20px" }}>
            <div style={{ textAlign: "center", marginBottom: 30 }}>
              <Title level={3} style={{ margin: 0 }}>COMPANY NAME</Title>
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

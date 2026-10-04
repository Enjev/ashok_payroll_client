import React, { useEffect, useState } from "react";
import {
  App,
  Breadcrumb,
  Button,
  Card,
  Col,
  DatePicker,
  Flex,
  Form,
  Input,
  InputNumber,
  Row,
  Select,
  Typography,
  Grid,
  Descriptions,
  Radio,
  Tag,
  Space,
  Avatar
} from "antd";
import { ArrowLeftOutlined, HomeOutlined, SaveOutlined } from "@ant-design/icons";
import { useNavigate, useParams } from "react-router-dom";
import dayjs from "dayjs";
import { Salary } from "../../../services/api.services";
import toastService from "../../../utils/toastService";

const { Title, Text } = Typography;
const { useBreakpoint } = Grid;

const RecordManualPayment: React.FC = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const screens = useBreakpoint();
  const isMobile = !screens.md;

  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [loanDetails, setLoanDetails] = useState<any>(null);
  const [fetchingLoan, setFetchingLoan] = useState(false);

  const paymentType = Form.useWatch("paymentType", form);

  useEffect(() => {
    if (id) {
      fetchLoanDetails(id);
    }
  }, [id]);

  const fetchLoanDetails = async (loanId: string) => {
    setFetchingLoan(true);
    try {
      // Re-use listLoans to fetch specific loan details
      const res = await Salary.listLoans({ page: 0, size: 50 });
      const data = res?.data?.content || res?.result?.content || res?.content || [];
      const found = data.find((l: any) => String(l.id) === loanId);
      if (found) {
        setLoanDetails(found);
        form.setFieldValue("amount", found.emiAmount);
      } else {
        toastService.error("Loan details not found");
      }
    } catch (_err) {
      toastService.error("Failed to load loan details");
    } finally {
      setFetchingLoan(false);
    }
  };

  useEffect(() => {
    if (loanDetails) {
      if (paymentType === "PRE_PAYMENT") {
        form.setFieldValue("amount", loanDetails.emiAmount);
      } else if (paymentType === "FULL_CLOSURE") {
        form.setFieldValue("amount", loanDetails.outstandingBalance);
      } else if (paymentType === "PART_PAYMENT") {
        form.setFieldValue("amount", null);
      }
    }
  }, [paymentType, loanDetails, form]);

  const handleFinish = async (values: any) => {
    if (!id) return;
    setLoading(true);
    try {
      const payload = {
        paymentType: values.paymentType,
        amount: values.amount,
        paymentDate: values.paymentDate ? values.paymentDate.format("YYYY-MM-DD") : undefined,
        partPaymentStrategy: values.partPaymentStrategy,
        remarks: values.remarks,
      };

      await Salary.recordManualRepayment(id, payload);

      toastService.success("Manual repayment recorded successfully!");
      navigate("/salary/loans");
    } catch (error: any) {
      toastService.error(error?.message || "Failed to record manual repayment");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ padding: isMobile ? 16 : 24 }} className="salary-loans-page">
      <Row gutter={[16, 16]} align="middle" style={{ marginBottom: 24 }}>
        <Col span={24}>
          {isMobile ? (
            <Flex vertical gap="middle">
              <Flex align="center" gap="large">
                <span
                  onClick={() => navigate(-1)}
                  style={{ cursor: "pointer", color: "black", display: "flex", alignItems: "center", gap: "8px", fontSize: "16px", fontWeight: 500 }}
                >
                  <ArrowLeftOutlined /> Back
                </span>
                <div>
                  <Title level={3} style={{ margin: 0 }}>
                    Record Manual Payment
                  </Title>
                  <Breadcrumb
                    style={{ marginTop: 4 }}
                    items={[
                      { title: <HomeOutlined />, onClick: () => navigate("/") },
                      { title: "Salary", onClick: () => navigate("/salary") },
                      { title: "Loans", onClick: () => navigate("/salary/loans") },
                      { title: "Record Payment" },
                    ]}
                  />
                </div>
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
                    Record Manual Payment
                  </Title>
                  <Breadcrumb
                    style={{ marginTop: 4 }}
                    items={[
                      { title: <HomeOutlined />, onClick: () => navigate("/") },
                      { title: "Salary", onClick: () => navigate("/salary") },
                      { title: "Loans", onClick: () => navigate("/salary/loans") },
                      { title: "Record Payment" },
                    ]}
                  />
                </div>
              </Flex>
            </Flex>
          )}
        </Col>
      </Row>

      <Row gutter={[24, 24]}>
        {/* Left Column: Loan Summary */}
        <Col xs={24} lg={10}>
          <Card title="Loan Summary" variant="borderless" style={{ height: "100%", boxShadow: "0 4px 12px rgba(0, 0, 0, 0.05)" }} loading={fetchingLoan}>
            {loanDetails && (
              <Descriptions column={1} labelStyle={{ fontWeight: 500, color: "#8c8c8c" }}>
                <Descriptions.Item label="Employee">
                  <Space>
                    <Avatar size="small" style={{ backgroundColor: '#1890ff' }}>
                      {loanDetails.empName?.charAt(0)}
                    </Avatar>
                    <Text strong>{loanDetails.empName}</Text>
                    <Text type="secondary">({loanDetails.empNo})</Text>
                  </Space>
                </Descriptions.Item>
                <Descriptions.Item label="Loan Reference">
                  <Tag color="blue">LN-{loanDetails.id}</Tag>
                </Descriptions.Item>
                <Descriptions.Item label="Loan Type">
                  {loanDetails.loanType}
                </Descriptions.Item>
                <Descriptions.Item label="Status">
                  <Tag color="green">{loanDetails.status}</Tag>
                </Descriptions.Item>
                <Descriptions.Item label="Original Principal">
                  ₹{(loanDetails.principal || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                </Descriptions.Item>
                <Descriptions.Item label="Outstanding Balance">
                  <Text strong type="danger">
                    ₹{(loanDetails.outstandingBalance || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                  </Text>
                </Descriptions.Item>
                <Descriptions.Item label="Monthly EMI">
                  ₹{(loanDetails.emiAmount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                </Descriptions.Item>
              </Descriptions>
            )}
          </Card>
        </Col>

        {/* Right Column: Payment Form */}
        <Col xs={24} lg={14}>
          <Card title="Payment Details" variant="borderless" style={{ height: "100%", boxShadow: "0 4px 12px rgba(0, 0, 0, 0.05)" }}>
            <Form 
              form={form} 
              layout="vertical" 
              onFinish={handleFinish} 
              initialValues={{ paymentType: "PRE_PAYMENT", partPaymentStrategy: "REDUCE_TENURE", paymentDate: dayjs() }}
            >
              <Row gutter={16}>
                <Col xs={24} sm={12}>
                  <Form.Item
                    name="paymentType"
                    label="Payment Type"
                    rules={[{ required: true, message: "Please select payment type" }]}
                  >
                    <Select
                      options={[
                        { value: "PRE_PAYMENT", label: "Pre-payment (Pay next EMI early)" },
                        { value: "PART_PAYMENT", label: "Part Payment (Lump sum)" },
                        { value: "FULL_CLOSURE", label: "Full Closure (Pay off remaining balance)" },
                      ]}
                    />
                  </Form.Item>
                </Col>

                <Col xs={24} sm={12}>
                  <Form.Item
                    name="paymentDate"
                    label="Payment Date (Reference)"
                    rules={[{ required: true, message: "Please select payment date" }]}
                  >
                    <DatePicker style={{ width: "100%" }} format="YYYY-MM-DD" />
                  </Form.Item>
                </Col>
              </Row>

              {paymentType === "PART_PAYMENT" && (
                <Form.Item
                  name="partPaymentStrategy"
                  label="Part Payment Strategy"
                  rules={[{ required: true, message: "Please select a strategy" }]}
                >
                  <Radio.Group>
                    <Space direction="vertical">
                      <Radio value="REDUCE_TENURE">Reduce Loan Tenure (Keep EMI same, fewer months)</Radio>
                      <Radio value="REDUCE_EMI">Reduce EMI Amount (Keep months same, lower EMI)</Radio>
                    </Space>
                  </Radio.Group>
                </Form.Item>
              )}

              <Form.Item
                name="amount"
                label="Payment Amount (₹)"
                rules={[
                  { required: true, message: "Please enter the amount" },
                  { type: "number", min: 1, message: "Amount must be greater than 0" }
                ]}
              >
                <InputNumber 
                  style={{ width: "100%", maxWidth: "300px" }} 
                  precision={2} 
                  disabled={paymentType === "FULL_CLOSURE"} 
                  prefix="₹"
                />
              </Form.Item>

              <Form.Item
                name="remarks"
                label="Remarks / Reference Number"
                rules={[{ required: true, message: "Please enter a reference or reason" }]}
              >
                <Input.TextArea rows={3} placeholder="e.g., Cash payment received, or Transaction ID: TXN1234" />
              </Form.Item>

              <Form.Item style={{ textAlign: "right", marginTop: 24, marginBottom: 0 }}>
                <Space>
                  <Button onClick={() => navigate("/salary/loans")}>Cancel</Button>
                  <Button type="primary" htmlType="submit" icon={<SaveOutlined />} loading={loading}>
                    Record Payment
                  </Button>
                </Space>
              </Form.Item>
            </Form>
          </Card>
        </Col>
      </Row>
    </div>
  );
};

export default RecordManualPayment;

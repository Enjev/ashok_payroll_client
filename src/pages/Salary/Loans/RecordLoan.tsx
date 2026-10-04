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
  Switch,
  Space,
  Typography,
  Grid,
} from "antd";
import { ArrowLeftOutlined, HomeOutlined, SaveOutlined } from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import { superAdmin, Salary } from "../../../services/api.services";
import toastService from "../../../utils/toastService";

const { Title } = Typography;
const { useBreakpoint } = Grid;

const RecordLoan: React.FC = () => {
  const navigate = useNavigate();
  const screens = useBreakpoint();
  const isMobile = !screens.md;

  const [form] = Form.useForm();
  const [employees, setEmployees] = useState<any[]>([]);
  const [fetchingEmployees, setFetchingEmployees] = useState(false);
  const [loading, setLoading] = useState(false);

  const [loanTypes, setLoanTypes] = useState<any[]>([]);

  const loanAmount = Form.useWatch("loanAmount", form);

  useEffect(() => {
    const fetchLoanTypes = async () => {
      try {
        const res = await superAdmin.getCommonLookups("LOAN_TYPE");
        setLoanTypes(res?.data || res || []);
      } catch (_err) {
        // Silently fail - loan types will be empty
      }
    };
    fetchLoanTypes();
  }, []);

  // Auto check exempt perquisite calculation if loan amount is under 200,000
  useEffect(() => {
    if (loanAmount !== undefined) {
      if (loanAmount < 200000) {
        form.setFieldValue("exemptPerquisite", true);
      } else {
        form.setFieldValue("exemptPerquisite", false);
      }
    }
  }, [loanAmount, form]);

  const handleSearchEmployees = async (value: string) => {
    if (value.trim().length < 3) {
      setEmployees([]);
      return;
    }
    setFetchingEmployees(true);
    try {
      const res = await superAdmin.searchEmployeesQuick(value);
      const data = res?.data || res || [];
      setEmployees(Array.isArray(data) ? data : []);
    } catch (_error) {
      // Silently fail - employees will be empty
    } finally {
      setFetchingEmployees(false);
    }
  };

  const handleFinish = async (values: any) => {
    setLoading(true);
    try {
      const totalInstallments = Math.ceil(values.loanAmount / values.instalmentAmount);
      
      const selectedEmp = employees.find(e => e.empNo === values.employeeId);

      const payload = {
        empNo: values.employeeId,
        loanTypeLookupId: values.loanTypeId,
        branchId: selectedEmp?.branchId,
        principal: values.loanAmount,
        sanctionedDate: values.disbursementDate.format("YYYY-MM-DD"),
        totalInstallments: totalInstallments,
        interestRate: values.interestRate || 0,
        emiAmount: values.instalmentAmount,
        firstPayMonth: values.repaymentStartDate.format("YYYY-MM"),
        remarks: values.reason,
      };

      await Salary.createLoan(payload);

      toastService.success("Loan recorded successfully!");
      navigate("/salary/loans");
    } catch (error: any) {
      toastService.error(error?.message || "Failed to record loan");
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
                    Record New Loan
                  </Title>
                  <Breadcrumb
                    style={{ marginTop: 4 }}
                    items={[
                      { title: <HomeOutlined />, onClick: () => navigate("/") },
                      { title: "Salary", onClick: () => navigate("/salary") },
                      { title: "Loans", onClick: () => navigate("/salary/loans") },
                      { title: "Record Loan" },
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
                    Record New Loan
                  </Title>
                  <Breadcrumb
                    style={{ marginTop: 4 }}
                    items={[
                      { title: <HomeOutlined />, onClick: () => navigate("/") },
                      { title: "Salary", onClick: () => navigate("/salary") },
                      { title: "Loans", onClick: () => navigate("/salary/loans") },
                      { title: "Record Loan" },
                    ]}
                  />
                </div>
              </Flex>
            </Flex>
          )}
        </Col>
      </Row>

      <Form form={form} layout="vertical" onFinish={handleFinish} initialValues={{ exemptPerquisite: false }}>
        <Row gutter={[24, 24]}>
          {/* Left Column: Loan & Employee Details */}
          <Col xs={24} lg={12}>
            <Card title="Loan & Employee Details" variant="borderless" style={{ height: "100%", boxShadow: "0 4px 12px rgba(0, 0, 0, 0.05)" }}>
              <Form.Item
                name="employeeId"
                label="Select Employee"
                rules={[{ required: true, message: "Please select an employee" }]}
              >
                <Select
                  showSearch
                  placeholder="Search by ID or Name"
                  filterOption={false}
                  onSearch={handleSearchEmployees}
                  loading={fetchingEmployees}
                  notFoundContent={fetchingEmployees ? "Searching..." : "Type at least 3 characters"}
                  options={employees.map((emp) => ({
                    value: emp.empNo,
                    label: `${emp.empNo} - ${emp.empName}`,
                  }))}
                />
              </Form.Item>

              <Form.Item
                name="loanTypeId"
                label="Loan Type"
                rules={[{ required: true, message: "Please select a loan type" }]}
              >
                <Select
                  placeholder="Select Loan Type"
                  options={loanTypes.map((type) => ({
                    value: type.lookupId || type.id,
                    label: type.lookupValue || type.name,
                  }))}
                />
              </Form.Item>

              <Form.Item
                name="disbursementDate"
                label="Disbursement Date"
                rules={[{ required: true, message: "Please select disbursement date" }]}
              >
                <DatePicker style={{ width: "100%" }} format="YYYY-MM-DD" />
              </Form.Item>

              <Form.Item name="paidThroughAccount" label="Paid Through Account">
                <Select
                  placeholder="Select Account"
                  options={[
                    { value: "HDFC Bank A/c 2020", label: "HDFC Bank A/c 2020" },
                    { value: "ICICI Bank A/c 1010", label: "ICICI Bank A/c 1010" },
                    { value: "SBI Bank A/c 5050", label: "SBI Bank A/c 5050" },
                    { value: "Cash", label: "Petty Cash Account" },
                  ]}
                />
              </Form.Item>

              <Form.Item
                name="reason"
                label="Reason for Providing Loan"
                rules={[{ required: true, message: "Please enter a reason" }]}
                style={{ marginBottom: 0 }}
              >
                <Input.TextArea rows={3} placeholder="Reason or remarks regarding the loan" />
              </Form.Item>
            </Card>
          </Col>

          {/* Right Column: Repayment & Perquisites */}
          <Col xs={24} lg={12}>
            <Card title="Repayment & Perquisites" variant="borderless" style={{ height: "100%", boxShadow: "0 4px 12px rgba(0, 0, 0, 0.05)" }}>
              <Form.Item
                name="interestRate"
                  label="Interest Rate (%)"
                  initialValue={0}
                  rules={[{ required: true, message: "Please enter the interest rate" }]}
                >
                  <InputNumber min={0} max={100} precision={2} style={{ width: "100%" }} placeholder="e.g., 0.00" />
                </Form.Item>

                <Form.Item
                  name="loanAmount"
                label="Loan Amount (₹)"
                rules={[{ required: true, message: "Please enter the loan amount" }]}
              >
                <InputNumber min={1} precision={2} style={{ width: "100%" }} placeholder="e.g., 50000.00" />
              </Form.Item>

              <Form.Item
                name="repaymentStartDate"
                label="Repayment Start Month"
                rules={[{ required: true, message: "Please select repayment start month" }]}
              >
                <DatePicker picker="month" style={{ width: "100%" }} format="YYYY-MM" />
              </Form.Item>

              <Form.Item
                name="instalmentAmount"
                label="Monthly Instalment Amount (₹)"
                dependencies={["loanAmount"]}
                rules={[
                  { required: true, message: "Please enter instalment amount" },
                  ({ getFieldValue }) => ({
                    validator(_, value) {
                      const amount = getFieldValue("loanAmount");
                      if (value && amount && Number(value) > Number(amount)) {
                        return Promise.reject(new Error("Instalment cannot exceed the loan amount"));
                      }
                      if (value !== undefined && value !== null && Number(value) <= 0) {
                        return Promise.reject(new Error("Instalment must be greater than zero"));
                      }
                      return Promise.resolve();
                    },
                  }),
                ]}
              >
                <InputNumber min={1} precision={2} style={{ width: "100%" }} placeholder="e.g., 5000.00" />
              </Form.Item>

              <Form.Item
                name="exemptPerquisite"
                label="Exempt Perquisite Calculation?"
                valuePropName="checked"
              >
                <Switch checkedChildren="Exempted" unCheckedChildren="Taxable" />
              </Form.Item>
            </Card>
          </Col>

          {/* Form Actions */}
          <Col span={24} style={{ textAlign: "right", marginTop: 12 }}>
            <Space>
              <Button onClick={() => navigate("/salary/loans")}>Cancel</Button>
              <Button type="primary" htmlType="submit" icon={<SaveOutlined />} loading={loading}>
                Record Loan
              </Button>
            </Space>
          </Col>
        </Row>
      </Form>
    </div>
  );
};

export default RecordLoan;


import React, { useEffect, useState } from "react";
import {
  Card,
  Form,
  Input,
  Avatar,
  DatePicker,
  Select,
  Button,
  Space,
  Row,
  Col,
  Typography,
  Divider,
  Spin,
  Upload,
} from "antd";
import {
  ArrowLeftOutlined,
  CheckCircleOutlined,
  ArrowRightOutlined,
  UserOutlined,
  UploadOutlined,
} from "@ant-design/icons";
import { useNavigate, useParams } from "react-router-dom";
import dayjs from "dayjs";
import "./ExitProcess.css";
import { superAdmin } from "../../../services/api.services";
import toastService from "../../../utils/toastService";

const { Title, Text } = Typography;
const { TextArea } = Input;

const InfoRow = ({ label, value }: { label: string; value: any }) => (
  <Row style={{ marginBottom: 12 }}>
    <Col span={12}>
      <Text strong style={{ color: "#595959" }}>{label}</Text>
    </Col>
    <Col span={12}>
      <Text style={{ color: "#262626" }}>{value || "-"}</Text>
    </Col>
  </Row>
);

const exitReasonOptions = [
  { label: "Voluntary Resignation", value: "voluntary_resignation" },
  { label: "Termination", value: "termination" },
  { label: "Retirement", value: "retirement" },
  { label: "Contract End", value: "contract_end" },
  { label: "Other", value: "other" },
];

export const ExitProcess: React.FC = () => {
  const navigate = useNavigate();
  const { employeeId } = useParams<{ employeeId: string }>();
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [showOtherReason, setShowOtherReason] = useState(false);
  const [employeeLoading, setEmployeeLoading] = useState(false);
  const [resignationFile, setResignationFile] = useState<File | null>(null);
  const [employeeSummary, setEmployeeSummary] = useState<{
    empNo: string;
    firstName: string;
    lastName?: string;
    gender: string;
    designation: string;
    department: string;
    dateOfJoining: string;
    photoSrc?: string;
  } | null>(null);

  useEffect(() => {
    if (!employeeId) return;

    const run = async () => {
      setEmployeeLoading(true);
      try {
        const empRes = await superAdmin.getEmployeeById(employeeId);
        const payload = empRes?.data || empRes?.result || empRes;
        const employee = payload?.employee || payload || {};
        const job = payload?.employeeJob || payload?.jobDetail || {};

        const photoCandidate =
          employee?.photoUrl ||
          employee?.photoURL ||
          employee?.employeePhotoUrl ||
          employee?.employeePhotoURL ||
          employee?.photo ||
          employee?.employeePhoto;
        const resolvedPhotoSrc =
          typeof photoCandidate === "string" &&
            (photoCandidate.startsWith("http") || photoCandidate.startsWith("data:image/") || photoCandidate.startsWith("blob:"))
            ? photoCandidate
            : undefined;

        setEmployeeSummary({
          empNo: employee?.empNo || employee?.employeeNo || employee?.employeeId || String(employeeId),
          firstName: employee?.firstName || "-",
          lastName: employee?.lastName || "",
          gender: employee?.gender || "-",
          designation: job?.designationName || job?.designation || "-",
          department: job?.departmentName || job?.department || "-",
          dateOfJoining: job?.dateOfJoining
            ? dayjs(job.dateOfJoining).format("DD/MM/YYYY")
            : "-",
          photoSrc: resolvedPhotoSrc,
        });

        // Prefill personal email address from contact details
        const emailToPrefill = employee?.emailId || employee?.resEmailId || payload?.employee?.emailId || payload?.employee?.resEmailId || "";

        console.log("PREFILL DEBUG: ", {
          employee,
          payload,
          emailToPrefill,
          formIsBound: !!form
        });

        form.setFieldsValue({
          personalEmailAddress: emailToPrefill,
        });
      } catch (err: any) {
        toastService.error(err?.message || "Failed to load employee details");
        setEmployeeSummary({
          empNo: String(employeeId),
          firstName: "-",
          gender: "-",
          designation: "-",
          department: "-",
          dateOfJoining: "-",
        });
      } finally {
        setEmployeeLoading(false);
      }
    };

    run();
  }, [employeeId]);

  const handleReasonChange = (value: string) => {
    setShowOtherReason(value === "other");
    if (value !== "other") {
      form.setFieldValue("otherReason", undefined);
    }
  };

  const handleProceed = async (values: any) => {
    try {
      setLoading(true);

      if (!employeeId) {
        toastService.error("No employee ID provided");
        return;
      }

      const exitData = {
        lastWorkingDay: values.lastWorkingDay.format("YYYY-MM-DD"),
        reasonForExit: values.reasonForExit,
        otherReason: values.reasonForExit === "other" ? values.otherReason : undefined,
        personalEmailAddress: values.personalEmailAddress,
        notes: values.notes,
      };

      // Make API call to backend
      const res = await superAdmin.initiateExitProcess(employeeId, exitData);
      console.log("Exit Process Data:", exitData);
      
      const payload = res?.data || res?.result || res;
      const exitId = payload?.id;

      toastService.success("Exit process initiated successfully");

      // Navigate to Final Settlement Payroll page
      if (exitId) {
          navigate(`/employee/${employeeId}/exit-process/${exitId}/settlement`);
      } else {
          // Fallback if ID is not immediately available
          navigate(`/employee/${employeeId}/exit-process`);
      }
    } catch (error: any) {
      console.error("Error:", error);
      toastService.error(error?.message || "Failed to initiate exit process");
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    navigate(-1);
  };

  return (
    <div className="exit-process-container">
      <Row gutter={[16, 16]} className="exit-process-header">
        <Col flex="auto" style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <Button
            type="text"
            icon={<ArrowLeftOutlined />}
            onClick={handleCancel}
            className="exit-process-back-btn"
            style={{ fontSize: "16px", fontWeight: 500 }}
          >
          </Button>
          <Divider type="vertical" style={{ height: "24px", margin: 0 }} />
          <Typography.Title level={4} style={{ margin: 0 }}>
            Employee Exit Process
          </Typography.Title>
        </Col>
      </Row>

      <Row gutter={[16, 16]} className="exit-process-content">
        <Col xs={24} lg={14}>
          <Card className="exit-process-card">
            <Divider orientation="left" orientationMargin={0}>
              <Space>
                <CheckCircleOutlined style={{ color: "#52c41a", fontSize: "18px" }} />
                <Text strong>Exit Details</Text>
              </Space>
            </Divider>

            <Form
              form={form}
              layout="vertical"
              onFinish={handleProceed}
              autoComplete="off"
              className="exit-process-form"
            >
              <Form.Item
                label="Last Working Day"
                name="lastWorkingDay"
                rules={[
                  { required: true, message: "Please select last working day" },
                ]}
              >
                <DatePicker
                  style={{ width: "100%" }}
                  placeholder="Select last working day"
                />
              </Form.Item>

              <Form.Item
                label="Reason for Exit"
                name="reasonForExit"
                rules={[
                  { required: true, message: "Please select reason for exit" },
                ]}
              >
                <Select
                  placeholder="Select reason for exit"
                  options={exitReasonOptions}
                  onChange={handleReasonChange}
                />
              </Form.Item>

              {showOtherReason && (
                <Form.Item
                  label="Please Specify Other Reason"
                  name="otherReason"
                  rules={[
                    {
                      required: true,
                      message: "Please specify the reason",
                    },
                    { min: 5, message: "Reason must be at least 5 characters" },
                    { max: 255, message: "Reason must not exceed 255 characters" },
                  ]}
                >
                  <Input placeholder="Enter the reason for exit" maxLength={255} />
                </Form.Item>
              )}

              <Form.Item
                label="Personal Email Address"
                name="personalEmailAddress"
                rules={[
                  {
                    required: true,
                    message: "Please enter personal email address",
                  },
                  {
                    type: "email",
                    message: "Please enter a valid email address",
                  },
                ]}
              >
                <Input type="email" placeholder="Enter personal email address" />
              </Form.Item>

              <Form.Item
                label="Notes"
                name="notes"
                rules={[
                  {
                    min: 5,
                    message: "Notes must be at least 5 characters",
                  },
                ]}
              >
                <TextArea
                  placeholder="Enter internal comments for initiating the exit process"
                  rows={4}
                />
              </Form.Item>

              <Form.Item
                label="Resignation Letter (Optional)"
                name="resignationLetter"
                valuePropName="fileList"
                getValueFromEvent={(e) => Array.isArray(e) ? e : e?.fileList}
              >
                <Upload
                  beforeUpload={(file) => {
                    setResignationFile(file);
                    return false;
                  }}
                  onRemove={() => setResignationFile(null)}
                  maxCount={1}
                  accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                >
                  <Button icon={<UploadOutlined />}>Upload Resignation Letter</Button>
                </Upload>
              </Form.Item>

              <Divider style={{ margin: "24px 0" }} />

              <Row gutter={[16, 16]} justify="end">
                <Col>
                  <Button onClick={handleCancel} size="large">
                    Cancel
                  </Button>
                </Col>
                <Col>
                  <Button
                    type="primary"
                    htmlType="submit"
                    size="large"
                    loading={loading}
                  >
                    Proceed
                  </Button>
                </Col>
              </Row>
            </Form>
          </Card>
        </Col>

        <Col xs={24} lg={10}>
          <Card className="exit-process-card">
            <Divider orientation="left" orientationMargin={0}>
              <Text strong>Employee Details</Text>
            </Divider>

            <Spin spinning={employeeLoading}>
              <Row gutter={[16, 16]} align="middle" className="exit-process-employee-summary">
                <Col flex="none">
                  <Avatar
                    size={88}
                    src={employeeSummary?.photoSrc}
                    icon={<UserOutlined />}
                  />
                </Col>
                <Col flex="auto">
                  <div className="exit-process-employee-summary-fields">
                    <InfoRow label="Emp. ID" value={employeeSummary?.empNo || employeeId || "-"} />
                    <InfoRow 
                      label="Name" 
                      value={employeeSummary?.lastName 
                        ? `${employeeSummary?.firstName || "-"} ${employeeSummary?.lastName}` 
                        : employeeSummary?.firstName || "-"
                      } 
                    />
                    <InfoRow label="Gender" value={employeeSummary?.gender || "-"} />
                    <InfoRow label="Designation" value={employeeSummary?.designation || "-"} />
                    <InfoRow label="Department" value={employeeSummary?.department || "-"} />
                    <InfoRow label="Date of Joining" value={employeeSummary?.dateOfJoining || "-"} />
                  </div>
                </Col>
              </Row>
            </Spin>
          </Card>
        </Col>
      </Row>
    </div>
  );
};





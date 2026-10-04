import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeftOutlined,
  HomeOutlined,
  SearchOutlined
} from "@ant-design/icons";
import {
  Alert,
  Breadcrumb,
  Button,
  Card,
  Col,
  DatePicker,
  Form,
  Grid,
  Input,
  Row,
  Select,
  TimePicker,
  Typography,
} from "antd";
import type { Dayjs } from "dayjs";
import dayjs from "dayjs";
import toastService from "../../../utils/toastService";
import { permissionService, superAdmin } from "../../../services/api.services";
import { useAuth } from "../../../route/AppContext";
import "./ApplyPermission.css";

const { Title, Text } = Typography;
const { TextArea } = Input;
const { useBreakpoint } = Grid;

const ApplyPermission: React.FC = () => {
  const navigate = useNavigate();
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  const [form] = Form.useForm();

  const [loading, setLoading] = useState(false);
  const [empNo, setEmpNo] = useState<string>("");
  const [selectedType, setSelectedType] = useState<string>("PERMISSION");
  const [employees, setEmployees] = useState<any[]>([]);

  const { user: currentUser } = useAuth();

  useEffect(() => {
    // Determine empNo from currentUser with fallbacks
    const derivedEmpNo = currentUser?.empNo || (currentUser as any)?.employeeNo || currentUser?.email || "";

    if (derivedEmpNo) {
      setEmpNo(derivedEmpNo);
      fetchApproverInfo(derivedEmpNo);
    }
  }, [currentUser]);

  const fetchApproverInfo = async (empNo: string) => {
    try {
      setLoading(true);

      // Call new approver info endpoint
      const resp = await permissionService.getApproverInfo(empNo);

      console.log("Approver Info Response:", resp);

      // Backend returns { status: "success", data: {...} }
      if ((resp?.status === "success" || resp?.success) && resp?.data) {
        const approverData = resp.data;

        if (approverData.approverFound) {
          if (approverData.approvers && approverData.approvers.length > 0) {
            setEmployees(
              approverData.approvers.map((app: any) => ({
                empNo: app.empNo,
                firstName: app.name,
                lastName: "",
              }))
            );
          } else if (approverData.approverEmpNo) {
            setEmployees([
              {
                empNo: approverData.approverEmpNo,
                firstName: approverData.approverName || approverData.approverEmpNo,
                lastName: "",
              },
            ]);
          }

          if (approverData.approverEmpNo) {
            form.setFieldsValue({
              approverEmpNo: approverData.approverEmpNo,
            });
          }
        } else {
          toastService.warning("No reporting manager configured");
        }
      } else {
        throw new Error("Invalid response format");
      }
    } catch (e) {
      console.error("Error fetching approver info:", e);
      toastService.warning("Unable to fetch approver details");
    } finally {
      setLoading(false);
    }
  };

  const calculateDuration = () => {
    const fromTime = form.getFieldValue("fromTime");
    const toTime = form.getFieldValue("toTime");
    const permType = form.getFieldValue("permType");

    if (fromTime && toTime) {
      const minutes = toTime.diff(fromTime, "minute");
      const MAX_DURATION_MINS = 120;
      
      if (minutes <= 0) {
        form.setFieldsValue({ durationMinutes: 0 });
        form.setFields([
          {
            name: "toTime",
            errors: ["End time must be after start time"],
          },
        ]);
        toastService.error("End time must be after start time");
      } else if (permType === "PERMISSION" && minutes > MAX_DURATION_MINS) {
        form.setFieldsValue({ durationMinutes: minutes });
        form.setFields([
          {
            name: "toTime",
            errors: [`Permission duration cannot exceed ${MAX_DURATION_MINS} minutes (2 hours)`],
          },
        ]);
        toastService.error(`Permission duration is limited to maximum ${MAX_DURATION_MINS} minutes (2 hours)`);
      } else {
        form.setFields([
          {
            name: "toTime",
            errors: [],
          },
        ]);
        form.setFieldsValue({ durationMinutes: minutes });
      }
    }
  };

  const handleSubmit = async () => {
    try {
      setLoading(true);
      const values = await form.validateFields();

      const fromTime = values.fromTime;
      const toTime = values.toTime;
      const permType = values.permType;
      const durationMins = toTime.diff(fromTime, "minute");
      
      if (durationMins <= 0) {
        toastService.error("End time must be after start time. Negative hours are not allowed.");
        setLoading(false);
        return;
      }

      if (permType === "PERMISSION" && durationMins > 120) {
        toastService.error("Permission duration cannot exceed 120 minutes (2 hours)");
        setLoading(false);
        return;
      }

      const currentEmpNo = empNo || currentUser?.empNo || (currentUser as any)?.employeeNo || currentUser?.email;

      if (!currentEmpNo) {
        console.error("Submit: No empNo found");
        toastService.error("Employee identification not found. Please wait for profile to load or login again.");
        setLoading(false);
        return;
      }

      const payload: any = {
        empNo: currentEmpNo,
        reqType: values.permType,
        reqDate: values.permDate.format("YYYY-MM-DD"),
        fromTime: values.fromTime.format("HH:mm:ss"),
        toTime: values.toTime.format("HH:mm:ss"),
        reason: values.reason,
        approverEmpNo: values.approverEmpNo,
      };

      console.log("Submit: Sending payload to backend:", payload);

      const resp = await permissionService.applyPermission(payload);

      if (resp?.status === "success" || resp?.data) {
        toastService.success("Permission/On-Duty application submitted successfully");
        form.resetFields();
        navigate("/permission?tab=history");
      } else {
        toastService.error(resp?.message || "Failed to submit application");
      }
    } catch (error: any) {
      if (error.errorFields) {
        return;
      }
      console.error("Error applying permission:", error);
      toastService.error(error.message || "Failed to submit application");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="apply-permission-tab-content">
      {/* Form */}
      <Card>
        <Form form={form} layout="vertical" onFinish={handleSubmit}>
          <Row gutter={[16, 16]}>
            <Col xs={24} md={12}>
              <Form.Item label="Employee ID">
                <Input value={empNo} disabled />
              </Form.Item>
            </Col>

            <Col xs={24} md={12}>
              <Form.Item
                name="permType"
                label="Type"
                rules={[{ required: true, message: "Please select type" }]}
                initialValue="PERMISSION"
              >
                <Select
                  onChange={(value) => {
                    setSelectedType(value);
                    form.setFieldsValue({
                      fromTime: null,
                      toTime: null,
                      durationMinutes: 0,
                    });
                  }}
                  showSearch
                  optionFilterProp="children"
                >
                  <Select.Option value="PERMISSION">Permission</Select.Option>
                  <Select.Option value="ON_DUTY">On-Duty</Select.Option>
                </Select>
              </Form.Item>
            </Col>

            <Col xs={24} md={12}>
              <Form.Item
                name="permDate"
                label="Date"
                rules={[{ required: true, message: "Please select date" }]}
              >
                <DatePicker style={{ width: "100%" }} format="DD-MM-YYYY" />
              </Form.Item>
            </Col>

            <Col xs={24} md={12}>


              <Form.Item
                name="approverEmpNo"
                label="Reporting To (Approver)"
                tooltip="This permission will be sent to your reporting officer for approval. It is pre-filled with your reporting manager."
                rules={[{ required: true, message: "Please select a reporting manager" }]}
              >
                <Select
                  showSearch
                  placeholder="Select Reporting"
                  allowClear
                  loading={loading}
                  suffixIcon={<SearchOutlined />}
                  filterOption={(input, option) => {
                    const childrenStr = Array.isArray(option?.children) 
                      ? option?.children.join('') 
                      : (option?.children ?? '').toString();
                    return (childrenStr || '').toLowerCase().includes((input || '').toLowerCase());
                  }}
                >
                  {employees.map((emp) => (
                    <Select.Option key={emp.empNo} value={emp.empNo}>
                      {emp.firstName} {emp.lastName || ''} ({emp.empNo})
                    </Select.Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>

            <Col xs={24} md={8}>
              <Form.Item
                name="fromTime"
                label="From Time"
                rules={[
                  { required: true, message: "Please select from time" },
                  {
                    validator: (_, value) => {
                      const toTime = form.getFieldValue("toTime");
                      if (value && toTime) {
                        const minutes = toTime.diff(value, "minute");
                        if (minutes <= 0) {
                          return Promise.reject(new Error("End time must be after start time"));
                        }
                      }
                      return Promise.resolve();
                    },
                  },
                ]}
              >
                <TimePicker
                  style={{ width: "100%" }}
                  format="hh:mm A"
                  use12Hours
                  onChange={() => {
                    calculateDuration();
                    form.validateFields(["toTime"]);
                  }}
                />
              </Form.Item>
            </Col>

            <Col xs={24} md={8}>
              <Form.Item
                name="toTime"
                label="To Time"
                rules={[
                  { required: true, message: "Please select to time" },
                  {
                    validator: (_, value) => {
                      const fromTime = form.getFieldValue("fromTime");
                      const permType = form.getFieldValue("permType");
                      if (fromTime && value) {
                        const minutes = value.diff(fromTime, "minute");
                        if (minutes <= 0) {
                          return Promise.reject(new Error("End time must be after start time"));
                        }
                        if (permType === "PERMISSION" && minutes > 120) {
                          return Promise.reject(new Error("Permission duration cannot exceed 120 minutes (2 hours)"));
                        }
                      }
                      return Promise.resolve();
                    },
                  },
                ]}
              >
                <TimePicker
                  style={{ width: "100%" }}
                  format="hh:mm A"
                  use12Hours
                  onChange={calculateDuration}
                />
              </Form.Item>
            </Col>

            <Col xs={24} md={8}>
              <Form.Item
                name="durationMinutes"
                label="Duration"
                rules={[{ required: true, message: "Duration is required" }]}
              >
                <Input disabled placeholder="Auto Calculated" />
              </Form.Item>
            </Col>

            <Col xs={24}>
              <Form.Item
                name="reason"
                label="Reason"
                rules={[{ required: false }]}
              >
                <TextArea
                  rows={4}
                  placeholder={`Describe the reason for ${selectedType === "PERMISSION" ? "permission" : "on-duty"} (optional)`}
                  maxLength={500}
                  showCount
                />
              </Form.Item>
            </Col>

            <Col xs={24}>
              <Form.Item>
                <Button type="primary" htmlType="submit" loading={loading} size="large">
                  Submit Application
                </Button>
                <Button
                  style={{ marginLeft: 8 }}
                  onClick={() => form.resetFields()}
                >
                  Reset
                </Button>
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Card>
    </div>
  );
};

export default ApplyPermission;

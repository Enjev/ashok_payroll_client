import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeftOutlined,
  HomeOutlined,
  SearchOutlined,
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
  InputNumber,
  Row,
  Select,
  Typography,
  Upload,
  message,
  Spin
} from "antd";
import { UploadOutlined } from "@ant-design/icons";
import type { Dayjs } from "dayjs";
import dayjs from "dayjs";
import toastService from "../../../utils/toastService";
import { leaveService, superAdmin, fileUploadService } from "../../../services/api.services";
import { useAuth } from "../../../route/AppContext";
import "../LeaveApply/LeaveApply.css";
import { previewUploadFile } from "../../../utils/previewUploadFile";

const { Title, Text } = Typography;
const { TextArea } = Input;
const { RangePicker } = DatePicker;
const { useBreakpoint } = Grid;

const ApplyLeaveForm: React.FC = () => {
  const navigate = useNavigate();
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  const [form] = Form.useForm();

  const { user } = useAuth();
  const [leaveTypes, setLeaveTypes] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedLeaveType, setSelectedLeaveType] = useState<any>(null);
  const [leaveBalances, setLeaveBalances] = useState<any[]>([]);
  const [selectedLeaveBalance, setSelectedLeaveBalance] = useState<any>(null);
  // Day count comes from the server (week-offs and public holidays are not charged).
  const [daysNote, setDaysNote] = useState<string | null>(null);
  const [daysError, setDaysError] = useState(false);
  const calcTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const calcSeq = useRef(0);

  useEffect(() => {
    fetchLeaveTypes();
    const currentEmpNo = user?.empNo;
    if (currentEmpNo) {
      fetchUserProfileDetails(currentEmpNo);
      fetchApproverInfo(currentEmpNo);
      fetchLeaveBalances(currentEmpNo);
    }
  }, [user]);

  const fetchUserProfileDetails = async (empNo: string) => {
    try {
      setLoading(true);
      const resp = await superAdmin.getEmployeeById(empNo);
      const data = resp?.data || resp?.result || resp;

      const employee = data.employee || {};

      // Auto-fill phone only
      form.setFieldsValue({
        contactDuringLeave: employee.mobile || employee.mobileNo || "",
      });
    } catch (e: any) {
      console.error("Error fetching user profile:", e);
      toastService.error("Failed to load user profile details");
    } finally {
      setLoading(false);
    }
  };

  const fetchApproverInfo = async (empNo: string) => {
    try {
      console.log("Fetching approver info for employee:", empNo);
      const resp = await leaveService.getApproverInfo(empNo);
      console.log("Approver info response:", resp);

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
          console.warn("Approver not found in response:", approverData);
          toastService.warning("No auto-approver found. Fetching employee list for manual selection...");
          fetchEmployees(); // Fallback to manual list
        }
      } else {
        fetchEmployees(); // Fallback to manual list
      }
    } catch (e: any) {
      console.error("Error fetching approver info:", e);
      const msg = typeof e === 'string' ? e : (e.response?.data?.message || e.message || "Could not fetch approver info");
      toastService.warning(msg + ". Please select an approver manually.");
      fetchEmployees();
    }
  };

  const fetchEmployees = async (query: string = "") => {
    try {
      setLoading(true);
      const resp = await superAdmin.searchEmployeesQuick(query);
      const data = resp?.data?.result || resp?.data?.content || resp?.data || [];
      
      const formattedEmps = data.map((emp: any) => ({
        empNo: emp.empNo || emp.employeeNo,
        firstName: emp.firstName || emp.name || emp.empName,
        lastName: emp.lastName || "",
      }));
      
      setEmployees(formattedEmps);
    } catch (e: any) {
      console.error("Error fetching employees:", e);
      toastService.error("Failed to load employee list");
    } finally {
      setLoading(false);
    }
  };

  // Calculate current financial year (assuming April start)
  const getCurrentFinancialYear = () => {
    const today = dayjs();
    const year = today.year();
    const month = today.month() + 1; // dayjs months are 0-indexed

    if (month >= 4) {
      return `${year}-${(year + 1).toString().slice(-2)}`;
    } else {
      return `${year - 1}-${year.toString().slice(-2)}`;
    }
  };

  // Fetch leave balances for all leave types
  const fetchLeaveBalances = async (empNo: string) => {
    try {
      const financialYear = getCurrentFinancialYear();
      const resp = await leaveService.getLeaveBalance(empNo, financialYear);

      let data = [];
      if (resp && Array.isArray(resp.data)) {
        data = resp.data;
      } else if (Array.isArray(resp)) {
        data = resp;
      }
      setLeaveBalances(data);
    } catch (e: any) {
      console.error("Error fetching leave balances:", e);
      // Don't show error toast - balances are optional, graceful degradation
    }
  };

  const fetchLeaveTypes = async () => {
    try {
      const resp = await leaveService.getActiveLeaveTypes();
      let data = [];
      if (resp && Array.isArray(resp.data)) {
        data = resp.data;
      } else if (Array.isArray(resp)) {
        data = resp;
      }
      setLeaveTypes(data);
    } catch (e: any) {
      console.error("Error fetching leave types:", e);
      const msg = typeof e === 'string' ? e : (e.response?.data?.message || e.message || "Failed to fetch leave types");
      toastService.error(msg);
    }
  };

  const handleLeaveTypeChange = (leaveTypeId: number) => {
    const selected = leaveTypes.find((lt) => lt.leaveTypeId === leaveTypeId);
    setSelectedLeaveType(selected);

    // Find balance for this leave type
    const balance = leaveBalances.find((b) => b.leaveTypeId === leaveTypeId);
    if (balance) {
      setSelectedLeaveBalance(balance);
    } else {
      setSelectedLeaveBalance(null);
    }
  };

  const handleSubmit = async () => {
    try {
      setLoading(true);
      const values = await form.validateFields();
      const fromDate = values.fromDate;
      const toDate = values.toDate;

      const currentEmpNo = (values.empNo || user?.empNo || "").trim();

      console.log("Submitting leave for employee:", currentEmpNo);

      if (!currentEmpNo) {
        toastService.error("Your account is not linked to an employee record, so leave cannot be applied. Please contact HR.");
        setLoading(false);
        return;
      }

      // The server is the source of truth for the day count (working days only)
      const fromPortion = values.fromDayPortion || "FULL";
      const toPortion = values.toDayPortion || "FULL";
      let finalDays = 0;
      try {
        const calc = await leaveService.calculateLeaveDays(
          currentEmpNo, fromDate.format("YYYY-MM-DD"), toDate.format("YYYY-MM-DD"), fromPortion, toPortion);
        finalDays = Number(calc?.numberOfDays || 0);
        if (finalDays <= 0) {
          toastService.error(calc?.message || "Leave duration must be greater than 0 days");
          setLoading(false);
          return;
        }
      } catch (e: any) {
        toastService.error(typeof e === "string" ? e : "Could not calculate the leave days. Please try again.");
        setLoading(false);
        return;
      }

      // Single-day half-day logic check: portions must match for 0.5 days
      if (fromDate.isSame(toDate, 'day') && finalDays === 0.5) {
        if (values.fromDayPortion !== values.toDayPortion) {
          toastService.error("For single day half-day leave, from and to day portions must match");
          setLoading(false);
          return;
        }
      }

      if (selectedLeaveBalance && finalDays > (selectedLeaveBalance.availableBalance || 0)) {
        toastService.error(`Requested leave (${finalDays} days) exceeds available balance (${selectedLeaveBalance.availableBalance || 0} days)`);
        setLoading(false);
        return;
      }

      let payload: any;
      const file = values.attachment?.fileList?.[0]?.originFileObj || values.attachment?.file;

      if (file) {
        let uploadedFileUrl = null;
        const uploadResp = await fileUploadService.uploadFile(file, "documents");
        uploadedFileUrl = uploadResp?.data?.key || uploadResp?.data?.url || (typeof uploadResp?.data === 'string' ? uploadResp.data : null) || uploadResp?.result || null;

        payload = {
          empNo: currentEmpNo,
          leaveTypeId: values.leaveTypeId,
          fromDate: fromDate.format("YYYY-MM-DD"),
          toDate: toDate.format("YYYY-MM-DD"),
          fromDayPortion: values.fromDayPortion || "FULL",
          toDayPortion: values.toDayPortion || "FULL",
          numberOfDays: finalDays,
          reason: values.reason,
          approverEmpNo: values.approverEmpNo,
          alternateContactName: values.contactDuringLeave,
          attachmentPath: uploadedFileUrl
        };
      } else {
        // Standard JSON payload
        payload = {
          empNo: currentEmpNo,
          leaveTypeId: values.leaveTypeId,
          fromDate: fromDate.format("YYYY-MM-DD"),
          toDate: toDate.format("YYYY-MM-DD"),
          fromDayPortion: values.fromDayPortion || "FULL",
          toDayPortion: values.toDayPortion || "FULL",
          numberOfDays: finalDays,
          reason: values.reason,
          approverEmpNo: values.approverEmpNo,
          alternateContactName: values.contactDuringLeave,
        };
      }

      const resp = await leaveService.applyLeave(payload);

      if (resp?.status === "success" || resp?.data) {
        toastService.success("Leave application submitted successfully");
        form.resetFields();
        setSelectedLeaveType(null);
        setDaysNote(null);
        navigate("/leave/apply?view=history");
      } else {
        // Priority: show the actual message from backend API
        const msg = resp?.message || resp?.data?.message || "Failed to submit leave application";
        toastService.error(msg);
      }
    } catch (error: any) {
      if (error.errorFields) {
        return;
      }
      console.error("Error applying leave:", error);
      
      // Handle the error message correctly (api.services throws message string)
      const errorMsg = typeof error === 'string' 
        ? error 
        : (error.response?.data?.message || error.message || "Failed to submit leave application");
        
      toastService.error(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  // Debounced: asks the server how many working days the range costs and shows that number.
  const calculateDays = () => {
    if (calcTimer.current) clearTimeout(calcTimer.current);
    const values = form.getFieldsValue();
    const fromDate = values.fromDate;
    const toDate = values.toDate;
    const empNo = (values.empNo || user?.empNo || "").trim();

    if (!fromDate || !toDate || !empNo) {
      calcSeq.current++;
      form.setFieldsValue({ totalDays: 0 });
      setDaysNote(null);
      setDaysError(false);
      return;
    }
    if (toDate.isBefore(fromDate, "day")) {
      calcSeq.current++;
      form.setFieldsValue({ totalDays: 0 });
      setDaysNote("End date cannot be before the start date");
      setDaysError(true);
      return;
    }

    const seq = ++calcSeq.current;
    calcTimer.current = setTimeout(async () => {
      try {
        const calc = await leaveService.calculateLeaveDays(
          empNo,
          fromDate.format("YYYY-MM-DD"),
          toDate.format("YYYY-MM-DD"),
          values.fromDayPortion || "FULL",
          values.toDayPortion || "FULL"
        );
        if (seq !== calcSeq.current) return; // a newer request superseded this one
        const days = Number(calc?.numberOfDays || 0);
        form.setFieldsValue({ totalDays: days });
        if (days === 0) {
          setDaysNote(calc?.message || "No working days in the selected range");
          setDaysError(true);
        } else if (calc?.calendarDays && days < calc.calendarDays) {
          setDaysNote(`Week-offs and public holidays are not counted (${calc.calendarDays} calendar days selected)`);
          setDaysError(false);
        } else {
          setDaysNote(null);
          setDaysError(false);
        }
      } catch (e: any) {
        if (seq !== calcSeq.current) return;
        form.setFieldsValue({ totalDays: undefined });
        setDaysNote(typeof e === "string" ? e : "Could not calculate the leave days");
        setDaysError(true);
      }
    }, 300);
  };

  useEffect(() => () => { if (calcTimer.current) clearTimeout(calcTimer.current); }, []);

  return (
    <div className="apply-leave-tab-content" style={{ padding: "8px 0", background: "#ffffff" }}>
      {!user?.empNo && (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 12 }}
          message="Your account is not linked to an employee record, so leave cannot be applied. Please contact HR."
        />
      )}
      {/* Form */}
      <Card>
        <Form form={form} layout="vertical" onFinish={handleSubmit}>
          <Row gutter={[24, 16]}>
            {/* Row 1: Employee ID | Leave Type */}
            <Col xs={24} md={12}>
              <Form.Item
                name="empNo"
                label="Employee ID"
                initialValue={user?.empNo}
              >
                <Input disabled style={{ backgroundColor: '#f5f5f5', color: '#8c8c8c' }} />
              </Form.Item>
            </Col>

            <Col xs={24} md={12}>
              <Form.Item
                name="leaveTypeId"
                label={
                  <span>
                    Leave Type{' '}
                    {selectedLeaveType && (
                      <span style={{ color: '#8c8c8c', marginLeft: 8, fontWeight: 'normal' }}>
                        (Balance: {selectedLeaveBalance ? selectedLeaveBalance.availableBalance || 0 : selectedLeaveType.yearlyQuota})
                      </span>
                    )}
                  </span>
                }
                rules={[{ required: true, message: "Please select leave type" }]}
              >
                <Select
                  placeholder="Select Leave Type"
                  onChange={handleLeaveTypeChange}
                  showSearch
                  optionFilterProp="children"
                >
                  {leaveTypes.map((lt) => (
                    <Select.Option key={lt.leaveTypeId} value={lt.leaveTypeId}>
                      {lt.leaveName}
                    </Select.Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>

            {/* Row 2: Start Date | End Date | Total Days */}
            <Col xs={24} md={8}>
              <Form.Item
                name="fromDate"
                label="Start Date"
                rules={[{ required: true, message: "Please select start date" }]}
              >
                <DatePicker
                  style={{ width: "100%" }}
                  format="DD-MM-YYYY"
                  onChange={calculateDays}
                  placeholder="Select date"
                />
              </Form.Item>
            </Col>

            <Col xs={24} md={8}>
              <Form.Item
                name="toDate"
                label="End Date"
                rules={[{ required: true, message: "Please select end date" }]}
              >
                <DatePicker
                  style={{ width: "100%" }}
                  format="DD-MM-YYYY"
                  onChange={calculateDays}
                  placeholder="Select date"
                />
              </Form.Item>
            </Col>

            <Col xs={24} md={8}>
              <Form.Item
                name="totalDays"
                label="Duration"
                extra={daysNote ? <span style={{ color: daysError ? "#cf1322" : "#8c8c8c" }}>{daysNote}</span> : undefined}
              >
                <Input
                  style={{ width: "100%", backgroundColor: '#f5f5f5', color: '#8c8c8c' }}
                  disabled
                  placeholder="Auto-calculated"
                  suffix="Days"
                />
              </Form.Item>
            </Col>

            <Col xs={24} md={12}>
              <Form.Item
                name="fromDayPortion"
                label="Start Day Portion"
                initialValue="FULL"
              >
                <Select onChange={() => calculateDays()} showSearch optionFilterProp="children">
                  <Select.Option value="FULL">Full Day</Select.Option>
                  <Select.Option value="FIRST_HALF">First Half (Leave Morning)</Select.Option>
                  <Select.Option value="SECOND_HALF">Second Half (Leave Afternoon)</Select.Option>
                </Select>
              </Form.Item>
            </Col>

            <Col xs={24} md={12}>
              <Form.Item
                name="toDayPortion"
                label="End Day Portion"
                initialValue="FULL"
              >
                <Select onChange={() => calculateDays()} showSearch optionFilterProp="children">
                  <Select.Option value="FULL">Full Day</Select.Option>
                  <Select.Option value="FIRST_HALF">First Half (Leave Morning)</Select.Option>
                  <Select.Option value="SECOND_HALF">Second Half (Leave Afternoon)</Select.Option>
                </Select>
              </Form.Item>
            </Col>

            {/* Row 4: Contact Number | Reporting To Manager */}
            <Col xs={24} md={12}>
              <Form.Item
                name="contactDuringLeave"
                label="Contact Number During Leave"
                rules={[{ pattern: /^[0-9+\-\s()]{7,20}$/, message: "Enter a valid contact number" }]}
              >
                <Input
                  placeholder="Enter contact number"
                  maxLength={20}
                />
              </Form.Item>
            </Col>

            <Col xs={24} md={12}>
              <Form.Item
                name="approverEmpNo"
                label="Reporting To (Approver)"
                rules={[{ required: true, message: "Please select an approver" }]}
              >
                <Select
                  showSearch
                  placeholder="Select Reporting"
                  allowClear
                  loading={loading}
                  suffixIcon={<SearchOutlined />}
                  onSearch={(val) => fetchEmployees(val)}
                  filterOption={false}
                  notFoundContent={loading ? <Spin size="small" /> : null}
                > 
                  {employees.map((emp) => (
                    <Select.Option key={emp.empNo} value={emp.empNo}>
                      {emp.firstName} {emp.lastName} ({emp.empNo})
                    </Select.Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>

            {/* Row 5: Reason (Full Width) */}
            <Col xs={24}>
              <Form.Item
                name="reason"
                label="Reason"
                rules={[{ required: false }]}
              >
                <TextArea
                  rows={4}
                  placeholder="Describe the reason for leave (optional)..."
                  maxLength={500}
                  showCount
                />
              </Form.Item>
            </Col>


            {selectedLeaveType?.requiresAttachment && (
              <Col xs={24}>
                <Form.Item
                  name="attachment"
                  label="Attachment (Required)"
                >
                  <Upload beforeUpload={() => false} maxCount={1} onPreview={previewUploadFile}>
                    <Button icon={<UploadOutlined />}>Upload Document</Button>
                  </Upload>
                </Form.Item>
              </Col>
            )}

            <Col xs={24}>
              <Form.Item style={{ marginBottom: 0 }}>
                <Button type="primary" htmlType="submit" loading={loading}>
                  Submit Request
                </Button>
                <Button
                  style={{ marginLeft: 16 }}
                  onClick={() => {
                    form.resetFields();
                    setSelectedLeaveType(null);
                  }}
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

export default ApplyLeaveForm;

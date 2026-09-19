import React, { useEffect, useState } from "react";
import { Form, Input, DatePicker, TimePicker, Select, Row, Col, Button, Card, Typography, Flex } from "antd";
import { ClockCircleOutlined, SendOutlined, SearchOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import { useNavigate } from "react-router-dom";
import { overtimeService, leaveService } from "../../../services/api.services";
import { useAuth } from "../../../route/AppContext";
import "./ApplyOvertime.css";
import toastService from "../../../utils/toastService";

const { Option } = Select;
const { TextArea } = Input;
const { Text } = Typography;

const ApplyOvertime: React.FC = () => {
    const [form] = Form.useForm();
    const navigate = useNavigate();
    const [loading, setLoading] = useState(false);
    const [approverLoading, setApproverLoading] = useState(false);
    const [calculatedDuration, setCalculatedDuration] = useState<string>("");
    const [empNoDisplay, setEmpNoDisplay] = useState<string>("");
    const [employees, setEmployees] = useState<any[]>([]);
    const { user } = useAuth();

    const fetchApproverInfo = async (empNo: string) => {
        try {
            setApproverLoading(true);
            const resp = await overtimeService.getApproverInfo(empNo);

            // Handle both response directly and fallback from leaveResp
            let approverData = null;
            if ((resp?.status === "success" || resp?.success) && resp?.data) {
                approverData = resp.data;
            } else {
                const leaveResp = await leaveService.getApproverInfo(empNo);
                if ((leaveResp?.status === "success" || leaveResp?.success) && leaveResp?.data) {
                    approverData = leaveResp.data;
                }
            }

            if (approverData && approverData.approverFound) {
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
                toastService.warning("No approver assigned");
            }
        } catch (e: any) {
            toastService.warning("Unable to fetch approver");
        } finally {
            setApproverLoading(false);
        }
    };

    useEffect(() => {
        const resolvedEmpNo = user?.empNo || (user as any)?.employeeNo || (user as any)?.username || user?.email;
        setEmpNoDisplay(resolvedEmpNo || "");
        if (resolvedEmpNo) {
            fetchApproverInfo(resolvedEmpNo);
        }
    }, [user]);

    const handleTimeChange = () => {
        const startTime = form.getFieldValue("otStartTime");
        const endTime = form.getFieldValue("otEndTime");

        if (startTime && endTime) {
            const start = dayjs(startTime);
            const end = dayjs(endTime);
            const diffMinutes = end.diff(start, "minute");

            if (diffMinutes > 0) {
                const hours = Math.floor(diffMinutes / 60);
                const mins = diffMinutes % 60;
                setCalculatedDuration(`${hours}h ${mins}m (${diffMinutes} minutes)`);
            } else {
                setCalculatedDuration("Invalid time range");
            }
        }
    };

    const handleSubmit = async (values: any) => {
        try {
            setLoading(true);
            const empNo = user?.empNo || (user as any)?.employeeNo || (user as any)?.username || user?.email;

            const overtimeData = {
                empNo: empNo,
                overtimeDate: values.overtimeDate.format("YYYY-MM-DD"),
                otStartTime: values.otStartTime.format("HH:mm"),
                otEndTime: values.otEndTime.format("HH:mm"),
                otRateMultiplier: values.otRateMultiplier ?? 1.0,
                approverEmpNo: values.approverEmpNo,
                comments: values.comments,
            };

            const response = await overtimeService.createOvertimeRequest(overtimeData);

            if (response.status === "success" || response.success) {
                toastService.success("Overtime applied successfully!");
                form.resetFields();
                setCalculatedDuration("");
                // Navigate to history tab
                navigate("/overtime?tab=history");
            } else {
                toastService.error(response?.message || "Failed to submit request.");
            }
        } catch (error: any) {
            toastService.error(error?.message || "Internal server error");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="apply-overtime-tab-content">
            <Card className="apply-overtime-card">
                <Form
                    form={form}
                    layout="vertical"
                    onFinish={handleSubmit}
                    initialValues={{
                        otRateMultiplier: 1.0
                    }}
                >
                    <Row gutter={24}>
                        <Col xs={24} md={12}>
                            <Form.Item label="Employee ID">
                                <Input value={empNoDisplay} disabled />
                            </Form.Item>
                        </Col>
                        <Col xs={24} md={12}>
                            <Form.Item
                                label="Overtime Date"
                                name="overtimeDate"
                                rules={[{ required: true, message: "Please select date" }]}
                            >
                                <DatePicker
                                    style={{ width: "100%" }}
                                    format="DD-MM-YYYY"
                                    disabledDate={(current) => current && current > dayjs().endOf("day")}
                                />
                            </Form.Item>
                        </Col>
                    </Row>

                    <Row gutter={24}>
                        <Col xs={24} md={8}>
                            <Form.Item
                                label="Start Time"
                                name="otStartTime"
                                rules={[{ required: true, message: "Required" }]}
                            >
                                <TimePicker
                                    style={{ width: "100%" }}
                                    format="hh:mm A"
                                    use12Hours
                                    onChange={handleTimeChange}
                                />
                            </Form.Item>
                        </Col>
                        <Col xs={24} md={8}>
                            <Form.Item
                                label="End Time"
                                name="otEndTime"
                                dependencies={['otStartTime']}
                                rules={[
                                    { required: true, message: "Required" },
                                    ({ getFieldValue }) => ({
                                        validator(_, value) {
                                            if (!value || !getFieldValue('otStartTime')) {
                                                return Promise.resolve();
                                            }
                                            if (value.isAfter(getFieldValue('otStartTime'))) {
                                                return Promise.resolve();
                                            }
                                            return Promise.reject(new Error('Must be after start'));
                                        },
                                    }),
                                ]}
                            >
                                <TimePicker
                                    style={{ width: "100%" }}
                                    format="hh:mm A"
                                    use12Hours
                                    onChange={handleTimeChange}
                                />
                            </Form.Item>
                        </Col>
                        <Col xs={24} md={8}>
                            <Form.Item label="Duration">
                                <div className="duration-display">
                                    <Text type={calculatedDuration === "Invalid time range" ? "danger" : "secondary"}>
                                        {calculatedDuration || "Auto-calculated"}
                                    </Text>
                                </div>
                            </Form.Item>
                        </Col>
                    </Row>

                    <Row gutter={24}>
                        <Col xs={24} md={12}>
                            <Form.Item label="Rate Multiplier" name="otRateMultiplier">
                                <Select size="large">
                                    <Option value={1.0}>1.0x - Regular</Option>
                                    <Option value={1.5}>1.5x - Time and a Half</Option>
                                    <Option value={2.0}>2.0x - Double Time</Option>
                                    <Option value={3.0}>3.0x - Triple Time</Option>
                                </Select>
                            </Form.Item>
                        </Col>
                        <Col xs={24} md={12}>
                            <Form.Item
                                name="approverEmpNo"
                                label="Reporting To (Approver)"
                                tooltip="This overtime request will be sent to your reporting officer for approval. It is pre-filled with your reporting manager."
                                rules={[{ required: true, message: "Please select a reporting manager" }]}
                            >
                                <Select
                                    showSearch
                                    placeholder="Select Reporting"
                                    allowClear
                                    suffixIcon={<SearchOutlined />}
                                    filterOption={(input, option) => {
                                        const childrenStr = Array.isArray(option?.children) 
                                            ? option?.children.join('') 
                                            : (option?.children ?? '').toString();
                                        return (childrenStr || '').toLowerCase().includes((input || '').toLowerCase());
                                    }}
                                    loading={approverLoading}
                                >
                                    {employees.map((emp) => (
                                        <Select.Option key={emp.empNo} value={emp.empNo}>
                                            {emp.firstName} {emp.lastName || ''} ({emp.empNo})
                                        </Select.Option>
                                    ))}
                                </Select>
                            </Form.Item>
                        </Col>
                    </Row>

                    <Form.Item
                        label="Reason"
                        name="comments"
                        rules={[{ max: 500, message: "Max 500 characters" }]}
                    >
                        <TextArea rows={4} placeholder="Describe the reason for overtime (optional)..." showCount maxLength={500} />
                    </Form.Item>

                    <Form.Item style={{ marginBottom: 0 }}>
                        <Flex gap="middle">
                            <Button
                                type="primary"
                                htmlType="submit"
                                loading={loading}
                                icon={<SendOutlined />}
                                size="large"
                            >
                                Submit Request
                            </Button>
                            <Button
                                size="large"
                                onClick={() => {
                                    form.resetFields();
                                    setCalculatedDuration("");
                                }}
                            >
                                Reset
                            </Button>
                        </Flex>
                    </Form.Item>
                </Form>
            </Card>
        </div>
    );
};

export default ApplyOvertime;

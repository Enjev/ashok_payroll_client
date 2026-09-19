import React, { useEffect, useState } from "react";
import { Modal, Form, Input, DatePicker, TimePicker, Select, Row, Col, Button } from "antd";
import toastService from "../../../utils/toastService";
import { ClockCircleOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import { overtimeService, leaveService, superAdmin } from "../../../services/api.services";
import { useAuth } from "../../../route/AppContext";

const { Option } = Select;
const { TextArea } = Input;

interface AddEditOvertimeProps {
    open: boolean;
    onSave: () => void;
    onCancel: () => void;
    // We might add editing capability later, but for now it's mostly "Add"
    record?: any;
}

const AddEditOvertime: React.FC<AddEditOvertimeProps> = ({ open, onSave, onCancel, record }) => {
    const [form] = Form.useForm();
    const [loading, setLoading] = useState(false);
    const [approverLoading, setApproverLoading] = useState(false);
    const [calculatedDuration, setCalculatedDuration] = useState<string>("");
    const [approverDisplayName, setApproverDisplayName] = useState<string>("");
    const [empNoDisplay, setEmpNoDisplay] = useState<string>("");
    const { user } = useAuth();



    // Fetch approver info when modal opens
    const fetchApproverInfo = async (empNo: string) => {
        try {
            setApproverLoading(true);
            console.log("Fetching approver info for overtime:", empNo);

            // Use dedicated service endpoint to fetch approver
            const resp = await overtimeService.getApproverInfo(empNo);

            if ((resp?.status === "success" || resp?.success) && resp?.data) {
                const approverData = resp.data;

                if (approverData.approverFound && approverData.approverEmpNo) {
                    const displayName = approverData.approverName
                        ? `${approverData.approverName} (${approverData.approverEmpNo})`
                        : approverData.approverEmpNo;

                    setApproverDisplayName(displayName);

                    // Set form value for submission
                    form.setFieldsValue({
                        approverEmpNo: approverData.approverEmpNo
                    });
                } else {
                    console.warn("Approver not found for overtime:", approverData);
                    setApproverDisplayName("No approver assigned - Contact HR");
                    toastService.warning("No reporting manager found. Please contact HR to assign an approver.");
                }
            } else {
                console.warn("Overtime service approver info not found, trying leave service fallback...");
                // Fallback to leave service if overtime service fails to find approver
                const leaveResp = await leaveService.getApproverInfo(empNo);
                if (leaveResp?.data?.approverFound && leaveResp?.data?.approverEmpNo) {
                    const approverData = leaveResp.data;
                    const displayName = approverData.approverName
                        ? `${approverData.approverName} (${approverData.approverEmpNo})`
                        : approverData.approverEmpNo;

                    setApproverDisplayName(displayName);
                    form.setFieldsValue({ approverEmpNo: approverData.approverEmpNo });
                } else {
                    setApproverDisplayName("No approver assigned - Contact HR");
                }
            }
        } catch (e: any) {
            console.error("Error fetching approver info:", e);
            setApproverDisplayName("Unable to fetch approver");
            toastService.warning("Could not fetch approver info. You may need to select manually or contact HR.");
        } finally {
            setApproverLoading(false);
        }
    };

    useEffect(() => {
        if (open) {
            form.resetFields();
            setCalculatedDuration("");
            setApproverDisplayName("");

            // Robust empNo resolution
            const resolvedEmpNo = user?.empNo || (user as any)?.employeeNo || (user as any)?.username || user?.email;
            setEmpNoDisplay(resolvedEmpNo || "");

            if (resolvedEmpNo) {
                fetchApproverInfo(resolvedEmpNo);
            }

            if (record) {
                // If editing is allowed later
                form.setFieldsValue({
                    ...record,
                    overtimeDate: dayjs(record.overtimeDate),
                    otStartTime: dayjs(record.otStartTime, "HH:mm"),
                    otEndTime: dayjs(record.otEndTime, "HH:mm"),
                });
            } else {
                form.setFieldsValue({
                    otRateMultiplier: 1.0,
                });
            }
        }
    }, [open, record, form, user]);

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

    const handleSubmit = async () => {
        try {
            // 1. Validate Form Fields
            const values = await form.validateFields();

            if (!user) {
                toastService.error("Session expired. Please login again.");
                return;
            }

            setLoading(true);
            console.log("Submitting overtime request with values:", values);

            // 2. Consistent EmpNo Resolution (matching useEffect logic)
            const empNo = user?.empNo || (user as any)?.employeeNo || (user as any)?.username || user?.email;

            // 3. Construct Payload
            const overtimeData = {
                empNo: empNo,
                overtimeDate: values.overtimeDate.format("YYYY-MM-DD"),
                otStartTime: values.otStartTime.format("HH:mm"),
                otEndTime: values.otEndTime.format("HH:mm"),
                otRateMultiplier: values.otRateMultiplier ?? 1.0,
                approverEmpNo: values.approverEmpNo,
                comments: values.comments,
            };

            console.log("Calculated payload:", overtimeData);

            // 4. API Call
            const response = await overtimeService.createOvertimeRequest(overtimeData);

            if (response.status === "success" || response.success) {
                toastService.success(response.message || "Overtime request submitted successfully!");
                form.resetFields();
                onSave();
                onCancel();
            } else {
                console.error("Backend returned failure:", response);
                toastService.error(response?.message || "Failed to submit request. Please check if you have job details assigned.");
            }
        } catch (error: any) {
            console.error("Submit error details:", error);

            // Handle validation errors or API errors
            if (error?.errorFields) {
                // This is a validation error from getFieldsValue
                toastService.error("Please fill all required fields correctly.");
            } else {
                // This is likely an API error or JS exception
                const errorMsg = error?.response?.data?.message || (typeof error === 'string' ? error : (error?.message || "Internal server error"));
                toastService.error(errorMsg);
            }
        } finally {
            setLoading(false);
        }
    };

    return (
        <Modal
            title="Apply Overtime"
            open={open}
            onCancel={onCancel}
            width={700}
            footer={[
                <Button key="cancel" onClick={onCancel}>
                    Cancel
                </Button>,
                <Button
                    key="submit"
                    type="primary"
                    loading={loading}
                    icon={<ClockCircleOutlined />}
                    onClick={handleSubmit}
                >
                    Submit Request
                </Button>,
            ]}
        >
            <Form
                form={form}
                layout="vertical"
                initialValues={{
                    otRateMultiplier: 1.0
                }}
            >
                <Row gutter={16}>
                    <Col span={12}>
                        <Form.Item label="Employee ID">
                            <Input value={empNoDisplay || "Loading..."} disabled placeholder="Loading..." />
                        </Form.Item>
                    </Col>
                    <Col span={12}>
                        <Form.Item
                            label="Overtime Date"
                            name="overtimeDate"
                            rules={[{ required: true, message: "Please select date" }]}
                        >
                            <DatePicker
                                style={{ width: "100%" }}
                                format="YYYY-MM-DD"
                                disabledDate={(current) => current && current > dayjs().endOf("day")}
                            />
                        </Form.Item>
                    </Col>
                </Row>

                <Row gutter={16}>
                    <Col span={8}>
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
                    <Col span={8}>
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
                    <Col span={8}>
                        <Form.Item label="Duration">
                            <Input value={calculatedDuration} disabled placeholder="Auto-calc" />
                        </Form.Item>
                    </Col>
                </Row>

                <Row gutter={16}>
                    <Col span={12}>
                        <Form.Item label="Rate Multiplier" name="otRateMultiplier">
                            <Select>
                                <Option value={1.0}>1.0x - Regular</Option>
                                <Option value={1.5}>1.5x - Time and a Half</Option>
                                <Option value={2.0}>2.0x - Double Time</Option>
                                <Option value={3.0}>3.0x - Triple Time</Option>
                            </Select>
                        </Form.Item>
                    </Col>
                    <Col span={12}>
                        <Form.Item
                            label="Reporting To (Approver)"
                            tooltip="This overtime request will be sent to your reporting officer for approval"
                        >
                            <Input
                                value={approverDisplayName || "Loading..."}
                                disabled
                                placeholder="Fetching approver details..."
                            />
                        </Form.Item>

                        {/* Hidden field to store approverEmpNo for backend */}
                        <Form.Item
                            name="approverEmpNo"
                            hidden
                        >
                            <Input />
                        </Form.Item>
                    </Col>
                </Row>

                <Form.Item
                    label="Reason"
                    name="comments"
                    rules={[{ max: 500, message: "Max 500 chars" }]}
                >
                    <TextArea rows={3} placeholder="Project deadline work..." />
                </Form.Item>
            </Form>
        </Modal>
    );
};

export default AddEditOvertime;

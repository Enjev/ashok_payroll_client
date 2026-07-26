import React, { useState, useEffect } from "react";
import { Modal, Form, Select, DatePicker, Button, Space, Row, Col } from "antd";
import { SaveOutlined } from "@ant-design/icons";
import { shiftRosterService, superAdmin } from "../../../services/api.services";
import dayjs from "dayjs";
import toastService from "../../../utils/toastService";

const { Option } = Select;

interface AddEditShiftRosterModalProps {
    open: boolean;
    mode: "add" | "edit";
    data?: any;
    onCancel: () => void;
    onSave: () => void;
}

const AddEditShiftRosterModal: React.FC<AddEditShiftRosterModalProps> = ({ open, mode, data, onCancel, onSave }) => {
    const [form] = Form.useForm();
    const [submitting, setSubmitting] = useState(false);

    // Dropdown Data
    const [employees, setEmployees] = useState<any[]>([]);
    const [shifts, setShifts] = useState<any[]>([]);
    const [branches, setBranches] = useState<any[]>([]);
    const [loadingData, setLoadingData] = useState(false);

    useEffect(() => {
        if (open) {
            fetchDropdownData();
            if (mode === "edit" && data) {
                form.setFieldsValue({
                    empNo: data.empNo,
                    shiftId: data.shiftId,
                    branchId: data.branchId,
                    effectiveFrom: data.effectiveFrom ? dayjs(data.effectiveFrom) : null,
                    effectiveTo: data.effectiveTo ? dayjs(data.effectiveTo) : null,
                });
            } else {
                form.resetFields();
            }
        }
    }, [open, mode, data]);

    const fetchDropdownData = async () => {
        setLoadingData(true);
        try {
            if (mode === "edit" && data) {
                setEmployees([{ empNo: data.empNo, empName: data.empName }]);
            } else {
                setEmployees([]);
            }

            // Fetch Shifts (We need active shifts)
            const shiftRes = await superAdmin.getAllShifts();
            const shiftList = Array.isArray(shiftRes) ? shiftRes : (shiftRes.data || []);

            // Fetch Branches
            const branchRes = await superAdmin.getActiveBranches();
            const branchList = branchRes.data?.result || branchRes.data || branchRes || [];

            setShifts(shiftList);
            setBranches(branchList);

        } catch (error: any) {
            toastService.error(error.message || error || "Failed to load dropdown data");
        } finally {
            setLoadingData(false);
        }
    };

    const handleEmpSearch = async (value: string) => {
        if (value.length >= 3) {
            try {
                const res = await superAdmin.searchEmployeesQuickDebounced(value);
                if (res && res.data) {
                    setEmployees(res.data);
                }
            } catch {}
        }
    };

    const handleSubmit = async () => {
        try {
            const values = await form.validateFields();
            setSubmitting(true);

            const payload = {
                ...values,
                effectiveFrom: values.effectiveFrom ? values.effectiveFrom.format("YYYY-MM-DD") : null,
                effectiveTo: values.effectiveTo ? values.effectiveTo.format("YYYY-MM-DD") : null,
            };

            if (mode === "add") {
                await shiftRosterService.createRoster(payload);
                toastService.success("Shift assigned successfully");
            } else {
                await shiftRosterService.updateRoster(data.rosterId, payload);
                toastService.success("Shift assignment updated successfully");
            }
            onSave();
            onCancel();
        } catch (error: any) {
            if (error?.errorFields) {
                toastService.warning("Please check the form for errors and try again.");
                setSubmitting(false);
                return;
            }
            const errMsg = error.message || (typeof error === 'string' ? error : "Failed to save shift assignment");
            toastService.error(errMsg);
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <Modal
            title={mode === "add" ? "Assign Shift" : "Edit Shift Assignment"}
            open={open}
            onCancel={onCancel}
            width={600}
            destroyOnHidden
            styles={{ body: { minHeight: "330px", paddingTop: "20px" } }}
            footer={
                <Space>
                    <Button onClick={onCancel}>Cancel</Button>
                    <Button type="primary" icon={<SaveOutlined />} loading={submitting} onClick={handleSubmit}>
                        Save
                    </Button>
                </Space>
            }
        >
            <Form form={form} layout="vertical" disabled={loadingData}>
                <Row gutter={16}>
                    <Col span={24}>
                        <Form.Item
                            label="Employee"
                            name="empNo"
                            rules={[{ required: true, message: "Please select an employee" }]}
                        >
                            <Select
                                showSearch
                                placeholder="Search & Select Employee (min 3 chars)"
                                optionFilterProp="label"
                                disabled={mode === "edit"}
                                filterOption={false}
                                onSearch={handleEmpSearch}
                                onChange={(value) => {
                                    const selectedEmp = employees.find(e => e.empNo === value);
                                    if (selectedEmp && selectedEmp.branchId) {
                                        form.setFieldsValue({ branchId: selectedEmp.branchId });
                                    }
                                }}
                            >
                                {employees.map((emp: any) => (
                                    <Option key={emp.empNo} value={emp.empNo} label={`${emp.empName} (${emp.empNo})`}>
                                        {emp.empName} ({emp.empNo})
                                    </Option>
                                ))}
                            </Select>
                        </Form.Item>
                    </Col>
                </Row>

                <Row gutter={16}>
                    <Col span={12}>
                        <Form.Item
                            label="Shift"
                            name="shiftId"
                            rules={[{ required: true, message: "Please select a shift" }]}
                        >
                            <Select showSearch placeholder="Select Shift" optionFilterProp="children">
                                {shifts.map((shift: any) => (
                                    <Option key={shift.shiftId} value={shift.shiftId}>
                                        {shift.shiftName} ({shift.startTime} - {shift.endTime})
                                    </Option>
                                ))}
                            </Select>
                        </Form.Item>
                    </Col>
                    <Col span={12}>
                        <Form.Item
                            label="Branch"
                            name="branchId"
                            rules={[{ required: true, message: "Please select a branch" }]}
                        >
                            <Select placeholder="Branch" showSearch optionFilterProp="children">
                                {branches.map((branch: any) => (
                                    <Option key={branch.branchId || branch.id} value={branch.branchId || branch.id}>
                                        {branch.branchName || branch.name}
                                    </Option>
                                ))}
                            </Select>
                        </Form.Item>
                    </Col>
                </Row>

                <Row gutter={16}>
                    <Col span={12}>
                        <Form.Item
                            label="Effective From"
                            name="effectiveFrom"
                            rules={[{ required: true, message: "Required" }]}
                        >
                            <DatePicker style={{ width: "100%" }} />
                        </Form.Item>
                    </Col>
                    <Col span={12}>
                        <Form.Item
                            label="Effective To"
                            name="effectiveTo"
                            tooltip="Leave empty for indefinite assignment"
                        >
                            <DatePicker style={{ width: "100%" }} placeholder="Indefinite" />
                        </Form.Item>
                    </Col>
                </Row>
            </Form>
        </Modal>
    );
};

export default AddEditShiftRosterModal;

import React, { useEffect, useState } from "react";
import {
    Modal,
    Form,
    Input,
    Select,
    Button,
    Space,
    InputNumber,
    Row,
    Col,
    Switch,
} from "antd";
import toastService from "../../../../../utils/toastService";
import { superAdmin } from "../../../../../services/api.services";

const { Option } = Select;

export interface FoodDeductionData {
    id?: number;
    ruleName: string;
    salaryCategory: string;
    accommodationProvided: 0 | 1;
    deductionAmountPerDay: number;
    deductOnLeave: 0 | 1;
    deductOnAbsent: 0 | 1;
    status: 0 | 1;
}

interface AddEditFoodDeductionProps {
    open: boolean;
    onCancel: () => void;
    onSave: () => void;
    initialData: FoodDeductionData | null;
    mode?: "add" | "edit";
}

const AddEditFoodDeduction: React.FC<AddEditFoodDeductionProps> = ({
    open,
    onCancel,
    onSave,
    initialData,
    mode = "add",
}) => {
    const [form] = Form.useForm();
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (open) {
            if (mode === "edit" && initialData) {
                form.setFieldsValue({
                    ruleName: initialData.ruleName,
                    salaryCategory: initialData.salaryCategory,
                    accommodationProvided: initialData.accommodationProvided === 1,
                    deductionAmountPerDay: initialData.deductionAmountPerDay,
                    deductOnLeave: initialData.deductOnLeave === 1,
                    deductOnAbsent: initialData.deductOnAbsent === 1,
                    status: initialData.status === 1 ? "Active" : "Inactive",
                });
            } else {
                form.resetFields();
                form.setFieldsValue({
                    accommodationProvided: false,
                    deductOnLeave: false,
                    deductOnAbsent: true, // Default as per user request
                    status: "Active",
                });
            }
        }
    }, [open, mode, initialData, form]);

    const handleCancel = () => {
        form.resetFields();
        onCancel();
    };

    const handleSubmit = async () => {
        try {
            const values = await form.validateFields();
            setLoading(true);

            const payload = {
                ruleName: values.ruleName,
                salaryCategory: values.salaryCategory,
                accommodationProvided: values.accommodationProvided ? 1 : 0,
                deductionAmountPerDay: values.deductionAmountPerDay,
                deductOnLeave: values.deductOnLeave ? 1 : 0,
                deductOnAbsent: values.deductOnAbsent ? 1 : 0,
                status: values.status === "Active" ? 1 : 0,
            };

            let response;
            if (mode === "add") {
                response = await superAdmin.createFoodDeduction(payload);
            } else {
                if (!initialData?.id) {
                    toastService.error("ID is missing");
                    return;
                }
                response = await superAdmin.updateFoodDeduction(initialData.id, payload);
            }

            if (response.status) {
                toastService.success(
                    mode === "add"
                        ? "Food deduction rule added successfully"
                        : "Food deduction rule updated successfully"
                );
                onSave();
            } else {
                toastService.error(response.errmessage || "Failed to save food deduction");
            }

        } catch (error: any) {
            if (error.errorFields) {
                return;
            }
            const errorMessage = error?.response?.data?.message || error?.message || "An error occurred";
            toastService.error(errorMessage);
        } finally {
            setLoading(false);
        }
    };

    return (
        <Modal
            title={mode === "add" ? "Add Food Deduction Rule" : "Edit Food Deduction Rule"}
            open={open}
            onCancel={handleCancel}
            footer={null}
            maskClosable={false}
            width={600}
        >
            <Form
                form={form}
                layout="vertical"
                onFinish={handleSubmit}
            >
                <Row gutter={16}>
                    <Col span={12}>
                        <Form.Item
                            name="ruleName"
                            label="Rule Name"
                            rules={[{ required: true, message: "Please enter rule name" }]}
                        >
                            <Input placeholder="e.g. Labour Food Deduction" />
                        </Form.Item>
                    </Col>
                    <Col span={12}>
                        <Form.Item
                            name="salaryCategory"
                            label="Salary Category"
                            rules={[{ required: true, message: "Please select salary category" }]}
                        >
                            <Select placeholder="Select category">
                                <Option value="Labour">Labour</Option>
                                <Option value="Staff">Staff</Option>
                            </Select>
                        </Form.Item>
                    </Col>
                </Row>

                <Row gutter={16}>
                    <Col span={12}>
                        <Form.Item
                            name="deductionAmountPerDay"
                            label="Deduction Amount Per Day (₹)"
                            rules={[{ required: true, message: "Required" }]}
                        >
                            <InputNumber 
                                placeholder="Amount" 
                                style={{ width: '100%' }} 
                                min={0} 
                            />
                        </Form.Item>
                    </Col>
                    <Col span={12}>
                        <Form.Item
                            name="accommodationProvided"
                            label="Accommodation Filter"
                            valuePropName="checked"
                            tooltip="Does this rule apply to employees with accommodation?"
                        >
                            <Switch checkedChildren="Yes" unCheckedChildren="No" />
                        </Form.Item>
                    </Col>
                </Row>

                <Row gutter={16}>
                    <Col span={12}>
                        <Form.Item
                            name="deductOnLeave"
                            label="Deduct on Leave?"
                            valuePropName="checked"
                            tooltip="If Yes, we will deduct the food amount even if the employee takes a leave."
                        >
                            <Switch checkedChildren="Yes" unCheckedChildren="No" />
                        </Form.Item>
                    </Col>
                    <Col span={12}>
                        <Form.Item
                            name="deductOnAbsent"
                            label="Deduct on Absent?"
                            valuePropName="checked"
                            tooltip="If Yes, we will deduct the food amount if the employee is absent."
                        >
                            <Switch checkedChildren="Yes" unCheckedChildren="No" />
                        </Form.Item>
                    </Col>
                </Row>

                <Form.Item
                    name="status"
                    label="Status"
                    rules={[{ required: true, message: "Please select status" }]}
                >
                    <Select placeholder="Select status">
                        <Option value="Active">Active</Option>
                        <Option value="Inactive">Inactive</Option>
                    </Select>
                </Form.Item>

                <Form.Item style={{ marginBottom: 0, textAlign: "right" }}>
                    <Space>
                        <Button onClick={handleCancel}>Cancel</Button>
                        <Button
                            type="primary"
                            htmlType="submit"
                            loading={loading}
                        >
                            {mode === "add" ? "Add Rule" : "Update Rule"}
                        </Button>
                    </Space>
                </Form.Item>
            </Form>
        </Modal>
    );
};

export default AddEditFoodDeduction;

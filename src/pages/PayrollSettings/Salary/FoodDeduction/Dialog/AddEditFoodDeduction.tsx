import React, { useEffect, useState } from "react";
import { toProperCase } from "../../../../../utils/stringUtils";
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
    salaryCategoryId: number;
    salaryCategoryName?: string;
    variableType: number;
    variableId: number;
    variableName?: string;
    accommodationProvided: 0 | 1;
    deductionAmountPerDay: number;
    deductOnPresent?: 0 | 1;
    deductOnLeave?: 0 | 1;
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
    const [categories, setCategories] = useState<{ id: number; categoryName: string }[]>([]);
    const [variables, setVariables] = useState<{ id: number; variableName: string; type: number }[]>([]);
    const [accommodations, setAccommodations] = useState<any[]>([]);

    useEffect(() => {
        if (open) {
            fetchData();
        }
    }, [open]);

    const fetchData = async () => {
        try {
            const [catRes, accomRes, varRes] = await Promise.all([
                superAdmin.getAllCategories(),
                superAdmin.getCommonLookups("ACCOMMODATION"),
                superAdmin.getAllVariables()
            ]);

            if (catRes?.data) setCategories(catRes.data);
            if (accomRes?.data) setAccommodations(accomRes.data);
            if (varRes?.data) {
                // Filter to only Deduction variables (type = 2)
                const deductionVars = varRes.data.filter((v: any) => v.type === 2);
                setVariables(deductionVars);
            }
        } catch (error) {
            toastService.error("Failed to fetch dependencies");
        }
    };

    useEffect(() => {
        if (open) {
            if (mode === "edit" && initialData) {
                form.setFieldsValue({
                    salaryCategoryId: initialData.salaryCategoryId,
                    variableType: 2, // Deduction
                    variableId: initialData.variableId,
                    accommodationProvided: initialData.accommodationProvided,
                    deductionAmountPerDay: initialData.deductionAmountPerDay,
                    deductOnPresent: (initialData.deductOnPresent ?? initialData.deductOnLeave) === 1,
                    deductOnAbsent: initialData.deductOnAbsent === 1,
                    status: initialData.status === 1 ? "Active" : "Inactive",
                });
            } else {
                form.resetFields();
                form.setFieldsValue({
                    variableType: 2,
                    accommodationProvided: 0,
                    deductOnPresent: true, // Default as per user request (Yes)
                    deductOnAbsent: false,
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
                salaryCategoryId: values.salaryCategoryId,
                variableType: 2, // Fixed Deduction
                variableId: values.variableId,
                accommodationProvided: values.accommodationProvided,
                deductionAmountPerDay: values.deductionAmountPerDay,
                deductOnPresent: values.deductOnPresent ? 1 : 0,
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
                    <Col span={24}>
                        <Form.Item
                            name="salaryCategoryId"
                            label="Salary Category"
                            rules={[{ required: true, message: "Please select salary category" }]}
                        >
                            <Select placeholder="Select category" showSearch optionFilterProp="children">
                                {categories.map(cat => (
                                    <Option key={cat.id} value={cat.id}>
                                        {cat.categoryName}
                                    </Option>
                                ))}
                            </Select>
                        </Form.Item>
                    </Col>
                </Row>

                <Row gutter={16}>
                    <Col span={12}>
                        <Form.Item
                            name="variableType"
                            label="Variable Type"
                            rules={[{ required: true, message: "Required" }]}
                        >
                            <Select disabled>
                                <Option value={2}>Deduction</Option>
                            </Select>
                        </Form.Item>
                    </Col>
                    <Col span={12}>
                        <Form.Item
                            name="variableId"
                            label="Variable Name"
                            rules={[{ required: true, message: "Please select a variable" }]}
                        >
                            <Select
                                placeholder="Select deduction variable"
                                showSearch
                                optionFilterProp="children"
                            >
                                {variables.map(v => (
                                    <Option key={v.id} value={v.id}>{v.variableName}</Option>
                                ))}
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
                            label="Accommodation"
                            rules={[{ required: true, message: "Please select accommodation" }]}
                        >
                            <Select placeholder="Select accommodation" showSearch optionFilterProp="children">
                                {accommodations.map(acc => (
                                    <Option key={acc.lookupId || acc.id} value={acc.lookupId || acc.id}>
                                        {acc.lookupValue || acc.name}
                                    </Option>
                                ))}
                            </Select>
                        </Form.Item>
                    </Col>
                </Row>

                <Row gutter={16}>
                    <Col span={12}>
                        <Form.Item
                            name="deductOnPresent"
                            label="Deduct on Present?"
                            valuePropName="checked"
                            tooltip="If Yes, we will deduct the food amount for days the employee is present."
                        >
                            <Switch 
                                checkedChildren="Yes" 
                                unCheckedChildren="No" 
                                onChange={(checked) => {
                                    if (checked) {
                                        form.setFieldsValue({ deductOnAbsent: false });
                                    }
                                }} 
                            />
                        </Form.Item>
                    </Col>
                    <Col span={12}>
                        <Form.Item
                            name="deductOnAbsent"
                            label="Deduct on Absent?"
                            valuePropName="checked"
                            tooltip="If Yes, we will deduct the food amount if the employee is absent."
                        >
                            <Switch 
                                checkedChildren="Yes" 
                                unCheckedChildren="No" 
                                onChange={(checked) => {
                                    if (checked) {
                                        form.setFieldsValue({ deductOnPresent: false });
                                    }
                                }} 
                            />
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

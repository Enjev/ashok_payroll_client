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
} from "antd";
import toastService from "../../../../../utils/toastService";
import { superAdmin } from "../../../../../services/api.services";

const { Option } = Select;

export interface AttendanceRewardData {
    id?: number;
    salaryCategoryId: number;
    salaryCategoryName?: string;
    variableType: number;
    variableId: number;
    variableName?: string;
    minLeaves: number;
    maxLeaves: number;
    rewardAmount: number;
    status: 0 | 1;
}

interface AddEditAttendanceRewardProps {
    open: boolean;
    onCancel: () => void;
    onSave: () => void;
    initialData: AttendanceRewardData | null;
    mode?: "add" | "edit";
}

const AddEditAttendanceReward: React.FC<AddEditAttendanceRewardProps> = ({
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

    useEffect(() => {
        if (open) {
            fetchDependencies();
        }
    }, [open]);

    const fetchDependencies = async () => {
        try {
            const [catRes, varRes] = await Promise.all([
                superAdmin.getAllCategories(),
                superAdmin.getAllVariables()
            ]);
            
            if (catRes?.data) setCategories(catRes.data);
            if (varRes?.data) {
                // Filter to only Incentive variables (type = 1)
                const incentiveVars = varRes.data.filter((v: any) => v.type === 1);
                setVariables(incentiveVars);
            }
        } catch (error) {
            toastService.error("Failed to load form dependencies");
        }
    };

    useEffect(() => {
        if (open) {
            if (mode === "edit" && initialData) {
                form.setFieldsValue({
                    salaryCategoryId: initialData.salaryCategoryId,
                    variableType: 1, // Incentive
                    variableId: initialData.variableId,
                    minLeaves: initialData.minLeaves,
                    maxLeaves: initialData.maxLeaves,
                    rewardAmount: initialData.rewardAmount,
                    status: initialData.status === 1 ? "Active" : "Inactive",
                });
            } else {
                form.resetFields();
                form.setFieldsValue({ variableType: 1 }); // Default to Incentive
            }
        }
    }, [open, mode, initialData, form]);

    const handleSubmit = async () => {
        try {
            const values = await form.validateFields();
            setLoading(true);

            if (values.minLeaves > values.maxLeaves) {
                toastService.error("'From' leaves cannot be greater than 'To' leaves");
                setLoading(false);
                return;
            }

            const payload = {
                salaryCategoryId: values.salaryCategoryId,
                variableType: 1, // Fixed Incentive
                variableId: values.variableId,
                minLeaves: values.minLeaves,
                maxLeaves: values.maxLeaves,
                rewardAmount: values.rewardAmount,
                status: values.status === "Active" ? 1 : 0,
            };

            let response;
            if (mode === "add") {
                response = await superAdmin.createAttendanceReward(payload);
            } else {
                if (!initialData?.id) {
                    toastService.error("ID is missing");
                    return;
                }
                response = await superAdmin.updateAttendanceReward(initialData.id, payload);
            }

            if (response.status) {
                toastService.success(
                    mode === "add"
                        ? "Attendance reward added successfully"
                        : "Attendance reward updated successfully"
                );
                onSave();
            } else {
                toastService.error(response.errmessage || "Failed to save attendance reward");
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

    const handleCancel = () => {
        form.resetFields();
        onCancel();
    };

    return (
        <Modal
            title={mode === "add" ? "Add Attendance Reward" : "Edit Attendance Reward"}
            open={open}
            onCancel={handleCancel}
            footer={null}
            width={500}
            destroyOnHidden
        >
            <Form
                form={form}
                layout="vertical"
                onFinish={handleSubmit}
                initialValues={{
                    status: "Active",
                    variableType: 1,
                    minLeaves: 0,
                    maxLeaves: 0,
                    rewardAmount: 0,
                }}
            >
                <Row gutter={16}>
                    <Col span={24}>
                        <Form.Item
                            name="salaryCategoryId"
                            label="Salary Category"
                            rules={[{ required: true, message: "Please select a salary category" }]}
                        >
                            <Select
                                placeholder="Select salary category"
                                showSearch
                                optionFilterProp="children"
                            >
                                {categories.map(cat => (
                                    <Option key={cat.id} value={cat.id}>{cat.categoryName}</Option>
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
                                <Option value={1}>Incentive</Option>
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
                                placeholder="Select incentive variable"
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
                            name="minLeaves"
                            label="Leaves From (Days)"
                            rules={[{ required: true, message: "Required" }]}
                        >
                            <InputNumber 
                                placeholder="e.g. 0" 
                                style={{ width: '100%' }} 
                                min={0} 
                                step={0.5} 
                            />
                        </Form.Item>
                    </Col>
                    <Col span={12}>
                        <Form.Item
                            name="maxLeaves"
                            label="Leaves To (Days)"
                            rules={[{ required: true, message: "Required" }]}
                        >
                            <InputNumber 
                                placeholder="e.g. 0.5" 
                                style={{ width: '100%' }} 
                                min={0} 
                                step={0.5} 
                            />
                        </Form.Item>
                    </Col>
                </Row>

                <Form.Item
                    name="rewardAmount"
                    label="Reward Amount (₹)"
                    rules={[{ required: true, message: "Please enter reward amount" }]}
                >
                    <InputNumber 
                        placeholder="Enter amount" 
                        style={{ width: '100%' }} 
                        min={0} 
                        step={100}
                    />
                </Form.Item>

                <Form.Item
                    name="status"
                    label="Status"
                    rules={[{ required: true, message: "Please select status" }]}
                >
                    <Select
                        placeholder="Select status"
                        showSearch
                        optionFilterProp="children"
                    >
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
                            {mode === "add" ? "Add Reward" : "Update Reward"}
                        </Button>
                    </Space>
                </Form.Item>
            </Form>
        </Modal>
    );
};

export default AddEditAttendanceReward;

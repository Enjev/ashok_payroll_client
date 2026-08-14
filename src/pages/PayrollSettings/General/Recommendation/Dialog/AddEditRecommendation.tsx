import React, { useState, useEffect } from "react";
import { toProperCase } from "../../../../../utils/stringUtils";
import {
    Modal,
    Form,
    Input,
    InputNumber,
    Select,
    Button,
    Space,
} from "antd";
import { superAdmin } from "../../../../../services/api.services";
import toastService from "../../../../../utils/toastService";
import "./AddEditRecommendation.css";

const { Option } = Select;

export interface RecommendationData {
    recommendationId?: number;
    name: string;
    phoneNumber: string;
    amtPerDay?: number | null;
    status: 0 | 1; // 0 = Inactive, 1 = Active
}

interface AddEditRecommendationProps {
    open: boolean;
    onCancel: () => void;
    onSave: () => void;
    recommendationData: RecommendationData | null;
    mode?: "add" | "edit";
}

const AddEditRecommendation: React.FC<AddEditRecommendationProps> = ({
    open,
    onCancel,
    onSave,
    recommendationData,
    mode = "add",
}) => {
    const [form] = Form.useForm();
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (open) {
            if (mode === "edit" && recommendationData) {
                form.setFieldsValue({
                    name: recommendationData.name,
                    phoneNumber: recommendationData.phoneNumber,
                    amtPerDay: recommendationData.amtPerDay ?? null,
                    status: recommendationData.status === 1 ? "Active" : "Inactive",
                });
            } else {
                form.resetFields();
            }
        }
    }, [open, mode, recommendationData, form]);

    const handleSubmit = async () => {
        try {
            const values = await form.validateFields();
            setLoading(true);

            const payload = {
                name: values.name,
                phoneNumber: values.phoneNumber,
                amtPerDay: values.amtPerDay ?? null,
                isActive: values.status === "Active",
            };

            let response;
            if (mode === "add") {
                response = await superAdmin.createRecommendation(payload);
            } else {
                if (!recommendationData?.recommendationId) {
                    toastService.error("Recommendation ID is missing");
                    return;
                }
                response = await superAdmin.updateRecommendation(
                    recommendationData.recommendationId,
                    payload
                );
            }

            if (response.status) {
                toastService.success(
                    mode === "add"
                        ? "Recommendation added successfully"
                        : "Recommendation updated successfully"
                );
                onSave();
                onCancel();
            } else {
                toastService.error(response.errmessage || "Recommendation save failed");
            }
        } catch (error: any) {
            if (error.errorFields) {
                // Form validation error
                return;
            }
            const errorMessage = typeof error === "string" ? error : (error?.response?.data?.message || error?.message || "Recommendation save failed");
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
            title={mode === "add" ? "Add New Recommendation" : "Edit Recommendation"}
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
                }}
            >
                <Form.Item
                    name="name"
                    label="Name"
                    validateTrigger={["onChange", "onBlur"]}
                    rules={[
                        { required: true, message: "Please enter name" },
                        { min: 2, message: "Name must be at least 2 characters" },
                        { max: 200, message: "Name must not exceed 200 characters" },
                    ]}
                
                    normalize={toProperCase}>
                    <Input placeholder="Enter name" />
                </Form.Item>

                <Form.Item
                    name="phoneNumber"
                    label="Phone Number"
                    validateTrigger={["onChange", "onBlur"]}
                    rules={[
                        { required: true, message: "Please enter phone number" },
                        { pattern: /^[0-9]+$/, message: "Please enter a valid phone number" },
                    ]}
                
                    normalize={toProperCase}>
                    <Input placeholder="Enter phone number" />
                </Form.Item>

                <Form.Item
                    name="amtPerDay"
                    label="Amount Per Day (₹)"
                    validateTrigger={["onChange", "onBlur"]}
                    rules={[
                        { type: "number", min: 0, message: "Amount must be 0 or greater" },
                    ]}
                >
                    <InputNumber
                        placeholder="Enter amount per day"
                        min={0}
                        precision={2}
                        style={{ width: "100%" }}
                        prefix="₹"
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
                            {mode === "add" ? "Add Recommendation" : "Update Recommendation"}
                        </Button>
                    </Space>
                </Form.Item>
            </Form>
        </Modal>
    );
};

export default AddEditRecommendation;

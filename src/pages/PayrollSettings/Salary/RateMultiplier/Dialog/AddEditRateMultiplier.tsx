import React, { useEffect, useState } from "react";
import { toProperCase } from "../../../../../utils/stringUtils";
import {
    Modal,
    Form,
    Select,
    Button,
    Space,
} from "antd";
import toastService from "../../../../../utils/toastService";
import { superAdmin } from "../../../../../services/api.services";

const { Option } = Select;

export interface RateMultiplierData {
    id?: number;
    salaryCategoryId?: number;
    salaryCategoryName?: string;
    salaryCategory: string;
    multiplier: string;
    status: 0 | 1;
}

interface AddEditRateMultiplierProps {
    open: boolean;
    onCancel: () => void;
    onSave: () => void;
    initialData: RateMultiplierData | null;
    mode?: "add" | "edit";
}

const AddEditRateMultiplier: React.FC<AddEditRateMultiplierProps> = ({
    open,
    onCancel,
    onSave,
    initialData,
    mode = "add",
}) => {
    const [form] = Form.useForm();
    const [loading, setLoading] = useState(false);
    const [categories, setCategories] = useState<any[]>([]);

    useEffect(() => {
        const fetchCategories = async () => {
            try {
                const response = await superAdmin.getAllCategories();
                if (response && response.status && response.data) {
                    setCategories(response.data);
                } else if (Array.isArray(response)) {
                    setCategories(response);
                }
            } catch (error) {
                console.error("Failed to fetch categories:", error);
            }
        };
        fetchCategories();
    }, []);

    useEffect(() => {
        if (open) {
            if (mode === "edit" && initialData) {
                form.setFieldsValue({
                    salaryCategoryId: initialData.salaryCategoryId,
                    salaryCategory: initialData.salaryCategory,
                    multiplier: initialData.multiplier,
                    status: initialData.status === 1 ? "Active" : "Inactive",
                });
            } else {
                form.resetFields();
            }
        }
    }, [open, mode, initialData, form]);

    const handleSubmit = async () => {
        try {
            const values = await form.validateFields();
            setLoading(true);

            const payload = {
                salaryCategoryId: values.salaryCategoryId,
                salaryCategory: values.salaryCategory,
                multiplier: values.multiplier,
                status: values.status === "Active" ? 1 : 0,
            };

            let response;
            if (mode === "add") {
                response = await superAdmin.createRateMultiplier(payload);
            } else {
                if (!initialData?.id) {
                    toastService.error("ID is missing");
                    return;
                }
                response = await superAdmin.updateRateMultiplier(initialData.id, payload);
            }

            if (response.status) {
                toastService.success(
                    mode === "add"
                        ? "Rate Multiplier added successfully"
                        : "Rate Multiplier updated successfully"
                );
                onSave();
            } else {
                toastService.error(response.errmessage || "Failed to save Rate Multiplier");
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
            title={mode === "add" ? "Add New Rate Multiplier" : "Edit Rate Multiplier"}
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
                    name="salaryCategoryId"
                    label="Salary Category"
                    rules={[{ required: true, message: "Please select a salary category" }]}
                >
                    <Select placeholder="Select category">
                        {categories.map((c: any) => (
                            <Option key={c.id} value={c.id}>
                                {c.categoryName}
                            </Option>
                        ))}
                    </Select>
                </Form.Item>

                <Form.Item
                    name="salaryCategory"
                    label="Entity (Multiplier Type)"
                    rules={[{ required: true, message: "Please select an entity" }]}
                >
                    <Select placeholder="Select category">
                        <Option value="Holiday">Holiday</Option>
                        <Option value="Overtime">Overtime</Option>
                    </Select>
                </Form.Item>

                <Form.Item
                    name="multiplier"
                    label="Rate Multiplier"
                    rules={[{ required: true, message: "Please select a rate multiplier" }]}
                >
                    <Select placeholder="Select multiplier">
                        <Option value="1X">1X</Option>
                        <Option value="1.5X">1.5X</Option>
                        <Option value="2X">2X</Option>
                        <Option value="2.5X">2.5X</Option>
                        <Option value="3X">3X</Option>
                    </Select>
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
                            {mode === "add" ? "Add Multiplier" : "Update Multiplier"}
                        </Button>
                    </Space>
                </Form.Item>
            </Form>
        </Modal>
    );
};

export default AddEditRateMultiplier;

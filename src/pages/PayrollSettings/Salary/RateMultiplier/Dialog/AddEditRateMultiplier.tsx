import React, { useEffect, useState } from "react";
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

    useEffect(() => {
        if (open) {
            if (mode === "edit" && initialData) {
                form.setFieldsValue({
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
                    name="salaryCategory"
                    label="Salary Category"
                    rules={[{ required: true, message: "Please select a salary category" }]}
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

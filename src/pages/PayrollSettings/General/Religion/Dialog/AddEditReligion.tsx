import React, { useState, useEffect } from "react";
import { toProperCase } from "../../../../../utils/stringUtils";
import {
    Modal,
    Form,
    Input,
    Select,
    Button,
    Space,
} from "antd";
import { superAdmin } from "../../../../../services/api.services";
import toastService from "../../../../../utils/toastService";
import "./AddEditReligion.css";

const { Option } = Select;

export interface ReligionData {
    religionId?: number;
    religionName: string;
    status: 0 | 1; // 0 = Inactive, 1 = Active
}

interface AddEditReligionProps {
    open: boolean;
    onCancel: () => void;
    onSave: () => void;
    religionData: ReligionData | null;
    mode?: "add" | "edit";
}

const AddEditReligion: React.FC<AddEditReligionProps> = ({
    open,
    onCancel,
    onSave,
    religionData,
    mode = "add",
}) => {
    const [form] = Form.useForm();
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (open) {
            if (mode === "edit" && religionData) {
                form.setFieldsValue({
                    religionName: religionData.religionName,
                    status: religionData.status === 1 ? "Active" : "Inactive",
                });
            } else {
                form.resetFields();
            }
        }
    }, [open, mode, religionData, form]);

    const handleSubmit = async () => {
        try {
            const values = await form.validateFields();
            setLoading(true);

            const lookupPayload = {
                categoryCode: "RELIGION",
                lookupValue: values.religionName,
                isActive: values.status === "Active",
            };

            let response;
            if (mode === "add") {
                response = await superAdmin.createCommonLookup(lookupPayload);
            } else {
                if (!religionData?.religionId) {
                    toastService.error("Religion ID is missing");
                    return;
                }
                response = await superAdmin.updateCommonLookup(
                    religionData.religionId,
                    lookupPayload
                );
            }

            if (response.status) {
                toastService.success(
                    mode === "add"
                        ? "Religion added successfully"
                        : "Religion updated successfully"
                );
                onSave();
                onCancel();
            } else {
                toastService.error(response.errmessage || "Religion save failed");
            }
        } catch (error: any) {
            if (error.errorFields) {
                return;
            }
            const errorMessage =
                error?.response?.data?.message ||
                error?.message ||
                "Religion save failed";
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
            title={mode === "add" ? "Add New Religion" : "Edit Religion"}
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
                initialValues={{ status: "Active" }}
            >
                <Form.Item
                    name="religionName"
                    label="Religion Name"
                    validateTrigger={["onChange", "onBlur"]}
                    rules={[
                        { required: true, message: "Please enter religion name" },
                        { min: 2, message: "Religion name must be at least 2 characters" },
                        { max: 100, message: "Religion name must not exceed 100 characters" },
                    ]}
                
                    normalize={toProperCase}>
                    <Input placeholder="Enter religion name" />
                </Form.Item>

                <Form.Item
                    name="status"
                    label="Status"
                    rules={[{ required: true, message: "Please select status" }]}
                >
                    <Select placeholder="Select status" showSearch optionFilterProp="children">
                        <Option value="Active">Active</Option>
                        <Option value="Inactive">Inactive</Option>
                    </Select>
                </Form.Item>

                <Form.Item style={{ marginBottom: 0, textAlign: "right" }}>
                    <Space>
                        <Button onClick={handleCancel}>Cancel</Button>
                        <Button type="primary" htmlType="submit" loading={loading}>
                            {mode === "add" ? "Add Religion" : "Update Religion"}
                        </Button>
                    </Space>
                </Form.Item>
            </Form>
        </Modal>
    );
};

export default AddEditReligion;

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
import "./AddEditNationality.css";

const { Option } = Select;

export interface NationalityData {
    nationalityId?: number;
    nationalityName: string;
    status: 0 | 1; // 0 = Inactive, 1 = Active
}

interface AddEditNationalityProps {
    open: boolean;
    onCancel: () => void;
    onSave: () => void;
    nationalityData: NationalityData | null;
    mode?: "add" | "edit";
}

const AddEditNationality: React.FC<AddEditNationalityProps> = ({
    open,
    onCancel,
    onSave,
    nationalityData,
    mode = "add",
}) => {
    const [form] = Form.useForm();
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (open) {
            if (mode === "edit" && nationalityData) {
                form.setFieldsValue({
                    nationalityName: nationalityData.nationalityName,
                    status: nationalityData.status === 1 ? "Active" : "Inactive",
                });
            } else {
                form.resetFields();
            }
        }
    }, [open, mode, nationalityData, form]);

    const handleSubmit = async () => {
        try {
            const values = await form.validateFields();
            setLoading(true);

            const lookupPayload = {
                categoryCode: 'NATION',
                lookupValue: values.nationalityName,
                isActive: values.status === "Active",
            };

            let response;
            if (mode === "add") {
                response = await superAdmin.createCommonLookup(lookupPayload);
            } else {
                // For edit mode, we need the lookupId
                if (!nationalityData?.nationalityId) {
                    toastService.error("Nationality ID is missing");
                    return;
                }
                response = await superAdmin.updateCommonLookup(
                    nationalityData.nationalityId,
                    lookupPayload
                );
            }

            if (response.status) {
                toastService.success(
                    mode === "add"
                        ? "Nationality added successfully"
                        : "Nationality updated successfully"
                );
                onSave();
                onCancel();
            } else {
                toastService.error(response.errmessage || "Nationality save failed");
            }
        } catch (error: any) {
            if (error.errorFields) {
                // Form validation error
                return;
            }
            // Display the actual error message from the API (e.g., duplicate nationality message)
            const errorMessage = error?.response?.data?.message || error?.message || "Nationality save failed";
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
            title={mode === "add" ? "Add New Nationality" : "Edit Nationality"}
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
                    name="nationalityName"
                    label="Nationality Name"
                    validateTrigger={["onChange", "onBlur"]}
                    rules={[
                        { required: true, message: "Please enter nationality name" },
                        { min: 2, message: "Nationality name must be at least 2 characters" },
                        { max: 200, message: "Nationality name must not exceed 200 characters" },
                    ]}
                
                    normalize={toProperCase}>
                    <Input placeholder="Enter nationality name" />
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
                            {mode === "add" ? "Add Nationality" : "Update Nationality"}
                        </Button>
                    </Space>
                </Form.Item>
            </Form>
        </Modal>
    );
};

export default AddEditNationality;

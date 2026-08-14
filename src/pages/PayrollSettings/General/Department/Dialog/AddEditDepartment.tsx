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
import "./AddEditDepartment.css";

const { Option } = Select;

export interface DepartmentData {
    departmentId?: number;
    departmentName: string;
    status: 0 | 1; // 0 = Inactive, 1 = Active
}

interface AddEditDepartmentProps {
    open: boolean;
    onCancel: () => void;
    onSave: () => void;
    departmentData: DepartmentData | null;
    mode?: "add" | "edit";
}

const AddEditDepartment: React.FC<AddEditDepartmentProps> = ({
    open,
    onCancel,
    onSave,
    departmentData,
    mode = "add",
}) => {
    const [form] = Form.useForm();
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (open) {
            if (mode === "edit" && departmentData) {
                form.setFieldsValue({
                    departmentName: departmentData.departmentName,
                    status: departmentData.status === 1 ? "Active" : "Inactive",
                });
            } else {
                form.resetFields();
            }
        }
    }, [open, mode, departmentData, form]);

    const handleSubmit = async () => {
        try {
            const values = await form.validateFields();
            setLoading(true);

            const lookupPayload = {
                categoryCode: 'DEPT',
                lookupValue: values.departmentName,
                isActive: values.status === "Active",
            };

            let response;
            if (mode === "add") {
                response = await superAdmin.createCommonLookup(lookupPayload);
            } else {
                // For edit mode, we need the lookupId
                if (!departmentData?.departmentId) {
                    toastService.error("Department ID is missing");
                    return;
                }
                response = await superAdmin.updateCommonLookup(
                    departmentData.departmentId,
                    lookupPayload
                );
            }

            if (response.status) {
                toastService.success(
                    mode === "add"
                        ? "Department added successfully"
                        : "Department updated successfully"
                );
                onSave();
                onCancel();
            } else {
                toastService.error(response.errmessage || "Department save failed");
            }
        } catch (error: any) {
            if (error.errorFields) {
                // Form validation error
                return;
            }
            // Display the actual error message from the API (e.g., duplicate department message)
            const errorMessage = error?.response?.data?.message || error?.message || "Department save failed";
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
            title={mode === "add" ? "Add New Department" : "Edit Department"}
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
                    name="departmentName"
                    label="Department Name"
                    validateTrigger={["onChange", "onBlur"]}
                    rules={[
                        { required: true, message: "Please enter department name" },
                        { min: 2, message: "Department name must be at least 2 characters" },
                        { max: 200, message: "Department name must not exceed 200 characters" },
                    ]}
                
                    normalize={toProperCase}>
                    <Input placeholder="Enter department name" />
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
                            {mode === "add" ? "Add Department" : "Update Department"}
                        </Button>
                    </Space>
                </Form.Item>
            </Form>
        </Modal>
    );
};

export default AddEditDepartment;

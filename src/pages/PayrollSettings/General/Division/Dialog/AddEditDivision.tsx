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
import "./AddEditDivision.css";

const { Option } = Select;

export interface DivisionData {
    divisionId?: number;
    divisionName: string;
    status: 0 | 1; // 0 = Inactive, 1 = Active
}

interface AddEditDivisionProps {
    open: boolean;
    onCancel: () => void;
    onSave: () => void;
    divisionData: DivisionData | null;
    mode?: "add" | "edit";
}

const AddEditDivision: React.FC<AddEditDivisionProps> = ({
    open,
    onCancel,
    onSave,
    divisionData,
    mode = "add",
}) => {
    const [form] = Form.useForm();
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (open) {
            if (mode === "edit" && divisionData) {
                form.setFieldsValue({
                    divisionName: divisionData.divisionName,
                    status: divisionData.status === 1 ? "Active" : "Inactive",
                });
            } else {
                form.resetFields();
            }
        }
    }, [open, mode, divisionData, form]);

    const handleSubmit = async () => {
        try {
            const values = await form.validateFields();
            setLoading(true);

            const lookupPayload = {
                categoryCode: 'DIV',
                lookupValue: values.divisionName,
                isActive: values.status === "Active",
            };

            let response;
            if (mode === "add") {
                response = await superAdmin.createCommonLookup(lookupPayload);
            } else {
                // For edit mode, we need the lookupId
                if (!divisionData?.divisionId) {
                    toastService.error("Division ID is missing");
                    return;
                }
                response = await superAdmin.updateCommonLookup(
                    divisionData.divisionId,
                    lookupPayload
                );
            }

            if (response.status) {
                toastService.success(
                    mode === "add"
                        ? "Division added successfully"
                        : "Division updated successfully"
                );
                onSave();
                onCancel();
            } else {
                toastService.error(response.errmessage || "Division save failed");
            }
        } catch (error: any) {
            if (error.errorFields) {
                // Form validation error
                return;
            }
            // Display the actual error message from the API (e.g., duplicate division message)
            const errorMessage = error?.response?.data?.message || error?.message || "Division save failed";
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
            title={mode === "add" ? "Add New Division" : "Edit Division"}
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
                    name="divisionName"
                    label="Division Name"
                    validateTrigger={["onChange", "onBlur"]}
                    rules={[
                        { required: true, message: "Please enter division name" },
                        { min: 2, message: "Division name must be at least 2 characters" },
                        { max: 200, message: "Division name must not exceed 200 characters" },
                    ]}
                
                    normalize={toProperCase}>
                    <Input placeholder="Enter division name" />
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
                            {mode === "add" ? "Add Division" : "Update Division"}
                        </Button>
                    </Space>
                </Form.Item>
            </Form>
        </Modal>
    );
};

export default AddEditDivision;
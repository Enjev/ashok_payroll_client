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

const { Option } = Select;

export interface BloodGroupData {
    bloodGroupId?: number;
    bloodGroupName: string;
    status: 0 | 1; // 0 = Inactive, 1 = Active
}

interface AddEditBloodGroupProps {
    open: boolean;
    onCancel: () => void;
    onSave: () => void;
    bloodGroupData: BloodGroupData | null;
    mode?: "add" | "edit";
}

const AddEditBloodGroup: React.FC<AddEditBloodGroupProps> = ({
    open,
    onCancel,
    onSave,
    bloodGroupData,
    mode = "add",
}) => {
    const [form] = Form.useForm();
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (open) {
            if (mode === "edit" && bloodGroupData) {
                form.setFieldsValue({
                    bloodGroupName: bloodGroupData.bloodGroupName,
                    status: bloodGroupData.status === 1 ? "Active" : "Inactive",
                });
            } else {
                form.resetFields();
            }
        }
    }, [open, mode, bloodGroupData, form]);

    const handleSubmit = async (values: any) => {
        try {
            setLoading(true);

            const lookupPayload = {
                categoryCode: 'BLOOD',
                lookupValue: values.bloodGroupName,
                isActive: values.status === "Active",
            };

            let response;
            if (mode === "add") {
                response = await superAdmin.createCommonLookup(lookupPayload);
            } else {
                // For edit mode, we need the lookupId
                if (!bloodGroupData?.bloodGroupId) {
                    toastService.error("Blood Group ID is missing");
                    return;
                }
                response = await superAdmin.updateCommonLookup(
                    bloodGroupData.bloodGroupId,
                    lookupPayload
                );
            }

            if (response.status) {
                toastService.success(
                    mode === "add"
                        ? "Blood Group added successfully"
                        : "Blood Group updated successfully"
                );
                onSave();
                onCancel();
            } else {
                toastService.error(response.errmessage || "Blood Group save failed");
            }
        } catch (error: any) {
            if (error.errorFields) {
                // Form validation error
                return;
            }
            // Display the actual error message from the API (e.g., duplicate blood group message)
            const errorMessage = error?.response?.data?.message || error?.message || "Blood Group save failed";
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
            title={mode === "add" ? "Add New Blood Group" : "Edit Blood Group"}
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
                    name="bloodGroupName"
                    label="Blood Group Name"
                    validateTrigger={["onChange", "onBlur"]}
                    rules={[
                        { required: true, message: "Please enter blood group name" },
                        { min: 1, message: "Blood Group name must be at least 1 character" },
                        { max: 20, message: "Blood Group name must not exceed 20 characters" },
                    ]}
                
                    normalize={toProperCase}>
                    <Input placeholder="Enter blood group name" />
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
                            {mode === "add" ? "Add Blood Group" : "Update Blood Group"}
                        </Button>
                    </Space>
                </Form.Item>
            </Form>
        </Modal>
    );
};

export default AddEditBloodGroup;
// End of file

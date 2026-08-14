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
import "./AddEditKycCategory.css";

const { Option } = Select;

export interface KycCategoryData {
    lookupId?: number;
    lookupValue: string;
    status: 0 | 1; // 0 = Inactive, 1 = Active
}

interface AddEditKycCategoryProps {
    open: boolean;
    onCancel: () => void;
    onSave: () => void;
    kycData: KycCategoryData | null;
    mode?: "add" | "edit";
}

const AddEditKycCategory: React.FC<AddEditKycCategoryProps> = ({
    open,
    onCancel,
    onSave,
    kycData,
    mode = "add",
}) => {
    const [form] = Form.useForm();
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (open) {
            if (mode === "edit" && kycData) {
                form.setFieldsValue({
                    categoryName: kycData.lookupValue,
                    status: kycData.status === 1 ? "Active" : "Inactive",
                });
            } else {
                form.resetFields();
            }
        }
    }, [open, mode, kycData, form]);

    const handleSubmit = async () => {
        try {
            const values = await form.validateFields();
            setLoading(true);

            const lookupPayload = {
                categoryCode: 'KYC_TYPE',
                lookupValue: values.categoryName,
                isActive: values.status === "Active",
            };

            let response;
            if (mode === "add") {
                response = await superAdmin.createCommonLookup(lookupPayload);
            } else {
                if (!kycData?.lookupId) {
                    toastService.error("Category ID is missing");
                    return;
                }
                response = await superAdmin.updateCommonLookup(
                    kycData.lookupId,
                    lookupPayload
                );
            }

            if (response.status) {
                toastService.success(
                    mode === "add"
                        ? "KYC Type added successfully"
                        : "KYC Type updated successfully"
                );
                onSave();
                onCancel();
            } else {
                toastService.error(response.errmessage || "Save failed");
            }
        } catch (error: any) {
            if (error.errorFields) {
                return;
            }
            // Display the actual error message from the API (e.g., duplicate KYC category message)
            const errorMessage = error?.response?.data?.message || error?.message || "Save failed";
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
            title={mode === "add" ? "Add KYC Type" : "Edit KYC Type"}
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
                    name="categoryName"
                    label="Category Name"
                    validateTrigger={["onChange", "onBlur"]}
                    rules={[
                        { required: true, message: "Please enter category name" },
                        { min: 2, message: "Category name must be at least 2 characters" },
                        { max: 200, message: "Category name must not exceed 200 characters" },
                    ]}
                
                    normalize={toProperCase}>
                    <Input placeholder="Enter category name" />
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
                            {mode === "add" ? "Add" : "Update"}
                        </Button>
                    </Space>
                </Form.Item>
            </Form>
        </Modal>
    );
};

export default AddEditKycCategory;

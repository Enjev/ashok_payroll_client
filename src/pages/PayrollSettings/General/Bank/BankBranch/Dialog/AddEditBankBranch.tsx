import React, { useState, useEffect } from "react";
import { Modal, Form, Input, Button, Space, Switch } from "antd";
import { superAdmin } from "../../../../../../services/api.services";
import toastService from "../../../../../../utils/toastService";
import { BranchData } from "../../../../../../types";

interface AddEditBankBranchProps {
    open: boolean;
    onCancel: () => void;
    onSave: () => void;
    branchData: BranchData | null;
    bankId: number;
    mode?: "add" | "edit";
}

const AddEditBankBranch: React.FC<AddEditBankBranchProps> = ({
    open,
    onCancel,
    onSave,
    branchData,
    bankId,
    mode = "add",
}) => {
    const [form] = Form.useForm();
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (open) {
            if (mode === "edit" && branchData) {
                form.setFieldsValue({
                    branchName: branchData.branchName,
                    ifscCode: branchData.ifscCode,
                    isActive: branchData.isActive ?? true,
                });
            } else {
                form.resetFields();
                form.setFieldsValue({ isActive: true });
            }
        }
    }, [open, mode, branchData, form]);

    const handleSubmit = async () => {
        try {
            const values = await form.validateFields();
            setLoading(true);

            const payload = {
                branchName: values.branchName,
                ifscCode: values.ifscCode,
                bankId: bankId,
                isActive: values.isActive,
            };

            let response;
            if (mode === "add") {
                response = await superAdmin.createFinRegistry(payload);
            } else {
                if (!branchData?.branchId) {
                    toastService.error("Branch ID is missing");
                    return;
                }
                response = await superAdmin.updateBankBranch(
                    branchData.branchId,
                    payload
                );
            }

            if (response?.status === "success" || response?.success || response?.branchId || response?.registryId || response) {
                toastService.success(
                    mode === "add"
                        ? "Branch added successfully"
                        : "Branch updated successfully"
                );
                onSave();
                onCancel();
            } else {
                toastService.error(response?.message || response?.errmessage || "Save failed");
            }
        } catch (error: any) {
            if (error.errorFields) {
                return;
            }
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
            title={mode === "add" ? "Add Bank Branch" : "Edit Bank Branch"}
            open={open}
            onCancel={handleCancel}
            footer={null}
            width={500}
            destroyOnHidden
        >
            <Form form={form} layout="vertical" onFinish={handleSubmit}>
                <Form.Item
                    name="branchName"
                    label="Branch Name"
                    rules={[{ required: true, message: "Please enter branch name" }]}
                >
                    <Input placeholder="Enter branch name" />
                </Form.Item>

                <Form.Item
                    name="ifscCode"
                    label="IFSC Code"
                    rules={[{ required: true, message: "Please enter IFSC code" }]}
                >
                    <Input placeholder="Enter IFSC code" />
                </Form.Item>

                <Form.Item
                    name="isActive"
                    label="Status"
                    valuePropName="checked"
                >
                    <Switch checkedChildren="Active" unCheckedChildren="Inactive" />
                </Form.Item>

                <Form.Item style={{ marginBottom: 0, textAlign: "right" }}>
                    <Space>
                        <Button onClick={handleCancel}>Cancel</Button>
                        <Button type="primary" htmlType="submit" loading={loading}>
                            {mode === "add" ? "Add" : "Update"}
                        </Button>
                    </Space>
                </Form.Item>
            </Form>
        </Modal>
    );
};

export default AddEditBankBranch;

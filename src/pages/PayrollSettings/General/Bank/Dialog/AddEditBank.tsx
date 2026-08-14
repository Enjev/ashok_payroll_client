import React, { useState, useEffect } from "react";
import { toProperCase } from "../../../../../utils/stringUtils";
import {
    Modal,
    Form,
    Input,
    Button,
    Space,
} from "antd";
import { superAdmin } from "../../../../../services/api.services";
import toastService from "../../../../../utils/toastService";
import "./AddEditBank.css";

export interface BankData {
    bankId?: number;
    bankName: string;
    bankCode?: string;
    isActive?: boolean;
    branchCount?: number;
}

interface AddEditBankProps {
    open: boolean;
    onCancel: () => void;
    onSave: () => void;
    bankData: BankData | null;
    mode?: "add" | "edit";
}

const AddEditBank: React.FC<AddEditBankProps> = ({
    open,
    onCancel,
    onSave,
    bankData,
    mode = "add",
}) => {
    const [form] = Form.useForm();
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (open) {
            if (mode === "edit" && bankData) {
                form.setFieldsValue({
                    bankName: bankData.bankName,
                    bankCode: bankData.bankCode,
                });
            } else {
                form.resetFields();
            }
        }
    }, [open, mode, bankData, form]);

    const handleSubmit = async () => {
        try {
            const values = await form.validateFields();
            setLoading(true);

            const bankPayload = {
                bankName: values.bankName,
                bankCode: values.bankCode || null,
                isActive: true,
            };

            let response;
            if (mode === "add") {
                response = await superAdmin.createBank(bankPayload);
            } else {
                if (!bankData?.bankId) {
                    toastService.error("Bank ID is missing");
                    return;
                }
                response = await superAdmin.updateBank(
                    bankData.bankId,
                    bankPayload
                );
            }

            if (response.status === "success") {
                toastService.success(
                    mode === "add"
                        ? "Bank added successfully"
                        : "Bank updated successfully"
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
            // Display the actual error message from the API (e.g., duplicate bank message)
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
            title={mode === "add" ? "Add Bank" : "Edit Bank"}
            open={open}
            onCancel={handleCancel}
            footer={null}
            width={600}
            destroyOnHidden
        >
            <Form
                form={form}
                layout="vertical"
                onFinish={handleSubmit}
            >
                <Form.Item
                    name="bankName"
                    label="Bank Name"
                    validateTrigger={["onChange", "onBlur"]}
                    rules={[
                        { required: true, message: "Please enter bank name" },
                        { max: 100, message: "Bank name must not exceed 100 characters" },
                    ]}
                
                    normalize={toProperCase}>
                    <Input placeholder="Enter bank name" />
                </Form.Item>

                <Form.Item
                    name="bankCode"
                    label="Bank Code (Optional)"
                    rules={[
                        { max: 20, message: "Bank code must not exceed 20 characters" },
                    ]}
                
                    normalize={toProperCase}>
                    <Input placeholder="Enter bank code (e.g., HDFC, ICIC)" />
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

export default AddEditBank;

import React, { useState, useEffect } from "react";
import {
    Modal,
    Form,
    Input,
    Select,
    Button,
    Row,
    Col,
    Typography,
} from "antd";
import { superAdmin } from "../../../../../../services/api.services";
import toastService from "../../../../../../utils/toastService";
import { CompanyBankAccountData } from "../../../../../../types";
import "./AddEditCompanyBankAccount.css";

const { Option } = Select;
const { Text } = Typography;

export const ACCOUNT_TYPES = [
    "Saving",
    "OCC Account",
    "OD Account",
    "Current Account",
    "Loan",
    "BG",
    "MMD",
    "FD",
] as const;

interface AddEditCompanyBankAccountProps {
    open: boolean;
    onCancel: () => void;
    onSave: () => void;
    companyId: number;
    companyName?: string;
    accountData: CompanyBankAccountData | null;
    mode?: "add" | "edit";
}

// IFSC format validation pattern (4 letters, 0, 6 letters/digits)
const IFSC_PATTERN = /^[A-Z]{4}0[A-Z0-9]{6}$/;

const AddEditCompanyBankAccount: React.FC<AddEditCompanyBankAccountProps> = ({
    open,
    onCancel,
    onSave,
    companyId,
    companyName,
    accountData,
    mode = "add",
}) => {
    const [form] = Form.useForm();
    const [loading, setLoading] = useState(false);
    const [bankOptions, setBankOptions] = useState<string[]>([]);
    const [loadingBanks, setLoadingBanks] = useState(false);

    useEffect(() => {
        if (open) {
            loadMasterBanks();
            if (mode === "edit" && accountData) {
                form.setFieldsValue({
                    bankName: accountData.bankName,
                    ifscCode: accountData.ifscCode,
                    accountNumber: accountData.accountNumber,
                    accountType: accountData.accountType,
                    accountPurpose: accountData.accountPurpose,
                    city: accountData.city,
                    status: accountData.status || (accountData.isActive ? "Active" : "Inactive"),
                });
            } else {
                form.resetFields();
                form.setFieldsValue({
                    status: "Active",
                });
            }
        }
    }, [open, mode, accountData, form]);

    const loadMasterBanks = async () => {
        setLoadingBanks(true);
        try {
            const response = await superAdmin.getAllBanks();
            const extractApiData = (res: any) => {
                if (!res) return [];
                if (Array.isArray(res)) return res;
                if (res.data !== undefined && Array.isArray(res.data)) return res.data;
                if (res.data !== undefined && res.data.content !== undefined && Array.isArray(res.data.content)) return res.data.content;
                return res;
            };
            const list = extractApiData(response);
            const names: string[] = list
                .map((item: any) => item.bankName || item.name)
                .filter((name: any) => name && typeof name === "string" && name.trim() !== "")
                .map((name: string) => name.trim())
                .sort((a: string, b: string) => a.localeCompare(b));

            const uniqueList = Array.from(new Set(names));

            if (accountData?.bankName && !uniqueList.includes(accountData.bankName)) {
                uniqueList.unshift(accountData.bankName);
            }

            setBankOptions(uniqueList);
        } catch (err) {
            console.error("Failed to fetch banks from Bank Master", err);
        } finally {
            setLoadingBanks(false);
        }
    };

    const handleSubmit = async () => {
        try {
            const values = await form.validateFields();
            setLoading(true);

            const payload = {
                companyId,
                bankName: values.bankName.trim(),
                ifscCode: values.ifscCode.trim().toUpperCase(),
                accountNumber: values.accountNumber.trim(),
                accountType: values.accountType,
                accountPurpose: values.accountPurpose.trim(),
                city: values.city.trim(),
                status: values.status,
                isActive: values.status === "Active",
            };

            if (mode === "edit" && accountData?.bankAccountId) {
                const response = await superAdmin.updateCompanyBankAccount(accountData.bankAccountId, {
                    ...payload,
                    bankAccountId: accountData.bankAccountId,
                });
                if (response?.status === "success" || response?.status) {
                    toastService.success("Bank account updated successfully");
                    onSave();
                    onCancel();
                } else {
                    toastService.error(response?.message || "Failed to update bank account");
                }
            } else {
                const response = await superAdmin.createCompanyBankAccount(payload);
                if (response?.status === "success" || response?.status) {
                    toastService.success("Bank account added successfully");
                    onSave();
                    onCancel();
                } else {
                    toastService.error(response?.message || "Failed to add bank account");
                }
            }
        } catch (error: any) {
            if (error?.errorFields) {
                // Form validation error
                return;
            }
            const errorMsg =
                error?.response?.data?.message ||
                error?.message ||
                (mode === "edit" ? "Failed to update bank account" : "Failed to add bank account");
            toastService.error(errorMsg);
        } finally {
            setLoading(false);
        }
    };

    return (
        <Modal
            title={
                <div>
                    <span style={{ fontSize: 16, fontWeight: 600 }}>
                        {mode === "edit" ? "Edit Bank Account" : "Add Bank Account"}
                    </span>
                    {companyName && (
                        <div style={{ fontSize: 12, fontWeight: 400, color: "#666", marginTop: 2 }}>
                            Company: <Text strong>{companyName}</Text>
                        </div>
                    )}
                </div>
            }
            open={open}
            onCancel={onCancel}
            width={700}
            destroyOnHidden
            footer={[
                <Button key="cancel" onClick={onCancel} disabled={loading}>
                    Cancel
                </Button>,
                <Button key="submit" type="primary" loading={loading} onClick={handleSubmit}>
                    {mode === "edit" ? "Update" : "Save"}
                </Button>,
            ]}
        >
            <Form
                form={form}
                layout="vertical"
                validateTrigger={["onChange", "onBlur"]}
                style={{ marginTop: 16 }}
            >
                <Row gutter={16}>
                    <Col xs={24} sm={12}>
                        <Form.Item
                            label="Bank Name"
                            name="bankName"
                            rules={[
                                { required: true, message: "Bank Name is mandatory" },
                            ]}
                        >
                            <Select
                                showSearch
                                placeholder="Select bank"
                                optionFilterProp="children"
                                loading={loadingBanks}
                                allowClear
                                filterOption={(input, option) =>
                                    String(option?.children ?? "")
                                        .toLowerCase()
                                        .includes(input.toLowerCase())
                                }
                            >
                                {bankOptions.map((name) => (
                                    <Option key={name} value={name}>
                                        {name}
                                    </Option>
                                ))}
                            </Select>
                        </Form.Item>
                    </Col>
                    <Col xs={24} sm={12}>
                        <Form.Item
                            label="IFSC Code"
                            name="ifscCode"
                            normalize={(value) => (value ? value.toUpperCase().trim() : "")}
                            rules={[
                                { required: true, message: "IFSC Code is mandatory" },
                                {
                                    pattern: IFSC_PATTERN,
                                    message: "Enter valid 11-digit IFSC code (e.g. SBIN0001234)",
                                },
                            ]}
                        >
                            <Input placeholder="e.g. SBIN0001234" maxLength={11} />
                        </Form.Item>
                    </Col>
                </Row>

                <Row gutter={16}>
                    <Col xs={24} sm={12}>
                        <Form.Item
                            label="Account Number"
                            name="accountNumber"
                            rules={[
                                { required: true, message: "Account Number is mandatory" },
                                {
                                    pattern: /^[0-9A-Za-z]+$/,
                                    message: "Account number should contain valid characters",
                                },
                                { max: 50, message: "Account number cannot exceed 50 characters" },
                            ]}
                        >
                            <Input placeholder="Enter account number" />
                        </Form.Item>
                    </Col>
                    <Col xs={24} sm={12}>
                        <Form.Item
                            label="Account Type"
                            name="accountType"
                            rules={[{ required: true, message: "Account Type is mandatory" }]}
                        >
                            <Select placeholder="Select account type">
                                {ACCOUNT_TYPES.map((type) => (
                                    <Option key={type} value={type}>
                                        {type}
                                    </Option>
                                ))}
                            </Select>
                        </Form.Item>
                    </Col>
                </Row>

                <Row gutter={16}>
                    <Col xs={24} sm={12}>
                        <Form.Item
                            label="City"
                            name="city"
                            rules={[
                                { required: true, message: "City is mandatory" },
                                { max: 100, message: "City cannot exceed 100 characters" },
                            ]}
                        >
                            <Input placeholder="Enter city (e.g. Coimbatore)" />
                        </Form.Item>
                    </Col>
                    <Col xs={24} sm={12}>
                        <Form.Item
                            label="Status"
                            name="status"
                            rules={[{ required: true, message: "Status is mandatory" }]}
                        >
                            <Select placeholder="Select status">
                                <Option value="Active">Active</Option>
                                <Option value="Inactive">Inactive</Option>
                            </Select>
                        </Form.Item>
                    </Col>
                </Row>

                <Row gutter={16}>
                    <Col span={24}>
                        <Form.Item
                            label="Account Purpose"
                            name="accountPurpose"
                            rules={[
                                { required: true, message: "Account Purpose is mandatory" },
                                { max: 255, message: "Account Purpose cannot exceed 255 characters" },
                            ]}
                        >
                            <Input.TextArea
                                rows={3}
                                placeholder="Enter account purpose (e.g. Salary Disbursement, Operations, Vendor Payments)"
                            />
                        </Form.Item>
                    </Col>
                </Row>
            </Form>
        </Modal>
    );
};

export default AddEditCompanyBankAccount;

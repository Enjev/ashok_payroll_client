import React, { useState, useEffect } from "react";
import {
    Modal,
    Form,
    Input,
    Select,
    Button,
    Space,
    Row,
    Col,
    Typography,
} from "antd";
import { superAdmin } from "../../../../../services/api.services";
import toastService from "../../../../../utils/toastService";
import "./AddEditCompany.css";

const { TextArea } = Input;
const { Option } = Select;
const { Text } = Typography;

// Company Data Interface matching backend response
export interface CompanyData {
    companyId?: number;
    companyCode: string;
    companyName: string;
    companyRegNo?: string;
    pfRegNo?: string;
    esiRegNo?: string;
    ebServiceNo?: string;
    gstNo?: string;
    panNo?: string;
    cinNo?: string;
    logo?: string;
    website?: string;
    email?: string;
    phone?: string;
    isActive: boolean;
    createdBy?: string;
    createdDateTime?: string;
    updatedBy?: string;
    updatedDateTime?: string;
}

interface AddEditCompanyProps {
    open: boolean;
    onCancel: () => void;
    onSave: () => void;
    companyData: CompanyData | null;
    mode?: "add" | "edit";
}

// Validation patterns
const GST_PATTERN = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
const PAN_PATTERN = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Helper to auto-generate company code from name
const generateCompanyCode = (companyName: string): string => {
    return companyName
        .replace(/[^a-zA-Z0-9]/g, '')
        .substring(0, 10)
        .toUpperCase();
};

const AddEditCompany: React.FC<AddEditCompanyProps> = ({
    open,
    onCancel,
    onSave,
    companyData,
    mode = "add",
}) => {
    const [form] = Form.useForm();
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (open) {
            if (mode === "edit" && companyData) {
                form.setFieldsValue({
                    companyCode: companyData.companyCode,
                    companyName: companyData.companyName,
                    companyRegNo: companyData.companyRegNo,
                    pfRegNo: companyData.pfRegNo,
                    esiRegNo: companyData.esiRegNo,
                    ebServiceNo: companyData.ebServiceNo,
                    gstNo: companyData.gstNo,
                    panNo: companyData.panNo,
                    cinNo: companyData.cinNo,
                    logo: companyData.logo,
                    website: companyData.website,
                    email: companyData.email,
                    phone: companyData.phone,
                    isActive: companyData.isActive ? "Active" : "Inactive",
                });
            } else {
                form.resetFields();
                form.setFieldsValue({ isActive: "Active" });
            }
        }
    }, [open, mode, companyData, form]);

    // Auto-generate company code when name changes (only in add mode)
    const handleCompanyNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (mode === "add") {
            const generatedCode = generateCompanyCode(e.target.value);
            form.setFieldsValue({ companyCode: generatedCode });
        }
    };

    const handleSubmit = async () => {
        try {
            const values = await form.validateFields();
            setLoading(true);

            const companyPayload = {
                companyCode: values.companyCode,
                companyName: values.companyName,
                companyRegNo: values.companyRegNo || undefined,
                pfRegNo: values.pfRegNo || undefined,
                esiRegNo: values.esiRegNo || undefined,
                ebServiceNo: values.ebServiceNo || undefined,
                gstNo: values.gstNo || undefined,
                panNo: values.panNo || undefined,
                cinNo: values.cinNo || undefined,
                logo: values.logo || undefined,
                website: values.website || undefined,
                email: values.email || undefined,
                phone: values.phone || undefined,
                isActive: values.isActive === "Active",
            };

            let response;
            if (mode === "add") {
                response = await superAdmin.createCompany(companyPayload);
            } else {
                if (!companyData?.companyId) {
                    toastService.error("Company ID is missing");
                    return;
                }
                response = await superAdmin.updateCompany(
                    companyData.companyId,
                    { ...companyPayload, companyId: companyData.companyId }
                );
            }

            if (response?.success || response?.status === "success") {
                toastService.success(
                    response.message || (mode === "add"
                        ? "Company created successfully"
                        : "Company updated successfully")
                );
                onSave();
                onCancel();
            } else {
                toastService.error(response?.message || "Operation failed");
            }
        } catch (error: any) {
            if (error.errorFields) {
                return;
            }
            // Display the actual error message from the API
            const errorMessage = error?.response?.data?.message || error?.message || "Operation failed";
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
            title={mode === "add" ? "Add Company" : "Edit Company"}
            open={open}
            onCancel={handleCancel}
            footer={null}
            width={800}
            destroyOnHidden
        >
            <Form
                form={form}
                layout="vertical"
                onFinish={handleSubmit}
            >
                <Row gutter={16}>
                    <Col xs={24} sm={12}>
                        <Form.Item
                            name="companyCode"
                            label="Company Code"
                            validateTrigger={["onChange", "onBlur"]}
                            rules={[
                                { required: true, message: "Please enter company code" },
                                { max: 20, message: "Company code must not exceed 20 characters" },
                                {
                                    pattern: /^[A-Za-z0-9]+$/,
                                    message: "Company code must be alphanumeric"
                                },
                            ]}
                        >
                            <Input
                                placeholder="Enter company code"
                                style={{ textTransform: 'uppercase' }}
                                disabled={mode === "edit"}
                            />
                        </Form.Item>
                    </Col>
                    <Col xs={24} sm={12}>
                        <Form.Item
                            name="companyName"
                            label="Company Name"
                            validateTrigger={["onChange", "onBlur"]}
                            rules={[
                                { required: true, message: "Please enter company name" },
                                { max: 255, message: "Company name must not exceed 255 characters" },
                            ]}
                        >
                            <Input
                                placeholder="Enter company name"
                                onChange={handleCompanyNameChange}
                            />
                        </Form.Item>
                    </Col>
                </Row>

                <Row gutter={16}>
                    <Col xs={24} sm={12}>
                        <Form.Item
                            name="companyRegNo"
                            label="I.F Registration No."
                            rules={[
                                { max: 50, message: "Registration number must not exceed 50 characters" },
                            ]}
                        >
                            <Input placeholder="Enter registration number" />
                        </Form.Item>
                    </Col>
                    <Col xs={24} sm={12}>
                        <Form.Item
                            name="cinNo"
                            label="CIN Number"
                            rules={[
                                { max: 25, message: "CIN number must not exceed 25 characters" },
                            ]}
                        >
                            <Input placeholder="Enter CIN number" />
                        </Form.Item>
                    </Col>
                </Row>

                <Row gutter={16}>
                    <Col xs={24} sm={12}>
                        <Form.Item
                            name="pfRegNo"
                            label="PF Registration No."
                            rules={[
                                { max: 50, message: "PF Registration number must not exceed 50 characters" },
                            ]}
                        >
                            <Input placeholder="Enter PF Registration number" />
                        </Form.Item>
                    </Col>
                    <Col xs={24} sm={12}>
                        <Form.Item
                            name="esiRegNo"
                            label="ESI Registration No."
                            rules={[
                                { max: 50, message: "ESI Registration number must not exceed 50 characters" },
                            ]}
                        >
                            <Input placeholder="Enter ESI Registration number" />
                        </Form.Item>
                    </Col>
                </Row>

                <Row gutter={16}>
                    <Col xs={24} sm={12}>
                        <Form.Item
                            name="ebServiceNo"
                            label="EB Service No."
                            rules={[
                                { max: 50, message: "EB Service number must not exceed 50 characters" },
                            ]}
                        >
                            <Input placeholder="Enter EB Service number" />
                        </Form.Item>
                    </Col>
                    <Col xs={24} sm={12}>
                        <Form.Item
                            name="gstNo"
                            label="GST Number"
                            validateTrigger={["onChange", "onBlur"]}
                            rules={[
                                {
                                    pattern: GST_PATTERN,
                                    message: "Invalid GST format (e.g., 33AABCU9603R1ZM)"
                                },
                            ]}
                            extra={<Text type="secondary" style={{ fontSize: 11 }}>Format: 33AABCU9603R1ZM</Text>}
                        >
                            <Input
                                placeholder="Enter GST number"
                                style={{ textTransform: 'uppercase' }}
                            />
                        </Form.Item>
                    </Col>
                </Row>

                <Row gutter={16}>
                    <Col xs={24} sm={12}>
                        <Form.Item
                            name="panNo"
                            label="PAN Number"
                            validateTrigger={["onChange", "onBlur"]}
                            rules={[
                                {
                                    pattern: PAN_PATTERN,
                                    message: "Invalid PAN format (e.g., AABCU9603R)"
                                },
                            ]}
                            extra={<Text type="secondary" style={{ fontSize: 11 }}>Format: AABCU9603R</Text>}
                        >
                            <Input
                                placeholder="Enter PAN number"
                                style={{ textTransform: 'uppercase' }}
                            />
                        </Form.Item>
                    </Col>
                    <Col xs={24} sm={12}>
                        <Form.Item
                            name="email"
                            label="Email"
                            validateTrigger={["onChange", "onBlur"]}
                            rules={[
                                {
                                    pattern: EMAIL_PATTERN,
                                    message: "Please enter a valid email address"
                                },
                                { max: 255, message: "Email must not exceed 255 characters" },
                            ]}
                        >
                            <Input placeholder="Enter email address" />
                        </Form.Item>
                    </Col>
                </Row>

                <Row gutter={16}>
                    <Col xs={24} sm={12}>
                        <Form.Item
                            name="phone"
                            label="Phone"
                            rules={[
                                { pattern: /^[0-9]{10}$/, message: "Please enter a valid 10-digit phone number" },
                            ]}
                        >
                            <Input placeholder="Enter phone number" maxLength={10} />
                        </Form.Item>
                    </Col>
                    <Col xs={24} sm={12}>
                        <Form.Item
                            name="website"
                            label="Website"
                            rules={[
                                { max: 255, message: "Website URL must not exceed 255 characters" },
                                { type: 'url', message: "Please enter a valid URL" },
                            ]}
                        >
                            <Input placeholder="Enter website URL (e.g., https://www.example.com)" />
                        </Form.Item>
                    </Col>
                </Row>

                <Row gutter={16}>
                    <Col xs={24} sm={12}>
                        <Form.Item
                            name="logo"
                            label="Logo URL"
                            rules={[
                                { type: 'url', message: "Please enter a valid URL" },
                            ]}
                        >
                            <Input placeholder="Enter logo URL or paste Base64 string" />
                        </Form.Item>
                    </Col>
                    <Col xs={24} sm={12}>
                        <Form.Item
                            name="isActive"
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
                    </Col>
                </Row>

                <Form.Item style={{ marginBottom: 0, textAlign: "right" }}>
                    <Space>
                        <Button onClick={handleCancel}>Cancel</Button>
                        <Button
                            type="primary"
                            htmlType="submit"
                            loading={loading}
                        >
                            {mode === "add" ? "Create Company" : "Update Company"}
                        </Button>
                    </Space>
                </Form.Item>
            </Form>
        </Modal>
    );
};

export default AddEditCompany;

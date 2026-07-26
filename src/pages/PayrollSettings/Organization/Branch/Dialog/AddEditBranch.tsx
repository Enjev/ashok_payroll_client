import React, { useState, useEffect } from "react";
import {
    Modal,
    Form,
    Input,
    Button,
    Space,
    Row,
    Col,
    Switch,
    Select,
    Typography,
} from "antd";
import { superAdmin } from "../../../../../services/api.services";
import toastService from "../../../../../utils/toastService";
import type { BranchData } from "../Branch";
import "./AddEditBranch.css";

const { TextArea } = Input;
const { Text } = Typography;
const { Option } = Select;

// Company option interface
interface CompanyOption {
    companyId: number;
    companyCode: string;
    companyName: string;
}

// Geo location option interface
interface GeoOption {
    geoId: number;
    nodeName: string;
    nodeType: string;
}

interface AddEditBranchProps {
    open: boolean;
    onCancel: () => void;
    onSave: () => void;
    branchData: BranchData | null;
    companies: CompanyOption[];
    mode?: "add" | "edit";
}

// Validation patterns
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Helper to suggest branch code based on company and branch name
const suggestBranchCode = (companyCode: string, branchName: string): string => {
    if (!companyCode || !branchName) return "";
    const branchPart = branchName
        .replace(/[^a-zA-Z0-9]/g, '')
        .substring(0, 5)
        .toUpperCase();
    return `${companyCode}-${branchPart}-001`;
};

const AddEditBranch: React.FC<AddEditBranchProps> = ({
    open,
    onCancel,
    onSave,
    branchData,
    companies,
    mode = "add",
}) => {
    const [form] = Form.useForm();
    const [loading, setLoading] = useState(false);
    const [geoLocations, setGeoLocations] = useState<GeoOption[]>([]);
    const [headOfficeWarning, setHeadOfficeWarning] = useState<string | null>(null);
    const [selectedCompanyId, setSelectedCompanyId] = useState<number | null>(null);

    useEffect(() => {
        fetchGeoLocations();
    }, []);

    useEffect(() => {
        if (open) {
            if (mode === "edit" && branchData) {
                form.setFieldsValue({
                    companyId: branchData.companyId,
                    branchCode: branchData.branchCode,
                    branchName: branchData.branchName,
                    address: branchData.address,
                    geoId: branchData.geoId,
                    phone: branchData.phone,
                    email: branchData.email,
                    isHeadOffice: branchData.isHeadOffice,
                    isActive: branchData.isActive,
                });
                setSelectedCompanyId(branchData.companyId);
            } else {
                form.resetFields();
                form.setFieldsValue({ isActive: true, isHeadOffice: false });
                setSelectedCompanyId(null);
            }
            setHeadOfficeWarning(null);
        }
    }, [open, mode, branchData, form]);

    const fetchGeoLocations = async () => {
        try {
            const response = await superAdmin.getGeoTree('COUNTRY');
            if ((response?.success || response?.status === "success") && Array.isArray(response.data)) {
                // Filter to get states/districts for dropdown
                const locations: GeoOption[] = response.data.map((item: any) => ({
                    geoId: item.geoNodeId || item.geoId,
                    nodeName: item.nodeName,
                    nodeType: item.nodeType,
                }));
                setGeoLocations(locations);
            }
        } catch (error: any) {
            console.error("Failed to fetch geo locations:", error);
        }
    };

    // Check if another branch is already head office for this company
    const checkHeadOffice = async (companyId: number) => {
        if (!companyId) return;

        try {
            const response = await superAdmin.getBranchesByCompany(companyId);
            if ((response?.success || response?.status === "success") && Array.isArray(response.data)) {
                const existingHeadOffice = response.data.find(
                    (b: any) => b.isHeadOffice && b.branchId !== branchData?.branchId
                );
                if (existingHeadOffice) {
                    setHeadOfficeWarning(
                        `"${existingHeadOffice.branchName}" is already the Head Office for this company. Setting this branch as Head Office will update the previous one.`
                    );
                } else {
                    setHeadOfficeWarning(null);
                }
            }
        } catch (error) {
            console.error("Failed to check head office:", error);
        }
    };

    const handleCompanyChange = (companyId: number) => {
        setSelectedCompanyId(companyId);
        const company = companies.find(c => c.companyId === companyId);

        // Auto-suggest branch code in add mode
        if (mode === "add" && company) {
            const branchName = form.getFieldValue("branchName") || "";
            if (branchName) {
                const suggestedCode = suggestBranchCode(company.companyCode, branchName);
                form.setFieldsValue({ branchCode: suggestedCode });
            }
        }

        // Check for existing head office
        const isHeadOffice = form.getFieldValue("isHeadOffice");
        if (isHeadOffice) {
            checkHeadOffice(companyId);
        }
    };

    const handleBranchNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (mode === "add" && selectedCompanyId) {
            const company = companies.find(c => c.companyId === selectedCompanyId);
            if (company) {
                const suggestedCode = suggestBranchCode(company.companyCode, e.target.value);
                form.setFieldsValue({ branchCode: suggestedCode });
            }
        }
    };

    const handleHeadOfficeChange = (checked: boolean) => {
        if (checked && selectedCompanyId) {
            checkHeadOffice(selectedCompanyId);
        } else {
            setHeadOfficeWarning(null);
        }
    };

    const handleSubmit = async () => {
        try {
            const values = await form.validateFields();
            setLoading(true);

            const branchPayload = {
                companyId: values.companyId,
                branchCode: values.branchCode,
                branchName: values.branchName,
                address: values.address || undefined,
                geoId: values.geoId || undefined,
                phone: values.phone || undefined,
                email: values.email || undefined,
                isHeadOffice: values.isHeadOffice ?? false,
                isActive: values.isActive ?? true,
            };

            let response;
            if (mode === "add") {
                response = await superAdmin.createBranch(branchPayload);
            } else {
                if (!branchData?.branchId) {
                    toastService.error("Branch ID is missing");
                    return;
                }
                response = await superAdmin.updateBranch(
                    branchData.branchId,
                    { ...branchPayload, branchId: branchData.branchId }
                );
            }

            if (response?.success || response?.status === "success") {
                toastService.success(
                    response.message || (mode === "add"
                        ? "Branch created successfully"
                        : "Branch updated successfully")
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
        setHeadOfficeWarning(null);
        setSelectedCompanyId(null);
        onCancel();
    };

    return (
        <Modal
            title={mode === "add" ? "Add Branch" : "Edit Branch"}
            open={open}
            onCancel={handleCancel}
            footer={null}
            width={700}
            destroyOnHidden
        >
            <Form
                form={form}
                layout="vertical"
                onFinish={handleSubmit}
            >
                <Row gutter={16}>
                    <Col span={24}>
                        <Form.Item
                            name="companyId"
                            label="Company"
                            rules={[
                                { required: true, message: "Please select a company" },
                            ]}
                        >
                            <Select
                                placeholder="Select a company"
                                showSearch
                                optionFilterProp="children"
                                onChange={handleCompanyChange}
                                disabled={mode === "edit"}
                            >
                                {companies.map((company) => (
                                    <Option key={company.companyId} value={company.companyId}>
                                        {company.companyName} ({company.companyCode})
                                    </Option>
                                ))}
                            </Select>
                        </Form.Item>
                    </Col>
                </Row>

                <Row gutter={16}>
                    <Col xs={24} sm={12}>
                        <Form.Item
                            name="branchCode"
                            label="Branch Code"
                            validateTrigger={["onChange", "onBlur"]}
                            rules={[
                                { required: true, message: "Please enter branch code" },
                                { max: 20, message: "Branch code must not exceed 20 characters" },
                            ]}
                        >
                            <Input
                                placeholder="Enter branch code"
                                style={{ textTransform: 'uppercase' }}
                                disabled={mode === "edit"}
                            />
                        </Form.Item>
                    </Col>
                    <Col xs={24} sm={12}>
                        <Form.Item
                            name="branchName"
                            label="Branch Name"
                            validateTrigger={["onChange", "onBlur"]}
                            rules={[
                                { required: true, message: "Please enter branch name" },
                                { max: 255, message: "Branch name must not exceed 255 characters" },
                            ]}
                        >
                            <Input
                                placeholder="Enter branch name"
                                onChange={handleBranchNameChange}
                            />
                        </Form.Item>
                    </Col>
                </Row>

                <Row gutter={16}>
                    <Col span={24}>
                        <Form.Item
                            name="address"
                            label="Address"
                        >
                            <TextArea
                                placeholder="Enter branch address"
                                rows={3}
                            />
                        </Form.Item>
                    </Col>
                </Row>

                <Row gutter={16}>
                    <Col span={24}>
                        <Form.Item
                            name="geoId"
                            label="Location (State/District)"
                        >
                            <Select
                                placeholder="Select location"
                                showSearch
                                optionFilterProp="children"
                                allowClear
                            >
                                {geoLocations.map((geo) => (
                                    <Option key={geo.geoId} value={geo.geoId}>
                                        {geo.nodeName} ({geo.nodeType})
                                    </Option>
                                ))}
                            </Select>
                        </Form.Item>
                    </Col>
                </Row>

                <Row gutter={16}>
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
                    <Col xs={24} sm={12}>
                        <Form.Item
                            name="phone"
                            label="Phone"
                            rules={[
                                { max: 20, message: "Phone must not exceed 20 characters" },
                            ]}
                        >
                            <Input placeholder="Enter phone number" />
                        </Form.Item>
                    </Col>
                </Row>

                <Row gutter={16}>
                    <Col xs={24} sm={12}>
                        <Form.Item
                            name="isHeadOffice"
                            label="Is Head Office?"
                            valuePropName="checked"
                            extra={headOfficeWarning && (
                                <Text type="warning" style={{ fontSize: 11 }}>
                                    {headOfficeWarning}
                                </Text>
                            )}
                        >
                            <Switch
                                checkedChildren="Yes"
                                unCheckedChildren="No"
                                onChange={handleHeadOfficeChange}
                            />
                        </Form.Item>
                    </Col>
                    <Col xs={24} sm={12}>
                        <Form.Item
                            name="isActive"
                            label="Active"
                            valuePropName="checked"
                        >
                            <Switch checkedChildren="Active" unCheckedChildren="Inactive" />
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
                            {mode === "add" ? "Create Branch" : "Update Branch"}
                        </Button>
                    </Space>
                </Form.Item>
            </Form>
        </Modal>
    );
};

export default AddEditBranch;

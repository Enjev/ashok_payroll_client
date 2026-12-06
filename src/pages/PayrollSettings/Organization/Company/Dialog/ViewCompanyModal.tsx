import RefreshableImg from "../../../../../components/RefreshableImg";
import { viewStoredDocument } from "../../../../../utils/viewStoredDocument";
import React, { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { Modal, Descriptions, Tag, Button, Tabs, Table, Spin } from "antd";
import { BankOutlined, InfoCircleOutlined, PlusOutlined } from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import { CompanyData } from "../Company";
import { superAdmin } from "../../../../../services/api.services";
import { CompanyBankAccountData } from "../../../../../types";

interface ViewCompanyModalProps {
    open: boolean;
    onCancel: () => void;
    companyData: CompanyData | null;
}

const ViewCompanyModal: React.FC<ViewCompanyModalProps> = ({
    open,
    onCancel,
    companyData,
}) => {
    const navigate = useNavigate();
    const [bankAccounts, setBankAccounts] = useState<CompanyBankAccountData[]>([]);
    const [loadingBankAccounts, setLoadingBankAccounts] = useState(false);
    const [activeTab, setActiveTab] = useState<string>("details");

    const fetchBankAccounts = useCallback(async (companyId: number) => {
        setLoadingBankAccounts(true);
        try {
            const response = await superAdmin.getCompanyBankAccounts(companyId);
            let list: CompanyBankAccountData[] = [];
            if (response?.data && Array.isArray(response.data)) {
                list = response.data;
            } else if (Array.isArray(response)) {
                list = response;
            }
            setBankAccounts(list);
        } catch {
            setBankAccounts([]);
        } finally {
            setLoadingBankAccounts(false);
        }
    }, []);

    useEffect(() => {
        if (open && companyData?.companyId) {
            setActiveTab("details");
            fetchBankAccounts(companyData.companyId);
        }
    }, [open, companyData, fetchBankAccounts]);

    if (!companyData) return null;

    const handleGoToManageBankAccounts = () => {
        onCancel();
        navigate(`/payrollsettings/company/${companyData.companyId}/bank-accounts`, {
            state: {
                companyId: companyData.companyId,
                companyName: companyData.companyName,
                companyCode: companyData.companyCode,
            },
        });
    };

    const bankColumns: ColumnsType<CompanyBankAccountData> = [
        {
            title: "Bank Name",
            dataIndex: "bankName",
            key: "bankName",
            render: (text) => <span style={{ fontWeight: 500 }}>{text}</span>,
        },
        {
            title: "IFSC Code",
            dataIndex: "ifscCode",
            key: "ifscCode",
            width: 130,
            render: (text) => <span style={{ fontFamily: "monospace", whiteSpace: "nowrap" }}>{text}</span>,
        },
        {
            title: "Account Number",
            dataIndex: "accountNumber",
            key: "accountNumber",
            width: 160,
            render: (text) => <span style={{ fontFamily: "monospace", fontWeight: 500, whiteSpace: "nowrap" }}>{text}</span>,
        },
        {
            title: "Type",
            dataIndex: "accountType",
            key: "accountType",
            width: 140,
            render: (type) => <Tag color="blue">{type}</Tag>,
        },
        {
            title: "City",
            dataIndex: "city",
            key: "city",
            width: 120,
            render: (text) => <span style={{ whiteSpace: "nowrap" }}>{text}</span>,
        },
        {
            title: "Purpose",
            dataIndex: "accountPurpose",
            key: "accountPurpose",
            ellipsis: true,
        },
        {
            title: "Status",
            dataIndex: "isActive",
            key: "isActive",
            width: 100,
            render: (isActive: boolean, record) => {
                const active = isActive !== undefined ? isActive : record.status === "Active";
                return (
                    <Tag color={active ? "success" : "error"}>
                        {active ? "Active" : "Inactive"}
                    </Tag>
                );
            },
        },
    ];

    const tabItems = [
        {
            key: "details",
            label: (
                <span>
                    <InfoCircleOutlined /> Company Details
                </span>
            ),
            children: (
                <Descriptions
                    bordered
                    column={{ xs: 1, sm: 2, md: 2, lg: 2, xl: 2 }}
                    size="middle"
                    labelStyle={{ width: "160px", fontWeight: 600, backgroundColor: "#f8f9fa" }}
                >
                    <Descriptions.Item label="Company Code">
                        <span style={{ fontWeight: 500 }}>{companyData.companyCode}</span>
                    </Descriptions.Item>
                    <Descriptions.Item label="Company Name">
                        <span style={{ fontWeight: 500 }}>{companyData.companyName}</span>
                    </Descriptions.Item>

                    <Descriptions.Item label="Status">
                        <Tag color={companyData.isActive ? "success" : "error"}>
                            {companyData.isActive ? "Active" : "Inactive"}
                        </Tag>
                    </Descriptions.Item>

                    <Descriptions.Item label="Registration No">
                        {companyData.companyRegNo || "-"}
                    </Descriptions.Item>
                    <Descriptions.Item label="GST No">{companyData.gstNo || "-"}</Descriptions.Item>
                    <Descriptions.Item label="PAN No">{companyData.panNo || "-"}</Descriptions.Item>
                    <Descriptions.Item label="CIN No">{companyData.cinNo || "-"}</Descriptions.Item>

                    <Descriptions.Item label="Email">{companyData.email || "-"}</Descriptions.Item>
                    <Descriptions.Item label="Phone">{companyData.phone || "-"}</Descriptions.Item>
                    <Descriptions.Item label="Website" span={2}>
                        {companyData.website ? (
                            <a href={companyData.website} target="_blank" rel="noreferrer">
                                {companyData.website}
                            </a>
                        ) : (
                            "-"
                        )}
                    </Descriptions.Item>

                    {companyData.logo && (
                        <Descriptions.Item label="Logo" span={2}>
                            <RefreshableImg
                                src={companyData.logo}
                                alt="Company Logo"
                                title="Click to view"
                                style={{ width: 100, cursor: "zoom-in" }}
                                onClick={() => viewStoredDocument(companyData.logo, "Company logo")}
                            />
                        </Descriptions.Item>
                    )}
                </Descriptions>
            ),
        },
        {
            key: "bankAccounts",
            label: (
                <span>
                    <BankOutlined /> Bank Account Details ({bankAccounts.length})
                </span>
            ),
            children: (
                <div>
                    <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 12 }}>
                        <Button
                            type="primary"
                            icon={<PlusOutlined />}
                            size="small"
                            onClick={handleGoToManageBankAccounts}
                        >
                            Manage / Add Accounts
                        </Button>
                    </div>
                    {loadingBankAccounts ? (
                        <div style={{ textAlign: "center", padding: 30 }}>
                            <Spin />
                        </div>
                    ) : (
                        <Table
                            rowKey="bankAccountId"
                            columns={bankColumns}
                            dataSource={bankAccounts}
                            size="small"
                            pagination={bankAccounts.length > 5 ? { pageSize: 5 } : false}
                        />
                    )}
                </div>
            ),
        },
    ];

    return (
        <Modal
            title={
                <div>
                    <span>{companyData.companyName}</span>
                    <span style={{ color: "#888", fontSize: 13, marginLeft: 8 }}>
                        ({companyData.companyCode})
                    </span>
                </div>
            }
            open={open}
            onCancel={onCancel}
            footer={[
                <Button key="close" onClick={onCancel}>
                    Close
                </Button>,
            ]}
            width={850}
            destroyOnHidden
        >
            <Tabs
                activeKey={activeTab}
                onChange={setActiveTab}
                items={tabItems}
            />
        </Modal>
    );
};

export default ViewCompanyModal;

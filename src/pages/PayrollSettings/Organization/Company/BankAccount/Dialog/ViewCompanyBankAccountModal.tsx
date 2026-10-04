import React from "react";
import { Modal, Descriptions, Tag, Button } from "antd";
import { CompanyBankAccountData } from "../../../../../../types";

interface ViewCompanyBankAccountModalProps {
    open: boolean;
    onCancel: () => void;
    accountData: CompanyBankAccountData | null;
    onEdit?: (account: CompanyBankAccountData) => void;
}

const ViewCompanyBankAccountModal: React.FC<ViewCompanyBankAccountModalProps> = ({
    open,
    onCancel,
    accountData,
    onEdit,
}) => {
    if (!accountData) return null;

    const isActive =
        accountData.isActive !== undefined
            ? accountData.isActive
            : accountData.status === "Active";

    return (
        <Modal
            title="Bank Account Details"
            open={open}
            onCancel={onCancel}
            footer={[
                <Button key="close" onClick={onCancel}>
                    Close
                </Button>,
                onEdit && (
                    <Button
                        key="edit"
                        type="primary"
                        onClick={() => {
                            onCancel();
                            onEdit(accountData);
                        }}
                    >
                        Edit
                    </Button>
                ),
            ]}
            width={720}
            destroyOnHidden
        >
            <Descriptions
                bordered
                column={{ xs: 1, sm: 2, md: 2, lg: 2, xl: 2 }}
                size="middle"
                labelStyle={{
                    width: "160px",
                    fontWeight: 600,
                    backgroundColor: "#f8f9fa",
                    color: "#495057",
                    verticalAlign: "middle",
                }}
                contentStyle={{
                    color: "#212529",
                    verticalAlign: "middle",
                    minWidth: "160px",
                }}
                style={{ marginTop: 16 }}
            >
                {accountData.companyName && (
                    <Descriptions.Item label="Company Name" span={2}>
                        <span style={{ fontWeight: 600 }}>{accountData.companyName}</span>
                        {accountData.companyCode && (
                            <span style={{ color: "#888", marginLeft: 8 }}>({accountData.companyCode})</span>
                        )}
                    </Descriptions.Item>
                )}

                <Descriptions.Item label="Bank Name">
                    <span style={{ fontWeight: 500 }}>{accountData.bankName}</span>
                </Descriptions.Item>

                <Descriptions.Item label="Account Type">
                    <Tag color="blue">{accountData.accountType}</Tag>
                </Descriptions.Item>

                <Descriptions.Item label="Account Number">
                    <span style={{ fontWeight: 500, fontFamily: "monospace", whiteSpace: "nowrap" }}>
                        {accountData.accountNumber}
                    </span>
                </Descriptions.Item>

                <Descriptions.Item label="IFSC Code">
                    <span style={{ fontWeight: 500, fontFamily: "monospace", whiteSpace: "nowrap" }}>
                        {accountData.ifscCode}
                    </span>
                </Descriptions.Item>

                <Descriptions.Item label="City">
                    <span style={{ whiteSpace: "nowrap" }}>{accountData.city}</span>
                </Descriptions.Item>

                <Descriptions.Item label="Status">
                    <Tag color={isActive ? "success" : "error"}>
                        {isActive ? "Active" : "Inactive"}
                    </Tag>
                </Descriptions.Item>

                <Descriptions.Item label="Account Purpose" span={2}>
                    <span style={{ lineHeight: 1.6 }}>{accountData.accountPurpose || "-"}</span>
                </Descriptions.Item>
            </Descriptions>
        </Modal>
    );
};

export default ViewCompanyBankAccountModal;

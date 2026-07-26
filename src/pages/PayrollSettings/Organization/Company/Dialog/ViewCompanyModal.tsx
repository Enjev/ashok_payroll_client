import React from "react";
import { Modal, Descriptions, Tag, Button, Divider, Image } from "antd";
import { CompanyData } from "../Company";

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
    if (!companyData) return null;

    return (
        <Modal
            title="Company Details"
            open={open}
            onCancel={onCancel}
            footer={[
                <Button key="close" onClick={onCancel}>
                    Close
                </Button>,
            ]}
            width={800}
            destroyOnHidden
        >
            <Descriptions bordered column={{ xs: 1, sm: 2 }} size="middle">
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

                <Descriptions.Item label="Registration No">{companyData.companyRegNo || "-"}</Descriptions.Item>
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
                    ) : "-"}
                </Descriptions.Item>

                {companyData.logo && (
                    <Descriptions.Item label="Logo" span={2}>
                        <Image
                            width={100}
                            src={companyData.logo}
                            fallback="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII="
                            alt="Company Logo"
                        />
                    </Descriptions.Item>
                )}
            </Descriptions>
        </Modal>
    );
};

export default ViewCompanyModal;

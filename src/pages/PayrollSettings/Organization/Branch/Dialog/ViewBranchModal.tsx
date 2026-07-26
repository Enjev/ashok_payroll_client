import React from "react";
import { Modal, Descriptions, Tag, Typography } from "antd";
import { BankOutlined } from "@ant-design/icons";
import type { BranchData } from "../Branch";

const { Text, Link } = Typography;

interface ViewBranchModalProps {
    open: boolean;
    onClose: () => void;
    branchData: BranchData | null;
}

const ViewBranchModal: React.FC<ViewBranchModalProps> = ({
    open,
    onClose,
    branchData,
}) => {
    if (!branchData) return null;

    const formatDateTime = (dateTime?: string) => {
        if (!dateTime) return "-";
        return new Date(dateTime).toLocaleString();
    };

    return (
        <Modal
            title="Branch Details"
            open={open}
            onCancel={onClose}
            footer={null}
            width={700}
        >
            <Descriptions bordered column={{ xs: 1, sm: 2 }} size="small">
                <Descriptions.Item label="Branch Code" span={1}>
                    <Text strong>{branchData.branchCode}</Text>
                </Descriptions.Item>
                <Descriptions.Item label="Status" span={1}>
                    <Tag color={branchData.isActive ? "success" : "error"}>
                        {branchData.isActive ? "Active" : "Inactive"}
                    </Tag>
                    {branchData.isHeadOffice && (
                        <Tag color="blue" icon={<BankOutlined />} style={{ marginLeft: 4 }}>
                            Head Office
                        </Tag>
                    )}
                </Descriptions.Item>
                <Descriptions.Item label="Branch Name" span={2}>
                    {branchData.branchName}
                </Descriptions.Item>
                <Descriptions.Item label="Company" span={2}>
                    <div>
                        {branchData.companyName}
                        {branchData.companyCode && (
                            <Text type="secondary" style={{ marginLeft: 8 }}>
                                ({branchData.companyCode})
                            </Text>
                        )}
                    </div>
                </Descriptions.Item>
                <Descriptions.Item label="Address" span={2}>
                    {branchData.address || "-"}
                </Descriptions.Item>
                <Descriptions.Item label="Location" span={2}>
                    {branchData.geoLocationName || "-"}
                </Descriptions.Item>
                <Descriptions.Item label="Email" span={1}>
                    {branchData.email ? (
                        <Link href={`mailto:${branchData.email}`}>{branchData.email}</Link>
                    ) : (
                        "-"
                    )}
                </Descriptions.Item>
                <Descriptions.Item label="Phone" span={1}>
                    {branchData.phone ? (
                        <Link href={`tel:${branchData.phone}`}>{branchData.phone}</Link>
                    ) : (
                        "-"
                    )}
                </Descriptions.Item>
            </Descriptions>


        </Modal>
    );
};

export default ViewBranchModal;

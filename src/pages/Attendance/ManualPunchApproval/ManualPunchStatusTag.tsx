import React from "react";
import { Tag } from "antd";
import {
    CheckCircleOutlined, ClockCircleOutlined, CloseCircleOutlined, StopOutlined
} from "@ant-design/icons";
import type { ManualPunchRequestStatus } from "../../../types";

const META: Record<ManualPunchRequestStatus, { color: string; label: string; icon: React.ReactNode }> = {
    PENDING: { color: "orange", label: "Pending Approval", icon: <ClockCircleOutlined /> },
    APPROVED: { color: "success", label: "Approved", icon: <CheckCircleOutlined /> },
    REJECTED: { color: "error", label: "Rejected", icon: <CloseCircleOutlined /> },
    CANCELLED: { color: "default", label: "Cancelled", icon: <StopOutlined /> },
};

export const ManualPunchStatusTag: React.FC<{ status: ManualPunchRequestStatus }> = ({ status }) => {
    const meta = META[status] ?? { color: "default", label: status, icon: null };
    return <Tag color={meta.color} icon={meta.icon}>{meta.label}</Tag>;
};

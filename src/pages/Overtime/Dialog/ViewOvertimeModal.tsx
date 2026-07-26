import React, { useState, useEffect } from "react";
import { Modal, Descriptions, Button, Input, Tag, Divider, Row, Col } from "antd";
import toastService from "../../../utils/toastService";
import { CheckOutlined, CloseOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import { usePermissions } from "../../../hooks/usePermission";
import { overtimeService } from "../../../services/api.services";

const { TextArea } = Input;

interface ViewOvertimeModalProps {
    open: boolean;
    record: any; // Using any for flexibility or match OvertimeRecord interface
    onCancel: () => void;
    onRefresh: () => void;
    mode?: "VIEW" | "APPROVE"; // Differentiate between just viewing and approving
}

const ViewOvertimeModal: React.FC<ViewOvertimeModalProps> = ({
    open,
    record,
    onCancel,
    onRefresh,
    mode = "VIEW"
}) => {
    const { hasPermission } = usePermissions();
    const [loading, setLoading] = useState(false);
    const [approvalComments, setApprovalComments] = useState("");
    const [detailedRecord, setDetailedRecord] = useState<any>(null);

    useEffect(() => {
        if (open && record?.overtimeId) {
            fetchDetails(record.overtimeId);
        } else {
            setDetailedRecord(null);
        }
    }, [open, record]);

    const fetchDetails = async (id: number) => {
        try {
            setLoading(true);
            const response = await overtimeService.getOvertimeById(id);
            setDetailedRecord(response.data || response);
        } catch (error) {
            console.error("Failed to fetch details", error);
        } finally {
            setLoading(false);
        }
    };

    const displayRecord = detailedRecord || record;

    if (!record) return null;

    const handleApproveReject = async (approve: boolean) => {
        if (!approve && !approvalComments) {
            toastService.warning("Please provide a reason for rejection");
            return;
        }

        try {
            setLoading(true);

            // Get current user from localStorage
            const getCurrentUser = () => {
                const userStr = localStorage.getItem("user");
                if (userStr) {
                    try {
                        const user = JSON.parse(userStr);
                        return user.empNo || user.employeeNo;
                    } catch (e) {
                        return null;
                    }
                }
                return null;
            };

            const currentUserEmpNo = getCurrentUser();
            if (!currentUserEmpNo) {
                toastService.error("Unable to identify current user. Please login again.");
                return;
            }

            let response;
            const payload = {
                approverEmpNo: currentUserEmpNo,
                comments: approvalComments || (approve ? "Approved" : "Rejected"),
            };

            if (approve) {
                response = await overtimeService.approveOvertime(record.overtimeId, payload);
            } else {
                response = await overtimeService.rejectOvertime(record.overtimeId, payload);
            }

            if (response.status === "success") {
                toastService.success(`Overtime ${approve ? 'approved' : 'rejected'} successfully`);
                setApprovalComments("");
                onRefresh();
                onCancel();
            }
        } catch (error: any) {
            toastService.error(error?.message || "Operation failed");
        } finally {
            setLoading(false);
        }
    };

    const isPending = record.status === "PENDING";
    const canApprove = mode === "APPROVE" && isPending && hasPermission('OVERTIME:APPROVE');

    return (
        <Modal
            title={canApprove ? "Review Request" : "Overtime Details"}
            open={open}
            onCancel={onCancel}
            footer={[
                <Button key="close" onClick={onCancel}>
                    Close
                </Button>,
                canApprove && (
                    <Button
                        key="reject"
                        danger
                        icon={<CloseOutlined />}
                        loading={loading}
                        onClick={() => handleApproveReject(false)}
                    >
                        Reject
                    </Button>
                ),
                canApprove && (
                    <Button
                        key="approve"
                        type="primary"
                        icon={<CheckOutlined />}
                        loading={loading}
                        onClick={() => handleApproveReject(true)}
                    >
                        Approve
                    </Button>
                ),
            ].filter(Boolean)}
            width={600}
        >
            <Descriptions bordered column={1} size="small">
                <Descriptions.Item label="Employee">
                    {displayRecord.empName} <span style={{ color: '#888' }}>({displayRecord.empNo})</span>
                </Descriptions.Item>
                <Descriptions.Item label="Date">
                    {dayjs(displayRecord.overtimeDate).format("DD MMM YYYY")}
                </Descriptions.Item>
                <Descriptions.Item label="Time">
                    {displayRecord.otStartTime} - {displayRecord.otEndTime}
                </Descriptions.Item>
                <Descriptions.Item label="Duration">
                    {displayRecord.otHoursFormatted} ({displayRecord.otMinutes} mins)
                </Descriptions.Item>
                <Descriptions.Item label="Multiplier">
                    {displayRecord.otRateMultiplier}x
                </Descriptions.Item>
                {displayRecord.reason && (
                    <Descriptions.Item label="Reason">
                        {displayRecord.reason}
                    </Descriptions.Item>
                )}
                {displayRecord.comments && (
                    <Descriptions.Item label="Approver Remarks">
                        {displayRecord.comments}
                    </Descriptions.Item>
                )}
                <Descriptions.Item label="Status">
                    <Tag color={
                        displayRecord.status === "APPROVED" ? "green" :
                            displayRecord.status === "REJECTED" ? "red" :
                                displayRecord.status === "WITHDRAWN" ? "orange" : "gold"
                    }>
                        {displayRecord.status}
                    </Tag>
                </Descriptions.Item>
                {displayRecord.approverName && (
                    <Descriptions.Item label="Approver">
                        {displayRecord.approverName}
                    </Descriptions.Item>
                )}
                {displayRecord.createdDateTime && (
                    <Descriptions.Item label="Requested On">
                        {dayjs(displayRecord.createdDateTime).format("DD MMM YYYY, hh:mm A")}
                    </Descriptions.Item>
                )}
                {displayRecord.approvedAt && (
                    <Descriptions.Item label="Approved/Rejected On">
                        {dayjs(displayRecord.approvedAt).format("DD MMM YYYY, hh:mm A")}
                    </Descriptions.Item>
                )}
            </Descriptions>

            {canApprove && (
                <>
                    <Divider orientation="left">Approval Action</Divider>
                    <TextArea
                        rows={3}
                        placeholder="Enter comments for approval/rejection..."
                        value={approvalComments}
                        onChange={(e) => setApprovalComments(e.target.value)}
                    />
                </>
            )}
        </Modal>
    );
};

export default ViewOvertimeModal;

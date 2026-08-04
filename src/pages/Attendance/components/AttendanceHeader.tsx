import React, { useState, useEffect, useCallback } from "react";
import { Card, Button, Row, Col, Typography, Spin, Tooltip, Modal, Alert, Space } from "antd";
import {
    ClockCircleOutlined,
    LoginOutlined,
    LogoutOutlined,
    CalendarOutlined,
    LoadingOutlined,
    ExclamationCircleOutlined,
    WarningOutlined,
    CheckCircleOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import { attendanceService } from "../../../services/api.services";
import toastService from "../../../utils/toastService";

const { Text, Title } = Typography;

interface AttendanceHeaderProps {
    shiftName?: string;
    shiftTime?: string;
}

interface PunchValidation {
    valid: boolean;
    conflictType: string;
    message: string;
    conflictDetails?: {
        conflictName: string;
        details: string;
        leaveRequestId?: number;
        isOptional?: boolean;
    };
}

const AttendanceHeader: React.FC<AttendanceHeaderProps> = () => {
    const [currentTime, setCurrentTime] = useState(dayjs());
    const [punchLoading, setPunchLoading] = useState(false);
    const [validationLoading, setValidationLoading] = useState(false);
    const [summaryLoading, setSummaryLoading] = useState(false);
    const [shiftName, setShiftName] = useState("—");
    const [shiftTime, setShiftTime] = useState("—");
    const [shiftStartTime, setShiftStartTime] = useState<string | null>(null);
    const [firstInTime, setFirstInTime] = useState<string | null>(null);
    const [lastOutTime, setLastOutTime] = useState<string | null>(null);
    const [totalWorkHours, setTotalWorkHours] = useState<number | null>(null);
    const [lastPunchDirection, setLastPunchDirection] = useState<"IN" | "OUT" | null>(null);
    const [empNo, setEmpNo] = useState<string>("");
    const [branchId, setBranchId] = useState<number>(1);

    // Modal states
    const [showEarlyWarningModal, setShowEarlyWarningModal] = useState(false);
    const [showLeaveConflictModal, setShowLeaveConflictModal] = useState(false);
    const [showHolidayConflictModal, setShowHolidayConflictModal] = useState(false);
    const [validationResponse, setValidationResponse] = useState<PunchValidation | null>(null);

    // Clock tick
    useEffect(() => {
        const timer = setInterval(() => setCurrentTime(dayjs()), 1000);
        return () => clearInterval(timer);
    }, []);

    // Parse user from localStorage
    useEffect(() => {
        const userData = localStorage.getItem("user");
        if (userData) {
            const user = JSON.parse(userData);
            setEmpNo(user.empNo || user.username || "");
            setBranchId(user.branchId || 1);
        }
    }, []);

    const fetchRosterAndSummary = useCallback(async () => {
        if (!empNo) return;
        setSummaryLoading(true);
        try {
            // Fetch current shift roster
            const rosterRes = await attendanceService.getCurrentRoster(empNo);
            if (rosterRes?.data) {
                const r = rosterRes.data;
                setShiftName(r.shiftName || "—");
                setShiftStartTime(r.shiftStartTime || null);
                // Format "HH:mm:ss" to "HH:mm AM/PM"
                const fmt = (t: string) =>
                    t ? dayjs(`2000-01-01T${t}`).format("hh:mm A") : "—";
                setShiftTime(`${fmt(r.shiftStartTime)} - ${fmt(r.shiftEndTime)}`);
            }
        } catch {
            // No roster assigned — silently ignore
        }

        try {
            // Fetch today's attendance summary
            const today = dayjs().format("YYYY-MM-DD");
            const summaryRes = await attendanceService.getDailySummary(empNo, today);
            if (summaryRes?.data) {
                const s = summaryRes.data;
                setFirstInTime(s.firstInTime || null);
                setLastOutTime(s.lastOutTime || null);
                setTotalWorkHours(s.totalWorkHours ?? null);

                // Determine current punch state from the LAST punch in the array.
                // Using firstInTime/lastOutTime is unreliable when punches alternate
                // multiple times (e.g. IN, OUT, IN: lastOutTime is still set even
                // though the current state is IN).
                if (Array.isArray(s.punches) && s.punches.length > 0) {
                    const sorted = [...s.punches].sort(
                        (a, b) => new Date(a.punchTime).getTime() - new Date(b.punchTime).getTime()
                    );
                    setLastPunchDirection(sorted[sorted.length - 1].punchDirection as "IN" | "OUT");
                } else {
                    setLastPunchDirection(null);
                }
            }
        } catch {
            // No summary yet today — show defaults
        } finally {
            setSummaryLoading(false);
        }
    }, [empNo]);

    useEffect(() => {
        if (empNo) fetchRosterAndSummary();
    }, [empNo, fetchRosterAndSummary]);

    // Check if current time is before shift start time
    const isBeforeShiftStart = useCallback(() => {
        if (!shiftStartTime || lastPunchDirection === "IN") {
            // If no shift info or already punched in, allow punch
            return false;
        }
        const currentTimeStr = currentTime.format("HH:mm:ss");
        return currentTimeStr < shiftStartTime;
    }, [shiftStartTime, currentTime, lastPunchDirection]);

    const handlePunchWithValidation = async () => {
        if (!empNo) {
            toastService.warning("Could not determine employee number. Please re-login.");
            return;
        }

        // Next punch is opposite of last punch direction
        const direction: "IN" | "OUT" = lastPunchDirection === "IN" ? "OUT" : "IN";

        // Only validate IN punches
        if (direction === "IN") {
            setValidationLoading(true);
            try {
                // Step 1: Validate punch for conflicts (leave, holiday, weekoff)
                const rawRes = await attendanceService.validatePunch(
                    empNo,
                    dayjs().format("YYYY-MM-DD"),
                    direction
                );

                // Unwrap API response (ApiResponse.data)
                const validationRes = rawRes?.data || rawRes;

                if (!validationRes || !validationRes.valid) {
                    // Conflict detected or invalid response, show appropriate modal
                    setValidationResponse(validationRes || null);

                    if (validationRes?.conflictType === "APPROVED_LEAVE") {
                        setShowLeaveConflictModal(true);
                    } else if (validationRes?.conflictType === "HOLIDAY" || validationRes?.conflictType === "WEEKOFF") {
                        setShowHolidayConflictModal(true);
                    }
                    return;
                }

                // No conflicts, proceed to early punch check
                if (isBeforeShiftStart()) {
                    // Show early punch modal as informational and auto-record punch
                    setShowEarlyWarningModal(true);
                    // Automatically proceed with punch without waiting for confirmation
                    await performPunch();
                    return;
                }

                // No conflicts and not early, proceed with punch
                await performPunch();
            } catch (error) {
                toastService.error("Error validating punch. Please try again.");
                console.error("Punch validation error:", error);
            } finally {
                setValidationLoading(false);
            }
        } else {
            // OUT punch - no validation needed, proceed directly
            await performPunch();
        }
    };

    const performPunch = async () => {
        if (!empNo) {
            toastService.warning("Could not determine employee number. Please re-login.");
            return;
        }
        // Next punch is opposite of last punch direction
        const direction: "IN" | "OUT" = lastPunchDirection === "IN" ? "OUT" : "IN";
        setPunchLoading(true);
        try {
            // Call backend to record punch
            // Backend now validates and sets isEarlyPunch flag
            const response = await attendanceService.recordPunch({
                empNo,
                branchId,
                punchDirection: direction,
            });

            // Backend returns AttendanceSummaryResponse with punch records
            // Check if the most recent punch was flagged as early by backend
            const punches = response?.data?.punches || [];
            if (punches.length > 0) {
                const latestPunch = punches[punches.length - 1];

                // Display enhanced feedback based on backend validation
                if (latestPunch.isEarlyPunch && direction === "IN") {
                    // Seamless flow: Backend confirmed early punch
                    toastService.success(
                        `Early Punch Recorded: You punched IN at ${dayjs(latestPunch.punchTime).format("hh:mm A")} before your scheduled time. Your admin has been notified.`
                    );
                } else {
                    // Normal punch
                    toastService.success(`Punch ${direction} recorded successfully!`);
                }
            } else {
                toastService.success(`Punch ${direction} recorded successfully!`);
            }

            // Update UI with fresh data from backend
            // This ensures punch records, early punch flags, etc. are displayed
            await fetchRosterAndSummary();

            // Close any open modals
            setShowEarlyWarningModal(false);
            setShowLeaveConflictModal(false);
            setShowHolidayConflictModal(false);
            setValidationResponse(null);
        } catch (err: any) {
            toastService.error(
                typeof err === "string" ? err : "Failed to record punch. Please try again."
            );
        } finally {
            setPunchLoading(false);
        }
    };

    const handleConfirmLeaveConflict = async (cancelLeave: boolean) => {
        if (!empNo || !validationResponse?.conflictDetails?.leaveRequestId) {
            toastService.error("Missing required information for confirmation");
            return;
        }

        setPunchLoading(true);
        try {
            // Call confirm endpoint with leave cancellation flag
            const response = await attendanceService.confirmPunch({
                empNo,
                branchId,
                punchDirection: "IN",
                requiresAction: true,
                actionType: validationResponse?.conflictType || "LEAVE_CONFLICT",
                reason: cancelLeave ? "Cancelled due to punch-in on leave date" : "Confirmed punch despite leave",
            });

            if (cancelLeave) {
                toastService.success("Leave cancelled and punch recorded successfully!");
            } else {
                toastService.success("Punch recorded successfully!");
            }

            // Update UI
            await fetchRosterAndSummary();
            setShowLeaveConflictModal(false);
            setValidationResponse(null);
        } catch (err: any) {
            toastService.error(typeof err === "string" ? err : "Failed to confirm punch");
        } finally {
            setPunchLoading(false);
        }
    };

    const handleCancelLeaveConflict = () => {
        setShowLeaveConflictModal(false);
        setValidationResponse(null);
    };

    const handleConfirmHolidayConflict = async () => {
        if (!empNo) {
            toastService.error("Could not determine employee number");
            return;
        }

        setPunchLoading(true);
        try {
            // Call confirm endpoint without leave cancellation
            const response = await attendanceService.confirmPunch({
                empNo,
                branchId,
                punchDirection: "IN",
                requiresAction: true,
                actionType: validationResponse?.conflictType || "HOLIDAY_CONFLICT",
                reason: `Punch recorded on ${validationResponse?.conflictType?.toLowerCase() || "restricted day"}`,
            });

            toastService.success("Punch recorded successfully!");

            // Update UI
            await fetchRosterAndSummary();
            setShowHolidayConflictModal(false);
            setValidationResponse(null);
        } catch (err: any) {
            toastService.error(typeof err === "string" ? err : "Failed to confirm punch");
        } finally {
            setPunchLoading(false);
        }
    };

    const handleCancelHolidayConflict = () => {
        setShowHolidayConflictModal(false);
        setValidationResponse(null);
    }

    // True if the most recent punch was IN (regardless of lastOutTime field)
    const isPunchedIn = lastPunchDirection === "IN";
    const fmt12 = (t: string | null) =>
        t ? dayjs(`2000-01-01T${t}`).format("hh:mm A") : "--:--";

    const fmtWorkHours = () => {
        if (totalWorkHours == null) return "0 h 0 m";
        const h = Math.floor(totalWorkHours);
        const m = Math.round((totalWorkHours - h) * 60);
        return `${h} h ${m} m`;
    };

    return (
        <>
            <Card
                bordered={false}
                style={{
                    marginBottom: 24,
                    boxShadow: "0 4px 20px rgba(0,0,0,0.05)",
                    borderRadius: 16,
                }}
            >
                <Row gutter={[24, 24]} align="middle">
                    {/* Shift Info */}
                    <Col xs={24} sm={24} md={24} lg={6} xl={6}>
                        <div style={{ padding: "0 8px" }}>
                            <div style={{ display: "flex", alignItems: "center", marginBottom: 8, color: "#8c8c8c" }}>
                                <CalendarOutlined style={{ marginRight: 6 }} />
                                <Text strong style={{ color: "#595959" }}>
                                    {currentTime.format("dddd, DD MMMM YYYY")}
                                </Text>
                            </div>
                            {summaryLoading ? (
                                <Spin size="small" />
                            ) : (
                                <>
                                    <Title level={4} style={{ margin: "0 0 4px 0", color: "#262626" }}>
                                        {shiftName}
                                    </Title>
                                    <div style={{ fontSize: 13, color: "#595959", display: "flex", alignItems: "center" }}>
                                        <ClockCircleOutlined style={{ marginRight: 6, color: "#1890ff" }} />
                                        {shiftTime}
                                    </div>
                                </>
                            )}
                        </div>
                    </Col>

                    {/* Punch Action - Center */}
                    <Col xs={24} sm={24} md={24} lg={8} xl={8} style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
                        <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
                            <div style={{ marginBottom: 16, textAlign: "center" }}>
                                <div style={{ fontSize: 32, fontWeight: 700, fontFamily: "monospace", color: "#262626", lineHeight: 1 }}>
                                    {currentTime.format("hh:mm:ss A")}
                                </div>
                                <div style={{ fontSize: 12, color: "#8c8c8c", letterSpacing: 1 }}>CURRENT TIME</div>
                            </div>

                            <Tooltip title={isPunchedIn ? "Record your clock-out" : "Record your clock-in"}>
                                <Button
                                    type="primary"
                                    size="large"
                                    shape="round"
                                    onClick={handlePunchWithValidation}
                                    loading={punchLoading || validationLoading}
                                    icon={punchLoading || validationLoading ? <LoadingOutlined /> : isPunchedIn ? <LogoutOutlined /> : <LoginOutlined />}
                                    danger={isPunchedIn}
                                    style={{
                                        height: 56,
                                        padding: "0 48px",
                                        fontSize: 18,
                                        fontWeight: 600,
                                        border: "none",
                                        background: isPunchedIn
                                            ? "linear-gradient(135deg, #ff4d4f 0%, #cf1322 100%)"
                                            : "linear-gradient(135deg, #1890ff 0%, #096dd9 100%)",
                                        boxShadow: isPunchedIn
                                            ? "0 8px 20px rgba(255, 77, 79, 0.4)"
                                            : "0 8px 20px rgba(24, 144, 255, 0.4)",
                                        animation: "pulse 2s infinite",
                                    }}
                                >
                                    {isPunchedIn ? "Punch Out" : "Punch In"}
                                </Button>
                            </Tooltip>
                        </div>
                        <style>{`
            @keyframes pulse {
              0% { box-shadow: 0 0 0 0 rgba(24, 144, 255, 0.4); }
              70% { box-shadow: 0 0 0 10px rgba(24, 144, 255, 0); }
              100% { box-shadow: 0 0 0 0 rgba(24, 144, 255, 0); }
            }
          `}</style>
                    </Col>

                    {/* Daily Stats - Right */}
                    <Col xs={24} sm={24} md={24} lg={10} xl={10}>
                        <div
                            style={{
                                display: "flex",
                                flexWrap: "wrap",
                                justifyContent: "space-around",
                                alignItems: "center",
                                gap: "16px 24px",
                                width: "100%",
                            }}
                        >
                            {/* First In */}
                            <div style={{ textAlign: "left" }}>
                                <div style={{ fontSize: 12, fontWeight: 500, color: "#595959", marginBottom: 4 }}>First In</div>
                                <div style={{ fontSize: 16, fontWeight: 600, color: "#262626", display: "flex", alignItems: "center", gap: 6 }}>
                                    <LoginOutlined style={{ color: "#52c41a" }} />
                                    {summaryLoading ? <Spin size="small" /> : fmt12(firstInTime)}
                                </div>
                            </div>

                            {/* Last Out */}
                            <div style={{ textAlign: "left" }}>
                                <div style={{ fontSize: 12, fontWeight: 500, color: "#595959", marginBottom: 4 }}>Last Out</div>
                                <div style={{ fontSize: 16, fontWeight: 600, color: "#262626", display: "flex", alignItems: "center", gap: 6 }}>
                                    <LogoutOutlined style={{ color: "#faad14" }} />
                                    {summaryLoading ? <Spin size="small" /> : fmt12(lastOutTime)}
                                </div>
                            </div>

                            {/* Work Hrs */}
                            <div style={{ textAlign: "left" }}>
                                <div style={{ fontSize: 12, fontWeight: 500, color: "#595959", marginBottom: 4 }}>Work Hrs</div>
                                <div style={{ fontSize: 16, fontWeight: 600, color: "#262626", display: "flex", alignItems: "center", gap: 6 }}>
                                    <ClockCircleOutlined style={{ color: "#1890ff" }} />
                                    {summaryLoading ? <Spin size="small" /> : fmtWorkHours()}
                                </div>
                            </div>
                        </div>
                    </Col>
                </Row>
            </Card>

            {/* Early Punch In - Informational Card (Auto-records) */}
            {showEarlyWarningModal && (
                <Card variant="borderless" style={{ marginBottom: 16 }}>
                    <Alert
                        type="warning"
                        showIcon
                        icon={<WarningOutlined />}
                        message="Early Login Attempt"
                        description={`You are trying to log in before your scheduled shift start time. This login will be notified to administrators.`}
                        style={{ marginBottom: 12 }}
                        closable
                    />

                    <div style={{ marginBottom: 12 }}>
                        <Text strong style={{ marginRight: 8 }}>Shift time:</Text>
                        <Text>{shiftStartTime ? dayjs(`2000-01-01T${shiftStartTime}`).format("hh:mm A") : "N/A"}</Text>
                    </div>

                    <div style={{ display: "flex", gap: 24, alignItems: "center" }}>
                        <div>
                            <div style={{ color: "#595959", fontSize: 12 }}>Shift Start Time</div>
                            <div style={{ fontWeight: 600 }}>{shiftStartTime ? dayjs(`2000-01-01T${shiftStartTime}`).format("hh:mm A") : "N/A"}</div>
                        </div>
                        <div>
                            <div style={{ color: "#595959", fontSize: 12 }}>Your Punch In Time</div>
                            <div style={{ fontWeight: 600 }}>{currentTime.format("hh:mm A")}</div>
                        </div>
                    </div>
                </Card>
            )}

            {/* Approved Leave Conflict Modal */}
            <Modal
                title={
                    <Space>
                        <ExclamationCircleOutlined style={{ color: "#ff7875", fontSize: 24 }} />
                        <span>Approved Leave Conflict</span>
                    </Space>
                }
                open={showLeaveConflictModal}
                onCancel={handleCancelLeaveConflict}
                footer={[
                    <Button key="cancel" onClick={handleCancelLeaveConflict}>
                        Cancel & Keep Leave Active
                    </Button>,
                    <Button
                        key="submit"
                        type="primary"
                        danger
                        loading={punchLoading}
                        onClick={() => handleConfirmLeaveConflict(true)}
                    >
                        Cancel Leave & Proceed with Punch
                    </Button>,
                ]}
                width={500}
            >
                {validationResponse && (
                    <div style={{ padding: "16px 0" }}>
                        <Alert
                            message={validationResponse.message}
                            type="warning"
                            icon={<WarningOutlined />}
                            showIcon
                            style={{ marginBottom: 20 }}
                        />
                        <div style={{ backgroundColor: "#f5f5f5", borderRadius: 8, padding: 16, marginBottom: 16 }}>
                            <div style={{ marginBottom: 12 }}>
                                <Text strong>Leave Details:</Text>
                            </div>
                            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
                                <div>
                                    <Text type="secondary">Leave Type:</Text>
                                    <div style={{ fontSize: 14, fontWeight: 500, marginTop: 4 }}>
                                        {validationResponse.conflictDetails?.conflictName}
                                    </div>
                                </div>
                                <div>
                                    <Text type="secondary">Period:</Text>
                                    <div style={{ fontSize: 14, fontWeight: 500, marginTop: 4 }}>
                                        {validationResponse.conflictDetails?.details}
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div
                            style={{
                                backgroundColor: "#fff7e6",
                                border: "1px solid #ffc069",
                                borderRadius: 6,
                                padding: 12,
                            }}
                        >
                            <p style={{ fontSize: 13, margin: 0, color: "#ad6800" }}>
                                <strong>Important:</strong> You are about to cancel an approved leave request. Your leave balance will be restored.
                            </p>
                        </div>
                    </div>
                )}
            </Modal>

            {/* Holiday/Weekoff Conflict Modal */}
            <Modal
                title={
                    <Space>
                        <ExclamationCircleOutlined style={{ color: "#faad14", fontSize: 24 }} />
                        <span>
                            {validationResponse?.conflictType === "WEEKOFF"
                                ? "Week-off Warning"
                                : "Holiday Warning"}
                        </span>
                    </Space>
                }
                open={showHolidayConflictModal}
                onCancel={handleCancelHolidayConflict}
                okText="Yes, Proceed with Punch"
                cancelText="Cancel"
                onOk={handleConfirmHolidayConflict}
                okButtonProps={{ type: "primary" }}
                cancelButtonProps={{ type: "default" }}
                width={500}
            >
                {validationResponse && (
                    <div style={{ padding: "16px 0" }}>
                        <Alert
                            message={validationResponse.message}
                            type="warning"
                            icon={<WarningOutlined />}
                            showIcon
                            style={{ marginBottom: 20 }}
                        />
                        <div style={{ backgroundColor: "#f5f5f5", borderRadius: 8, padding: 16, marginBottom: 16 }}>
                            <div style={{ marginBottom: 12 }}>
                                <Text strong>Details:</Text>
                            </div>
                            <div>
                                <Text type="secondary">
                                    {validationResponse.conflictType === "WEEKOFF" ? "Day:" : "Holiday:"}
                                </Text>
                                <div style={{ fontSize: 14, fontWeight: 500, marginTop: 4 }}>
                                    {validationResponse.conflictDetails?.conflictName}
                                </div>
                            </div>
                            {validationResponse.conflictDetails?.details && (
                                <div style={{ marginTop: 12 }}>
                                    <Text type="secondary">Date:</Text>
                                    <div style={{ fontSize: 14, fontWeight: 500, marginTop: 4 }}>
                                        {validationResponse.conflictDetails.details}
                                    </div>
                                </div>
                            )}
                        </div>
                        <div
                            style={{
                                backgroundColor: "#e6f7ff",
                                border: "1px solid #91d5ff",
                                borderRadius: 6,
                                padding: 12,
                            }}
                        >
                            <p style={{ fontSize: 13, margin: 0, color: "#0050b3" }}>
                                <strong>Note:</strong> Your punch will be recorded as work on a{" "}
                                {validationResponse.conflictType === "WEEKOFF" ? "week-off" : "holiday"}.
                            </p>
                        </div>
                    </div>
                )}
            </Modal>
        </>
    );
};

export default AttendanceHeader;

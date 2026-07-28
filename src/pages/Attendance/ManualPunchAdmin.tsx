import React, { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
    Row, Col, Typography, Card, Form, DatePicker, TimePicker, Select,
    Button, Table, Tag, Input, Breadcrumb, Flex, Divider, Space,
    Spin, Empty, Badge, Tooltip, Alert, Modal, Grid
} from "antd";
import type { ColumnsType } from "antd/es/table";
import {
    LoginOutlined, LogoutOutlined, SearchOutlined, UserOutlined,
    PlusOutlined, CheckCircleOutlined, WarningOutlined, HomeOutlined,
    ArrowLeftOutlined, HistoryOutlined, ReloadOutlined, TeamOutlined
} from "@ant-design/icons";
import dayjs from "dayjs";
import { attendanceService, superAdmin } from "../../services/api.services";
import toastService from "../../utils/toastService";

const { Title, Text } = Typography;

// ── Types ──────────────────────────────────────────────────────
interface EmployeeOption {
    empNo: string;
    empName: string;
    department: string;
    phone?: string;
    shiftName?: string;
    shiftStart?: string;
    shiftEnd?: string;
}

interface PunchRecord {
    key: string;
    empNo: string;
    empName: string;
    punchDateTime: string;
    punchDirection: "IN" | "OUT";
    punchLocation?: string;
    recordedBy: string;
    status: "SUCCESS" | "PENDING" | "FAILED";
}

// ── Helpers ────────────────────────────────────────────────────
const fmt12 = (t: string | null | undefined) =>
    t ? dayjs(`2000-01-01T${t}`).format("hh:mm A") : "—";

// ─────────────────────────────────────────────────────────────────────────────

const ManualPunchAdmin: React.FC = () => {
    const screens = Grid.useBreakpoint();
    const navigate = useNavigate();
    const [form] = Form.useForm();
    const punchDirection = Form.useWatch("punchDirection", form);

    // Admin user info
    const [adminName, setAdminName] = useState("");
    const [adminEmpNo, setAdminEmpNo] = useState("");

    // Employee search / roster
    const [empSearch, setEmpSearch] = useState("");
    const [searchLoading, setSearchLoading] = useState(false);
    const [employeeOptions, setEmployeeOptions] = useState<EmployeeOption[]>([]);
    const [selectedEmployee, setSelectedEmployee] = useState<EmployeeOption | null>(null);
    const [rosterLoading, setRosterLoading] = useState(false);

    // Punch log for today (for selected employee)
    const [punchLog, setPunchLog] = useState<any[]>([]);
    const [punchLogLoading, setPunchLogLoading] = useState(false);

    // Bulk / recent actions table
    const [recentPunches, setRecentPunches] = useState<PunchRecord[]>([]);

    // Confirm modal
    const [confirmVisible, setConfirmVisible] = useState(false);
    const [pendingValues, setPendingValues] = useState<any>(null);
    const [submitting, setSubmitting] = useState(false);

    // Punch validation / conflict state
    const [validating, setValidating] = useState(false);
    const [conflictData, setConflictData] = useState<any>(null);
    const [conflictModalVisible, setConflictModalVisible] = useState(false);
    const [blockedError, setBlockedError] = useState<string | null>(null);

    // ── Init ──────────────────────────────────────────────────────
    useEffect(() => {
        const userData = localStorage.getItem("user");
        if (userData) {
            const user = JSON.parse(userData);
            setAdminName(user.empName || user.username || "Admin");
            setAdminEmpNo(user.empNo || "");
        }

        // Default form values
        form.setFieldsValue({
            punchDate: dayjs(),
            punchTime: dayjs(),
            inTime: dayjs().hour(9).minute(0),
            outTime: dayjs().hour(18).minute(0),
            punchDirection: "IN_OUT",
            punchLocation: "Manual Entry",
        });
    }, []);

    // ── Search Employees ──────────────────────────────────────────
    const searchEmployees = useCallback(async (query: string) => {
        if (!query || query.length < 2) return;
        setSearchLoading(true);
        try {
            // Use the existing employee list endpoint if available, otherwise mock
            const res = await attendanceService.getCurrentRoster(query);
            if (res?.data) {
                const r = res.data;
                setEmployeeOptions([{
                    empNo: r.empNo || query,
                    empName: r.empName || query,
                    department: r.branchName || "—",
                    phone: r.mobileNo || r.mobile || "—",
                    shiftName: r.shiftName,
                    shiftStart: r.shiftStartTime,
                    shiftEnd: r.shiftEndTime,
                }]);
            } else {
                setEmployeeOptions([]);
            }
        } catch {
            setEmployeeOptions([]);
        } finally {
            setSearchLoading(false);
        }
    }, []);

    // ── Fetch roster for selected employee ────────────────────────
    const loadEmployeeRoster = async (empNo: string) => {
        setRosterLoading(true);
        try {
            const res = await attendanceService.getCurrentRoster(empNo);
            if (res?.data) {
                const r = res.data;
                setSelectedEmployee((prev) =>
                    prev
                        ? { 
                            ...prev, 
                            empName: r.empName || prev.empName,
                            department: r.branchName || prev.department,
                            phone: r.mobileNo || r.mobile, 
                            shiftName: r.shiftName, 
                            shiftStart: r.shiftStartTime, 
                            shiftEnd: r.shiftEndTime 
                        }
                        : null
                );
            }
        } catch {
            // No roster — continue anyway
        } finally {
            setRosterLoading(false);
        }
    };

    // ── Fetch today's punch log and auto-set next direction ───────
    const loadPunchLog = async (empNo: string, date: dayjs.Dayjs) => {
        setPunchLogLoading(true);
        try {
            const res = await attendanceService.getDailySummary(empNo, date.format("YYYY-MM-DD"));
            const punches: any[] = Array.isArray(res?.data?.punches) ? res.data.punches : [];
            setPunchLog(punches);

            // Default to IN_OUT as requested by user
            form.setFieldValue("punchDirection", "IN_OUT");
        } catch {
            setPunchLog([]);
            form.setFieldValue("punchDirection", "IN_OUT");
        } finally {
            setPunchLogLoading(false);
        }
    };

    const handleEmpNoSearch = async () => {
        const empNo = form.getFieldValue("empNo")?.trim();
        if (!empNo) return;
        
        setSearchLoading(true);
        try {
            const res = await superAdmin.searchEmployeesQuickDebounced(empNo);
            const employees = res?.data || [];
            
            if (employees.length === 0) {
                setSelectedEmployee(null);
                toastService.error("No employee has such no");
                return;
            }
            
            const matchedEmp = employees.find((e: any) => e.empNo.toLowerCase() === empNo.toLowerCase()) || employees[0];
            
            const emp: EmployeeOption = { 
                empNo: matchedEmp.empNo, 
                empName: matchedEmp.empName, 
                department: matchedEmp.department || "—" 
            };
            
            setSelectedEmployee(emp);
            form.setFieldValue("empNo", matchedEmp.empNo); // Update input to exact empNo
            
            await loadEmployeeRoster(matchedEmp.empNo);
            const date = form.getFieldValue("punchDate") || dayjs();
            await loadPunchLog(matchedEmp.empNo, date);
        } catch (error) {
            setSelectedEmployee(null);
            toastService.error("Failed to search for employee");
        } finally {
            setSearchLoading(false);
        }
    };

    const handleDateChange = () => {
        if (selectedEmployee) {
            const date = form.getFieldValue("punchDate") || dayjs();
            loadPunchLog(selectedEmployee.empNo, date);
        }
    };

    // ── Submit ────────────────────────────────────────────────────
    const handleFormSubmit = async () => {
        try {
            const values = await form.validateFields();
            if (!selectedEmployee) return;
            setBlockedError(null);

            // Validate IN punches before proceeding
            const needsValidation = values.punchDirection === "IN" || values.punchDirection === "IN_OUT";
            if (needsValidation) {
                setValidating(true);
                try {
                    const punchDate = values.punchDate.format("YYYY-MM-DD");
                    const res = await attendanceService.validatePunch(selectedEmployee.empNo, punchDate, "IN");
                    const validation = res?.data;

                    if (!validation?.valid) {
                        // BLOCKED — too early or not allowed
                        setBlockedError(validation?.message || "Punch is not allowed at this time.");
                        return;
                    }

                    if (validation?.conflictType && validation.conflictType !== "NONE") {
                        // Conflict found — show warning modal
                        setConflictData(validation);
                        setPendingValues(values);
                        setConflictModalVisible(true);
                        return;
                    }
                } catch (err: any) {
                    // HTTP error from backend (e.g., blocked punch returns 500)
                    const msg = typeof err === "string" ? err : err?.message || "Punch validation failed";
                    setBlockedError(msg);
                    return;
                } finally {
                    setValidating(false);
                }
            }

            // No conflict — proceed with normal confirm modal
            setPendingValues(values);
            setConfirmVisible(true);
        } catch {
            // Form validation errors shown inline
        }
    };

    const handleConfirm = async () => {
        if (!pendingValues || !selectedEmployee) return;
        setSubmitting(true);
        try {
            const punchDate = pendingValues.punchDate.format("YYYY-MM-DD");

            if (pendingValues.punchDirection === "IN_OUT") {
                const inTimeStr = pendingValues.inTime.format("HH:mm:ss");
                const outTimeStr = pendingValues.outTime.format("HH:mm:ss");

                await attendanceService.recordPunch({
                    empNo: selectedEmployee.empNo,
                    branchId: 1,
                    punchDirection: "IN",
                    punchTime: `${punchDate}T${inTimeStr}`,
                    punchLocation: "Manual Entry",
                });

                await attendanceService.recordPunch({
                    empNo: selectedEmployee.empNo,
                    branchId: 1,
                    punchDirection: "OUT",
                    punchTime: `${punchDate}T${outTimeStr}`,
                    punchLocation: "Manual Entry",
                });

                toastService.success(`Punch IN & OUT recorded for ${selectedEmployee.empName}`);

                const inRecord: PunchRecord = {
                    key: Date.now().toString() + "_IN",
                    empNo: selectedEmployee.empNo,
                    empName: selectedEmployee.empName,
                    punchDateTime: `${punchDate}T${inTimeStr}`,
                    punchDirection: "IN",
                    punchLocation: "Manual Entry",
                    recordedBy: adminName,
                    status: "SUCCESS",
                };
                const outRecord: PunchRecord = {
                    key: Date.now().toString() + "_OUT",
                    empNo: selectedEmployee.empNo,
                    empName: selectedEmployee.empName,
                    punchDateTime: `${punchDate}T${outTimeStr}`,
                    punchDirection: "OUT",
                    punchLocation: "Manual Entry",
                    recordedBy: adminName,
                    status: "SUCCESS",
                };
                setRecentPunches((prev) => [inRecord, outRecord, ...prev]);

            } else {
                const punchTime = pendingValues.punchTime.format("HH:mm:ss");

                await attendanceService.recordPunch({
                    empNo: selectedEmployee.empNo,
                    branchId: 1,
                    punchDirection: pendingValues.punchDirection,
                    punchTime: `${punchDate}T${punchTime}`,
                    punchLocation: "Manual Entry",
                });

                toastService.success(
                    `Punch ${pendingValues.punchDirection} recorded for ${selectedEmployee.empName} at ${pendingValues.punchTime.format("hh:mm A")}`
                );

                const newRecord: PunchRecord = {
                    key: Date.now().toString(),
                    empNo: selectedEmployee.empNo,
                    empName: selectedEmployee.empName,
                    punchDateTime: `${punchDate}T${punchTime}`,
                    punchDirection: pendingValues.punchDirection,
                    punchLocation: "Manual Entry",
                    recordedBy: adminName,
                    status: "SUCCESS",
                };
                setRecentPunches((prev) => [newRecord, ...prev]);
            }

            setConfirmVisible(false);

            // Re-load punch log
            await loadPunchLog(selectedEmployee.empNo, pendingValues.punchDate);

            // Optionally reprocess the daily summary
            try {
                await attendanceService.reprocessDailySummary(
                    selectedEmployee.empNo,
                    punchDate
                );
            } catch {
                // Non-critical
            }
        } catch (err: any) {
            toastService.error(typeof err === "string" ? err : "Failed to record punch");
        } finally {
            setSubmitting(false);
        }
    };

    // ── Conflict Confirm (has leave/holiday/weekoff conflict) ─────
    const handleConflictConfirm = async () => {
        if (!pendingValues || !selectedEmployee || !conflictData) return;
        setSubmitting(true);
        try {
            const punchDate = pendingValues.punchDate.format("YYYY-MM-DD");
            const inTimeStr = pendingValues.punchDirection === "IN_OUT"
                ? pendingValues.inTime.format("HH:mm:ss")
                : pendingValues.punchTime.format("HH:mm:ss");

            await attendanceService.confirmPunch({
                empNo: selectedEmployee.empNo,
                branchId: 1,
                punchDirection: "IN",
                punchTime: `${punchDate}T${inTimeStr}`,
                punchLocation: "Manual Entry",
                requiresAction: conflictData.requiresAction,
                actionType: conflictData.actionType,
                reason: pendingValues.remarks || undefined,
            });

            // For IN_OUT — also record the OUT punch via regular recordPunch
            if (pendingValues.punchDirection === "IN_OUT") {
                const outTimeStr = pendingValues.outTime.format("HH:mm:ss");
                await attendanceService.recordPunch({
                    empNo: selectedEmployee.empNo,
                    branchId: 1,
                    punchDirection: "OUT",
                    punchTime: `${punchDate}T${outTimeStr}`,
                    punchLocation: "Manual Entry",
                });
            }

            toastService.success(`Punch recorded for ${selectedEmployee.empName} — flagged for HR review`);
            setConflictModalVisible(false);
            setConflictData(null);
            await loadPunchLog(selectedEmployee.empNo, pendingValues.punchDate);
            try {
                await attendanceService.reprocessDailySummary(selectedEmployee.empNo, punchDate);
            } catch { /* Non-critical */ }
        } catch (err: any) {
            toastService.error(typeof err === "string" ? err : "Failed to record punch");
        } finally {
            setSubmitting(false);
        }
    };

    // ── Punch log columns ─────────────────────────────────────────
    const punchLogCols: ColumnsType<any> = [
        {
            title: "Time",
            dataIndex: "punchTime",
            render: (t: string) => dayjs(t).format("hh:mm A"),
        },
        {
            title: "Direction",
            dataIndex: "punchDirection",
            render: (d: string) => (
                <Tag
                    icon={d === "IN" ? <LoginOutlined /> : <LogoutOutlined />}
                    color={d === "IN" ? "success" : "warning"}
                >
                    {d}
                </Tag>
            ),
        },
        {
            title: "Location",
            dataIndex: "punchLocation",
            render: (v: string) => v || "—",
        },
    ];

    // ── Recent actions columns ────────────────────────────────────
    const recentCols: ColumnsType<PunchRecord> = [
        {
            title: "Employee",
            key: "emp",
            render: (_: any, r: PunchRecord) => (
                <Space>
                    <UserOutlined style={{ color: "#1890ff" }} />
                    <div>
                        <div style={{ fontWeight: 500 }}>{r.empName}</div>
                        <Text type="secondary" style={{ fontSize: 12 }}>{r.empNo}</Text>
                    </div>
                </Space>
            ),
        },
        {
            title: "Punch",
            key: "punch",
            render: (_: any, r: PunchRecord) => (
                <Tag
                    icon={r.punchDirection === "IN" ? <LoginOutlined /> : <LogoutOutlined />}
                    color={r.punchDirection === "IN" ? "success" : "warning"}
                >
                    {r.punchDirection}
                </Tag>
            ),
        },
        {
            title: "Date & Time",
            dataIndex: "punchDateTime",
            render: (dt: string) => (
                <div>
                    <div>{dayjs(dt).format("DD MMM YYYY")}</div>
                    <Text type="secondary" style={{ fontSize: 12 }}>{dayjs(dt).format("hh:mm A")}</Text>
                </div>
            ),
        },
        {
            title: "Location",
            dataIndex: "punchLocation",
            render: (v: string) => v || "—",
        },
        {
            title: "Recorded By",
            dataIndex: "recordedBy",
        },
        {
            title: "Status",
            dataIndex: "status",
            render: (s: string) => (
                <Tag color={s === "SUCCESS" ? "success" : s === "PENDING" ? "processing" : "error"}>
                    {s}
                </Tag>
            ),
        },
    ];

    return (
        <div style={{ padding: 24 }}>
            {/* Header */}
            <Row style={{ marginBottom: 24 }}>
                <Col span={24}>
                    <Flex justify="space-between" align="center" wrap="wrap" gap="middle">
                        <Flex align="center" gap="large">
                            <span 
                                onClick={() => navigate("/attendance")} 
                                style={{ cursor: "pointer", color: "black", display: "flex", alignItems: "center", gap: "8px", fontSize: "16px", fontWeight: 500 }}
                            >
                                <ArrowLeftOutlined /> Back
                            </span>
                            <div>
                                <Title level={2} style={{ margin: 0 }}>
                                    Manual Punch Management
                                </Title>
                                <Breadcrumb
                                    style={{ marginTop: 4 }}
                                    items={[
                                        { title: <HomeOutlined />, onClick: () => navigate("/") },
                                        { title: "Attendance", onClick: () => navigate("/attendance") },
                                        { title: "Manual Punch" },
                                    ]}
                                />
                            </div>
                        </Flex>
                        <Space>
                            <Button 
                                type="primary" 
                                icon={<TeamOutlined />} 
                                onClick={() => navigate("/attendance/manual-punch/bulk")}
                            >
                                Bulk Manual Punch
                            </Button>
                            <Tag color="blue" style={{ padding: "4px 12px", fontSize: 13 }}>
                                HR / Admin View
                            </Tag>
                        </Space>
                    </Flex>
                </Col>
            </Row>

            <Alert
                type="warning"
                showIcon
                icon={<WarningOutlined />}
                message="Admin Manual Entry"
                description="This page allows authorized HR/Admin personnel to record punch entries on behalf of any employee. All entries are logged and attributed to your account."
                style={{ marginBottom: 24 }}
                closable
            />

            <Row gutter={[24, 24]}>
                {/* ── LEFT: Entry Form ───────────────────────────────────────── */}
                <Col xs={24} lg={14}>
                    <Card
                        bordered={false}
                        title={
                            <Flex align="center" gap={8}>
                                <PlusOutlined style={{ color: "#1890ff" }} />
                                <span>Record Punch Entry</span>
                            </Flex>
                        }
                        style={{ height: "100%" }}
                    >
                        <Form form={form} layout="vertical" size="middle">
                            {/* Employee Search */}
                            <div style={{
                                background: "#f6f8ff",
                                borderRadius: 10,
                                padding: 16,
                                marginBottom: 20,
                                border: "1px dashed #91caff",
                            }}>
                                <Text strong style={{ display: "block", marginBottom: 12, fontSize: 14 }}>
                                    <SearchOutlined style={{ marginRight: 6 }} />
                                    Find Employee
                                </Text>
                                <label style={{ display: "block", fontSize: 13, fontWeight: 500, marginBottom: 8, color: "#262626" }}>
                                    Employee ID / Name <span style={{ color: "#ff4d4f" }}>*</span>
                                </label>
                                <div style={{
                                    display: "flex",
                                    flexDirection: screens.xs ? "column" : "row",
                                    alignItems: screens.xs ? "stretch" : "flex-start",
                                    gap: "10px",
                                    width: "100%",
                                }}>
                                    <div style={{ flex: "1 1 auto", width: screens.xs ? "100%" : undefined }}>
                                        <Form.Item
                                            name="empNo"
                                            style={{ marginBottom: 0, width: "100%" }}
                                            rules={[{ required: true, message: "Enter employee number or name" }]}
                                        >
                                            <Input
                                                prefix={<UserOutlined style={{ color: "#bfbfbf" }} />}
                                                placeholder="e.g. EMP001 or Name (Praveen Kumar) "
                                                onPressEnter={handleEmpNoSearch}
                                                style={{ height: "40px", borderRadius: "6px", width: "100%" }}
                                            />
                                        </Form.Item>
                                    </div>
                                    <Button
                                        type="primary"
                                        icon={<SearchOutlined />}
                                        onClick={handleEmpNoSearch}
                                        loading={searchLoading || rosterLoading}
                                        style={{
                                            height: "40px",
                                            width: screens.xs ? "100%" : "130px",
                                            flex: "0 0 auto",
                                            borderRadius: "6px",
                                            marginBottom: 0,
                                            fontWeight: 500,
                                        }}
                                    >
                                        Search
                                    </Button>
                                </div>

                                {/* Employee card after search */}
                                {selectedEmployee && (
                                    <div style={{
                                        background: "#fff",
                                        borderRadius: 8,
                                        padding: "12px 16px",
                                        marginTop: 12,
                                        border: "1px solid #b7eb8f",
                                        display: "flex",
                                        alignItems: "center",
                                        gap: 16,
                                    }}>
                                        <div style={{
                                            width: 44, height: 44, borderRadius: "50%",
                                            background: "#1890ff", display: "flex",
                                            alignItems: "center", justifyContent: "center",
                                            color: "#fff", fontSize: 20, flexShrink: 0,
                                        }}>
                                            <UserOutlined />
                                        </div>
                                        <div style={{ flex: 1 }}>
                                            <Text strong style={{ fontSize: 15 }}>
                                                {selectedEmployee.empName}
                                            </Text>
                                            <div style={{ display: "flex", gap: 16, marginTop: 2 }}>
                                                <Text type="secondary" style={{ fontSize: 12 }}>
                                                    ID: {selectedEmployee.empNo}
                                                </Text>
                                                <Text type="secondary" style={{ fontSize: 12 }}>
                                                    Ph: {selectedEmployee.phone || "—"}
                                                </Text>
                                                {rosterLoading ? (
                                                    <Spin size="small" />
                                                ) : selectedEmployee.shiftName ? (
                                                    <Text type="secondary" style={{ fontSize: 12 }}>
                                                        Shift: {selectedEmployee.shiftName} ({fmt12(selectedEmployee.shiftStart)} – {fmt12(selectedEmployee.shiftEnd)})
                                                    </Text>
                                                ) : (
                                                    <Text type="warning" style={{ fontSize: 12 }}>No shift assigned</Text>
                                                )}
                                            </div>
                                        </div>
                                        <CheckCircleOutlined style={{ color: "#52c41a", fontSize: 20 }} />
                                    </div>
                                )}
                            </div>

                            <Divider style={{ margin: "0 0 20px" }} />

                            {/* Punch Detail Fields */}
                            <Row gutter={16}>
                                <Col span={12}>
                                    <Form.Item
                                        name="punchDate"
                                        label="Date"
                                        rules={[{ required: true, message: "Select date" }]}
                                    >
                                        <DatePicker
                                            style={{ width: "100%" }}
                                            disabledDate={(d) => d.isAfter(dayjs(), "day")}
                                            allowClear={false}
                                            onChange={handleDateChange}
                                        />
                                    </Form.Item>
                                </Col>
                                <Col span={12}>
                                    <Form.Item
                                        name="punchDirection"
                                        label="Punch Type"
                                        rules={[{ required: true }]}
                                    >
                                        <Select
                                            options={[
                                                {
                                                    value: "IN_OUT",
                                                    label: (
                                                        <Space>
                                                            <CheckCircleOutlined style={{ color: "#1890ff" }} />
                                                            Punch IN & OUT
                                                        </Space>
                                                    ),
                                                },
                                                {
                                                    value: "IN",
                                                    label: (
                                                        <Space>
                                                            <LoginOutlined style={{ color: "#52c41a" }} />
                                                            Punch IN
                                                        </Space>
                                                    ),
                                                },
                                                {
                                                    value: "OUT",
                                                    label: (
                                                        <Space>
                                                            <LogoutOutlined style={{ color: "#faad14" }} />
                                                            Punch OUT
                                                        </Space>
                                                    ),
                                                },
                                            ]}
                                        />
                                    </Form.Item>
                                </Col>
                            </Row>

                            <Row gutter={16}>
                                {punchDirection === "IN_OUT" ? (
                                    <>
                                        <Col span={12}>
                                            <Form.Item
                                                name="inTime"
                                                label="IN Time"
                                                rules={[{ required: true, message: "Select IN time" }]}
                                            >
                                                <TimePicker
                                                    style={{ width: "100%" }}
                                                    format="hh:mm A"
                                                    use12Hours
                                                    allowClear={false}
                                                />
                                            </Form.Item>
                                        </Col>
                                        <Col span={12}>
                                            <Form.Item
                                                name="outTime"
                                                label="OUT Time"
                                                rules={[{ required: true, message: "Select OUT time" }]}
                                            >
                                                <TimePicker
                                                    style={{ width: "100%" }}
                                                    format="hh:mm A"
                                                    use12Hours
                                                    allowClear={false}
                                                />
                                            </Form.Item>
                                        </Col>
                                    </>
                                ) : (
                                    <Col span={12}>
                                        <Form.Item
                                            name="punchTime"
                                            label="Time"
                                            rules={[{ required: true, message: "Select time" }]}
                                        >
                                            <TimePicker
                                                style={{ width: "100%" }}
                                                format="hh:mm A"
                                                use12Hours
                                                allowClear={false}
                                            />
                                        </Form.Item>
                                    </Col>
                                )}
                                <Col span={punchDirection === "IN_OUT" ? 24 : 12}>
                                    <Form.Item name="remarks" label="Remarks (optional)">
                                        <Input.TextArea
                                            rows={2}
                                            placeholder="Why is this manual entry needed? e.g. Biometric device was offline"
                                        />
                                    </Form.Item>
                                </Col>
                            </Row>



                            {blockedError && (
                                <Alert
                                    type="error"
                                    showIcon
                                    message="Punch Blocked"
                                    description={blockedError}
                                    style={{ marginBottom: 16 }}
                                    closable
                                    onClose={() => setBlockedError(null)}
                                />
                            )}
                            <Button
                                type="primary"
                                size="large"
                                block
                                icon={<LoginOutlined />}
                                onClick={handleFormSubmit}
                                disabled={!selectedEmployee}
                                loading={validating}
                            >
                                {validating ? "Validating..." : "Record Punch Entry"}
                            </Button>
                            {!selectedEmployee && (
                                <Text type="secondary" style={{ display: "block", textAlign: "center", marginTop: 8, fontSize: 12 }}>
                                    Search and select an employee first
                                </Text>
                            )}
                        </Form>
                    </Card>
                </Col>

                {/* ── RIGHT: Today's Punch Log ──────────────────────────────── */}
                <Col xs={24} lg={10}>
                    <Card
                        bordered={false}
                        title={
                            <Flex align="center" justify="space-between">
                                <Flex align="center" gap={8}>
                                    <HistoryOutlined style={{ color: "#722ed1" }} />
                                    <span>
                                        {selectedEmployee
                                            ? `${selectedEmployee.empName}'s Punch Log`
                                            : "Punch Log"}
                                    </span>
                                </Flex>
                                {selectedEmployee && (
                                    <Tooltip title="Refresh">
                                        <Button
                                            size="small"
                                            icon={<ReloadOutlined />}
                                            type="text"
                                            onClick={() =>
                                                loadPunchLog(
                                                    selectedEmployee.empNo,
                                                    form.getFieldValue("punchDate") || dayjs()
                                                )
                                            }
                                        />
                                    </Tooltip>
                                )}
                            </Flex>
                        }
                        style={{ height: "100%" }}
                    >
                        {!selectedEmployee ? (
                            <Empty
                                image={Empty.PRESENTED_IMAGE_SIMPLE}
                                description="Search for an employee to see their punch log"
                            />
                        ) : punchLogLoading ? (
                            <div style={{ textAlign: "center", padding: 40 }}>
                                <Spin />
                            </div>
                        ) : punchLog.length === 0 ? (
                            <Empty
                                image={Empty.PRESENTED_IMAGE_SIMPLE}
                                description={`No punches found for ${selectedEmployee.empName} on the selected date`}
                            />
                        ) : (
                            <Table
                                size="small"
                                dataSource={punchLog.map((p, i) => ({ ...p, key: p.punchId || i }))}
                                columns={punchLogCols}
                                pagination={false}
                            />
                        )}
                    </Card>
                </Col>
            </Row>

            {/* ── Recent Manual Entries Table ────────────────────────────────── */}
            {recentPunches.length > 0 && (
                <Card
                    bordered={false}
                    title={
                        <Flex align="center" gap={8}>
                            <CheckCircleOutlined style={{ color: "#52c41a" }} />
                            <span>Recent Manual Entries This Session</span>
                            <Badge count={recentPunches.length} style={{ backgroundColor: "#52c41a" }} />
                        </Flex>
                    }
                    style={{ marginTop: 24 }}
                >
                    <Table
                        dataSource={recentPunches}
                        columns={recentCols}
                        pagination={false}
                        size="small"
                    />
                </Card>
            )}

            {/* ── Confirm Modal ──────────────────────────────────────────────── */}
            <Modal
                title={
                    <Flex align="center" gap={8}>
                        <WarningOutlined style={{ color: "#faad14" }} />
                        Confirm Manual Punch Entry
                    </Flex>
                }
                open={confirmVisible}
                onCancel={() => setConfirmVisible(false)}
                onOk={handleConfirm}
                okText="Yes, Record Punch"
                cancelText="Cancel"
                confirmLoading={submitting}
                okButtonProps={{ danger: false, type: "primary" }}
                width={440}
            >
                {pendingValues && selectedEmployee && (
                    <div>
                        <Text type="secondary" style={{ display: "block", marginBottom: 16 }}>
                            You are about to record the following manual punch entry:
                        </Text>
                        {[
                            { label: "Employee", value: `${selectedEmployee.empName} (${selectedEmployee.empNo})` },
                            { label: "Punch Type", value: pendingValues.punchDirection === "IN" ? "🟢 Punch IN" : pendingValues.punchDirection === "OUT" ? "🟡 Punch OUT" : "🟢🟡 Punch IN & OUT" },
                            { label: "Date", value: pendingValues.punchDate?.format("DD MMMM YYYY") },
                            { label: "Time", value: pendingValues.punchDirection === "IN_OUT" ? `${pendingValues.inTime?.format("hh:mm A")} to ${pendingValues.outTime?.format("hh:mm A")}` : pendingValues.punchTime?.format("hh:mm A") },
                            { label: "Location", value: "Manual Entry" },
                            { label: "Recorded By", value: adminName },
                        ].map(({ label, value }) => (
                            <Flex justify="space-between" key={label} style={{ padding: "6px 0", borderBottom: "1px solid #f5f5f5" }}>
                                <Text type="secondary">{label}</Text>
                                <Text strong>{value}</Text>
                            </Flex>
                        ))}
                        <Alert
                            type="info"
                            showIcon
                            message="Daily attendance summary will be automatically reprocessed after saving."
                            style={{ marginTop: 16 }}
                        />
                    </div>
                )}
            </Modal>

            {/* ── Conflict Warning Modal ─────────────────────────────────────── */}
            <Modal
                title={
                    <Flex align="center" gap={8}>
                        <WarningOutlined style={{ color: "#faad14" }} />
                        Attendance Conflict Detected
                    </Flex>
                }
                open={conflictModalVisible}
                onCancel={() => { setConflictModalVisible(false); setConflictData(null); }}
                onOk={handleConflictConfirm}
                okText="Proceed — Record Attendance"
                cancelText="Cancel"
                confirmLoading={submitting}
                okButtonProps={{ type: "primary" }}
                width={480}
            >
                {conflictData && selectedEmployee && (
                    <div>
                        <Alert
                            type="warning"
                            showIcon
                            message={conflictData.message || "This employee has a scheduling conflict on the selected date."}
                            style={{ marginBottom: 16 }}
                        />
                        {conflictData.conflictDetails && (
                            <div style={{ background: "#fffbe6", border: "1px solid #ffe58f", borderRadius: 6, padding: "12px 16px", marginBottom: 16 }}>
                                <Text strong style={{ display: "block", marginBottom: 4 }}>Conflict Details</Text>
                                <Text type="secondary">{conflictData.conflictDetails.conflictName}</Text>
                                {conflictData.conflictDetails.details && (
                                    <Text type="secondary" style={{ display: "block", fontSize: 12, marginTop: 2 }}>
                                        {conflictData.conflictDetails.details}
                                    </Text>
                                )}
                            </div>
                        )}
                        <Alert
                            type="info"
                            showIcon
                            message="Attendance will be recorded and flagged for HR review. Leave will NOT be cancelled automatically."
                        />
                    </div>
                )}
            </Modal>
        </div>
    );
};

export default ManualPunchAdmin;

import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
    Row, Col, Typography, Card, Form, DatePicker, TimePicker, Select,
    Button, Table, Input, Breadcrumb, Flex, Space,
    Modal, Alert, Progress, Checkbox, Grid
} from "antd";
import type { ColumnsType } from "antd/es/table";
import {
    LoginOutlined, LogoutOutlined, SearchOutlined,
    CheckCircleOutlined, WarningOutlined, HomeOutlined,
    ArrowLeftOutlined, TeamOutlined, ReloadOutlined
} from "@ant-design/icons";
import dayjs from "dayjs";
import { attendanceService, superAdmin } from "../../services/api.services";
import toastService from "../../utils/toastService";
import { formatWireTime } from "../../utils/timeFormat";
import "../Shift/Shift.css";
import { useBranchHolidays, HOLIDAY_STATUSES } from "../../hooks/useBranchHolidays";

// Typed cast so TypeScript knows about the new getEmployeesForBulkSelect method
const bulkSelectApi = superAdmin as typeof superAdmin & {
    getEmployeesForBulkSelect: (request: {
        searchTerm?: string;
        departmentId?: number;
        designationId?: number;
        branchId?: number;
        divisionId?: number;
        categoryId?: number;
        shiftId?: number;
        size?: number;
    }) => Promise<any>;
};

const { Title, Text } = Typography;
const { useBreakpoint } = Grid;

const parseTimeToDayjs = (timeStr?: string | null): dayjs.Dayjs | null => {
    if (!timeStr) return null;
    const clean = timeStr.trim();
    const parts = clean.split(":");
    if (parts.length >= 2) {
        const h = parseInt(parts[0], 10);
        const m = parseInt(parts[1], 10);
        const s = parts[2] ? parseInt(parts[2], 10) : 0;
        if (!isNaN(h) && !isNaN(m)) {
            return dayjs().hour(h).minute(m).second(s);
        }
    }
    const d = dayjs(clean, ["HH:mm:ss", "HH:mm", "hh:mm A", "h:mm A"]);
    return d.isValid() ? d : null;
};

interface EmployeeRecord {
    empNo: string;
    empName: string;
    department: string;
    designation: string;
    branchName: string;
    branchId: number;
}

const BulkManualPunchAdmin: React.FC = () => {
    const navigate = useNavigate();
    const screens = useBreakpoint();
    const isMobile = !screens.md;
    const [form] = Form.useForm();
    const [filterForm] = Form.useForm();
    const attendanceStatus = Form.useWatch("status", form);
    const hasOvertime = Form.useWatch("hasOvertime", form);
    const hasPermission = Form.useWatch("hasPermission", form);
    const hasOnDuty = Form.useWatch("hasOnDuty", form);

    // Filters data
    const [branches, setBranches] = useState<any[]>([]);
    const [departments, setDepartments] = useState<any[]>([]);
    const [designations, setDesignations] = useState<any[]>([]);
    const [categories, setCategories] = useState<any[]>([]);
    const [divisions, setDivisions] = useState<any[]>([]);
    const [shifts, setShifts] = useState<any[]>([]);

    // Employees data
    const [employees, setEmployees] = useState<EmployeeRecord[]>([]);
    const [loading, setLoading] = useState(false);
    const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);
    const punchDateValue = Form.useWatch("punchDate", form);
    const { ensure: ensureHolidays, isHoliday } = useBranchHolidays();
    const punchDateStr = punchDateValue ? dayjs(punchDateValue).format("YYYY-MM-DD") : null;
    // Holiday statuses apply only if the date is a holiday for every branch in the chosen group
    const targetBranchIds = Array.from(new Set(
        (selectedRowKeys.length > 0
            ? employees.filter((e: any) => selectedRowKeys.includes(e.empNo))
            : employees
        ).map((e: any) => e.branchId)
    ));
    const holidayOk = targetBranchIds.length > 0 && targetBranchIds.every((b: any) => isHoliday(b, punchDateStr));

    useEffect(() => {
        targetBranchIds.forEach((b: any) => ensureHolidays(b, punchDateStr));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [targetBranchIds.join(","), punchDateStr]);

    useEffect(() => {
        if (!holidayOk && HOLIDAY_STATUSES.includes(attendanceStatus) && targetBranchIds.length > 0) {
            form.setFieldValue("status", undefined);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [holidayOk, attendanceStatus]);

    // Submission state
    const [confirmVisible, setConfirmVisible] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [progress, setProgress] = useState(0);
    const [totalToProcess, setTotalToProcess] = useState(0);

    // Initial setup
    useEffect(() => {
        form.setFieldsValue({
            punchDate: dayjs(),
            status: "PRESENT",
            inTime: dayjs().hour(9).minute(0),
            outTime: dayjs().hour(18).minute(0),
            hasOvertime: false,
            hasPermission: false,
            hasOnDuty: false,
            remarks: "",
        });
        loadFilters();
    }, []);

    const [empOptions, setEmpOptions] = useState<{ value: string; label: string }[]>([]);

    const handleEmpSearchOptions = async (value: string) => {
        if (value.length >= 3) {
            try {
                const res = await superAdmin.searchEmployeesQuickDebounced(value);
                if (res && res.data) {
                    setEmpOptions(res.data.map((e: any) => ({ value: e.empNo, label: `${e.empName} (${e.empNo})` })));
                }
            } catch { }
        } else {
            setEmpOptions([]);
        }
    };

    const loadFilters = async () => {
        try {
            const [brRes, deptRes, desigRes, catRes, divRes, shiftRes] = await Promise.all([
                superAdmin.getBranches(),
                superAdmin.getCommonLookups("DEPT"),
                superAdmin.getCommonLookups("DESG"),
                (superAdmin as any).getAllCategories(),
                superAdmin.getCommonLookups("DIV"),
                superAdmin.getShifts(),
            ]);

            const extractApiData = (response: any) => {
                if (!response) return [];
                if (Array.isArray(response)) return response;
                if (response.data !== undefined && Array.isArray(response.data)) return response.data;
                if (response.data !== undefined && response.data.content !== undefined && Array.isArray(response.data.content)) return response.data.content;
                return [];
            };

            const processLookup = (res: any) => {
                const raw = extractApiData(res);
                return raw.map((item: any) => ({
                    id: item.lookupId ?? item.categoryId ?? item.id ?? item.value,
                    name: item.lookupValue ?? item.categoryName ?? item.name ?? item.label ?? item.value
                })).filter((item: any) => item.id != null && item.name != null);
            };

            const processBranches = (res: any) => {
                const raw = extractApiData(res);
                return raw.map((b: any) => ({
                    id: b.branchId || b.id,
                    name: b.branchName || b.name
                })).filter((item: any) => item.id != null && item.name != null);
            };

            setBranches(processBranches(brRes));
            setDepartments(processLookup(deptRes));
            setDesignations(processLookup(desigRes));
            setCategories(processLookup(catRes));
            setDivisions(processLookup(divRes));

            // Map shifts manually with full details
            setShifts(extractApiData(shiftRes).map((s: any) => ({
                id: s.shiftId ?? s.id,
                name: s.shiftName ?? s.shift_name ?? s.name,
                shiftCode: s.shiftCode ?? s.shift_code ?? s.code,
                startTime: s.startTime ?? s.start_time ?? s.shiftStartTime,
                endTime: s.endTime ?? s.end_time ?? s.shiftEndTime,
                isNextDay: s.isNextDay ?? s.is_next_day ?? false,
            })));
        } catch (err) {
            console.error("Failed to load filters", err);
        }
    };

    const fetchEmployees = async () => {
        setLoading(true);
        try {
            const values = filterForm.getFieldsValue();
            // Use the lightweight bulk-select endpoint — single JPQL projection,
            // no MinIO calls, no lazy-collection loads. Same filters as before.
            const res = await bulkSelectApi.getAllEmployeesForBulkSelect({
                searchTerm:    values.searchTerm   || undefined,
                departmentId:  values.departmentId  || undefined,
                designationId: values.designationId || undefined,
                branchId:      values.branchId      || undefined,
                categoryId:    values.categoryId    || undefined,
                divisionId:    values.divisionId    || undefined,
                shiftId:       values.shiftId       || undefined,
            });
            if (res?.data?.content) {
                // Map projection fields → EmployeeRecord shape expected by the table
                setEmployees(
                    res.data.content.map((e: any) => ({
                        empNo:       e.empNo,
                        empName:     e.empName,
                        department:  e.departmentName  ?? "",
                        designation: e.designationName ?? "",
                        branchName:  e.branchName      ?? "",
                        branchId:    e.branchId        ?? 1,
                    }))
                );
            } else {
                setEmployees([]);
            }
            setSelectedRowKeys([]); // reset selection
        } catch (err: any) {
            toastService.error(typeof err === "string" ? err : "Failed to fetch employees");
        } finally {
            setLoading(false);
        }
    };

    const handleShiftChange = (shiftId?: number) => {
        if (!shiftId) return;
        const found = shifts.find((s) => s.id === shiftId);
        if (found && found.startTime && found.endTime) {
            const startDayjs = parseTimeToDayjs(found.startTime);
            const endDayjs = parseTimeToDayjs(found.endTime);
            if (startDayjs && endDayjs) {
                form.setFieldsValue({
                    inTime: startDayjs,
                    outTime: endDayjs,
                });
            }
        }
    };

    const handleFormSubmit = async () => {
        try {
            const values = await form.validateFields();
            if (selectedRowKeys.length === 0) {
                toastService.error("Please select at least one employee");
                return;
            }
            if (values.hasOvertime && (!values.overtimeMins || values.overtimeMins < 60)) {
                toastService.error("Overtime must be at least 60 minutes");
                return;
            }
            setConfirmVisible(true);
        } catch {
            // Validation error handled by antd
        }
    };

    const handleConfirm = async () => {
        const values = form.getFieldsValue();
        const punchDate = values.punchDate.format("YYYY-MM-DD");

        setSubmitting(true);
        setTotalToProcess(selectedRowKeys.length);
        setProgress(0);

        let successCount = 0;
        let failCount = 0;
        let firstFailure = "";

        for (const empNo of selectedRowKeys) {
            const emp = employees.find(e => e.empNo === empNo);
            try {
                const payload = {
                    empNo: empNo as string,
                    attendDate: punchDate,
                    status: values.status,
                    inTime: (values.status === "PRESENT" || values.status === "HALF_DAY" || values.status === "ON_DUTY") ? values.inTime?.format("HH:mm:ss") : undefined,
                    outTime: (values.status === "PRESENT" || values.status === "HALF_DAY" || values.status === "ON_DUTY") ? values.outTime?.format("HH:mm:ss") : undefined,
                    ...(values.shiftId ? { shiftId: values.shiftId } : {}),
                    overtimeMins: values.hasOvertime ? parseInt(values.overtimeMins, 10) : undefined,
                    permissionMins: values.hasPermission ? parseInt(values.permissionMins, 10) : undefined,
                    onDutyMins: values.hasOnDuty ? parseInt(values.onDutyMins, 10) : undefined,
                    remarks: values.remarks
                };

                await attendanceService.createManualPunchRequest(payload);
                successCount++;
            } catch (err) {
                console.error(`Failed to submit manual attendance for ${empNo}`, err);
                if (!firstFailure) firstFailure = `${empNo}: ${typeof err === "string" ? err : "request failed"}`;
                failCount++;
            }
            setProgress(prev => prev + 1);
        }

        setSubmitting(false);
        setConfirmVisible(false);

        if (failCount === 0) {
            toastService.success(`Submitted ${successCount} entries for approval. They become attendance once approved.`);
        } else {
            toastService.warning(`Submitted ${successCount} entries for approval. ${failCount} failed — ${firstFailure}`);
        }

        // Optional: reload employees or clear selection
        setSelectedRowKeys([]);
    };

    const columns: ColumnsType<EmployeeRecord> = [
        { title: "Emp No", dataIndex: "empNo", key: "empNo", width: 100 },
        { title: "Name", dataIndex: "empName", key: "empName", width: 200 },
        { title: "Branch", dataIndex: "branchName", key: "branchName", width: 140 },
        { title: "Department", dataIndex: "department", key: "department", width: 150, render: (v: string) => v || "—" },
        { title: "Designation", dataIndex: "designation", key: "designation", width: 160, render: (v: string) => v || "—" },
    ];

    return (
        <div className={isMobile ? "shift-page-container-mobile" : "shift-page-container"}>
            {/* Header */}
            <Row gutter={[16, 16]} align="middle" className="shift-header-row">
                <Col xs={24}>
                    {isMobile ? (
                        <Flex vertical gap="middle">
                            <Flex justify="space-between" align="center">
                                <span
                                    onClick={() => navigate(-1)}
                                    style={{ cursor: "pointer", color: "black", display: "flex", alignItems: "center", gap: "8px", fontSize: "16px", fontWeight: 500 }}
                                >
                                    <ArrowLeftOutlined /> Back
                                </span>
                            </Flex>
                            <div>
                                <Title level={3} className="shift-title">
                                    Bulk Manual Attendance
                                </Title>
                                <Breadcrumb
                                    className="shift-breadcrumb-pointer"
                                    items={[
                                        { title: <HomeOutlined />, onClick: () => navigate("/") },
                                        { title: "Attendance", onClick: () => navigate("/attendance") },
                                        { title: "Manual Attendance", onClick: () => navigate("/attendance/manual-punch") },
                                        { title: "Bulk" },
                                    ]}
                                />
                            </div>
                        </Flex>
                    ) : (
                        <Flex justify="space-between" align="center" wrap="wrap" gap="middle">
                            <Flex align="center" gap="large">
                                <span
                                    onClick={() => navigate(-1)}
                                    style={{ cursor: "pointer", color: "black", display: "flex", alignItems: "center", gap: "8px", fontSize: "16px", fontWeight: 500 }}
                                >
                                    <ArrowLeftOutlined /> Back
                                </span>
                                <div>
                                    <Title level={2} className="shift-title">
                                        Bulk Manual Attendance
                                    </Title>
                                    <Breadcrumb
                                        className="shift-breadcrumb-pointer"
                                        items={[
                                            { title: <HomeOutlined />, onClick: () => navigate("/") },
                                            { title: "Attendance", onClick: () => navigate("/attendance") },
                                            { title: "Manual Attendance", onClick: () => navigate("/attendance/manual-punch") },
                                            { title: "Bulk" },
                                        ]}
                                    />
                                </div>
                            </Flex>
                        </Flex>
                    )}
                </Col>
            </Row>

            <Card style={{ marginBottom: 24 }}>
                <Form form={filterForm} layout="vertical">
                    <div style={{ display: "flex", alignItems: "flex-end", gap: "12px", flexWrap: "wrap" }}>
                        <Form.Item name="branchId" label="Branch" style={{ marginBottom: 0, minWidth: 120, flex: "1 1 120px" }}>
                            <Select
                                placeholder="Branch"
                                allowClear
                                showSearch
                                optionFilterProp="label"
                                style={{ width: "100%" }}
                                options={branches.map(b => ({ label: b.name, value: b.id }))}
                            />
                        </Form.Item>
                        <Form.Item name="divisionId" label="Division" style={{ marginBottom: 0, minWidth: 120, flex: "1 1 120px" }}>
                            <Select
                                placeholder="Division"
                                allowClear
                                showSearch
                                optionFilterProp="label"
                                style={{ width: "100%" }}
                                options={divisions.map(d => ({ label: d.name, value: d.id }))}
                            />
                        </Form.Item>
                        <Form.Item name="shiftId" label="Shift" style={{ marginBottom: 0, minWidth: 110, flex: "1 1 110px" }}>
                            <Select
                                placeholder="Shift"
                                allowClear
                                showSearch
                                optionFilterProp="label"
                                style={{ width: "100%" }}
                                options={shifts.map(s => ({ label: s.name, value: s.id }))}
                            />
                        </Form.Item>
                        <Form.Item name="departmentId" label="Department" style={{ marginBottom: 0, minWidth: 130, flex: "1 1 130px" }}>
                            <Select
                                placeholder="Department"
                                allowClear
                                showSearch
                                optionFilterProp="label"
                                style={{ width: "100%" }}
                                options={departments.map(d => ({ label: d.name, value: d.id }))}
                            />
                        </Form.Item>
                        <Form.Item name="designationId" label="Designation" style={{ marginBottom: 0, minWidth: 130, flex: "1 1 130px" }}>
                            <Select
                                placeholder="Designation"
                                allowClear
                                showSearch
                                optionFilterProp="label"
                                style={{ width: "100%" }}
                                options={designations.map(d => ({ label: d.name, value: d.id }))}
                            />
                        </Form.Item>
                        <Form.Item name="searchTerm" label={<span style={{ whiteSpace: "nowrap" }}>Search Employee</span>} style={{ marginBottom: 0, width: 180 }}>
                            <Input
                                placeholder="Emp No or Name"
                                prefix={<SearchOutlined />}
                                onPressEnter={fetchEmployees}
                                allowClear
                                autoComplete="off"
                                style={{ height: '32px', width: "100%" }}
                            />
                        </Form.Item>
                        <Form.Item name="categoryId" label={<span style={{ whiteSpace: "nowrap" }}>Salary Category</span>} style={{ marginBottom: 0, minWidth: 130, flex: "1 1 130px" }}>
                            <Select
                                placeholder="Salary Category"
                                allowClear
                                showSearch
                                optionFilterProp="label"
                                style={{ width: "100%" }}
                                options={categories.map(c => ({ label: c.name, value: c.id }))}
                            />
                        </Form.Item>
                        <Form.Item style={{ marginBottom: 0, flex: "0 0 auto" }}>
                            <Flex gap="small">
                                <Button type="primary" onClick={fetchEmployees} icon={<SearchOutlined />} loading={loading} style={{ height: 32, padding: "0 16px" }}>
                                    Apply
                                </Button>
                                <Button onClick={() => { filterForm.resetFields(); fetchEmployees(); }} icon={<ReloadOutlined />} style={{ height: 32, padding: "0 16px" }}>
                                    Reset
                                </Button>
                            </Flex>
                        </Form.Item>
                    </div>
                </Form>
            </Card>

            <Row gutter={[24, 24]}>
                <Col xs={24} lg={16}>
                    <Card title={<Flex align="center" gap={8}><TeamOutlined style={{ color: "#1890ff" }} /> Select Employees</Flex>}>
                        <Table
                            rowSelection={{
                                selectedRowKeys,
                                onChange: (newSelectedRowKeys) => setSelectedRowKeys(newSelectedRowKeys),
                            }}
                            columns={columns}
                            dataSource={employees}
                            rowKey="empNo"
                            size="small"
                            loading={loading}
                            pagination={{ defaultPageSize: 10, showSizeChanger: true, pageSizeOptions: ["10", "20", "50", "100"] }}
                            scroll={{ x: 'max-content', y: 400 }}
                        />
                    </Card>
                </Col>

                <Col xs={24} lg={8}>
                    <Card title="Bulk Attendance Details" style={{ height: "100%" }}>
                        <Form form={form} layout="vertical" size="large">
                            <Form.Item name="punchDate" label="Date" rules={[{ required: true, message: "Select date" }]}>
                                <DatePicker style={{ width: "100%" }} disabledDate={(d) => d.isAfter(dayjs(), "day")} allowClear={false} />
                            </Form.Item>
                            <Form.Item name="status" label="Attendance Status" rules={[{ required: true }]}>
                                <Select
                                    options={[
                                        { value: "PRESENT", label: "Present" },
                                        { value: "ABSENT", label: "Absent" },
                                        { value: "HALF_DAY", label: "Half Day" },
                                        { value: "HALF_DAY_LEAVE", label: "Half Day \u2014 Leave" },
                                        { value: "HALF_DAY_ON_DUTY", label: "Half Day \u2014 On Duty" },
                                        { value: "HOLIDAY", label: "Holiday" },
                                        { value: "HOLIDAY_WORKED", label: "Holiday Worked (2x)" },
                                        { value: "LEAVE", label: "Leave" },
                                        { value: "WEEK_OFF", label: "Week Off" },
                                        { value: "ON_DUTY", label: "On Duty (Full Day)" },
                                    ].filter((o) => holidayOk || !HOLIDAY_STATUSES.includes(o.value))}
                                />
                            </Form.Item>
                            <Form.Item name="shiftId" label="Shift" tooltip="Selecting a shift automatically populates the IN Time and OUT Time">
                                <Select
                                    placeholder="Select Shift (Auto-populates IN & OUT times)"
                                    allowClear
                                    showSearch
                                    optionFilterProp="label"
                                    onChange={handleShiftChange}
                                    options={shifts.map((s) => {
                                        const timeDisplay = s.startTime && s.endTime
                                            ? ` (${formatWireTime(s.startTime)} – ${formatWireTime(s.endTime)}${s.isNextDay ? " +1d" : ""})`
                                            : "";
                                        const codeDisplay = s.shiftCode && !s.name?.toLowerCase().includes(s.shiftCode.toLowerCase())
                                            ? ` [${s.shiftCode}]`
                                            : "";
                                        return {
                                            value: s.id,
                                            label: `${s.name}${codeDisplay}${timeDisplay}`,
                                        };
                                    })}
                                />
                            </Form.Item>
                            {(attendanceStatus === "PRESENT" || attendanceStatus === "HALF_DAY" || attendanceStatus === "ON_DUTY" || attendanceStatus === "OVERTIME") && (
                                <Row gutter={16}>
                                    <Col span={12}>
                                        <Form.Item name="inTime" label="IN Time" rules={[{ required: true, message: "Select IN time" }]}>
                                            <TimePicker style={{ width: "100%" }} format="hh:mm A" use12Hours allowClear={false} />
                                        </Form.Item>
                                    </Col>
                                    <Col span={12}>
                                        <Form.Item name="outTime" label="OUT Time" rules={[{ required: true, message: "Select OUT time" }]}>
                                            <TimePicker style={{ width: "100%" }} format="hh:mm A" use12Hours allowClear={false} />
                                        </Form.Item>
                                    </Col>
                                </Row>
                            )}

                            {(attendanceStatus === "PRESENT" || attendanceStatus === "HALF_DAY" || attendanceStatus === "ON_DUTY") && (
                                <Row gutter={16}>
                                    <Col span={8}>
                                        <Form.Item name="hasOvertime" valuePropName="checked">
                                            <Checkbox>Overtime</Checkbox>
                                        </Form.Item>
                                        {hasOvertime && (
                                            <Form.Item name="overtimeMins" rules={[{ required: true, message: "Required" }]}>
                                                <Input type="number" min={60} addonAfter="mins" />
                                            </Form.Item>
                                        )}
                                    </Col>
                                    <Col span={8}>
                                        <Form.Item name="hasPermission" valuePropName="checked">
                                            <Checkbox>Permission</Checkbox>
                                        </Form.Item>
                                        {hasPermission && (
                                            <Form.Item name="permissionMins" rules={[{ required: true, message: "Required" }]}>
                                                <Input type="number" min={1} addonAfter="mins" />
                                            </Form.Item>
                                        )}
                                    </Col>
                                    <Col span={8}>
                                        <Form.Item name="hasOnDuty" valuePropName="checked">
                                            <Checkbox>On Duty</Checkbox>
                                        </Form.Item>
                                        {hasOnDuty && (
                                            <Form.Item name="onDutyMins" rules={[{ required: true, message: "Required" }]}>
                                                <Input type="number" min={1} addonAfter="mins" />
                                            </Form.Item>
                                        )}
                                    </Col>
                                </Row>
                            )}

                            <Form.Item name="remarks" label="Remarks (optional)">
                                <Input.TextArea rows={2} placeholder="Reason for bulk manual entry" />
                            </Form.Item>
                            <Button
                                type="primary"
                                size="large"
                                block
                                icon={<CheckCircleOutlined />}
                                onClick={handleFormSubmit}
                                disabled={selectedRowKeys.length === 0}
                            >
                                Submit For Approval ({selectedRowKeys.length})
                            </Button>
                        </Form>
                    </Card>
                </Col>
            </Row>

            <Modal
                title={<Flex align="center" gap={8}><WarningOutlined style={{ color: "#faad14" }} /> Submit Bulk Attendance For Approval</Flex>}
                open={confirmVisible}
                onCancel={() => !submitting && setConfirmVisible(false)}
                footer={null}
                closable={!submitting}
            >
                {submitting ? (
                    <div style={{ textAlign: "center", padding: 24 }}>
                        <Progress type="circle" percent={Math.round((progress / totalToProcess) * 100)} />
                        <div style={{ marginTop: 16 }}>Processing {progress} of {totalToProcess} employees...</div>
                    </div>
                ) : (
                    <div>
                        <Text type="secondary" style={{ display: "block", marginBottom: 16 }}>
                            You are about to submit manual attendance for <strong>{selectedRowKeys.length}</strong> employees for approval.
                        </Text>
                        <Alert
                            type="info"
                            showIcon
                            message="Each entry waits in Manual Punch Approvals and becomes attendance only once it is approved."
                            style={{ marginBottom: 24 }}
                        />
                        <Flex gap={12} justify="flex-end">
                            <Button onClick={() => setConfirmVisible(false)}>Cancel</Button>
                            <Button type="primary" onClick={handleConfirm}>Submit For Approval</Button>
                        </Flex>
                    </div>
                )}
            </Modal>
        </div>
    );
};

export default BulkManualPunchAdmin;

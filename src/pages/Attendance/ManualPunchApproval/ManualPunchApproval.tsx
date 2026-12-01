import React, { useCallback, useEffect, useState } from "react";
import { readLinkedContext } from "../../../utils/linkedContext";
import { Link, useNavigate } from "react-router-dom";
import {
    Alert, Breadcrumb, Button, Card, Col, DatePicker, Descriptions, Drawer, Flex, Grid, Input,
    Modal, Row, Select, Space, Statistic, Steps, Table, Tabs, Tag, Tooltip, Typography
} from "antd";
import type { ColumnsType, TablePaginationConfig } from "antd/es/table";
import {
    ArrowLeftOutlined, AuditOutlined, CheckCircleOutlined, CheckOutlined, ClockCircleOutlined,
    CloseCircleOutlined, CloseOutlined, EyeOutlined, HomeOutlined, ReloadOutlined, SearchOutlined
} from "@ant-design/icons";
import dayjs from "dayjs";
import { attendanceService, superAdmin } from "../../../services/api.services";
import toastService from "../../../utils/toastService";
import { formatWireTime } from "../../../utils/timeFormat";
import { usePermissions } from "../../../hooks/usePermission";
import { useAuth } from "../../../route/AppContext";
import type { ManualPunchRequest, ManualPunchSummary } from "../../../types";
import { ManualPunchStatusTag } from "./ManualPunchStatusTag";
import "./ManualPunchApproval.css";
import { useAutoSelectSingleState } from "../../../hooks/useAutoSelectSingle";

const { Title, Text } = Typography;
const { TextArea } = Input;
const { RangePicker } = DatePicker;

type TabKey = "PENDING" | "DECIDED" | "ALL";

const fmtTime = (t?: string | null) => (t ? formatWireTime(t) : "—");
const fmtMins = (m?: number | null) => (m != null ? `${m} mins` : "—");
const fmtWhen = (t?: string | null) => (t ? dayjs(t).format("DD MMM YYYY, hh:mm A") : "—");
const person = (name?: string, empNo?: string) => name || empNo || "—";

const extractList = (res: any): any[] => {
    if (!res) return [];
    if (Array.isArray(res)) return res;
    if (Array.isArray(res.data)) return res.data;
    if (Array.isArray(res.data?.content)) return res.data.content;
    return [];
};

/**
 * Before/after rows for one request: the day as it stood when the request was raised, and what
 * approving it will change the day to.
 */
const diffRows = (r: ManualPunchRequest) => [
    { key: "status", field: "Attendance status", before: r.currentStatus || "No record", after: r.proposedStatus },
    { key: "in", field: "In time", before: fmtTime(r.currentFirstIn), after: fmtTime(r.proposedInTime) },
    { key: "out", field: "Out time", before: fmtTime(r.currentLastOut), after: fmtTime(r.proposedOutTime) },
    {
        key: "hours", field: "Work hours",
        before: r.currentWorkHours != null ? `${r.currentWorkHours} hrs` : "—",
        after: "Recalculated from in/out",
    },
    { key: "ot", field: "Overtime", before: "—", after: fmtMins(r.proposedOvertimeMins) },
    { key: "perm", field: "Permission", before: "—", after: fmtMins(r.proposedPermissionMins) },
    { key: "od", field: "On duty", before: "—", after: fmtMins(r.proposedOnDutyMins) },
    { key: "shift", field: "Shift", before: "—", after: r.shiftName || "As rostered" },
    {
        key: "punches", field: "Punches on record",
        before: r.currentPunchCount != null ? String(r.currentPunchCount) : "0",
        after: "+ manual IN/OUT",
    },
];

const ChangeTable: React.FC<{ request: ManualPunchRequest }> = ({ request }) => (
    <Table
        className="mpa-diff-table"
        size="small"
        pagination={false}
        rowKey="key"
        dataSource={diffRows(request)}
        rowClassName={(row) => (row.before !== row.after && row.after !== "—" ? "mpa-diff-changed" : "")}
        columns={[
            { title: "Field", dataIndex: "field", width: 150 },
            { title: "Current", dataIndex: "before", render: (v: string) => <span className="mpa-before">{v}</span> },
            { title: "After approval", dataIndex: "after", render: (v: string) => <span className="mpa-after">{v}</span> },
        ]}
    />
);

/** Who raised the request, and who approved or rejected it and when. */
const ApprovalTimeline: React.FC<{ request: ManualPunchRequest }> = ({ request: r }) => {
    const decided = r.status === "APPROVED" || r.status === "REJECTED";
    const items = [
        {
            title: "Requested",
            status: "finish" as const,
            description: (
                <div>
                    <div>{person(r.requestedByName, r.requestedByEmpNo)}</div>
                    <Text type="secondary" style={{ fontSize: 12 }}>{fmtWhen(r.requestedAt)}</Text>
                    {r.remarks && <div style={{ marginTop: 4 }}><Text italic>“{r.remarks}”</Text></div>}
                </div>
            ),
        },
        r.status === "APPROVED" ? {
            title: "Approved",
            status: "finish" as const,
            icon: <CheckCircleOutlined style={{ color: "#52c41a" }} />,
            description: (
                <div>
                    <div>{person(r.approverName, r.approverEmpNo)}</div>
                    <Text type="secondary" style={{ fontSize: 12 }}>{fmtWhen(r.approvedAt)}</Text>
                    {r.approverNotes && <div style={{ marginTop: 4 }}><Text italic>“{r.approverNotes}”</Text></div>}
                </div>
            ),
        } : r.status === "REJECTED" ? {
            title: "Rejected",
            status: "error" as const,
            icon: <CloseCircleOutlined style={{ color: "#ff4d4f" }} />,
            description: (
                <div>
                    <div>{person(r.rejectedByName, r.rejectedBy)}</div>
                    <Text type="secondary" style={{ fontSize: 12 }}>{fmtWhen(r.rejectedAt)}</Text>
                    {r.rejectionReason && <div style={{ marginTop: 4 }}><Text type="danger">Reason: {r.rejectionReason}</Text></div>}
                </div>
            ),
        } : r.status === "CANCELLED" ? {
            title: "Cancelled by requester",
            status: "wait" as const,
            description: <Text type="secondary">Withdrawn before a decision</Text>,
        } : {
            title: "Awaiting approval",
            status: "process" as const,
            icon: <ClockCircleOutlined style={{ color: "#fa8c16" }} />,
            description: <Text type="secondary">Not yet part of attendance</Text>,
        },
        {
            title: "Recorded as attendance",
            status: r.status === "APPROVED" ? ("finish" as const) : ("wait" as const),
            description: r.status === "APPROVED"
                ? <Text type="secondary">Applied to the day{r.appliedSummaryId ? ` (summary #${r.appliedSummaryId})` : ""}</Text>
                : decided ? <Text type="secondary">Not applied</Text> : null,
        },
    ];
    return <Steps direction="vertical" size="small" items={items} />;
};

const ManualPunchApproval: React.FC = () => {
    const screens = Grid.useBreakpoint();
    const isMobile = !screens.md;
    const navigate = useNavigate();
    const { hasPermission } = usePermissions();
    const { user } = useAuth();
    const canApprove = hasPermission("MANUAL_PUNCH:APPROVE");

    const [tab, setTab] = useState<TabKey>("PENDING");
    const [rows, setRows] = useState<ManualPunchRequest[]>([]);
    const [loading, setLoading] = useState(false);
    const [pagination, setPagination] = useState({ current: 1, pageSize: 10, total: 0 });
    const [summary, setSummary] = useState<ManualPunchSummary>({
        totalRequests: 0, pendingApprovals: 0, approved: 0, rejected: 0, cancelled: 0,
    });

    // Filters
    // Arriving from Payroll Process (?month=2026-10&emp=10264): open on that whole month and employee.
    const linked = React.useMemo(() => readLinkedContext(), []);
    const [search, setSearch] = useState(linked.emp || "");
    const [branchId, setBranchId] = useState<number | null>(null);
    const [departmentId, setDepartmentId] = useState<number | null>(null);
    const [dateRange, setDateRange] = useState<[dayjs.Dayjs | null, dayjs.Dayjs | null] | null>(
        linked.month ? [dayjs(`${linked.month}-01`).startOf("month"), dayjs(`${linked.month}-01`).endOf("month")] : null);
    const [branches, setBranches] = useState<{ id: number; name: string }[]>([]);
    const [departments, setDepartments] = useState<{ id: number; name: string }[]>([]);

    // Review modal
    const [reviewing, setReviewing] = useState<ManualPunchRequest | null>(null);
    const [rejectMode, setRejectMode] = useState(false);
    const [notes, setNotes] = useState("");
    const [rejectionReason, setRejectionReason] = useState("");
    const [acting, setActing] = useState(false);

    // Detail drawer
    const [viewing, setViewing] = useState<ManualPunchRequest | null>(null);

    const loadSummary = useCallback(async () => {
        try {
            const res = await attendanceService.getManualPunchSummary();
            if (res?.data) setSummary(res.data);
        } catch {
            /* KPI cards are not worth an error toast */
        }
    }, []);

    const loadRows = useCallback(async (page = 1, pageSize = 10) => {
        setLoading(true);
        try {
            const res = await attendanceService.searchManualPunchRequests({
                search,
                status: tab === "ALL" ? "" : tab,
                branchId,
                departmentId,
                fromDate: dateRange?.[0]?.format("YYYY-MM-DD") ?? null,
                toDate: dateRange?.[1]?.format("YYYY-MM-DD") ?? null,
                page: page - 1,
                size: pageSize,
                // The queue is worked oldest first; history reads newest first.
                sortBy: "createdDateTime",
                sortDir: tab === "PENDING" ? "asc" : "desc",
            });
            const data = res?.data;
            let content = data?.content ?? [];
            // History tab: only show APPROVED and REJECTED records
            if (tab === "DECIDED") {
                content = content.filter((r: any) =>
                    r.status === "APPROVED" || r.status === "REJECTED"
                );
            }
            setRows(content);
            setPagination({ current: page, pageSize, total: data?.totalElements ?? 0 });
        } catch (err: any) {
            toastService.error(typeof err === "string" ? err : "Failed to load manual punch requests");
        } finally {
            setLoading(false);
        }
    }, [search, tab, branchId, departmentId, dateRange]);

    useEffect(() => {
        (async () => {
            const [branchRes, deptRes] = await Promise.allSettled([
                superAdmin.getActiveBranches(),
                superAdmin.getCommonLookups("DEPT"),
            ]);
            if (branchRes.status === "fulfilled") {
                setBranches(extractList(branchRes.value).map((b: any) => ({ id: b.branchId || b.id, name: b.branchName || b.name })));
            }
            if (deptRes.status === "fulfilled") {
                setDepartments(extractList(deptRes.value).map((d: any) => ({ id: d.lookupId || d.id, name: d.lookupValue || d.name })));
            }
        })();
        loadSummary();
    }, [loadSummary]);

    // Search text is applied on Enter / the Search button, not on every keystroke, so it is
    // deliberately not a dependency here.
    useEffect(() => {
        loadRows(1, pagination.pageSize);
    }, [tab, branchId, departmentId, dateRange]);

    const refresh = () => {
        loadRows(pagination.current, pagination.pageSize);
        loadSummary();
    };

    const openReview = (r: ManualPunchRequest, reject = false) => {
        setReviewing(r);
        setRejectMode(reject);
        setNotes("");
        setRejectionReason("");
    };

    const isOwnRequest = (r: ManualPunchRequest) =>
        !!user?.empNo && r.requestedByEmpNo === user.empNo;

    const handleAction = async () => {
        if (!reviewing) return;
        if (rejectMode && !rejectionReason.trim()) {
            toastService.error("Please give a reason for rejecting this request");
            return;
        }
        setActing(true);
        try {
            const res = await attendanceService.processManualPunchAction(reviewing.id, {
                action: rejectMode ? "REJECT" : "APPROVE",
                notes: notes.trim() || undefined,
                rejectionReason: rejectMode ? rejectionReason.trim() : undefined,
                level: reviewing.currentLevel,
            });
            const updated: ManualPunchRequest = res?.data;
            toastService.success(res?.message || (rejectMode ? "Request rejected" : "Request approved"));
            // The row has left the pending queue; drop it rather than wait for the reload.
            if (tab === "PENDING") {
                setRows((prev) => prev.filter((r) => r.id !== reviewing.id));
            } else if (updated) {
                setRows((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
            }
            setReviewing(null);
            loadSummary();
            loadRows(pagination.current, pagination.pageSize);
        } catch (err: any) {
            toastService.error(typeof err === "string" ? err : "Failed to process request");
        } finally {
            setActing(false);
        }
    };

    const columns: ColumnsType<ManualPunchRequest> = [
        {
            title: "Employee",
            key: "emp",
            render: (_: any, r) => (
                <div>
                    <div style={{ fontWeight: 500 }}>{r.empName}</div>
                    <Text type="secondary" style={{ fontSize: 12 }}>
                        {r.empNo}{r.departmentName ? ` · ${r.departmentName}` : ""}
                    </Text>
                </div>
            ),
        },
        {
            title: "Date",
            dataIndex: "attendDate",
            render: (d: string) => dayjs(d).format("DD MMM YYYY"),
        },
        {
            title: "Change",
            key: "change",
            width: 240,
            render: (_: any, r) => (
                <div className="mpa-change-cell">
                    <div>
                        <span className="mpa-before">{r.currentStatus || "No record"}</span>
                        {" → "}
                        <Tag color="blue">{r.proposedStatus}</Tag>
                    </div>
                    {(r.proposedInTime || r.proposedOutTime) && (
                        <>
                            <div className="mpa-before" style={{ fontSize: 12 }}>
                                Now: {r.currentFirstIn || r.currentLastOut
                                    ? `${fmtTime(r.currentFirstIn)} – ${fmtTime(r.currentLastOut)}`
                                    : "no punches"}
                            </div>
                            <div className="mpa-after" style={{ fontSize: 12 }}>
                                New: {fmtTime(r.proposedInTime)} – {fmtTime(r.proposedOutTime)}
                            </div>
                        </>
                    )}
                </div>
            ),
        },
        {
            title: "Requested By",
            key: "requestedBy",
            render: (_: any, r) => (
                <div>
                    <div>{person(r.requestedByName, r.requestedByEmpNo)}</div>
                    <Text type="secondary" style={{ fontSize: 12 }}>{fmtWhen(r.requestedAt)}</Text>
                </div>
            ),
        },
        {
            title: "Status",
            key: "status",
            render: (_: any, r) => <ManualPunchStatusTag status={r.status} />,
        },
        {
            title: "Approved / Rejected By",
            key: "decidedBy",
            render: (_: any, r) => {
                if (r.status === "APPROVED") {
                    return (
                        <div>
                            <div>{person(r.approverName, r.approverEmpNo)}</div>
                            <Text type="secondary" style={{ fontSize: 12 }}>{fmtWhen(r.approvedAt)}</Text>
                        </div>
                    );
                }
                if (r.status === "REJECTED") {
                    return (
                        <div>
                            <div>{person(r.rejectedByName, r.rejectedBy)}</div>
                            <Text type="secondary" style={{ fontSize: 12 }}>{fmtWhen(r.rejectedAt)}</Text>
                        </div>
                    );
                }
                return <Text type="secondary">—</Text>;
            },
        },
        {
            title: "Actions",
            key: "actions",
            fixed: isMobile ? undefined : "right",
            render: (_: any, r) => (
                <Space>
                    <Tooltip title="View details">
                        <Button size="small" icon={<EyeOutlined style={{ color: "#1890ff" }} />} onClick={() => setViewing(r)} />
                    </Tooltip>
                    {r.status === "PENDING" && canApprove && (
                        <>
                            <Button size="small" type="primary" icon={<CheckOutlined />} onClick={() => openReview(r)}>
                                Review
                            </Button>
                            <Button size="small" danger icon={<CloseOutlined />} onClick={() => openReview(r, true)} />
                        </>
                    )}
                </Space>
            ),
        },
    ];

    const header = (
        <Flex align="center" gap="large">
            <span
                onClick={() => navigate(-1)}
                style={{ cursor: "pointer", color: "black", display: "flex", alignItems: "center", gap: 8, fontSize: 16, fontWeight: 500 }}
            >
                <ArrowLeftOutlined /> Back
            </span>
            <div>
                <Title level={isMobile ? 3 : 2} style={{ margin: 0 }}>Manual Punch Approvals</Title>
                <Breadcrumb
                    style={{ marginTop: 4 }}
                    items={[
                        { title: <Link to="/"><HomeOutlined /></Link> },
                        { title: <Link to="/attendance/manual-punch">Manual Attendance</Link> },
                        { title: "Approvals" },
                    ]}
                />
            </div>
        </Flex>
    );


    // Where a filter has only one choice, pick it (no extra requests).
    useAutoSelectSingleState([
      { value: branchId, options: branches.map((b: any) => ({ value: b.id })), set: setBranchId },
      { value: departmentId, options: departments.map((d: any) => ({ value: d.id })), set: setDepartmentId },
    ]);

    return (
        <div className="manual-punch-approval-container">
            <Row className="mpa-header-row">
                <Col span={24}>
                    <Flex justify="space-between" align={isMobile ? "flex-start" : "center"} vertical={isMobile} wrap="wrap" gap="middle">
                        {header}
                        <Space>
                            <Button icon={<ReloadOutlined />} onClick={refresh}>Refresh</Button>
                            <Button type="primary" icon={<AuditOutlined />} onClick={() => navigate("/attendance/manual-punch")}>
                                New Manual Entry
                            </Button>
                        </Space>
                    </Flex>
                </Col>
            </Row>

            <Row gutter={[16, 16]} className="mpa-metrics">
                <Col xs={12} md={6}>
                    <Card variant="borderless" className="mpa-metric-total">
                        <Statistic title="Total Requests" value={summary.totalRequests} prefix={<AuditOutlined />}
                            valueStyle={{ color: "#1d39c4", fontWeight: 600 }} />
                    </Card>
                </Col>
                <Col xs={12} md={6}>
                    <Card variant="borderless" className="mpa-metric-pending">
                        <Statistic title="Pending Approval" value={summary.pendingApprovals} prefix={<ClockCircleOutlined />}
                            valueStyle={{ color: "#fa541c", fontWeight: 600 }} />
                    </Card>
                </Col>
                <Col xs={12} md={6}>
                    <Card variant="borderless" className="mpa-metric-approved">
                        <Statistic title="Approved" value={summary.approved} prefix={<CheckCircleOutlined />}
                            valueStyle={{ color: "#389e0d", fontWeight: 600 }} />
                    </Card>
                </Col>
                <Col xs={12} md={6}>
                    <Card variant="borderless" className="mpa-metric-rejected">
                        <Statistic title="Rejected" value={summary.rejected} prefix={<CloseCircleOutlined />}
                            valueStyle={{ color: "#cf1322", fontWeight: 600 }} />
                    </Card>
                </Col>
            </Row>

            <Card variant="borderless" className="mpa-filter-card">
                <div className="mpa-filter-container">
                    <div className="mpa-filter-item">
                        <div className="mpa-filter-label">Branch</div>
                        <Select
                            placeholder="All Branches" allowClear showSearch optionFilterProp="label" style={{ width: "100%" }}
                            value={branchId} onChange={(v) => setBranchId(v ?? null)}
                            options={branches.map((b) => ({ label: b.name, value: b.id }))}
                        />
                    </div>
                    <div className="mpa-filter-item">
                        <div className="mpa-filter-label">Department</div>
                        <Select
                            placeholder="All Departments" allowClear showSearch optionFilterProp="label" style={{ width: "100%" }}
                            value={departmentId} onChange={(v) => setDepartmentId(v ?? null)}
                            options={departments.map((d) => ({ label: d.name, value: d.id }))}
                        />
                    </div>
                    <div className="mpa-filter-item" style={{ width: 260 }}>
                        <div className="mpa-filter-label">Attendance date</div>
                        <RangePicker
                            style={{ width: "100%" }} format="DD MMM YYYY"
                            value={dateRange as any} onChange={(v) => setDateRange(v as any)}
                        />
                    </div>
                    <div className="mpa-filter-item-flex">
                        <div className="mpa-filter-label">Search</div>
                        <Input
                            allowClear prefix={<SearchOutlined />} placeholder="Employee number or name"
                            value={search} onChange={(e) => setSearch(e.target.value)}
                            onPressEnter={() => loadRows(1, pagination.pageSize)}
                        />
                    </div>
                    <Button type="primary" icon={<SearchOutlined />} onClick={() => loadRows(1, pagination.pageSize)}>
                        Search
                    </Button>
                </div>
            </Card>

            <Card variant="borderless">
                <Tabs
                    activeKey={tab}
                    onChange={(k) => setTab(k as TabKey)}
                    items={[
                        { key: "PENDING", label: `Pending (${summary.pendingApprovals})` },
                        { key: "DECIDED", label: "Approval History" },
                        { key: "ALL", label: "All Requests" },
                    ]}
                />
                {!canApprove && tab === "PENDING" && (
                    <Alert
                        type="info" showIcon style={{ marginBottom: 12 }}
                        message="You can view these requests but do not have permission to approve or reject them."
                    />
                )}
                <Table
                    rowKey="id"
                    loading={loading}
                    columns={columns}
                    dataSource={rows}
                    scroll={{ x: 1000 }}
                    pagination={{
                        ...pagination,
                        showSizeChanger: true,
                        showTotal: (t) => `${t} request${t === 1 ? "" : "s"}`,
                    }}
                    onChange={(p: TablePaginationConfig) => loadRows(p.current ?? 1, p.pageSize ?? 10)}
                />
            </Card>

            {/* Review modal: before/after, then approve or reject */}
            <Modal
                open={!!reviewing}
                onCancel={() => setReviewing(null)}
                title={
                    <Flex align="center" gap={8}>
                        {rejectMode ? <CloseCircleOutlined style={{ color: "#ff4d4f" }} /> : <CheckCircleOutlined style={{ color: "#52c41a" }} />}
                        {rejectMode ? "Reject Manual Punch" : "Approve Manual Punch"}
                    </Flex>
                }
                width={isMobile ? "100%" : 640}
                footer={[
                    <Button key="switch" onClick={() => setRejectMode((m) => !m)}>
                        {rejectMode ? "Approve instead" : "Reject instead"}
                    </Button>,
                    <Button key="cancel" onClick={() => setReviewing(null)}>Cancel</Button>,
                    <Button
                        key="go" type="primary" danger={rejectMode} loading={acting} onClick={handleAction}
                        icon={rejectMode ? <CloseOutlined /> : <CheckOutlined />}
                    >
                        {rejectMode ? "Reject" : "Approve & Record Attendance"}
                    </Button>,
                ]}
            >
                {reviewing && (
                    <Space direction="vertical" style={{ width: "100%" }} size="middle">
                        <Descriptions
                            size="small" column={isMobile ? 1 : 2}
                            items={[
                                { key: "e", label: "Employee", children: `${reviewing.empName} (${reviewing.empNo})` },
                                { key: "d", label: "Date", children: dayjs(reviewing.attendDate).format("DD MMM YYYY") },
                                { key: "r", label: "Requested by", children: person(reviewing.requestedByName, reviewing.requestedByEmpNo) },
                                { key: "t", label: "Requested at", children: fmtWhen(reviewing.requestedAt) },
                                ...(reviewing.remarks ? [{ key: "m", label: "Remarks", span: 2, children: reviewing.remarks }] : []),
                            ]}
                        />
                        <div>
                            <Text strong>What will change</Text>
                            <ChangeTable request={reviewing} />
                        </div>
                        {isOwnRequest(reviewing) && (
                            <Alert type="warning" showIcon message="You raised this request. It normally has to be decided by someone else." />
                        )}
                        {rejectMode ? (
                            <div>
                                <Text strong>Reason for rejection <Text type="danger">*</Text></Text>
                                <TextArea
                                    rows={3} value={rejectionReason} maxLength={500} showCount
                                    onChange={(e) => setRejectionReason(e.target.value)}
                                    placeholder="Why this entry should not be recorded"
                                />
                            </div>
                        ) : (
                            <div>
                                <Text strong>Approval notes</Text>
                                <TextArea
                                    rows={3} value={notes} maxLength={500} showCount
                                    onChange={(e) => setNotes(e.target.value)}
                                    placeholder="Optional — e.g. verified with the shift supervisor"
                                />
                            </div>
                        )}
                        {!rejectMode && (
                            <Alert type="info" showIcon message="Approving records this entry as attendance for the day and locks it against recalculation." />
                        )}
                    </Space>
                )}
            </Modal>

            {/* Detail drawer: the full record and who did what */}
            <Drawer
                open={!!viewing}
                onClose={() => setViewing(null)}
                width={isMobile ? "100%" : 560}
                title={viewing ? `Manual Punch #${viewing.id}` : ""}
                extra={viewing && <ManualPunchStatusTag status={viewing.status} />}
            >
                {viewing && (
                    <Space direction="vertical" style={{ width: "100%" }} size="large">
                        <Descriptions
                            size="small" column={1} bordered
                            items={[
                                { key: "e", label: "Employee", children: `${viewing.empName} (${viewing.empNo})` },
                                { key: "dp", label: "Department", children: viewing.departmentName || "—" },
                                { key: "b", label: "Branch", children: viewing.branchName || "—" },
                                { key: "d", label: "Attendance date", children: dayjs(viewing.attendDate).format("DD MMM YYYY") },
                            ]}
                        />
                        <div>
                            <Text strong>Changes</Text>
                            <ChangeTable request={viewing} />
                        </div>
                        <div>
                            <Text strong style={{ display: "block", marginBottom: 8 }}>Approval trail</Text>
                            <ApprovalTimeline request={viewing} />
                        </div>
                        {viewing.status === "PENDING" && canApprove && (
                            <Flex gap={8}>
                                <Button type="primary" icon={<CheckOutlined />} onClick={() => { openReview(viewing); setViewing(null); }}>
                                    Approve
                                </Button>
                                <Button danger icon={<CloseOutlined />} onClick={() => { openReview(viewing, true); setViewing(null); }}>
                                    Reject
                                </Button>
                            </Flex>
                        )}
                    </Space>
                )}
            </Drawer>
        </div>
    );
};

export default ManualPunchApproval;

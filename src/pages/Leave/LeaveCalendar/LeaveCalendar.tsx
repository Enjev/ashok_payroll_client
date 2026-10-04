import React, { useEffect, useState } from "react";
import {
    ExclamationCircleOutlined,
    EyeOutlined,
    DeleteOutlined,
    CalendarOutlined,
    TableOutlined,
    ReloadOutlined,
    FilterOutlined,
    PlusOutlined,
    HomeOutlined,
    ArrowLeftOutlined,
    SearchOutlined,
} from "@ant-design/icons";
import {
    Button,
    Card,
    Table,
    Tag,
    Modal,
    Descriptions,
    Switch,
    Calendar,
    Badge,
    Flex,
    Tooltip,
    Input,
    Select,
    DatePicker,
    Breadcrumb,
    Typography,
    Row,
    Col,
    Grid,
    Space,
    Spin,
} from "antd";
import type { Dayjs } from "dayjs";
import dayjs from "dayjs";
import toastService from "../../../utils/toastService";
import { leaveService } from "../../../services/api.services";
import { useNavigate } from "react-router-dom";
import "./LeaveCalendar.css";
import { getErrorMessage } from '../../../utils/errorMessage';

const { Search } = Input;

export interface LeaveHistoryRow {
    key: number;
    headerId: number;
    empNo: string;
    empName: string;
    leaveTypeId: number;
    leaveTypeName: string;
    fromDate: string;
    toDate: string;
    totalDays: number;
    reason: string;
    appliedDate: string;
    status: string;
    approverRemarks?: string;
    approvedDate?: string;
}

interface LeaveCalendarProps {
    empNo?: string;
}

const LeaveCalendar: React.FC<LeaveCalendarProps> = ({ empNo: propEmpNo }) => {
    const navigate = useNavigate();
    const [empNo, setEmpNo] = useState<string>(propEmpNo || "");
    const [history, setHistory] = useState<LeaveHistoryRow[]>([]);
    const [loading, setLoading] = useState(false);
    const [detailModalOpen, setDetailModalOpen] = useState(false);
    const [selectedRecord, setSelectedRecord] = useState<LeaveHistoryRow | null>(null);
    const [viewMode, setViewMode] = useState<"table" | "calendar">("calendar");

    // Filters
    const [searchText, setSearchText] = useState("");
    const [statusFilter, setStatusFilter] = useState<string | undefined>(undefined);
    const [leaveTypeFilter, setLeaveTypeFilter] = useState<string | undefined>(undefined);
    const [dateRange, setDateRange] = useState<[dayjs.Dayjs | null, dayjs.Dayjs | null] | null>(null);
    const [leaveTypes, setLeaveTypes] = useState<{ label: string, value: string }[]>([]);

    useEffect(() => {
        if (!propEmpNo) {
            const userData = localStorage.getItem("user");
            if (userData) {
                const user = JSON.parse(userData);
                setEmpNo(user.empNo || user.username);
            }
        } else {
            setEmpNo(propEmpNo);
        }
    }, [propEmpNo]);

    useEffect(() => {
        const fetchLeaveTypes = async () => {
            try {
                const resp = await leaveService.getAllLeaveTypes();
                const data = resp?.data || (Array.isArray(resp) ? resp : []);
                if (data && data.length > 0) {
                    setLeaveTypes(data.map((t: any) => ({
                        label: t.leaveName,
                        value: t.leaveName
                    })));
                }
            } catch (error) {
                
            }
        };
        fetchLeaveTypes();
    }, []);

    useEffect(() => {
        if (empNo) {
            fetchHistory();
        }
    }, [empNo]);

    const fetchHistory = async () => {
        if (!empNo) return;

        setLoading(true);
        try {
            // Build Server-Side Params
            const params: any = {};
            if (searchText) params.search = searchText;
            if (statusFilter) params.status = statusFilter;
            if (leaveTypeFilter) params.leaveType = leaveTypeFilter;
            if (dateRange && dateRange[0] && dateRange[1]) {
                params.startDate = dateRange[0].format("YYYY-MM-DD");
                params.endDate = dateRange[1].format("YYYY-MM-DD");
            }

            // Fetch both personal and team leave history with params
            const [personalResp, teamResp] = await Promise.all([
                leaveService.getEmployeeLeaveHistoryAll(empNo, params),
                leaveService.getTeamLeaveHistory(empNo, params).catch(err => {
                    console.error("Error fetching team leaves:", err);
                    return [];
                })
            ]);

            let allLeaves: any[] = [];

            // Process personal leaves
            if (personalResp && !Array.isArray(personalResp) && (personalResp as any).data) {
                allLeaves = Array.isArray((personalResp as any).data) ? [...(personalResp as any).data] : [];
            } else if (Array.isArray(personalResp)) {
                allLeaves = [...personalResp];
            }

            // Process team leaves
            let teamLeaves: any[] = [];
            if (teamResp && !Array.isArray(teamResp) && (teamResp as any).data) {
                teamLeaves = Array.isArray((teamResp as any).data) ? (teamResp as any).data : [];
            } else if (Array.isArray(teamResp)) {
                teamLeaves = teamResp;
            }

            // Combine and remove duplicates
            const combinedLeaves = [...allLeaves, ...teamLeaves];

            const uniqueLeaves = new Map();
            combinedLeaves.forEach(item => {
                const id = item.headerId || item.leaveRequestId;
                if (!uniqueLeaves.has(id)) {
                    uniqueLeaves.set(id, item);
                }
            });

            const resultData = Array.from(uniqueLeaves.values());

            if (resultData) {
                const mappedRows = resultData.map((row: any, index: number) => ({
                    key: row.headerId || row.leaveRequestId || index,
                    headerId: row.headerId || row.leaveRequestId,
                    empNo: row.empNo,
                    empName: row.empName || row.employeeName || row.empNo,
                    leaveTypeId: row.leaveTypeId,
                    leaveTypeName: row.leaveName || row.leaveType?.leaveName || "Unknown",
                    fromDate: row.fromDate,
                    toDate: row.toDate,
                    totalDays: row.numberOfDays || row.totalDays,
                    reason: row.reason,
                    appliedDate: row.createdDateTime || row.appliedDate,
                    status: row.status,
                    approverRemarks: row.approverComments || row.approverRemarks,
                    approvedDate: row.approvedAt || row.approvedDate,
                }));

                setHistory(mappedRows);
            } else {
                setHistory([]);
            }
        } catch (e: any) {
            console.error("Error fetching leave calendar:", e);
            toastService.error(getErrorMessage(e, "Failed to fetch leave calendar"));
            setHistory([]);
        } finally {
            setLoading(false);
        }
    };

    const getStatusColor = (status: string) => {
        switch (status?.toUpperCase()) {
            case "PENDING": return "gold";
            case "APPROVED": return "green";
            case "REJECTED": return "red";
            case "CANCELLED": return "default";
            case "WITHDRAWN": return "orange";
            default: return "blue";
        }
    };

    const handleWithdraw = (record: LeaveHistoryRow) => {
        Modal.confirm({
            title: 'Withdraw Leave Request',
            icon: <ExclamationCircleOutlined />,
            content: (
                <div>
                    <p>Are you sure you want to withdraw this {record.leaveTypeName} request?</p>
                    <div style={{ marginTop: 12, padding: 12, background: '#f5f5f5', borderRadius: 4 }}>
                        <div><strong>From Date:</strong> {dayjs(record.fromDate).format('DD MMM YYYY')}</div>
                        <div><strong>To Date:</strong> {dayjs(record.toDate).format('DD MMM YYYY')}</div>
                        <div><strong>Days:</strong> {record.totalDays}</div>
                        <div><strong>Reason:</strong> {record.reason}</div>
                    </div>
                </div>
            ),
            okText: 'Yes, Withdraw',
            okType: 'danger',
            cancelText: 'Cancel',
            width: 500,
            onOk: async () => {
                try {
                    setLoading(true);
                    const resp = await leaveService.withdrawLeave(record.headerId, empNo);
                    if (resp?.success || resp?.status === "success") {
                        toastService.success(resp?.message || "Leave request withdrawn successfully");
                        await fetchHistory();
                    } else {
                        toastService.error(resp?.message || "Failed to withdraw request");
                    }
                } catch (error: any) {
                    console.error("Error withdrawing leave:", error);
                    toastService.error(getErrorMessage(error, "Failed to withdraw request"));
                } finally {
                    setLoading(false);
                }
            },
        });
    };

    const columns = [
        {
            title: "Employee",
            dataIndex: "empName",
            width: 150,
            render: (text: string, record: LeaveHistoryRow) => (
                <div style={{ fontWeight: record.empNo === empNo ? 'bold' : 'normal' }}>
                    {text} {record.empNo === empNo ? '(You)' : ''}
                </div>
            ),
        },
        {
            title: "Applied Date",
            dataIndex: "appliedDate",
            width: 120,
            render: (date: string) => dayjs(date).format("DD MMM YYYY"),
            sorter: (a: LeaveHistoryRow, b: LeaveHistoryRow) =>
                dayjs(a.appliedDate).valueOf() - dayjs(b.appliedDate).valueOf(),
        },
        {
            title: "Leave Type",
            dataIndex: "leaveTypeName",
            width: 150,
        },
        {
            title: "From Date",
            dataIndex: "fromDate",
            width: 120,
            render: (date: string) => dayjs(date).format("DD MMM YYYY"),
        },
        {
            title: "To Date",
            dataIndex: "toDate",
            width: 120,
            render: (date: string) => dayjs(date).format("DD MMM YYYY"),
        },
        {
            title: "Days",
            dataIndex: "totalDays",
            width: 80,
            render: (days: number) => <Tag color="blue">{days}</Tag>,
        },
        {
            title: "Status",
            dataIndex: "status",
            width: 120,
            render: (status: string) => (
                <Tag color={getStatusColor(status)}>{status?.toUpperCase()}</Tag>
            ),
        },
        {
            title: "Action",
            key: "action",
            width: 120,
            fixed: "right" as const,
            render: (_: any, record: LeaveHistoryRow) => (
                <Flex gap="small">
                    <Tooltip title="View Details">
                        <Button
                            type="text"
                            icon={<EyeOutlined />}
                            onClick={() => {
                                setSelectedRecord(record);
                                setDetailModalOpen(true);
                            }}
                        />
                    </Tooltip>
                    {record.status?.toUpperCase() === "PENDING" && record.empNo === empNo && (
                        <Tooltip title="Withdraw Request">
                            <Button
                                type="text"
                                danger
                                icon={<DeleteOutlined />}
                                onClick={() => handleWithdraw(record)}
                            />
                        </Tooltip>
                    )}
                </Flex>
            ),
        },
    ];

    const getListData = (value: Dayjs) => {
        return history.filter((leave) => {
            const fromDate = dayjs(leave.fromDate);
            const toDate = dayjs(leave.toDate);
            return (value.isAfter(fromDate, 'day') || value.isSame(fromDate, 'day')) &&
                (value.isBefore(toDate, 'day') || value.isSame(toDate, 'day'));
        });
    };

    const dateCellRender = (value: Dayjs) => {
        const listData = getListData(value);

        const getHighlightColor = () => {
            if (listData.length === 0) return 'transparent';

            const hasApproved = listData.some(item => getStatusColor(item.status) === 'green');
            const hasPending = listData.some(item => getStatusColor(item.status) === 'gold');
            const hasRejected = listData.some(item => getStatusColor(item.status) === 'red');

            if (hasApproved) return '#f6ffed';
            if (hasPending) return '#fffbe6';
            if (hasRejected) return '#fff1f0';
            return '#f5f5f5';
        };

        return (
            <div style={{
                backgroundColor: getHighlightColor(),
                padding: '4px',
                borderRadius: '4px',
                minHeight: '60px'
            }}>
                <ul className="events" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
                    {listData.map((item) => (
                        <li key={item.key}>
                            <Badge
                                status={getStatusColor(item.status) === 'gold' ? 'warning' :
                                    getStatusColor(item.status) === 'green' ? 'success' :
                                        getStatusColor(item.status) === 'red' ? 'error' : 'default'}
                                text={`${item.empName.split(' ')[0]}: ${item.leaveTypeName}`}
                                style={{ fontSize: '10px' }}
                                title={`${item.empName} - ${item.leaveTypeName} (${item.status})`}
                            />
                        </li>
                    ))}
                </ul>
            </div>
        );
    };

    const { Title } = Typography;
    const { useBreakpoint } = Grid;
    const screens = useBreakpoint();
    const isMobile = !screens.md;

    return (
        <Flex vertical gap="24px" style={{ padding: "24px", background: '#ffffff', minHeight: '100vh' }}>
            {/* Standardized Header */}
            <Row gutter={[16, 16]} align="middle">
                <Col xs={24}>
                    {isMobile ? (
                        <Flex vertical gap="middle">
                          <Flex justify="space-between" align="center" wrap="wrap" gap="small">
                            <Flex align="center" gap="large">
                              <span
                                onClick={() => navigate(-1)}
                                style={{ cursor: "pointer", color: "black", display: "flex", alignItems: "center", gap: "8px", fontSize: "16px", fontWeight: 500 }}
                              >
                                <ArrowLeftOutlined /> Back
                              </span>
                              <div>
                                                              <Title level={3} style={{ margin: 0 }}>
                                                                  Leave Calendar
                                                              </Title>
                                                              <Breadcrumb
                                                                  style={{ marginTop: 4 }}
                                                                  items={[
                                                                      { title: <HomeOutlined />, onClick: () => navigate("/") },
                                                                      { title: <span style={{ cursor: "pointer" }} onClick={() => navigate("/leave/apply")}>Leave</span> },
                                                                      { title: "Calendar" },
                                                                  ]}
                                                              />
                                                          </div>
                            </Flex>
                            <Flex gap="small" align="center" wrap="wrap">
                                                                <Space>
                                                                    <TableOutlined />
                                                                    <Switch
                                                                        checked={viewMode === "table"}
                                                                        onChange={(checked) => setViewMode(checked ? "table" : "calendar")}
                                                                        checkedChildren="Table"
                                                                        unCheckedChildren="Calendar"
                                                                    />
                                                                    <CalendarOutlined />
                                                                </Space>
                                                                <Button
                                                                    type="primary"
                                                                    icon={<PlusOutlined />}
                                                                    onClick={() => navigate("/leave/apply")}
                                                                >
                                                                    Apply Leave
                                                                </Button>
                                                            </Flex>
                          </Flex>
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
                                    <Title level={2} style={{ margin: 0 }}>
                                        Leave Calendar
                                    </Title>
                                    <Breadcrumb
                                        style={{ marginTop: 4 }}
                                        items={[
                                            { title: <HomeOutlined />, onClick: () => navigate("/") },
                                            { title: <span style={{ cursor: "pointer" }} onClick={() => navigate("/leave/apply")}>Leave</span> },
                                            { title: "Calendar" },
                                        ]}
                                    />
                                </div>
                            </Flex>

                            <Flex gap="middle" align="center">
                                <Space>
                                    <TableOutlined />
                                    <Switch
                                        checked={viewMode === "table"}
                                        onChange={(checked) => setViewMode(checked ? "table" : "calendar")}
                                        checkedChildren="Table"
                                        unCheckedChildren="Calendar"
                                    />
                                    <CalendarOutlined />
                                </Space>
                                <Button
                                    type="primary"
                                    icon={<PlusOutlined />}
                                    onClick={() => navigate("/leave/apply")}
                                    style={{ height: '36px' }}
                                >
                                    Apply Leave
                                </Button>
                            </Flex>
                        </Flex>
                    )}
                </Col>
            </Row>

            {/* Inline Flex Filtration (Follows Approvals Method) */}
            <div style={{ padding: '4px 16px 16px 16px', borderRadius: '12px' }}>
                <div style={{ display: "flex", alignItems: "flex-end", gap: 12, flexWrap: "wrap", marginTop: 12 }}>
                    <div style={{ flex: 1, minWidth: '200px' }}>
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Search</div>
                        <Input
                            prefix={<SearchOutlined style={{ color: '#bfbfbf' }} />}
                            placeholder="Search name, type or status..."
                            value={searchText}
                            onChange={(e) => setSearchText(e.target.value)}
                            allowClear
                            style={{ height: '36px' }}
                        />
                    </div>

                    <div style={{ width: 140 }}>
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Status</div>
                        <Select
                            placeholder="Status"
                            value={statusFilter}
                            onChange={setStatusFilter}
                            allowClear
                            style={{ width: '100%', height: '36px' }}
                            options={[
                                { label: 'Pending', value: 'PENDING' },
                                { label: 'Approved', value: 'APPROVED' },
                                { label: 'Rejected', value: 'REJECTED' },
                                { label: 'Cancelled', value: 'CANCELLED' },
                                { label: 'Withdrawn', value: 'WITHDRAWN' },
                            ]}
                        />
                    </div>

                    <div style={{ width: 140 }}>
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Leave Type</div>
                        <Select
                            placeholder="Type"
                            value={leaveTypeFilter}
                            onChange={setLeaveTypeFilter}
                            allowClear
                            showSearch
                            optionFilterProp="label"
                            style={{ width: '100%', height: '36px' }}
                            options={leaveTypes}
                        />
                    </div>

                    <div style={{ width: 260 }}>
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Date Range</div>
                        <DatePicker.RangePicker
                            value={dateRange}
                            onChange={setDateRange}
                            format="DD MMM YYYY"
                            style={{ width: '100%', height: '36px' }}
                        />
                    </div>

                    <div style={{ display: 'flex', gap: 8 }}>
                        <Button
                            type="primary"
                            icon={<SearchOutlined />}
                            onClick={fetchHistory}
                            style={{ height: '36px' }}
                        >
                            Apply
                        </Button>
                        <Button
                            icon={<ReloadOutlined />}
                            onClick={() => {
                                setSearchText("");
                                setStatusFilter(undefined);
                                setLeaveTypeFilter(undefined);
                                setDateRange(null);
                                fetchHistory();
                            }}
                            style={{ height: '36px' }}
                        >
                            Reset
                        </Button>
                    </div>
                </div>
            </div>

            {/* Main Content Area */}
            <div style={{ background: 'white', border: '1px solid #f0f0f0', borderRadius: '12px', padding: '16px' }}>
                <Spin spinning={loading}>
                    {viewMode === "table" ? (
                        <Table
                            columns={columns}
                            dataSource={history}
                            scroll={{ x: 800 }}
                            pagination={{
                                pageSize: 12,
                                showSizeChanger: true,
                                showTotal: (total) => `Total ${total} records`,
                            }}
                        />
                    ) : (
                        <Calendar
                            cellRender={dateCellRender}
                            onSelect={(date) => {
                                const listData = getListData(date);
                                if (listData.length > 0) {
                                    setSelectedRecord(listData[0]);
                                    setDetailModalOpen(true);
                                }
                            }}
                        />
                    )}
                </Spin>
            </div>

            {/* Detail Modal */}
            <Modal
                title="Leave Details"
                open={detailModalOpen}
                onCancel={() => setDetailModalOpen(false)}
                footer={[
                    <Button key="close" onClick={() => setDetailModalOpen(false)}>
                        Close
                    </Button>,
                ]}
                width={700}
            >
                {selectedRecord && (
                    <Descriptions bordered size="small" column={{ xs: 1, sm: 2 }}>
                        <Descriptions.Item label="Employee" span={2}>
                            <strong>{selectedRecord.empName}</strong> {selectedRecord.empNo === empNo ? <Tag color="blue" style={{ marginLeft: 8 }}>You</Tag> : ''}
                        </Descriptions.Item>
                        <Descriptions.Item label="Leave Type">{selectedRecord.leaveTypeName}</Descriptions.Item>
                        <Descriptions.Item label="Status">
                            <Tag color={getStatusColor(selectedRecord.status)}>{selectedRecord.status?.toUpperCase()}</Tag>
                        </Descriptions.Item>
                        <Descriptions.Item label="From Date">{dayjs(selectedRecord.fromDate).format("DD MMM YYYY")}</Descriptions.Item>
                        <Descriptions.Item label="To Date">{dayjs(selectedRecord.toDate).format("DD MMM YYYY")}</Descriptions.Item>
                        <Descriptions.Item label="Total Days"><Tag>{selectedRecord.totalDays}</Tag></Descriptions.Item>
                        <Descriptions.Item label="Applied On">{dayjs(selectedRecord.appliedDate).format("DD MMM YYYY")}</Descriptions.Item>
                        <Descriptions.Item label="Reason" span={2}>
                            {selectedRecord.reason}
                        </Descriptions.Item>
                        {selectedRecord.approvedDate && (
                            <Descriptions.Item label="Approved On">{dayjs(selectedRecord.approvedDate).format("DD MMM YYYY")}</Descriptions.Item>
                        )}
                        {selectedRecord.approverRemarks && (
                            <Descriptions.Item label="Approver Remarks" span={2}>
                                {selectedRecord.approverRemarks}
                            </Descriptions.Item>
                        )}
                    </Descriptions>
                )}
            </Modal>
        </Flex>
    );
};

export default LeaveCalendar;

import React, { useEffect, useState } from "react";
import {
    Table,
    Button,
    Tag,
    Flex,
    Input,
    App,
    Spin,
    Select,
    DatePicker,
    Space,
    Modal,
    Row,
    Col,
    Card,
    Typography,
    Tooltip
} from "antd";
import {
    SearchOutlined,
    ReloadOutlined,
    EyeOutlined,
    DeleteOutlined,
    ExclamationCircleOutlined,
    FilterOutlined
} from "@ant-design/icons";
import { useSearchParams } from "react-router-dom";
import { overtimeService } from "../../../services/api.services";
import dayjs from "dayjs";
import ViewOvertimeModal from "../Dialog/ViewOvertimeModal";
import "./OvertimeHistory.css";
import toastService from "../../../utils/toastService";

interface OvertimeRecord {
    overtimeId: number;
    empNo: string;
    empName: string;
    branchId: number;
    branchName: string;
    overtimeDate: string;
    otStartTime: string;
    otEndTime: string;
    otMinutes: number;
    otHoursFormatted: string;
    otRateMultiplier: number;
    approverEmpNo: string | null;
    approverName: string | null;
    approvedAt: string | null;
    status: "PENDING" | "APPROVED" | "REJECTED" | "WITHDRAWN";
    reason: string | null;
    comments: string | null;
    approverRemarks?: string | null;
    createdDateTime?: string;
    updatedDateTime?: string;
}
interface OvertimeHistoryProps {
    viewType?: "table" | "card";
    setViewType?: (val: "table" | "card") => void;
}

const OvertimeHistory: React.FC<OvertimeHistoryProps> = ({ viewType = "table", setViewType }) => {
    const [searchText, setSearchText] = useState("");
    const [loading, setLoading] = useState(false);
    const [historyData, setHistoryData] = useState<OvertimeRecord[]>([]);
    const [selectedRecord, setSelectedRecord] = useState<OvertimeRecord | null>(null);
    const [viewModalOpen, setViewModalOpen] = useState(false);

    // Filter states
    const [statusFilter, setStatusFilter] = useState<string | undefined>(undefined);
    const [dateRange, setDateRange] = useState<[dayjs.Dayjs | null, dayjs.Dayjs | null] | null>(null);

    // Pagination
    const [pagination, setPagination] = useState({
        current: 1,
        pageSize: 10,
        total: 0,
    });

    const [searchParams, setSearchParams] = useSearchParams();

    const getStatusColor = (status: string) => {
        switch (status?.toUpperCase()) {
            case "PENDING":
                return "gold";
            case "APPROVED":
                return "green";
            case "REJECTED":
                return "red";
            case "WITHDRAWN":
                return "orange";
            default:
                return "blue";
        }
    };

    const getCurrentUser = () => {
        const userStr = localStorage.getItem("user");
        if (userStr) {
            try {
                const user = JSON.parse(userStr);
                const empNo = user.empNo || user.employeeNo;
                return { empNo };
            } catch (e) {
                return null;
            }
        }
        return null;
    };
    const currentUser = getCurrentUser();

    useEffect(() => {
        fetchData();
    }, [pagination.current, pagination.pageSize, searchParams]);

    const fetchData = async (
        page: number = pagination.current,
        size: number = pagination.pageSize,
        search: string = searchText,
        status: string | undefined = statusFilter,
        dateRangeFilter: [dayjs.Dayjs | null, dayjs.Dayjs | null] | null = dateRange
    ) => {
        if (!currentUser?.empNo) return;

        setLoading(true);
        try {
            const historyResponse = await overtimeService.getEmployeeOvertimeHistory(currentUser.empNo);
            let historyList = historyResponse.data || [];

            // Apply search filter
            if (search) {
                const lowerSearch = search.toLowerCase();
                historyList = historyList.filter((item: OvertimeRecord) =>
                    item.empName?.toLowerCase().includes(lowerSearch) ||
                    item.empNo?.toLowerCase().includes(lowerSearch) ||
                    item.comments?.toLowerCase().includes(lowerSearch)
                );
            }

            // Apply status filter
            if (status) {
                historyList = historyList.filter((item: OvertimeRecord) =>
                    item.status === status
                );
            }

            // Apply date range filter
            if (dateRangeFilter && dateRangeFilter[0] && dateRangeFilter[1]) {
                historyList = historyList.filter((item: OvertimeRecord) => {
                    const itemDate = dayjs(item.overtimeDate);
                    return itemDate.isAfter(dateRangeFilter[0]!.subtract(1, 'day')) &&
                        itemDate.isBefore(dateRangeFilter[1]!.add(1, 'day'));
                });
            }

            const startIndex = (page - 1) * size;
            const endIndex = startIndex + size;
            const paginatedHistory = historyList.slice(startIndex, endIndex);

            setHistoryData(paginatedHistory);
            setPagination({
                current: page,
                pageSize: size,
                total: historyList.length,
            });
        } catch (error: any) {
            toastService.error(error.message || "Failed to fetch data");
        } finally {
            setLoading(false);
        }
    };

    const handleSearch = () => fetchData(1, pagination.pageSize, searchText.trim(), statusFilter, dateRange);

    const handleReset = () => {
        setSearchText("");
        setStatusFilter(undefined);
        setDateRange(null);
        fetchData(1, pagination.pageSize, "", undefined, null);
    };

    const handleWithdraw = async (record: OvertimeRecord) => {
        if (!currentUser?.empNo) return;
        Modal.confirm({
            title: "Withdraw Overtime Request",
            icon: <ExclamationCircleOutlined />,
            content: (
                <div>
                    <p>Are you sure you want to withdraw this overtime request?</p>
                    <div style={{ marginTop: 12, padding: 12, background: '#f5f5f5', borderRadius: 4 }}>
                        <div><strong>Date:</strong> {dayjs(record.overtimeDate).format('DD MMM YYYY')}</div>
                        <div><strong>Time:</strong> {record.otStartTime} to {record.otEndTime}</div>
                        <div><strong>Duration:</strong> {record.otHoursFormatted}</div>
                    </div>
                </div>
            ),
            okText: "Yes, Withdraw",
            okType: "danger",
            onOk: async () => {
                try {
                    const response = await overtimeService.withdrawOvertime(record.overtimeId, currentUser.empNo);
                    if (response.status === "success" || response.success) {
                        toastService.success("Overtime withdrawn successfully");
                        fetchData();
                    }
                } catch (error: any) {
                    toastService.error(error?.message || "Failed to withdraw request");
                }
            },
        });
    };

    const columns = [
        {
            title: "Date",
            dataIndex: "overtimeDate",
            width: 120,
            render: (date: string) => dayjs(date).format("DD MMM YYYY"),
        },
        {
            title: "From Time",
            dataIndex: "otStartTime",
            width: 100,
        },
        {
            title: "To Time",
            dataIndex: "otEndTime",
            width: 100,
        },
        {
            title: "Duration",
            dataIndex: "otHoursFormatted",
            width: 100,
            render: (duration: string) => <Tag color="blue">{duration || "0:00"}</Tag>,
        },
        {
            title: "Status",
            dataIndex: "status",
            width: 120,
            render: (status: string) => {
        const color = getStatusColor(status);
        return <Tag color={color}>{status?.toUpperCase()}</Tag>;
            }
        },
        {
            title: "Action",
            key: "action",
            width: 180,
            fixed: "right" as const,
            render: (_: any, record: OvertimeRecord) => {
                const isPending = record.status?.toUpperCase() === "PENDING";
                return (
                    <Flex gap="small">
                        <Button
                            type="link"
                            size="small"
                            icon={<EyeOutlined />}
                            onClick={() => {
                                setSelectedRecord(record);
                                setViewModalOpen(true);
                            }}
                        >
                            View
                        </Button>
                        {isPending && (
                            <Button
                                type="link"
                                size="small"
                                danger
                                icon={<DeleteOutlined />}
                                onClick={() => handleWithdraw(record)}
                            >
                                Withdraw
                            </Button>
                        )}

                    </Flex>
                );
            }
        }
    ];

    return (
        <div className="overtime-history-tab-content">
            {/* Filters Section */}
            <Flex gap="small" align="center" justify="space-between" style={{ marginBottom: 16 }}>
                <Flex gap="small" align="center">
                    <FilterOutlined style={{ 
                        color: '#1890ff', 
                        fontSize: '18px',
                        cursor: 'pointer',
                        transition: 'all 0.3s ease'
                    }} />
                    <Select
                        placeholder="Filter by Status"
                        value={statusFilter}
                        onChange={(value) => setStatusFilter(value)}
                        allowClear
                        style={{ width: 200 }}
                        options={[
                            { label: 'Pending', value: 'PENDING' },
                            { label: 'Approved', value: 'APPROVED' },
                            { label: 'Rejected', value: 'REJECTED' },
                            { label: 'Withdrawn', value: 'WITHDRAWN' },
                        ]}
                    />
                    <DatePicker.RangePicker
                        value={dateRange}
                        onChange={(dates) => setDateRange(dates)}
                        format="DD MMM YYYY"
                        placeholder={['From Date', 'To Date']}
                        style={{ width: 300 }}
                    />
                    <Button type="primary" icon={<SearchOutlined />} onClick={handleSearch}>
                        Apply
                    </Button>
                    <Button icon={<ReloadOutlined />} onClick={handleReset}>
                        Reset
                    </Button>
                </Flex>
            </Flex>
            {/* Table / Card View */}
            {loading ? (
                <div style={{ padding: 40, textAlign: 'center' }}>
                    <Spin size="large" />
                </div>
            ) : viewType === "table" ? (
                <Table
                    rowKey="overtimeId"
                    columns={columns}
                    dataSource={historyData}
                    bordered
                    pagination={{
                        current: pagination.current,
                        pageSize: pagination.pageSize,
                        total: pagination.total,
                        showSizeChanger: true,
                        onChange: (page, size) => setPagination(prev => ({ ...prev, current: page, pageSize: size })),
                    }}
                    scroll={{ x: "max-content" }}
                />
            ) : (
                <Row gutter={[16, 16]}>
                    {historyData.length === 0 ? (
                        <Col span={24}>
                            <Flex justify="center" align="center" style={{ padding: 60, background: "#fafafa", borderRadius: 8, border: "1px dashed #d9d9d9" }}>
                                <Typography.Text type="secondary">No records found matching your filters</Typography.Text>
                            </Flex>
                        </Col>
                    ) : (
                        historyData.map(record => (
                            <Col xs={24} sm={12} md={8} lg={8} xl={6} key={record.overtimeId}>
                                <Card
                                    hoverable
                                    style={{ borderRadius: 12, border: "1px solid #f0f0f0", boxShadow: "0 2px 8px rgba(0,0,0,0.04)" }}
                                    title={<span style={{ fontSize: 13, fontWeight: 700 }}>Overtime</span>}
                                    extra={<Tag color={getStatusColor(record.status)} style={{ margin: 0 }}>{record.status?.toUpperCase()}</Tag>}
                                    actions={[
                                        <Tooltip title="View Details" key="view">
                                            <Button 
                                                type="text" 
                                                icon={<EyeOutlined />} 
                                                onClick={() => {
                                                    setSelectedRecord(record);
                                                    setViewModalOpen(true);
                                                }} 
                                            />
                                        </Tooltip>,
                                        record.status?.toUpperCase() === 'PENDING' ? (
                                            <Tooltip title="Withdraw Request" key="withdraw">
                                                <Button 
                                                    type="text" 
                                                    danger 
                                                    icon={<DeleteOutlined />} 
                                                    onClick={() => handleWithdraw(record)} 
                                                />
                                            </Tooltip>
                                        ) : null
                                    ].filter(Boolean)}
                                >
                                    <div style={{ marginBottom: 4, display: 'flex', justifyContent: 'space-between' }}>
                                        <span style={{ color: "#8c8c8c", fontSize: 12 }}>Date</span>
                                        <span style={{ fontSize: 12, fontWeight: 500 }}>{dayjs(record.overtimeDate).format("DD MMM YYYY")}</span>
                                    </div>
                                    <div style={{ marginBottom: 4, display: 'flex', justifyContent: 'space-between' }}>
                                        <span style={{ color: "#8c8c8c", fontSize: 12 }}>Time</span>
                                        <span style={{ fontSize: 12, fontWeight: 500 }}>{record.otStartTime} - {record.otEndTime}</span>
                                    </div>
                                    <div style={{ marginBottom: 12, display: 'flex', justifyContent: 'space-between' }}>
                                        <span style={{ color: "#8c8c8c", fontSize: 12 }}>Duration</span>
                                        <Tag color="blue" style={{ margin: 0 }}>{record.otHoursFormatted}</Tag>
                                    </div>
                                    {record.reason && (
                                        <div style={{
                                            color: '#8c8c8c',
                                            fontStyle: 'italic',
                                            whiteSpace: 'nowrap',
                                            overflow: 'hidden',
                                            textOverflow: 'ellipsis',
                                            fontSize: 12,
                                            marginTop: 8,
                                            paddingTop: 8,
                                            borderTop: '1px dashed #f0f0f0'
                                        }}>
                                            "{record.reason}"
                                        </div>
                                    )}
                                </Card>
                            </Col>
                        ))
                    )}
                </Row>
            )}

            <ViewOvertimeModal
                open={viewModalOpen}
                record={selectedRecord}
                mode="VIEW"
                onCancel={() => setViewModalOpen(false)}
                onRefresh={fetchData}
            />
        </div>
    );
};

export default OvertimeHistory;

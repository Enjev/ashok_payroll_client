import React, { useEffect, useState } from "react";

import {
  EyeOutlined,
  ReloadOutlined,
  DeleteOutlined,
  ExclamationCircleOutlined,
  FilterOutlined,
  SearchOutlined,
} from "@ant-design/icons";
import {
  Breadcrumb,
  Button,
  Card,
  Col,
  Grid,
  Row,
  Spin,
  Table,
  Tag,
  Typography,
  Modal,
  Descriptions,
  DatePicker,
  App,
  Select,
  Flex,
  Tooltip,
} from "antd";
import dayjs from "dayjs";
import toastService from "../../../utils/toastService";
import { permissionService } from "../../../services/api.services";
import "./PermissionHistory.css";

const { Title } = Typography;
const { RangePicker } = DatePicker;
const { useBreakpoint } = Grid;

interface PermissionHistoryRow {
  key: number;
  permId: number;
  empNo: string;
  permType: string;
  permDate: string;
  fromTime: string;
  toTime: string;
  durationMinutes: number;
  durationFormatted: string;
  reason: string;
  status: string;
  approverRemarks?: string;
}
interface PermissionHistoryProps {
  viewType?: "table" | "card";
  setViewType?: (val: "table" | "card") => void;
}

const PermissionHistory: React.FC<PermissionHistoryProps> = ({ viewType = "table", setViewType }) => {
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  const { modal } = App.useApp();

  const [history, setHistory] = useState<PermissionHistoryRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [empNo, setEmpNo] = useState<string>("");
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState<PermissionHistoryRow | null>(null);

  // Filter states - temporary states for UI controls
  const [tempStatusFilter, setTempStatusFilter] = useState<string | undefined>(undefined);
  const [tempPermTypeFilter, setTempPermTypeFilter] = useState<string | undefined>(undefined);
  const [tempDateRange, setTempDateRange] = useState<[dayjs.Dayjs | null, dayjs.Dayjs | null] | null>(null);
  
  // Applied filter states
  const [statusFilter, setStatusFilter] = useState<string | undefined>(undefined);
  const [permTypeFilter, setPermTypeFilter] = useState<string | undefined>(undefined);
  const [dateRange, setDateRange] = useState<[dayjs.Dayjs | null, dayjs.Dayjs | null] | null>(null);
  const [filteredHistory, setFilteredHistory] = useState<PermissionHistoryRow[]>([]);
  const [permTypes, setPermTypes] = useState<{ label: string, value: string }[]>([]);

  useEffect(() => {
    const userData = localStorage.getItem("user");
    if (userData) {
      const user = JSON.parse(userData);
      setEmpNo(user.empNo || user.username);
    }
  }, []);

  useEffect(() => {
    if (empNo) {
      fetchHistory();
    }
  }, [empNo]);

  useEffect(() => {
    let filtered = [...history];

    // Apply status filter
    if (statusFilter) {
      filtered = filtered.filter((item) => item.status.toUpperCase() === statusFilter);
    }

    // Apply permission type filter
    if (permTypeFilter) {
      filtered = filtered.filter((item) => item.permType === permTypeFilter);
    }

    // Apply date range filter
    if (dateRange && dateRange[0] && dateRange[1]) {
      filtered = filtered.filter((item) => {
        const itemDate = dayjs(item.permDate);
        return itemDate.isAfter(dateRange[0]!.subtract(1, 'day')) &&
          itemDate.isBefore(dateRange[1]!.add(1, 'day'));
      });
    }

    setFilteredHistory(filtered);
  }, [history, statusFilter, permTypeFilter, dateRange]);

  const fetchHistory = async () => {
    if (!empNo) return;

    setLoading(true);
    try {
      const resp = await permissionService.getPermissionHistory(empNo);

      let resultData: PermissionHistoryRow[] = [];
      if (resp && Array.isArray(resp.data)) {
        resultData = resp.data;
      } else if (Array.isArray(resp)) {
        resultData = resp;
      }

      if (resultData) {
        const mappedRows = resultData.map((row: any, index: number) => ({
          key: row.permId || index,
          permId: row.permId,
          empNo: row.empNo,
          permType: row.reqType || row.permType,
          permDate: row.permDate,
          fromTime: row.fromTime,
          toTime: row.toTime,
          durationMinutes: row.durationMins || row.durationMinutes,
          durationFormatted: row.durationFormatted || `${Math.floor((row.durationMins || row.durationMinutes) / 60)}:${((row.durationMins || row.durationMinutes) % 60).toString().padStart(2, '0')}`,
          reason: row.reason,
          status: row.status,
          approverRemarks: row.approverRemarks,
        }));

        setHistory(mappedRows);

        // Set standard permission types with on-duty option
        setPermTypes([
          { label: 'Permission', value: 'PERMISSION' },
          { label: 'On Duty', value: 'ON DUTY' },
        ]);
      } else {
        toastService.error(resp?.message || "Failed to fetch history");
        setHistory([]);
      }
    } catch (e: any) {
      toastService.error(e.message || "Failed to fetch history");
      setHistory([]);
    } finally {
      setLoading(false);
    }
  };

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

  const applyFilters = () => {
    setStatusFilter(tempStatusFilter);
    setPermTypeFilter(tempPermTypeFilter);
    setDateRange(tempDateRange);
  };

  const handleResetFilters = () => {
    setTempStatusFilter(undefined);
    setTempPermTypeFilter(undefined);
    setTempDateRange(null);
    setStatusFilter(undefined);
    setPermTypeFilter(undefined);
    setDateRange(null);
    fetchHistory();
  };

  const handleViewDetails = (record: PermissionHistoryRow) => {
    setSelectedRecord(record);
    setDetailModalOpen(true);
  };

  const handleWithdraw = (record: PermissionHistoryRow) => {
    if (!empNo) {
      toastService.error("Employee number not found. Please refresh the page.");
      return;
    }

    modal.confirm({
      title: 'Withdraw Permission Request',
      icon: <ExclamationCircleOutlined />,
      content: (
        <div>
          <p>Are you sure you want to withdraw this {record.permType} request?</p>
          <div style={{ marginTop: 12, padding: 12, background: '#f5f5f5', borderRadius: 4 }}>
            <div><strong>Date:</strong> {dayjs(record.permDate).format('DD MMM YYYY')}</div>
            <div><strong>Time:</strong> {record.fromTime} to {record.toTime}</div>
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
          const resp = await permissionService.withdrawPermission(record.permId, empNo);

          if (resp?.success || resp?.status === "success") {
            toastService.success(resp?.message || "Permission request withdrawn successfully");
            await fetchHistory(); // Refresh the list
          } else {
            toastService.error(resp?.message || "Failed to withdraw request");
          }
        } catch (error: any) {
          toastService.error(error.message || error || "Failed to withdraw request");
        } finally {
          setLoading(false);
        }
      },
    });
  };

  const columns = [
    {
      title: "Date",
      dataIndex: "permDate",
      width: 120,
      render: (date: string) => dayjs(date).format("DD MMM YYYY"),
    },
    {
      title: "Type",
      dataIndex: "permType",
      width: 120,
      render: (type: string) => (
        <Tag color={type === "PERMISSION" ? "blue" : "cyan"}>{type}</Tag>
      ),
    },
    {
      title: "From Time",
      dataIndex: "fromTime",
      width: 100,
    },
    {
      title: "To Time",
      dataIndex: "toTime",
      width: 100,
    },
    {
      title: "Duration",
      dataIndex: "durationFormatted",
      width: 100,
      render: (duration: string) => <Tag>{duration || "0:00"}</Tag>,
    },
    {
      title: "Reason",
      dataIndex: "reason",
      width: 200,
      ellipsis: true,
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
      width: 180,
      fixed: "right" as const,
      render: (_: any, record: PermissionHistoryRow) => {
        const isPending = record.status?.toUpperCase() === "PENDING";

        return (
          <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
            <Button
              type="link"
              size="small"
              icon={<EyeOutlined />}
              onClick={() => handleViewDetails(record)}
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
          </div>
        );
      },
    },
  ];

  return (
    <div className="permission-history-tab-content" style={{ padding: '16px 24px 24px 8px', background: "#ffffff" }}>
      {/* Filters Section */}
      <Flex gap="small" align="center" justify="space-between" style={{ marginBottom: 16 }}>
      <Flex gap={16} align="center" wrap="wrap">
          <FilterOutlined style={{ 
            color: '#1890ff', 
            fontSize: '18px',
            cursor: 'pointer',
            transition: 'all 0.3s ease'
          }} />
          <Select
            placeholder="Filter by Status"
            value={tempStatusFilter}
            onChange={(value) => setTempStatusFilter(value)}
            allowClear
            style={{ width: 180 }}
            options={[
              { label: 'Pending', value: 'PENDING' },
              { label: 'Approved', value: 'APPROVED' },
              { label: 'Rejected', value: 'REJECTED' },
              { label: 'Withdrawn', value: 'WITHDRAWN' },
            ]}
          />
          <Select
            placeholder="Filter by Type"
            value={tempPermTypeFilter}
            onChange={(value) => setTempPermTypeFilter(value)}
            allowClear
            style={{ width: 180 }}
            options={permTypes}
          />
          <DatePicker.RangePicker
            value={tempDateRange}
            onChange={(dates) => setTempDateRange(dates)}
            format="DD MMM YYYY"
            placeholder={['From Date', 'To Date']}
            style={{ width: 280 }}
          />
          <Button
            type="primary"
            icon={<SearchOutlined />}
            onClick={applyFilters}
          >
            Apply
          </Button>
          <Button
            icon={<ReloadOutlined />}
            onClick={handleResetFilters}
          >
            Reset
          </Button>
        </Flex>
      </Flex>

      {/* Table / Card View */}
      {loading ? (
        <div className="permission-history-loading-container">
          <Spin size="large" />
        </div>
      ) : viewType === "table" ? (
        <Table
          rowKey="key"
          columns={columns}
          dataSource={filteredHistory}
          bordered
          pagination={{ pageSize: 10 }}
          scroll={{ x: "max-content" }}
        />
      ) : (
        <Row gutter={[16, 16]}>
          {filteredHistory.length === 0 ? (
            <Col span={24}>
              <Flex justify="center" align="center" style={{ padding: 60, background: "#fafafa", borderRadius: 8, border: "1px dashed #d9d9d9" }}>
                <Typography.Text type="secondary">No records found matching your filters</Typography.Text>
              </Flex>
            </Col>
          ) : (
            filteredHistory.map(record => (
              <Col xs={24} sm={12} md={8} lg={8} xl={6} key={record.key}>
                <Card
                  hoverable
                  style={{ borderRadius: 12, border: "1px solid #f0f0f0", boxShadow: "0 2px 8px rgba(0,0,0,0.04)" }}
                  title={<span style={{ fontSize: 13, fontWeight: 700 }}>{record.permType}</span>}
                  extra={<Tag color={getStatusColor(record.status)} style={{ margin: 0 }}>{record.status?.toUpperCase()}</Tag>}
                  actions={[
                    <Tooltip title="View Details" key="view"><Button type="text" icon={<EyeOutlined />} onClick={() => handleViewDetails(record)} /></Tooltip>,
                    record.status?.toUpperCase() === 'PENDING' ? (
                      <Tooltip title="Withdraw Request" key="withdraw"><Button type="text" danger icon={<DeleteOutlined />} onClick={() => handleWithdraw(record)} /></Tooltip>
                    ) : null
                  ].filter(Boolean)}
                >
                  <div style={{ marginBottom: 4, display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: "#8c8c8c", fontSize: 12 }}>Date</span>
                    <span style={{ fontSize: 12, fontWeight: 500 }}>{dayjs(record.permDate).format("DD MMM YYYY")}</span>
                  </div>
                  <div style={{ marginBottom: 4, display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: "#8c8c8c", fontSize: 12 }}>Time</span>
                    <span style={{ fontSize: 12, fontWeight: 500 }}>{record.fromTime} - {record.toTime}</span>
                  </div>
                  <div style={{ marginBottom: 12, display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: "#8c8c8c", fontSize: 12 }}>Duration</span>
                    <Tag color="blue" style={{ margin: 0 }}>{record.durationFormatted}</Tag>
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

      {/* Detail Modal */}
      <Modal
        title="Permission/On-Duty Details"
        open={detailModalOpen}
        onCancel={() => setDetailModalOpen(false)}
        footer={[
          <Button key="close" onClick={() => setDetailModalOpen(false)}>
            Close
          </Button>,
        ]}
        width={600}
      >
        {selectedRecord && (
          <Descriptions column={1} bordered>
            <Descriptions.Item label="Type">
              <Tag color={selectedRecord.permType === "PERMISSION" ? "blue" : "cyan"}>
                {selectedRecord.permType}
              </Tag>
            </Descriptions.Item>
            <Descriptions.Item label="Date">
              {dayjs(selectedRecord.permDate).format("DD MMM YYYY")}
            </Descriptions.Item>
            <Descriptions.Item label="From Time">{selectedRecord.fromTime}</Descriptions.Item>
            <Descriptions.Item label="To Time">{selectedRecord.toTime}</Descriptions.Item>
            <Descriptions.Item label="Duration">
              {selectedRecord.durationFormatted || `${Math.floor(selectedRecord.durationMinutes / 60)}h ${selectedRecord.durationMinutes % 60}m`}
            </Descriptions.Item>
            <Descriptions.Item label="Reason">{selectedRecord.reason}</Descriptions.Item>
            <Descriptions.Item label="Status">
              <Tag color={getStatusColor(selectedRecord.status)}>
                {selectedRecord.status?.toUpperCase()}
              </Tag>
            </Descriptions.Item>
            {selectedRecord.approverRemarks && (
              <Descriptions.Item label="Approver Remarks">
                {selectedRecord.approverRemarks}
              </Descriptions.Item>
            )}
          </Descriptions>
        )}
      </Modal>
    </div>
  );
};

export default PermissionHistory;

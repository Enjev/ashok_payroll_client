import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeftOutlined,
  HomeOutlined,
  EyeOutlined,
  ReloadOutlined,
  PlusOutlined,
  DeleteOutlined,
  ExclamationCircleOutlined,
  FilterOutlined,
  SearchOutlined,
  TableOutlined,
  AppstoreOutlined,
  WalletOutlined,
} from "@ant-design/icons";
import { App } from "antd";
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
  Select,
  DatePicker,
  Flex,
  Input,
  Tooltip,
  Space,
  Switch,
  Pagination,
} from "antd";
import dayjs from "dayjs";
import toastService from "../../../../utils/toastService";
import { leaveService } from "../../../../services/api.services";
import "./LeaveHistoryTable.css";
import { getErrorMessage } from '../../../../utils/errorMessage';

const { Title } = Typography;
const { useBreakpoint } = Grid;

interface LeaveHistoryRow {
  key: number;
  headerId: number;
  empNo: string;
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

interface LeaveHistoryTableProps {
  viewType: "table" | "card";
  setViewType: (type: "table" | "card") => void;
}

const LeaveHistoryTable: React.FC<LeaveHistoryTableProps> = ({ viewType, setViewType }) => {
  const navigate = useNavigate();
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  const { modal } = App.useApp();

  // Filter states
  const [filters, setFilters] = useState({
    status: undefined as string | undefined,
    leaveType: undefined as any,
    dateRange: null as [dayjs.Dayjs | null, dayjs.Dayjs | null] | null,
    search: ""
  });

  const [history, setHistory] = useState<LeaveHistoryRow[]>([]);
  const [pagination, setPagination] = useState({ current: 1, pageSize: 10, total: 0 });
  const [loading, setLoading] = useState(false);
  const [empNo, setEmpNo] = useState<string>("");
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState<LeaveHistoryRow | null>(null);
  const [leaveTypes, setLeaveTypes] = useState<{ label: string, value: any }[]>([]);

  useEffect(() => {
    const userData = localStorage.getItem("user");
    if (userData) {
      const user = JSON.parse(userData);
      const en = user.empNo || user.username;
      setEmpNo(en);
      fetchHistory(en, filters);
      fetchLeaveTypes();
    }
  }, []);

  const fetchLeaveTypes = async () => {
    try {
      const resp = await leaveService.getActiveLeaveTypes();
      const data = resp?.data || resp || [];
      if (Array.isArray(data)) {
        const options = data.map((lt: any) => ({
          label: lt.leaveName,
          value: lt.leaveTypeId || lt.id,
        }));
        setLeaveTypes(options);
      }
    } catch (error: any) {
      console.error("Error fetching leave types:", error);
      toastService.error("Failed to load leave types filter");
    }
  };

  const handleApplyFilters = () => {
    fetchHistory(empNo, filters, 1);
  };

  const handleResetFilters = () => {
    const reset = {
      status: undefined,
      leaveType: undefined,
      dateRange: [dayjs().startOf('month'), dayjs().endOf('month')] as [dayjs.Dayjs | null, dayjs.Dayjs | null] | null,
      search: ""
    };
    setFilters(reset);
    fetchHistory(empNo, reset, 1);
  };

  const fetchHistory = async (targetEmpNo: string, filterObj: any, page: number = 1, size: number = pagination.pageSize) => {
    if (!targetEmpNo) return;

    setLoading(true);
    try {
      // server-side paging (the API default is 20 rows when no size is sent)
      const params: any = { page: page - 1, size };
      if (filterObj.status) params.status = filterObj.status;
      if (filterObj.leaveType) params.leaveTypeId = filterObj.leaveType;
      if (filterObj.dateRange && filterObj.dateRange[0] && filterObj.dateRange[1]) {
        params.startDate = filterObj.dateRange[0].format("YYYY-MM-DD");
        params.endDate = filterObj.dateRange[1].format("YYYY-MM-DD");
      }

      const resp = await leaveService.getLeaveHistory(targetEmpNo, params);

      let resultData: any[] = [];
      let totalCount = 0;
      if (resp && resp.data) {
        if (Array.isArray(resp.data)) {
          resultData = resp.data;
          totalCount = resultData.length;
        } else if (resp.data.content && Array.isArray(resp.data.content)) {
          resultData = resp.data.content;
          totalCount = resp.data.totalElements ?? resultData.length;
        }
      } else if (Array.isArray(resp)) {
        resultData = resp;
      }

      const mappedRows = resultData.map((row: any, index: number) => ({
        key: row.leaveRequestId || row.headerId || index,
        headerId: row.leaveRequestId || row.headerId,
        empNo: row.empNo,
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
      setPagination({ current: page, pageSize: size, total: totalCount });
    } catch (e: any) {
      console.error("Error fetching leave history:", e);
      toastService.error(getErrorMessage(e, "Failed to fetch leave history"));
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

  const handleViewDetails = (record: LeaveHistoryRow) => {
    setSelectedRecord(record);
    setDetailModalOpen(true);
  };

  const handleWithdraw = (record: LeaveHistoryRow) => {
    if (!empNo) {
      toastService.error("Employee number not found. Please refresh the page.");
      return;
    }

    modal.confirm({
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
            await fetchHistory(empNo, filters, pagination.current);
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
      title: "Applied Date",
      dataIndex: "appliedDate",
      width: 120,
      render: (date: string) => dayjs(date).format("DD MMM YYYY"),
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
      width: 150,
      fixed: "right" as const,
      render: (_: any, record: LeaveHistoryRow) => (
        <>
          <Button
            type="text"
            icon={<EyeOutlined />}
            onClick={() => handleViewDetails(record)}
          >
            View
          </Button>
          {record.status?.toUpperCase() === "PENDING" && (
            <Button
              type="text"
              danger
              icon={<DeleteOutlined />}
              onClick={() => handleWithdraw(record)}
            >
              Withdraw
            </Button>
          )}
        </>
      ),
    },
  ];

  return (
    <div
      className="leave-history-tab-content"
      style={{
        padding: isMobile ? "12px" : "16px 0 24px 0",
        background: "#ffffff",
        maxWidth: '100%',
        overflow: 'hidden'
      }}
    >
      {/* Filters Section */}
      <Flex gap="small" align="center" justify="space-between" wrap="wrap" style={{ marginBottom: 16 }}>
        <Flex gap="small" align="center" wrap="wrap">
          <FilterOutlined style={{
            color: '#1890ff',
            fontSize: '18px',
            cursor: 'pointer',
            transition: 'all 0.3s ease'
          }} />
          <Select
            placeholder="Filter by Status"
            value={filters.status}
            onChange={(value) => setFilters(prev => ({ ...prev, status: value }))}
            allowClear
            style={{ width: 200 }}
            options={[
              { label: 'Pending', value: 'PENDING' },
              { label: 'Approved', value: 'APPROVED' },
              { label: 'Rejected', value: 'REJECTED' },
              { label: 'Withdrawn', value: 'WITHDRAWN' },
            ]}
          />
          <Select
            placeholder="Filter by Leave Type"
            value={filters.leaveType}
            onChange={(value) => setFilters(prev => ({ ...prev, leaveType: value }))}
            allowClear
            style={{ width: 200 }}
            options={leaveTypes}
          />
          <DatePicker.RangePicker
            value={filters.dateRange}
            onChange={(dates) => setFilters(prev => ({ ...prev, dateRange: dates }))}
            format="DD MMM YYYY"
            placeholder={['From Date', 'To Date']}
            style={{ width: 300 }}
          />
          <Button
            type="primary"
            className="apply-btn"
            icon={<SearchOutlined />}
            onClick={handleApplyFilters}
            style={{ height: '32px', padding: isMobile ? 0 : undefined }}
          >
            {!isMobile && "Apply"}
          </Button>
          <Button
            className="reset-btn"
            icon={<ReloadOutlined />}
            onClick={handleResetFilters}
            style={{ height: '32px', padding: isMobile ? 0 : undefined }}
          >
            {!isMobile && "Reset"}
          </Button>
        </Flex>
        <Button 
          type="primary" 
          icon={<WalletOutlined />} 
          onClick={() => navigate("/leave/balances")}
          style={{ height: '32px', padding: isMobile ? 0 : undefined }}
        >
          {!isMobile && "View Leave Balance"}
        </Button>
      </Flex>


      {/* Main Content Area */}
      {loading ? (
        <div className="leave-history-loading-container" style={{ padding: 40, textAlign: 'center' }}>
          <Spin size="large" />
        </div>
      ) : viewType === "table" ? (
        <Table
          rowKey="key"
          columns={columns}
          dataSource={history}
          bordered
          pagination={{
            current: pagination.current,
            pageSize: pagination.pageSize,
            total: pagination.total,
            showSizeChanger: true,
            showTotal: (total) => `Total ${total} records`,
            onChange: (page, size) => fetchHistory(empNo, filters, page, size),
          }}
          scroll={{ x: true }}
        />
      ) : (
        <>
        <Row gutter={[16, 16]}>
          {history.length === 0 ? (
            <Col span={24}>
              <Flex justify="center" align="center" style={{ padding: 60, background: "#fafafa", borderRadius: 8, border: "1px dashed #d9d9d9" }}>
                <Typography.Text type="secondary">No records found matching your filters</Typography.Text>
              </Flex>
            </Col>
          ) : (
            history.map(record => (
              <Col xs={24} sm={12} md={8} lg={8} xl={6} key={record.key}>
                <Card
                  hoverable
                  style={{ borderRadius: 12, border: "1px solid #f0f0f0", boxShadow: "0 2px 8px rgba(0,0,0,0.04)" }}
                  title={<span style={{ fontSize: 13, fontWeight: 700 }}>{record.leaveTypeName}</span>}
                  extra={<Tag color={getStatusColor(record.status)} style={{ margin: 0 }}>{record.status?.toUpperCase()}</Tag>}
                  actions={[
                    <Tooltip title="View Details" key="view"><Button type="text" icon={<EyeOutlined />} onClick={() => handleViewDetails(record)} /></Tooltip>,
                    record.status?.toUpperCase() === 'PENDING' ? (
                      <Tooltip title="Withdraw Request" key="withdraw"><Button type="text" danger icon={<DeleteOutlined />} onClick={() => handleWithdraw(record)} /></Tooltip>
                    ) : null
                  ].filter(Boolean)}
                >
                  <div style={{ marginBottom: 4, display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: "#8c8c8c", fontSize: 12 }}>Applied</span>
                    <span style={{ fontSize: 12, fontWeight: 500 }}>{dayjs(record.appliedDate).format("DD MMM YYYY")}</span>
                  </div>
                  <div style={{ marginBottom: 4, display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: "#8c8c8c", fontSize: 12 }}>Period</span>
                    <span style={{ fontSize: 12, fontWeight: 500 }}>{dayjs(record.fromDate).format("DD MMM")} - {dayjs(record.toDate).format("DD MMM")}</span>
                  </div>
                  <div style={{ marginBottom: 12, display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: "#8c8c8c", fontSize: 12 }}>Total Days</span>
                    <Tag color="blue" style={{ margin: 0 }}>{record.totalDays} Days</Tag>
                  </div>
                  {record.reason && (
                    <div style={{
                      color: '#8c8c8c',
                      fontStyle: 'italic',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      paddingTop: 8,
                      borderTop: "1px solid #f0f0f0",
                      fontSize: 12
                    }}>
                      "{record.reason}"
                    </div>
                  )}
                </Card>
              </Col>
            ))
          )}
        </Row>
        <Flex justify="end" style={{ marginTop: 16 }}>
          <Pagination
            current={pagination.current}
            pageSize={pagination.pageSize}
            total={pagination.total}
            showSizeChanger
            showTotal={(total) => `Total ${total} records`}
            onChange={(page, size) => fetchHistory(empNo, filters, page, size)}
          />
        </Flex>
        </>
      )}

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
        width={600}
      >
        {selectedRecord && (
          <Descriptions column={1} bordered>
            <Descriptions.Item label="Leave Type">{selectedRecord?.leaveTypeName}</Descriptions.Item>
            <Descriptions.Item label="Applied Date">
              {selectedRecord?.appliedDate ? dayjs(selectedRecord.appliedDate).format("DD MMM YYYY") : ''}
            </Descriptions.Item>
            <Descriptions.Item label="From Date">
              {selectedRecord?.fromDate ? dayjs(selectedRecord.fromDate).format("DD MMM YYYY") : ''}
            </Descriptions.Item>
            <Descriptions.Item label="To Date">
              {selectedRecord?.toDate ? dayjs(selectedRecord.toDate).format("DD MMM YYYY") : ''}
            </Descriptions.Item>
            <Descriptions.Item label="Total Days">{selectedRecord?.totalDays}</Descriptions.Item>
            <Descriptions.Item label="Reason">{selectedRecord?.reason}</Descriptions.Item>
            <Descriptions.Item label="Status">
              {selectedRecord?.status && (
                <Tag color={getStatusColor(selectedRecord.status)}>
                  {selectedRecord.status.toUpperCase()}
                </Tag>
              )}
            </Descriptions.Item>
            {selectedRecord?.approverRemarks && (
              <Descriptions.Item label="Approver Remarks">
                {selectedRecord.approverRemarks}
              </Descriptions.Item>
            )}
            {selectedRecord?.approvedDate && (
              <Descriptions.Item label="Approved Date">
                {dayjs(selectedRecord.approvedDate).format("DD MMM YYYY")}
              </Descriptions.Item>
            )}
          </Descriptions>
        )}
      </Modal>
    </div>
  );
};

export default LeaveHistoryTable;

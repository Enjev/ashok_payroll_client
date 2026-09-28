import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AppstoreOutlined,
  ArrowLeftOutlined,
  EditOutlined,
  HomeOutlined,
  PlusOutlined,
  TableOutlined,
  SearchOutlined,
  ReloadOutlined,
  SettingOutlined,
} from "@ant-design/icons";
import {
  Breadcrumb,
  Button,
  Card,
  Col,
  Grid,
  Input,
  Pagination,
  Row,
  Space,
  Spin,
  Switch,
  Select,
  Table,
  Tag,
  Typography,
  Flex,
} from "antd";
import toastService from "../../../utils/toastService";
import { leaveService } from "../../../services/api.services";
import { usePermissions } from "../../../hooks/usePermission";
import { ENTITY, OP, perm } from "../../../constants/permissions";
import AddEditLeaveTypeModal, { LeaveTypeRow } from "./AddEditLeaveTypeModal";
import "./LeaveTypes.css";

const { Title } = Typography;
const { useBreakpoint } = Grid;

const LeaveTypes: React.FC = () => {
  const navigate = useNavigate();
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  const { hasPermission } = usePermissions();

  const [viewMode, setViewMode] = useState<"table" | "card">("table");
  const [rows, setRows] = useState<LeaveTypeRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [pagination, setPagination] = useState({ current: 1, pageSize: 10, total: 0 });
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"add" | "edit">("add");
  const [selected, setSelected] = useState<LeaveTypeRow | null>(null);
  const [searchText, setSearchText] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");

  const fetchData = async (page = 1, size = 10, search = "", status = "ALL") => {
    setLoading(true);
    try {
      // Map status filter to backend boolean isActive
      const isActive = status === 'ALL' ? undefined : (status === 'ACTIVE');
      
      const resp = await leaveService.getAllLeaveTypes({ 
        search: search.trim() || undefined,
        isActive 
      });

      let resultData: LeaveTypeRow[] = [];
      if (resp && Array.isArray(resp.data)) {
        resultData = resp.data;
      } else if (Array.isArray(resp)) {
        resultData = resp;
      }

      if (resultData) {
        let rowsToBeMapped = resultData.map((row: any, index: number) => ({
          ...row,
          key: row.leaveTypeId || index,
        }));

        setRows(rowsToBeMapped);
        setPagination({
          current: page,
          pageSize: size,
          total: rowsToBeMapped.length,
        });
      } else {
        toastService.error(resp?.message || "No leave types found");
        setRows([]);
      }
    } catch (e: any) {
      console.error("Error fetching leave types:", e);
      toastService.error(e.message || "Failed to fetch leave types");
      setRows([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (hasPermission(perm(ENTITY.LEAVE_TYPE, OP.VIEW_ALL))) {
      fetchData(pagination.current, pagination.pageSize, searchText, statusFilter);
    }
  }, [statusFilter, hasPermission]);

  const handleSearchClick = () => {
    fetchData(1, pagination.pageSize, searchText.trim(), statusFilter);
  };

  const handleResetClick = () => {
    setSearchText("");
    setStatusFilter("ALL");
    fetchData(1, pagination.pageSize, "", "ALL");
  };

  const columns = [
    {
      title: "Leave Code",
      dataIndex: "leaveCode",
      width: 120,
      render: (code: string) => <Tag color="blue">{code}</Tag>,
    },
    { title: "Leave Name", dataIndex: "leaveName" },
    {
      title: "Paid",
      dataIndex: "isPaid",
      width: 80,
      render: (isPaid: boolean) => (
        <Tag color={isPaid ? "success" : "default"}>{isPaid ? "Yes" : "No"}</Tag>
      ),
    },
    {
      title: "Yearly Quota",
      dataIndex: "yearlyQuota",
      width: 100,
      render: (quota: number) => `${quota} days`,
    },
    {
      title: "Carry Forward",
      key: "carryForward",
      width: 120,
      render: (_: any, record: LeaveTypeRow) => (
        <span>
          {record.isCarryForward ? (
            <Tag color="cyan">Max {record.maxCarryForwardDays}</Tag>
          ) : (
            <Tag color="default">No</Tag>
          )}
        </span>
      ),
    },
    {
      title: "Encashable",
      key: "encashable",
      width: 120,
      render: (_: any, record: LeaveTypeRow) => (
        <span>
          {record.isEncashable ? (
            <Tag color="green">Max {record.maxEncashDays}</Tag>
          ) : (
            <Tag color="default">No</Tag>
          )}
        </span>
      ),
    },
    {
      title: "Status",
      dataIndex: "isActive",
      width: 100,
      render: (isActive: boolean) => (
        <Tag color={isActive ? "success" : "error"}>{isActive ? "Active" : "Inactive"}</Tag>
      ),
    },
    {
      title: "Action",
      key: "action",
      width: 100,
      fixed: "right" as const,
      render: (_: any, record: LeaveTypeRow) => (
        hasPermission(perm(ENTITY.LEAVE_TYPE, OP.UPDATE)) ? (
          <Button
            type="text"
            icon={<EditOutlined />}
            onClick={() => {
              setSelected(record);
              setModalMode("edit");
              setModalOpen(true);
            }}
          />
        ) : null
      ),
    },
  ];

  const displayedRows = rows.slice(
    (pagination.current - 1) * pagination.pageSize,
    pagination.current * pagination.pageSize
  );

  return (
    <div className="leave-types-tab-content" style={{ padding: "24px", background: "#ffffff", minHeight: "100vh" }}>
      {/* Header */}
      <Row gutter={[16, 16]} align="middle" style={{ marginBottom: 24 }}>
        <Col span={24}>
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
                                    Leave Settings
                                  </Title>
                                  <Breadcrumb
                                    style={{ marginTop: "4px" }}
                                    items={[
                                      { title: <HomeOutlined />, onClick: () => navigate("/") },
                                      { title: "Master Setting", onClick: () => navigate("/payrollsettings") },
                                      { title: "Leave Settings" },
                                    ]}
                                  />
                                </div>
                </Flex>
                <Flex gap="small" align="center" wrap="wrap">
                                  <Space>
                                    <TableOutlined />
                                    <Switch
                                      checked={viewMode === "table"}
                                      onChange={(checked) => setViewMode(checked ? "table" : "card")}
                                      checkedChildren="Table"
                                      unCheckedChildren="Card"
                                    />
                                    <AppstoreOutlined />
                                  </Space>
                                  {hasPermission(perm(ENTITY.LEAVE_TYPE, OP.CREATE)) && (
                                    <Button
                                      type="primary"
                                      icon={<PlusOutlined />}
                                      onClick={() => {
                                        setSelected(null);
                                        setModalMode("add");
                                        setModalOpen(true);
                                      }}
                                    >
                                      Add Leave Type
                                    </Button>
                                  )}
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
                    Leave Settings
                  </Title>
                  <Breadcrumb
                    style={{ marginTop: "4px" }}
                    items={[
                      { title: <HomeOutlined />, onClick: () => navigate("/") },
                      { title: "Master Setting", onClick: () => navigate("/payrollsettings") },
                      { title: "Leave Settings" },
                    ]}
                  />
                </div>
              </Flex>
              <Flex align="center" gap="middle">
                <Space>
                  <TableOutlined />
                  <Switch
                    checked={viewMode === "table"}
                    onChange={(checked) => setViewMode(checked ? "table" : "card")}
                    checkedChildren="Table"
                    unCheckedChildren="Card"
                  />
                  <AppstoreOutlined />
                </Space>
                {hasPermission(perm(ENTITY.LEAVE_TYPE, OP.CREATE)) && (
                  <Button
                    type="primary"
                    icon={<PlusOutlined />}
                    onClick={() => {
                      setSelected(null);
                      setModalMode("add");
                      setModalOpen(true);
                    }}
                  >
                    Add Leave Type
                  </Button>
                )}
              </Flex>
            </Flex>
          )}
        </Col>
      </Row>

      {/* Content */}
      <div style={{ padding: "0 24px 24px 24px" }}>
        {/* Search & Filters */}
        <Card 
          variant="borderless" 
          style={{ marginBottom: 24, boxShadow: "0 2px 8px rgba(0,0,0,0.05)" }} 
          styles={{ body: { padding: "16px 24px" } }}
        >
          {isMobile ? (
            <Flex vertical gap="middle">
              <div>
                <div style={{ marginBottom: 4, fontSize: 13, fontWeight: 500, color: '#595959' }}>Search</div>
                <Input
                  placeholder="Search by code or name"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  onPressEnter={handleSearchClick}
                  allowClear
                  style={{ width: "100%", height: "32px" }}
                />
              </div>
              <div>
                <div style={{ marginBottom: 4, fontSize: 13, fontWeight: 500, color: '#595959' }}>Status</div>
                <Select
                  value={statusFilter}
                  onChange={setStatusFilter}
                  style={{ width: '100%' }}
                  options={[
                    { value: 'ALL', label: 'All Status' },
                    { value: 'ACTIVE', label: 'Active' },
                    { value: 'INACTIVE', label: 'Inactive' },
                  ]}
                />
              </div>
              <Flex gap="small">
                <Button
                  type="primary"
                  className="apply-btn"
                  icon={<SearchOutlined />}
                  onClick={handleSearchClick}
                  style={{ height: '32px', padding: 0 }}
                >
                  {!isMobile && "Apply"}
                </Button>
                <Button 
                  className="reset-btn"
                  icon={<ReloadOutlined />} 
                  onClick={handleResetClick}
                  style={{ height: '32px', padding: 0 }}
                >
                  {!isMobile && "Reset"}
                </Button>
              </Flex>
            </Flex>
          ) : (
            <div style={{ display: "flex", alignItems: "flex-end", gap: 12, flexWrap: "wrap" }}>
              <div style={{ flex: 1, minWidth: '200px' }}>
                <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Search</div>
                  <Input
                    placeholder="Search by code or name"
                    value={searchText}
                    onChange={(e) => setSearchText(e.target.value)}
                    onPressEnter={handleSearchClick}
                    allowClear
                    style={{ width: "100%", height: "32px" }}
                  />
              </div>
              
              <div style={{ width: 140, flex: '0 0 auto' }}>
                <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Status</div>
                <Select
                  value={statusFilter}
                  onChange={setStatusFilter}
                  style={{ width: '100%' }}
                  options={[
                    { value: 'ALL', label: 'All Status' },
                    { value: 'ACTIVE', label: 'Active' },
                    { value: 'INACTIVE', label: 'Inactive' },
                  ]}
                />
              </div>

              <div style={{ display: 'flex', gap: 8, flex: '0 0 auto' }}>
                <Button
                  type="primary"
                  className="apply-btn"
                  icon={<SearchOutlined />}
                  onClick={handleSearchClick}
                  style={{ height: '32px', padding: isMobile ? 0 : undefined }}
                >
                  {!isMobile && "Apply"}
                </Button>
                <Button
                  className="reset-btn"
                  icon={<ReloadOutlined />}
                  onClick={handleResetClick}
                  style={{ height: '32px', padding: isMobile ? 0 : undefined }}
                >
                  {!isMobile && "Reset"}
                </Button>
              </div>
            </div>
          )}
        </Card>

        {/* Content Table/Cards */}
        {loading ? (
          <div className="leave-types-loading-container">
            <Spin size="large" />
          </div>
        ) : viewMode === "table" && !isMobile ? (
          <Table
            rowKey="key"
            columns={columns}
            dataSource={displayedRows}
            bordered
            pagination={false}
            scroll={{ x: "max-content" }}
          />
        ) : (
          <Row gutter={[16, 16]} className="leave-types-card-container">
            {displayedRows.map((row) => (
              <Col xs={24} sm={12} md={8} lg={6} key={row.key}>
                <Card
                  title={
                    <Space>
                      <Tag color="blue">{row.leaveCode}</Tag>
                      <span>{row.leaveName}</span>
                    </Space>
                  }
                  size={isMobile ? "default" : "small"}
                  extra={
                    hasPermission(perm(ENTITY.LEAVE_TYPE, OP.UPDATE)) ? (
                      <Button
                        type="text"
                        icon={<EditOutlined />}
                        onClick={() => {
                          setSelected(row);
                          setModalMode("edit");
                          setModalOpen(true);
                        }}
                      />
                    ) : null
                  }
                >
                  <Space direction="vertical" style={{ width: "100%" }}>
                    <div>
                      <strong>Paid:</strong> {row.isPaid ? "Yes" : "No"}
                    </div>
                    <div>
                      <strong>Quota:</strong> {row.yearlyQuota} days
                    </div>
                    <div>
                      <strong>Carry Forward:</strong>{" "}
                      {row.isCarryForward ? `Max ${row.maxCarryForwardDays}` : "No"}
                    </div>
                    <div>
                      <strong>Encashable:</strong> {row.isEncashable ? `Max ${row.maxEncashDays}` : "No"}
                    </div>
                    <div>
                      <strong>Status:</strong>{" "}
                      <Tag color={row.isActive ? "success" : "error"}>
                        {row.isActive ? "Active" : "Inactive"}
                      </Tag>
                    </div>
                  </Space>
                </Card>
              </Col>
            ))}
          </Row>
        )}

        {/* Pagination */}
        <div className="leave-types-pagination-container">
          <Pagination
            current={pagination.current}
            pageSize={pagination.pageSize}
            total={pagination.total}
            showSizeChanger={!isMobile}
            showTotal={(total, range) =>
              isMobile ? `${range[0]}-${range[1]} of ${total}` : `${range[0]}-${range[1]} of ${total} leave types`
            }
            onChange={(page, size) => {
              setPagination({ ...pagination, current: page, pageSize: size || pagination.pageSize });
            }}
          />
        </div>

        {/* Modal */}
        <AddEditLeaveTypeModal
          open={modalOpen}
          mode={modalMode}
          leaveType={selected}
          onClose={() => {
            setModalOpen(false);
            setSelected(null);
          }}
          onSuccess={() => {
            setModalOpen(false);
            setSelected(null);
            fetchData(pagination.current, pagination.pageSize, searchText, statusFilter);
          }}
        />
      </div>
    </div>
  );
};

export default LeaveTypes;

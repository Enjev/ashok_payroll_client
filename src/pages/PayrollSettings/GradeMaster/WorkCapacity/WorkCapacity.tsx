import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Table,
  Button,
  Tag,
  Card,
  Typography,
  Breadcrumb,
  Flex,
  Input,
  Space,
  Grid,
  Row,
  Col,
  Switch,
} from "antd";
import {
  EditOutlined,
  SearchOutlined,
  ReloadOutlined,
  PlusOutlined,
  HomeOutlined,
  ArrowLeftOutlined,
  TableOutlined,
  AppstoreOutlined,
} from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import { usePageTitle } from "../../../../hooks/usePageTitle";
import { usePermissions } from "../../../../hooks/usePermission";
import { ENTITY, OP, perm } from "../../../../constants/permissions";
import { superAdmin } from "../../../../services/api.services";
import toastService from "../../../../utils/toastService";
import CreateWorkCapacity, { WorkCapacityData } from "./Dialog/CreateWorkCapacity";
import "./WorkCapacity.css";

const { Title } = Typography;
const { useBreakpoint } = Grid;

const WorkCapacity: React.FC = () => {
  const navigate = useNavigate();
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  usePageTitle("Work Capacity");
  const { hasPermission } = usePermissions();
  const canCreate = hasPermission(perm(ENTITY.WORK_CAPACITY, OP.CREATE));
  const canUpdate = hasPermission(perm(ENTITY.WORK_CAPACITY, OP.UPDATE));

  const [viewMode, setViewMode] = useState<"table" | "card">("table");
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [selectedCapacity, setSelectedCapacity] = useState<WorkCapacityData | null>(null);

  const [capacities, setCapacities] = useState<WorkCapacityData[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchText, setSearchText] = useState("");

  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0,
  });

  const currentViewMode = isMobile ? "card" : viewMode;

  const fetchWorkCapacities = async (page: number = 1, size: number = 10, search: string = "") => {
    setLoading(true);
    try {
      const response = await superAdmin.searchWorkCapacity(search, page - 1, size);
      if (response && response.content) {
        const mappedCapacities = response.content.map((item: any) => ({
          ...item,
          status: item.isActive,
        }));
        setCapacities(mappedCapacities);
        setPagination({
          current: response.pageable?.pageNumber + 1 || page,
          pageSize: response.pageable?.pageSize || size,
          total: response.totalElements || 0,
        });
      }
    } catch (error: any) {
      toastService.error(error);
      setCapacities([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWorkCapacities(pagination.current, pagination.pageSize, searchText);
  }, []);

  const handleSearch = () => {
    setPagination((prev) => ({ ...prev, current: 1 }));
    fetchWorkCapacities(1, pagination.pageSize, searchText);
  };

  const handleReset = () => {
    setSearchText("");
    setPagination((prev) => ({ ...prev, current: 1 }));
    fetchWorkCapacities(1, pagination.pageSize, "");
  };

  const handleAdd = () => {
    setAddModalOpen(true);
  };

  const handleEdit = (record: WorkCapacityData) => {
    setSelectedCapacity(record);
    setEditModalOpen(true);
  };

  const handleModalClose = () => {
    setAddModalOpen(false);
    setEditModalOpen(false);
    setSelectedCapacity(null);
  };

  const handleAddSuccess = (data: WorkCapacityData) => {
    fetchWorkCapacities(pagination.current, pagination.pageSize, searchText);
    handleModalClose();
  };

  const handleEditSuccess = (data: WorkCapacityData) => {
    fetchWorkCapacities(pagination.current, pagination.pageSize, searchText);
    handleModalClose();
  };

  const handleTableChange = (page: number, pageSize: number) => {
    fetchWorkCapacities(page, pageSize, searchText);
  };

  const columns: ColumnsType<WorkCapacityData> = [
    {
      title: "WORK CAPACITY NAME",
      dataIndex: "capacityName",
      key: "capacityName",
      width: "33%",
      sorter: (a, b) => a.capacityName.localeCompare(b.capacityName),
    },
    {
      title: "MACHINE COUNT",
      dataIndex: "machineCount",
      key: "machineCount",
      width: "20%",
    },
    {
      title: "STATUS",
      dataIndex: "status",
      key: "status",
      width: "33%",
      render: (status) => (
        <Tag color={status === 1 ? "success" : "error"}>
          {status === 1 ? "Active" : "Inactive"}
        </Tag>
      ),
      filters: [
        { text: "Active", value: 1 },
        { text: "Inactive", value: 0 },
      ],
      onFilter: (value, record) => record.status === value,
    },
    {
      title: "ACTION",
      key: "action",
      width: "34%",
      render: (_, record) => (
        <Space>
          {canUpdate && (
            <Button type="link" onClick={() => handleEdit(record)}>
              <EditOutlined />
            </Button>
          )}
        </Space>
      ),
    },
  ];

  return (
    <div style={{ padding: isMobile ? "16px" : "24px" }}>
      <Row gutter={[16, 16]} align="middle" style={{ marginBottom: 24 }}>
        <Col span={24}>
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
                  Work Capacity
                </Title>
                <Breadcrumb
                  style={{ marginTop: "4px" }}
                  items={[
                    { title: <HomeOutlined />, onClick: () => navigate("/") },
                    {
                      title: "Master Setting",
                      onClick: () => navigate("/payrollsettings"),
                    },
                    { title: "Work Capacity" },
                  ]}
                />
              </div>
            </Flex>
            <Flex align="center" gap="middle">
              {!isMobile && (
                <Space>
                  <TableOutlined />
                  <Switch
                    checked={viewMode === "table"}
                    onChange={(checked) =>
                      setViewMode(checked ? "table" : "card")
                    }
                    checkedChildren="Table"
                    unCheckedChildren="Card"
                  />
                  <AppstoreOutlined />
                </Space>
              )}
              {canCreate && (
                <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
                  Add Work Capacity
                </Button>
              )}
            </Flex>
          </Flex>
        </Col>
      </Row>

      <Flex gap="small" style={{ marginBottom: 16 }}>
        <Input
          placeholder="Search"
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          onPressEnter={handleSearch}
          allowClear
          style={{ height: '32px' }}
        />
        <Button
          type="primary"
          icon={<SearchOutlined />}
          onClick={handleSearch}
          style={{ height: '32px' }}
        >
          {!isMobile && "Apply"}
        </Button>
        <Button icon={<ReloadOutlined />} onClick={handleReset} style={{ height: '32px' }}>
          {!isMobile && "Reset"}
        </Button>
      </Flex>

      {currentViewMode === "table" ? (
        <Table
          rowKey={(record: WorkCapacityData) => record.capacityId?.toString() || record.capacityName}
          columns={columns}
          dataSource={capacities}
          loading={loading}
          pagination={{
            current: pagination.current,
            pageSize: pagination.pageSize,
            total: pagination.total,
            showSizeChanger: true,
            onChange: handleTableChange,
            onShowSizeChange: handleTableChange,
          }}
          scroll={{ x: isMobile ? 800 : undefined }}
        />
      ) : (
        <Row gutter={[16, 16]}>
          {capacities.map((item) => (
            <Col xs={24} sm={12} md={8} lg={6} key={item.capacityId?.toString() || item.capacityName}>
              <Card
                title={item.capacityName}
                size={isMobile ? "default" : "small"}
                extra={
                  canUpdate ? (
                    <Button
                      type="text"
                      icon={<EditOutlined />}
                      onClick={() => handleEdit(item)}
                    />
                  ) : null
                }
              >
                <Flex vertical gap="small">
                  <Flex justify="space-between">
                    <span style={{ color: "gray" }}>Status</span>
                    <Tag color={item.status === 1 ? "success" : "error"}>
                      {item.status === 1 ? "Active" : "Inactive"}
                    </Tag>
                  </Flex>
                </Flex>
              </Card>
            </Col>
          ))}
        </Row>
      )}

      <CreateWorkCapacity
        open={addModalOpen}
        onCancel={handleModalClose}
        onSuccess={handleAddSuccess}
        editData={null}
      />

      <CreateWorkCapacity
        open={editModalOpen}
        onCancel={handleModalClose}
        onSuccess={handleEditSuccess}
        editData={selectedCapacity}
      />
    </div>
  );
};

export default WorkCapacity;

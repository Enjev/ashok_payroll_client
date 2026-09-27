import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Table,
  Button,
  Tag,
  Card,
  Row,
  Col,
  Typography,
  Breadcrumb,
  Flex,
  Input,
  Space,
  Grid,
  Switch,
  Select,
} from "antd";
import {
  EditOutlined,
  SearchOutlined,
  ReloadOutlined,
  PlusOutlined,
  ArrowLeftOutlined,
  HomeOutlined,
  TableOutlined,
  AppstoreOutlined,
} from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import toastService from "../../../../utils/toastService";
import { superAdmin } from "../../../../services/api.services";
import AddEditRateMultiplier, { RateMultiplierData } from "./Dialog/AddEditRateMultiplier";
import { usePageTitle } from "../../../../hooks/usePageTitle";
import { usePermissions } from "../../../../hooks/usePermission";
import { ENTITY, OP, perm } from "../../../../constants/permissions";

const { Title } = Typography;
const { useBreakpoint } = Grid;

const RateMultiplierPage: React.FC = () => {
  const navigate = useNavigate();
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  usePageTitle("Rate Multiplier");

  const { hasPermission } = usePermissions();
  const canCreate = hasPermission(perm(ENTITY.RATE_MULTIPLIER, OP.CREATE));
  const canUpdate = hasPermission(perm(ENTITY.RATE_MULTIPLIER, OP.UPDATE));

  const [viewMode, setViewMode] = useState<"table" | "card">("table");
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState<RateMultiplierData | null>(null);
  const [records, setRecords] = useState<RateMultiplierData[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [filterCategoryId, setFilterCategoryId] = useState<number | undefined>(undefined);
  const [filterEntity, setFilterEntity] = useState<string | undefined>(undefined);
  const [categories, setCategories] = useState<any[]>([]);
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0,
  });

  const currentViewMode = isMobile ? "card" : viewMode;

  useEffect(() => {
    fetchMultipliers();
    fetchCategories();
  }, []);

  const fetchCategories = async () => {
    try {
      const response = await superAdmin.getAllCategories();
      if (response && response.status && response.data) {
        setCategories(response.data);
      } else if (Array.isArray(response)) {
        setCategories(response);
      }
    } catch (error) {
      console.error("Failed to fetch categories:", error);
    }
  };

  const fetchMultipliers = async (
    page: number = 1,
    size: number = 10,
    search: string = "",
    categoryId?: number,
    entity?: string
  ) => {
    setLoading(true);
    try {
      const response = await superAdmin.searchRateMultipliers(search, categoryId, entity, page - 1, size);
      if (response?.status && response.data) {
        setRecords(response.data.content || []);
        setPagination({
          current: (response.data.currentPage || 0) + 1,
          pageSize: response.data.pageSize || size,
          total: response.data.totalElements || 0,
        });
      } else {
        toastService.error(response?.errmessage || "Failed to fetch rate multipliers");
        setRecords([]);
      }
    } catch (error: any) {
      toastService.error(error?.message || "Failed to fetch rate multipliers");
      setRecords([]);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = () => {
    const trimmed = searchText.trim();
    fetchMultipliers(1, pagination.pageSize, trimmed, filterCategoryId, filterEntity);
  };

  const handleReset = () => {
    setSearchText("");
    setFilterCategoryId(undefined);
    setFilterEntity(undefined);
    fetchMultipliers(1, pagination.pageSize);
  };

  const handleTableChange = (page: number, pageSize?: number) => {
    const size = pageSize ?? pagination.pageSize;
    fetchMultipliers(page, size, searchText.trim(), filterCategoryId, filterEntity);
  };

  const handleAdd = () => {
    setSelectedRecord(null);
    setAddModalOpen(true);
  };

  const handleEdit = (record: RateMultiplierData) => {
    setSelectedRecord(record);
    setEditModalOpen(true);
  };

  const handleModalSave = () => {
    fetchMultipliers(pagination.current, pagination.pageSize, searchText.trim(), filterCategoryId, filterEntity);
    setAddModalOpen(false);
    setEditModalOpen(false);
  };

  const columns: ColumnsType<RateMultiplierData> = [
    {
      title: "Salary Category",
      dataIndex: "salaryCategoryName",
      key: "salaryCategoryName",
      render: (text: string) => text || "-",
    },
    {
      title: "Entity (Multiplier Type)",
      dataIndex: "salaryCategory",
      key: "salaryCategory",
    },
    {
      title: "Rate Multiplier",
      dataIndex: "multiplier",
      key: "multiplier",
    },
    {
      title: "Status",
      dataIndex: "status",
      key: "status",
      render: (status: number) => (
        <Tag color={status === 1 ? "success" : "error"}>
          {status === 1 ? "Active" : "Inactive"}
        </Tag>
      ),
    },
    {
      title: "Action",
      key: "action",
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
                  Rate Multipliers
                </Title>
                <Breadcrumb
                  style={{ marginTop: "4px" }}
                  items={[
                    { title: <HomeOutlined />, onClick: () => navigate("/") },
                    {
                      title: "Master Setting",
                      onClick: () => navigate("/payrollsettings"),
                    },
                    { title: "Rate Multiplier" },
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
                  Add Multiplier
                </Button>
              )}
            </Flex>
          </Flex>
        </Col>
      </Row>

      <Flex gap="small" style={{ marginBottom: 16 }}>
        <Input
          placeholder="Search by multiplier"
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          onPressEnter={handleSearch}
          allowClear
          style={{ height: '32px', flex: 1 }}
        />
        <Select
          placeholder="Salary Category"
          value={filterCategoryId}
          onChange={setFilterCategoryId}
          allowClear
          style={{ minWidth: 150, height: '32px' }}
        >
          {categories.map((c: any) => (
            <Select.Option key={c.id} value={c.id}>
              {c.categoryName}
            </Select.Option>
          ))}
        </Select>
        <Select
          placeholder="Entity"
          value={filterEntity}
          onChange={setFilterEntity}
          allowClear
          style={{ minWidth: 120, height: '32px' }}
        >
          <Select.Option value="Overtime">Overtime</Select.Option>
          <Select.Option value="Holiday">Holiday</Select.Option>
          <Select.Option value="Leave">Leave</Select.Option>
        </Select>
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
          rowKey="id"
          columns={columns}
          dataSource={records}
          loading={loading}
          pagination={{
            current: pagination.current,
            pageSize: pagination.pageSize,
            total: pagination.total,
            showSizeChanger: true,
            onChange: handleTableChange,
            onShowSizeChange: handleTableChange,
          }}
        />
      ) : (
        <Row gutter={[16, 16]}>
          {records.map((item) => (
            <Col xs={24} sm={12} md={8} lg={6} key={item.id}>
              <Card
                title={item.salaryCategory}
                size={isMobile ? "default" : "small"}
                extra={canUpdate ? (
                  <Button
                    type="text"
                    icon={<EditOutlined />}
                    onClick={() => handleEdit(item)}
                  />
                ) : null}
              >
                <Flex vertical gap="small">
                  <Flex justify="space-between">
                    <span style={{ color: "gray" }}>Multiplier</span>
                    <span>{item.multiplier}</span>
                  </Flex>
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

      {addModalOpen && (
        <AddEditRateMultiplier
          open={addModalOpen}
          initialData={null}
          mode="add"
          onSave={handleModalSave}
          onCancel={() => setAddModalOpen(false)}
        />
      )}
      {editModalOpen && (
        <AddEditRateMultiplier
          open={editModalOpen}
          initialData={selectedRecord}
          mode="edit"
          onSave={handleModalSave}
          onCancel={() => setEditModalOpen(false)}
        />
      )}
    </div>
  );
};

export default RateMultiplierPage;

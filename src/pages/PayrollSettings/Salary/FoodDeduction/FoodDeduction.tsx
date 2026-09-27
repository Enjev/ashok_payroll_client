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
  HomeOutlined,
  TableOutlined,
  AppstoreOutlined,
  ArrowLeftOutlined,
} from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import toastService from "../../../../utils/toastService";
import { superAdmin } from "../../../../services/api.services";
import AddEditFoodDeduction, { FoodDeductionData } from "./Dialog/AddEditFoodDeduction";
import { usePageTitle } from "../../../../hooks/usePageTitle";
import { usePermissions } from "../../../../hooks/usePermission";
import { ENTITY, OP, perm } from "../../../../constants/permissions";

const { Title } = Typography;
const { useBreakpoint } = Grid;

const FoodDeductionPage: React.FC = () => {
  const navigate = useNavigate();
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  usePageTitle("Food Deduction");

  const { hasPermission } = usePermissions();
  const canCreate = hasPermission(perm(ENTITY.FOOD_DEDUCTION, OP.CREATE));
  const canUpdate = hasPermission(perm(ENTITY.FOOD_DEDUCTION, OP.UPDATE));

  const [viewMode, setViewMode] = useState<"table" | "card">("table");
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState<FoodDeductionData | null>(null);
  const [records, setRecords] = useState<FoodDeductionData[]>([]);
  const [accommodations, setAccommodations] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0,
  });

  const currentViewMode = isMobile ? "card" : viewMode;

  const [categories, setCategories] = useState<{ id: number; categoryName: string }[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);

  useEffect(() => {
    fetchRecords();
    fetchAccommodations();
    fetchCategories();
  }, []);

  const fetchCategories = async () => {
    try {
      const response = await superAdmin.getAllCategories();
      if (response?.data) {
        setCategories(response.data);
      }
    } catch (error) {
      console.error("Failed to fetch salary categories:", error);
    }
  };

  const fetchAccommodations = async () => {
    try {
      const response = await superAdmin.getCommonLookups("ACCOMMODATION");
      if (response?.data) {
        setAccommodations(response.data);
      } else if (Array.isArray(response)) {
        setAccommodations(response);
      }
    } catch (error) {
      console.error("Failed to fetch accommodations");
    }
  };

  const fetchRecords = async (
    page: number = 1,
    size: number = 10,
    search: string = "",
    categoryId: number | null = selectedCategory
  ) => {
    setLoading(true);
    try {
      const response = await superAdmin.searchFoodDeductions(search, page - 1, size, categoryId);
      if (response?.status && response.data) {
        setRecords(response.data.content || []);
        setPagination({
          current: (response.data.currentPage || 0) + 1,
          pageSize: response.data.pageSize || size,
          total: response.data.totalElements || 0,
        });
      } else {
        toastService.error(response?.errmessage || "Failed to fetch food deductions");
        setRecords([]);
      }
    } catch (error: any) {
      toastService.error(error?.message || "Failed to fetch food deductions");
      setRecords([]);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = () => {
    const trimmed = searchText.trim();
    fetchRecords(1, pagination.pageSize, trimmed, selectedCategory);
  };

  const handleReset = () => {
    setSearchText("");
    setSelectedCategory(null);
    fetchRecords(1, pagination.pageSize, "", null);
  };

  const handleTableChange = (page: number, pageSize?: number) => {
    const size = pageSize ?? pagination.pageSize;
    fetchRecords(page, size, searchText.trim(), selectedCategory);
  };

  const handleAdd = () => {
    setSelectedRecord(null);
    setAddModalOpen(true);
  };

  const handleEdit = (record: FoodDeductionData) => {
    setSelectedRecord(record);
    setEditModalOpen(true);
  };

  const handleModalSave = () => {
    fetchRecords(pagination.current, pagination.pageSize, searchText.trim(), selectedCategory);
    setAddModalOpen(false);
    setEditModalOpen(false);
  };

  const columns: ColumnsType<FoodDeductionData> = [
    {
      title: "Salary Category",
      dataIndex: "salaryCategoryName",
      key: "salaryCategoryName",
    },
    {
      title: "Variable Name",
      dataIndex: "variableName",
      key: "variableName",
    },
    {
      title: "Accom.",
      dataIndex: "accommodationProvided",
      key: "accommodationProvided",
      render: (val: number) => {
        const match = accommodations.find(a => a.lookupId === val || a.id === val);
        return match ? (match.lookupValue || match.name) : val;
      },
    },
    {
      title: "Amt/Day",
      dataIndex: "deductionAmountPerDay",
      key: "deductionAmountPerDay",
      render: (val: number) => `₹${val.toFixed(2)}`,
    },
    {
      title: "On Present",
      dataIndex: "deductOnPresent",
      key: "deductOnPresent",
      render: (val: number, record: FoodDeductionData) => {
        const effectiveVal = val ?? record.deductOnLeave;
        return effectiveVal === 1 ? "Deduct" : "Skip";
      },
    },
    {
      title: "On Absent",
      dataIndex: "deductOnAbsent",
      key: "deductOnAbsent",
      render: (val: number) => (val === 1 ? "Deduct" : "Skip"),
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
        canUpdate ? (
          <Button
            type="text"
            icon={<EditOutlined />}
            onClick={() => handleEdit(record)}
          />
        ) : null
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
                  Food Deduction
                </Title>
                <Breadcrumb
                  style={{ marginTop: "4px" }}
                  items={[
                    { title: <HomeOutlined />, onClick: () => navigate("/") },
                    {
                      title: "Master Setting",
                      onClick: () => navigate("/payrollsettings"),
                    },
                    { title: "Food Deduction" },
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
                    onChange={(checked: boolean) =>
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
                  Add Rule
                </Button>
              )}
            </Flex>
          </Flex>
        </Col>
      </Row>

      <Flex gap="small" style={{ marginBottom: 16 }}>
        <Select
          placeholder="Select Salary Category"
          value={selectedCategory}
          onChange={(val) => setSelectedCategory(val)}
          allowClear
          style={{ width: '250px', height: '32px' }}
          showSearch
          optionFilterProp="children"
        >
          {categories.map((cat) => (
            <Select.Option key={cat.id} value={cat.id}>
              {cat.categoryName}
            </Select.Option>
          ))}
        </Select>
        <Input
          placeholder="Search by category or variable"
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          onPressEnter={handleSearch}
          allowClear
          style={{ height: '32px', flex: 1 }}
        />
        <Button
          type="primary"
          icon={<SearchOutlined />}
          onClick={handleSearch}
          style={{ height: '32px' }}
        >
          {!isMobile && "Search"}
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
            <Col xs={24} sm={12} md={8} lg={6} key={`${item.salaryCategoryId}-${item.variableId}-${item.accommodationProvided}`}>
              <Card
                title={`${item.salaryCategoryName} - ${item.variableName}`}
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
                    <span style={{ color: "gray" }}>Category</span>
                    <span>{item.salaryCategoryName}</span>
                  </Flex>
                  <Flex justify="space-between">
                    <span style={{ color: "gray" }}>Accom.</span>
                    <span>
                      {(() => {
                        const match = accommodations.find(a => a.lookupId === item.accommodationProvided || a.id === item.accommodationProvided);
                        return match ? (match.lookupValue || match.name) : item.accommodationProvided;
                      })()}
                    </span>
                  </Flex>
                  <Flex justify="space-between">
                    <span style={{ color: "gray" }}>Amount/Day</span>
                    <span>₹{item.deductionAmountPerDay.toFixed(2)}</span>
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
        <AddEditFoodDeduction
          open={addModalOpen}
          initialData={null}
          mode="add"
          onSave={handleModalSave}
          onCancel={() => setAddModalOpen(false)}
        />
      )}
      {editModalOpen && (
        <AddEditFoodDeduction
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

export default FoodDeductionPage;

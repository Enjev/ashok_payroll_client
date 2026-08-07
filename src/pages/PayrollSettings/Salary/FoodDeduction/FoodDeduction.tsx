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
} from "antd";
import {
  EditOutlined,
  SearchOutlined,
  ReloadOutlined,
  PlusOutlined,
  HomeOutlined,
  TableOutlined,
  AppstoreOutlined,
} from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import toastService from "../../../../utils/toastService";
import { superAdmin } from "../../../../services/api.services";
import AddEditFoodDeduction, { FoodDeductionData } from "./Dialog/AddEditFoodDeduction";
import { usePageTitle } from "../../../../hooks/usePageTitle";

const { Title } = Typography;
const { useBreakpoint } = Grid;

const FoodDeductionPage: React.FC = () => {
  const navigate = useNavigate();
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  usePageTitle("Food Deduction");

  const [viewMode, setViewMode] = useState<"table" | "card">("table");
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState<FoodDeductionData | null>(null);
  const [records, setRecords] = useState<FoodDeductionData[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0,
  });

  const currentViewMode = isMobile ? "card" : viewMode;

  useEffect(() => {
    fetchRecords();
  }, []);

  const fetchRecords = async (
    page: number = 1,
    size: number = 10,
    search: string = ""
  ) => {
    setLoading(true);
    try {
      const response = await superAdmin.searchFoodDeductions(search, page - 1, size);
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
    fetchRecords(1, pagination.pageSize, trimmed);
  };

  const handleReset = () => {
    setSearchText("");
    fetchRecords(1, pagination.pageSize);
  };

  const handleTableChange = (page: number, pageSize?: number) => {
    const size = pageSize ?? pagination.pageSize;
    fetchRecords(page, size, searchText.trim());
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
    fetchRecords(pagination.current, pagination.pageSize, searchText.trim());
    setAddModalOpen(false);
    setEditModalOpen(false);
  };

  const columns: ColumnsType<FoodDeductionData> = [
    {
      title: "Rule Name",
      dataIndex: "ruleName",
      key: "ruleName",
    },
    {
      title: "Salary Category",
      dataIndex: "salaryCategory",
      key: "salaryCategory",
    },
    {
      title: "Accom.",
      dataIndex: "accommodationProvided",
      key: "accommodationProvided",
      render: (val: number) => (val === 1 ? "Yes" : "No"),
    },
    {
      title: "Amt/Day",
      dataIndex: "deductionAmountPerDay",
      key: "deductionAmountPerDay",
      render: (val: number) => `₹${val.toFixed(2)}`,
    },
    {
      title: "On Leave",
      dataIndex: "deductOnLeave",
      key: "deductOnLeave",
      render: (val: number) => (val === 1 ? "Deduct" : "Skip"),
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
        <Button
          type="text"
          icon={<EditOutlined />}
          onClick={() => handleEdit(record)}
        />
      ),
    },
  ];

  return (
    <div className="page-container" style={{ padding: isMobile ? 12 : 24 }}>
      <Breadcrumb
        style={{ marginBottom: 16 }}
        items={[
          { title: <HomeOutlined />, onClick: () => navigate("/") },
          { title: "Payroll Settings", onClick: () => navigate("/payrollsettings") },
          { title: "Salary" },
          { title: "Food Deduction" },
        ]}
      />

      <Flex
        justify="space-between"
        align="center"
        wrap="wrap"
        style={{ marginBottom: 24, gap: 16 }}
      >
        <Title level={isMobile ? 4 : 3} style={{ margin: 0 }}>
          Food Deduction
        </Title>
        <Space wrap>
          {!isMobile && (
            <Space className="view-toggle">
              <Button
                type={viewMode === "table" ? "primary" : "default"}
                icon={<TableOutlined />}
                onClick={() => setViewMode("table")}
              />
              <Button
                type={viewMode === "card" ? "primary" : "default"}
                icon={<AppstoreOutlined />}
                onClick={() => setViewMode("card")}
              />
            </Space>
          )}
          <Input
            placeholder="Search by rule or category"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            onPressEnter={handleSearch}
            style={{ width: isMobile ? "100%" : 250 }}
            prefix={<SearchOutlined style={{ color: "rgba(0,0,0,.25)" }} />}
          />
          <Button icon={<SearchOutlined />} onClick={handleSearch}>
            Search
          </Button>
          <Button icon={<ReloadOutlined />} onClick={handleReset}>
            Reset
          </Button>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={handleAdd}
            style={{ width: isMobile ? "100%" : "auto" }}
          >
            Add Rule
          </Button>
        </Space>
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
                title={item.ruleName}
                size={isMobile ? "default" : "small"}
                extra={
                  <Button
                    type="text"
                    icon={<EditOutlined />}
                    onClick={() => handleEdit(item)}
                  />
                }
              >
                <Flex vertical gap="small">
                  <Flex justify="space-between">
                    <span style={{ color: "gray" }}>Category</span>
                    <span>{item.salaryCategory}</span>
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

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
import AddEditAttendanceReward, { AttendanceRewardData } from "./Dialog/AddEditAttendanceReward";
import { usePageTitle } from "../../../../hooks/usePageTitle";
import { usePermissions } from "../../../../hooks/usePermission";
import { ENTITY, OP, perm } from "../../../../constants/permissions";

const { Title } = Typography;
const { useBreakpoint } = Grid;

const AttendanceRewardPage: React.FC = () => {
  const navigate = useNavigate();
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  usePageTitle("Attendance Reward");

  const { hasPermission } = usePermissions();
  const canCreate = hasPermission(perm(ENTITY.ATTENDANCE_REWARD, OP.CREATE));
  const canUpdate = hasPermission(perm(ENTITY.ATTENDANCE_REWARD, OP.UPDATE));

  const [viewMode, setViewMode] = useState<"table" | "card">("table");
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState<AttendanceRewardData | null>(null);
  const [records, setRecords] = useState<AttendanceRewardData[]>([]);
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
    fetchRewards();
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

  const fetchRewards = async (
    page: number = 1,
    size: number = 10,
    search: string = "",
    categoryId: number | null = selectedCategory
  ) => {
    setLoading(true);
    try {
      const response = await superAdmin.searchAttendanceRewards(search, page - 1, size);
      if (response?.status && response.data) {
        setRecords(response.data.content || []);
        setPagination({
          current: (response.data.currentPage || 0) + 1,
          pageSize: response.data.pageSize || size,
          total: response.data.totalElements || 0,
        });
      } else {
        toastService.error(response?.errmessage || "Failed to fetch attendance rewards");
        setRecords([]);
      }
    } catch (error: any) {
      toastService.error(error?.message || "Failed to fetch attendance rewards");
      setRecords([]);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = () => {
    const trimmed = searchText.trim();
    fetchRewards(1, pagination.pageSize, trimmed, selectedCategory);
  };

  const handleReset = () => {
    setSearchText("");
    setSelectedCategory(null);
    fetchRewards(1, pagination.pageSize, "", null);
  };

  const handleTableChange = (page: number, pageSize?: number) => {
    const size = pageSize ?? pagination.pageSize;
    fetchRewards(page, size, searchText.trim(), selectedCategory);
  };

  const handleAdd = () => {
    setSelectedRecord(null);
    setAddModalOpen(true);
  };

  const handleEdit = (record: AttendanceRewardData) => {
    setSelectedRecord(record);
    setEditModalOpen(true);
  };

  const handleModalSave = () => {
    fetchRewards(pagination.current, pagination.pageSize, searchText.trim(), selectedCategory);
    setAddModalOpen(false);
    setEditModalOpen(false);
  };

  const columns: ColumnsType<AttendanceRewardData> = [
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
      title: "Leaves Criteria (From - To)",
      key: "leavesCriteria",
      render: (_, record) => `${record.minLeaves} - ${record.maxLeaves} Days`,
    },
    {
      title: "Reward Amount",
      dataIndex: "rewardAmount",
      key: "rewardAmount",
      render: (amount: number) => `₹${amount.toFixed(2)}`,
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
                  Attendance Rewards
                </Title>
                <Breadcrumb
                  style={{ marginTop: "4px" }}
                  items={[
                    { title: <HomeOutlined />, onClick: () => navigate("/") },
                    {
                      title: "Master Setting",
                      onClick: () => navigate("/payrollsettings"),
                    },
                    { title: "Attendance Reward" },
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
                  Add Reward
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
                    <span style={{ color: "gray" }}>Leaves Criteria</span>
                    <span>{item.minLeaves} - {item.maxLeaves} Days</span>
                  </Flex>
                  <Flex justify="space-between">
                    <span style={{ color: "gray" }}>Reward Amount</span>
                    <span>₹{item.rewardAmount.toFixed(2)}</span>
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
        <AddEditAttendanceReward
          open={addModalOpen}
          initialData={null}
          mode="add"
          onSave={handleModalSave}
          onCancel={() => setAddModalOpen(false)}
        />
      )}
      {editModalOpen && (
        <AddEditAttendanceReward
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

export default AttendanceRewardPage;

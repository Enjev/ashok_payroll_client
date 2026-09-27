import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Table,
  Button,
  Tag,
  Card,
  Spin,
  Row,
  Col,
  Typography,
  Breadcrumb,
  Flex,
  Input,
  Space,
  Grid,
  Switch,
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
import { superAdmin } from "../../../../services/api.services";
import toastService from "../../../../utils/toastService";
import AddEditRecommendation, { RecommendationData } from "./Dialog/AddEditRecommendation";
import { usePageTitle } from "../../../../hooks/usePageTitle";
import { usePermissions } from "../../../../hooks/usePermission";
import { ENTITY, OP, perm } from "../../../../constants/permissions";
import "./Recommendation.css";

const { Title } = Typography;
const { useBreakpoint } = Grid;

const RecommendationPage: React.FC = () => {
  const navigate = useNavigate();
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  usePageTitle("Recommendations");
  const { hasPermission } = usePermissions();
  const canCreate = hasPermission(perm(ENTITY.RECOMMENDATION, OP.CREATE));
  const canUpdate = hasPermission(perm(ENTITY.RECOMMENDATION, OP.UPDATE));

  const [viewMode, setViewMode] = useState<"table" | "card">("table");
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [selectedRecommendation, setSelectedRecommendation] = useState<RecommendationData | null>(null);
  const [recommendations, setRecommendations] = useState<RecommendationData[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchText, setSearchText] = useState("");

  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0,
  });

  const currentViewMode = isMobile ? "card" : viewMode;

  useEffect(() => {
    fetchRecommendations();
  }, []);

  const fetchRecommendations = async (
    page: number = 1,
    size: number = 10,
    search: string = ""
  ) => {
    setLoading(true);
    try {
      const response = await superAdmin.searchRecommendation(search, page - 1, size);

      if (response?.status && response.data) {
        const resultData = response.data.content || [];
        const total = response.data.totalElements || 0;
        const currentPage = (response.data.currentPage || 0) + 1;
        const pageSize = response.data.pageSize || size;

        const mappedRecommendations: RecommendationData[] = resultData.map((item: any) => ({
          recommendationId: item.recommendationId,
          name: item.name,
          phoneNumber: item.phoneNumber,
          amtPerDay: item.amtPerDay ?? null,
          status: item.isActive ? 1 : 0,
        }));

        setRecommendations(mappedRecommendations);
        setPagination({
          current: currentPage,
          pageSize: pageSize,
          total: total,
        });
      } else {
        toastService.error(
          response?.errmessage || "Failed to fetch recommendations"
        );
        setRecommendations([]);
        setPagination({ ...pagination, total: 0 });
      }
    } catch (error: any) {
      toastService.error(
        error?.message || "Failed to fetch recommendations"
      );
      setRecommendations([]);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = () => {
    const trimmed = searchText.trim();
    fetchRecommendations(1, pagination.pageSize, trimmed);
  };

  const handleReset = () => {
    setSearchText("");
    fetchRecommendations(1, pagination.pageSize);
  };

  const handleTableChange = (page: number, pageSize?: number) => {
    const size = pageSize ?? pagination.pageSize;
    fetchRecommendations(page, size, searchText.trim());
  };

  const handleAdd = () => {
    setSelectedRecommendation(null);
    setAddModalOpen(true);
  };

  const handleEdit = (record: RecommendationData) => {
    setSelectedRecommendation(record);
    setEditModalOpen(true);
  };

  const handleModalSave = () => {
    fetchRecommendations(pagination.current, pagination.pageSize, searchText.trim());
  };

  const columns: ColumnsType<RecommendationData> = [
    {
      title: "Name",
      dataIndex: "name",
      key: "name",
    },
    {
      title: "Phone Number",
      dataIndex: "phoneNumber",
      key: "phoneNumber",
    },
    {
      title: "Amt Per Day (₹)",
      dataIndex: "amtPerDay",
      key: "amtPerDay",
      render: (val: number | null) =>
        val != null ? `₹${Number(val).toLocaleString("en-IN", { minimumFractionDigits: 2 })}` : "—",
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
    <div className="recommendation-page" style={{ padding: isMobile ? "16px" : "24px" }}>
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
                  Recommendations
                </Title>
                <Breadcrumb
                  style={{ marginTop: "4px" }}
                  items={[
                    { title: <HomeOutlined />, onClick: () => navigate("/") },
                    {
                      title: "Master Setting",
                      onClick: () => navigate("/payrollsettings"),
                    },
                    { title: "Recommendations" },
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
                  Add Recommendation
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

      {loading ? (
        <div style={{ textAlign: "center", padding: "50px" }}>
          <Spin size="large" />
        </div>
      ) : currentViewMode === "table" ? (
        <Table
          rowKey="recommendationId"
          columns={columns}
          dataSource={recommendations}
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
          {recommendations.map((item) => (
            <Col xs={24} sm={12} md={8} lg={6} key={item.recommendationId}>
              <Card
                title={item.name}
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
                    <span>Phone Number</span>
                    <span>{item.phoneNumber}</span>
                  </Flex>
                  <Flex justify="space-between">
                    <span>Amt Per Day</span>
                    <span>
                      {item.amtPerDay != null
                        ? `₹${Number(item.amtPerDay).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`
                        : "—"}
                    </span>
                  </Flex>
                  <Flex justify="space-between">
                    <span>Status</span>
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
      <AddEditRecommendation
        open={addModalOpen}
        recommendationData={selectedRecommendation}
        mode="add"
        onSave={handleModalSave}
        onCancel={() => setAddModalOpen(false)}
      />
      <AddEditRecommendation
        open={editModalOpen}
        recommendationData={selectedRecommendation}
        mode="edit"
        onSave={handleModalSave}
        onCancel={() => setEditModalOpen(false)}
      />
    </div>
  );
};

export default RecommendationPage;

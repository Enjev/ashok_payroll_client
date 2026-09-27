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
import CreateJobDetail, { JobDetailData } from "./Dialog/CreateJobDetail";
import "./JobDetail.css";

const { Title } = Typography;
const { useBreakpoint } = Grid;

const JobDetail: React.FC = () => {
  const navigate = useNavigate();
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  usePageTitle("Job Description");
  const { hasPermission } = usePermissions();
  const canCreate = hasPermission(perm(ENTITY.JOB_DETAIL, OP.CREATE));
  const canUpdate = hasPermission(perm(ENTITY.JOB_DETAIL, OP.UPDATE));

  const [viewMode, setViewMode] = useState<"table" | "card">("table");
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [selectedJobDetail, setSelectedJobDetail] = useState<JobDetailData | null>(null);

  const [jobDetails, setJobDetails] = useState<JobDetailData[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchText, setSearchText] = useState("");

  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0,
  });

  const currentViewMode = isMobile ? "card" : viewMode;

  const fetchJobDetails = async (page: number = 1, size: number = 10, search: string = "") => {
    setLoading(true);
    try {
      const response = await superAdmin.searchJobDetail(search, page - 1, size);
      if (response && response.data && response.data.content) {
        const mappedJobDetails = response.data.content.map((item: any) => ({
          ...item,
          id: item.jobDetailId,
          status: item.isActive,
        }));
        setJobDetails(mappedJobDetails);
        setPagination({
          current: (response.data.page ?? 0) + 1,
          pageSize: response.data.size ?? size,
          total: response.data.totalElements || 0,
        });
      }
    } catch (error: any) {
      toastService.error(error);
      setJobDetails([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchJobDetails(pagination.current, pagination.pageSize, searchText);
  }, []);

  const handleSearch = () => {
    setPagination((prev) => ({ ...prev, current: 1 }));
    fetchJobDetails(1, pagination.pageSize, searchText);
  };

  const handleReset = () => {
    setSearchText("");
    setPagination((prev) => ({ ...prev, current: 1 }));
    fetchJobDetails(1, pagination.pageSize, "");
  };

  const handleAdd = () => {
    setAddModalOpen(true);
  };

  const handleEdit = (record: JobDetailData) => {
    setSelectedJobDetail(record);
    setEditModalOpen(true);
  };

  const handleModalClose = () => {
    setAddModalOpen(false);
    setEditModalOpen(false);
    setSelectedJobDetail(null);
  };

  const handleAddSuccess = (data: JobDetailData) => {
    fetchJobDetails(pagination.current, pagination.pageSize, searchText);
    handleModalClose();
  };

  const handleEditSuccess = (data: JobDetailData) => {
    fetchJobDetails(pagination.current, pagination.pageSize, searchText);
    handleModalClose();
  };

  const handleTableChange = (page: number, pageSize: number) => {
    fetchJobDetails(page, pageSize, searchText);
  };

  const columns: ColumnsType<JobDetailData> = [
    {
      title: "JOB DESCRIPTION",
      dataIndex: "jobDetailName",
      key: "jobDetailName",
      width: "33%",
      sorter: (a, b) => a.jobDetailName.localeCompare(b.jobDetailName),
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
                  Job Description
                </Title>
                <Breadcrumb
                  style={{ marginTop: "4px" }}
                  items={[
                    { title: <HomeOutlined />, onClick: () => navigate("/") },
                    {
                      title: "Master Setting",
                      onClick: () => navigate("/payrollsettings"),
                    },
                    { title: "Job Description" },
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
                  Add Job Description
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
          rowKey={(record: JobDetailData) => record.id?.toString() || record.jobDetailName}
          columns={columns}
          dataSource={jobDetails}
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
          {jobDetails.map((item) => (
            <Col xs={24} sm={12} md={8} lg={6} key={item.id?.toString() || item.jobDetailName}>
              <Card
                title={item.jobDetailName}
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

      <CreateJobDetail
        open={addModalOpen}
        onCancel={handleModalClose}
        onSuccess={handleAddSuccess}
        editData={null}
      />

      <CreateJobDetail
        open={editModalOpen}
        onCancel={handleModalClose}
        onSuccess={handleEditSuccess}
        editData={selectedJobDetail}
      />
    </div>
  );
};

export default JobDetail;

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
import AddEditPreviousEmployer, { PreviousEmployerData } from "./Dialog/AddEditPreviousEmployer";
import { usePageTitle } from "../../../../hooks/usePageTitle";
import "./PreviousEmployer.css";

const { Title } = Typography;
const { useBreakpoint } = Grid;

const PreviousEmployerPage: React.FC = () => {
  const navigate = useNavigate();
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  usePageTitle("Previous Employers");

  const [viewMode, setViewMode] = useState<"table" | "card">("table");
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [selectedEmployer, setSelectedEmployer] = useState<PreviousEmployerData | null>(null);
  const [employers, setEmployers] = useState<PreviousEmployerData[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchText, setSearchText] = useState("");

  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0,
  });

  const currentViewMode = isMobile ? "card" : viewMode;

  useEffect(() => {
    fetchEmployers();
  }, []);

  const fetchEmployers = async (
    page: number = 1,
    size: number = 10,
    search: string = ""
  ) => {
    setLoading(true);
    try {
      // COMPANY is the lookupType for Experience Companies
      const response = await superAdmin.searchCommonLookups("COMPANY", search, page - 1, size);

      if (response?.status && response.data) {
        const resultData = response.data.content || [];
        const total = response.data.totalElements || 0;
        const currentPage = (response.data.currentPage || 0) + 1;
        const pageSize = response.data.pageSize || size;

        const mappedEmployers: PreviousEmployerData[] = resultData.map((lookup: any) => ({
          employerId: lookup.lookupId,
          employerName: lookup.lookupValue,
          status: lookup.isActive ? 1 : 0,
        }));

        setEmployers(mappedEmployers);
        setPagination({
          current: currentPage,
          pageSize: pageSize,
          total: total,
        });
      } else {
        toastService.error(
          response?.errmessage || "Failed to fetch previous employers"
        );
        setEmployers([]);
        setPagination({ ...pagination, total: 0 });
      }
    } catch (error: any) {
      toastService.error(error?.message || "Failed to fetch previous employers");
      setEmployers([]);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = () => {
    const trimmed = searchText.trim();
    if (!trimmed) {
      toastService.error("Enter at least one character");
      return;
    }
    fetchEmployers(1, pagination.pageSize, trimmed);
  };

  const handleReset = () => {
    setSearchText("");
    fetchEmployers(1, pagination.pageSize);
  };

  const handleTableChange = (page: number, pageSize?: number) => {
    const size = pageSize ?? pagination.pageSize;
    fetchEmployers(page, size, searchText.trim());
  };

  const handleAdd = () => {
    setSelectedEmployer(null);
    setAddModalOpen(true);
  };

  const handleEdit = (record: PreviousEmployerData) => {
    setSelectedEmployer(record);
    setEditModalOpen(true);
  };

  const handleModalSave = () => {
    fetchEmployers(pagination.current, pagination.pageSize, searchText.trim());
  };

  const columns: ColumnsType<PreviousEmployerData> = [
    {
      title: "Company / Employer Name",
      dataIndex: "employerName",
      key: "employerName",
      width: "60%",
      render: (text) => <strong>{text}</strong>,
    },
    {
      title: "Status",
      dataIndex: "status",
      key: "status",
      width: "20%",
      render: (status) => (
        <Tag color={status === 1 ? "green" : "red"}>
          {status === 1 ? "Active" : "Inactive"}
        </Tag>
      ),
    },
    {
      title: "Actions",
      key: "actions",
      width: "20%",
      render: (_, record) => (
        <Space size="middle">
          <Button
            type="default"
            size="small"
            icon={<EditOutlined />}
            onClick={() => handleEdit(record)}
          >
            Edit
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <div className="master-data-container">
      <Flex justify="space-between" align="center" style={{ marginBottom: 24 }} wrap="wrap" gap="middle">
        <Flex align="center" gap="large">
          <span 
            onClick={() => navigate("/payrollsettings")} 
            style={{ cursor: "pointer", color: "black", display: "flex", alignItems: "center", gap: "8px", fontSize: "16px", fontWeight: 500 }}
          >
            <ArrowLeftOutlined /> Back
          </span>
          <div>
            <Title level={2} style={{ margin: 0 }}>Previous Employers</Title>
            <Breadcrumb
              style={{ marginTop: 4 }}
              items={[
                { title: <HomeOutlined />, onClick: () => navigate("/") },
                {
                  title: "Payroll Settings",
                  onClick: () => navigate("/payrollsettings"),
                },
                { title: "Previous Employers" },
              ]}
            />
          </div>
        </Flex>
        {!isMobile && (
          <Space>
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
      </Flex>

      <Card style={{ marginBottom: 24 }} styles={{ body: { padding: "16px 24px" } }}>
        <Flex justify="space-between" align="center" wrap="wrap" gap="middle">
          <Space size="middle" wrap>
            <Input
              placeholder="Search previous employers..."
              prefix={<SearchOutlined />}
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              onPressEnter={handleSearch}
              style={{ width: 250 }}
              allowClear
            />
            <Button type="primary" onClick={handleSearch}>
              Search
            </Button>
            <Button icon={<ReloadOutlined />} onClick={handleReset}>
              Reset
            </Button>
          </Space>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={handleAdd}
          >
            Add Employer
          </Button>
        </Flex>
      </Card>

      <Spin spinning={loading}>
        {currentViewMode === "table" ? (
          <Card styles={{ body: { padding: 0 } }}>
            <Table
              columns={columns}
              dataSource={employers}
              rowKey="employerId"
              pagination={{
                current: pagination.current,
                pageSize: pagination.pageSize,
                total: pagination.total,
                onChange: handleTableChange,
                showSizeChanger: true,
              }}
              scroll={{ x: 'max-content' }}
            />
          </Card>
        ) : (
          <Row gutter={[16, 16]}>
            {employers.map((employer) => (
              <Col xs={24} sm={12} md={8} lg={6} key={employer.employerId}>
                <Card
                  hoverable
                  actions={[
                    <Button
                      type="text"
                      icon={<EditOutlined />}
                      onClick={() => handleEdit(employer)}
                    >
                      Edit
                    </Button>
                  ]}
                >
                  <Card.Meta
                    title={
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={employer.employerName}>
                          {employer.employerName}
                        </span>
                        <Tag color={employer.status === 1 ? "green" : "red"} style={{ margin: 0 }}>
                          {employer.status === 1 ? "Active" : "Inactive"}
                        </Tag>
                      </div>
                    }
                    description="Previous Employer"
                  />
                </Card>
              </Col>
            ))}
          </Row>
        )}
      </Spin>

      <AddEditPreviousEmployer
        open={addModalOpen}
        onCancel={() => setAddModalOpen(false)}
        onSave={handleModalSave}
        employerData={null}
        mode="add"
      />
      
      <AddEditPreviousEmployer
        open={editModalOpen}
        onCancel={() => setEditModalOpen(false)}
        onSave={handleModalSave}
        employerData={selectedEmployer}
        mode="edit"
      />
    </div>
  );
};

export default PreviousEmployerPage;

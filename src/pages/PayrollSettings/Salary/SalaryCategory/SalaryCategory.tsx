import React, { useState, useEffect } from "react";
import {
  Table,
  Button,
  Spin,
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
  EyeOutlined,
  EditOutlined,
  SearchOutlined,
  ReloadOutlined,
  PlusOutlined,
  ArrowLeftOutlined,
  HomeOutlined,
  SettingOutlined,
} from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import { superAdmin } from "../../../../services/api.services";
import toastService from "../../../../utils/toastService";
import AddCategoryModal from "./Dialogs/AddSalaryCategoryModal";
import EditSalaryCategoryModal from "./Dialogs/EditSalaryCategoryModal";
import ViewSalaryCategoryModal from "./Dialogs/ViewSalaryCategoryModal";
import { useNavigate } from "react-router-dom";
import { usePageTitle } from "../../../../hooks/usePageTitle";
import { usePermissions } from "../../../../hooks/usePermission";
import "./SalaryCategory.css";

const { Title } = Typography;
const { useBreakpoint } = Grid;

interface SalaryStructureResponse {
  id: number;
  variableId: number;
  variableName: string;
  variableType: number;
  value: number;
  valueType?: 'PERCENTAGE' | 'FIXED' | null;
}

export interface SalaryCategory {
  id: number;
  categoryName: string;
  status: 0 | 1;
  salaryTypeId: number;
  salaryTypeLabel: string;
  workingHours: number;
  /** Whether employees in this category earn overtime on working days. */
  otEligible: boolean;
  salaryStructures: SalaryStructureResponse[];
  createdDateTime: string;
  createdBy: number;
  updatedDateTime: string;
  updatedBy: number;
}

const CategoryPage: React.FC = () => {
  const navigate = useNavigate();
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  usePageTitle("Salary Category");

  const { hasPermission } = usePermissions();
  const canCreate = hasPermission("PAYROLL_SETTINGS:CREATE");
  const canUpdate = hasPermission("PAYROLL_SETTINGS:UPDATE");

  const [viewMode, setViewMode] = useState<"table" | "card">("table");
  const [modalOpen, setModalOpen] = useState(false);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [viewModalOpen, setViewModalOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<SalaryCategory | null>(null);
  const [categories, setCategories] = useState<SalaryCategory[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [salaryTypes, setSalaryTypes] = useState<{ lookupId: number; lookupValue: string }[]>([]);

  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0,
  });

  useEffect(() => {
    const init = async () => {
      const types = await fetchSalaryTypes();
      fetchCategories(1, 10, "", types);
    };
    init();
  }, []);

  const fetchSalaryTypes = async () => {
    try {
      const response = await superAdmin.getCommonLookups("SALARY_TYPE");
      const data = Array.isArray(response) ? response : (response?.data || response?.result || []);
      setSalaryTypes(data);
      return data;
    } catch (error) {
      return [];
    }
  };

  const fetchCategories = async (
    page: number = 1,
    size: number = 10,
    search: string = "",
    types: { lookupId: number; lookupValue: string }[] = salaryTypes
  ) => {
    setLoading(true);
    try {
      // Use the dedicated Salary Category Search API
      const response = await superAdmin.searchCategories(search, page - 1, size);

      if (response && response.data) {
        const resultData = response.data.content || [];
        const total = response.data.totalElements || 0;
        const currentPage = (response.data.currentPage || 0) + 1;
        const pageSize = response.data.pageSize || size;

        const mappedCategories: SalaryCategory[] = resultData.map((item: any) => {
          const typeLabel = types.find((t) => t.lookupId === item.salaryTypeId)?.lookupValue;
          return {
            id: item.id,
            categoryName: item.categoryName,
            status: item.status,
            salaryTypeId: item.salaryTypeId,
            salaryTypeLabel: item.salaryTypeLabel || typeLabel || '-',
            workingHours: item.workingHours || 0,
            otEligible: item.otEligible !== false,
            salaryStructures: item.salaryStructures || [],
            createdDateTime: item.createdDateTime,
            createdBy: item.createdBy || 0,
            updatedDateTime: item.updatedDateTime,
            updatedBy: item.updatedBy || 0,
          };
        });

        setCategories(mappedCategories);
        setPagination({
          current: currentPage,
          pageSize: pageSize,
          total: total,
        });
      } else {
        setCategories([]);
        setPagination({ ...pagination, total: 0 });
      }

    } catch (error: any) {
      toastService.error(error?.message || "Failed to fetch categories");
      setCategories([]);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = () => {
    if (searchText.trim()) {
      fetchCategories(1, pagination.pageSize, searchText.trim());
    }
    else {
      toastService.error("Enter atleast one character");

    }
  };

  const handleReset = () => {
    setSearchText("");
    fetchCategories();
  };

  const handleAdd = () => {
    setAddModalOpen(true);
    setSelectedCategory(null);

  };

  const handleView = (record: SalaryCategory) => {
    setViewModalOpen(true);
    setSelectedCategory(record);

  };

  const handleEdit = (record: SalaryCategory) => {
    setEditModalOpen(true);
    setSelectedCategory(record);


  };


  const handleModalSave = () => {
    fetchCategories(pagination.current, pagination.pageSize);
  };

  const columns: ColumnsType<SalaryCategory> = [
    {
      title: "Category Name",
      dataIndex: "categoryName",
      key: "categoryName",
    },
    {
      title: "Salary Type",
      dataIndex: "salaryTypeLabel",
      key: "salaryTypeLabel",
    },

    {
      title: "Working Hours",
      dataIndex: "workingHours",
      key: "workingHours",
    },

    {
      title: "Overtime",
      dataIndex: "otEligible",
      key: "otEligible",
      render: (otEligible: boolean) => (
        <Tag color={otEligible ? "blue" : "default"}>
          {otEligible ? "Applicable" : "Not applicable"}
        </Tag>
      ),
    },
    {
      title: "Status",
      dataIndex: "status",
      render: (status: number) => (
        <Tag color={status ? "green" : "red"}>
          {status ? "Active" : "Inactive"}
        </Tag>
      ),
    },
    {
      title: "Action",
      key: "action",
      render: (_, record) => (
        <Space key={record.id}>
          {canUpdate && (
            <Button type="link" onClick={() => handleEdit(record)}>
              <EditOutlined />
            </Button>
          )}
          <Button type="link" onClick={() => handleView(record)}>
            <EyeOutlined />
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <div style={{ padding: isMobile ? "16px" : "24px" }}>
      {/* Header */}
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
                <Title level={2}>Salary Category</Title>
                <Breadcrumb
                  style={{ marginTop: "4px" }}
                  items={[
                    {
                      title: <HomeOutlined />,
                      onClick: () => navigate("/"),
                    },
                    {
                      title: "Master Setting",
                      onClick: () => navigate("/payrollsettings"),
                    },
                    {
                      title: "Salary Category",
                    },
                  ]}
                />
              </div>
            </Flex>

            {canCreate && (
              <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
                Add Category
              </Button>
            )}
          </Flex>
        </Col>
      </Row>

      {/* Search */}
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

      {/* Table or Card View */}
      {loading ? (
        <div style={{ textAlign: "center", padding: "50px" }}>
          <Spin size="large" />
        </div>
      ) : viewMode === "table" ? (
        <Table
          rowKey="id"
          columns={columns}
          dataSource={categories}
          pagination={{
            current: pagination.current,
            pageSize: pagination.pageSize,
            total: pagination.total,
            onChange: (page, size) => fetchCategories(page, size),
          }}
        />
      ) : (
        <Row gutter={[16, 16]}>
          {categories.map((item) => (
            <Col xs={24} sm={12} md={8} lg={6} key={item.id}>
              <Card
                title={item.categoryName}
                size={isMobile ? "default" : "small"}
                extra={canUpdate ? (
                  <Button
                    type="text"
                    icon={<EditOutlined />}
                    onClick={() => handleEdit(item)}
                  />
                ) : null}
              >
              </Card>
            </Col>
          ))}
        </Row>
      )}
      <AddCategoryModal
        open={addModalOpen}
        salaryCategoryData={selectedCategory}
        onSave={handleModalSave}
        onCancel={() => setAddModalOpen(false)}
      />

      <EditSalaryCategoryModal
        open={editModalOpen}
        salaryCategoryData={selectedCategory}
        onSave={handleModalSave}
        onCancel={() => setEditModalOpen(false)}
      />

      <ViewSalaryCategoryModal
        open={viewModalOpen}
        salaryCategoryData={selectedCategory}
        onCancel={() => setViewModalOpen(false)}
      />

    </div>

  );
};

export default CategoryPage;

import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Table,
  Button,
  Row,
  Col,
  Typography,
  Breadcrumb,
  Flex,
  Input,
  Select,
  Space,
  Tooltip,
  Popconfirm,
  Tag,
  Grid,
} from "antd";
import {
  HomeOutlined,
  SearchOutlined,
  ReloadOutlined,
  PlusOutlined,
  EyeOutlined,
  EditOutlined,
  DeleteOutlined,
  ArrowLeftOutlined,
} from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import { bonusMasterService, superAdmin } from "../../../../services/api.services";
import toastService from "../../../../utils/toastService";
import { usePageTitle } from "../../../../hooks/usePageTitle";
import { usePermissions } from "../../../../hooks/usePermission";
import { ENTITY, OP, perm } from "../../../../constants/permissions";
import AddEditBonusMaster, { BonusMasterData } from "./Dialog/AddEditBonusMaster";

const { Title } = Typography;
const { Option } = Select;
const { useBreakpoint } = Grid;

const BonusMaster: React.FC = () => {
  usePageTitle("Bonus Master");

  const { hasPermission } = usePermissions();
  const canCreate = hasPermission(perm(ENTITY.BONUS_MASTER, OP.CREATE));
  const canUpdate = hasPermission(perm(ENTITY.BONUS_MASTER, OP.UPDATE));
  const canDelete = hasPermission(perm(ENTITY.BONUS_MASTER, OP.DELETE));
  const navigate = useNavigate();
  const screens = useBreakpoint();
  const isMobile = !screens.md;

  const [loading, setLoading] = useState<boolean>(false);
  const [records, setRecords] = useState<BonusMasterData[]>([]);

  // Filters
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [selectedBranch, setSelectedBranch] = useState<number | undefined>(undefined);
  const [selectedCategory, setSelectedCategory] = useState<number | undefined>(undefined);

  // Lookups
  const [branches, setBranches] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);

  // Pagination
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0,
  });

  // Modal State
  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [modalMode, setModalMode] = useState<"create" | "edit" | "view">("create");
  const [selectedRecord, setSelectedRecord] = useState<BonusMasterData | null>(null);

  useEffect(() => {
    loadLookups();
    fetchBonusMasters(1, pagination.pageSize);
  }, []);

  const loadLookups = async () => {
    try {
      const [branchRes, catRes] = await Promise.all([
        superAdmin.getActiveBranches(),
        superAdmin.getAllCategories(),
      ]);

      if (branchRes?.data && Array.isArray(branchRes.data)) {
        setBranches(branchRes.data);
      } else if (Array.isArray(branchRes)) {
        setBranches(branchRes);
      }

      if (catRes?.data && Array.isArray(catRes.data)) {
        setCategories(catRes.data);
      } else if (Array.isArray(catRes)) {
        setCategories(catRes);
      }
    } catch (err) {
      console.error("Error loading lookups:", err);
    }
  };

  const fetchBonusMasters = async (
    page: number = 1,
    size: number = 10,
    search: string = searchTerm,
    branchId: number | undefined = selectedBranch,
    catId: number | undefined = selectedCategory
  ) => {
    setLoading(true);
    try {
      const params = {
        searchTerm: search.trim() || undefined,
        branchId: branchId,
        salaryCategoryId: catId,
        page: page - 1,
        size,
        sortBy: "id",
        sortDir: "desc",
      };

      const res = await bonusMasterService.getBonusMasters(params);
      if (res?.status && res.data) {
        setRecords(res.data.content || []);
        setPagination({
          current: (res.data.currentPage || 0) + 1,
          pageSize: res.data.pageSize || size,
          total: res.data.totalElements || 0,
        });
      } else {
        setRecords([]);
        setPagination({ current: 1, pageSize: size, total: 0 });
      }
    } catch (error: any) {
      toastService.error(error?.message || "Failed to load Bonus Master records");
      setRecords([]);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = () => {
    fetchBonusMasters(1, pagination.pageSize, searchTerm, selectedBranch, selectedCategory);
  };

  const handleResetFilters = () => {
    setSearchTerm("");
    setSelectedBranch(undefined);
    setSelectedCategory(undefined);
    fetchBonusMasters(1, pagination.pageSize, "", undefined, undefined);
  };

  const handleCreate = () => {
    setSelectedRecord(null);
    setModalMode("create");
    setModalOpen(true);
  };

  const handleView = (record: BonusMasterData) => {
    setSelectedRecord(record);
    setModalMode("view");
    setModalOpen(true);
  };

  const handleEdit = (record: BonusMasterData) => {
    setSelectedRecord(record);
    setModalMode("edit");
    setModalOpen(true);
  };

  const handleDelete = async (id: number) => {
    try {
      await bonusMasterService.deleteBonusMaster(id);
      toastService.success("Bonus Master deleted successfully");
      fetchBonusMasters(pagination.current, pagination.pageSize);
    } catch (err: any) {
      toastService.error(err?.message || "Failed to delete Bonus Master");
    }
  };

  const columns: ColumnsType<BonusMasterData> = [
    {
      title: "Branch",
      dataIndex: "branchName",
      key: "branchName",
      render: (text, record) => (
        <div>
          <span style={{ fontWeight: 600, color: "#0f172a" }}>{text}</span>
          {record.branchCode && (
            <Tag color="blue" style={{ marginLeft: 8, fontSize: 11, padding: "0 6px" }}>
              {record.branchCode}
            </Tag>
          )}
        </div>
      ),
    },
    {
      title: "Salary Category",
      dataIndex: "salaryCategoryName",
      key: "salaryCategoryName",
      render: (text) => (
        <span style={{ fontWeight: 500, color: "#334155" }}>{text || "-"}</span>
      ),
    },
    {
      title: "From Month",
      dataIndex: "fromMonth",
      key: "fromMonth",
      align: "center",
      render: (text) => (
        <Tag color="cyan" style={{ fontWeight: 500, padding: "2px 8px" }}>
          {text}
        </Tag>
      ),
    },
    {
      title: "To Month",
      dataIndex: "toMonth",
      key: "toMonth",
      align: "center",
      render: (text) => (
        <Tag color="purple" style={{ fontWeight: 500, padding: "2px 8px" }}>
          {text}
        </Tag>
      ),
    },
    {
      title: "Bonus (%)",
      dataIndex: "bonusPercentage",
      key: "bonusPercentage",
      align: "right",
      render: (val) => (
        <span style={{ fontWeight: 700, color: "#16a34a", fontSize: 13 }}>
          {Number(val || 0).toFixed(2)} %
        </span>
      ),
    },
    {
      title: "Ex-Gratia (%)",
      dataIndex: "exGratia",
      key: "exGratia",
      align: "right",
      render: (val) => (
        <span style={{ fontWeight: 700, color: "#ea580c", fontSize: 13 }}>
          {Number(val || 0).toFixed(2)} %
        </span>
      ),
    },
    {
      title: "Action",
      key: "action",
      render: (_, record) => (
        <Space size="middle">
          <Tooltip title="View Details">
            <Button
              type="link"
              icon={<EyeOutlined style={{ color: "#2563eb", fontSize: 16 }} />}
              onClick={() => handleView(record)}
              style={{ padding: 0 }}
            />
          </Tooltip>
          {canUpdate && (
            <Tooltip title="Edit">
              <Button
                type="link"
                icon={<EditOutlined style={{ color: "#d97706", fontSize: 16 }} />}
                onClick={() => handleEdit(record)}
                style={{ padding: 0 }}
              />
            </Tooltip>
          )}
          {canDelete && (
            <Tooltip title="Delete">
              <Popconfirm
                title="Delete Bonus Master"
                description="Are you sure you want to delete this Bonus Master configuration?"
                onConfirm={() => record.id && handleDelete(record.id)}
                okText="Yes, Delete"
                cancelText="Cancel"
                okButtonProps={{ danger: true }}
              >
                <Button
                  type="link"
                  danger
                  icon={<DeleteOutlined style={{ fontSize: 16 }} />}
                  style={{ padding: 0 }}
                />
              </Popconfirm>
            </Tooltip>
          )}
        </Space>
      ),
    },
  ];

  return (
    <div style={{ padding: isMobile ? "16px" : "24px" }}>
      {/* Header Row */}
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
                  Bonus Master
                </Title>
                <Breadcrumb
                  style={{ marginTop: "4px" }}
                  items={[
                    { title: <HomeOutlined />, onClick: () => navigate("/") },
                    {
                      title: "Master Setting",
                      onClick: () => navigate("/payrollsettings"),
                    },
                    { title: "Bonus Master" },
                  ]}
                />
              </div>
            </Flex>

            {canCreate && (
              <Button type="primary" icon={<PlusOutlined />} onClick={handleCreate}>
                Create Bonus
              </Button>
            )}
          </Flex>
        </Col>
      </Row>

      {/* Filter Bar */}
      <Flex gap="small" style={{ marginBottom: 16 }}>
        <Input
          placeholder="Search by Branch or Category"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          onPressEnter={handleSearch}
          allowClear
          style={{ height: "32px", flex: 1 }}
        />
        <Select
          placeholder="All Branches"
          value={selectedBranch}
          onChange={setSelectedBranch}
          allowClear
          style={{ minWidth: 150, height: "32px" }}
        >
          {branches.map((b) => (
            <Option key={b.branchId || b.id} value={b.branchId || b.id}>
              {b.branchName} ({b.branchCode})
            </Option>
          ))}
        </Select>
        <Select
          placeholder="All Salary Categories"
          value={selectedCategory}
          onChange={setSelectedCategory}
          allowClear
          style={{ minWidth: 180, height: "32px" }}
        >
          {categories.map((c) => (
            <Option key={c.id} value={c.id}>
              {c.categoryName}
            </Option>
          ))}
        </Select>
        <Button
          type="primary"
          icon={<SearchOutlined />}
          onClick={handleSearch}
          style={{ height: "32px" }}
        >
          {!isMobile && "Apply"}
        </Button>
        <Button
          icon={<ReloadOutlined />}
          onClick={handleResetFilters}
          style={{ height: "32px" }}
        >
          {!isMobile && "Reset"}
        </Button>
      </Flex>

      {/* Table */}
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
          pageSizeOptions: ["10", "20", "50", "100"],
          showTotal: (total, range) => `${range[0]}-${range[1]} of ${total} records`,
          onChange: (page, pageSize) =>
            fetchBonusMasters(page, pageSize, searchTerm, selectedBranch, selectedCategory),
        }}
        scroll={{ x: "max-content" }}
      />

      {/* Add / Edit / View Modal */}
      <AddEditBonusMaster
        open={modalOpen}
        mode={modalMode}
        initialData={selectedRecord}
        onClose={() => setModalOpen(false)}
        onSuccess={() => fetchBonusMasters(pagination.current, pagination.pageSize)}
      />
    </div>
  );
};

export default BonusMaster;

import React, { useEffect, useState } from "react";
import {
  Table,
  Button,
  Card,
  Spin,
  Row,
  Col,
  Typography,
  Breadcrumb,
  Flex,
  Tag,
  Input,
  Select,
  Space,
  Tooltip,
  Popconfirm,
} from "antd";
import {
  HomeOutlined,
  CalendarOutlined,
  SearchOutlined,
  ReloadOutlined,
  EyeOutlined,
  EditOutlined,
  SyncOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  CalculatorOutlined,
  UndoOutlined,
  GiftOutlined,
  InfoCircleOutlined,
} from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import { useNavigate } from "react-router-dom";
import { bonusCalculationService, superAdmin } from "../../../../services/api.services";
import toastService from "../../../../utils/toastService";
import { usePageTitle } from "../../../../hooks/usePageTitle";
import ViewBonusHistoryModal from "./Dialog/ViewBonusHistoryModal";
import EditOpeningSalaryModal from "./Dialog/EditOpeningSalaryModal";
import "./BonusCalculation.css";

const { Title, Text } = Typography;
const { Option } = Select;

export interface BonusCalculationRow {
  id: number;
  empNo: string;
  empName: string;
  dateOfJoining: string;
  department: string;
  designation: string;
  branchName: string;
  companyName: string;
  companyId: number;
  salaryCategoryName: string;
  calculationYear: number;
  fromMonth: string;
  toMonth: string;
  openingEarningSalary: number;
  totalEarningSalary: number;
  bonusPercentage: number;
  exGratiaPercentage: number;
  bonusAmount: number;
  exGratiaAmount: number;
  paidAmount: number;
  status: string;
  isPaid: boolean;
  calculationDate?: string;
  isManuallyEdited: boolean;
  remarks?: string;
}

const BonusCalculation: React.FC = () => {
  usePageTitle("Employee Bonus");
  const navigate = useNavigate();

  const currentYear = new Date().getFullYear();
  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  const [selectedCompany, setSelectedCompany] = useState<number | undefined>(undefined);

  const [loading, setLoading] = useState<boolean>(false);
  const [calculating, setCalculating] = useState<boolean>(false);
  const [resetting, setResetting] = useState<boolean>(false);
  const [records, setRecords] = useState<BonusCalculationRow[]>([]);
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);

  // Filters
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [selectedBranch, setSelectedBranch] = useState<number | undefined>(undefined);
  const [selectedCategory, setSelectedCategory] = useState<number | undefined>(undefined);
  const [selectedStatus, setSelectedStatus] = useState<string | undefined>(undefined);

  // Lookups
  const [companies, setCompanies] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);

  // Pagination
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0,
  });

  // Modals
  const [viewModalOpen, setViewModalOpen] = useState(false);
  const [viewRecordId, setViewRecordId] = useState<number | null>(null);

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editRecord, setEditRecord] = useState<BonusCalculationRow | null>(null);

  useEffect(() => {
    loadLookups();
  }, []);

  useEffect(() => {
    if (selectedCompany != null) {
      setSelectedRowKeys([]);
      fetchBonusRecords(1, pagination.pageSize);
    }
  }, [selectedCompany, selectedYear]);

  const loadLookups = async () => {
    try {
      const [compRes, branchRes, catRes] = await Promise.all([
        superAdmin.getCompanies(),
        superAdmin.getActiveBranches(),
        superAdmin.getAllCategories(),
      ]);

      const compList = compRes?.data || (Array.isArray(compRes) ? compRes : []);
      setCompanies(compList);

      if (compList.length > 0 && selectedCompany === undefined) {
        setSelectedCompany(compList[0].companyId || compList[0].id);
      }

      const branchList = branchRes?.data || (Array.isArray(branchRes) ? branchRes : []);
      setBranches(branchList);

      const catList = catRes?.data || (Array.isArray(catRes) ? catRes : []);
      setCategories(catList);
    } catch (err) {
      console.error("Error loading lookups:", err);
    }
  };

  const fetchBonusRecords = async (
    page: number = 1,
    size: number = 10,
    search: string = searchTerm,
    branchId: number | undefined = selectedBranch,
    catId: number | undefined = selectedCategory,
    status: string | undefined = selectedStatus,
    compId: number | undefined = selectedCompany,
    yearVal: number = selectedYear
  ) => {
    if (!compId) return;
    setLoading(true);
    try {
      const params = {
        companyId: compId,
        year: yearVal,
        branchId: branchId,
        salaryCategoryId: catId,
        searchTerm: search.trim() || undefined,
        status: status || undefined,
        page: page - 1,
        size,
        sortBy: "id",
        sortDir: "asc",
      };

      const res = await bonusCalculationService.getBonusList(params);
      if (res?.status === "success" && res.data) {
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
    } catch (err: any) {
      toastService.error(err || "Failed to load Bonus records");
      setRecords([]);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = () => {
    fetchBonusRecords(1, pagination.pageSize, searchTerm, selectedBranch, selectedCategory, selectedStatus);
  };

  const handleResetFilters = () => {
    setSearchTerm("");
    setSelectedBranch(undefined);
    setSelectedCategory(undefined);
    setSelectedStatus(undefined);
    fetchBonusRecords(1, pagination.pageSize, "", undefined, undefined, undefined);
  };

  const handleCalculateSelected = async () => {
    if (selectedRowKeys.length === 0 || !selectedCompany) {
      toastService.warning("Please select at least one employee to calculate");
      return;
    }

    setCalculating(true);
    try {
      const selectedEmpNos = records
        .filter((r) => selectedRowKeys.includes(r.id))
        .map((r) => r.empNo);

      await bonusCalculationService.calculatePayout({
        calculationYear: selectedYear,
        companyId: selectedCompany,
        empNos: selectedEmpNos,
      });

      toastService.success(`Successfully calculated bonus for ${selectedEmpNos.length} employee(s)`);
      setSelectedRowKeys([]);
      fetchBonusRecords(pagination.current, pagination.pageSize);
    } catch (err: any) {
      toastService.error(err || "Failed to calculate bonus");
    } finally {
      setCalculating(false);
    }
  };

  const handleResetPayoutSelected = async () => {
    if (selectedRowKeys.length === 0 || !selectedCompany) {
      toastService.warning("Please select at least one employee to reset");
      return;
    }

    setResetting(true);
    try {
      const selectedEmpNos = records
        .filter((r) => selectedRowKeys.includes(r.id))
        .map((r) => r.empNo);

      await bonusCalculationService.resetPayout({
        calculationYear: selectedYear,
        companyId: selectedCompany,
        empNos: selectedEmpNos,
      });

      toastService.success(`Reset bonus calculation for ${selectedEmpNos.length} employee(s). Paid amount set to ₹0.00.`);
      setSelectedRowKeys([]);
      fetchBonusRecords(pagination.current, pagination.pageSize);
    } catch (err: any) {
      toastService.error(err || "Failed to reset payout");
    } finally {
      setResetting(false);
    }
  };

  const handleSyncAll = async () => {
    if (!selectedCompany) return;
    setCalculating(true);
    try {
      const count = await bonusCalculationService.calculateBonus({
        companyId: selectedCompany,
        calculationYear: selectedYear,
      });
      toastService.success(`Bonus recalculated and synced for employees`);
      setSelectedRowKeys([]);
      fetchBonusRecords(pagination.current, pagination.pageSize);
    } catch (err: any) {
      toastService.error(err || "Failed to recalculate bonus");
    } finally {
      setCalculating(false);
    }
  };


  const columns: ColumnsType<BonusCalculationRow> = [
    {
      title: "Employee ID",
      dataIndex: "empNo",
      key: "empNo",
      width: 110,
      align: "center",
      render: (text) => (
        <Tag color="blue" style={{ fontWeight: 600 }}>
          {text}
        </Tag>
      ),
    },
    {
      title: "Employee Name",
      dataIndex: "empName",
      key: "empName",
      width: 230,
      render: (text, record) => (
        <div style={{ maxWidth: 220 }}>
          <div
            style={{
              fontWeight: 600,
              color: "#0f172a",
              whiteSpace: "normal",
              wordBreak: "break-word",
              lineHeight: 1.35,
            }}
          >
            {text}
          </div>
          <div style={{ fontSize: 11, color: "#64748b", marginTop: 2 }}>
            {record.branchName} • {record.salaryCategoryName}
          </div>
        </div>
      ),
    },
    {
      title: "Date of Joining",
      dataIndex: "dateOfJoining",
      key: "dateOfJoining",
      align: "center",
      width: 130,
      render: (val) => (
        <span style={{ fontSize: 12, color: "#475569" }}>{val || "-"}</span>
      ),
    },
    {
      title: (
        <Space size={4} style={{ whiteSpace: "nowrap" }}>
          <span>Total Earning Salary Per Annum</span>
          <Tooltip title="Sum of monthly earnings for variables enabled for Bonus in Master Settings (Basic + DA)">
            <InfoCircleOutlined style={{ color: "#64748b", cursor: "pointer", fontSize: 13 }} />
          </Tooltip>
        </Space>
      ),
      dataIndex: "totalEarningSalary",
      key: "totalEarningSalary",
      align: "right",
      width: 230,
      render: (val) => (
        <span style={{ fontWeight: 600, color: "#334155" }}>
          ₹{Number(val || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
        </span>
      ),
    },
    {
      title: "Bonus %",
      dataIndex: "bonusPercentage",
      key: "bonusPercentage",
      align: "center",
      width: 100,
      render: (val) => (
        <span style={{ fontWeight: 600, color: "#2563eb" }}>
          {Number(val || 0).toFixed(2)}%
        </span>
      ),
    },
    {
      title: "Ex-Gratia %",
      dataIndex: "exGratiaPercentage",
      key: "exGratiaPercentage",
      align: "center",
      width: 110,
      render: (val) => (
        <span style={{ fontWeight: 600, color: "#ea580c" }}>
          {Number(val || 0).toFixed(2)}%
        </span>
      ),
    },
    {
      title: "Status",
      dataIndex: "status",
      key: "status",
      align: "center",
      width: 130,
      render: (status, record) => {
        if (record.isPaid || status === "CALCULATED" || status === "PAID") {
          return (
            <Tag color="processing" icon={<CheckCircleOutlined />}>
              CALCULATED
            </Tag>
          );
        }
        return <Tag color="default" icon={<ClockCircleOutlined />}>PENDING</Tag>;
      },
    },
    {
      title: "Paid Amount",
      dataIndex: "paidAmount",
      key: "paidAmount",
      align: "right",
      width: 140,
      render: (val, record) => {
        const isCalc = (record.isPaid || record.status === "CALCULATED" || record.status === "PAID") && Number(val) > 0;
        return (
          <span
            style={{
              fontWeight: 700,
              fontSize: 14,
              color: isCalc ? "#16a34a" : "#94a3b8",
            }}
          >
            ₹{Number(val || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
          </span>
        );
      },
    },
    {
      title: "Actions",
      key: "actions",
      width: 100,
      align: "center",
      render: (_, record) => (
        <Space size="small">
          <Tooltip title="View 12-Month Breakdown">
            <Button
              type="text"
              size="small"
              icon={<EyeOutlined style={{ color: "#2563eb", fontSize: 16 }} />}
              onClick={() => {
                setViewRecordId(record.id);
                setViewModalOpen(true);
              }}
            />
          </Tooltip>
          <Tooltip title="Edit Opening Salary">
            <Button
              type="text"
              size="small"
              icon={<EditOutlined style={{ color: "#d97706", fontSize: 16 }} />}
              onClick={() => {
                setEditRecord(record);
                setEditModalOpen(true);
              }}
            />
          </Tooltip>
        </Space>
      ),
    },
  ];

  const rowSelection = {
    selectedRowKeys,
    onChange: (keys: React.Key[]) => setSelectedRowKeys(keys),
  };

  const yearOptions = [];
  for (let y = currentYear - 3; y <= currentYear + 1; y++) {
    yearOptions.push(y);
  }

  return (
    <div className="bonus-calc-container">
      {/* Header */}
      <Row justify="space-between" align="middle" className="bonus-calc-header">
        <Col>
          <Flex align="center" gap="middle">
            <Button
              type="text"
              icon={<HomeOutlined />}
              onClick={() => navigate("/salary")}
              style={{ fontSize: 16 }}
            />
            <div>
              <Title level={2} style={{ margin: 0 }}>
                Salary Bonus Calculation
              </Title>
              <Breadcrumb
                style={{ marginTop: "4px" }}
                items={[
                  { title: <HomeOutlined />, onClick: () => navigate("/") },
                  { title: "Salary", onClick: () => navigate("/salary") },
                  { title: "Bonus" },
                ]}
              />
            </div>
          </Flex>
        </Col>

        <Col>
          <Space>
            <Select
              style={{ width: 130 }}
              value={selectedYear}
              onChange={setSelectedYear}
              suffixIcon={<CalendarOutlined />}
            >
              {yearOptions.map((y) => (
                <Option key={y} value={y}>
                  Year {y}
                </Option>
              ))}
            </Select>

            <Button
              icon={<SyncOutlined spin={calculating} />}
              onClick={handleSyncAll}
              loading={calculating}
            >
              Sync & Recalculate
            </Button>
          </Space>
        </Col>
      </Row>


      {/* Filter Card */}
      <Card className="bonus-filter-card">
        <Row gutter={[16, 16]} align="middle">
          <Col xs={12} sm={6} md={5}>
            <Select
              placeholder="All Salary Categories"
              allowClear
              style={{ width: "100%" }}
              value={selectedCategory}
              onChange={setSelectedCategory}
            >
              {categories.map((c) => (
                <Option key={c.id} value={c.id}>
                  {c.categoryName}
                </Option>
              ))}
            </Select>
          </Col>

          <Col xs={12} sm={6} md={5}>
            <Select
              placeholder="All Branches"
              allowClear
              style={{ width: "100%" }}
              value={selectedBranch}
              onChange={setSelectedBranch}
            >
              {branches.map((b) => (
                <Option key={b.branchId || b.id} value={b.branchId || b.id}>
                  {b.branchName} ({b.branchCode})
                </Option>
              ))}
            </Select>
          </Col>

          <Col xs={12} sm={6} md={4}>
            <Select
              placeholder="All Status"
              allowClear
              style={{ width: "100%" }}
              value={selectedStatus}
              onChange={setSelectedStatus}
            >
              <Option value="PAID">Paid</Option>
              <Option value="CALCULATED">Calculated</Option>
              <Option value="PENDING">Pending</Option>
            </Select>
          </Col>

          <Col xs={24} sm={12} md={6}>
            <Input
              placeholder="Search by ID or Name"
              prefix={<SearchOutlined style={{ color: "#94a3b8" }} />}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onPressEnter={handleSearch}
              allowClear
            />
          </Col>

          <Col xs={24} sm={12} md={4}>
            <Space>
              <Button type="primary" icon={<SearchOutlined />} onClick={handleSearch}>
                Search
              </Button>
              <Button icon={<ReloadOutlined />} onClick={handleResetFilters}>
                Reset
              </Button>
            </Space>
          </Col>
        </Row>
      </Card>

      {/* Table Card */}
      <Card className="bonus-table-card">
        {/* Card Toolbar */}
        <div className="bonus-table-card-toolbar">
          <Flex align="center" gap="small">
            <GiftOutlined style={{ color: "#1677ff", fontSize: 18 }} />
            <Text strong style={{ fontSize: 15, color: "#0f172a" }}>
              Employee Bonus Register ({selectedYear})
            </Text>
            {selectedRowKeys.length > 0 && (
              <Tag color="blue" style={{ marginLeft: 8 }}>
                {selectedRowKeys.length} selected
              </Tag>
            )}
          </Flex>

          {/* Top-Right Calculate & Reset buttons */}
          <Space>
            <Button
              type="primary"
              icon={<CalculatorOutlined />}
              disabled={selectedRowKeys.length === 0}
              loading={calculating}
              onClick={handleCalculateSelected}
              style={{
                background: selectedRowKeys.length > 0 ? "#1677ff" : undefined,
                fontWeight: 600,
              }}
            >
              Calculate ({selectedRowKeys.length})
            </Button>

            <Popconfirm
              title="Reset Calculation"
              description={`Are you sure you want to reset bonus calculation for ${selectedRowKeys.length} selected employee(s)? Paid amount will be set back to ₹0.00.`}
              onConfirm={handleResetPayoutSelected}
              disabled={selectedRowKeys.length === 0}
              okText="Yes, Reset"
              cancelText="Cancel"
            >
              <Button
                icon={<UndoOutlined />}
                disabled={selectedRowKeys.length === 0}
                loading={resetting}
              >
                Reset
              </Button>
            </Popconfirm>
          </Space>
        </div>

        <Table
          className="bonus-table"
          rowKey="id"
          rowSelection={rowSelection}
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
              fetchBonusRecords(page, pageSize, searchTerm, selectedBranch, selectedCategory, selectedStatus),
          }}
          scroll={{ x: 1200 }}
        />
      </Card>

      {/* Modals */}
      <ViewBonusHistoryModal
        open={viewModalOpen}
        recordId={viewRecordId}
        onCancel={() => {
          setViewModalOpen(false);
          setViewRecordId(null);
        }}
      />

      <EditOpeningSalaryModal
        open={editModalOpen}
        record={editRecord}
        onCancel={() => {
          setEditModalOpen(false);
          setEditRecord(null);
        }}
        onSuccess={() => fetchBonusRecords(pagination.current, pagination.pageSize)}
      />
    </div>
  );
};

export default BonusCalculation;

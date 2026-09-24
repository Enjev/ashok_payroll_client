import React, { useEffect, useState, useMemo } from "react";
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
  Grid,
} from "antd";
import {
  HomeOutlined,
  ArrowLeftOutlined,
  CalendarOutlined,
  SearchOutlined,
  ReloadOutlined,
  EyeOutlined,
  EditOutlined,
  SyncOutlined,
  CalculatorOutlined,
  UndoOutlined,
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
const { useBreakpoint } = Grid;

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
  totalWorkedDays?: number;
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
  const screens = useBreakpoint();
  const isMobile = !screens.md;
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
  const [selectedDivision, setSelectedDivision] = useState<number | undefined>(undefined);
  const [selectedDepartment, setSelectedDepartment] = useState<number | undefined>(undefined);
  const [selectedDesignation, setSelectedDesignation] = useState<number | undefined>(undefined);
  const [selectedCategory, setSelectedCategory] = useState<number | undefined>(undefined);
  const [selectedStatus, setSelectedStatus] = useState<string | undefined>(undefined);

  // Lookups
  const [companies, setCompanies] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [divisions, setDivisions] = useState<{ id: number; name: string }[]>([]);
  const [departments, setDepartments] = useState<{ id: number; name: string; parentId?: number }[]>([]);
  const [designations, setDesignations] = useState<{ id: number; name: string }[]>([]);
  const [categories, setCategories] = useState<any[]>([]);

  // Departments filtered by selected division
  const filteredDepartments = useMemo(() => {
    if (!selectedDivision) return departments;
    return departments.filter((d) => !d.parentId || d.parentId === selectedDivision);
  }, [departments, selectedDivision]);

  // Pagination
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 50,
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

  const extractApiData = (response: any): any => {
    if (!response) return [];
    if (Array.isArray(response)) return response;
    if (Array.isArray(response?.content)) return response.content;
    if (Array.isArray(response?.data?.content)) return response.data.content;
    if (Array.isArray(response?.data?.data)) return response.data.data;
    if (Array.isArray(response?.data)) return response.data;
    if (response?.result !== undefined) return response.result;
    if (response?.data !== undefined) return response.data;
    return response;
  };

  const processLookup = (res: any): { id: number; name: string; parentId?: number }[] => {
    const raw = extractApiData(res);
    return Array.isArray(raw)
      ? raw
          .map((item: any) => ({
            id: item.lookupId ?? item.id ?? item.value,
            name: item.lookupValue ?? item.name ?? item.label ?? item.value,
            parentId: item.parentId || item.parentLookupId || item.divId || item.divisionId || item.parentLookup?.lookupId,
          }))
          .filter((item: any) => item.id != null && item.name != null)
      : [];
  };

  const loadLookups = async () => {
    try {
      const [compRes, branchRes, catRes, divRes, deptRes, desgRes] = await Promise.allSettled([
        superAdmin.getCompanies(),
        superAdmin.getActiveBranches(),
        superAdmin.getAllCategories(),
        superAdmin.getCommonLookups("DIV"),
        superAdmin.getCommonLookups("DEPT"),
        superAdmin.getCommonLookups("DESG"),
      ]);

      if (compRes.status === "fulfilled") {
        const compList = extractApiData(compRes.value);
        setCompanies(compList);
        if (compList.length > 0 && selectedCompany === undefined) {
          setSelectedCompany(compList[0].companyId || compList[0].id);
        }
      }

      if (branchRes.status === "fulfilled") {
        setBranches(extractApiData(branchRes.value));
      }

      if (catRes.status === "fulfilled") {
        setCategories(extractApiData(catRes.value));
      }

      if (divRes.status === "fulfilled") {
        setDivisions(processLookup(divRes.value));
      }

      if (deptRes.status === "fulfilled") {
        setDepartments(processLookup(deptRes.value));
      }

      if (desgRes.status === "fulfilled") {
        setDesignations(processLookup(desgRes.value));
      }
    } catch (err) {
      console.error("Error loading lookups:", err);
    }
  };

  const fetchBonusRecords = async (
    page: number = 1,
    size: number = pagination.pageSize,
    search: string = searchTerm,
    branchId: number | undefined = selectedBranch,
    divisionId: number | undefined = selectedDivision,
    departmentId: number | undefined = selectedDepartment,
    designationId: number | undefined = selectedDesignation,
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
        divisionId: divisionId,
        departmentId: departmentId,
        designationId: designationId,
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
    fetchBonusRecords(
      1,
      pagination.pageSize,
      searchTerm,
      selectedBranch,
      selectedDivision,
      selectedDepartment,
      selectedDesignation,
      selectedCategory,
      selectedStatus,
      selectedCompany,
      selectedYear
    );
  };

  const handleResetFilters = () => {
    setSearchTerm("");
    setSelectedBranch(undefined);
    setSelectedDivision(undefined);
    setSelectedDepartment(undefined);
    setSelectedDesignation(undefined);
    setSelectedCategory(undefined);
    setSelectedStatus(undefined);
    fetchBonusRecords(
      1,
      pagination.pageSize,
      "",
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      selectedCompany,
      selectedYear
    );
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
      title: "EMP ID",
      dataIndex: "empNo",
      key: "empNo",
      width: 120,
    },
    {
      title: "NAME",
      dataIndex: "empName",
      key: "empName",
      width: 170,
    },
    {
      title: "DEPARTMENT",
      dataIndex: "department",
      key: "department",
      width: 140,
      render: (val: string) => (val && val !== "-" ? val : "-"),
    },
    {
      title: "DESIGNATION",
      dataIndex: "designation",
      key: "designation",
      width: 140,
      render: (val: string) => (val && val !== "-" ? val : "-"),
    },
    {
      title: "DATE OF JOINING",
      dataIndex: "dateOfJoining",
      key: "dateOfJoining",
      width: 130,
      render: (val) => val || "-",
    },
    {
      title: (
        <Space size={4} style={{ whiteSpace: "nowrap" }}>
          <span>WORKED DAYS</span>
          <Tooltip title="Total worked days (Present, On-Duty, and Holiday Worked) aggregated from payroll runs">
            <InfoCircleOutlined style={{ color: "#8c8c8c", cursor: "pointer", fontSize: 12 }} />
          </Tooltip>
        </Space>
      ),
      dataIndex: "totalWorkedDays",
      key: "totalWorkedDays",
      width: 130,
      render: (val) =>
        val != null && Number(val) > 0 ? `${Number(val).toFixed(1)} days` : "-",
    },
    {
      title: (
        <Space size={4} style={{ whiteSpace: "nowrap" }}>
          <span>TOTAL EARNING SALARY</span>
          <Tooltip title="Sum of monthly earnings for variables enabled for Bonus in Master Settings (Basic + DA)">
            <InfoCircleOutlined style={{ color: "#8c8c8c", cursor: "pointer", fontSize: 12 }} />
          </Tooltip>
        </Space>
      ),
      dataIndex: "totalEarningSalary",
      key: "totalEarningSalary",
      width: 190,
      render: (val) =>
        `₹${Number(val || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
    },
    {
      title: "BONUS %",
      dataIndex: "bonusPercentage",
      key: "bonusPercentage",
      width: 90,
      render: (val) => `${Number(val || 0).toFixed(2)}%`,
    },
    {
      title: "EX-GRATIA %",
      dataIndex: "exGratiaPercentage",
      key: "exGratiaPercentage",
      width: 100,
      render: (val) => `${Number(val || 0).toFixed(2)}%`,
    },
    {
      title: "STATUS",
      dataIndex: "status",
      key: "status",
      width: 110,
      render: (status, record) => {
        if (record.isPaid || status === "CALCULATED" || status === "PAID") {
          return <Tag color="green">CALCULATED</Tag>;
        }
        return <Tag color="orange">PENDING</Tag>;
      },
    },
    {
      title: "PAID AMOUNT",
      dataIndex: "paidAmount",
      key: "paidAmount",
      width: 130,
      render: (val) =>
        `₹${Number(val || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
    },
    {
      title: "ACTIONS",
      key: "actions",
      width: 90,
      render: (_: any, record) => (
        <Space size="small">
          <Tooltip title="View 12-Month Breakdown">
            <Button
              type="text"
              size="small"
              icon={<EyeOutlined />}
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
              icon={<EditOutlined />}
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
    <div className="bonus-calc-container" style={{ padding: isMobile ? 16 : 24 }}>
      {/* ── Header ── */}
      <Row gutter={[16, 16]} align="middle" style={{ marginBottom: 24 }}>
        <Col span={24}>
          {isMobile ? (
            <Flex vertical gap="middle">
              <Flex justify="space-between" align="center" wrap="wrap" gap="small">
                <Flex align="center" gap="large">
                  <span
                    onClick={() => navigate(-1)}
                    style={{ cursor: "pointer", color: "black", display: "flex", alignItems: "center", gap: "8px", fontSize: "16px", fontWeight: 500 }}
                  >
                    <ArrowLeftOutlined /> Back
                  </span>
                  <div>
                    <Title level={3} style={{ margin: 0 }}>
                      Salary Bonus Calculation
                    </Title>
                    <Breadcrumb
                      style={{ marginTop: 4 }}
                      items={[
                        { title: <HomeOutlined />, onClick: () => navigate("/") },
                        { title: "Salary", onClick: () => navigate("/salary") },
                        { title: "Bonus" },
                      ]}
                    />
                  </div>
                </Flex>
                <Space>
                  <Button
                    type="primary"
                    icon={<SyncOutlined spin={calculating} />}
                    onClick={handleSyncAll}
                    loading={calculating}
                    size="small"
                  >
                    Sync &amp; Recalculate
                  </Button>
                </Space>
              </Flex>
            </Flex>
          ) : (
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
                    Salary Bonus Calculation
                  </Title>
                  <Breadcrumb
                    style={{ marginTop: 4 }}
                    items={[
                      { title: <HomeOutlined />, onClick: () => navigate("/") },
                      { title: "Salary", onClick: () => navigate("/salary") },
                      { title: "Bonus" },
                    ]}
                  />
                </div>
              </Flex>
              <Space>
                <Button
                  type="primary"
                  icon={<SyncOutlined spin={calculating} />}
                  onClick={handleSyncAll}
                  loading={calculating}
                  style={{ height: 32 }}
                >
                  Sync &amp; Recalculate
                </Button>
              </Space>
            </Flex>
          )}
        </Col>
      </Row>

      {/* ── Filters Card (matching PayrollRuns.tsx layout & style) ── */}
      <Card
        style={{ marginBottom: 24 }}
        styles={{ body: { padding: isMobile ? "16px" : "16px 24px" } }}
      >
        <div style={{ display: "flex", alignItems: "flex-end", gap: 16, flexWrap: "wrap" }}>
          {/* Branch */}
          <div style={{ width: isMobile ? "100%" : 180 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Branch</div>
            <Select
              placeholder="All Branches"
              allowClear
              showSearch
              optionFilterProp="label"
              style={{ width: "100%" }}
              value={selectedBranch}
              onChange={(val) => setSelectedBranch(val ?? undefined)}
              options={branches.map((b: any) => ({
                label: b.branchName
                  ? `${b.branchName}${b.branchCode ? ` (${b.branchCode})` : ""}`
                  : b.name || b.branchName,
                value: b.branchId || b.id,
              }))}
            />
          </div>

          {/* Division */}
          <div style={{ width: isMobile ? "100%" : 180 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Division</div>
            <Select
              placeholder="All Divisions"
              allowClear
              showSearch
              optionFilterProp="label"
              style={{ width: "100%" }}
              value={selectedDivision}
              onChange={(val) => {
                setSelectedDivision(val ?? undefined);
                setSelectedDepartment(undefined);
              }}
              options={divisions.map((d) => ({ label: d.name, value: d.id }))}
            />
          </div>

          {/* Department */}
          <div style={{ width: isMobile ? "100%" : 180 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Department</div>
            <Select
              placeholder="All Departments"
              allowClear
              showSearch
              optionFilterProp="label"
              style={{ width: "100%" }}
              value={selectedDepartment}
              onChange={(val) => setSelectedDepartment(val ?? undefined)}
              options={filteredDepartments.map((d) => ({ label: d.name, value: d.id }))}
            />
          </div>

          {/* Designation */}
          <div style={{ width: isMobile ? "100%" : 180 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Designation</div>
            <Select
              placeholder="All Designations"
              allowClear
              showSearch
              optionFilterProp="label"
              style={{ width: "100%" }}
              value={selectedDesignation}
              onChange={(val) => setSelectedDesignation(val ?? undefined)}
              options={designations.map((d) => ({ label: d.name, value: d.id }))}
            />
          </div>

          {/* Search */}
          <div style={{ flex: 1, minWidth: isMobile ? "100%" : 200 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Search</div>
            <Input
              placeholder="Search by Emp. No or Name..."
              prefix={<SearchOutlined style={{ color: "#bfbfbf" }} />}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onPressEnter={handleSearch}
              allowClear
              style={{ width: "100%", height: "32px" }}
            />
          </div>

          {/* Salary Category */}
          <div style={{ width: isMobile ? "100%" : 180 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Salary Category</div>
            <Select
              placeholder="All Categories"
              allowClear
              showSearch
              optionFilterProp="label"
              style={{ width: "100%" }}
              value={selectedCategory}
              onChange={(val) => setSelectedCategory(val ?? undefined)}
              options={categories.map((c: any) => ({
                label: c.categoryName || c.name,
                value: c.categoryId || c.id,
              }))}
            />
          </div>

          {/* Status */}
          <div style={{ width: isMobile ? "100%" : 160 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Status</div>
            <Select
              placeholder="All Statuses"
              style={{ width: "100%" }}
              allowClear
              value={selectedStatus}
              onChange={(val) => setSelectedStatus(val ?? undefined)}
              options={[
                { value: "PAID", label: "Paid" },
                { value: "CALCULATED", label: "Calculated" },
                { value: "PENDING", label: "Pending" },
              ]}
            />
          </div>

          {/* Bonus Year */}
          <div style={{ width: isMobile ? "100%" : 160 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Bonus Year</div>
            <Select
              value={selectedYear}
              onChange={(val) => {
                setSelectedYear(val);
                fetchBonusRecords(1, pagination.pageSize, searchTerm, selectedBranch, selectedDivision, selectedDepartment, selectedDesignation, selectedCategory, selectedStatus, selectedCompany, val);
              }}
              style={{ width: "100%", height: "32px" }}
              suffixIcon={<CalendarOutlined />}
              options={yearOptions.map((y) => ({
                label: `Year ${y}`,
                value: y,
              }))}
            />
          </div>

          {/* Records to load */}
          <div style={{ width: isMobile ? "100%" : 140 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Records to load</div>
            <Select
              value={pagination.pageSize}
              onChange={(v) => {
                setPagination((prev) => ({ ...prev, pageSize: v }));
                fetchBonusRecords(1, v, searchTerm, selectedBranch, selectedDivision, selectedDepartment, selectedDesignation, selectedCategory, selectedStatus, selectedCompany, selectedYear);
              }}
              style={{ width: "100%" }}
              options={[
                { value: 10, label: "10" },
                { value: 25, label: "25" },
                { value: 50, label: "50" },
                { value: 100, label: "100" },
                { value: 200, label: "200" },
              ]}
            />
          </div>

          {/* Actions */}
          <div>
            <Space>
              <Button
                type="primary"
                icon={<SearchOutlined />}
                onClick={handleSearch}
                loading={loading}
                style={{ height: "32px" }}
                title="Apply"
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
            </Space>
          </div>

          {(selectedBranch !== undefined ||
            selectedDivision !== undefined ||
            selectedDepartment !== undefined ||
            selectedDesignation !== undefined ||
            selectedCategory !== undefined ||
            selectedStatus !== undefined ||
            searchTerm) && (
            <div style={{ paddingBottom: 6 }}>
              <Text type="secondary" style={{ fontSize: 12 }}>
                Showing <strong>{records.length}</strong> of {pagination.total} records
              </Text>
            </div>
          )}
        </div>
      </Card>

      {/* Table Card */}
      <Card>
        {/* Card Header / Toolbar */}
        <Flex
          justify="space-between"
          align="center"
          wrap="wrap"
          gap="middle"
          style={{ marginBottom: 16 }}
        >
          <Flex align="center" gap="small">
            <Text strong style={{ fontSize: 16 }}>
              Employee Bonus Register ({selectedYear})
            </Text>
            {selectedRowKeys.length > 0 && (
              <Tag color="blue" style={{ marginLeft: 8 }}>
                {selectedRowKeys.length} selected
              </Tag>
            )}
          </Flex>

          {/* Top-Right Calculate & Reset buttons */}
          <Space wrap>
            <Button
              type="primary"
              icon={<CalculatorOutlined />}
              loading={calculating}
              onClick={handleCalculateSelected}
            >
              Calculate {selectedRowKeys.length > 0 ? `(${selectedRowKeys.length})` : ""}
            </Button>

            {selectedRowKeys.length > 0 ? (
              <Popconfirm
                title="Reset Calculation"
                description={`Are you sure you want to reset bonus calculation for ${selectedRowKeys.length} selected employee(s)? Paid amount will be set back to ₹0.00.`}
                onConfirm={handleResetPayoutSelected}
                okText="Yes, Reset"
                cancelText="Cancel"
              >
                <Button
                  danger
                  icon={<UndoOutlined />}
                  loading={resetting}
                >
                  Reset ({selectedRowKeys.length})
                </Button>
              </Popconfirm>
            ) : (
              <Button
                icon={<UndoOutlined />}
                loading={resetting}
                onClick={() => toastService.warning("Please select at least one employee to reset")}
              >
                Reset
              </Button>
            )}
          </Space>
        </Flex>

        <Table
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
              fetchBonusRecords(
                page,
                pageSize,
                searchTerm,
                selectedBranch,
                selectedDivision,
                selectedDepartment,
                selectedDesignation,
                selectedCategory,
                selectedStatus,
                selectedCompany,
                selectedYear
              ),
          }}
          scroll={{ x: 1500 }}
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

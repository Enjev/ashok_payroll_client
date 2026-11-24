import React, { useEffect, useState } from "react";
import dayjs from "dayjs";
import {
  Table,
  Button,
  Card,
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
  Statistic,
  DatePicker,
  Upload,
  Modal,
} from "antd";
import {
  HomeOutlined,
  SearchOutlined,
  ReloadOutlined,
  EyeOutlined,
  EditOutlined,
  CheckCircleOutlined,
  CalculatorOutlined,
  UndoOutlined,
  ArrowLeftOutlined,
  TeamOutlined,
  UploadOutlined,
  DownloadOutlined,
  SyncOutlined,
} from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import { useNavigate } from "react-router-dom";
import { leaveService, superAdmin } from "../../../services/api.services";
import toastService from "../../../utils/toastService";
import { usePageTitle } from "../../../hooks/usePageTitle";
import ViewEarnedLeaveHistoryModal from "./Dialog/ViewEarnedLeaveHistoryModal";
import EditEarnedLeaveModal from "./Dialog/EditEarnedLeaveModal";
import GrantElModal from "./Dialog/GrantElModal";
import BackfillElModal from "./Dialog/BackfillElModal";
import "./EarnedLeave.css";
import { getErrorMessage } from '../../../utils/errorMessage';

const { Title, Text } = Typography;
const { Option } = Select;

interface EarnedLeaveRow {
  empNo: string;
  empName: string;
  department?: string;
  designation?: string;
  branch?: string;
  dateOfJoining?: string;
  category: string;
  openingAsOfMonth?: string | null;
  openingWorkedDays?: number | null;
  openingRemainingDays?: number | null;
  openingElBalance?: number | null;
  openingMissing: boolean;
  latestLedgerMonth?: string | null;
  cumWorkedDays: number;
  remainingDays: number;
  elBalance: number;
  eligible: boolean;
  daysToEligible: number;
  salaryRate: number;
  grantId?: number | null;
  grantPayMonth?: string | null;
  grantDays?: number | null;
  grantAmount?: number | null;
  grantStatus?: "PENDING" | "PAID" | "CANCELLED" | null;
  grantPaymentMode?: "PAYSLIP" | "SEPARATE" | null;
}

const EarnedLeave: React.FC = () => {
  usePageTitle("Earned Leave (EL) Calculation");
  const navigate = useNavigate();
  const screens = Grid.useBreakpoint();
  const isMobile = !screens.md;

  // Pay month (YYYY-MM): which month's grants the list shows and the Grant EL dialog defaults to.
  const [payMonth, setPayMonth] = useState<string>(dayjs().format("YYYY-MM"));

  const [loading, setLoading] = useState<boolean>(false);
  const [importing, setImporting] = useState<boolean>(false);
  const [records, setRecords] = useState<EarnedLeaveRow[]>([]);
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);

  // Filters
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [selectedBranch, setSelectedBranch] = useState<number | null>(null);
  const [selectedDivision, setSelectedDivision] = useState<number | null>(null);
  const [selectedDept, setSelectedDept] = useState<number | null>(null);
  const [selectedDesignation, setSelectedDesignation] = useState<number | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
  const [selectedGender, setSelectedGender] = useState<number | null>(null);
  const [selectedAccommodation, setSelectedAccommodation] = useState<number | null>(null);
  const [selectedEligibility, setSelectedEligibility] = useState<string | undefined>(undefined);

  // Lookups
  const [branches, setBranches] = useState<any[]>([]);
  const [divisions, setDivisions] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [designations, setDesignations] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [genders, setGenders] = useState<any[]>([]);
  const [accommodations, setAccommodations] = useState<any[]>([]);

  // Pagination
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0,
  });

  // Modals
  const [viewModalOpen, setViewModalOpen] = useState(false);
  const [selectedEmpNo, setSelectedEmpNo] = useState<string | null>(null);

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editRecord, setEditRecord] = useState<any | null>(null);

  const [grantModalOpen, setGrantModalOpen] = useState(false);
  const [grantTargets, setGrantTargets] = useState<EarnedLeaveRow[]>([]);
  const [backfillOpen, setBackfillOpen] = useState(false);
  const [selectedRows, setSelectedRows] = useState<EarnedLeaveRow[]>([]);

  useEffect(() => {
    loadLookups();
  }, []);

  useEffect(() => {
    setSelectedRowKeys([]);
    setSelectedRows([]);
    fetchEarnedLeaves(1, pagination.pageSize);
  }, [payMonth]);

  const processLookup = (res: any) => {
    const raw = (() => {
      if (!res) return [];
      if (Array.isArray(res)) return res;
      if (res.data !== undefined && Array.isArray(res.data)) return res.data;
      if (res.data?.content && Array.isArray(res.data.content)) return res.data.content;
      return [];
    })();
    return raw
      .map((item: any) => ({
        id: item.lookupId ?? item.id ?? item.value,
        name: item.lookupValue ?? item.name ?? item.label ?? item.value,
        parentId: item.parentId || item.parentLookupId || item.divId || item.divisionId || item.parentLookup?.lookupId,
      }))
      .filter((item: any) => item.id != null && item.name != null);
  };

  const loadLookups = async () => {
    try {
      const [branchRes, divRes, deptRes, desigRes, catRes, genderRes, accomRes] = await Promise.allSettled([
        superAdmin.getActiveBranches(),
        superAdmin.getCommonLookups("DIV"),
        superAdmin.getCommonLookups("DEPT"),
        superAdmin.getCommonLookups("DESG"),
        superAdmin.getAllCategories(),
        superAdmin.getCommonLookups("GENDER"),
        superAdmin.getCommonLookups("ACCOMMODATION"),
      ]);

      if (branchRes.status === "fulfilled" && branchRes.value) {
        const raw = (() => {
          const r = branchRes.value;
          if (Array.isArray(r)) return r;
          if (r?.data && Array.isArray(r.data)) return r.data;
          return [];
        })();
        setBranches(raw.map((b: any) => ({ id: b.branchId || b.id, name: b.branchName || b.name })));
      }

      if (divRes.status === "fulfilled") setDivisions(processLookup(divRes.value));
      if (deptRes.status === "fulfilled") setDepartments(processLookup(deptRes.value));
      if (desigRes.status === "fulfilled") setDesignations(processLookup(desigRes.value));

      if (catRes.status === "fulfilled" && catRes.value) {
        const raw = (() => {
          const r = catRes.value;
          if (Array.isArray(r)) return r;
          if (r?.data && Array.isArray(r.data)) return r.data;
          return [];
        })();
        setCategories(raw.map((c: any) => ({ id: c.id, name: c.categoryName })));
      }

      if (genderRes.status === "fulfilled") setGenders(processLookup(genderRes.value));
      if (accomRes.status === "fulfilled") setAccommodations(processLookup(accomRes.value));
    } catch (err) {
      console.error("Error loading lookups:", err);
    }
  };



  const fetchEarnedLeaves = async (page: number = 1, size: number = 10) => {
    setLoading(true);
    try {
      const params: any = {
        payMonth,
        searchTerm: searchTerm.trim() || undefined,
        branchId: selectedBranch || undefined,
        divisionId: selectedDivision || undefined,
        departmentId: selectedDept || undefined,
        designationId: selectedDesignation || undefined,
        categoryId: selectedCategory || undefined,
        gender: selectedGender || undefined,
        accommodationId: selectedAccommodation || undefined,
        eligibilityStatus: selectedEligibility,
        page: page - 1,
        size,
      };

      const res = await leaveService.getEarnedLeaves(params);
      if (res?.status && res.data) {
        const list = res.data.content || [];
        setRecords(list);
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
      toastService.error(getErrorMessage(error, "Failed to load Earned Leave records"));
      setRecords([]);
    } finally {
      setLoading(false);
    }
  };

  const handleImportFile = async (file: File) => {
    setImporting(true);
    try {
      const res = await leaveService.importElOpening(file);
      const result = res?.data;
      if (result && result.failed > 0) {
        Modal.warning({
          title: `${result.imported} imported, ${result.failed} rejected`,
          width: 640,
          content: (
            <div style={{ maxHeight: 320, overflow: "auto", marginTop: 8 }}>
              {(result.errors || []).map((e: string) => (
                <div key={e} style={{ fontSize: 13, padding: "2px 0" }}>
                  {e}
                </div>
              ))}
            </div>
          ),
        });
      } else {
        toastService.success(res?.message || "Opening values imported");
      }
      fetchEarnedLeaves(1, pagination.pageSize);
    } catch (error: any) {
      toastService.error(getErrorMessage(error, "Failed to import opening values"));
    } finally {
      setImporting(false);
    }
  };

  const handleDownloadTemplate = async () => {
    try {
      const blob = await leaveService.downloadElOpeningTemplate();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "el-opening-template.xlsx";
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (error: any) {
      toastService.error(getErrorMessage(error, "Failed to download the template"));
    }
  };

  const openGrant = (rows: EarnedLeaveRow[]) => {
    setGrantTargets(rows);
    setGrantModalOpen(true);
  };

  const handleCancelGrant = async (grantId: number) => {
    try {
      const res = await leaveService.cancelElGrant(grantId);
      toastService.success(res?.message || "EL grant cancelled");
      fetchEarnedLeaves(pagination.current, pagination.pageSize);
    } catch (error: any) {
      toastService.error(getErrorMessage(error, "Failed to cancel the EL grant"));
    }
  };

  const handleSearch = () => {
    setSelectedRowKeys([]);
    fetchEarnedLeaves(1, pagination.pageSize);
  };

  const handleResetFilters = () => {
    setSearchTerm("");
    setSelectedBranch(null);
    setSelectedDivision(null);
    setSelectedDept(null);
    setSelectedDesignation(null);
    setSelectedCategory(null);
    setSelectedGender(null);
    setSelectedAccommodation(null);
    setSelectedEligibility(undefined);
    setSelectedRowKeys([]);
    setTimeout(() => {
      fetchEarnedLeaves(1, pagination.pageSize);
    }, 50);
  };

  const handleView = (record: EarnedLeaveRow) => {
    setSelectedEmpNo(record.empNo);
    setViewModalOpen(true);
  };

  const handleEdit = (record: EarnedLeaveRow) => {
    setEditRecord(record);
    setEditModalOpen(true);
  };

  // Stats derived from the rows on screen
  const totalCount = pagination.total;
  const eligibleCount = records.filter((r) => r.eligible).length;
  const grantedCount = records.filter((r) => r.grantId != null).length;

  const money = (v: number | undefined | null) =>
    `₹${Number(v || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`;

  const columns: ColumnsType<EarnedLeaveRow> = [
    {
      title: "Emp ID",
      dataIndex: "empNo",
      key: "empNo",
      width: 90,
      fixed: "left",
      render: (text) => <span style={{ fontWeight: 600, color: "#0284c7" }}>{text}</span>,
    },
    {
      title: "Employee Name",
      dataIndex: "empName",
      key: "empName",
      width: 180,
      fixed: "left",
      render: (text, record) => (
        <div>
          <div style={{ fontWeight: 500, color: "#0f172a" }}>{text}</div>
          {record.openingMissing && (
            <Tooltip title="No opening values imported. Set them if this employee joined before the cut-over.">
              <Tag color="orange" style={{ fontSize: 10, padding: "0 4px", marginTop: 2 }}>
                No opening
              </Tag>
            </Tooltip>
          )}
        </div>
      ),
    },
    {
      title: "Date of Joining",
      dataIndex: "dateOfJoining",
      key: "dateOfJoining",
      width: 130,
      render: (val) => (
        <span style={{ color: "#475569", fontSize: 13 }}>
          {val ? (dayjs(val).isValid() ? dayjs(val).format("DD MMM YYYY") : val) : "-"}
        </span>
      ),
    },
    {
      title: "Opening (as of)",
      key: "opening",
      width: 150,
      align: "center",
      render: (_, r) =>
        r.openingAsOfMonth ? (
          <Tooltip
            title={`Worked ${r.openingWorkedDays} · remaining ${r.openingRemainingDays} · EL ${r.openingElBalance}`}
          >
            <span style={{ color: "#475569" }}>{dayjs(r.openingAsOfMonth + "-01").format("MMM YYYY")}</span>
          </Tooltip>
        ) : (
          <span style={{ color: "#94a3b8" }}>Not set</span>
        ),
    },
    {
      title: (
        <Tooltip title="Present, On-Duty, half-days and worked holidays since joining. EL becomes available at 240.">
          <span style={{ cursor: "help" }}>Worked Days</span>
        </Tooltip>
      ),
      dataIndex: "cumWorkedDays",
      key: "cumWorkedDays",
      width: 140,
      align: "center",
      render: (val, record) => (
        <div>
          <span style={{ fontWeight: 700, fontSize: 13, color: record.eligible ? "#059669" : "#d97706" }}>
            {Number(val || 0).toFixed(1)}
          </span>
          <div>
            {record.eligible ? (
              <Tag color="success" style={{ fontSize: 10, margin: 0 }}>
                ≥ 240 days
              </Tag>
            ) : (
              <Tag color="warning" style={{ fontSize: 10, margin: 0 }}>
                {Number(record.daysToEligible || 0).toFixed(1)} to go
              </Tag>
            )}
          </div>
        </div>
      ),
    },
    {
      title: "Remaining Days",
      dataIndex: "remainingDays",
      key: "remainingDays",
      width: 120,
      align: "center",
      render: (val) => <span style={{ fontWeight: 600, color: "#475569" }}>{Number(val || 0).toFixed(1)}</span>,
    },
    {
      title: "EL Balance",
      dataIndex: "elBalance",
      key: "elBalance",
      width: 120,
      align: "center",
      render: (val, record) =>
        record.eligible ? (
          <span style={{ fontWeight: 700, fontSize: 14, color: "#9333ea" }}>{Number(val || 0)}</span>
        ) : (
          <Tooltip title={`${Number(val || 0)} day(s) are accruing and unlock at 240 worked days.`}>
            <Tag style={{ margin: 0 }}>Nil</Tag>
          </Tooltip>
        ),
    },
    {
      title: "Rate / Day",
      dataIndex: "salaryRate",
      key: "salaryRate",
      width: 120,
      align: "right",
      render: (val, record) => (
        <div>
          <div style={{ fontWeight: 600, color: "#0f172a" }}>{money(val)}</div>
          <div style={{ fontSize: 10, color: "#64748b" }}>
            {record.category?.toUpperCase()?.includes("STAFF") ? "30% Staff" : "Worker Rate"}
          </div>
        </div>
      ),
    },
    {
      title: `Granted (${dayjs(payMonth + "-01").format("MMM YYYY")})`,
      key: "grant",
      width: 170,
      align: "center",
      render: (_, r) =>
        r.grantId == null ? (
          <span style={{ color: "#94a3b8" }}>-</span>
        ) : (
          <div>
            <span style={{ fontWeight: 700, color: "#0f172a" }}>
              {Number(r.grantDays)} day(s) · {money(r.grantAmount)}
            </span>
            <div>
              {r.grantStatus === "PAID" ? (
                <Tag color="success" icon={<CheckCircleOutlined />} style={{ margin: 0 }}>
                  {r.grantPaymentMode === "SEPARATE" ? "Paid separately" : "Paid on payslip"}
                </Tag>
              ) : (
                <Tag color="processing" style={{ margin: 0 }}>
                  {r.grantPaymentMode === "SEPARATE" ? "Awaiting payment" : "For next payslip"}
                </Tag>
              )}
            </div>
          </div>
        ),
    },
    {
      title: "Actions",
      key: "actions",
      fixed: "right",
      width: 150,
      align: "center",
      render: (_, record) => (
        <Space size={4}>
          <Tooltip title="Month-by-month ledger">
            <Button
              type="text"
              size="small"
              icon={<EyeOutlined style={{ color: "#2563eb", fontSize: 16 }} />}
              onClick={() => handleView(record)}
            />
          </Tooltip>
          <Tooltip title="Set opening values">
            <Button
              type="text"
              size="small"
              icon={<EditOutlined style={{ color: "#1890ff", fontSize: 16 }} />}
              onClick={() => handleEdit(record)}
            />
          </Tooltip>
          {record.eligible && record.grantId == null && Number(record.elBalance) > 0 && (
            <Tooltip title="Grant EL">
              <Button
                type="text"
                size="small"
                icon={<CalculatorOutlined style={{ color: "#16a34a", fontSize: 16 }} />}
                onClick={() => openGrant([record])}
              />
            </Tooltip>
          )}
          {record.grantId != null && record.grantStatus === "PENDING" && (
            <Popconfirm
              title="Cancel EL grant"
              description={`Remove the ${Number(record.grantDays)} day grant for ${record.empName}?`}
              onConfirm={() => handleCancelGrant(record.grantId as number)}
              okText="Cancel grant"
              cancelText="Keep"
              okButtonProps={{ danger: true }}
            >
              <Tooltip title="Cancel grant">
                <Button type="text" size="small" icon={<UndoOutlined style={{ color: "#dc2626", fontSize: 14 }} />} />
              </Tooltip>
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  const headerActions = (
    <Space size="middle" wrap>
      <div style={{ display: "flex", alignItems: "center", gap: 8, background: "#ffffff", padding: "6px 12px", borderRadius: 8, border: "1px solid #cbd5e1" }}>
        <Text strong style={{ color: "#334155" }}>Pay Month:</Text>
        <DatePicker
          picker="month"
          allowClear={false}
          value={dayjs(payMonth + "-01")}
          format="MMM YYYY"
          onChange={(d) => {
            if (!d) return;
            setPayMonth(d.format("YYYY-MM"));
            setSelectedRowKeys([]);
            setSelectedRows([]);
          }}
          style={{ width: 130 }}
        />
      </div>
      <Tooltip title="For months finalized before EL was set up. Later months are added automatically.">
        <Button icon={<SyncOutlined />} onClick={() => setBackfillOpen(true)}>
          Calculate from finalized months
        </Button>
      </Tooltip>
      <Button icon={<DownloadOutlined />} onClick={handleDownloadTemplate}>
        Opening template
      </Button>
      <Upload
        accept=".xlsx,.xls"
        showUploadList={false}
        beforeUpload={(file) => {
          handleImportFile(file as File);
          return false;
        }}
      >
        <Button type="primary" icon={<UploadOutlined />} loading={importing} style={{ background: "#2563eb" }}>
          Import opening values
        </Button>
      </Upload>
    </Space>
  );

  return (
    <div className="earned-leave-container">
      {/* Header Row */}
      <Row gutter={[16, 16]} align="middle" style={{ marginBottom: 24 }}>
        <Col xs={24}>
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
                                    Earned Leave (EL) Calculation
                                  </Title>
                                  <Breadcrumb
                                    style={{ marginTop: 4 }}
                                    items={[
                                      { title: <HomeOutlined />, onClick: () => navigate("/") },
                                      { title: "Leave", onClick: () => navigate("/leave/calendar") },
                                      { title: "Earned Leave Calculation" },
                                    ]}
                                  />
                                </div>
                </Flex>
                {headerActions}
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
                    Earned Leave (EL) Calculation
                  </Title>
                  <Breadcrumb
                    style={{ marginTop: 4 }}
                    items={[
                      { title: <HomeOutlined />, onClick: () => navigate("/") },
                      { title: "Leave", onClick: () => navigate("/leave/calendar") },
                      { title: "Earned Leave Calculation" },
                    ]}
                  />
                </div>
              </Flex>
              {headerActions}
            </Flex>
          )}
        </Col>
      </Row>

      {/* Stats Cards */}
      <Row gutter={16} style={{ marginBottom: 24 }}>
        <Col xs={24} sm={8}>
          <Card className="stats-card">
            <Statistic title="Total Employees" value={totalCount} prefix={<TeamOutlined />} />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card className="stats-card">
            <Statistic
              title="Eligible (≥ 240 days, this page)"
              value={eligibleCount}
              valueStyle={{ color: "#059669" }}
              prefix={<CheckCircleOutlined />}
            />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card className="stats-card">
            <Statistic
              title="EL granted this month (this page)"
              value={grantedCount}
              valueStyle={{ color: "#2563eb" }}
              prefix={<CalculatorOutlined />}
            />
          </Card>
        </Col>
      </Row>

      {/* Filter Bar — AttendanceDecide style */}
      <Card className="filter-card">
        <div className="filter-container">
          {/* Branch */}
          <div className="filter-item-160">
            <div className="filter-label">Branch</div>
            <Select
              placeholder="All Branches"
              allowClear
              showSearch
              optionFilterProp="label"
              className="w-100"
              value={selectedBranch}
              onChange={(v) => setSelectedBranch(v ?? null)}
              options={branches.map((b) => ({ label: b.name, value: b.id }))}
            />
          </div>

          {/* Division */}
          <div className="filter-item-160">
            <div className="filter-label">Division</div>
            <Select
              placeholder="All Divisions"
              allowClear
              showSearch
              optionFilterProp="label"
              className="w-100"
              value={selectedDivision}
              onChange={(v) => {
                setSelectedDivision(v ?? null);
                setSelectedDept(null);
              }}
              options={divisions.map((d) => ({ label: d.name, value: d.id }))}
            />
          </div>

          {/* Department */}
          <div className="filter-item-160">
            <div className="filter-label">Department</div>
            <Select
              placeholder="All Departments"
              allowClear
              showSearch
              optionFilterProp="label"
              className="w-100"
              value={selectedDept}
              onChange={(v) => setSelectedDept(v ?? null)}
              options={departments.map((d) => ({ label: d.name, value: d.id }))}
            />
          </div>

          {/* Designation */}
          <div className="filter-item-160">
            <div className="filter-label">Designation</div>
            <Select
              placeholder="All Designations"
              allowClear
              showSearch
              optionFilterProp="label"
              className="w-100"
              value={selectedDesignation}
              onChange={(v) => setSelectedDesignation(v ?? null)}
              options={designations.map((d) => ({ label: d.name, value: d.id }))}
            />
          </div>

          {/* Salary Category */}
          <div className="filter-item-160">
            <div className="filter-label">Salary Category</div>
            <Select
              placeholder="All Categories"
              allowClear
              showSearch
              optionFilterProp="label"
              className="w-100"
              value={selectedCategory}
              onChange={(v) => setSelectedCategory(v ?? null)}
              options={categories.map((c) => ({ label: c.name, value: c.id }))}
            />
          </div>

          {/* Gender */}
          <div className="filter-item-140">
            <div className="filter-label">Gender</div>
            <Select
              placeholder="All Genders"
              allowClear
              showSearch
              optionFilterProp="label"
              className="w-100"
              value={selectedGender}
              onChange={(v) => setSelectedGender(v ?? null)}
              options={genders.map((g) => ({ label: g.name, value: g.name }))}
            />
          </div>

          {/* Accommodation */}
          <div className="filter-item-160">
            <div className="filter-label">Accommodation</div>
            <Select
              placeholder="All"
              allowClear
              showSearch
              optionFilterProp="label"
              className="w-100"
              value={selectedAccommodation}
              onChange={(v) => setSelectedAccommodation(v ?? null)}
              options={accommodations.map((a) => ({ label: a.name, value: a.id }))}
            />
          </div>

          {/* Search */}
          <div className="filter-item-220">
            <div className="filter-label">Search</div>
            <Input
              placeholder="Search by Emp No or Name..."
              prefix={<SearchOutlined style={{ color: "#bfbfbf", fontSize: 14 }} />}
              allowClear
              className="w-100 h-32"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onPressEnter={handleSearch}
            />
          </div>

          {/* Actions */}
          <div className="filter-actions">
            <Button icon={<SearchOutlined />} type="primary" onClick={handleSearch}>
              Apply
            </Button>
            <Button icon={<ReloadOutlined />} onClick={handleResetFilters}>
              Reset
            </Button>
          </div>
        </div>
      </Card>

      {/* Main Table */}
      <Card className="el-table-card">
        <div className="el-table-card-toolbar">
          <Flex align="center" gap="middle">
            <Text strong style={{ fontSize: 15, color: "#0f172a" }}>
              Employee EL Position — grants for {dayjs(payMonth + "-01").format("MMM YYYY")}
            </Text>
            {selectedRowKeys.length > 0 && (
              <Flex align="center" gap="small">
                <Tag color="blue" style={{ borderRadius: 12, padding: "2px 10px", margin: 0, fontWeight: 500 }}>
                  {selectedRowKeys.length} employee(s) selected
                </Tag>
                <Button
                  type="link"
                  size="small"
                  onClick={() => {
                    setSelectedRowKeys([]);
                    setSelectedRows([]);
                  }}
                  style={{ padding: 0 }}
                >
                  Clear
                </Button>
              </Flex>
            )}
          </Flex>

          <Button
            type="primary"
            icon={<CalculatorOutlined />}
            disabled={selectedRowKeys.length === 0}
            onClick={() => openGrant(selectedRows)}
            style={{
              background: selectedRowKeys.length > 0 ? "#16a34a" : undefined,
              borderColor: selectedRowKeys.length > 0 ? "#16a34a" : undefined,
              fontWeight: 600,
            }}
          >
            Grant EL {selectedRowKeys.length > 0 ? `(${selectedRowKeys.length})` : ""}
          </Button>
        </div>

        <Table
          className="el-table"
          rowKey="empNo"
          rowSelection={{
            preserveSelectedRowKeys: true,
            selectedRowKeys,
            onChange: (keys: React.Key[], rows: EarnedLeaveRow[]) => {
              setSelectedRowKeys(keys);
              setSelectedRows(rows);
            },
            selections: [
              Table.SELECTION_ALL,
              Table.SELECTION_INVERT,
              Table.SELECTION_NONE,
            ],
          }}
          columns={columns}
          dataSource={records}
          loading={loading}
          pagination={{
            current: pagination.current,
            pageSize: pagination.pageSize,
            total: pagination.total,
            showSizeChanger: true,
            pageSizeOptions: ["10", "20", "50", "100"],
            showTotal: (total, range) =>
              `${range[0]}-${range[1]} of ${total} employees ${
                selectedRowKeys.length > 0 ? `• ${selectedRowKeys.length} selected` : ""
              }`,
            onChange: (page, pageSize) => fetchEarnedLeaves(page, pageSize),
          }}
          scroll={{ x: 1500 }}
        />
      </Card>

      {/* Month-by-month ledger */}
      <ViewEarnedLeaveHistoryModal
        open={viewModalOpen}
        empNo={selectedEmpNo}
        initialYear={Number(payMonth.slice(0, 4))}
        onCancel={() => {
          setViewModalOpen(false);
          setSelectedEmpNo(null);
        }}
      />

      {/* Opening values (carried over from the old system) */}
      <EditEarnedLeaveModal
        open={editModalOpen}
        record={editRecord}
        onCancel={() => {
          setEditModalOpen(false);
          setEditRecord(null);
        }}
        onSuccess={() => fetchEarnedLeaves(pagination.current, pagination.pageSize)}
      />

      {/* Catch-up for months finalized before the EL ledger existed */}
      <BackfillElModal
        open={backfillOpen}
        onCancel={() => setBackfillOpen(false)}
        onSuccess={() => fetchEarnedLeaves(pagination.current, pagination.pageSize)}
      />

      {/* Grant EL: lands on the chosen month's payslip */}
      <GrantElModal
        open={grantModalOpen}
        employees={grantTargets}
        defaultPayMonth={payMonth}
        onCancel={() => setGrantModalOpen(false)}
        onSuccess={() => {
          setSelectedRowKeys([]);
          setSelectedRows([]);
          fetchEarnedLeaves(pagination.current, pagination.pageSize);
        }}
      />
    </div>
  );
};

export default EarnedLeave;

import React, { useEffect, useState, useRef } from "react";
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
  Grid,
} from "antd";
import {
  HomeOutlined,
  ArrowLeftOutlined,
  CalendarOutlined,
  SearchOutlined,
  ReloadOutlined,
  EyeOutlined,
  DeleteOutlined,
  SyncOutlined,
  CalculatorOutlined,
  SaveOutlined,
  UndoOutlined,
  InfoCircleOutlined,
  FilePdfOutlined,
} from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import { useNavigate } from "react-router-dom";
import { overtimeCalculationService, superAdmin } from "../../../services/api.services";
import toastService from "../../../utils/toastService";
import { usePageTitle } from "../../../hooks/usePageTitle";
import ViewDaywiseOvertimeModal from "./Dialog/ViewDaywiseOvertimeModal";
import WarningDialog from "../../../components/WarningDialog";
import "../ApprovalOvertime/OvertimeApprovals.css";
import "./OvertimePayment.css";
import { useAutoSelectSingleState } from "../../../hooks/useAutoSelectSingle";
import { useAuth } from "../../../route/AppContext";
import { fetchAllPages } from "../../../utils/fetchAllPages";
import { viewJsPdf } from "../../../utils/viewJsPdf";
import { buildOvertimePaySheet, pickPaySheetRows } from "./overtimePaySheet";

const { Title, Text } = Typography;
const { Option } = Select;
const { useBreakpoint } = Grid;

export interface OvertimeCalculationRow {
  id: number;
  empNo: string;
  empName: string;
  division?: string;
  department: string;
  designation: string;
  branchName: string;
  companyName: string;
  companyId: number;
  salaryCategoryId: number;
  salaryCategoryName: string;
  salaryType: string;
  calculationYear: number;
  calculationMonth: number;
  baseSalary: number;
  dailySalary: number;
  workingHoursPerDay: number;
  hourlySalary: number;
  overtimeMinutes: number;
  overtimeHours: number;
  rateMultiplier: string;
  multiplierValue: number;
  overtimeAmount: number;
  paidAmount: number;
  status: string;
  isSaved: boolean;
  calculationDate?: string;
  remarks?: string;
}

const monthsList = [
  { value: 1, label: "January" },
  { value: 2, label: "February" },
  { value: 3, label: "March" },
  { value: 4, label: "April" },
  { value: 5, label: "May" },
  { value: 6, label: "June" },
  { value: 7, label: "July" },
  { value: 8, label: "August" },
  { value: 9, label: "September" },
  { value: 10, label: "October" },
  { value: 11, label: "November" },
  { value: 12, label: "December" },
];

const OvertimePayment: React.FC = () => {
  usePageTitle("Overtime Payment");
  const navigate = useNavigate();
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  const { hasPermission } = useAuth();
  const canExport = hasPermission("OVERTIME_PAYMENT:EXPORT") || hasPermission("OVERTIME:EXPORT");

  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;

  const linkMonth = (new URLSearchParams(window.location.search).get("month") || "").match(/^(\d{4})-(\d{2})$/);
  const [selectedYear, setSelectedYear] = useState<number>(linkMonth ? Number(linkMonth[1]) : currentYear);
  const [selectedMonth, setSelectedMonth] = useState<number>(linkMonth ? Number(linkMonth[2]) : currentMonth);
  const [selectedCompany, setSelectedCompany] = useState<number | undefined>(undefined);
  const [rateMultiplierFilter, setRateMultiplierFilter] = useState<string | undefined>(undefined);
  const [minOvertimeHours, setMinOvertimeHours] = useState<number | undefined>(1.0);

  const [loading, setLoading] = useState<boolean>(false);
  const [calculating, setCalculating] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);
  const [resetting, setResetting] = useState<boolean>(false);
  const [deleting, setDeleting] = useState<boolean>(false);
  const [records, setRecords] = useState<OvertimeCalculationRow[]>([]);
  const [exporting, setExporting] = useState<boolean>(false);
  // The filters behind the rows on screen, so the PDF is not affected by a filter not yet applied.
  const appliedParamsRef = useRef<any>(null);
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);

  // Filters
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [selectedBranch, setSelectedBranch] = useState<number | undefined>(undefined);
  const [selectedDivision, setSelectedDivision] = useState<number | undefined>(undefined);
  const [selectedDepartment, setSelectedDepartment] = useState<number | undefined>(undefined);
  const [selectedDesignation, setSelectedDesignation] = useState<number | undefined>(undefined);
  const [selectedCategory, setSelectedCategory] = useState<number | undefined>(undefined);
  const [selectedGender, setSelectedGender] = useState<string | undefined>(undefined);
  const [selectedAccommodation, setSelectedAccommodation] = useState<number | undefined>(undefined);
  const [selectedStatus, setSelectedStatus] = useState<string | undefined>(undefined);

  // Lookups
  const [companies, setCompanies] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [divisions, setDivisions] = useState<{ id: number; name: string }[]>([]);
  const [departments, setDepartments] = useState<{ id: number; name: string }[]>([]);
  const [designations, setDesignations] = useState<{ id: number; name: string }[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [genders, setGenders] = useState<{ id: any; name: string }[]>([]);
  const [accommodations, setAccommodations] = useState<{ id: any; name: string }[]>([]);

  // Pagination
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 50,
    total: 0,
  });

  // Modal
  const [viewModalOpen, setViewModalOpen] = useState(false);
  const [viewRecordId, setViewRecordId] = useState<number | null>(null);

  // Warning Dialog States
  const [singleDeleteModalOpen, setSingleDeleteModalOpen] = useState(false);
  const [recordToDelete, setRecordToDelete] = useState<OvertimeCalculationRow | null>(null);
  const [bulkDeleteModalOpen, setBulkDeleteModalOpen] = useState(false);
  const [bulkResetModalOpen, setBulkResetModalOpen] = useState(false);

  // Calculation state: when calculated, display Save button; otherwise display Calculate button
  const [isCalculated, setIsCalculated] = useState<boolean>(false);
  const calculationRequestIdRef = useRef(0);

  useEffect(() => {
    loadLookups();
  }, []);

  useEffect(() => {
    if (selectedCompany != null) {
      setSelectedRowKeys([]);
      setIsCalculated(false);
      fetchOvertimeRecords(1, pagination.pageSize);
    }
  }, [selectedCompany, selectedYear, selectedMonth, minOvertimeHours]);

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

  const processLookup = (res: any): { id: number; name: string }[] => {
    const raw = extractApiData(res);
    return Array.isArray(raw)
      ? raw
          .map((item: any) => ({
            id: item.lookupId ?? item.id ?? item.value,
            name: item.lookupValue ?? item.name ?? item.label ?? item.value,
          }))
          .filter((item: any) => item.id != null && item.name != null)
      : [];
  };

  const loadLookups = async () => {
    try {
      const [compRes, branchRes, catRes, divRes, deptRes, desgRes, genderRes, accomRes] = await Promise.allSettled([
        superAdmin.getCompanies(),
        superAdmin.getActiveBranches(),
        superAdmin.getAllCategories(),
        superAdmin.getCommonLookups("DIV"),
        superAdmin.getCommonLookups("DEPT"),
        superAdmin.getCommonLookups("DESG"),
        superAdmin.getCommonLookups("GENDER"),
        superAdmin.getCommonLookups("ACCOMMODATION"),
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

      if (genderRes.status === "fulfilled") {
        const list = processLookup(genderRes.value);
        setGenders(list.length > 0 ? list : [
          { id: "Male", name: "Male" },
          { id: "Female", name: "Female" },
          { id: "Other", name: "Other" },
        ]);
      }

      if (accomRes.status === "fulfilled") {
        setAccommodations(processLookup(accomRes.value));
      }
    } catch (err) {
      console.error("Error loading lookups:", err);
    }
  };

  const fetchOvertimeRecords = async (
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
    yearVal: number = selectedYear,
    monthVal: number = selectedMonth,
    minOtHours: number | undefined = minOvertimeHours,
    genderVal: string | undefined = selectedGender,
    accomVal: number | undefined = selectedAccommodation
  ) => {
    if (!compId) return;
    setLoading(true);
    try {
      const params = {
        companyId: compId,
        year: yearVal,
        month: monthVal,
        branchId: branchId,
        divisionId: divisionId,
        departmentId: departmentId,
        designationId: designationId,
        salaryCategoryId: catId,
        gender: genderVal || undefined,
        accommodationId: accomVal || undefined,
        searchTerm: search.trim() || undefined,
        status: status || undefined,
        minOvertimeHours: (minOtHours !== undefined && minOtHours > 0) ? minOtHours : undefined,
        page: page - 1,
        size,
        sortBy: "id",
        sortDir: "asc",
      };

      appliedParamsRef.current = params;
      const res = await overtimeCalculationService.getOvertimeList(params);
      if (res?.status === "success" && res.data) {
        setRecords(res.data.content || []);
        setPagination({
          current: (res.data.currentPage || res.data.page || 0) + 1,
          pageSize: res.data.pageSize || res.data.size || size,
          total: res.data.totalElements || 0,
        });
      } else {
        setRecords([]);
        setPagination({ current: 1, pageSize: size, total: 0 });
      }
    } catch (err: any) {
      toastService.error(err || "Failed to load Overtime records");
      setRecords([]);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = () => {
    fetchOvertimeRecords(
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
      selectedYear,
      selectedMonth,
      minOvertimeHours,
      selectedGender,
      selectedAccommodation
    );
  };

  const handleResetFilters = () => {
    setSearchTerm("");
    setSelectedBranch(undefined);
    setSelectedDivision(undefined);
    setSelectedDepartment(undefined);
    setSelectedDesignation(undefined);
    setSelectedCategory(undefined);
    setSelectedGender(undefined);
    setSelectedAccommodation(undefined);
    setSelectedStatus(undefined);
    setRateMultiplierFilter(undefined);
    setMinOvertimeHours(1.0);
    setSelectedRowKeys([]);
    setIsCalculated(false);
    fetchOvertimeRecords(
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
      selectedYear,
      selectedMonth,
      1.0,
      undefined,
      undefined
    );
  };

  const handleSyncAll = async () => {
    if (!selectedCompany) {
      toastService.warning("Please select a company to sync overtime");
      return;
    }
    setCalculating(true);
    try {
      await overtimeCalculationService.syncOvertime({
        companyId: selectedCompany,
        calculationYear: selectedYear,
        calculationMonth: selectedMonth,
        rateMultiplierOverride: rateMultiplierFilter,
      });
      toastService.success("Overtime records synced successfully from attendance logs");
      setSelectedRowKeys([]);
      setIsCalculated(false);
      fetchOvertimeRecords(pagination.current, pagination.pageSize);
    } catch (err: any) {
      toastService.error(err || "Failed to sync overtime");
    } finally {
      setCalculating(false);
    }
  };

  const performCalculation = async (keys: React.Key[]) => {
    if (!selectedCompany || keys.length === 0) {
      setIsCalculated(false);
      return;
    }

    const currentRequestId = ++calculationRequestIdRef.current;

    // Saved payments are locked until reset, so ticking them (e.g. to print) calculates nothing.
    const selectedEmpNos = records
      .filter((r) => keys.includes(r.id) && !r.isSaved)
      .map((r) => r.empNo);

    if (selectedEmpNos.length === 0) {
      setIsCalculated(false);
      return;
    }

    setCalculating(true);
    try {
      await overtimeCalculationService.calculatePayout({
        companyId: selectedCompany,
        calculationYear: selectedYear,
        calculationMonth: selectedMonth,
        empNos: selectedEmpNos,
        rateMultiplier: rateMultiplierFilter,
      });

      if (currentRequestId !== calculationRequestIdRef.current) {
        return;
      }

      toastService.success(`Calculated overtime for ${selectedEmpNos.length} employee(s)`);
      setIsCalculated(true);
      await fetchOvertimeRecords(pagination.current, pagination.pageSize);
    } catch (err: any) {
      if (currentRequestId === calculationRequestIdRef.current) {
        toastService.error(err || "Failed to calculate overtime payment");
        setIsCalculated(false);
      }
    } finally {
      if (currentRequestId === calculationRequestIdRef.current) {
        setCalculating(false);
      }
    }
  };

  const handleCalculateSelected = async () => {
    if (!selectedCompany) {
      toastService.warning("Please select a company to calculate overtime");
      return;
    }

    const keysToCalculate =
      selectedRowKeys.length > 0
        ? selectedRowKeys
        : records.map((r) => r.id);

    if (keysToCalculate.length === 0) {
      toastService.warning("No employees available to calculate");
      return;
    }

    if (selectedRowKeys.length === 0) {
      setSelectedRowKeys(keysToCalculate);
    }

    if (records.every((r) => !keysToCalculate.includes(r.id) || r.isSaved)) {
      toastService.info("These overtime payments are already saved. Reset them to calculate again.");
      return;
    }

    await performCalculation(keysToCalculate);
  };

  const handleSaveSelected = async () => {
    if (!selectedCompany) {
      toastService.warning("Please select a company to save overtime");
      return;
    }

    const selectedEmpNos = records
      .filter((r) => (selectedRowKeys.length === 0 || selectedRowKeys.includes(r.id)) && !r.isSaved)
      .map((r) => r.empNo);

    if (selectedEmpNos.length === 0) {
      toastService.warning("No employees available to save");
      return;
    }

    setSaving(true);
    try {
      await overtimeCalculationService.savePayout({
        companyId: selectedCompany,
        calculationYear: selectedYear,
        calculationMonth: selectedMonth,
        empNos: selectedEmpNos,
      });

      toastService.success(`Saved overtime payment for ${selectedEmpNos.length} employee(s)`);
      setIsCalculated(false);
      setSelectedRowKeys([]);
      fetchOvertimeRecords(pagination.current, pagination.pageSize);
    } catch (err: any) {
      toastService.error(err || "Failed to save overtime payment");
    } finally {
      setSaving(false);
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

      await overtimeCalculationService.resetPayout({
        companyId: selectedCompany,
        calculationYear: selectedYear,
        calculationMonth: selectedMonth,
        empNos: selectedEmpNos,
      });

      toastService.success(`Reset overtime calculation for ${selectedEmpNos.length} employee(s)`);
      setIsCalculated(false);
      setSelectedRowKeys([]);
      fetchOvertimeRecords(pagination.current, pagination.pageSize);
    } catch (err: any) {
      toastService.error(err || "Failed to reset overtime payout");
    } finally {
      setResetting(false);
    }
  };

  const handleDownloadPdf = async () => {
    const params = appliedParamsRef.current;
    if (!params) return;

    setExporting(true);
    try {
      const res = await fetchAllPages((page, size) =>
        overtimeCalculationService.getOvertimeList({ ...params, page, size })
      );
      const rows = pickPaySheetRows<OvertimeCalculationRow>(res?.data?.content || [], selectedRowKeys);

      if (rows.length === 0) {
        toastService.warning(
          selectedRowKeys.length > 0
            ? "The selected employees have no calculated overtime to print"
            : "No saved overtime payments match these filters. Calculate and Save first, or tick the employees to print."
        );
        return;
      }
      if (selectedRowKeys.length > rows.length) {
        toastService.warning(
          `${selectedRowKeys.length - rows.length} selected employee(s) were left out because their overtime is not calculated`
        );
      }

      const company = companies.find((c) => (c.companyId || c.id) === params.companyId);
      const monthLabel = monthsList.find((m) => m.value === params.month)?.label;
      const doc = buildOvertimePaySheet(
        rows,
        company?.companyName || company?.name || "",
        `${monthLabel} ${params.year}`
      );
      viewJsPdf(doc, `Overtime_Payment_${params.year}-${String(params.month).padStart(2, "0")}.pdf`);
    } catch (err: any) {
      toastService.error(typeof err === "string" ? err : "Failed to create the overtime PDF");
    } finally {
      setExporting(false);
    }
  };

  const handleDeleteSingle = async (record: OvertimeCalculationRow) => {
    setDeleting(true);
    try {
      await overtimeCalculationService.deleteOvertime(record.id);
      toastService.success(`Deleted overtime record for ${record.empName} (${record.empNo})`);
      setSelectedRowKeys((prev) => prev.filter((k) => k !== record.id));
      fetchOvertimeRecords(pagination.current, pagination.pageSize);
    } catch (err: any) {
      toastService.error(err || "Failed to delete overtime record");
    } finally {
      setDeleting(false);
    }
  };

  const handleDeleteSelected = async () => {
    if (selectedRowKeys.length === 0 || !selectedCompany) {
      toastService.warning("Please select at least one employee to delete");
      return;
    }

    setDeleting(true);
    try {
      const selectedIds = selectedRowKeys.map((k) => Number(k));
      const selectedEmpNos = records
        .filter((r) => selectedRowKeys.includes(r.id))
        .map((r) => r.empNo);

      await overtimeCalculationService.deleteOvertimeBatch({
        companyId: selectedCompany,
        calculationYear: selectedYear,
        calculationMonth: selectedMonth,
        ids: selectedIds,
        empNos: selectedEmpNos,
      });

      toastService.success(`Deleted overtime records for ${selectedIds.length} employee(s)`);
      setIsCalculated(false);
      setSelectedRowKeys([]);
      fetchOvertimeRecords(pagination.current, pagination.pageSize);
    } catch (err: any) {
      toastService.error(err || "Failed to delete overtime records");
    } finally {
      setDeleting(false);
    }
  };

  const columns: ColumnsType<OvertimeCalculationRow> = [
    {
      title: "Emp ID",
      dataIndex: "empNo",
      key: "empNo",
      width: 110,
      align: "center",
      render: (text) => (
        <Tag color="blue" style={{ fontWeight: 600, fontSize: 13, padding: "2px 8px" }}>
          {text}
        </Tag>
      ),
    },
    {
      title: "Name",
      dataIndex: "empName",
      key: "empName",
      width: 180,
      render: (text) => (
        <span
          style={{
            fontWeight: 600,
            color: "#1e293b",
          }}
        >
          {text || "-"}
        </span>
      ),
    },
    {
      title: "Category",
      key: "categoryType",
      width: 130,
      align: "center",
      render: (_, record) => {
        const isWorker = record.salaryType === "WORKER";
        return (
          <div>
            <Tag color={isWorker ? "geekblue" : "purple"} style={{ fontWeight: 500 }}>
              {record.salaryCategoryName || (isWorker ? "Worker" : "Staff")}
            </Tag>
            <div style={{ fontSize: 10, color: "#64748b", marginTop: 2 }}>
              {isWorker ? "Daily Wage" : "Monthly Wage"}
            </div>
          </div>
        );
      },
    },
    {
      title: (
        <Space size={4} style={{ whiteSpace: "nowrap" }}>
          <span>Salary</span>
          <Tooltip title="Worker: Base daily wage. Staff: Base monthly salary.">
            <InfoCircleOutlined style={{ color: "#64748b", cursor: "pointer", fontSize: 13 }} />
          </Tooltip>
        </Space>
      ),
      dataIndex: "baseSalary",
      key: "baseSalary",
      align: "right",
      width: 130,
      render: (val, record) => (
        <div>
          <span style={{ fontWeight: 600, fontSize: 13, color: "#334155" }}>
            ₹{Number(val || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
          </span>
          <div style={{ fontSize: 10, color: "#94a3b8" }}>
            {record.salaryType === "WORKER" ? "/ day" : "/ month"}
          </div>
        </div>
      ),
    },
    {
      title: (
        <Space size={4} style={{ whiteSpace: "nowrap" }}>
          <span>1-Hour Salary</span>
          <Tooltip title="Worker: Daily Salary ÷ Working Hours. Staff: (Monthly Salary ÷ 30) ÷ Working Hours.">
            <InfoCircleOutlined style={{ color: "#64748b", cursor: "pointer", fontSize: 13 }} />
          </Tooltip>
        </Space>
      ),
      dataIndex: "hourlySalary",
      key: "hourlySalary",
      align: "right",
      width: 130,
      render: (val, record) => (
        <div>
          <span style={{ fontWeight: 700, fontSize: 13, color: "#0f172a" }}>
            ₹{Number(val || 0).toFixed(2)}
          </span>
          <div style={{ fontSize: 10, color: "#64748b" }}>
            {record.workingHoursPerDay || 8} hrs/day
          </div>
        </div>
      ),
    },
    {
      title: "OT Hours",
      dataIndex: "overtimeHours",
      key: "overtimeHours",
      align: "center",
      width: 130,
      render: (hrs) => {
        const val = Number(hrs || 0);
        return (
          <Tag color={val > 0 ? "orange" : "default"} style={{ fontWeight: 600, fontSize: 13, padding: "2px 8px" }}>
            {val.toFixed(2)} hrs
          </Tag>
        );
      },
    },
    {
      title: (
        <Space size={4} style={{ whiteSpace: "nowrap" }}>
          <span>Rate Multiplier</span>
          <Tooltip title="Fetched from Rate Multiplier settings (1X: Normal rate, 2X: Double rate).">
            <InfoCircleOutlined style={{ color: "#64748b", cursor: "pointer", fontSize: 13 }} />
          </Tooltip>
        </Space>
      ),
      dataIndex: "rateMultiplier",
      key: "rateMultiplier",
      align: "center",
      width: 120,
      render: (val) => (
        <Tag color={val === "2X" ? "volcano" : "cyan"} style={{ fontWeight: 700, fontSize: 13, padding: "2px 8px" }}>
          {val || "1X"}
        </Tag>
      ),
    },
    {
      title: "OT Amount",
      dataIndex: "overtimeAmount",
      key: "overtimeAmount",
      align: "right",
      width: 140,
      render: (val, record) => {
        const isComputed =
          record.isSaved || record.status === "CALCULATED" || record.status === "SAVED";
        const amt = isComputed ? Number(val || 0) : 0;
        return (
          <span
            style={{
              fontWeight: 700,
              fontSize: 14,
              color: isComputed && amt > 0 ? "#16a34a" : "#94a3b8",
            }}
          >
            ₹{amt.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
          </span>
        );
      },
    },
    {
      title: "Actions",
      key: "actions",
      width: 150,
      align: "center",
      render: (_, record) => (
        <Space size="middle">
          <Tooltip title="View Day-Wise Overtime Breakdown">
            <Button
              type="text"
              size="middle"
              icon={<EyeOutlined style={{ color: "#2563eb", fontSize: 16 }} />}
              onClick={() => {
                setViewRecordId(record.id);
                setViewModalOpen(true);
              }}
            />
          </Tooltip>
          <Tooltip title="Delete Record">
            <Button
              type="text"
              danger
              size="middle"
              icon={<DeleteOutlined style={{ fontSize: 16 }} />}
              onClick={() => {
                setRecordToDelete(record);
                setSingleDeleteModalOpen(true);
              }}
            />
          </Tooltip>
        </Space>
      ),
    },
  ];

  const rowSelection = {
    selectedRowKeys,
    onChange: (keys: React.Key[]) => {
      setSelectedRowKeys(keys);
      if (keys.length > 0) {
        performCalculation(keys);
      } else {
        setIsCalculated(false);
      }
    },
  };

  const yearOptions = [];
  for (let y = currentYear - 3; y <= currentYear + 1; y++) {
    yearOptions.push(y);
  }

  const selectedMonthLabel =
    monthsList.find((m) => m.value === selectedMonth)?.label || "";


  // Where a filter has only one choice, pick it (no extra requests).
  useAutoSelectSingleState([
    { value: selectedCompany, options: companies.map((c: any) => ({ value: c.companyId })), set: setSelectedCompany },
    { value: selectedBranch, options: branches.map((b: any) => ({ value: b.branchId })), set: setSelectedBranch },
    { value: selectedDivision, options: divisions.map((d: any) => ({ value: d.id })), set: setSelectedDivision },
    { value: selectedDepartment, options: departments.map((d: any) => ({ value: d.id })), set: setSelectedDepartment },
    { value: selectedDesignation, options: designations.map((d: any) => ({ value: d.id })), set: setSelectedDesignation },
    { value: selectedCategory, options: categories.map((c: any) => ({ value: c.id })), set: setSelectedCategory },
    { value: selectedGender, options: genders.map((g: any) => ({ value: g.name })), set: setSelectedGender },
    { value: selectedAccommodation, options: accommodations.map((a: any) => ({ value: a.id })), set: setSelectedAccommodation },
  ]);

  return (
    <div style={{ padding: isMobile ? "16px" : "24px" }}>
      {/* ── Header Row ───────────────────────────── */}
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
                                    Overtime Payment Calculation
                                  </Title>
                                  <Breadcrumb
                                    style={{ marginTop: 4 }}
                                    items={[
                                      { title: <HomeOutlined />, onClick: () => navigate("/") },
                                      { title: "Overtime" },
                                      { title: "Overtime Payment" },
                                    ]}
                                  />
                                </div>
                </Flex>
                <Button
                                  type="primary"
                                  className="apply-btn"
                                  icon={<SyncOutlined spin={calculating} />}
                                  onClick={handleSyncAll}
                                  loading={calculating}
                                  size="small"
                                >
                                  Sync
                                </Button>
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
                    Overtime Payment Calculation
                  </Title>
                  <Breadcrumb
                    style={{ marginTop: 4, cursor: "pointer" }}
                    items={[
                      { title: <HomeOutlined />, onClick: () => navigate("/") },
                      { title: "Overtime" },
                      { title: "Overtime Payment" },
                    ]}
                  />
                </div>
              </Flex>
              <Button
                type="primary"
                className="apply-btn"
                icon={<SyncOutlined spin={calculating} />}
                onClick={handleSyncAll}
                loading={calculating}
              >
                Sync & Recalculate
              </Button>
            </Flex>
          )}
        </Col>
      </Row>

      {/* ── Horizontal Filter Card ───────────────── */}
      <Card variant="borderless" style={{ marginBottom: 24 }} styles={{ body: { padding: "16px 24px" } }}>
        <div style={{ display: "flex", alignItems: "flex-end", gap: 16, flexWrap: "wrap" }}>
          {companies.length > 1 && (
            <div style={{ width: 180 }}>
              <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Company</div>
              <Select
                placeholder="Company"
                style={{ width: "100%" }}
                value={selectedCompany}
                onChange={(val) => setSelectedCompany(val)}
                options={companies.map((c) => ({
                  label: c.companyName || c.name,
                  value: c.companyId || c.id,
                }))}
              />
            </div>
          )}

          <div style={{ width: 130 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Month</div>
            <Select
              value={selectedMonth}
              onChange={(val) => {
                setSelectedMonth(val);
                fetchOvertimeRecords(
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
                  selectedYear,
                  val,
                  minOvertimeHours,
                  selectedGender,
                  selectedAccommodation
                );
              }}
              style={{ width: "100%" }}
              options={monthsList}
            />
          </div>

          <div style={{ width: 110 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Year</div>
            <Select
              value={selectedYear}
              onChange={(val) => {
                setSelectedYear(val);
                fetchOvertimeRecords(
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
                  val,
                  selectedMonth,
                  minOvertimeHours,
                  selectedGender,
                  selectedAccommodation
                );
              }}
              style={{ width: "100%" }}
              suffixIcon={<CalendarOutlined />}
              options={yearOptions.map((y) => ({
                label: `Year ${y}`,
                value: y,
              }))}
            />
          </div>

          <div style={{ width: 160 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Branch</div>
            <Select
              placeholder="All Branches"
              allowClear
              showSearch
              optionFilterProp="label"
              style={{ width: "100%" }}
              value={selectedBranch}
              onChange={(val) => setSelectedBranch(val ?? undefined)}
              options={branches.map((b) => ({
                label: `${b.branchName || b.name} ${b.branchCode ? `(${b.branchCode})` : ""}`,
                value: b.branchId || b.id,
              }))}
            />
          </div>

          <div style={{ width: 150 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Division</div>
            <Select
              placeholder="All Divisions"
              allowClear
              showSearch
              optionFilterProp="label"
              style={{ width: "100%" }}
              value={selectedDivision}
              onChange={(val) => setSelectedDivision(val ?? undefined)}
              options={divisions.map((d) => ({ label: d.name, value: d.id }))}
            />
          </div>

          <div style={{ width: 150 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Department</div>
            <Select
              placeholder="All Departments"
              allowClear
              showSearch
              optionFilterProp="label"
              style={{ width: "100%" }}
              value={selectedDepartment}
              onChange={(val) => setSelectedDepartment(val ?? undefined)}
              options={departments.map((d) => ({ label: d.name, value: d.id }))}
            />
          </div>

          <div style={{ width: 150 }}>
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

          <div style={{ width: 150 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Salary Category</div>
            <Select
              placeholder="Select Category"
              style={{ width: "100%" }}
              allowClear
              showSearch
              optionFilterProp="label"
              value={selectedCategory}
              onChange={(val) => setSelectedCategory(val ?? undefined)}
              options={categories.map((c) => ({
                label: c.categoryName,
                value: c.id,
              }))}
            />
          </div>

          <div style={{ width: 140 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Gender</div>
            <Select
              placeholder="Select Gender"
              style={{ width: "100%" }}
              allowClear
              showSearch
              optionFilterProp="label"
              value={selectedGender}
              onChange={(val) => setSelectedGender(val ?? undefined)}
              options={genders.map((g) => ({
                label: g.name,
                value: g.name,
              }))}
            />
          </div>

          <div style={{ width: 160 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Accommodation</div>
            <Select
              placeholder="Select Accommodation"
              style={{ width: "100%" }}
              allowClear
              showSearch
              optionFilterProp="label"
              value={selectedAccommodation}
              onChange={(val) => setSelectedAccommodation(val ?? undefined)}
              options={accommodations.map((a) => ({
                label: a.name,
                value: a.id,
              }))}
            />
          </div>

          <div style={{ width: 140 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Multiplier Override</div>
            <Select
              placeholder="Default"
              allowClear
              value={rateMultiplierFilter}
              onChange={(val) => setRateMultiplierFilter(val ?? undefined)}
              style={{ width: "100%" }}
              options={[
                { value: "1X", label: "1X (Normal Rate)" },
                { value: "2X", label: "2X (Double Rate)" },
              ]}
            />
          </div>

          <div style={{ width: 160 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Overtime Filter</div>
            <Select
              value={minOvertimeHours}
              onChange={(val) => {
                setMinOvertimeHours(val);
                fetchOvertimeRecords(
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
                  selectedYear,
                  selectedMonth,
                  val,
                  selectedGender,
                  selectedAccommodation
                );
              }}
              style={{ width: "100%" }}
              options={[
                { value: 1.0, label: "OT ≥ 1 Hour (Default)" },
                { value: 2.0, label: "OT ≥ 2 Hours" },
                { value: 4.0, label: "OT ≥ 4 Hours" },
                { value: 0.0, label: "All Employees (≥ 0h)" },
              ]}
            />
          </div>

          <div style={{ width: 180 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Search Employee</div>
            <Input
              placeholder="Search by Emp No or Name..."
              prefix={<SearchOutlined style={{ color: "#94a3b8" }} />}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onPressEnter={handleSearch}
              allowClear
              autoComplete="off"
              style={{ width: "100%", height: "32px" }}
            />
          </div>

          <Button
            type="primary"
            className="apply-btn"
            icon={<SearchOutlined />}
            onClick={handleSearch}
            style={{ height: '32px', padding: isMobile ? 0 : undefined }}
          >
            {!isMobile && "Apply"}
          </Button>

          <Button
            className="reset-btn"
            icon={<ReloadOutlined />}
            onClick={handleResetFilters}
            style={{ height: '32px', padding: isMobile ? 0 : undefined }}
          >
            {!isMobile && "Reset"}
          </Button>
        </div>
      </Card>

      {/* ── Main Register Table Card ─────────────── */}
      <Card variant="borderless" className="ot-table-card">
        {/* Card Toolbar */}
        <div className="ot-table-card-toolbar">
          <Flex align="center" gap="small">
            <Text strong style={{ fontSize: 15, color: "#0f172a" }}>
              Employee Overtime Register ({selectedMonthLabel} {selectedYear})
            </Text>
            {selectedRowKeys.length > 0 && (
              <Tag color="blue" style={{ marginLeft: 8 }}>
                {selectedRowKeys.length} selected
              </Tag>
            )}
          </Flex>

          {/* Action Buttons: Calculate OR Save, Reset, Delete */}
          <Space wrap size="small">
            {canExport && (
              <Button
                icon={<FilePdfOutlined />}
                loading={exporting}
                disabled={loading || calculating || saving}
                onClick={handleDownloadPdf}
                style={{ height: "32px", fontWeight: 500 }}
              >
                Download PDF {selectedRowKeys.length > 0 ? `(${selectedRowKeys.length})` : ""}
              </Button>
            )}
            {isCalculated ? (
              <Button
                type="primary"
                icon={<SaveOutlined />}
                loading={saving}
                onClick={handleSaveSelected}
                style={{
                  background: "#1677ff",
                  borderColor: "#1677ff",
                  color: "#ffffff",
                  fontWeight: 600,
                }}
              >
                Save {selectedRowKeys.length > 0 ? `(${selectedRowKeys.length})` : ""}
              </Button>
            ) : (
              <Button
                type="primary"
                icon={<CalculatorOutlined />}
                loading={calculating}
                onClick={handleCalculateSelected}
                style={{
                  background: "#1677ff",
                  borderColor: "#1677ff",
                  color: "#ffffff",
                  fontWeight: 600,
                }}
              >
                Calculate {selectedRowKeys.length > 0 ? `(${selectedRowKeys.length})` : ""}
              </Button>
            )}

            <Button
              className="reset-btn"
              icon={<ReloadOutlined />}
              loading={resetting}
              onClick={() => {
                if (selectedRowKeys.length === 0) {
                  toastService.warning("Please select at least one employee to reset");
                  return;
                }
                setBulkResetModalOpen(true);
              }}
              style={{
                height: "32px",
                fontWeight: 500,
              }}
            >
              Reset {selectedRowKeys.length > 0 ? `(${selectedRowKeys.length})` : ""}
            </Button>

            <Button
              type="default"
              danger
              icon={<DeleteOutlined />}
              loading={deleting}
              onClick={() => {
                if (selectedRowKeys.length === 0) {
                  toastService.warning("Please select at least one employee to delete");
                  return;
                }
                setBulkDeleteModalOpen(true);
              }}
              style={{
                height: "32px",
                fontWeight: 600,
              }}
            >
              Delete {selectedRowKeys.length > 0 ? `(${selectedRowKeys.length})` : ""}
            </Button>
          </Space>
        </div>

        <Table
          className="ot-table"
          rowKey="id"
          rowSelection={rowSelection}
          columns={columns}
          dataSource={records}
          loading={loading || calculating}
          pagination={{
            current: pagination.current,
            pageSize: pagination.pageSize,
            total: pagination.total,
            showSizeChanger: true,
            showTotal: (total, range) => `${range[0]}-${range[1]} of ${total} employees`,
            onChange: (page, pageSize) => {
              fetchOvertimeRecords(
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
                selectedYear,
                selectedMonth,
                minOvertimeHours
              );
            },
          }}
          scroll={{ x: "max-content" }}
        />
      </Card>

      {/* Day-Wise Breakdown Modal */}
      <ViewDaywiseOvertimeModal
        open={viewModalOpen}
        recordId={viewRecordId}
        onCancel={() => {
          setViewModalOpen(false);
          setViewRecordId(null);
        }}
      />

      {/* Single Delete Confirmation Dialog */}
      <WarningDialog
        open={singleDeleteModalOpen}
        title="Confirm Delete"
        content={
          recordToDelete
            ? `Are you sure you want to delete the overtime record for ${recordToDelete.empName} (${recordToDelete.empNo})?`
            : "Are you sure you want to delete this overtime record?"
        }
        cancelButtonLabel="Cancel"
        proceedButtonLabel="Delete"
        onCancel={() => {
          setSingleDeleteModalOpen(false);
          setRecordToDelete(null);
        }}
        onProceed={() => {
          if (recordToDelete) {
            handleDeleteSingle(recordToDelete);
          }
          setSingleDeleteModalOpen(false);
          setRecordToDelete(null);
        }}
      />

      {/* Bulk Delete Confirmation Dialog */}
      <WarningDialog
        open={bulkDeleteModalOpen}
        title="Confirm Delete"
        content={`Are you sure you want to delete overtime records for ${selectedRowKeys.length} selected employee(s)? This action cannot be undone.`}
        cancelButtonLabel="Cancel"
        proceedButtonLabel="Delete"
        onCancel={() => setBulkDeleteModalOpen(false)}
        onProceed={() => {
          setBulkDeleteModalOpen(false);
          handleDeleteSelected();
        }}
      />

      {/* Bulk Reset Confirmation Dialog */}
      <WarningDialog
        open={bulkResetModalOpen}
        title="Confirm Reset"
        content={`Are you sure you want to reset overtime calculation for ${selectedRowKeys.length} selected employee(s)? Overtime amount will be set back to ₹0.00.`}
        cancelButtonLabel="Cancel"
        proceedButtonLabel="Reset"
        onCancel={() => setBulkResetModalOpen(false)}
        onProceed={() => {
          setBulkResetModalOpen(false);
          handleResetPayoutSelected();
        }}
      />
    </div>
  );
};

export default OvertimePayment;

import React, { useState, useEffect, useMemo } from "react";
import {
  Card,
  Row,
  Col,
  Select,
  Input,
  DatePicker,
  Button,
  Table,
  Tag,
  Space,
  Typography,
  Tabs,
  Popconfirm,
  Badge,
  Tooltip,
  Checkbox,
  Empty,
  Breadcrumb,
  Flex,
  Grid,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import toastService from "../../../utils/toastService";
import {
  SearchOutlined,
  ReloadOutlined,
  SaveOutlined,
  DollarCircleOutlined,
  BankOutlined,
  CheckCircleOutlined,
  HistoryOutlined,
  CalendarOutlined,
  FileDoneOutlined,
  CheckSquareOutlined,
  DeleteOutlined,
  ArrowLeftOutlined,
  HomeOutlined,
  FilePdfOutlined,
} from "@ant-design/icons";
import dayjs, { Dayjs } from "dayjs";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAutoSelectSingleState } from "../../../hooks/useAutoSelectSingle";
import { paymentDistributionService, superAdmin } from "../../../services/api.services";
import { usePageTitle } from "../../../hooks/usePageTitle";
import SavePaymentDistributionModal, { CompanyDisbursementSelection } from "./Dialog/SavePaymentDistributionModal";
import DownloadNeftPdfModal from "./Dialog/DownloadNeftPdfModal";
import "./PaymentDistribution.css";

const { Option } = Select;
const { Title, Text } = Typography;
const { useBreakpoint } = Grid;

export interface PaymentDistributionRow {
  id?: number;
  empNo: string;
  empName: string;
  salaryCategory?: string;
  salaryCategoryId?: number;
  earningsType: string;
  earningPeriod: string;
  paidDate: string;
  paidAmount: number;
  bankAcNo?: string;
  ifscCode?: string;
  bankName?: string;
  branchName?: string;
  divisionName?: string;
  departmentName?: string;
  status?: string;
  remarks?: string;
  companyId?: number;
  companyName?: string;
  companyBankAccountId?: number;
  companyBankName?: string;
  companyBankAcNo?: string;
  companyBankIfsc?: string;
}

const PaymentDistribution: React.FC = () => {
  usePageTitle("Payment Distribution");
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  const navigate = useNavigate();

  // Tab State: 'pending' or 'history'
  const [activeTab, setActiveTab] = useState<string>("pending");

  // Filter Dropdowns - All empty initially
  const [selectedBranch, setSelectedBranch] = useState<number | undefined>(undefined);
  const [selectedDivision, setSelectedDivision] = useState<number | undefined>(undefined);
  const [selectedDepartment, setSelectedDepartment] = useState<number | undefined>(undefined);
  const [selectedDesig, setSelectedDesig] = useState<number | undefined>(undefined);
  const [selectedCategory, setSelectedCategory] = useState<number | undefined>(undefined);
  const [selectedGender, setSelectedGender] = useState<string | undefined>(undefined);
  const [selectedAccommodation, setSelectedAccommodation] = useState<number | undefined>(undefined);
  const [searchTerm, setSearchTerm] = useState<string>("");

  // Earnings Type is MANDATORY: 'SALARY', 'BONUS', 'EL', 'SETTLEMENT' (undefined initially)
  const [earningsType, setEarningsType] = useState<string | undefined>(undefined);
  const [earningPeriod, setEarningPeriod] = useState<string | undefined>(undefined);
  const [paidDate, setPaidDate] = useState<Dayjs | null>(null);

  // Validation flag & Search applied flag
  const [earningsTypeError, setEarningsTypeError] = useState<boolean>(false);
  const [hasAppliedFilters, setHasAppliedFilters] = useState<boolean>(false);
  const [saveModalOpen, setSaveModalOpen] = useState<boolean>(false);
  const [pdfModalOpen, setPdfModalOpen] = useState<boolean>(false);
  // The NEFT / online-transfer PDF must list every matching row, not just the page on screen.
  // The API caps a page at 200 rows, so the full sets are read page by page when the modal opens.
  const [allPendingForPdf, setAllPendingForPdf] = useState<PaymentDistributionRow[] | null>(null);
  const [allHistoryForPdf, setAllHistoryForPdf] = useState<any[] | null>(null);

  // Lookups & Available Periods (matching Payslips.tsx)
  const [branches, setBranches] = useState<{ id: number; name: string }[]>([]);
  // Company filter applies to the History tab only (the history API accepts companyId).
  const [companies, setCompanies] = useState<{ id: number; name: string }[]>([]);
  const [selectedCompany, setSelectedCompany] = useState<number | undefined>(undefined);
  const [divisions, setDivisions] = useState<{ id: number; name: string }[]>([]);
  const [departments, setDepartments] = useState<{ id: number; name: string; parentId?: number }[]>([]);
  const [designations, setDesignations] = useState<{ id: number; name: string }[]>([]);
  const [categories, setCategories] = useState<{ id: number; name: string }[]>([]);
  const [genders, setGenders] = useState<{ id: string; name: string }[]>([]);
  const [accommodations, setAccommodations] = useState<{ id: number; name: string }[]>([]);
  const [availablePeriods, setAvailablePeriods] = useState<string[]>([]);
  const [loadingPeriods, setLoadingPeriods] = useState<boolean>(false);

  // Departments filtered by selected division (matching standard app behavior)
  const filteredDepartments = useMemo(() => {
    if (!selectedDivision) return departments;
    return departments.filter((d) => !d.parentId || d.parentId === selectedDivision);
  }, [departments, selectedDivision]);

  // Pending Candidates State - Empty initially
  const [pendingRecords, setPendingRecords] = useState<PaymentDistributionRow[]>([]);
  const [selectedRecordsMap, setSelectedRecordsMap] = useState<Record<string, PaymentDistributionRow>>({});
  const [loadingPending, setLoadingPending] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);

  // Pagination State for Pending Tab
  const [pendingPagination, setPendingPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0,
  });
  const [totalPendingAmount, setTotalPendingAmount] = useState<number>(0);

  // History State
  const [historyRecords, setHistoryRecords] = useState<PaymentDistributionRow[]>([]);
  const [loadingHistory, setLoadingHistory] = useState<boolean>(false);
  const [historyPagination, setHistoryPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0,
  });
  const [selectedHistoryRowKeys, setSelectedHistoryRowKeys] = useState<number[]>([]);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [deletingBulk, setDeletingBulk] = useState<boolean>(false);

  // Unique identifier for each candidate row (empNo + earningsType + earningPeriod)
  const getRowKey = (r: PaymentDistributionRow) => `${r.empNo}_${r.earningsType}_${r.earningPeriod}`;

  // Where a filter has only one choice, pick it (no extra requests; see the hook).
  const asOpts = (l: { id?: any; name?: string }[]) => l.map((x) => ({ value: x.id }));
  useAutoSelectSingleState([
    { value: selectedBranch, options: asOpts(branches), set: setSelectedBranch },
    { value: selectedCompany, options: asOpts(companies), set: setSelectedCompany },
    { value: selectedDivision, options: asOpts(divisions), set: setSelectedDivision },
    { value: selectedDepartment, options: asOpts(filteredDepartments), set: setSelectedDepartment },
    { value: selectedDesig, options: asOpts(designations), set: setSelectedDesig },
    { value: selectedCategory, options: asOpts(categories), set: setSelectedCategory },
    { value: selectedGender, options: genders.map((g) => ({ value: g.name })), set: setSelectedGender },
    { value: selectedAccommodation, options: asOpts(accommodations), set: setSelectedAccommodation },
    { value: earningPeriod, options: availablePeriods.map((p) => ({ value: p })), set: setEarningPeriod },
  ]);

  // Load Organization Lookups on mount
  useEffect(() => {
    loadLookups();
  }, []);

  // Arriving from Payroll Process (?type=SALARY&period=2026-11): pre-select and load, so nobody re-filters by hand.
  const [linkParams] = useSearchParams();
  const autoApply = React.useRef(false);
  useEffect(() => {
    const type = linkParams.get("type");
    if (!type) return;
    const period = linkParams.get("period") || undefined;
    autoApply.current = true;
    setEarningsType(type);
    setEarningPeriod(period);
    fetchPeriods(type);
  }, []);
  useEffect(() => {
    if (autoApply.current && earningsType) {
      autoApply.current = false;
      fetchPendingCandidates(1);
    }
  }, [earningsType, earningPeriod]);

  const loadLookups = async () => {
    try {
      const results = await Promise.allSettled([
        superAdmin.getActiveBranches(),
        superAdmin.getCommonLookups("DIV"),
        superAdmin.getCommonLookups("DEPT"),
        superAdmin.getCommonLookups("DESG"),
        superAdmin.getAllCategories(),
        superAdmin.getCommonLookups("GENDER"),
        superAdmin.getCommonLookups("ACCOMMODATION"),
        superAdmin.getActiveCompanies(),
      ]);

      const [branchRes, divRes, deptRes, desigRes, catRes, genderRes, accRes, companyRes] = results;

      const extractApiData = (response: any) => {
        if (!response) return [];
        if (Array.isArray(response)) return response;
        if (response.data !== undefined && Array.isArray(response.data)) return response.data;
        if (response.data !== undefined && response.data.content !== undefined && Array.isArray(response.data.content)) return response.data.content;
        return response;
      };

      const processLookup = (res: any) => {
        const raw = extractApiData(res);
        return raw.map((item: any) => ({
          id: item.lookupId ?? item.id ?? item.value,
          name: item.lookupValue ?? item.name ?? item.label ?? item.value,
          parentId: item.parentId || item.parentLookupId || item.divId || item.divisionId || item.parentLookup?.lookupId,
        })).filter((item: any) => item.id != null && item.name != null);
      };

      if (branchRes.status === "fulfilled") {
        const raw = extractApiData(branchRes.value);
        setBranches(raw.map((b: any) => ({ id: b.branchId || b.id, name: b.branchName || b.name })));
      }
      if (divRes.status === "fulfilled") {
        setDivisions(processLookup(divRes.value));
      }
      if (deptRes.status === "fulfilled") {
        setDepartments(processLookup(deptRes.value));
      }
      if (desigRes.status === "fulfilled") {
        setDesignations(processLookup(desigRes.value));
      }
      if (catRes.status === "fulfilled") {
        const rawCats = extractApiData(catRes.value);
        setCategories(
          rawCats.map((c: any) => ({
            id: c.categoryId || c.id,
            name: c.categoryName || c.name,
          })).filter((c: any) => c.id != null && c.name != null)
        );
      }
      if (genderRes.status === "fulfilled") {
        const processed = processLookup(genderRes.value);
        if (processed.length > 0) {
          setGenders(processed.map((g: any) => ({ id: String(g.name || g.id), name: String(g.name) })));
        } else {
          setGenders([
            { id: "Male", name: "Male" },
            { id: "Female", name: "Female" },
            { id: "Other", name: "Other" },
          ]);
        }
      } else {
        setGenders([
          { id: "Male", name: "Male" },
          { id: "Female", name: "Female" },
          { id: "Other", name: "Other" },
        ]);
      }
      if (accRes.status === "fulfilled") {
        setAccommodations(processLookup(accRes.value));
      }
      if (companyRes.status === "fulfilled") {
        const rawCompanies = extractApiData(companyRes.value);
        setCompanies(
          rawCompanies
            .map((c: any) => ({ id: c.companyId ?? c.id, name: c.companyName ?? c.name }))
            .filter((c: any) => c.id != null && c.name != null)
        );
      }
    } catch (err) {
      console.error("Failed to load lookups", err);
    }
  };

  const fetchPeriods = async (type: string) => {
    if (!type) {
      setAvailablePeriods([]);
      return;
    }
    setLoadingPeriods(true);
    try {
      const res = await paymentDistributionService.getPeriods(type);
      const periods = res?.data || [];
      setAvailablePeriods(periods);
    } catch (err: any) {
      console.error("Failed to fetch periods", err);
      setAvailablePeriods([]);
    } finally {
      setLoadingPeriods(false);
    }
  };

  // Handle Earnings Type Dropdown Change
  const handleEarningsTypeChange = (val: string | undefined) => {
    setEarningsType(val);
    setEarningsTypeError(false);
    setEarningPeriod(undefined);
    setAvailablePeriods([]); // never offer the previous type's periods while the new ones load
    if (val) {
      fetchPeriods(val);
    } else {
      setAvailablePeriods([]);
    }
  };

  // Fetch candidate records - invoked when user applies filters or clicks pagination / page size
  const fetchPendingCandidates = async (page: number = 1, size: number = pendingPagination.pageSize) => {
    if (!earningsType) {
      setEarningsTypeError(true);
      toastService.error("Please select an Earnings Type. It is mandatory to fetch payment records.");
      return;
    }

    setEarningsTypeError(false);
    setLoadingPending(true);
    try {
      const params: any = {
        earningsType: earningsType,
        earningPeriod: earningPeriod || undefined,
        branchId: selectedBranch,
        divisionId: selectedDivision,
        departmentId: selectedDepartment,
        designationId: selectedDesig,
        salaryCategoryId: selectedCategory,
        gender: selectedGender,
        accommodationId: selectedAccommodation,
        searchTerm: searchTerm.trim() || undefined,
        paidDate: paidDate ? paidDate.format("YYYY-MM-DD") : undefined,
        page: page - 1, // Spring Data 0-indexed page
        size,
      };

      const res = await paymentDistributionService.getPendingCandidates(params);
      let data: PaymentDistributionRow[] = [];
      let total = 0;
      let totalAmount = 0;

      if (Array.isArray(res?.data)) {
        data = res.data;
        total = data.length;
        totalAmount = data.reduce((s: number, r: any) => s + Number(r.paidAmount || 0), 0);
      } else if (res?.data?.content) {
        data = res.data.content;
        total = res.data.totalElements ?? data.length;
        totalAmount = res.data.totalAmount != null
          ? Number(res.data.totalAmount)
          : data.reduce((s: number, r: any) => s + Number(r.paidAmount || 0), 0);
      }

      setPendingRecords(data);
      setPendingPagination({
        current: (res?.data?.page ?? page - 1) + 1,
        pageSize: res?.data?.size ?? size,
        total,
      });
      setTotalPendingAmount(totalAmount);
      setHasAppliedFilters(true);
      if (total === 0) {
        toastService.info("No pending payout records found for the selected filter criteria.");
      }
    } catch (err: any) {
      console.error("Failed to fetch pending candidates", err);
      toastService.error(typeof err === "string" ? err : "Failed to load candidate records");
    } finally {
      setLoadingPending(false);
    }
  };

  const readAllPages = async (fetchPage: (page: number, size: number) => Promise<any>): Promise<any[]> => {
    const pageSize = 200;
    const maxPages = 100;
    let all: any[] = [];
    for (let page = 0; page < maxPages; page++) {
      const res = await fetchPage(page, pageSize);
      const rows: any[] = Array.isArray(res?.data) ? res.data : res?.data?.content || [];
      all = all.concat(rows);
      const total = Array.isArray(res?.data) ? rows.length : res?.data?.totalElements ?? all.length;
      if (Array.isArray(res?.data) || rows.length < pageSize || all.length >= total) break;
    }
    return all;
  };

  useEffect(() => {
    if (!pdfModalOpen) {
      setAllPendingForPdf(null);
      setAllHistoryForPdf(null);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        if (earningsType && hasAppliedFilters) {
          const pending = await readAllPages((page, size) =>
            paymentDistributionService.getPendingCandidates({
              earningsType,
              earningPeriod: earningPeriod || undefined,
              branchId: selectedBranch,
              divisionId: selectedDivision,
              departmentId: selectedDepartment,
              designationId: selectedDesig,
              salaryCategoryId: selectedCategory,
              gender: selectedGender,
              accommodationId: selectedAccommodation,
              searchTerm: searchTerm.trim() || undefined,
              paidDate: paidDate ? paidDate.format("YYYY-MM-DD") : undefined,
              page,
              size,
            } as any)
          );
          if (!cancelled) setAllPendingForPdf(pending);
        }
        const history = await readAllPages((page, size) =>
          paymentDistributionService.getHistory({
            earningsType: earningsType || undefined,
            earningPeriod: earningPeriod || undefined,
            companyId: selectedCompany,
            searchTerm: searchTerm.trim() || undefined,
            page,
            size,
            sortBy: "paidDate",
            sortDir: "desc",
          } as any)
        );
        if (!cancelled) setAllHistoryForPdf(history);
      } catch (err) {
        console.error("Failed to load full record set for the PDF", err);
        toastService.warning("Could not load every record for the PDF; only the rows on screen will be included.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [pdfModalOpen]);

  const fetchHistory = async (page: number = 1, size: number = 10) => {
    setLoadingHistory(true);
    try {
      const params: any = {
        earningsType: earningsType || undefined,
        earningPeriod: earningPeriod || undefined,
        companyId: selectedCompany,
        searchTerm: searchTerm.trim() || undefined,
        page: page - 1,
        size,
        sortBy: "paidDate",
        sortDir: "desc",
      };

      const res = await paymentDistributionService.getHistory(params);
      const data = res?.data?.content || [];
      setHistoryRecords(data);
      setHistoryPagination({
        current: (res?.data?.page ?? 0) + 1,
        pageSize: res?.data?.size ?? size,
        total: res?.data?.totalElements ?? 0,
      });
    } catch (err: any) {
      console.error("Failed to fetch history", err);
      toastService.error("Failed to load distribution history");
    } finally {
      setLoadingHistory(false);
    }
  };

  // Handle Tab Switch
  const handleTabChange = (key: string) => {
    setActiveTab(key);
    if (key === "history") {
      fetchHistory(1, historyPagination.pageSize);
    }
  };

  // Handle Filter Search Click
  const handleSearch = () => {
    if (activeTab === "pending") {
      fetchPendingCandidates(1, pendingPagination.pageSize);
    } else {
      fetchHistory(1, historyPagination.pageSize);
    }
  };

  // Handle Filter Reset - Clears all filters and grid back to initial state
  const handleResetFilters = () => {
    setSelectedBranch(undefined);
    setSelectedCompany(undefined);
    setSelectedDivision(undefined);
    setSelectedDepartment(undefined);
    setSelectedDesig(undefined);
    setSelectedCategory(undefined);
    setSelectedGender(undefined);
    setSelectedAccommodation(undefined);
    setSearchTerm("");
    setEarningsType(undefined);
    setEarningPeriod(undefined);
    setPaidDate(null);
    setAvailablePeriods([]);
    setPendingRecords([]);
    setSelectedRecordsMap({});
    setPendingPagination({ current: 1, pageSize: 10, total: 0 });
    setTotalPendingAmount(0);
    setHasAppliedFilters(false);
    setEarningsTypeError(false);
  };

  // Selected rows across pages
  const selectedRows = useMemo(() => {
    return Object.values(selectedRecordsMap);
  }, [selectedRecordsMap]);

  const selectedRowKeys = useMemo(() => {
    return Object.keys(selectedRecordsMap);
  }, [selectedRecordsMap]);

  const totalSelectedAmount = useMemo(() => {
    return selectedRows.reduce((sum, r) => sum + Number(r.paidAmount || 0), 0);
  }, [selectedRows]);

  const isCurrentPageAllSelected = useMemo(() => {
    if (pendingRecords.length === 0) return false;
    return pendingRecords.every((r) => !!selectedRecordsMap[getRowKey(r)]);
  }, [pendingRecords, selectedRecordsMap]);

  const isCurrentPageSomeSelected = useMemo(() => {
    if (pendingRecords.length === 0) return false;
    return pendingRecords.some((r) => !!selectedRecordsMap[getRowKey(r)]);
  }, [pendingRecords, selectedRecordsMap]);

  // Toggle selection of an individual row
  const handleToggleRow = (record: PaymentDistributionRow, checked: boolean) => {
    const key = getRowKey(record);
    setSelectedRecordsMap((prev) => {
      const next = { ...prev };
      if (checked) {
        next[key] = record;
      } else {
        delete next[key];
      }
      return next;
    });
  };

  // Select all or deselect all on current page
  const handleToggleSelectAll = () => {
    setSelectedRecordsMap((prev) => {
      const next = { ...prev };
      if (isCurrentPageAllSelected) {
        pendingRecords.forEach((r) => {
          delete next[getRowKey(r)];
        });
      } else {
        pendingRecords.forEach((r) => {
          next[getRowKey(r)] = r;
        });
      }
      return next;
    });
  };

  // Trigger open popup for saving
  const handleOpenSaveModal = () => {
    if (selectedRows.length === 0) {
      toastService.warning("Please select at least one employee record to save");
      return;
    }
    setSaveModalOpen(true);
  };

  // Confirm save from modal with selected Company & Bank details
  const handleConfirmSaveDistribution = async (selection: CompanyDisbursementSelection) => {
    if (selectedRows.length === 0) {
      toastService.warning("Please select at least one employee record to save");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        earningsType: earningsType || "SALARY",
        earningPeriod: earningPeriod || (selectedRows[0]?.earningPeriod || "CURRENT"),
        paidDate: paidDate ? paidDate.format("YYYY-MM-DD") : dayjs().format("YYYY-MM-DD"),
        targetStatus: "PAID",
        companyId: selection.companyId,
        companyName: selection.companyName,
        companyBankAccountId: selection.companyBankAccountId,
        companyBankName: selection.companyBankName,
        companyBankAcNo: selection.companyBankAcNo,
        companyBankIfsc: selection.companyBankIfsc,
        items: selectedRows.map((r) => ({
          ...r,
          companyId: selection.companyId,
          companyName: selection.companyName,
          companyBankAccountId: selection.companyBankAccountId,
          companyBankName: selection.companyBankName,
          companyBankAcNo: selection.companyBankAcNo,
          companyBankIfsc: selection.companyBankIfsc,
          status: "PAID",
          paidDate: paidDate ? paidDate.format("YYYY-MM-DD") : (r.paidDate || dayjs().format("YYYY-MM-DD")),
        })),
      };

      const res = await paymentDistributionService.saveDistribution(payload);
      toastService.success(res?.message || `Successfully distributed payment for ${selectedRows.length} record(s)`);
      setSelectedRecordsMap({});
      setSaveModalOpen(false);
      // Refresh pending candidates: saved records will be automatically excluded!
      fetchPendingCandidates(pendingPagination.current, pendingPagination.pageSize);
      fetchHistory(historyPagination.current, historyPagination.pageSize);
    } catch (err: any) {
      console.error("Save distribution error", err);
      toastService.error(typeof err === "string" ? err : "Failed to save payment distribution");
    } finally {
      setSaving(false);
    }
  };

  // Handle Delete single record from Distribution History
  const handleDeleteHistoryRecord = async (id: number) => {
    setDeletingId(id);
    try {
      await paymentDistributionService.deleteDistribution(id);
      toastService.success("Record removed from History and restored to Pending Distribution with status PENDING");
      fetchHistory(historyPagination.current, historyPagination.pageSize);
      if (hasAppliedFilters && earningsType) {
        fetchPendingCandidates(pendingPagination.current, pendingPagination.pageSize);
      }
    } catch (err: any) {
      console.error("Failed to delete distribution record", err);
      toastService.error(typeof err === "string" ? err : "Failed to delete payment record");
    } finally {
      setDeletingId(null);
    }
  };

  // Handle Bulk Delete from Distribution History
  const handleBulkDeleteHistory = async () => {
    if (selectedHistoryRowKeys.length === 0) {
      toastService.warning("Please select at least one record to delete");
      return;
    }
    setDeletingBulk(true);
    try {
      await paymentDistributionService.deleteBulkDistribution(selectedHistoryRowKeys);
      toastService.success(`Successfully deleted ${selectedHistoryRowKeys.length} record(s) and restored to Pending Distribution`);
      setSelectedHistoryRowKeys([]);
      fetchHistory(historyPagination.current, historyPagination.pageSize);
      if (hasAppliedFilters && earningsType) {
        fetchPendingCandidates(pendingPagination.current, pendingPagination.pageSize);
      }
    } catch (err: any) {
      console.error("Failed to bulk delete distribution records", err);
      toastService.error(typeof err === "string" ? err : "Failed to delete selected records");
    } finally {
      setDeletingBulk(false);
    }
  };

  // Get color for Earnings Type Tag
  const getEarningsTypeTag = (type: string) => {
    switch (type?.toUpperCase()) {
      case "SALARY":
        return <Tag color="blue">SALARY (payroll_run)</Tag>;
      case "BONUS":
        return <Tag color="purple">BONUS (emp_bonus_calc)</Tag>;
      case "EL":
        return <Tag color="green">EL (separate payment)</Tag>;
      case "SETTLEMENT":
        return <Tag color="orange">SETTLEMENT (emp_exit_settlement)</Tag>;
      default:
        return <Tag color="default">{type}</Tag>;
    }
  };

  // Table Columns matching the Excel layout in Image 1
  const pendingColumns: ColumnsType<PaymentDistributionRow> = [
    {
      title: (
        <Tooltip title={isCurrentPageAllSelected ? "Deselect Employee" : "Select Employee"}>
          <Checkbox
            checked={isCurrentPageAllSelected}
            indeterminate={isCurrentPageSomeSelected && !isCurrentPageAllSelected}
            onChange={handleToggleSelectAll}
          />
        </Tooltip>
      ),
      key: "selectCheckbox",
      width: 65,
      fixed: "left",
      align: "center",
      render: (_, record) => {
        const key = getRowKey(record);
        const isSelected = !!selectedRecordsMap[key];
        return (
          <Tooltip title={isSelected ? "Click to deselect" : "Click to select for payment"}>
            <Checkbox
              checked={isSelected}
              onChange={(e) => handleToggleRow(record, e.target.checked)}
            />
          </Tooltip>
        );
      },
    },
    {
      title: "Emp ID",
      dataIndex: "empNo",
      key: "empNo",
      width: 110,
      fixed: "left",
      render: (val: string) => (
        <Text strong style={{ color: "#0f172a" }}>
          {val}
        </Text>
      ),
    },
    {
      title: "Name",
      dataIndex: "empName",
      key: "empName",
      width: 180,
      fixed: "left",
      render: (val: string, record) => (
        <div>
          <div style={{ fontWeight: 600, color: "#1e293b" }}>{val}</div>
          {record.departmentName && (
            <div style={{ fontSize: 11, color: "#64748b" }}>{record.departmentName}</div>
          )}
        </div>
      ),
    },
    {
      title: "Salary Category",
      dataIndex: "salaryCategory",
      key: "salaryCategory",
      width: 140,
      render: (val: string) => (val ? <Tag color="cyan">{val}</Tag> : <Text type="secondary">-</Text>),
    },
    {
      title: "Earnings Type",
      dataIndex: "earningsType",
      key: "earningsType",
      width: 150,
      render: (val: string) => getEarningsTypeTag(val),
    },
    {
      title: "Earning Period",
      dataIndex: "earningPeriod",
      key: "earningPeriod",
      width: 130,
      render: (val: string) => (
        <Tag icon={<CalendarOutlined />} color="geekblue">
          {val}
        </Tag>
      ),
    },
    {
      title: "Paid Date",
      dataIndex: "paidDate",
      key: "paidDate",
      width: 120,
      render: (val: string) => {
        const displayDate = paidDate
          ? paidDate.format("DD/MM/YYYY")
          : val
          ? dayjs(val).format("DD/MM/YYYY")
          : dayjs().format("DD/MM/YYYY");
        return <span style={{ color: "#334155" }}>{displayDate}</span>;
      },
    },
    {
      title: "Paid Amount",
      dataIndex: "paidAmount",
      key: "paidAmount",
      width: 140,
      align: "right",
      render: (val: number) => (
        <span className="amount-tag">
          ₹{Number(val || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
        </span>
      ),
    },
    {
      title: "Bank A/C No.",
      dataIndex: "bankAcNo",
      key: "bankAcNo",
      width: 160,
      render: (val: string) => (val ? <span className="bank-acc-text">{val}</span> : <Text type="secondary">N/A</Text>),
    },
    {
      title: "IFSC",
      dataIndex: "ifscCode",
      key: "ifscCode",
      width: 130,
      render: (val: string) => (val ? <Tag color="default">{val}</Tag> : <Text type="secondary">-</Text>),
    },
    {
      title: "Bank Name",
      dataIndex: "bankName",
      key: "bankName",
      width: 220,
      render: (val: string) => (
        <Space size="small">
          <BankOutlined style={{ color: "#64748b" }} />
          <span>{val || "Not specified"}</span>
        </Space>
      ),
    },
  ];

  // History Table Columns with Editable STATUS Column
  const historyColumns: ColumnsType<PaymentDistributionRow> = [
    {
      title: "Emp.No.",
      dataIndex: "empNo",
      key: "empNo",
      width: 110,
      fixed: "left",
      render: (val: string) => <Text strong>{val}</Text>,
    },
    {
      title: "Name",
      dataIndex: "empName",
      key: "empName",
      width: 180,
      render: (val: string, record) => (
        <div>
          <div style={{ fontWeight: 600 }}>{val}</div>
          {record.departmentName && (
            <div style={{ fontSize: 11, color: "#64748b" }}>{record.departmentName}</div>
          )}
        </div>
      ),
    },
    {
      title: "Salary Category",
      dataIndex: "salaryCategory",
      key: "salaryCategory",
      width: 140,
      render: (val: string) => (val ? <Tag color="cyan">{val}</Tag> : "-"),
    },
    {
      title: "Earnings Type",
      dataIndex: "earningsType",
      key: "earningsType",
      width: 150,
      render: (val: string) => getEarningsTypeTag(val),
    },
    {
      title: "Earning Period",
      dataIndex: "earningPeriod",
      key: "earningPeriod",
      width: 130,
      render: (val: string) => <Tag color="geekblue">{val}</Tag>,
    },
    {
      title: "Paid Date",
      dataIndex: "paidDate",
      key: "paidDate",
      width: 120,
      render: (val: string) => (val ? dayjs(val).format("DD/MM/YYYY") : "-"),
    },
    {
      title: "Paid Amount",
      dataIndex: "paidAmount",
      key: "paidAmount",
      width: 140,
      align: "right",
      render: (val: number) => (
        <span className="amount-tag">
          ₹{Number(val || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
        </span>
      ),
    },
    {
      title: "Bank A/C No.",
      dataIndex: "bankAcNo",
      key: "bankAcNo",
      width: 160,
      render: (val: string) => (val ? <span className="bank-acc-text">{val}</span> : "-"),
    },
    {
      title: "IFSC",
      dataIndex: "ifscCode",
      key: "ifscCode",
      width: 130,
      render: (val: string) => (val ? <Tag>{val}</Tag> : "-"),
    },
    {
      title: "Bank Name",
      dataIndex: "bankName",
      key: "bankName",
      width: 220,
      render: (val: string) => val || "-",
    },
    {
      title: "Disbursing Company",
      dataIndex: "companyName",
      key: "companyName",
      width: 190,
      render: (val: string) => (val ? <Text strong style={{ color: "#0f172a" }}>{val}</Text> : "-"),
    },
    {
      title: "Disbursing Bank",
      dataIndex: "companyBankName",
      key: "companyBankName",
      width: 220,
      render: (_: any, record: PaymentDistributionRow) => (
        record.companyBankName ? (
          <div>
            <div style={{ fontWeight: 600, color: "#0f172a" }}>{record.companyBankName}</div>
            {record.companyBankAcNo && (
              <div style={{ fontSize: 11, color: "#64748b" }}>
                A/C: <span className="bank-acc-text">{record.companyBankAcNo}</span>
              </div>
            )}
          </div>
        ) : "-"
      ),
    },
    {
      title: "Status",
      dataIndex: "status",
      key: "status",
      width: 110,
      fixed: "right",
      render: (val: string) => {
        const currentStatus = (val || "PAID").toUpperCase();
        return (
          <Tag color={currentStatus === "PAID" ? "success" : "default"}>
            {currentStatus}
          </Tag>
        );
      },
    },
    {
      title: "Action",
      key: "action",
      width: 100,
      fixed: "right",
      align: "center",
      render: (_, record: PaymentDistributionRow) => (
        <Popconfirm
          title="Delete Distribution Record"
          description={`Are you sure you want to delete this payment record for ${record.empName || record.empNo}? It will be removed from History, displayed again under Pending Distribution, and its status will be changed back to Pending.`}
          onConfirm={() => handleDeleteHistoryRecord(record.id!)}
          okText="Yes, Delete"
          cancelText="Cancel"
          okButtonProps={{ danger: true }}
        >
          <Tooltip title="Delete record and revert status back to Pending">
            <Button
              type="text"
              danger
              icon={<DeleteOutlined />}
              size="small"
              loading={deletingId === record.id}
              style={{ fontWeight: 500 }}
            >
              Delete
            </Button>
          </Tooltip>
        </Popconfirm>
      ),
    },
  ];

  return (
    <div className="payment-distribution-container" style={{ padding: isMobile ? 16 : 24 }}>
      {/* ── Page Header (matching Payslips.tsx) ────────────────────────────── */}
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
                      Payment Distribution
                    </Title>
                    <Breadcrumb
                      style={{ marginTop: 4 }}
                      items={[
                        { title: <HomeOutlined />, onClick: () => navigate("/") },
                        {
                          title: "Salary",
                          onClick: () => navigate("/salary"),
                        },
                        { title: "Payment Distribution" },
                      ]}
                    />
                  </div>
                </Flex>
                <Button
                  type="primary"
                  size="small"
                  icon={<FilePdfOutlined />}
                  onClick={() => setPdfModalOpen(true)}
                  style={{
                    backgroundColor: "#1677ff",
                    borderColor: "#1677ff",
                    fontWeight: 600,
                  }}
                >
                  View / Print PDF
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
                    Payment Distribution
                  </Title>
                  <Breadcrumb
                    style={{ marginTop: "4px" }}
                    items={[
                      { title: <HomeOutlined />, onClick: () => navigate("/") },
                      {
                        title: "Salary",
                        onClick: () => navigate("/salary"),
                      },
                      { title: "Payment Distribution" },
                    ]}
                  />
                </div>
              </Flex>

              {/* Right Side: Quick Metrics + Top-Right Download PDF Button */}
              <Flex align="center" gap="middle">
                {hasAppliedFilters && (
                  <div className="payment-distribution-stats">
                    <div className="payment-distribution-stat-card">
                      <DollarCircleOutlined style={{ fontSize: 24, color: "#1677ff" }} />
                      <div>
                        <div style={{ fontSize: 11, color: "#64748b", textTransform: "uppercase" }}>Pending Payouts</div>
                        <div style={{ fontSize: 15, fontWeight: 700, color: "#0f172a" }}>
                          {pendingPagination.total} records (₹{totalPendingAmount.toLocaleString("en-IN", { minimumFractionDigits: 2 })})
                        </div>
                      </div>
                    </div>

                    <div
                      className="payment-distribution-stat-card"
                      style={{ borderColor: selectedRowKeys.length > 0 ? "#16a34a" : "#e2e8f0" }}
                    >
                      <CheckCircleOutlined
                        style={{ fontSize: 24, color: selectedRowKeys.length > 0 ? "#16a34a" : "#94a3b8" }}
                      />
                      <div>
                        <div style={{ fontSize: 11, color: "#64748b", textTransform: "uppercase" }}>
                          Selected for Payment ({selectedRowKeys.length})
                        </div>
                        <div
                          style={{
                            fontSize: 15,
                            fontWeight: 700,
                            color: selectedRowKeys.length > 0 ? "#16a34a" : "#64748b",
                          }}
                        >
                          ₹{totalSelectedAmount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Prominent Download PDF Button at Top-Right Corner */}
                <Button
                  type="primary"
                  icon={<FilePdfOutlined />}
                  size="middle"
                  onClick={() => setPdfModalOpen(true)}
                  style={{
                    backgroundColor: "#1677ff",
                    borderColor: "#1677ff",
                    fontWeight: 600,
                    height: 38,
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    boxShadow: "0 2px 8px rgba(22, 119, 255, 0.25)",
                  }}
                >
                  View / Print PDF
                </Button>
              </Flex>
            </Flex>
          )}
        </Col>
      </Row>

      {/* ── Filter Card (matching Payslips.tsx) ────────────────────────────── */}
      <Card
        variant="borderless"
        style={{ marginBottom: 24 }}
        styles={{ body: { padding: isMobile ? "16px" : "16px 24px" } }}
      >
        <div style={{ display: "flex", alignItems: "flex-end", gap: 16, flexWrap: "wrap" }}>
          {/* Branch */}
          <div style={{ width: isMobile ? "100%" : 160 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Branch</div>
            <Select
              placeholder="All Branches"
              allowClear
              showSearch
              optionFilterProp="label"
              style={{ width: "100%" }}
              value={selectedBranch}
              onChange={(v) => setSelectedBranch(v ?? undefined)}
              options={branches.map((b) => ({ label: b.name, value: b.id }))}
            />
          </div>

          {/* Company (History tab only) */}
          {activeTab === "history" && (
            <div style={{ width: isMobile ? "100%" : 160 }}>
              <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Company</div>
              <Select
                placeholder="All Companies"
                allowClear
                showSearch
                optionFilterProp="label"
                style={{ width: "100%" }}
                value={selectedCompany}
                onChange={(v) => setSelectedCompany(v ?? undefined)}
                options={companies.map((c) => ({ label: c.name, value: c.id }))}
              />
            </div>
          )}

          {/* Division */}
          <div style={{ width: isMobile ? "100%" : 160 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Division</div>
            <Select
              placeholder="All Divisions"
              allowClear
              showSearch
              optionFilterProp="label"
              style={{ width: "100%" }}
              value={selectedDivision}
              onChange={(v) => {
                setSelectedDivision(v ?? undefined);
                setSelectedDepartment(undefined);
              }}
              options={divisions.map((d) => ({ label: d.name, value: d.id }))}
            />
          </div>

          {/* Department */}
          <div style={{ width: isMobile ? "100%" : 160 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Department</div>
            <Select
              placeholder="All Departments"
              allowClear
              showSearch
              optionFilterProp="label"
              style={{ width: "100%" }}
              value={selectedDepartment}
              onChange={(v) => setSelectedDepartment(v ?? undefined)}
              options={filteredDepartments.map((d) => ({ label: d.name, value: d.id }))}
            />
          </div>

          {/* Designation */}
          <div style={{ width: isMobile ? "100%" : 160 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Designation</div>
            <Select
              placeholder="All Designations"
              allowClear
              showSearch
              optionFilterProp="label"
              style={{ width: "100%" }}
              value={selectedDesig}
              onChange={(v) => setSelectedDesig(v ?? undefined)}
              options={designations.map((d) => ({ label: d.name, value: d.id }))}
            />
          </div>

          {/* Salary Category */}
          <div style={{ width: isMobile ? "100%" : 160 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Salary Category</div>
            <Select
              placeholder="All Categories"
              allowClear
              showSearch
              optionFilterProp="label"
              style={{ width: "100%" }}
              value={selectedCategory}
              onChange={(v) => setSelectedCategory(v ?? undefined)}
              options={categories.map((c) => ({ label: c.name, value: c.id }))}
            />
          </div>

          {/* Gender */}
          <div style={{ width: isMobile ? "100%" : 130 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Gender</div>
            <Select
              placeholder="All Genders"
              allowClear
              showSearch
              optionFilterProp="label"
              style={{ width: "100%" }}
              value={selectedGender}
              onChange={(v) => setSelectedGender(v ?? undefined)}
              options={genders.map((g) => ({ label: g.name, value: g.name }))}
            />
          </div>

          {/* Accommodation */}
          <div style={{ width: isMobile ? "100%" : 160 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Accommodation</div>
            <Select
              placeholder="All Accommodations"
              allowClear
              showSearch
              optionFilterProp="label"
              style={{ width: "100%" }}
              value={selectedAccommodation}
              onChange={(v) => setSelectedAccommodation(v ?? undefined)}
              options={accommodations.map((a) => ({ label: a.name, value: a.id }))}
            />
          </div>

          {/* Earnings Type - MANDATORY */}
          <div style={{ width: isMobile ? "100%" : 160 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>
              Earnings Type <span style={{ color: "#ef4444" }}>*</span>
            </div>
            <Select
              placeholder="Select Type"
              allowClear
              status={earningsTypeError ? "error" : undefined}
              style={{ width: "100%" }}
              value={earningsType}
              onChange={handleEarningsTypeChange}
              options={[
                { label: "Salary", value: "SALARY" },
                { label: "Bonus", value: "BONUS" },
                { label: "EL (Earned Leave)", value: "EL" },
                { label: "Settlement", value: "SETTLEMENT" },
              ]}
            />
            {earningsTypeError && (
              <div style={{ color: "#ef4444", fontSize: 11, marginTop: 2 }}>
                Earnings Type is required
              </div>
            )}
          </div>

          {/* Earning Period */}
          <div style={{ width: isMobile ? "100%" : 160 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Earning Period</div>
            <Select
              style={{ width: "100%" }}
              value={earningPeriod}
              onChange={(val) => {
                setEarningPeriod(val);
                setSelectedRecordsMap({});
              }}
              placeholder={
                !earningsType
                  ? "Select Type first"
                  : loadingPeriods
                  ? "Loading periods..."
                  : "All Periods"
              }
              allowClear
              disabled={!earningsType || loadingPeriods}
              loading={loadingPeriods}
              options={availablePeriods.map((p) => ({ label: p, value: p }))}
            />
          </div>

          {/* Paid Date */}
          <div style={{ width: isMobile ? "100%" : 160 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Paid Date</div>
            <DatePicker
              style={{ width: "100%", height: "32px" }}
              value={paidDate}
              onChange={(d) => setPaidDate(d)}
              format="YYYY-MM-DD"
              placeholder="Select Paid Date"
              allowClear
            />
          </div>

          {/* Search Employee */}
          <div style={{ width: isMobile ? "100%" : 180 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Search Employee</div>
            <Input
              placeholder="Search Emp.No or Name..."
              prefix={<SearchOutlined style={{ color: "#bfbfbf" }} />}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              allowClear
              autoComplete="off"
              style={{ width: "100%", height: "32px" }}
              onPressEnter={handleSearch}
            />
          </div>

          {/* Actions */}
          <div>
            <Space>
              <Button
                type="primary"
                icon={<SearchOutlined />}
                onClick={handleSearch}
                loading={loadingPending || loadingHistory}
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
        </div>
      </Card>

      {/* Tabs for Pending vs History */}
      <Tabs
        activeKey={activeTab}
        onChange={handleTabChange}
        items={[
          {
            key: "pending",
            label: (
              <span>
                <FileDoneOutlined /> Pending Distribution
              </span>
            ),
          },
          {
            key: "history",
            label: (
              <span>
                <HistoryOutlined /> Distribution History
              </span>
            ),
          },
        ]}
      />

      {/* Grid View Table Card */}
      {activeTab === "pending" ? (
        <Card className="payment-distribution-table-card">
          {/* Card Toolbar */}
          <div className="payment-distribution-toolbar" style={{ flexDirection: "column", alignItems: "flex-start", gap: 10 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%", flexWrap: "wrap", gap: 8 }}>
              <Space align="center" size="middle" wrap>
                {hasAppliedFilters && (
                  <Text strong style={{ fontSize: 15, color: "#0f172a" }}>
                    Pending Payouts ({pendingPagination.total})
                  </Text>
                )}
                {selectedRowKeys.length > 0 && (
                  <Tag color="success" style={{ fontWeight: 600 }}>
                    {selectedRowKeys.length} selected for payment (₹
                    {totalSelectedAmount.toLocaleString("en-IN", { minimumFractionDigits: 2 })})
                  </Tag>
                )}
              </Space>

              {selectedRowKeys.length > 0 && (
                <Button
                  type="primary"
                  icon={<SaveOutlined />}
                  loading={saving}
                  onClick={handleOpenSaveModal}
                  style={{
                    fontWeight: 600,
                    boxShadow: "0 2px 8px rgba(22, 119, 255, 0.3)",
                  }}
                >
                  Save ({selectedRowKeys.length})
                </Button>
              )}
            </div>

            {hasAppliedFilters && pendingRecords.length > 0 && (
              <Space size="small">
                <Button size="small" icon={<CheckSquareOutlined />} onClick={handleToggleSelectAll}>
                  {isCurrentPageAllSelected ? "Deselect Employee" : "Select Employee"}
                </Button>
                {selectedRowKeys.length > 0 && (
                  <Button size="small" onClick={() => setSelectedRecordsMap({})}>
                    Clear Selection ({selectedRowKeys.length})
                  </Button>
                )}
              </Space>
            )}
          </div>

          {/* Grid Content: Empty Guide or Table */}
          {!hasAppliedFilters ? (
            <div style={{ padding: "64px 20px", textAlign: "center", background: "#ffffff" }}>
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={
                  <div style={{ maxWidth: 500, margin: "0 auto" }}>
                    <div style={{ fontSize: 16, fontWeight: 600, color: "#334155", marginBottom: 6 }}>
                      No Data Displayed
                    </div>
                    <Text type="secondary" style={{ fontSize: 13, lineHeight: 1.6 }}>
                      All filters are cleared. Please select the mandatory{" "}
                      <strong style={{ color: "#1677ff" }}>Earnings Type</strong> (Salary, Bonus, EL, or Settlement)
                      and click <strong>Filter</strong> to retrieve data from the corresponding database table.
                    </Text>
                  </div>
                }
              />
            </div>
          ) : (
            <>
              <Table<PaymentDistributionRow>
                className="payment-distribution-table"
                rowKey={getRowKey}
                columns={pendingColumns}
                dataSource={pendingRecords}
                loading={loadingPending}
                scroll={{ x: 1500 }}
                sticky={{
                  offsetHeader: 0,
                  getContainer: () => (document.querySelector(".main-content-area") as HTMLElement) || window,
                }}
                locale={{
                  emptyText: (
                    <Empty
                      image={Empty.PRESENTED_IMAGE_DEFAULT}
                      description="No pending payout records found for the selected filter criteria."
                    />
                  ),
                }}
                pagination={{
                  current: pendingPagination.current,
                  pageSize: pendingPagination.pageSize,
                  total: pendingPagination.total,
                  showSizeChanger: true,
                  pageSizeOptions: ["10", "15", "20", "50", "100"],
                  showTotal: (total, range) => `${range[0]}-${range[1]} of ${total} records`,
                  onChange: (page, pageSize) => fetchPendingCandidates(page, pageSize),
                }}
              />

              {/* Bottom Bar with Save Button */}
              {pendingRecords.length > 0 && (
                <div className="payment-distribution-bottom-bar">
                  <div>
                    {selectedRowKeys.length > 0 ? (
                      <Text>
                        <strong>{selectedRowKeys.length}</strong> record(s) selected for payment on{" "}
                        <strong>{paidDate ? paidDate.format("DD/MM/YYYY") : dayjs().format("DD/MM/YYYY")}</strong> | Total Amount:{" "}
                        <strong style={{ color: "#16a34a" }}>
                          ₹{totalSelectedAmount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                        </strong>
                      </Text>
                    ) : (
                      <Text type="secondary">
                        Select employee rows using the <strong>checkboxes</strong> or click <strong>Select All</strong> above to select earnings for payment distribution.
                      </Text>
                    )}
                  </div>

                  {/* Save Action */}
                  <Button
                    type="primary"
                    size="large"
                    icon={<SaveOutlined />}
                    disabled={selectedRowKeys.length === 0}
                    loading={saving}
                    onClick={handleOpenSaveModal}
                    style={{
                      minWidth: 170,
                      fontWeight: 600,
                      boxShadow: selectedRowKeys.length > 0 ? "0 4px 14px rgba(22, 119, 255, 0.3)" : undefined,
                    }}
                  >
                    Save {selectedRowKeys.length > 0 ? `(${selectedRowKeys.length})` : ""}
                  </Button>
                </div>
              )}
            </>
          )}
        </Card>
      ) : (
        /* History View Card */
        <Card className="payment-distribution-table-card">
          <div className="payment-distribution-toolbar">
            <Space align="center" size="middle" wrap>
              <Text strong style={{ fontSize: 15, color: "#0f172a" }}>
                Distribution History ({historyPagination.total} records saved)
              </Text>
              {selectedHistoryRowKeys.length > 0 && (
                <Popconfirm
                  title="Bulk Delete Records"
                  description={`Are you sure you want to delete ${selectedHistoryRowKeys.length} selected record(s)? They will be removed from History, displayed again under Pending Distribution, and their statuses will be changed back to Pending.`}
                  onConfirm={handleBulkDeleteHistory}
                  okText="Yes, Delete All"
                  cancelText="Cancel"
                  okButtonProps={{ danger: true }}
                >
                  <Button
                    size="small"
                    danger
                    type="primary"
                    icon={<DeleteOutlined />}
                    loading={deletingBulk}
                  >
                    Delete Selected ({selectedHistoryRowKeys.length})
                  </Button>
                </Popconfirm>
              )}
            </Space>

            <Button
              size="small"
              icon={<ReloadOutlined />}
              onClick={() => fetchHistory(historyPagination.current, historyPagination.pageSize)}
              loading={loadingHistory}
            >
              Refresh
            </Button>
          </div>

          <Table<PaymentDistributionRow>
            className="payment-distribution-table"
            rowKey={(r) => r.id || getRowKey(r)}
            columns={historyColumns}
            dataSource={historyRecords}
            loading={loadingHistory}
            scroll={{ x: 1500 }}
            sticky={{
              offsetHeader: 0,
              getContainer: () => (document.querySelector(".main-content-area") as HTMLElement) || window,
            }}
            rowSelection={{
              selectedRowKeys: selectedHistoryRowKeys,
              onChange: (keys) => setSelectedHistoryRowKeys(keys as number[]),
            }}
            pagination={{
              current: historyPagination.current,
              pageSize: historyPagination.pageSize,
              total: historyPagination.total,
              showSizeChanger: true,
              pageSizeOptions: ["10", "15", "20", "50", "100"],
              showTotal: (total, range) => `${range[0]}-${range[1]} of ${total} records`,
              onChange: (page, pageSize) => fetchHistory(page, pageSize),
            }}
          />
        </Card>
      )}

      {/* Save Payment Distribution Modal: Select Company & Bank */}
      <SavePaymentDistributionModal
        open={saveModalOpen}
        onClose={() => setSaveModalOpen(false)}
        onConfirm={handleConfirmSaveDistribution}
        loading={saving}
        selectedCount={selectedRowKeys.length}
        totalAmount={totalSelectedAmount}
        paidDate={paidDate ? paidDate.format("DD/MM/YYYY") : dayjs().format("DD/MM/YYYY")}
        earningsType={earningsType}
        earningPeriod={earningPeriod}
      />

      {/* NEFT & Online Transfer Report PDF Modal */}
      <DownloadNeftPdfModal
        open={pdfModalOpen}
        onClose={() => setPdfModalOpen(false)}
        selectedRows={selectedRows}
        pendingRecords={allPendingForPdf ?? pendingRecords}
        historyRecords={allHistoryForPdf ?? historyRecords}
        activeTab={activeTab}
        earningsType={earningsType}
        earningPeriod={earningPeriod}
        paidDate={paidDate ? paidDate.format("DD/MM/YYYY") : dayjs().format("DD/MM/YYYY")}
      />
    </div>
  );
};

export default PaymentDistribution;

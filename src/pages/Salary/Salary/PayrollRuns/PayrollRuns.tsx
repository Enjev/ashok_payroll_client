import React, { useEffect, useState, useCallback, useMemo } from "react";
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
  Space,
  Drawer,
  Descriptions,
  Modal,
  Divider,
  Statistic,
  Grid,
  Alert,
  Tooltip,
  Input,
  Checkbox,
  Select,
  DatePicker,
} from "antd";
import {
  ArrowLeftOutlined,
  HomeOutlined,
  CheckCircleOutlined,
  CloudUploadOutlined,
  RollbackOutlined,
  EyeOutlined,
  ReloadOutlined,
  TeamOutlined,
  WalletOutlined,
  FundOutlined,
  InfoCircleOutlined,
  DownloadOutlined,
  SearchOutlined,
  DeleteOutlined,
  StopOutlined,
} from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import { useNavigate } from "react-router-dom";
import dayjs from "dayjs";
import { payrollCalculationService, superAdmin } from "../../../../services/api.services";
import { viewBlobResponse } from "../../../../utils/viewBlobResponse";
import toastService from "../../../../utils/toastService";
import { usePageTitle } from "../../../../hooks/usePageTitle";
import { usePermissions } from "../../../../hooks/usePermission";
import { usePayrollProcessConfig } from "../../../../hooks/usePayrollProcessConfig";
import { accessForPath, satisfiesAccess } from "../../../../constants/pageAccess";
import { useAuth } from "../../../../route/AppContext";
import "./PayrollRuns.css";
import { useAutoSelectSingleState } from "../../../../hooks/useAutoSelectSingle";

const { Title, Text } = Typography;
const { useBreakpoint } = Grid;

// ──────────────────────────────────────────────────────────────────────────────
// Types
// ──────────────────────────────────────────────────────────────────────────────
interface PayrollRun {
  id: number;
  payMonth: string;
  runType: string;
  status: "DRAFT" | "COMPUTED" | "APPROVED" | "PUBLISHING" | "PUBLISHED" | "REVERTED";
  remarks?: string;
  triggeredBy?: string;
  triggeredAt?: string;
  approvedBy?: string;
  approvedByName?: string;
  triggeredByName?: string;
  publishedByName?: string;
  approvedAt?: string;
  publishedBy?: string;
  publishedAt?: string;
  revertedBy?: string;
  revertedAt?: string;
  branchIds?: number[];
  categoryIds?: number[];
  employeeCount?: number;
  divisionIds?: number[];
  departmentIds?: number[];
  designationIds?: number[];
  employeeSearch?: string;
}

interface RunEntry {
  id: number;
  runId: number;
  empNo: string;
  empName: string;
  department: string;
  workingDays: number;
  lopDays: number | string;
  paidDays: number | string;
  grossEarnings: number | string;
  totalDeductions: number | string;
  netPay: number | string;
  pfEmployee: number | string;
  pfEmployer: number | string;
  esiEmployee: number | string;
  esiEmployer: number | string;
  status: string;
  lines: { variableName: string; lineType: string; amount: number | string }[];
}

// ──────────────────────────────────────────────────────────────────────────────
// Helpers
// ──────────────────────────────────────────────────────────────────────────────
const fmt = (v: number | string | undefined) =>
  v !== undefined && v !== null
    ? `₹${Number(v).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
    : "—";

const STATUS_COLOR: Record<string, string> = {
  DRAFT: "default",
  COMPUTED: "processing",
  APPROVED: "blue",
  PUBLISHING: "processing",
  PUBLISHED: "success",
  REVERTED: "warning",
  FAILED: "error",
  DISCARDED: "error",
};

// ──────────────────────────────────────────────────────────────────────────────
// Component
// ──────────────────────────────────────────────────────────────────────────────
const PayrollRuns: React.FC = () => {
  const navigate = useNavigate();
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  const { hasPermission } = usePermissions();
  usePageTitle("Payroll History");

  // The page opens with PAYROLL_RUN:VIEW_ALL; these gate the buttons and match the API, which
  // requires PAYROLL_RUN:CREATE for every run action.
  const { user } = useAuth();
  const canApprove = hasPermission("PAYROLL_RUN:CREATE");
  const canProcess = hasPermission("PAYROLL_RUN:CREATE");

  // Same rule as the side menu: the old Run Payroll page is offered only while the server lists it,
  // otherwise runs start from Payroll Process.
  const processConfig = usePayrollProcessConfig();
  const showLegacyRun = !!processConfig?.legacyPagesVisible
    && satisfiesAccess(accessForPath("salary/calculation"), hasPermission);
  const runTarget = showLegacyRun
    ? "/salary/calculation"
    : processConfig && !processConfig.legacyPagesVisible ? "/salary/process" : null;

  // ── state ──
  const [runs, setRuns] = useState<PayrollRun[]>([]);
  const [loading, setLoading] = useState(false);
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0,
  });
  // A set, not a single id: several runs can be publishing at once, and one finishing must not
  // clear the loading state of the others.
  const [actionLoading, setActionLoading] = useState<Set<number>>(new Set());
  const isBusy = (r: { id: number; status?: string }) =>
    actionLoading.has(r.id) || r.status === "PUBLISHING";

  // ── filter states (matching Payslips.tsx) ──
  const [searchText, setSearchText] = useState("");
  const [selectedMonth, setSelectedMonth] = useState<dayjs.Dayjs | null>(null);

  // Master Lookup Options
  const [branches, setBranches] = useState<{ id: number; name: string }[]>([]);
  const [divisions, setDivisions] = useState<{ id: number; name: string }[]>([]);
  const [departments, setDepartments] = useState<{ id: number; name: string; parentId?: number }[]>([]);
  const [designations, setDesignations] = useState<{ id: number; name: string }[]>([]);
  const [salaryCategories, setSalaryCategories] = useState<{ id: number; name: string }[]>([]);
  const [genders, setGenders] = useState<{ id: string; name: string }[]>([]);
  const [accommodations, setAccommodations] = useState<{ id: number; name: string }[]>([]);

  // Selected Filters
  const [selectedBranch, setSelectedBranch] = useState<number | null>(null);
  const [selectedDivision, setSelectedDivision] = useState<number | null>(null);
  const [selectedDept, setSelectedDept] = useState<number | null>(null);
  const [selectedDesig, setSelectedDesig] = useState<number | null>(null);
  const [selectedSalaryCategory, setSelectedSalaryCategory] = useState<number | null>(null);
  const [selectedGender, setSelectedGender] = useState<string | null>(null);
  const [selectedAccommodation, setSelectedAccommodation] = useState<number | null>(null);
  const [selectedStatus, setSelectedStatus] = useState<string | null>(null);
  const [selectedType, setSelectedType] = useState<string | null>(null);

  // Departments filtered by selected division (matching standard app behavior)
  const filteredDepartments = useMemo(() => {
    if (!selectedDivision) return departments;
    return departments.filter((d) => !d.parentId || d.parentId === selectedDivision);
  }, [departments, selectedDivision]);

  useEffect(() => {
    fetchLookups();
  }, []);

  const fetchLookups = async () => {
    try {
      const results = await Promise.allSettled([
        superAdmin.getActiveBranches(),
        superAdmin.getCommonLookups("DIV"),
        superAdmin.getCommonLookups("DEPT"),
        superAdmin.getCommonLookups("DESG"),
        superAdmin.getAllCategories(),
        superAdmin.getCommonLookups("GENDER"),
        superAdmin.getCommonLookups("ACCOMMODATION"),
      ]);

      const [branchRes, divRes, deptRes, desigRes, catRes, genderRes, accRes] = results;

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
        setSalaryCategories(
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
    } catch {
      // Silently fail - filters will simply be empty
    }
  };

  const handleResetFilters = () => {
    setSelectedBranch(null);
    setSelectedDivision(null);
    setSelectedDept(null);
    setSelectedDesig(null);
    setSelectedSalaryCategory(null);
    setSelectedGender(null);
    setSelectedAccommodation(null);
    setSelectedStatus(null);
    setSelectedMonth(null);
    setSelectedType(null);
    setSearchText("");
    setPagination(prev => ({ ...prev, current: 1 }));
    fetchRuns(1, pagination.pageSize);
  };

  const filteredRuns = useMemo(() => {
    return runs.filter((run: any) => {
      if (selectedBranch !== null && run.branchIds && run.branchIds.length > 0) {
        if (!run.branchIds.includes(selectedBranch)) return false;
      }
      if (selectedDivision !== null && run.divisionIds && run.divisionIds.length > 0) {
        if (!run.divisionIds.includes(selectedDivision)) return false;
      }
      if (selectedDept !== null && run.departmentIds && run.departmentIds.length > 0) {
        if (!run.departmentIds.includes(selectedDept)) return false;
      }
      if (selectedDesig !== null && run.designationIds && run.designationIds.length > 0) {
        if (!run.designationIds.includes(selectedDesig)) return false;
      }
      if (selectedSalaryCategory !== null && run.categoryIds && run.categoryIds.length > 0) {
        if (!run.categoryIds.includes(selectedSalaryCategory)) return false;
      }
      if (selectedGender && run.genders && run.genders.length > 0) {
        if (!run.genders.includes(selectedGender)) return false;
      }
      if (selectedAccommodation && run.accommodationIds && run.accommodationIds.length > 0) {
        if (!run.accommodationIds.includes(selectedAccommodation)) return false;
      }
      if (selectedStatus && run.status !== selectedStatus) {
        return false;
      }
      if (selectedMonth && run.payMonth !== selectedMonth.format("YYYY-MM")) {
        return false;
      }
      if (selectedType && run.runType !== selectedType) {
        return false;
      }
      if (searchText && searchText.trim()) {
        const q = searchText.trim().toLowerCase();
        const matchesRunId = run.id?.toString().includes(q);
        const matchesRemarks = run.remarks?.toLowerCase().includes(q);
        const matchesTriggered = run.triggeredBy?.toLowerCase().includes(q);
        const matchesApproved = run.approvedBy?.toLowerCase().includes(q);
        const matchesPublished = run.publishedBy?.toLowerCase().includes(q);
        const matchesStatus = run.status?.toLowerCase().includes(q);
        const matchesMonth = run.payMonth?.toLowerCase().includes(q);
        const matchesType = run.runType?.toLowerCase().includes(q);
        const matchesEmp = run.employeeSearch?.toLowerCase().includes(q);
        if (
          !matchesRunId &&
          !matchesRemarks &&
          !matchesTriggered &&
          !matchesApproved &&
          !matchesPublished &&
          !matchesStatus &&
          !matchesMonth &&
          !matchesType &&
          !matchesEmp
        ) {
          return false;
        }
      }
      return true;
    });
  }, [
    runs,
    selectedBranch,
    selectedDivision,
    selectedDept,
    selectedDesig,
    selectedSalaryCategory,
    selectedGender,
    selectedAccommodation,
    selectedStatus,
    selectedMonth,
    selectedType,
    searchText,
  ]);

  // detail drawer
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedRun, setSelectedRun] = useState<PayrollRun | null>(null);
  const [entries, setEntries] = useState<RunEntry[]>([]);
  const [entriesLoading, setEntriesLoading] = useState(false);

  // entry breakdown modal
  const [breakdownModalOpen, setBreakdownModalOpen] = useState(false);
  const [selectedEntry, setSelectedEntry] = useState<RunEntry | null>(null);

  // confirm modals
  const [confirmAction, setConfirmAction] = useState<{
    type: "approve" | "publish" | "revert" | "discard" | "unapprove";
    run: PayrollRun;
  } | null>(null);

  /**
   * Reason for an irreversible transition.
   *
   * Recall, discard and unapprove all require one: it is written to the audit trail and shown to
   * whoever reviews the month. The API rejects a blank reason, so the dialog must collect it rather
   * than letting the request fail.
   */
  const [actionReason, setActionReason] = useState("");
  /** Employee number whose wage slip is currently downloading. */
  const [downloadingSlip, setDownloadingSlip] = useState<string | null>(null);

  /**
   * Download an employee's statutory wage slip for this run's pay month.
   *
   * Rendered server-side from the published payslip snapshot, so it reproduces exactly what the
   * employee was paid even if masters have changed since.
   */
  const handleDownloadPayslip = async (empNo: string) => {
    if (!selectedRun) return;
    setDownloadingSlip(empNo);
    try {
      const response = await payrollCalculationService.downloadPayslipPdf(empNo, selectedRun.payMonth);
      viewBlobResponse(response, `Wage-Slip_${empNo}_${selectedRun.payMonth}.pdf`);
      toastService.success(`Wage slip ready for ${empNo}`);
    } catch (err: any) {
      toastService.error(typeof err === "string" ? err : "Failed to download the payslip");
    } finally {
      setDownloadingSlip(null);
    }
  };
  const [overrideWindow, setOverrideWindow] = useState(false);

  /** Transitions that change what people were paid, and therefore need a recorded justification. */
  const reasonRequired = (type?: string) =>
    type === "revert" || type === "discard" || type === "unapprove";

  // ── fetch runs ──
  const fetchRuns = useCallback(async (page?: number, pageSize?: number) => {
    const pageNum = typeof page === "number" ? page : undefined;
    const sizeNum = typeof pageSize === "number" ? pageSize : undefined;
    setLoading(true);
    try {
      const res = await payrollCalculationService.getRuns();
      if (res?.data) {
        // Sort descending by id (most recent first)
        const sorted = [...res.data].sort((a: PayrollRun, b: PayrollRun) => b.id - a.id);
        setRuns(sorted);
        setPagination(prev => ({
          current: pageNum ?? prev.current,
          pageSize: sizeNum ?? prev.pageSize,
          total: sorted.length,
        }));
      }
    } catch (err: any) {
      toastService.error(err?.toString() || "Failed to load payroll runs");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRuns();
  }, [fetchRuns]);

  // ── fetch entries for drawer ──
  const openRunDetail = async (run: PayrollRun) => {
    setSelectedRun(run);
    setDrawerOpen(true);
    setEntries([]);
    setEntriesLoading(true);
    try {
      const res = await payrollCalculationService.getRunEntries(run.id);
      if (res?.data) setEntries(res.data);
    } catch (err) {
      toastService.apiError(err, "Failed to load run entries");
    } finally {
      setEntriesLoading(false);
    }
  };

  // ── actions ──
  const executeAction = async () => {
    if (!confirmAction) return;
    const { type, run } = confirmAction;

    // Block locally rather than letting the API reject it, so the user gets the message in context.
    if (reasonRequired(type) && !actionReason.trim()) {
      toastService.error("A reason is required — it is recorded in the audit trail.");
      return;
    }

    const reason = actionReason.trim();
    setActionLoading((prev) => new Set(prev).add(run.id));
    setConfirmAction(null);
    try {
      if (type === "approve") {
        await payrollCalculationService.approveRun(run.id);
        toastService.success(`Run #${run.id} approved successfully`);
      } else if (type === "publish") {
        // The server publishes in the background (202). Poll until the run leaves PUBLISHING.
        await payrollCalculationService.publishRun(run.id);
        toastService.info(`Publishing run #${run.id} — generating payslips, this can take a few minutes`);
        fetchRuns(); // show the PUBLISHING status in the table while it runs
        let final: PayrollRun | undefined;
        for (let i = 0; i < 200; i++) {
          await new Promise((r) => setTimeout(r, 3000));
          const res = await payrollCalculationService.getRunById(run.id);
          if (res?.data && res.data.status !== "PUBLISHING") {
            final = res.data;
            break;
          }
        }
        if (final?.status === "PUBLISHED") {
          toastService.success(`Run #${run.id} published — payslips generated`);
        } else if (final) {
          throw `Publishing run #${run.id} failed — it is back to ${final.status}. See the run remarks for the reason.`;
        } else {
          toastService.info(`Run #${run.id} is still publishing. Refresh in a moment to see the result.`);
        }
      } else if (type === "revert") {
        await payrollCalculationService.revertRun(run.id, reason, overrideWindow);
        toastService.success(
          `Run #${run.id} recalled. Payslips were deactivated and kept for audit — this month can now be rerun.`
        );
      } else if (type === "discard") {
        await payrollCalculationService.discardRun(run.id, reason);
        toastService.success(`Run #${run.id} discarded. The month is free for a new attempt.`);
      } else if (type === "unapprove") {
        await payrollCalculationService.unapproveRun(run.id, reason);
        toastService.success(`Approval withdrawn for run #${run.id}. It is back to COMPUTED.`);
      }
      setActionReason("");
      setOverrideWindow(false);
      fetchRuns();
      // Refresh drawer if open
      if (selectedRun?.id === run.id && drawerOpen) {
        const refreshed = await payrollCalculationService.getRunById(run.id);
        if (refreshed?.data) setSelectedRun(refreshed.data);
      }
    } catch (err: any) {
      toastService.error(err?.toString() || `Failed to ${type} run`);
    } finally {
      setActionLoading((prev) => {
        const next = new Set(prev);
        next.delete(run.id);
        return next;
      });
    }
  };

  // ──────────────────────────────────────────────────────────────────────────
  // Runs table columns
  // ──────────────────────────────────────────────────────────────────────────
  const runColumns: ColumnsType<PayrollRun> = [
    {
      title: "Run ID",
      dataIndex: "id",
      key: "id",
      width: 90,
      render: (id) => <Text strong>#{id}</Text>,
    },
    {
      title: "Pay Month",
      dataIndex: "payMonth",
      key: "payMonth",
      width: 140,
      render: (m) => dayjs(m + "-01").format("MMMM YYYY"),
    },
    {
      title: "Type",
      dataIndex: "runType",
      key: "runType",
      width: 130,
      render: (t) => <Tag>{t?.replace("_", " ")}</Tag>,
    },
    {
      title: "Status",
      dataIndex: "status",
      key: "status",
      width: 130,
      render: (s: string) => (
        <Tag color={STATUS_COLOR[s] ?? "default"} style={{ fontWeight: 600 }}>
          {s}
        </Tag>
      ),
    },
    {
      title: "Employees",
      key: "employeeCount",
      width: 140,
      render: (_, r) => (
        <Tag color="cyan">
          <TeamOutlined style={{ marginRight: 4 }} />
          {r.employeeCount != null ? `${r.employeeCount} Emps` : "—"}
        </Tag>
      ),
    },
    {
      title: "Triggered",
      key: "triggered",
      width: 170,
      render: (_, r) => (
        <div>
          <Text style={{ fontSize: 12 }}>{r.triggeredByName ?? r.triggeredBy ?? "—"}</Text>
          <br />
          {r.triggeredByName && (
            <>
              <Text type="secondary" style={{ fontSize: 11 }}>{r.triggeredBy}</Text>
              <br />
            </>
          )}
          <Text type="secondary" style={{ fontSize: 11 }}>
            {r.triggeredAt ? dayjs(r.triggeredAt).format("DD MMM YYYY hh:mm A") : "—"}
          </Text>
        </div>
      ),
    },
    {
      title: "Approved By",
      key: "approved",
      width: 170,
      render: (_, r) =>
        r.approvedBy ? (
          <div>
            <Text style={{ fontSize: 12 }}>{r.approvedByName ?? r.approvedBy}</Text>
            <br />
            {r.approvedByName && (
              <>
                <Text type="secondary" style={{ fontSize: 11 }}>{r.approvedBy}</Text>
                <br />
              </>
            )}
            <Text type="secondary" style={{ fontSize: 11 }}>
              {dayjs(r.approvedAt).format("DD MMM YYYY hh:mm A")}
            </Text>
          </div>
        ) : (
          <Text type="secondary">—</Text>
        ),
    },
    {
      title: "Remarks",
      dataIndex: "remarks",
      key: "remarks",
      width: 180,
      ellipsis: true,
      render: (r) => r ?? <Text type="secondary">—</Text>,
    },
    {
      title: "Actions",
      key: "actions",
      fixed: "right" as const,
      width: 250,
      render: (_, run) => {
        const busy = isBusy(run);
        return (
          <Space wrap>
            <Tooltip title="View run entries">
              <Button
                type="text"
                size="small"
                icon={<EyeOutlined style={{ color: "#1890ff", fontSize: 16 }} />}
                onClick={() => openRunDetail(run)}
                loading={busy}
              />
            </Tooltip>

            {run.status === "COMPUTED" && canApprove && run.triggeredBy !== user?.empNo && (
              <Tooltip title="Approve this payroll run">
                <Button
                  size="small"
                  type="primary"
                  icon={<CheckCircleOutlined />}
                  loading={busy}
                  onClick={() => setConfirmAction({ type: "approve", run })}
                >
                  Approve
                </Button>
              </Tooltip>
            )}

            {run.status === "APPROVED" && canProcess && (
              <Tooltip title="Publish — generates payslips for all employees">
                <Button
                  size="small"
                  type="primary"
                  style={{ background: "#52c41a", borderColor: "#52c41a" }}
                  icon={<CloudUploadOutlined />}
                  loading={busy}
                  onClick={() => setConfirmAction({ type: "publish", run })}
                >
                  Publish
                </Button>
              </Tooltip>
            )}

            {run.status === "APPROVED" && canApprove && (
              <Tooltip title="Withdraw approval and return to COMPUTED status">
                <Button
                  size="small"
                  danger
                  icon={<StopOutlined />}
                  loading={busy}
                  onClick={() => setConfirmAction({ type: "unapprove", run })}
                >
                  Unapprove
                </Button>
              </Tooltip>
            )}

            {(run.status === "COMPUTED" || run.status === "DRAFT") && canApprove && (
              <Tooltip title="Discard this run to allow a new attempt for this month">
                <Button
                  size="small"
                  danger
                  icon={<DeleteOutlined />}
                  loading={busy}
                  onClick={() => setConfirmAction({ type: "discard", run })}
                >
                  Discard
                </Button>
              </Tooltip>
            )}

            {run.status === "PUBLISHED" && canProcess && (
              <Tooltip title="Revert — deactivates payslips and retains them for audit (only within 24 hours)">
                <Button
                  size="small"
                  danger
                  icon={<RollbackOutlined />}
                  loading={busy}
                  onClick={() => setConfirmAction({ type: "revert", run })}
                >
                  Revert
                </Button>
              </Tooltip>
            )}
          </Space>
        );
      },
    },
  ];

  // ──────────────────────────────────────────────────────────────────────────
  // Entry columns (inside drawer)
  // ──────────────────────────────────────────────────────────────────────────
  const entryColumns: ColumnsType<RunEntry> = [
    {
      title: "Employee",
      key: "emp",
      width: 190,
      render: (_, e) => (
        <div style={{ minWidth: 0 }}>
          <Text strong ellipsis style={{ fontSize: 13, display: "block" }}>
            {e.empName}
          </Text>
          <br />
          <Text type="secondary" style={{ fontSize: 11 }}>
            {e.empNo}
          </Text>
        </div>
      ),
    },
    { title: "Department", dataIndex: "department", key: "department", width: 140, ellipsis: true },
    {
      title: "Working Days",
      key: "days",
      width: 150,
      render: (_, e) => (
        <Space size={4} style={{ whiteSpace: "nowrap" }}>
          <Tag color="blue">{Number(e.paidDays)} Paid</Tag>
          {Number(e.lopDays) > 0 && <Tag color="red">{Number(e.lopDays)} LOP</Tag>}
        </Space>
      ),
    },
    {
      title: "Gross",
      dataIndex: "grossEarnings",
      key: "grossEarnings",
      width: 110,
      align: "right",
      render: (v) => <Text strong>{fmt(v)}</Text>,
    },
    {
      title: "Deductions",
      dataIndex: "totalDeductions",
      key: "totalDeductions",
      width: 105,
      align: "right",
      render: (v) => <Text type="danger">{fmt(v)}</Text>,
    },
    {
      title: "Net Pay",
      dataIndex: "netPay",
      key: "netPay",
      width: 105,
      align: "right",
      render: (v) => (
        <Text strong style={{ color: "#52c41a" }}>
          {fmt(v)}
        </Text>
      ),
    },
    {
      title: "",
      key: "action",
      width: 85,
      render: (_, e) => (
        <Button
          size="small"
          type="text"
          icon={<InfoCircleOutlined style={{ color: "#1890ff" }} />}
          onClick={() => {
            setSelectedEntry(e);
            setBreakdownModalOpen(true);
          }}
        >
          Lines
        </Button>
      ),
    },
    {
      title: "Payslip",
      key: "payslip",
      width: 110,
      render: (_, e) => {
        // Only offered once the run is PUBLISHED: the slip is rendered from the payslip snapshot
        // taken at publish, so before then there is nothing authoritative to print. Disabled with
        // an explanation rather than hidden, so it is obvious the capability exists.
        const published = selectedRun?.status === "PUBLISHED";
        return (
          <Tooltip
            title={
              published
                ? "View or print the statutory wage slip (Form 25-B)"
                : "Available once this run is published — the slip is generated from the published payslip."
            }
          >
            <Button
              size="small"
              type="text"
              disabled={!published}
              loading={downloadingSlip === e.empNo}
              icon={<DownloadOutlined style={{ color: published ? "#52c41a" : undefined }} />}
              onClick={() => handleDownloadPayslip(e.empNo)}
            >
              PDF
            </Button>
          </Tooltip>
        );
      },
    },
  ];

  // ──────────────────────────────────────────────────────────────────────────
  // Summary stats for drawer header
  // ──────────────────────────────────────────────────────────────────────────
  const totalGross = entries.reduce((s, e) => s + Number(e.grossEarnings || 0), 0);
  const totalNet = entries.reduce((s, e) => s + Number(e.netPay || 0), 0);
  const totalDeductions = entries.reduce((s, e) => s + Number(e.totalDeductions || 0), 0);

  // ──────────────────────────────────────────────────────────────────────────
  // Render
  // ──────────────────────────────────────────────────────────────────────────

  // Where a filter has only one choice, pick it (no extra requests).
  useAutoSelectSingleState([
    { value: selectedBranch, options: branches.map((b: any) => ({ value: b.id })), set: setSelectedBranch },
    { value: selectedDivision, options: divisions.map((d: any) => ({ value: d.id })), set: setSelectedDivision },
    { value: selectedDept, options: filteredDepartments.map((d: any) => ({ value: d.id })), set: setSelectedDept },
    { value: selectedDesig, options: designations.map((d: any) => ({ value: d.id })), set: setSelectedDesig },
    { value: selectedSalaryCategory, options: salaryCategories.map((c: any) => ({ value: c.id })), set: setSelectedSalaryCategory },
    { value: selectedGender, options: genders.map((g: any) => ({ value: g.name })), set: setSelectedGender },
    { value: selectedAccommodation, options: accommodations.map((a: any) => ({ value: a.id })), set: setSelectedAccommodation },
  ]);

  return (
    <div style={{ padding: isMobile ? 16 : 24 }}>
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
                      Payroll History
                    </Title>
                    <Breadcrumb
                      style={{ marginTop: 4 }}
                      items={[
                        { title: <HomeOutlined />, onClick: () => navigate("/") },
                        { title: "Salary", onClick: () => navigate("/salary") },
                        { title: "Payroll History" },
                      ]}
                    />
                  </div>
                </Flex>
                <Space>
                  {runTarget && (
                    <Button
                      type="primary"
                      icon={<FundOutlined />}
                      onClick={() => navigate(runTarget)}
                      size="small"
                    >
                      {showLegacyRun ? "New Run" : "Payroll Process"}
                    </Button>
                  )}
                  <Button
                    icon={<ReloadOutlined />}
                    onClick={() => fetchRuns()}
                    loading={loading}
                    size="small"
                  >
                    Refresh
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
                    Payroll History
                  </Title>
                  <Breadcrumb
                    style={{ marginTop: 4 }}
                    items={[
                      { title: <HomeOutlined />, onClick: () => navigate("/") },
                      { title: "Salary", onClick: () => navigate("/salary") },
                      { title: "Payroll History" },
                    ]}
                  />
                </div>
              </Flex>
              <Space>
                {runTarget && (
                  <Button
                    type="primary"
                    icon={<FundOutlined />}
                    onClick={() => navigate(runTarget)}
                    style={{ height: 32 }}
                  >
                    {showLegacyRun ? "New Payroll Run" : "Payroll Process"}
                  </Button>
                )}
                <Button
                  icon={<ReloadOutlined />}
                  onClick={() => fetchRuns()}
                  loading={loading}
                  style={{ height: 32 }}
                >
                  Refresh
                </Button>
              </Space>
            </Flex>
          )}
        </Col>
      </Row>

      {/* ── Filters Card (matching Payslips.tsx layout & style) ── */}
      <Card
        variant="borderless"
        style={{ marginBottom: 24 }}
        styles={{ body: { padding: isMobile ? "16px" : "16px 24px" } }}
      >
        <div style={{ display: "flex", alignItems: "flex-end", gap: 16, flexWrap: "wrap" }}>
          {/* Pay Month */}
          <div style={{ width: isMobile ? "100%" : 160 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Pay Month</div>
            <DatePicker
              picker="month"
              format="MMMM YYYY"
              placeholder="All Months"
              value={selectedMonth}
              onChange={(val) => setSelectedMonth(val)}
              style={{ width: "100%", height: "32px" }}
              allowClear
            />
          </div>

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
              onChange={(v) => setSelectedBranch(v ?? null)}
              options={branches.map((b) => ({ label: b.name, value: b.id }))}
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
              onChange={(v) => {
                setSelectedDivision(v ?? null);
                setSelectedDept(null);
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
              value={selectedDept}
              onChange={(v) => setSelectedDept(v ?? null)}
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
              value={selectedDesig}
              onChange={(v) => setSelectedDesig(v ?? null)}
              options={designations.map((d) => ({ label: d.name, value: d.id }))}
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
              value={selectedSalaryCategory}
              onChange={(v) => setSelectedSalaryCategory(v ?? null)}
              options={salaryCategories.map((c) => ({ label: c.name, value: c.id }))}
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
              onChange={(v) => setSelectedGender(v ?? null)}
              options={genders.map((g) => ({ label: g.name, value: g.name }))}
            />
          </div>

          {/* Accommodation */}
          <div style={{ width: isMobile ? "100%" : 180 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Accommodation</div>
            <Select
              placeholder="All Accommodations"
              allowClear
              showSearch
              optionFilterProp="label"
              style={{ width: "100%" }}
              value={selectedAccommodation}
              onChange={(v) => setSelectedAccommodation(v ?? null)}
              options={accommodations.map((a) => ({ label: a.name, value: a.id }))}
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
              onChange={(v) => setSelectedStatus(v ?? null)}
              options={[
                { label: "DRAFT", value: "DRAFT" },
                { label: "COMPUTED", value: "COMPUTED" },
                { label: "APPROVED", value: "APPROVED" },
                { label: "PUBLISHED", value: "PUBLISHED" },
                { label: "REVERTED", value: "REVERTED" },
                { label: "FAILED", value: "FAILED" },
                { label: "DISCARDED", value: "DISCARDED" },
              ]}
            />
          </div>

          {/* Run Type */}
          <div style={{ width: isMobile ? "100%" : 160 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Run Type</div>
            <Select
              placeholder="All Types"
              style={{ width: "100%" }}
              allowClear
              value={selectedType}
              onChange={(v) => setSelectedType(v ?? null)}
              options={[
                { label: "Full Run", value: "FULL_RUN" },
                { label: "Supplementary", value: "SUPPLEMENTARY" },
                { label: "Off Cycle", value: "OFF_CYCLE" },
              ]}
            />
          </div>

          {/* Search Employee */}
          <div style={{ width: isMobile ? "100%" : 180 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Search Employee</div>
            <Input
              placeholder="Search run, employee name or ID..."
              prefix={<SearchOutlined style={{ color: "#bfbfbf" }} />}
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              allowClear
              autoComplete="off"
              style={{ width: "100%", height: "32px" }}
              onPressEnter={() => {
                setPagination(prev => ({ ...prev, current: 1 }));
                fetchRuns(1, pagination.pageSize);
              }}
            />
          </div>

          {/* Actions */}
          <div>
            <Space>
              <Button
                type="primary"
                icon={<SearchOutlined />}
                onClick={() => {
                  setPagination(prev => ({ ...prev, current: 1 }));
                  fetchRuns(1, pagination.pageSize);
                }}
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

          {(selectedBranch !== null ||
            selectedDivision !== null ||
            selectedDept !== null ||
            selectedDesig !== null ||
            selectedSalaryCategory !== null ||
            selectedStatus ||
            selectedMonth ||
            selectedType ||
            searchText) && (
            <div style={{ paddingBottom: 6 }}>
              <Text type="secondary" style={{ fontSize: 12 }}>
                Showing <strong>{filteredRuns.length}</strong> of {runs.length} runs
              </Text>
            </div>
          )}
        </div>
      </Card>

      {/* ── Runs Table ── */}
      <Card>
        {loading ? (
          <div style={{ textAlign: "center", padding: 60 }}>
            <Spin size="large" />
          </div>
        ) : (
          <Table
            rowKey="id"
            columns={runColumns}
            dataSource={filteredRuns}
            pagination={{
              current: pagination.current,
              pageSize: pagination.pageSize,
              total: filteredRuns.length,
              showSizeChanger: true,
              pageSizeOptions: ["10", "20", "50", "100"],
              showTotal: (total, range) =>
                `${range[0]}-${range[1]} of ${total} runs`,
              onChange: (page, pageSize) => {
                setPagination(prev => ({ ...prev, current: page, pageSize }));
                fetchRuns(page, pageSize);
              },
              onShowSizeChange: (_current, size) => {
                setPagination(prev => ({ ...prev, current: 1, pageSize: size }));
                fetchRuns(1, size);
              },
            }}
            scroll={{ x: 1250 }}
            locale={{ emptyText: "No payroll runs found matching the selected filters." }}
          />
        )}
      </Card>

      {/* ══════════════════════════════════════════════════════════════════════
          Run Detail Drawer
      ══════════════════════════════════════════════════════════════════════ */}
      <Drawer
        title={
          selectedRun ? (
            <Flex gap={12} align="center">
              <Text strong style={{ fontSize: 16 }}>
                Run #{selectedRun.id}
              </Text>
              <Tag color={STATUS_COLOR[selectedRun.status]} style={{ fontWeight: 600 }}>
                {selectedRun.status}
              </Tag>
              <Text type="secondary">
                {selectedRun.payMonth
                  ? dayjs(selectedRun.payMonth + "-01").format("MMMM YYYY")
                  : ""}
              </Text>
            </Flex>
          ) : (
            "Run Detail"
          )
        }
        width={isMobile ? "100%" : 1060}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        extra={
          selectedRun && (
            <Space>
              {selectedRun.status === "COMPUTED" && canApprove && selectedRun.triggeredBy !== user?.empNo && (
                <Button
                  type="primary"
                  icon={<CheckCircleOutlined />}
                  loading={isBusy(selectedRun)}
                  onClick={() => setConfirmAction({ type: "approve", run: selectedRun })}
                >
                  Approve
                </Button>
              )}
              {selectedRun.status === "APPROVED" && canProcess && (
                <Button
                  type="primary"
                  style={{ background: "#52c41a", borderColor: "#52c41a" }}
                  icon={<CloudUploadOutlined />}
                  loading={isBusy(selectedRun)}
                  onClick={() => setConfirmAction({ type: "publish", run: selectedRun })}
                >
                  Publish
                </Button>
              )}
              {selectedRun.status === "APPROVED" && canApprove && (
                <Button
                  danger
                  icon={<StopOutlined />}
                  loading={isBusy(selectedRun)}
                  onClick={() => setConfirmAction({ type: "unapprove", run: selectedRun })}
                >
                  Unapprove
                </Button>
              )}
              {(selectedRun.status === "COMPUTED" || selectedRun.status === "DRAFT") && canApprove && (
                <Button
                  danger
                  icon={<DeleteOutlined />}
                  loading={isBusy(selectedRun)}
                  onClick={() => setConfirmAction({ type: "discard", run: selectedRun })}
                >
                  Discard
                </Button>
              )}
              {selectedRun.status === "PUBLISHED" && canProcess && (
                <Button
                  danger
                  icon={<RollbackOutlined />}
                  loading={isBusy(selectedRun)}
                  onClick={() => setConfirmAction({ type: "revert", run: selectedRun })}
                >
                  Revert
                </Button>
              )}
            </Space>
          )
        }
      >
        {selectedRun && (
          <>
            {/* Meta info */}
            <Descriptions size="small" bordered column={isMobile ? 1 : 2} style={{ marginBottom: 20 }}>
              <Descriptions.Item label="Run Type">
                <Tag>{selectedRun.runType?.replace("_", " ")}</Tag>
              </Descriptions.Item>
              <Descriptions.Item label="Status">
                <Tag color={STATUS_COLOR[selectedRun.status]} style={{ fontWeight: 600 }}>
                  {selectedRun.status}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label="Triggered By">
                {selectedRun.triggeredByName ? `${selectedRun.triggeredByName} (${selectedRun.triggeredBy})` : selectedRun.triggeredBy ?? "—"}
              </Descriptions.Item>
              <Descriptions.Item label="Triggered At">
                {selectedRun.triggeredAt
                  ? dayjs(selectedRun.triggeredAt).format("DD MMM YYYY, hh:mm A")
                  : "—"}
              </Descriptions.Item>
              {selectedRun.approvedBy && (
                <>
                  <Descriptions.Item label="Approved By">
                    {selectedRun.approvedByName ? `${selectedRun.approvedByName} (${selectedRun.approvedBy})` : selectedRun.approvedBy}
                  </Descriptions.Item>
                  <Descriptions.Item label="Approved At">
                    {dayjs(selectedRun.approvedAt).format("DD MMM YYYY, hh:mm A")}
                  </Descriptions.Item>
                </>
              )}
              {selectedRun.publishedBy && (
                <>
                  <Descriptions.Item label="Published By">
                    {selectedRun.publishedByName ? `${selectedRun.publishedByName} (${selectedRun.publishedBy})` : selectedRun.publishedBy}
                  </Descriptions.Item>
                  <Descriptions.Item label="Published At">
                    {dayjs(selectedRun.publishedAt).format("DD MMM YYYY, hh:mm A")}
                  </Descriptions.Item>
                </>
              )}
              {selectedRun.revertedBy && (
                <>
                  <Descriptions.Item label="Reverted By">{selectedRun.revertedBy}</Descriptions.Item>
                  <Descriptions.Item label="Reverted At">
                    {dayjs(selectedRun.revertedAt).format("DD MMM YYYY, hh:mm A")}
                  </Descriptions.Item>
                </>
              )}
              {selectedRun.remarks && (
                <Descriptions.Item label="Remarks" span={2}>
                  {selectedRun.remarks}
                </Descriptions.Item>
              )}
            </Descriptions>

            <Divider orientation="left">
              <TeamOutlined /> Employee Salary Summary
            </Divider>

            {/* Summary stats */}
            {entries.length > 0 && (
              <Row gutter={[16, 16]} style={{ marginBottom: 20 }}>
                <Col xs={24} sm={8}>
                  <Card size="small" className="payroll-stat-card">
                    <Statistic
                      title="Employees Processed"
                      value={entries.length}
                      prefix={<TeamOutlined />}
                      valueStyle={{ color: "#1890ff" }}
                    />
                  </Card>
                </Col>
                <Col xs={24} sm={8}>
                  <Card size="small" className="payroll-stat-card">
                    <Statistic
                      title="Total Gross"
                      value={totalGross}
                      prefix={<WalletOutlined />}
                      precision={2}
                      formatter={(v) => `₹${Number(v).toLocaleString("en-IN")}`}
                      valueStyle={{ color: "#52c41a" }}
                    />
                  </Card>
                </Col>
                <Col xs={24} sm={8}>
                  <Card size="small" className="payroll-stat-card">
                    <Statistic
                      title="Total Net Pay"
                      value={totalNet}
                      prefix={<FundOutlined />}
                      precision={2}
                      formatter={(v) => `₹${Number(v).toLocaleString("en-IN")}`}
                      valueStyle={{ color: "#722ed1" }}
                    />
                  </Card>
                </Col>
              </Row>
            )}

            {/* Entries table */}
            {entriesLoading ? (
              <div style={{ textAlign: "center", padding: 40 }}>
                <Spin />
              </div>
            ) : (
              <Table
                rowKey="id"
                columns={entryColumns}
                dataSource={entries}
                pagination={{ pageSize: 8, showSizeChanger: false }}
                size="small"
                tableLayout="fixed"
                scroll={{ x: 995 }}
                locale={{
                  emptyText:
                    selectedRun.status === "DRAFT"
                      ? "Run is still computing… refresh in a moment."
                      : "No entries found.",
                }}
              />
            )}
          </>
        )}
      </Drawer>

      {/* ══════════════════════════════════════════════════════════════════════
          Line-item Breakdown Modal
      ══════════════════════════════════════════════════════════════════════ */}
      <Modal
        open={breakdownModalOpen}
        onCancel={() => setBreakdownModalOpen(false)}
        footer={null}
        title={
          selectedEntry ? (
            <span>
              Salary Breakdown — <strong>{selectedEntry.empName}</strong>
            </span>
          ) : (
            "Breakdown"
          )
        }
        width={520}
        destroyOnHidden
      >
        {selectedEntry && (
          <>
            {/* Earnings */}
            <Text strong style={{ color: "#52c41a" }}>
              Earnings
            </Text>
            <Divider style={{ margin: "6px 0 10px" }} />
            {selectedEntry.lines
              .filter((l) => l.lineType === "EARNING" || l.lineType === "ALLOWANCE")
              .map((l, i) => (
                <Flex key={i} justify="space-between" style={{ marginBottom: 6 }}>
                  <Text type="secondary">{l.variableName}</Text>
                  <Text strong>{fmt(l.amount)}</Text>
                </Flex>
              ))}
            <Divider style={{ margin: "10px 0" }} />
            <Flex justify="space-between" style={{ marginBottom: 16 }}>
              <Text strong>Total Gross</Text>
              <Text strong style={{ color: "#52c41a" }}>
                {fmt(selectedEntry.grossEarnings)}
              </Text>
            </Flex>

            {/* Deductions */}
            <Text strong style={{ color: "#ff4d4f" }}>
              Deductions
            </Text>
            <Divider style={{ margin: "6px 0 10px" }} />
            {selectedEntry.lines
              .filter((l) => l.lineType === "DEDUCTION")
              .map((l, i) => (
                <Flex key={i} justify="space-between" style={{ marginBottom: 6 }}>
                  <Text type="secondary">{l.variableName}</Text>
                  <Text strong type="danger">
                    {fmt(l.amount)}
                  </Text>
                </Flex>
              ))}
            <Divider style={{ margin: "10px 0" }} />
            <Flex justify="space-between" style={{ marginBottom: 6 }}>
              <Text type="secondary">Total Deductions</Text>
              <Text strong type="danger">
                {fmt(selectedEntry.totalDeductions)}
              </Text>
            </Flex>

            {/* Net */}
            <div
              style={{
                background: "#f6ffed",
                border: "1px solid #b7eb8f",
                borderRadius: 8,
                padding: "12px 16px",
                marginTop: 12,
              }}
            >
              <Flex justify="space-between">
                <Text strong style={{ fontSize: 15 }}>
                  Net Pay
                </Text>
                <Text strong style={{ fontSize: 16, color: "#52c41a" }}>
                  {fmt(selectedEntry.netPay)}
                </Text>
              </Flex>
            </div>

            {/* Employer contributions */}
            {(Number(selectedEntry.pfEmployer) > 0 || Number(selectedEntry.esiEmployer) > 0) && (
              <>
                <Divider style={{ margin: "14px 0" }} />
                <Text type="secondary" style={{ fontSize: 12 }}>
                  Employer Contributions (not deducted from employee)
                </Text>
                <Flex justify="space-between" style={{ marginTop: 6 }}>
                  <Text type="secondary">PF Employer</Text>
                  <Text>{fmt(selectedEntry.pfEmployer)}</Text>
                </Flex>
                <Flex justify="space-between" style={{ marginTop: 4 }}>
                  <Text type="secondary">ESI Employer</Text>
                  <Text>{fmt(selectedEntry.esiEmployer)}</Text>
                </Flex>
                <Flex justify="space-between" style={{ marginTop: 8 }}>
                  <Text strong>Total CTC</Text>
                  <Text strong>
                    {fmt(
                      Number(selectedEntry.grossEarnings) +
                        Number(selectedEntry.pfEmployer) +
                        Number(selectedEntry.esiEmployer)
                    )}
                  </Text>
                </Flex>
              </>
            )}
          </>
        )}
      </Modal>

      {/* ══════════════════════════════════════════════════════════════════════
          Confirm Action Modal
      ══════════════════════════════════════════════════════════════════════ */}
      <Modal
        open={!!confirmAction}
        onCancel={() => setConfirmAction(null)}
        onOk={executeAction}
        okText={
          confirmAction?.type === "approve"
            ? "Yes, Approve"
            : confirmAction?.type === "publish"
            ? "Yes, Publish"
            : confirmAction?.type === "discard"
            ? "Yes, Discard"
            : confirmAction?.type === "unapprove"
            ? "Yes, Unapprove"
            : "Yes, Revert"
        }
        okButtonProps={{
          danger: confirmAction?.type === "revert" || confirmAction?.type === "discard" || confirmAction?.type === "unapprove",
          style:
            confirmAction?.type === "publish"
              ? { background: "#52c41a", borderColor: "#52c41a" }
              : undefined,
        }}
        title={
          confirmAction?.type === "approve"
            ? "Approve Payroll Run"
            : confirmAction?.type === "publish"
            ? "Publish Payroll Run"
            : confirmAction?.type === "discard"
            ? "Discard Payroll Run"
            : confirmAction?.type === "unapprove"
            ? "Withdraw Approval"
            : "Recall Payroll Run"
        }
        destroyOnHidden
      >
        {confirmAction && (
          <>
            {confirmAction.type === "approve" && (
              <p>
                Are you sure you want to <strong>approve</strong> Run #{confirmAction.run.id} for{" "}
                <strong>{dayjs(confirmAction.run.payMonth + "-01").format("MMMM YYYY")}</strong>?
                <br />
                <Text type="secondary" style={{ fontSize: 12 }}>
                  Note: The person who created this run cannot approve it (2-person integrity check).
                </Text>
              </p>
            )}
            {confirmAction.type === "publish" && (
              <p>
                Publishing Run #{confirmAction.run.id} will <strong>generate payslips</strong> for all
                processed employees. This action will make salaries visible to employees.
                <br />
                <br />
                Continue?
              </p>
            )}
            {confirmAction.type === "revert" && (
              <Alert
                type="warning"
                showIcon
                message="Payslips will be deactivated and kept for audit — not deleted."
                description={
                  <>
                    The figures employees were paid stay inspectable, and this month becomes free for
                    a new attempt. Recall is normally allowed within 24 hours of publishing; past that
                    a privileged override is required.
                  </>
                }
                style={{ marginBottom: 16 }}
              />
            )}
            {confirmAction.type === "discard" && (
              <Alert
                type="warning"
                showIcon
                message="This run will be abandoned and the month freed for a new attempt."
                description="No payslips exist yet. The computed entries are deactivated and kept for audit, not deleted."
                style={{ marginBottom: 16 }}
              />
            )}
            {confirmAction.type === "unapprove" && (
              <Alert
                type="info"
                showIcon
                message="Approval will be withdrawn and the run returned to COMPUTED."
                description="Use this to correct a run that was approved in error. It will need approving again before it can be published."
                style={{ marginBottom: 16 }}
              />
            )}

            {/* A reason is mandatory for anything that changes what people were paid — it is
                recorded permanently in the audit trail and shown to whoever reviews the month. */}
            {reasonRequired(confirmAction.type) && (
              <>
                <Text strong>
                  Reason <Text type="danger">*</Text>
                </Text>
                <Input.TextArea
                  rows={3}
                  value={actionReason}
                  onChange={(e) => setActionReason(e.target.value)}
                  placeholder="Why is this being done? e.g. 'Attendance for 12 employees corrected after finalization — ref HR/2026/114'"
                  maxLength={2000}
                  showCount
                  style={{ marginTop: 6 }}
                />
                <Text type="secondary" style={{ fontSize: 12 }}>
                  Recorded permanently in the run's audit trail.
                </Text>
              </>
            )}

            {confirmAction.type === "revert" && (
              <div style={{ marginTop: 12 }}>
                <Checkbox
                  checked={overrideWindow}
                  onChange={(e) => setOverrideWindow(e.target.checked)}
                >
                  Override the recall window
                </Checkbox>
                <br />
                <Text type="secondary" style={{ fontSize: 12 }}>
                  Only needed if more than 24 hours have passed since publishing. The override is
                  audited alongside your reason.
                </Text>
              </div>
            )}
          </>
        )}
      </Modal>
    </div>
  );
};

export default PayrollRuns;

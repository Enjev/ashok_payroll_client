import React, { useState } from "react";
import {
  Breadcrumb,
  Button,
  Card,
  Col,
  DatePicker,
  Flex,
  Form,
  Input,
  Row,
  Select,
  Space,
  Statistic,
  Table,
  Tag,
  Typography,
  Drawer,
  Divider,
  Switch,
  Checkbox,
  Modal,
  Alert,
  Tooltip,
  Spin,
  Steps,
  Progress,
  Grid,
  Pagination,
  Empty,
} from "antd";
import {
  HomeOutlined,
  SearchOutlined,
  ReloadOutlined,
  CalculatorOutlined,
  EyeOutlined,
  DownloadOutlined,
  CheckCircleOutlined,
  TeamOutlined,
  BankOutlined,
  FileTextOutlined,
  ArrowLeftOutlined,
  TableOutlined,
  AppstoreOutlined,
  UnorderedListOutlined,
  LoadingOutlined,
} from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import dayjs from "dayjs";
import "./SalaryCalculation.css";
import { payrollCalculationService, superAdmin } from "../../../../services/api.services";
import { viewBlobResponse } from "../../../../utils/viewBlobResponse";
import toastService from "../../../../utils/toastService";
import { useAutoSelectSingleState } from "../../../../hooks/useAutoSelectSingle";

const { Title, Text } = Typography;

interface PayrollEmployee {
  key: string;
  empNo: string;
  empName: string;
  department: string;
  paidDays: number;
  lopDays: number;
  grossSalary: number;
  deductions: number;
  netSalary: number;
  overtimeHours?: number;
  totalDays?: number;
  lopDetails?: { date: string; reason: string }[];
  breakdown?: any;
  isProcessed?: boolean;
  /**
   * TRUE when this preview was computed from DRAFT (non-finalized) attendance.
   * A production run is hard-blocked until attendance is finalized, so this can only be true for a
   * preview — the figures are indicative and not payable.
   */
  draftAttendance?: boolean;
  /** TRUE when this employee could not be calculated. Carries {@link skipReason}. */
  skipped?: boolean;
  /** Why this employee was skipped, in words the user can act on. */
  skipReason?: string;
}

/**
 * Backend BigDecimals arrive as numbers or strings; a genuinely absent value must stay absent rather
 * than becoming 0, so the drawer can render "—" instead of a misleading zero.
 */
const numOrNull = (v: any): number | null =>
  v === null || v === undefined || v === "" ? null : Number(v);

/**
 * Where the in-flight payroll run is remembered so progress survives navigation.
 *
 * A payroll run computes in the background on the server and can take minutes. Previously the
 * progress lived only in component state, so closing the page or navigating away lost all trace of
 * it — the run kept going server-side but the user had no way back to it except hunting through
 * Payroll History. Persisting the run id means we can pick the progress back up on return.
 *
 * Scoped per pay month so two months in progress cannot overwrite each other.
 */
const ACTIVE_RUN_STORAGE_KEY = "payroll.activeRun";

type ActiveRunMarker = { id: number; payMonth: string; startedAt: number };

/** Browser storage can throw (private mode, blocked site data), so every access is guarded. */
const readActiveRun = (): ActiveRunMarker | null => {
  try {
    const raw = window.localStorage.getItem(ACTIVE_RUN_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as ActiveRunMarker) : null;
  } catch {
    return null;
  }
};

const writeActiveRun = (marker: ActiveRunMarker | null) => {
  try {
    if (marker) window.localStorage.setItem(ACTIVE_RUN_STORAGE_KEY, JSON.stringify(marker));
    else window.localStorage.removeItem(ACTIVE_RUN_STORAGE_KEY);
  } catch {
    /* progress simply will not survive navigation — not worth failing the run over */
  }
};

/** Statuses from which nothing more will happen on its own. */
const TERMINAL_STATUSES = ["COMPUTED", "APPROVED", "PUBLISHED", "REVERTED", "DISCARDED", "FAILED"];

const SalaryCalculation: React.FC = () => {
  const navigate = useNavigate();
  const screens = Grid.useBreakpoint();
  const isMobile = !screens.md;
  const [filterForm] = Form.useForm();
  const [employees, setEmployees] = useState<PayrollEmployee[]>([]);
  const [loadingEmployees, setLoadingEmployees] = useState(false);
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);
  const [calculating, setCalculating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [calculated, setCalculated] = useState(false);
  const [drawerVisible, setDrawerVisible] = useState(false);
  const [selectedEmp, setSelectedEmp] = useState<PayrollEmployee | null>(null);
  const [viewMode, setViewMode] = useState<"table" | "card">("table");
  const [searchText, setSearchText] = useState("");
  const [payrollMonth, setPayrollMonth] = useState<any>(() => {
    const m = new URLSearchParams(window.location.search).get("month");
    return m && /^\d{4}-\d{2}$/.test(m) ? dayjs(`${m}-01`) : dayjs();
  });
  const [lopModalVisible, setLopModalVisible] = useState(false);
  const [processedEmpIds, setProcessedEmpIds] = useState<string[]>([]);
  // Employees in a run that is not published yet (no payslip): empNo -> run id and status.
  const [openRunByEmp, setOpenRunByEmp] = useState<Record<string, { runId: number; status: string }>>({});
  const isLocked = (empNo: string) => processedEmpIds.includes(empNo) || !!openRunByEmp[empNo];
  const runTag = (empNo: string, small = false) => {
    const r = openRunByEmp[empNo];
    if (!r || processedEmpIds.includes(empNo)) return null;
    return (
      <Tag color={r.status === "APPROVED" ? "processing" : "warning"} style={{ marginLeft: 8, ...(small ? { fontSize: 10 } : {}) }}>
        Run #{r.runId} · {r.status === "APPROVED" ? "Awaiting publish" : r.status === "COMPUTED" ? "Awaiting approval" : r.status}
      </Tag>
    );
  };
  /**
   * Whether payroll may be run for the selected month, and if not, exactly what needs fixing.
   *
   * The hard prerequisite is attendance finalization. Fetching this up front means the UI never
   * offers an action that the API will reject.
   */
  const [eligibility, setEligibility] = useState<any>(null);
  /**
   * How many employees to load per page, chosen by the user.
   *
   * Fixed at 1000 before, which made the request slow enough to look hung and produced a page so
   * long it was unusable. 50 is a deliberate default: enough to work with, quick to return, and the
   * table paginates so a larger fetch is rarely what you actually want.
   */
  const [employeePageSize, setEmployeePageSize] = useState<number>(50);
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 25,
    total: 0,
  });
  /** Employee number whose payslip PDF is currently downloading. */
  const [downloadingSlip, setDownloadingSlip] = useState<string | null>(null);

  /**
   * Download an employee's statutory wage slip (Form 25-B) as a PDF.
   *
   * A payslip only exists once the payroll run is PUBLISHED — it is rendered from the snapshot taken
   * at that moment. Before then the API returns 404, surfaced here as a plain explanation rather
   * than a failed download, because "nothing happened" on a click is the worst outcome.
   */
  const handleDownloadPayslip = async (empNo: string) => {
    const payMonth = payrollMonth ? payrollMonth.format("YYYY-MM") : dayjs().format("YYYY-MM");
    setDownloadingSlip(empNo);
    try {
      const response = await payrollCalculationService.downloadPayslipPdf(empNo, payMonth);
      viewBlobResponse(response, `Wage-Slip_${empNo}_${payMonth}.pdf`);
      toastService.success(`Wage slip ready for ${empNo}`);
    } catch (err: any) {
      toastService.error(typeof err === "string" ? err : "Failed to download the payslip");
    } finally {
      setDownloadingSlip(null);
    }
  };
  // Payroll Run state
  const [runResult, setRunResult] = useState<{ id: number; status: string; payMonth: string } | null>(null);
  const [pollingRunId, setPollingRunId] = useState<number | null>(null);
  /** Seconds elapsed since this run started computing — shown so a long run does not look stuck. */
  const [elapsedSecs, setElapsedSecs] = useState(0);
  /** True while we are re-attaching to a run that was already in flight when the page opened. */
  const [resuming, setResuming] = useState(false);
  // Interval ref so polling can be cleared on unmount and on terminal status
  const pollIntervalRef = React.useRef<ReturnType<typeof setInterval> | null>(null);
  const elapsedIntervalRef = React.useRef<ReturnType<typeof setInterval> | null>(null);
  const runStartedAtRef = React.useRef<number | null>(null);

  const stopPolling = React.useCallback(() => {
    if (pollIntervalRef.current !== null) {
      clearInterval(pollIntervalRef.current);
      pollIntervalRef.current = null;
    }
    if (elapsedIntervalRef.current !== null) {
      clearInterval(elapsedIntervalRef.current);
      elapsedIntervalRef.current = null;
    }
    setPollingRunId(null);
  }, []);

  // Clear intervals when the component unmounts. Note the RUN itself keeps going server-side —
  // that is the point of persisting the marker below.
  React.useEffect(() => {
    return () => {
      if (pollIntervalRef.current !== null) clearInterval(pollIntervalRef.current);
      if (elapsedIntervalRef.current !== null) clearInterval(elapsedIntervalRef.current);
      pollIntervalRef.current = null;
      elapsedIntervalRef.current = null;
    };
  }, []);

  // Filter state — mirrors Employee.tsx pattern
  const [branches, setBranches] = useState<any[]>([]);
  const [divisions, setDivisions] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [designations, setDesignations] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [genders, setGenders] = useState<any[]>([]);
  const [accommodations, setAccommodations] = useState<any[]>([]);
  const [selectedBranch, setSelectedBranch] = useState<number | null>(null);
  const [selectedDivision, setSelectedDivision] = useState<number | null>(null);
  const [selectedDept, setSelectedDept] = useState<number | null>(null);
  const [selectedDesignation, setSelectedDesignation] = useState<number | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
  const [selectedGender, setSelectedGender] = useState<string | null>(null);
  const [selectedAccommodation, setSelectedAccommodation] = useState<number | null>(null);

  React.useEffect(() => {
    fetchLookups();
  }, []);

  /**
   * Attach to a payroll run and follow it to completion.
   *
   * Shared by "just started a run" and "resumed an existing one", so both paths behave identically —
   * same progress, same terminal handling, same cleanup.
   *
   * @param startedAt when the run began, so elapsed time is correct after a resume rather than
   *                  restarting from zero
   */
  const attachToRun = React.useCallback(
    (runId: number, payMonth: string, startedAt: number) => {
      stopPolling();
      runStartedAtRef.current = startedAt;
      setPollingRunId(runId);
      setElapsedSecs(Math.max(0, Math.floor((Date.now() - startedAt) / 1000)));
      writeActiveRun({ id: runId, payMonth, startedAt });

      // A ticking counter, so a slow run reads as "working" rather than "hung".
      elapsedIntervalRef.current = setInterval(() => {
        if (runStartedAtRef.current)
          setElapsedSecs(Math.max(0, Math.floor((Date.now() - runStartedAtRef.current) / 1000)));
      }, 1000);

      let attempts = 0;
      const MAX_ATTEMPTS = 200; // ~10 minutes at 3s. A 5,000-employee run should take seconds.

      pollIntervalRef.current = setInterval(async () => {
        attempts++;
        if (attempts > MAX_ATTEMPTS) {
          stopPolling();
          toastService.warning(
            `Payroll run #${runId} is still processing after 10 minutes. It is safe to leave this ` +
            `page — check Salary > Payroll History for the outcome.`
          );
          return;
        }
        try {
          const pollRes = await payrollCalculationService.getRunById(runId);
          const run = pollRes?.data as { id: number; status: string; payMonth: string } | undefined;
          if (!run) return;

          setRunResult({ id: run.id, status: run.status, payMonth: run.payMonth });

          if (TERMINAL_STATUSES.includes(run.status)) {
            stopPolling();
            writeActiveRun(null); // nothing left to resume
            if (run.status === "COMPUTED") {
              toastService.success(`Payroll run #${runId} computed successfully — ready for approval.`);
              fetchProcessedStatus();
            } else if (run.status === "FAILED") {
              toastService.error(
                `Payroll run #${runId} failed. Open Salary > Payroll History to see the reason.`
              );
            }
          }
        } catch {
          // A transient poll failure should not abandon the run — the next tick retries. Only the
          // attempt cap ends it.
        }
      }, 3000);
    },
    [stopPolling]
  );

  /**
   * On mount, re-attach to a run that was still in flight when the page was last closed.
   *
   * The run continues on the server regardless, so the only thing lost by navigating away was
   * visibility. This restores it: if the run has since finished, its outcome is shown immediately;
   * if it is still going, polling resumes with the original elapsed time.
   */
  React.useEffect(() => {
    const marker = readActiveRun();
    if (!marker) return;
    let cancelled = false;

    (async () => {
      setResuming(true);
      try {
        const res = await payrollCalculationService.getRunById(marker.id);
        const run = res?.data as { id: number; status: string; payMonth: string } | undefined;
        if (cancelled) return;

        if (!run) {
          writeActiveRun(null);
          return;
        }
        setRunResult({ id: run.id, status: run.status, payMonth: run.payMonth });

        if (TERMINAL_STATUSES.includes(run.status)) {
          // It finished while we were away — show the outcome and stop tracking it.
          writeActiveRun(null);
          if (run.status === "COMPUTED") {
            toastService.success(`Payroll run #${run.id} finished while you were away — ready for approval.`);
            fetchProcessedStatus();
          }
        } else {
          attachToRun(marker.id, marker.payMonth, marker.startedAt);
          toastService.info(`Reconnected to payroll run #${marker.id}, still processing…`);
        }
      } catch {
        writeActiveRun(null); // the run is gone or unreachable; do not keep retrying forever
      } finally {
        if (!cancelled) setResuming(false);
      }
    })();

    return () => {
      cancelled = true;
    };
    // Intentionally mount-only: this re-attaches once, on arrival. attachToRun and
    // fetchProcessedStatus are deliberately omitted from the dependency list — including them would
    // re-run the resume on every render and could re-attach to a run that has already finished.
  }, []);

  /**
   * Clear eligibility state when the user changes the selected employees or month.
   * Eligibility is only checked on-demand when clicking "Calculate Selected", so
   * changing the selection invalidates the current check.
   */
  React.useEffect(() => {
    setEligibility(null);
  }, [payrollMonth, selectedRowKeys]);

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

      const [branchResSettled, divResSettled, deptResSettled, desgResSettled, catResSettled, genderResSettled, accResSettled] = results;

      // Shared helpers — same as Employee.tsx
      const extractApiData = (response: any) => {
        if (!response) return [];
        if (Array.isArray(response)) return response;
        if (response.data !== undefined && Array.isArray(response.data)) return response.data;
        if (response.data !== undefined && response.data.content !== undefined && Array.isArray(response.data.content)) return response.data.content;
        return response;
      };

      const processLookup = (res: any) => {
        const raw = extractApiData(res);
        return raw
          .map((item: any) => ({
            id: item.lookupId ?? item.id ?? item.value,
            name: item.lookupValue ?? item.name ?? item.label ?? item.value,
          }))
          .filter((item: any) => item.id != null && item.name != null);
      };

      // Branches
      if (branchResSettled.status === "fulfilled") {
        const res = branchResSettled.value;
        if (res.status) {
          setBranches(
            extractApiData(res).map((b: any) => ({
              id: b.branchId || b.id,
              name: b.branchName || b.name,
            }))
          );
        }
      }

      // Divisions
      if (divResSettled.status === "fulfilled") {
        const res = divResSettled.value;
        if (res.status) setDivisions(processLookup(res));
      }

      // Departments
      if (deptResSettled.status === "fulfilled") {
        const res = deptResSettled.value;
        if (res.status) setDepartments(processLookup(res));
      }

      // Designations
      if (desgResSettled.status === "fulfilled") {
        const res = desgResSettled.value;
        if (res.status) setDesignations(processLookup(res));
      }

      // Salary Categories
      if (catResSettled.status === "fulfilled") {
        const res = catResSettled.value;
        if (res.status || Array.isArray(res.data) || Array.isArray(res)) {
          const raw = extractApiData(res);
          setCategories(
            raw
              .map((c: any) => ({ id: c.id, name: c.categoryName || c.name }))
              .filter((c: any) => c.id && c.name)
          );
        }
      }

      // Gender
      if (genderResSettled.status === "fulfilled") {
        const res = genderResSettled.value;
        const processed = processLookup(res);
        if (processed.length > 0) {
          setGenders(processed);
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

      // Accommodation
      if (accResSettled.status === "fulfilled") {
        const res = accResSettled.value;
        if (res.status) setAccommodations(processLookup(res));
      }
    } catch (_err) {
      // Silently fail - filters will be empty
    }
  };

  const fetchProcessedStatus = async () => {
    try {
      const monthStr = payrollMonth ? payrollMonth.format("YYYY-MM") : dayjs().format("YYYY-MM");
      const [res, inRun] = await Promise.all([
        payrollCalculationService.getProcessedEmployees(monthStr),
        payrollCalculationService.getEmployeesInOpenRuns(monthStr).catch(() => null),
      ]);
      setProcessedEmpIds(res?.data ?? []);
      setOpenRunByEmp(inRun?.data ?? {});
    } catch (_err) {
      setProcessedEmpIds([]);
      setOpenRunByEmp({});
    }
  };

  React.useEffect(() => {
    fetchProcessedStatus();
  }, [payrollMonth]);

  /**
   * Employees are loaded a page at a time, not all at once.
   *
   * This used to request pageSize 1000. The employee search returns full summary entities, and
   * against the remote staging database that request took over a minute and frequently appeared to
   * the browser as a hung or cancelled call — which then blocked the rest of the page.
   *
   * 200 is deliberate: enough to work with a department or branch in one go, small enough to return
   * promptly. Narrowing by branch / department / category / employee number is the intended
   * workflow, and a filtered query is fast.
   */
  const fetchEmployees = async (page?: number, pageSize?: number) => {
    const pageNum = typeof page === "number" ? page : pagination.current;
    const sizeNum = typeof pageSize === "number" ? pageSize : pagination.pageSize;
    setLoadingEmployees(true);
    try {
      const request = {
        gridProperties: { pageNumber: pageNum, pageSize: sizeNum },
        search: { searchTerm: searchText.trim() || undefined },
        branchId: selectedBranch || undefined,
        divisionId: selectedDivision || undefined,
        departmentId: selectedDept || undefined,
        designationId: selectedDesignation || undefined,
        categoryId: selectedCategory || undefined,
        gender: selectedGender || undefined,
        accommodationId: selectedAccommodation || undefined,
      };
      const res = await superAdmin.getAllEmployees(request);
      if (res?.data?.content) {
        const formatted = res.data.content.map((emp: any) => ({
          key: emp.empNo,
          empNo: emp.empNo,
          empName: emp.empName || `${emp.firstName || ""} ${emp.lastName || ""}`.trim(),
          department: emp.department || "N/A",
          paidDays: 0,
          lopDays: 0,
          totalDays: 0,
          grossSalary: 0,
          deductions: 0,
          netSalary: 0,
        }));
        setEmployees(formatted);
        setPagination({
          current: (res.data.page ?? (pageNum - 1)) + 1,
          pageSize: res.data.size ?? sizeNum,
          total: res.data.totalElements ?? formatted.length,
        });
        setEmployeePageSize(res.data.size ?? sizeNum);
      } else {
        setEmployees([]);
        setPagination((prev) => ({ ...prev, current: 1, total: 0 }));
      }
      setSelectedRowKeys([]);
      setCalculated(false);
      await fetchProcessedStatus();
    } catch (_error) {
      toastService.error("Failed to load employees");
      setEmployees([]);
      setPagination((prev) => ({ ...prev, current: 1, total: 0 }));
    } finally {
      setLoadingEmployees(false);
    }
  };

  const handleReset = () => {
    setSearchText("");
    setSelectedBranch(null);
    setSelectedDivision(null);
    setSelectedDept(null);
    setSelectedDesignation(null);
    setSelectedCategory(null);
    setSelectedGender(null);
    setSelectedAccommodation(null);
    setEmployees([]);
    setCalculated(false);
    setSelectedRowKeys([]);
    setPagination(prev => ({ ...prev, current: 1, total: 0 }));
  };


  /**
   * Confirm before starting the calculation.
   *
   * Starting a salary calculation is the beginning of a money-moving workflow, so it gets an
   * explicit "here is what you chose, shall I start?" step rather than firing on click. The dialog
   * echoes back every input that affects the result — month, filters, employee count — because a
   * wrong month or a stale filter is the easiest mistake to make and the hardest to notice
   * afterwards.
   */
  const handleCalculateWithConfirm = async () => {
    const monthLabel = payrollMonth ? payrollMonth.format("MMMM YYYY") : "—";
    const branchLabel = branches.find((b) => b.id === selectedBranch)?.name ?? "All branches";
    const deptLabel = departments.find((d) => d.id === selectedDept)?.name ?? "All departments";
    const catLabel = categories.find((c) => c.id === selectedCategory)?.name ?? "All categories";

    setCalculating(true);
    let currentEligibility = eligibility;
    try {
      const monthStr = payrollMonth ? payrollMonth.format("YYYY-MM") : dayjs().format("YYYY-MM");
      const res = await payrollCalculationService.checkEligibility(monthStr, selectedRowKeys as string[]);
      currentEligibility = res?.data ?? null;
      setEligibility(currentEligibility);
    } catch {
      currentEligibility = null;
      setEligibility(null);
    }
    setCalculating(false);

    const row = (label: string, value: React.ReactNode) => (
      <tr>
        <td style={{ padding: "5px 0", color: "#555" }}>{label}</td>
        <td style={{ padding: "5px 0", fontWeight: 600, textAlign: "right" }}>{value}</td>
      </tr>
    );

    Modal.confirm({
      title: "Start salary calculation?",
      icon: null,
      width: 460,
      okText: "Start Calculation",
      cancelText: "Go Back",
      // Modal.confirm renders outside the app's ConfigProvider, so it does not inherit the theme's
      // font and fell back to a serif stack — visibly different from the rest of the UI. Setting the
      // family explicitly on the content root fixes it without restructuring the theme provider.
      className: "app-font-modal",
      content: (
        <div style={{ paddingTop: 8, fontFamily: 'inherit' }}>
          <p style={{ marginBottom: 12 }}>
            Salary will be calculated for the employees you selected, using the values below.
            Nothing is saved at this stage — this is a preview you can review before submitting a
            payroll run.
          </p>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
            <tbody>
              {row("Payroll month", monthLabel)}
              {row("Employees selected", selectedRowKeys.length)}
              {row("Branch", branchLabel)}
              {row("Department", deptLabel)}
              {row("Salary category", catLabel)}
            </tbody>
          </table>
          {currentEligibility && !currentEligibility.canRun && (
            <Alert
              type="warning"
              showIcon
              style={{ marginTop: 12 }}
              message="Attendance is not finalized for this month"
              description="You can still preview, but the figures will be indicative and cannot be submitted as a payroll run until attendance is finalized."
            />
          )}
        </div>
      ),
      onOk: handleCalculate,
    });
  };

  const handleCalculate = async () => {
    setCalculating(true);
    try {
      const monthStr = payrollMonth ? payrollMonth.format("YYYY-MM") : dayjs().format("YYYY-MM");
      const res = await payrollCalculationService.calculatePreview(selectedRowKeys as string[], monthStr);
      if (res && res.data) {
        const updatedEmployees = employees.map(emp => {
          const calculatedData = res.data.find((c: any) => c.empNo === emp.empNo);

          // The API now returns a row for employees it could NOT calculate, carrying the reason,
          // so one bad record never fails the whole preview and nothing silently disappears.
          if (calculatedData?.skipped) {
            return {
              ...emp,
              skipped: true,
              skipReason: calculatedData.skipReason || "Could not be calculated",
              paidDays: 0, lopDays: 0, grossSalary: 0, deductions: 0, netSalary: 0,
              breakdown: undefined,
            };
          }

          if (calculatedData) {
            return {
              ...emp,
              // Backend returns BigDecimal which JSON-serialises as number
              paidDays: Number(calculatedData.paidDays) || 0,
              lopDays: Number(calculatedData.lopDays) || 0,
              totalDays: calculatedData.totalDays || 0,
              overtimeHours: Number(calculatedData.overtimeHours) || 0,
              lopDetails: calculatedData.lopDetails || [],
              grossSalary: Number(calculatedData.grossSalary) || 0,
              deductions: Number(calculatedData.deductions) || 0,
              netSalary: Number(calculatedData.netSalary) || 0,
              breakdown: calculatedData.breakdown
                ? {
                  // ── legacy named fields, kept for anything still reading them ──
                  basic: Number(calculatedData.breakdown.basic) || 0,
                  hra: Number(calculatedData.breakdown.hra) || 0,
                  specialAllowance: Number(calculatedData.breakdown.specialAllowance) || 0,
                  pfEmployee: Number(calculatedData.breakdown.pfEmployee) || 0,
                  esiEmployee: Number(calculatedData.breakdown.esiEmployee) || 0,
                  pfEmployer: Number(calculatedData.breakdown.pfEmployer) || 0,
                  esiEmployer: Number(calculatedData.breakdown.esiEmployer) || 0,
                  overtimePay: 0, // overtime is out of payroll scope — a separate cash flow
                  lopDeduction: Number(calculatedData.breakdown.lopDeduction) || 0,
                  customAllowances: Number(calculatedData.breakdown.customAllowances) || 0,
                  customDeductions: Number(calculatedData.breakdown.customDeductions) || 0,

                  // ── data-driven earnings: whatever components the structure actually has.
                  //    The drawer iterates this instead of assuming Basic/HRA/Special, so DA, WA
                  //    and SI are visible rather than silently paid but never shown.
                  dynamicEarnings: calculatedData.breakdown.dynamicEarnings || {},

                  // ── the day split the business formula is built on ──
                  workedDays: numOrNull(calculatedData.breakdown.workedDays),
                  weekOffDays: numOrNull(calculatedData.breakdown.weekOffDays),
                  holidayDays: numOrNull(calculatedData.breakdown.holidayDays),
                  holidayWorkedDays: numOrNull(calculatedData.breakdown.holidayWorkedDays),
                  paidLeaveDays: numOrNull(calculatedData.breakdown.paidLeaveDays),
                  absentDays: numOrNull(calculatedData.breakdown.absentDays),

                  // ── proration. denominatorDays is 0 for DAILY, which has no denominator, and
                  //    prorationFactor may legitimately exceed 1.0 when a holiday was worked.
                  denominatorDays: numOrNull(calculatedData.breakdown.denominatorDays),
                  paidWeight: numOrNull(calculatedData.breakdown.paidWeight),
                  prorationFactor: numOrNull(calculatedData.breakdown.prorationFactor),

                  // ── statutory bases: NOT the gross. Washing allowance is in the gross but in
                  //    neither base, so the deductions cannot be reconciled without these.
                  pfBase: numOrNull(calculatedData.breakdown.pfBase),
                  esiBase: numOrNull(calculatedData.breakdown.esiBase),

                  // ── employer cost, split for challan reconciliation ──
                  pfEps: numOrNull(calculatedData.breakdown.pfEps),
                  pfEpf: numOrNull(calculatedData.breakdown.pfEpf),
                  pfEdli: numOrNull(calculatedData.breakdown.pfEdli),
                  pfAdmin: numOrNull(calculatedData.breakdown.pfAdmin),

                  salaryType: calculatedData.breakdown.salaryType,
                  calculationType: calculatedData.breakdown.calculationType,
                  computationNotes: calculatedData.breakdown.computationNotes,
                }
                : undefined,
              draftAttendance: calculatedData.draftAttendance === true,
              skipped: false,
              skipReason: undefined,
            };
          }
          return emp;
        });
        setEmployees(updatedEmployees);
        setCalculated(true);
        toastService.success("Calculation preview updated for " + res.data.length + " employee(s)");
      }
    } catch (err: any) {
      toastService.apiError(err, "Calculation failed");
    } finally {
      setCalculating(false);
    }
  };

  const handleSaveAndProcess = async () => {
    setSaving(true);
    setRunResult(null);
    try {
      const monthStr = payrollMonth ? payrollMonth.format("YYYY-MM") : dayjs().format("YYYY-MM");
      const res = await payrollCalculationService.createRun(monthStr, "FULL_RUN", selectedRowKeys as string[]);
      if (res?.data) {
        const run = res.data as { id: number; status: string; payMonth: string };
        const payMonth = run.payMonth ?? monthStr;

        setRunResult({ id: run.id, status: "COMPUTING", payMonth });

        // Follow the run to completion. attachToRun also PERSISTS the run id, so closing this page
        // or navigating away no longer loses the progress — coming back re-attaches automatically.
        attachToRun(run.id, payMonth, Date.now());

        setSelectedRowKeys([]);
        setCalculated(false);
        toastService.info(
          `Payroll run #${run.id} started. You can leave this page — progress will be here when you return.`
        );
      } else {
        toastService.error(res?.message || "Failed to create payroll run");
      }
    } catch (err: any) {
      toastService.apiError(err, "Processing failed");
      // The employee list may be stale (someone already in a run) — refresh what is locked.
      fetchProcessedStatus();
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitWithConfirm = () => {
    const empCount = selectedRowKeys.length;
    const totalNet = employees
      .filter((r) => selectedRowKeys.includes(r.empNo))
      .reduce((sum, r) => sum + (Number(r.netSalary) || 0), 0);
    const monthLabel = payrollMonth ? payrollMonth.format("MMM YYYY") : "selected month";

    Modal.confirm({
      title: "Confirm Payroll Run",
      icon: null,
      width: 440,
      content: (
        <div style={{ paddingTop: 8 }}>
          <p style={{ marginBottom: 12 }}>
            You are about to submit a payroll run for <strong>{monthLabel}</strong>.
            Please verify the numbers below before proceeding.
          </p>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
            <tbody>
              <tr>
                <td style={{ padding: "6px 0", color: "#555" }}>Employees selected</td>
                <td style={{ padding: "6px 0", fontWeight: 600, textAlign: "right" }}>{empCount}</td>
              </tr>
              <tr style={{ borderTop: "1px solid #f0f0f0" }}>
                <td style={{ padding: "6px 0", color: "#555" }}>Total estimated net pay</td>
                <td style={{ padding: "6px 0", fontWeight: 600, textAlign: "right" }}>
                  ₹{totalNet.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </td>
              </tr>
            </tbody>
          </table>
          <p style={{ marginTop: 12, color: "#faad14", fontSize: 13 }}>
            ⚠ This will create a payroll run that requires approval before payslips are published.
          </p>
        </div>
      ),
      okText: "Yes, Submit Run",
      okType: "primary",
      cancelText: "Cancel",
      onOk: handleSaveAndProcess,
    });
  };

  const showDetails = (record: PayrollEmployee) => {
    setSelectedEmp(record);
    setDrawerVisible(true);
  };

  const columns = [
    { title: "Employee", render: (record: PayrollEmployee) => (<div><Text strong>{record.empName}</Text> {processedEmpIds.includes(record.empNo) && <Tag color="success" style={{ marginLeft: 8 }}>Processed</Tag>}{runTag(record.empNo)}<br /><Text type="secondary" style={{ fontSize: 12 }}>{record.empNo}</Text></div>) },
    { title: "Department", dataIndex: "department" },
    { title: "Days (Paid/LOP)", render: (record: PayrollEmployee) => (<Space><Tag color="blue">{record.paidDays} Paid</Tag>{record.lopDays > 0 && <Tag color="red">{record.lopDays} LOP</Tag>}</Space>) },
    { title: "Gross", render: (record: PayrollEmployee) => calculated && record.grossSalary ? `₹${record.grossSalary.toLocaleString()}` : "-" },
    { title: "Deductions", render: (record: PayrollEmployee) => calculated && record.deductions ? `₹${record.deductions.toLocaleString()}` : "-" },
    { title: "Net Salary", render: (record: PayrollEmployee) => calculated && record.netSalary ? <Text strong style={{ color: '#52c41a' }}>₹{record.netSalary.toLocaleString()}</Text> : "-" },
    {
      title: "Action",
      render: (record: PayrollEmployee) => {
        // Two INDEPENDENT affordances, because they become available at different times.
        //
        // "Details" needs a fresh preview to show (there are no computed figures otherwise).
        // "Payslip" needs the opposite: a run that is already published. An employee whose month is
        // published has their checkbox DISABLED, so they can never appear in a new preview — gating
        // the payslip download on `calculated` made it unreachable for precisely the employees who
        // have a payslip to download. It is keyed off processedEmpIds instead.
        const isProcessed = processedEmpIds.includes(record.empNo);
        return (
          <Space size={0}>
            {calculated && record.grossSalary ? (
              <Tooltip title="View Details">
                <Button
                  type="text"
                  icon={<EyeOutlined style={{ color: '#1890ff', fontSize: 16 }} />}
                  onClick={() => showDetails(record)}
                />
              </Tooltip>
            ) : null}
            {isProcessed ? (
              <Tooltip title="Statutory wage slip (Form 25-B), rendered from the published payslip snapshot.">
                <Button
                  type="text"
                  icon={<DownloadOutlined style={{ color: '#1890ff' }} />}
                  loading={downloadingSlip === record.empNo}
                  onClick={() => handleDownloadPayslip(record.empNo)}
                >
                  Payslip
                </Button>
              </Tooltip>
            ) : null}
          </Space>
        );
      },
    },
  ];

  const renderCardView = (data: PayrollEmployee[]) => {
    if (data.length === 0) {
      return (
        <div style={{ textAlign: "center", padding: "40px 0" }}>
          <Empty description="No employees found matching the selected filters" />
        </div>
      );
    }
    return (
      <>
        <Row gutter={[16, 16]}>
          {data.map((record) => (
            <Col xs={24} sm={12} md={8} lg={6} key={record.key}>
              <Card
                hoverable
                size="small"
                title={<span style={{ fontWeight: 600 }}>{record.empName} {processedEmpIds.includes(record.empNo) && <Tag color="success" style={{ marginLeft: 8, fontSize: 10 }}>Processed</Tag>}{runTag(record.empNo, true)}</span>}
                extra={<Checkbox disabled={isLocked(record.empNo)} checked={selectedRowKeys.includes(record.key)} onChange={(e) => {
                  if (e.target.checked) setSelectedRowKeys([...selectedRowKeys, record.key]);
                  else setSelectedRowKeys(selectedRowKeys.filter(k => k !== record.key));
                }} />}
                style={{ borderRadius: 8, border: '1px solid #f0f0f0' }}
                actions={(() => {
                  // Same split as the table's Action column: Details needs a preview, Payslip needs a
                  // published run. See the comment there for why they cannot share one condition.
                  const acts = [];
                  if (calculated) acts.push(
                    <Tooltip key="details" title="View Details">
                      <Button type="text" size="small" icon={<EyeOutlined style={{ color: '#1890ff', fontSize: 16 }} />} onClick={() => showDetails(record)} />
                    </Tooltip>
                  );
                  if (processedEmpIds.includes(record.empNo)) acts.push(
                    <Button key="payslip" type="text" size="small" icon={<DownloadOutlined style={{ color: '#1890ff' }} />}
                      loading={downloadingSlip === record.empNo}
                      onClick={() => handleDownloadPayslip(record.empNo)}>Payslip</Button>
                  );
                  return acts.length ? acts : undefined;
                })()}
              >
                <div style={{ fontSize: "13px", lineHeight: "1.9" }}>
                  <div><span style={{ color: '#8c8c8c' }}>ID:</span> <span style={{ fontWeight: 500 }}>{record.empNo}</span></div>
                  <div><span style={{ color: '#8c8c8c' }}>Dept:</span> {record.department}</div>
                  <div><span style={{ color: '#8c8c8c' }}>Days:</span> <Tag color="blue" style={{ marginLeft: 4, marginRight: 0 }}>{record.paidDays} Paid</Tag>{record.lopDays > 0 && <Tag color="red" style={{ marginLeft: 4 }}>{record.lopDays} LOP</Tag>}</div>
                  <div style={{ marginTop: 6, paddingTop: 6, borderTop: '1px dashed #f0f0f0' }}>
                    <span style={{ color: '#8c8c8c' }}>Gross:</span> <Typography.Text strong>{calculated && record.grossSalary ? `₹${record.grossSalary.toLocaleString()}` : "-"}</Typography.Text>
                  </div>
                  <div>
                    <span style={{ color: '#8c8c8c' }}>Net Pay:</span> <Typography.Text strong style={calculated && record.netSalary ? { color: '#52c41a' } : {}}>{calculated && record.netSalary ? `₹${record.netSalary.toLocaleString()}` : "-"}</Typography.Text>
                  </div>
                </div>
              </Card>
            </Col>
          ))}
        </Row>
        {pagination.total > 0 && (
          <div style={{ marginTop: 24, display: 'flex', justifyContent: 'flex-end' }}>
            <Pagination
              current={pagination.current}
              pageSize={pagination.pageSize}
              total={pagination.total}
              showSizeChanger
              pageSizeOptions={['10', '25', '50', '100']}
              showTotal={(total, range) => `${range[0]}-${range[1]} of ${total} employees`}
              size="small"
              onChange={(page, pageSize) => {
                fetchEmployees(page, pageSize);
              }}
              onShowSizeChange={(_current, size) => {
                fetchEmployees(1, size);
              }}
            />
          </div>
        )}
      </>
    );
  };


  // Where a filter has only one choice, pick it (no extra requests).
  useAutoSelectSingleState([
    { value: selectedBranch, options: branches.map((b: any) => ({ value: b.id })), set: setSelectedBranch },
    { value: selectedDivision, options: divisions.map((d: any) => ({ value: d.id })), set: setSelectedDivision },
    { value: selectedDept, options: departments.map((d: any) => ({ value: d.id })), set: setSelectedDept },
    { value: selectedDesignation, options: designations.map((d: any) => ({ value: d.id })), set: setSelectedDesignation },
    { value: selectedCategory, options: categories.map((c: any) => ({ value: c.id })), set: setSelectedCategory },
    { value: selectedGender, options: genders.map((g: any) => ({ value: g.name })), set: setSelectedGender },
    { value: selectedAccommodation, options: accommodations.map((a: any) => ({ value: a.id })), set: setSelectedAccommodation },
  ]);

  return (
    <div style={{ padding: 24 }}>
      {/* Header */}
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
                    <Title level={3} style={{ margin: 0 }}>Run Payroll</Title>
                    <Breadcrumb
                      style={{ marginTop: 4 }}
                      items={[
                        { title: <HomeOutlined />, onClick: () => navigate("/") },
                        { title: "Salary", onClick: () => navigate("/salary") },
                        { title: "Salary Calculation" },
                      ]}
                    />
                  </div>
                </Flex>
                <Flex gap="small" align="center" wrap="wrap">
                  <Button
                    icon={<UnorderedListOutlined />}
                    onClick={() => navigate("/salary/payroll-runs")}
                    size="small"
                  >
                    Payroll History
                  </Button>
                  <Space>
                    <TableOutlined />
                    <Switch
                      checked={viewMode === "table"}
                      onChange={(checked) => setViewMode(checked ? "table" : "card")}
                      checkedChildren="Table"
                      unCheckedChildren="Card"
                    />
                    <AppstoreOutlined />
                  </Space>
                </Flex>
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
                  <Title level={2} style={{ margin: 0 }}>Run Payroll</Title>
                  <Breadcrumb
                    style={{ marginTop: 4 }}
                    items={[
                      { title: <HomeOutlined />, onClick: () => navigate("/") },
                      { title: "Salary", onClick: () => navigate("/salary") },
                      { title: "Salary Calculation" },
                    ]}
                  />
                </div>
              </Flex>
              <Space>
                <Button
                  icon={<UnorderedListOutlined />}
                  onClick={() => navigate("/salary/payroll-runs")}
                >
                  View Payroll History
                </Button>
                <TableOutlined />
                <Switch
                  checked={viewMode === "table"}
                  onChange={(checked) => setViewMode(checked ? "table" : "card")}
                  checkedChildren="Table"
                  unCheckedChildren="Card"
                />
                <AppstoreOutlined />
              </Space>
            </Flex>
          )}
        </Col>
      </Row>

      {/* Payroll Run status banner */}
      {/* PAYROLL RUN PROGRESS.
          The run computes in the background on the server, so this panel is a VIEW of that work
          rather than the work itself: it can be left and returned to, and the run id is persisted
          so re-opening the page re-attaches automatically. Elapsed time ticks while computing so a
          slow run reads as "working" instead of "hung". */}
      {resuming && !runResult && (
        <Alert
          style={{ marginBottom: 16 }}
          type="info"
          showIcon
          icon={<Spin indicator={<LoadingOutlined spin />} size="small" />}
          message="Checking for a payroll run already in progress…"
        />
      )}

      {runResult && (
        <Card
          style={{ marginBottom: 16 }}
          styles={{ body: { padding: 20 } }}
          title={
            <Space>
              {pollingRunId ? <Spin indicator={<LoadingOutlined spin />} size="small" /> : null}
              <Text strong>Payroll Run #{runResult.id}</Text>
              <Text type="secondary">{runResult.payMonth}</Text>
              <Tag
                color={
                  runResult.status === "COMPUTED" ? "success" :
                    runResult.status === "APPROVED" ? "blue" :
                      runResult.status === "PUBLISHED" ? "green" :
                        runResult.status === "REVERTED" || runResult.status === "DISCARDED" ? "warning" :
                          runResult.status === "FAILED" ? "error" : "processing"
                }
              >
                {runResult.status === "COMPUTING" ? "PROCESSING" : runResult.status}
              </Tag>
            </Space>
          }
          extra={
            <Space>
              {pollingRunId ? (
                <Text type="secondary" style={{ fontSize: 12 }}>
                  {Math.floor(elapsedSecs / 60)}m {elapsedSecs % 60}s elapsed
                </Text>
              ) : null}
              <Button size="small" icon={<UnorderedListOutlined />} onClick={() => navigate("/salary/payroll-runs")}>
                View Runs
              </Button>
              {!pollingRunId && (
                <Button size="small" type="text" onClick={() => { setRunResult(null); writeActiveRun(null); }}>
                  Dismiss
                </Button>
              )}
            </Space>
          }
        >
          {/* The lifecycle, so it is obvious what has happened and what comes next. Computation is
              the only automatic step; approve and publish are deliberate human actions. */}
          <Steps
            size="small"
            status={runResult.status === "FAILED" ? "error" : "process"}
            current={
              runResult.status === "COMPUTING" ? 0
                : runResult.status === "FAILED" ? 0
                  : runResult.status === "COMPUTED" ? 1
                    : runResult.status === "APPROVED" ? 2
                      : 3
            }
            items={[
              {
                title: "Calculating",
                description:
                  runResult.status === "COMPUTING"
                    ? "Computing salaries…"
                    : runResult.status === "FAILED"
                      ? "Failed"
                      : "Done",
              },
              { title: "Ready for approval", description: runResult.status === "COMPUTED" ? "Awaiting approver" : "" },
              { title: "Approved", description: runResult.status === "APPROVED" ? "Ready to publish" : "" },
              { title: "Published", description: runResult.status === "PUBLISHED" ? "Payslips generated" : "" },
            ]}
          />

          <div style={{ marginTop: 16 }}>
            {runResult.status === "COMPUTING" && (
              <>
                <Progress percent={100} status="active" showInfo={false} strokeColor="#1890ff" />
                <Text type="secondary" style={{ fontSize: 12 }}>
                  Running in the background. <strong>You can close this page or navigate away</strong> —
                  progress will be waiting for you when you come back, and the run finishes either way.
                </Text>
              </>
            )}
            {runResult.status === "COMPUTED" && (
              <Alert
                type="success"
                showIcon
                message="Computation complete"
                description="Review the figures, then approve and publish from Salary > Payroll History. Note the approver must be someone other than whoever started the run."
              />
            )}
            {runResult.status === "FAILED" && (
              <Alert
                type="error"
                showIcon
                message="Computation failed"
                description="Open this run in Salary > Payroll History — its remarks carry the reason. The most common causes are attendance not being finalized and missing PF/ESI benefit norms. Fix the cause, then start a new attempt for this month."
              />
            )}
            {["APPROVED", "PUBLISHED", "REVERTED", "DISCARDED"].includes(runResult.status) && (
              <Text type="secondary">
                Manage this run from Salary &gt; Payroll History.
              </Text>
            )}
          </div>
        </Card>
      )}

      <Card style={{ marginBottom: 24 }} styles={{ body: { padding: "16px 24px" } }}>
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 16, flexWrap: 'wrap' }}>
          <div style={{ width: 170 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Branch</div>
            <Select
              placeholder="Select Branch"
              style={{ width: '100%' }}
              allowClear
              showSearch
              optionFilterProp="label"
              value={selectedBranch}
              onChange={(val) => setSelectedBranch(val ?? null)}
              options={branches.map(b => ({ label: b.name, value: b.id }))}
            />
          </div>
          <div style={{ width: 170 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Division</div>
            <Select
              placeholder="Select Division"
              style={{ width: '100%' }}
              allowClear
              showSearch
              optionFilterProp="label"
              value={selectedDivision}
              onChange={(val) => setSelectedDivision(val ?? null)}
              options={divisions.map(d => ({ label: d.name, value: d.id }))}
            />
          </div>
          <div style={{ width: 170 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Department</div>
            <Select
              placeholder="Select Department"
              style={{ width: '100%' }}
              allowClear
              showSearch
              optionFilterProp="label"
              value={selectedDept}
              onChange={(val) => setSelectedDept(val ?? null)}
              options={departments.map(d => ({ label: d.name, value: d.id }))}
            />
          </div>
          <div style={{ width: 170 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Designation</div>
            <Select
              placeholder="Select Designation"
              style={{ width: '100%' }}
              allowClear
              showSearch
              optionFilterProp="label"
              value={selectedDesignation}
              onChange={(val) => setSelectedDesignation(val ?? null)}
              options={designations.map(d => ({ label: d.name, value: d.id }))}
            />
          </div>
          <div style={{ width: 170 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Salary Category</div>
            <Select
              placeholder="Select Category"
              style={{ width: '100%' }}
              allowClear
              showSearch
              optionFilterProp="label"
              value={selectedCategory}
              onChange={(val) => setSelectedCategory(val ?? null)}
              options={categories.map(c => ({ label: c.name, value: c.id }))}
            />
          </div>
          <div style={{ width: 130 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Gender</div>
            <Select
              placeholder="Select Gender"
              style={{ width: '100%' }}
              allowClear
              showSearch
              optionFilterProp="label"
              value={selectedGender}
              onChange={(val) => setSelectedGender(val ?? null)}
              options={genders.map(g => ({ label: g.name, value: g.name }))}
            />
          </div>
          <div style={{ width: 170 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Accommodation</div>
            <Select
              placeholder="Select Accommodation"
              style={{ width: '100%' }}
              allowClear
              showSearch
              optionFilterProp="label"
              value={selectedAccommodation}
              onChange={(val) => setSelectedAccommodation(val ?? null)}
              options={accommodations.map(a => ({ label: a.name, value: a.id }))}
            />
          </div>
          <div style={{ width: 180 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Payroll Month</div>
            <DatePicker
              picker="month"
              format="MMMM YYYY"
              value={payrollMonth}
              onChange={(val) => setPayrollMonth(val)}
              style={{ width: '100%', height: '32px' }}
              allowClear={false}
            />
          </div>
          {/* How many employees to load. Previously hardcoded to 1000, which was slow enough to
              look hung and produced an unusably long page. Now the user's call. */}
          <div style={{ width: 130 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Records to load</div>
            <Select
              value={employeePageSize}
              onChange={(v) => {
                setEmployeePageSize(v);
                setPagination(prev => ({ ...prev, current: 1, pageSize: v }));
                fetchEmployees(1, v);
              }}
              style={{ width: '100%' }}
              options={[
                { value: 10, label: '10' },
                { value: 25, label: '25' },
                { value: 50, label: '50' },
                { value: 100, label: '100' },
                { value: 200, label: '200' },
                { value: 500, label: '500 (slow)' },
              ]}
            />
          </div>
          <div style={{ width: 180 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Search Employee</div>
            <Input
              placeholder="Emp No or Name..."
              prefix={<SearchOutlined style={{ color: '#bfbfbf' }} />}
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              onPressEnter={() => {
                setPagination(prev => ({ ...prev, current: 1 }));
                fetchEmployees(1, pagination.pageSize);
              }}
              allowClear
              autoComplete="off"
              style={{ width: "100%", height: "32px" }}
            />
          </div>
          <div>
            <Button
              type="primary"
              icon={<SearchOutlined />}
              onClick={() => {
                setPagination(prev => ({ ...prev, current: 1 }));
                fetchEmployees(1, pagination.pageSize);
              }}
              loading={loadingEmployees}
              style={{ height: '32px' }}
            >
              Apply
            </Button>
          </div>
          <div>
            <Button icon={<ReloadOutlined />} onClick={handleReset} style={{ height: '32px' }}>Reset</Button>
          </div>
        </div>
      </Card>


      {/* STATUS AND ACTIONS SIT ABOVE THE TABLE.
          They used to sit below it. With 25-100 rows on screen the primary actions were pushed
          off the bottom of the page, so running payroll meant scrolling past every employee to
          find the button — and after clicking Calculate the resulting skip/error alerts were
          off-screen too, which read as "nothing happened".

          The alerts move with the buttons deliberately: an action and the explanation of what that
          action just did belong in the same place. The employee table is reference data and is
          therefore the thing that goes below. */}
      <Card style={{ marginBottom: 24 }}>
        {/* THE FINALIZATION GATE.
            A production payroll run refuses to compute unless every employee's monthly attendance
            is FINALIZED — payroll must never run on attendance nobody has signed off. The API
            enforces it with a 409, and this banner makes the block visible BEFORE the click, with
            the count and a link to what needs fixing. Previously the action was always enabled and
            the run would silently compute the whole month on unapproved DRAFT records. */}
        {eligibility && !eligibility.canRun && (
          <Alert
            type="error"
            showIcon
            style={{ marginBottom: 16 }}
            message="Payroll cannot be run for this month yet"
            description={
              <>
                <div>{eligibility.blockingReason}</div>
                {eligibility.attendanceNotFinalizedCount > 0 && (
                  <div style={{ marginTop: 6 }}>
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      {/* COUNT, not the sample array's length — the API caps the sample at 25. */}
                      {eligibility.attendanceNotFinalizedCount} employee(s) awaiting attendance
                      finalization.
                    </Text>
                    <br />
                    {/* Links to routes that actually EXIST. There is currently no monthly-summary
                        screen in the UI: the API exposes consolidate/finalize under
                        /api/v1/attendance/monthly-summary, but no page consumes it, so finalizing a
                        month cannot be done from the app yet. Attendance Correction is the right
                        first stop, since unresolved flags are what usually block finalization. */}
                    <Space size="small" wrap>
                      <Button
                        type="link"
                        size="small"
                        style={{ padding: 0 }}
                        onClick={() => navigate("/attendance/decide")}
                      >
                        Attendance → Correction
                      </Button>
                      <Button
                        type="link"
                        size="small"
                        style={{ padding: 0 }}
                        onClick={() => navigate("/attendance/register")}
                      >
                        Attendance → Register
                      </Button>
                    </Space>
                  </div>
                )}
                {eligibility.missingSalaryAssignmentCount > 0 && (
                  <Text type="secondary" style={{ fontSize: 12, display: "block" }}>
                    {eligibility.missingSalaryAssignmentCount} employee(s) have no active salary
                    assignment and would be skipped.
                  </Text>
                )}
                {eligibility.missingBenefitDetailCount > 0 && (
                  <Text type="secondary" style={{ fontSize: 12, display: "block" }}>
                    {eligibility.missingBenefitDetailCount} employee(s) have no benefit detail
                    record, so PF/ESI eligibility is unknown and they would be skipped.
                  </Text>
                )}
              </>
            }
          />
        )}

        {/* NOT blocking, but the user should know the outcome before committing to a run: how many
            will be paid, how many skipped and why. Unfinalized or unassigned employees are skipped
            individually — a few stragglers awaiting attendance approval must not stop everyone else
            being paid. */}
        {eligibility?.canRun && eligibility?.warning && (
          <Alert
            type="warning"
            showIcon
            style={{ marginBottom: 16 }}
            message="Some employees will be skipped"
            description={
              <>
                <div>{eligibility.warning}</div>
                <Space size="small" wrap style={{ marginTop: 6 }}>
                  <Button type="link" size="small" style={{ padding: 0 }}
                    onClick={() => navigate("/attendance/decide")}>
                    Attendance → Correction
                  </Button>
                  <Button type="link" size="small" style={{ padding: 0 }}
                    onClick={() => navigate("/salary/assignment")}>
                    Salary Assignment
                  </Button>
                </Space>
              </>
            }
          />
        )}

        {/* A preview computed on draft attendance is indicative only. Labelling it is the whole
            reason the API returns the flag — an unlabelled draft preview reads as payable. */}
        {calculated && employees.some((e) => e.skipped) && (
          <Alert
            type="error"
            showIcon
            style={{ marginBottom: 16 }}
            message={`${employees.filter((e) => e.skipped).length} employee(s) could not be calculated`}
            description={
              <ul style={{ margin: 0, paddingLeft: 18 }}>
                {employees.filter((e) => e.skipped).slice(0, 10).map((e) => (
                  <li key={e.empNo}>
                    <Text style={{ fontSize: 12 }}>
                      <strong>{e.empNo}</strong> {e.empName} — {e.skipReason}
                    </Text>
                  </li>
                ))}
                {employees.filter((e) => e.skipped).length > 10 && (
                  <li><Text type="secondary" style={{ fontSize: 12 }}>…and more</Text></li>
                )}
              </ul>
            }
          />
        )}

        {calculated && employees.some((e) => e.draftAttendance) && (
          <Alert
            type="warning"
            showIcon
            style={{ marginBottom: 16 }}
            message="Preview based on DRAFT attendance — not payable"
            description="Attendance for this month has not been finalized, so these figures are indicative. Finalize attendance before running payroll."
          />
        )}

        <Flex justify="end" gap="small">
          <Button type="primary" size="large" icon={<CalculatorOutlined />} onClick={handleCalculateWithConfirm} loading={calculating} disabled={selectedRowKeys.length === 0}>
            Calculate Selected ({selectedRowKeys.length})
          </Button>
          {calculated && (
            <Tooltip
              title={
                eligibility && !eligibility.canRun
                  ? eligibility.blockingReason
                  : undefined
              }
            >
              <Button
                type="primary"
                size="large"
                style={{ background: eligibility && !eligibility.canRun ? undefined : '#52c41a' }}
                icon={saving ? <LoadingOutlined /> : <CheckCircleOutlined />}
                loading={saving}
                onClick={handleSubmitWithConfirm}
                // Disabled while a run is polling, and while payroll is blocked. The tooltip always
                // says why — a disabled action with no explanation is a dead end.
                disabled={!!pollingRunId || (!!eligibility && !eligibility.canRun)}
              >
                {saving ? "Creating Run…" : "Submit Payroll Run"}
              </Button>
            </Tooltip>
          )}
        </Flex>
      </Card>

      <Card>
        {viewMode === "table" ? (
          <Table
            rowSelection={{
              selectedRowKeys,
              onChange: setSelectedRowKeys,
              getCheckboxProps: (record: PayrollEmployee) => ({
                disabled: isLocked(record.empNo),
              })
            }}
            columns={columns}
            dataSource={employees}
            // Paginate rather than rendering every row. With 200+ employees the page grew long
            // enough to be unusable; the actions have also moved above this table so they no
            // longer depend on the page being short.
            pagination={{
              current: pagination.current,
              pageSize: pagination.pageSize,
              total: pagination.total,
              showSizeChanger: true,
              pageSizeOptions: ['10', '25', '50', '100'],
              showTotal: (total, range) => `${range[0]}-${range[1]} of ${total} employees`,
              size: 'small',
              onChange: (page, pageSize) => {
                fetchEmployees(page, pageSize);
              },
              onShowSizeChange: (_current, size) => {
                fetchEmployees(1, size);
              },
            }}
            loading={loadingEmployees}
            rowClassName={(record: PayrollEmployee) => (record.skipped ? 'row-skipped' : '')}
          />
        ) : (
          renderCardView(employees)
        )}
      </Card>

      <Drawer title="Salary Breakdown" width={1040} open={drawerVisible} onClose={() => setDrawerVisible(false)}>
        {selectedEmp && (
          <div>
            <div className="details-drawer-header">
              <Flex justify="space-between" align="flex-start">
                <div>
                  <Title level={4} style={{ margin: 0 }}>{selectedEmp.empName}</Title>
                  <Text type="secondary">{selectedEmp.empNo} | {selectedEmp.department}</Text>
                </div>
                {/* Available once the month is published — the slip is rendered from the payslip
                    snapshot, so before publish there is nothing authoritative to print. */}
                <Tooltip title="Statutory wage slip (Form 25-B). Available once the payroll run for this month is published.">
                  <Button
                    icon={<DownloadOutlined />}
                    disabled={!processedEmpIds.includes(selectedEmp.empNo)}
                    loading={downloadingSlip === selectedEmp.empNo}
                    onClick={() => handleDownloadPayslip(selectedEmp.empNo)}
                  >
                    View Payslip
                  </Button>
                </Tooltip>
              </Flex>
            </div>

            <Row gutter={16} align="stretch">
              <Col span={8}>
                <Card title={<Space><FileTextOutlined /> Attendance</Space>} className="pillar-card" size="small" style={{ height: '100%', display: 'flex', flexDirection: 'column' }} styles={{ body: { flex: 1, display: 'flex', flexDirection: 'column' } }}>
                  {/* The day split the business formula is built on. Every calendar day in the
                      period is exactly one of these buckets, and absence is DERIVED as the
                      residual — so these always reconcile to the month. */}
                  <div style={{ flex: 1 }}>
                    <Flex justify="space-between" style={{ marginBottom: 8 }}><Text type="secondary">Worked</Text><Text strong>{selectedEmp.breakdown?.workedDays ?? '—'}</Text></Flex>
                    {selectedEmp.breakdown?.salaryType !== 'DAILY' && (
                      <Flex justify="space-between" style={{ marginBottom: 8 }}><Text type="secondary">Week Off</Text><Text strong>{selectedEmp.breakdown?.weekOffDays ?? '—'}</Text></Flex>
                    )}
                    <Flex justify="space-between" style={{ marginBottom: 8 }}><Text type="secondary">Holiday</Text><Text strong>{selectedEmp.breakdown?.holidayDays ?? '—'}</Text></Flex>
                    {Number(selectedEmp.breakdown?.holidayWorkedDays) > 0 && (
                      <Flex justify="space-between" style={{ marginBottom: 8 }}>
                        <Tooltip title="Worked on a holiday — paid at double wages (2x). The premium counts towards PF and ESI.">
                          <Text type="secondary">Holiday Worked <Tag color="gold" style={{ marginLeft: 4 }}>2x</Tag></Text>
                        </Tooltip>
                        <Text strong>{selectedEmp.breakdown?.holidayWorkedDays}</Text>
                      </Flex>
                    )}
                    <Flex justify="space-between" style={{ marginBottom: 8 }}><Text type="secondary">Paid Leave</Text><Text strong>{selectedEmp.breakdown?.paidLeaveDays ?? '—'}</Text></Flex>
                    <Flex justify="space-between" style={{ marginBottom: 8 }}>
                      <Text type="secondary">Absent / LOP</Text>
                      <Text strong type={Number(selectedEmp.breakdown?.absentDays ?? selectedEmp.lopDays) > 0 ? "danger" : undefined}>
                        {selectedEmp.breakdown?.absentDays ?? selectedEmp.lopDays}
                      </Text>
                    </Flex>

                    {selectedEmp.lopDetails && selectedEmp.lopDetails.length > 0 && (
                      <Flex justify="end" style={{ marginBottom: 8 }}>
                        <Button type="link" size="small" onClick={() => setLopModalVisible(true)} style={{ padding: 0, fontSize: 12 }}>View Details</Button>
                      </Flex>
                    )}
                  </div>

                  <Divider style={{ margin: '12px 0' }} />
                  {/* Paid weight is not a plain day count: a worked holiday contributes 2.0.
                      DAILY has no denominator, so the factor is a day count rather than a ratio. */}
                  <Flex justify="space-between" style={{ marginBottom: 6 }}>
                    <Tooltip title="Paid-day weight. A worked holiday counts 2.0, so this can exceed the number of days.">
                      <Text type="secondary">Paid Weight</Text>
                    </Tooltip>
                    <Text strong>{selectedEmp.breakdown?.paidWeight ?? selectedEmp.paidDays}</Text>
                  </Flex>
                  <Flex justify="space-between" style={{ marginBottom: 6 }}>
                    <Text type="secondary">{selectedEmp.breakdown?.salaryType === 'DAILY' ? 'Month Days (info)' : 'Month Days (÷)'}</Text>
                    <Text strong>{selectedEmp.breakdown?.denominatorDays || selectedEmp.totalDays || 0}</Text>
                  </Flex>
                  <Flex justify="space-between">
                    <Tooltip title="Proration factor. May exceed 1.0 when holiday-work premiums apply — that is correct.">
                      <Text type="secondary">Factor</Text>
                    </Tooltip>
                    <Text strong>{selectedEmp.breakdown?.prorationFactor ?? '—'}</Text>
                  </Flex>
                  {selectedEmp.breakdown?.salaryType && (
                    <div style={{ marginTop: 10 }}>
                      <Tag color={selectedEmp.breakdown.salaryType === 'DAILY' ? 'volcano' : 'blue'}>
                        {selectedEmp.breakdown.salaryType}
                      </Tag>
                      {selectedEmp.breakdown.calculationType && selectedEmp.breakdown.salaryType !== 'DAILY' && (
                        <Tag>{selectedEmp.breakdown.calculationType.replace(/_/g, ' ')}</Tag>
                      )}
                    </div>
                  )}
                </Card>
              </Col>
              <Col span={8}>
                <Card title={<Space><BankOutlined /> Earnings</Space>} className="pillar-card" size="small" style={{ height: '100%', display: 'flex', flexDirection: 'column' }} styles={{ body: { flex: 1, display: 'flex', flexDirection: 'column' } }}>
                  {/* DATA-DRIVEN: iterate whatever earning components the salary structure
                      actually has. This was hardcoded to Basic / HRA / Special Allowance, so DA,
                      WA and SI — which the business structure uses — were invisible on screen even
                      though they were being paid. */}
                  <div style={{ flex: 1 }}>
                    {Object.entries(selectedEmp.breakdown?.dynamicEarnings || {}).length > 0 ? (
                      Object.entries(selectedEmp.breakdown!.dynamicEarnings as Record<string, number>).map(
                        ([name, amount]) => (
                          <Flex key={name} justify="space-between" style={{ marginBottom: 8 }}>
                            <Text type="secondary">{name}</Text>
                            <Text strong>₹{Number(amount).toLocaleString()}</Text>
                          </Flex>
                        )
                      )
                    ) : (
                      <Text type="secondary">No earning components configured.</Text>
                    )}
                    {selectedEmp.breakdown?.customAllowances > 0 && (
                      <Flex justify="space-between" style={{ marginBottom: 8 }}><Text type="secondary">Incentive / Other</Text><Text strong>₹{selectedEmp.breakdown.customAllowances.toLocaleString()}</Text></Flex>
                    )}
                  </div>
                  <Divider style={{ margin: '12px 0' }} />
                  <Flex justify="space-between"><Text strong>Total Gross</Text><Text strong>₹{selectedEmp.grossSalary?.toLocaleString() || 0}</Text></Flex>
                </Card>
              </Col>
              <Col span={8}>
                <Card title={<Space><CalculatorOutlined /> Deductions</Space>} className="pillar-card" size="small" style={{ height: '100%', display: 'flex', flexDirection: 'column' }} styles={{ body: { flex: 1, display: 'flex', flexDirection: 'column' } }}>
                  <div style={{ flex: 1 }}>
                    {/* PF 12% of BASIC+DA; ESI 0.75% of BASIC+DA+HRA+SI+incentive. The bases are
                        shown because they are NOT the gross — washing allowance sits in the gross
                        but in neither base, so the figures cannot be reconciled without them. */}
                    <Flex justify="space-between" style={{ marginBottom: 2 }}><Text type="secondary">PF (12%)</Text><Text strong>₹{selectedEmp.breakdown?.pfEmployee?.toLocaleString() || 0}</Text></Flex>
                    {selectedEmp.breakdown?.pfBase != null && (
                      <Text type="secondary" style={{ fontSize: 11, display: 'block', marginBottom: 8 }}>
                        on PF base ₹{Number(selectedEmp.breakdown.pfBase).toLocaleString()}
                      </Text>
                    )}
                    <Flex justify="space-between" style={{ marginBottom: 2 }}><Text type="secondary">ESI (0.75%)</Text><Text strong>₹{selectedEmp.breakdown?.esiEmployee?.toLocaleString() || 0}</Text></Flex>
                    {selectedEmp.breakdown?.esiBase != null && (
                      <Text type="secondary" style={{ fontSize: 11, display: 'block', marginBottom: 8 }}>
                        on ESI base ₹{Number(selectedEmp.breakdown.esiBase).toLocaleString()}
                      </Text>
                    )}
                    {selectedEmp.breakdown?.customDeductions > 0 && (
                      <Flex justify="space-between" style={{ marginBottom: 8 }}><Text type="secondary">Other Deductions</Text><Text strong type="danger">₹{selectedEmp.breakdown.customDeductions.toLocaleString()}</Text></Flex>
                    )}
                  </div>
                  <Divider style={{ margin: '12px 0' }} />
                  <Flex justify="space-between"><Text strong>Total Deductions</Text><Text strong>₹{selectedEmp.deductions?.toLocaleString() || 0}</Text></Flex>
                </Card>
              </Col>
            </Row>

            {/* EMPLOYER COST, SPLIT. Previously a single lumped figure, which made the EPFO
                challan impossible to reconcile from a payslip. EPF 3.67% is derived as
                (12% − EPS 8.33%) so the two halves always add to the 12% actually remitted.
                EDLI and admin charges are pure company cost and are never deducted. */}
            <Card size="small" title="Employer Cost (not deducted from the employee)" style={{ marginTop: 16 }}>
              <Row gutter={[16, 8]}>
                <Col span={4}><Text type="secondary" style={{ fontSize: 12 }}>EPF 3.67%</Text><br /><Text strong>₹{selectedEmp.breakdown?.pfEpf?.toLocaleString() ?? '—'}</Text></Col>
                <Col span={4}><Text type="secondary" style={{ fontSize: 12 }}>EPS 8.33%</Text><br /><Text strong>₹{selectedEmp.breakdown?.pfEps?.toLocaleString() ?? '—'}</Text></Col>
                <Col span={4}><Text type="secondary" style={{ fontSize: 12 }}>EDLI</Text><br /><Text strong>₹{selectedEmp.breakdown?.pfEdli?.toLocaleString() ?? '—'}</Text></Col>
                <Col span={4}><Text type="secondary" style={{ fontSize: 12 }}>Admin</Text><br /><Text strong>₹{selectedEmp.breakdown?.pfAdmin?.toLocaleString() ?? '—'}</Text></Col>
                <Col span={4}><Text type="secondary" style={{ fontSize: 12 }}>ESI 3.25%</Text><br /><Text strong>₹{selectedEmp.breakdown?.esiEmployer?.toLocaleString() ?? '—'}</Text></Col>
                <Col span={4}><Text type="secondary" style={{ fontSize: 12 }}>Total PF Cost</Text><br /><Text strong>₹{selectedEmp.breakdown?.pfEmployer?.toLocaleString() ?? '—'}</Text></Col>
              </Row>
            </Card>

            {/* "Show the working": why a cap bit, why a deduction is zero, why the factor
                exceeds 1.0. A zero deduction should always explain itself. */}
            {selectedEmp.breakdown?.computationNotes && (
              <Alert
                type="info"
                showIcon
                style={{ marginTop: 16 }}
                message="How this was calculated"
                description={
                  <ul style={{ margin: 0, paddingLeft: 18 }}>
                    {String(selectedEmp.breakdown.computationNotes).split('\n').filter(Boolean).map((note, i) => (
                      <li key={i}><Text style={{ fontSize: 12 }}>{note}</Text></li>
                    ))}
                  </ul>
                }
              />
            )}

            <div className="summary-banner">
              <Row>
                <Col span={8}><Text type="secondary">Monthly Cost</Text><br /><Text className="summary-value">₹{((selectedEmp.grossSalary || 0) + (selectedEmp.breakdown?.pfEmployer || 0) + (selectedEmp.breakdown?.esiEmployer || 0)).toLocaleString()}</Text></Col>
                <Col span={8}><Text type="secondary">Gross Payable</Text><br /><Text className="summary-value">₹{selectedEmp.grossSalary?.toLocaleString() || 0}</Text></Col>
                <Col span={8}><Text type="secondary">Net Salary</Text><br /><Text className="net-pay-value">₹{selectedEmp.netSalary?.toLocaleString() || 0}</Text></Col>
              </Row>
            </div>
          </div>
        )}
      </Drawer>

      <Modal
        title="LOP Details"
        open={lopModalVisible}
        onCancel={() => setLopModalVisible(false)}
        footer={null}
        width={400}
      >
        {selectedEmp?.lopDetails && (
          <Table
            dataSource={selectedEmp.lopDetails}
            pagination={false}
            size="small"
            rowKey={(record: { date: string; reason: string }, index?: number) => String(index)}
            columns={[
              { title: 'Date', dataIndex: 'date', render: (val) => dayjs(val).format('MMM D, YYYY') },
              { title: 'Reason', dataIndex: 'reason', render: (val) => <Tag color="error">{val}</Tag> }
            ]}
          />
        )}
      </Modal>
    </div>
  );
};

export default SalaryCalculation;

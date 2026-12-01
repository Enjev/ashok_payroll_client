import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  Row,
  Col,
  Card,
  Table,
  Button,
  DatePicker,
  Select,
  Input,
  Typography,
  Space,
  Tag,
  Modal,
  Breadcrumb,
  Flex,
  Tooltip,
  Statistic,
  Grid,
  Alert,
  Progress,
} from "antd";
import {
  SyncOutlined,
  ProfileOutlined,
  TableOutlined,
  DownloadOutlined,
  CheckCircleOutlined,
  UndoOutlined,
  HomeOutlined,
  ArrowLeftOutlined,
  CalculatorOutlined,
  TeamOutlined,
  ClockCircleOutlined,
  CheckOutlined,
  ReloadOutlined,
  SearchOutlined,
  ExclamationCircleOutlined,
} from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import dayjs from "dayjs";
import { attendanceService, superAdmin, payrollCalculationService } from "../../../services/api.services";
import toastService from "../../../utils/toastService";
import { downloadBlobResponse } from "../../../utils/downloadBlobResponse";
import { usePermissions } from "../../../hooks/usePermission";
import "./MonthlySummary.css";
import "../../Shift/Shift.css";
import { getErrorMessage } from '../../../utils/errorMessage';
import { useAutoSelectSingleState } from "../../../hooks/useAutoSelectSingle";

const { Title, Text } = Typography;
const { useBreakpoint } = Grid;

/**
 * The attendance codes this screen reports, in register order.
 *
 * `AN` (anomaly) and `-` (no record) appear in the register legend but are deliberately absent
 * here: the monthly-summary endpoint does not return either count, and deriving them from the
 * remaining fields would print a number that is not the thing it claims to be. An employee with
 * unresolved anomalies is already surfaced by the BLOCKED status tag, which is the actionable
 * signal anyway.
 */
/**
 * Which printable shape of the register to ask the server for.
 *
 * `GRID` is the A4 landscape muster roll — a row per employee, a column per day — and is the
 * document the mill signs and files. `DETAILED` is A4 portrait, one page per employee, with each
 * day's punch times. Same data, same filters; the server picks the template from this.
 */
type RegisterLayout = "GRID" | "DETAILED";

const ATTENDANCE_CODE_COLUMNS: {
  code: string;
  label: string;
  field: keyof MonthlySummaryData;
  color: string;
}[] = [
  { code: "P",  label: "Present",                     field: "presentDays",       color: "green"  },
  { code: "HD", label: "Half day",                    field: "halfDayCount",      color: "gold"   },
  { code: "A",  label: "Absent",                      field: "absentDays",        color: "red"    },
  { code: "WO", label: "Week off",                    field: "weekOffDays",       color: "default"},
  { code: "NH", label: "National / declared holiday", field: "holidayDays",       color: "blue"   },
  { code: "HW", label: "Holiday worked",              field: "holidayWorkedDays", color: "purple" },
  { code: "L",  label: "Leave",                       field: "leaveDays",         color: "orange" },
  { code: "OD", label: "On duty",                     field: "onDutyDays",        color: "cyan"   },
];

/**
 * Day counts arrive as floats because a half day is 0.5, so a whole number would otherwise
 * render as "24.0". Trim the noise but keep a genuine half.
 */
const formatDayCount = (val: number): string =>
  Number.isInteger(val) ? String(val) : String(Number(val.toFixed(1)));

interface MonthlySummaryData {
  monthlySummaryId: number;
  empNo: string;
  empName: string;
  branchId?: number;
  branchName: string;
  divisionId?: number;
  divisionName?: string;
  departmentId?: number;
  departmentName?: string;
  designationId?: number;
  designationName?: string;
  salaryCategoryId?: number;
  salaryCategoryName?: string;
  gender?: string;
  accommodationId?: number;
  accommodationName?: string;
  totalWorkingDays: number;
  presentDays: number;
  absentDays: number;
  leaveDays: number;
  holidayDays: number;
  holidayWorkedDays?: number;
  weekOffDays?: number;
  onDutyDays?: number;
  halfDayCount?: number;
  totalWorkHours?: number;
  lopDays: number;
  status: string;
  unresolvedActionCount: number;
  finalizedAt?: string;
  stale?: boolean;
  finalizedBy?: string;
}

export const MonthlySummary: React.FC = () => {
  const navigate = useNavigate();
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  const { hasAnyPermission } = usePermissions();
  const canExport = hasAnyPermission([
    "MONTHLY_SUMMARY:EXPORT",
    "ATTENDANCE:EXPORT",
  ]);

  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<MonthlySummaryData[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedMonth, setSelectedMonth] = useState<dayjs.Dayjs>(() => {
    const m = new URLSearchParams(window.location.search).get("month");
    return m && /^\d{4}-\d{2}$/.test(m) ? dayjs(`${m}-01`) : dayjs().subtract(1, 'month');
  });
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);
  // PDF is the only export this screen offers. The register's CSV endpoint still exists and is
  // still used by the Attendance Register report page; it is just not an option here.
  //
  // This holds the LAYOUT being built rather than a plain boolean, because the chooser shows both
  // layouts as buttons side by side: a shared boolean put a spinner on both of them at once, so
  // picking one looked like it had started both.
  const [exporting, setExporting] = useState<RegisterLayout | null>(null);
  const [isDownloadModalOpen, setIsDownloadModalOpen] = useState(false);
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0,
  });

  /**
   * Ask before a bulk action, in a dialog centred on the screen.
   *
   * These were Popconfirms anchored to their buttons. The buttons have since moved twice, and each
   * time the bubble opened somewhere new — once against the edge of the viewport — which is the
   * problem with anchoring a confirmation to a control whose position is still being decided. An
   * anchored bubble is also easy to dismiss by accident, and these actions rewrite every
   * employee's month. A centred modal is independent of where the button sits, makes the choice
   * deliberate, and puts OK/Cancel in the same place every time.
   */
  const confirmBulkAction = (
    title: string,
    content: string,
    okText: string,
    onOk: () => void,
  ) => {
    Modal.confirm({
      title,
      content,
      okText,
      cancelText: "Cancel",
      centered: true,
      onOk,
    });
  };

  // Lookup lists
  const [branches, setBranches] = useState<any[]>([]);
  const [divisions, setDivisions] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [designations, setDesignations] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [genders, setGenders] = useState<any[]>([]);
  const [accommodations, setAccommodations] = useState<any[]>([]);

  // Filter input states
  const [selectedBranch, setSelectedBranch] = useState<number | null>(null);
  const [selectedDivision, setSelectedDivision] = useState<number | null>(null);
  const [selectedDept, setSelectedDept] = useState<number | null>(null);
  const [selectedDesignation, setSelectedDesignation] = useState<number | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
  const [selectedGender, setSelectedGender] = useState<string | null>(null);
  const [selectedAccommodation, setSelectedAccommodation] = useState<number | null>(null);
  const [searchTerm, setSearchTerm] = useState<string>("");

  // Applied filters (updated on Apply/Reset)
  const [appliedFilters, setAppliedFilters] = useState<{
    branch: number | null;
    division: number | null;
    dept: number | null;
    designation: number | null;
    category: number | null;
    gender: string | null;
    accommodation: number | null;
    search: string;
  }>({
    branch: null,
    division: null,
    dept: null,
    designation: null,
    category: null,
    gender: null,
    accommodation: null,
    search: "",
  });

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

  useEffect(() => {
    loadLookups();
  }, []);



  // The summary rows already carry each employee's branch, division, department, designation,
  // salary category, gender and accommodation (read from the job details on the server), so the
  // filters work on the response as-is. This page used to download the whole employee master to
  // fill those in again, and refetched the summary once that finished.
  const fetchSummaries = async (month: dayjs.Dayjs) => {
    setLoading(true);
    setLoadError(null);
    try {
      const year = month.year();
      const monthNum = month.month() + 1;
      const res = await attendanceService.getMonthlyAttendanceSummaries(year, monthNum, null, null);
      let rawList: MonthlySummaryData[] = [];

      if (res && res.data) {
        if (Array.isArray(res.data)) {
          rawList = res.data;
        } else if (res.data.content && Array.isArray(res.data.content)) {
          rawList = res.data.content;
        }
      }

      setData(rawList);
      setPagination((prev) => ({
        ...prev,
        current: 1,
        total: rawList.length,
      }));
    } catch (err: any) {
      const msg = getErrorMessage(err, "Failed to fetch summaries");
      setLoadError(msg);
      toastService.error(msg);
      setData([]);
      setPagination((prev) => ({ ...prev, current: 1, total: 0 }));
    } finally {
      setLoading(false);
      setSelectedRowKeys([]);
    }
  };

  useEffect(() => {
    fetchSummaries(selectedMonth);
  }, [selectedMonth]);

  const handleApplyFilters = () => {
    setPagination((prev) => ({ ...prev, current: 1 }));
    setAppliedFilters({
      branch: selectedBranch,
      division: selectedDivision,
      dept: selectedDept,
      designation: selectedDesignation,
      category: selectedCategory,
      gender: selectedGender,
      accommodation: selectedAccommodation,
      search: searchTerm,
    });
  };

  const handleResetFilters = () => {
    setSelectedBranch(null);
    setSelectedDivision(null);
    setSelectedDept(null);
    setSelectedDesignation(null);
    setSelectedCategory(null);
    setSelectedGender(null);
    setSelectedAccommodation(null);
    setSearchTerm("");
    setPagination((prev) => ({ ...prev, current: 1 }));
    setAppliedFilters({
      branch: null,
      division: null,
      dept: null,
      designation: null,
      category: null,
      gender: null,
      accommodation: null,
      search: "",
    });
  };

  // Client-side filtering ensures instant accuracy if backend hasn't reloaded yet.
  // A row with no value for a filtered field is excluded: it does not belong to the branch,
  // division, etc. that was picked.
  const displayedData = useMemo(() => {
    return data.filter((item) => {
      if (appliedFilters.branch && item.branchId !== appliedFilters.branch) return false;
      if (appliedFilters.division && item.divisionId !== appliedFilters.division) return false;
      if (appliedFilters.dept && item.departmentId !== appliedFilters.dept) return false;
      if (appliedFilters.designation && item.designationId !== appliedFilters.designation) return false;
      if (appliedFilters.category && item.salaryCategoryId !== appliedFilters.category) return false;
      if (appliedFilters.gender && item.gender?.toLowerCase() !== appliedFilters.gender.toLowerCase()) {
        return false;
      }
      if (appliedFilters.accommodation && item.accommodationId !== appliedFilters.accommodation) return false;
      if (appliedFilters.search) {
        const q = appliedFilters.search.toLowerCase().trim();
        const matchEmpNo = item.empNo?.toLowerCase().includes(q);
        const matchName = item.empName?.toLowerCase().includes(q);
        if (!matchEmpNo && !matchName) return false;
      }
      return true;
    });
  }, [data, appliedFilters]);

  // Statistics derived from filtered records
  const totalCount = displayedData.length;
  const finalizedCount = displayedData.filter((d) => d.status === "FINALIZED").length;
  const draftCount = displayedData.filter((d) => d.status !== "FINALIZED").length;

  // Bulk consolidation runs as a background job (minutes for the whole mill): the POST returns the
  // job immediately and this page polls it. Checking once per month on load also lets a refresh or
  // a return to the page pick up a run that is still going.
  const [consolidationJob, setConsolidationJob] = useState<any>(null);
  const consolidationWatched = useRef(false); // true once we have seen this month's job RUNNING
  const consolidationRunning = consolidationJob?.status === "RUNNING";

  const applyConsolidationJob = (job: any) => {
    setConsolidationJob(job);
    if (job?.status === "RUNNING") {
      consolidationWatched.current = true;
      return;
    }
    if (consolidationWatched.current && job) {
      consolidationWatched.current = false;
      if (job.status === "COMPLETED") {
        const failed = job.employeesFailed || 0;
        const msg = `Consolidated ${job.employeesOk ?? 0} of ${job.employeesTotal ?? 0} employees`;
        if (failed > 0) toastService.warning(`${msg}; ${failed} failed — see logs`);
        else toastService.success(msg);
      } else {
        toastService.error(job.remarks || "Consolidation failed");
      }
      fetchSummaries(selectedMonth);
    }
  };

  useEffect(() => {
    consolidationWatched.current = false;
    setConsolidationJob(null);
    let cancelled = false;
    attendanceService
      .getConsolidationStatus(selectedMonth.year(), selectedMonth.month() + 1)
      .then((res: any) => {
        if (!cancelled && res?.data?.status === "RUNNING") applyConsolidationJob(res.data);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [selectedMonth]);

  useEffect(() => {
    if (!consolidationRunning) return;
    const year = selectedMonth.year();
    const monthNum = selectedMonth.month() + 1;
    const timer = setInterval(async () => {
      try {
        const res = await attendanceService.getConsolidationStatus(year, monthNum);
        if (res?.data) applyConsolidationJob(res.data);
      } catch {
        // transient network error — keep polling
      }
    }, 3000);
    return () => clearInterval(timer);
  }, [consolidationRunning, selectedMonth]);

  const handleConsolidateAll = async () => {
    try {
      const res = await attendanceService.consolidateMonthlySummariesAll(
        selectedMonth.year(),
        selectedMonth.month() + 1,
      );
      if (res && res.status) {
        toastService.info("Consolidation started — you can keep working while it runs");
        applyConsolidationJob(res.data);
      }
    } catch (err: any) {
      toastService.error(getErrorMessage(err, "Failed to start consolidation"));
    }
  };

  const handleConsolidateOne = async (empNo: string) => {
    setLoading(true);
    try {
      const year = selectedMonth.year();
      const monthNum = selectedMonth.month() + 1;
      const res = await attendanceService.consolidateMonthlySummaryOne(empNo, year, monthNum);
      if (res && res.status) {
        toastService.success(res.message || `Consolidated for ${empNo}`);
        fetchSummaries(selectedMonth);
      }
    } catch (err: any) {
      toastService.error(getErrorMessage(err, "Failed to consolidate employee"));
      setLoading(false);
    }
  };

  const handleFinalizeAll = async () => {
    setLoading(true);
    try {
      const year = selectedMonth.year();
      const monthNum = selectedMonth.month() + 1;
      const res = await attendanceService.finalizeAllMonthlySummaries(year, monthNum);
      if (res && res.status) {
        if (res.data && res.data.length > 0) {
          toastService.warning(`Finalized successfully, but skipped ${res.data.length} employees due to unresolved anomalies.`);
        } else {
          toastService.success(res.message || "All DRAFT records finalized");
        }
        fetchSummaries(selectedMonth);
      }
    } catch (err: any) {
      toastService.error(getErrorMessage(err, "Failed to finalize attendance"));
      setLoading(false);
    }
  };

  const handleFinalizeOne = async (id: number) => {
    setLoading(true);
    try {
      const res = await attendanceService.finalizeMonthlySummary(id);
      if (res && res.status) {
        toastService.success("Record finalized successfully");
        fetchSummaries(selectedMonth);
      }
    } catch (err: any) {
      toastService.error(getErrorMessage(err, "Failed to finalize record"));
      setLoading(false);
    }
  };

  /**
   * Download the attendance register for the month on screen, as the printed muster grid: one row
   * per employee, one column per day of the month.
   *
   * PDF is the only format offered here. There was an "Excel (CSV)" button beside it; it was
   * removed because this screen's job is to produce the register the mill signs, and that is a
   * printed document. The `/reports/attendance-register/csv` endpoint is untouched and is still
   * offered by the Attendance Register report page, which is where a spreadsheet belongs.
   *
   * This is the export that used to live on its own "Monthly Register (PDF)" page. The register
   * endpoint takes a date range plus an optional employee list, so the month is expanded to its
   * first and last day and the CURRENTLY FILTERED employees are passed through — the file matches
   * what the table shows rather than some other population.
   *
   * When nothing is filtered the employee list is omitted, which asks the server for every active
   * employee. That is the whole muster roll, and deliberately not the same thing as "the rows that
   * happen to be consolidated": an unfiltered export is the full register for the month.
   *
   * The list goes in the query string, so a very long one would overflow the request line and come
   * back as an opaque 400. Rather than let that happen, a large filtered set asks for a narrower
   * filter.
   */
  const MAX_EXPLICIT_EMP_NOS = 200;

  const handleExportRegister = async (layout: RegisterLayout) => {
    const format = "pdf" as const;
    const isNarrowed = displayedData.length !== data.length;
    const empNos = isNarrowed ? displayedData.map((d) => d.empNo) : undefined;

    if (isNarrowed && empNos!.length === 0) {
      toastService.warning("No employees match the current filter — nothing to export.");
      return;
    }
    if (empNos && empNos.length > MAX_EXPLICIT_EMP_NOS) {
      toastService.warning(
        `Too many employees to export as one filtered file (${empNos.length}). ` +
        `Narrow the filter, or reset it to export the full register.`,
      );
      return;
    }

    const from = selectedMonth.startOf("month").format("YYYY-MM-DD");
    const to = selectedMonth.endOf("month").format("YYYY-MM-DD");

    // The layout, not just "busy": the chooser needs to know WHICH option to spin.
    setExporting(layout);
    try {
      const response = await payrollCalculationService.downloadAttendanceRegister(
        from, to, empNos, format, layout,
      );
      const who = empNos?.length === 1 ? empNos[0] : "All";
      const shape = layout === "DETAILED" ? "Detailed" : "Muster";
      downloadBlobResponse(
        response,
        `Attendance-Register-${shape}_${who}_${from}_to_${to}.${format}`,
      );
      toastService.success(
        layout === "DETAILED"
          ? "Detailed register downloaded (one page per employee)"
          : "Muster grid downloaded",
      );
    } catch (err: any) {
      toastService.error(getErrorMessage(err, "Failed to download the register PDF"));
    } finally {
      setExporting(null);
      setIsDownloadModalOpen(false);
    }
  };

  /**
   * Ask before reverting, in a dialog centred on the screen.
   *
   * This was a Popconfirm anchored to the row button. In a table that scrolls sideways the bubble
   * ended up pinned to the viewport edge, half over the data it was asking about — and reverting a
   * finalized month is a payroll-affecting action that deserves the reader's full attention rather
   * than a tooltip they can dismiss by clicking anywhere.
   */
  const confirmRevertOne = (record: MonthlySummaryData) => {
    Modal.confirm({
      title: "Revert this month to draft?",
      icon: <ExclamationCircleOutlined style={{ color: "#faad14" }} />,
      content: (
        <>
          <p style={{ marginTop: 0 }}>
            <strong>{record.empNo}</strong> — {record.empName}, {selectedMonth.format("MMMM YYYY")}
          </p>
          <p style={{ marginBottom: 0 }}>
            Reverting unlocks the record so it can be re-consolidated. It will be refused if a
            payroll run already exists for this month — revert the payroll run first.
          </p>
        </>
      ),
      okText: "Revert to draft",
      okType: "danger",
      cancelText: "Cancel",
      centered: true,
      onOk: () => handleUnfinalizeOne(record.monthlySummaryId),
    });
  };

  const handleUnfinalizeOne = async (id: number) => {
    setLoading(true);
    try {
      const res = await attendanceService.unfinalizeMonthlySummary(id);
      if (res && res.status) {
        toastService.success("Record reverted to DRAFT");
        fetchSummaries(selectedMonth);
      }
    } catch (err: any) {
      toastService.error(getErrorMessage(err, "Failed to revert the record to draft"));
      setLoading(false);
    }
  };

  const columns = [
    {
      title: "Emp No",
      dataIndex: "empNo",
      key: "empNo",
      width: 100,
      render: (text: string) => <strong>{text}</strong>,
    },
    {
      title: "Employee Name",
      dataIndex: "empName",
      key: "empName",
      width: 200,
    },
    {
      title: "Branch",
      dataIndex: "branchName",
      key: "branchName",
      width: 150,
    },
    // One column per attendance code, in the same order and colour as the register legend, so a
    // reader moving between the register and this screen sees the same vocabulary. A zero is
    // rendered as muted text rather than a tag: with nine numeric columns, nine tags per row is
    // noise, and only the non-zero counts are worth the eye.
    ...ATTENDANCE_CODE_COLUMNS.map(({ code, label, field, color }) => ({
      title: (
        <Tooltip title={label}>
          <span>{code}</span>
        </Tooltip>
      ),
      dataIndex: field,
      key: field,
      align: "center" as const,
      width: 68,
      render: (val: number) =>
        val > 0
          ? <Tag color={color} style={{ marginInlineEnd: 0 }}>{formatDayCount(val)}</Tag>
          : <span style={{ color: "#bfbfbf" }}>0</span>,
    })),
    {
      title: (
        <Tooltip title="Loss of pay days">
          <span>LOP</span>
        </Tooltip>
      ),
      dataIndex: "lopDays",
      key: "lopDays",
      align: "center" as const,
      width: 72,
      render: (val: number) =>
        val > 0
          ? <Tag color="volcano" style={{ marginInlineEnd: 0 }}>{formatDayCount(val)}</Tag>
          : <span style={{ color: "#bfbfbf" }}>0</span>,
    },
    {
      title: "Status",
      dataIndex: "status",
      key: "status",
      align: "center" as const,
      width: 120,
      render: (status: string, record: MonthlySummaryData) => {
        if (status === "FINALIZED") return <Tag color="success">FINALIZED</Tag>;
        if (record.unresolvedActionCount > 0) return <Tag color="error">BLOCKED</Tag>;
        // Daily attendance changed after these figures were computed: they refresh by themselves in a
        // moment, and finalize re-computes them first, but nobody should read them as current meanwhile.
        if (record.stale) {
          return (
            <Tooltip title="Attendance changed after this summary was computed. It is refreshing; finalize recomputes it first.">
              <Tag color="orange">DRAFT - STALE</Tag>
            </Tooltip>
          );
        }
        return <Tag color="default">DRAFT</Tag>;
      },
    },
    {
      title: "Action",
      key: "action",
      width: 190,
      align: "center" as const,
      // Pinned right: it is the last column of a table that scrolls sideways, and an action you
      // cannot see is an action you cannot take.
      fixed: "right" as const,
      render: (_: any, record: MonthlySummaryData) => (
        <Space size="small">
          {record.status === "FINALIZED" ? (
            <Button
              size="small"
              type="dashed"
              danger
              icon={<UndoOutlined />}
              onClick={() => confirmRevertOne(record)}
            >
              Revert
            </Button>
          ) : (
            <>
              {/* A bordered button here read as an empty box sitting next to Finalize, because it
                  carries an icon and no label. type="text" drops the button chrome so it reads as
                  the clickable icon it is, while keeping the real button semantics — focusable,
                  keyboard-activatable and announced to a screen reader via aria-label. */}
              <Tooltip title="Re-aggregate from daily records">
                <Button
                  type="text"
                  size="small"
                  className="reaggregate-icon-btn"
                  aria-label={`Re-aggregate ${record.empNo} from daily records`}
                  icon={<SyncOutlined />}
                  onClick={() => handleConsolidateOne(record.empNo)}
                />
              </Tooltip>
              {/* Centred, like every other confirm on this page — an anchored bubble on a row in a
                  sideways-scrolling table lands wherever the scroll happens to be. */}
              <Button
                size="small"
                type="primary"
                icon={<CheckCircleOutlined />}
                disabled={record.unresolvedActionCount > 0}
                onClick={() =>
                  confirmBulkAction(
                    "Finalize this record?",
                    `${record.empNo} — ${record.empName}. This locks the record for payroll.`,
                    "Finalize",
                    () => handleFinalizeOne(record.monthlySummaryId),
                  )
                }
              >
                Finalize
              </Button>
            </>
          )}
        </Space>
      ),
    },
  ];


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
    <div className={`monthly-summary-container ${isMobile ? "shift-page-container-mobile" : "shift-page-container"}`}>
      {/* Header Row */}
      <Row gutter={[16, 16]} align="middle" className="shift-header-row">
        <Col xs={24}>
          {isMobile ? (
            <Flex vertical gap="middle">
              <Flex justify="space-between" align="center" wrap="wrap" gap="small">
                <span
                  onClick={() => navigate(-1)}
                  style={{ cursor: "pointer", color: "black", display: "flex", alignItems: "center", gap: "8px", fontSize: "16px", fontWeight: 500 }}
                >
                  <ArrowLeftOutlined /> Back
                </span>
                <Space size="middle" wrap>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, background: "#ffffff", padding: "4px 8px", borderRadius: 8, border: "1px solid #cbd5e1" }}>
                    <Text strong style={{ color: "#334155", fontSize: 12 }}>Month:</Text>
                    <DatePicker 
                      picker="month" 
                      value={selectedMonth} 
                      onChange={(val) => val && setSelectedMonth(val)} 
                      allowClear={false}
                      size="small"
                    />
                  </div>
                  <Button
                    icon={<DownloadOutlined />}
                    size="small"
                    loading={exporting !== null}
                    onClick={() => setIsDownloadModalOpen(true)}
                    disabled={!canExport}
                  >
                    Download
                  </Button>
                </Space>
              </Flex>
              <div>
                <Title level={3} className="shift-title">Monthly Attendance Summary</Title>
                <Breadcrumb
                  className="shift-breadcrumb-pointer"
                  items={[
                    { title: <HomeOutlined />, onClick: () => navigate("/") },
                    { title: "Attendance", onClick: () => navigate("/attendance") },
                    { title: "Monthly Summary" },
                  ]}
                />
              </div>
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
                  <Title level={2} className="shift-title">Monthly Attendance Summary</Title>
                  <Breadcrumb
                    className="shift-breadcrumb-pointer"
                    items={[
                      { title: <HomeOutlined />, onClick: () => navigate("/") },
                      { title: "Attendance", onClick: () => navigate("/attendance") },
                      { title: "Monthly Summary" },
                    ]}
                  />
                </div>
              </Flex>
              {/* The month and the download sit side by side at page level: one chooses the
                  period the whole page reports on, the other exports that whole period. Neither
                  acts on the rows the filters happen to select, which is why they are up here
                  rather than in the filter card. */}
              <Flex align="center" gap="small" wrap="wrap">
                <div style={{ display: "flex", alignItems: "center", gap: 8, background: "#ffffff", padding: "6px 12px", borderRadius: 8, border: "1px solid #cbd5e1" }}>
                  <Text strong style={{ color: "#334155" }}>Month:</Text>
                  <DatePicker 
                    picker="month" 
                    value={selectedMonth} 
                    onChange={(val) => {
                      if (val) {
                        setSelectedMonth(val);
                        setPagination((prev) => ({ ...prev, current: 1 }));
                      }
                    }} 
                    allowClear={false}
                  />
                </div>
                <Tooltip title="Download this month's register as a printable A4 PDF">
                  <Button
                    icon={<DownloadOutlined />}
                    loading={exporting !== null}
                    onClick={() => setIsDownloadModalOpen(true)}
                    disabled={!canExport}
                  >
                    Download Report
                  </Button>
                </Tooltip>
              </Flex>
            </Flex>
          )}
        </Col>
      </Row>

      {/* Stats Cards (AttendanceDecide style) */}
      <Row gutter={16} style={{ marginBottom: 24 }}>
        <Col xs={24} sm={8}>
          <Card className="stats-card">
            <Statistic
              title="Consolidated Employees"
              value={totalCount}
              prefix={<TeamOutlined />}
            />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card className="stats-card">
            <Statistic
              title="Finalized"
              value={finalizedCount}
              valueStyle={{ color: "#059669" }}
              prefix={<CheckCircleOutlined />}
            />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card className="stats-card">
            <Statistic
              title="Draft / Pending"
              value={draftCount}
              valueStyle={{ color: "#2563eb" }}
              prefix={<ClockCircleOutlined />}
            />
          </Card>
        </Col>
      </Row>

      {/* Filter Bar — Exact order: Branch, Division, Department, Designation, Salary Category, Gender, Accommodation, Search */}
      <Card className="filter-card">
        <div className="filter-container">
          {/* 1. Branch */}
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

          {/* 2. Division */}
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

          {/* 3. Department */}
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

          {/* 4. Designation */}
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

          {/* 5. Salary Category */}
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

          {/* 6. Gender */}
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

          {/* 7. Accommodation */}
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

          {/* 8. Search Bar */}
          <div className="filter-item-220">
            <div className="filter-label">Search</div>
            <Input
              placeholder="Search by Emp No or Name..."
              prefix={<SearchOutlined style={{ color: "#bfbfbf", fontSize: 14 }} />}
              allowClear
              className="w-100 h-32"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onPressEnter={handleApplyFilters}
            />
          </div>

          {/* Apply and Reset only — the two controls that act on the filters beside them.
              Consolidate and Finalize act on the table's rows, so they sit above the table; the
              download covers the whole month, so it sits in the header.

              Apply doubles as the refresh: it re-runs the fetch for the selected month with the
              current filters, which is exactly what the old separate Refresh button did. Two
              controls that reload the same data only invite the question of how they differ. */}
          <div className="filter-actions">
            <Tooltip title="Apply the filters above and reload this month">
              <Button icon={<SearchOutlined />} type="primary" onClick={handleApplyFilters}>
                Apply
              </Button>
            </Tooltip>
            <Tooltip title="Clear all filters and reload">
              <Button icon={<ReloadOutlined />} onClick={handleResetFilters}>
                Reset
              </Button>
            </Tooltip>
          </div>
        </div>
      </Card>

      {/* Choose which printable shape of the register to download.
          Both layouts are the same data and both are A4 — the grid is landscape because ~31 day
          columns cannot fit portrait, the detail is portrait because a single employee's month
          reads down the page. Each option carries an icon so the shape is recognisable before
          reading the words. */}
      <Modal
        title="Download monthly report"
        open={isDownloadModalOpen}
        onCancel={() => setIsDownloadModalOpen(false)}
        footer={null}
        centered
        width={560}
      >
        <Text type="secondary" style={{ display: "block", marginBottom: 16 }}>
          Both reports cover <Text strong>{selectedMonth.format("MMMM YYYY")}</Text> and honour the
          filters above. Choose the shape you need.
        </Text>

        <Flex vertical gap="middle">
          <Button
            block
            size="large"
            style={{ height: "auto", padding: "14px 16px", textAlign: "left" }}
            loading={exporting === "GRID"}
            disabled={exporting !== null && exporting !== "GRID"}
            onClick={() => handleExportRegister("GRID")}
          >
            <Flex align="flex-start" gap="middle">
              <TableOutlined style={{ fontSize: 22, color: "#2563eb", marginTop: 2 }} />
              <div style={{ whiteSpace: "normal" }}>
                <div style={{ fontWeight: 600 }}>Muster grid</div>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  A4 landscape. One row per employee, one column per day, a short code in each box —
                  the register that gets signed and filed.
                </Text>
              </div>
            </Flex>
          </Button>

          <Button
            block
            size="large"
            style={{ height: "auto", padding: "14px 16px", textAlign: "left" }}
            loading={exporting === "DETAILED"}
            disabled={exporting !== null && exporting !== "DETAILED"}
            onClick={() => handleExportRegister("DETAILED")}
          >
            <Flex align="flex-start" gap="middle">
              <ProfileOutlined style={{ fontSize: 22, color: "#7c3aed", marginTop: 2 }} />
              <div style={{ whiteSpace: "normal" }}>
                <div style={{ fontWeight: 600 }}>Detailed register</div>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  A4 portrait, one page per employee. Days run down the page with each day's in and
                  out times and hours — for reviewing or disputing one person's month.
                </Text>
              </div>
            </Flex>
          </Button>
        </Flex>
      </Modal>

      {/* Main Table Card */}
      <Card className="table-card">
        {/* The column headers are abbreviations; this spells them out once, in column order. */}
        <Flex wrap="wrap" gap="small" align="center" style={{ marginBottom: 16 }}>
          {ATTENDANCE_CODE_COLUMNS.map(({ code, label, color }) => (
            <Tag key={code} color={color} style={{ marginInlineEnd: 0 }}>
              <strong>{code}</strong> {label}
            </Tag>
          ))}
          <Tag color="volcano" style={{ marginInlineEnd: 0 }}><strong>LOP</strong> Loss of pay</Tag>
        </Flex>
        {/* The bulk actions sit here, immediately above the rows they rewrite: consolidating and
            finalizing change what this table shows, so the table is the thing to be looking at
            when pressing them. Both ask for confirmation first — they are month-wide and, in
            Finalize's case, not casually undone.

            The note on the left says what the header's download will contain, which is not
            obvious from the button alone: with a filter on it follows the table, without one it is
            the whole mill — which can be more rows than are listed here, since only consolidated
            employees appear in this summary. */}
        <Flex justify="space-between" align="center" wrap="wrap" gap="small" style={{ marginBottom: 16 }}>
          <Text type="secondary" style={{ fontSize: 12, flex: "1 1 320px" }}>
            {displayedData.length !== data.length
              ? `PDF will export the ${displayedData.length} filtered employee${displayedData.length === 1 ? "" : "s"} for ${selectedMonth.format("MMMM YYYY")}, one row per employee.`
              : `PDF will export the full register for ${selectedMonth.format("MMMM YYYY")} — every active employee, one row each. Filter first to export a subset.`}
          </Text>
          <Space wrap>
            {consolidationRunning && (
              <Flex vertical gap={2} style={{ minWidth: 220 }}>
                <Progress
                  percent={
                    consolidationJob?.employeesTotal
                      ? Math.floor(
                          (((consolidationJob.employeesOk || 0) + (consolidationJob.employeesFailed || 0)) /
                            consolidationJob.employeesTotal) *
                            100,
                        )
                      : 0
                  }
                  size="small"
                  status="active"
                />
                <Text type="secondary" style={{ fontSize: 12 }}>
                  Consolidating {(consolidationJob?.employeesOk || 0) + (consolidationJob?.employeesFailed || 0)} /{" "}
                  {consolidationJob?.employeesTotal || "…"} employees
                </Text>
              </Flex>
            )}
            <Tooltip title="Aggregate daily records into this month's summary for the selected employees">
              <Button
                icon={<CalculatorOutlined />}
                loading={loading || consolidationRunning}
                disabled={consolidationRunning}
                onClick={() =>
                  confirmBulkAction(
                    "Consolidate all employees?",
                    "This aggregates daily records for all active employees. It runs in the background and can take a few minutes; progress is shown here.",
                    "Consolidate",
                    handleConsolidateAll,
                  )
                }
              >
                Consolidate All
              </Button>
            </Tooltip>
            <Tooltip title="Lock all DRAFT records for payroll — employees with unresolved anomalies are skipped">
              <Button
                type="primary"
                icon={<CheckCircleOutlined />}
                loading={loading}
                disabled={consolidationRunning}
                onClick={() =>
                  confirmBulkAction(
                    "Finalize all DRAFT records?",
                    "This locks all DRAFT records for payroll. Employees with unresolved anomalies will be skipped.",
                    "Finalize",
                    handleFinalizeAll,
                  )
                }
              >
                Finalize All
              </Button>
            </Tooltip>
          </Space>
        </Flex>
        {loadError && (
          <Alert
            type="error"
            showIcon
            style={{ marginBottom: 12 }}
            message="Could not load the monthly summary"
            description={loadError}
            action={
              <Button size="small" danger onClick={() => fetchSummaries(selectedMonth)}>
                Retry
              </Button>
            }
          />
        )}
        <Table
          columns={columns}
          dataSource={displayedData}
          rowKey="monthlySummaryId"
          loading={loading}
          pagination={{
            current: pagination.current,
            pageSize: pagination.pageSize,
            total: displayedData.length,
            showSizeChanger: true,
            pageSizeOptions: ["10", "20", "50", "100"],
            showTotal: (total, range) => `${range[0]}-${range[1]} of ${total} employees`,
            onChange: (page, pageSize) => {
              setPagination(prev => ({ ...prev, current: page, pageSize: pageSize }));
            },
            onShowSizeChange: (_current, size) => {
              setPagination(prev => ({ ...prev, current: 1, pageSize: size }));
            },
          }}
          size="middle"
          scroll={{ x: 1500 }}
        />
      </Card>
    </div>
  );
};

export default MonthlySummary;

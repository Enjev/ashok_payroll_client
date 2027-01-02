import React, { useState, useEffect, useCallback, useMemo } from "react";
import { readLinkedContext } from "../../utils/linkedContext";
import { useNavigate } from "react-router-dom";
import {
  Row,
  Col,
  Card,
  Table,
  Button,
  DatePicker,
  Select,
  Tag,
  Modal,
  Form,
  TimePicker,
  InputNumber,
  Input,
  Typography,
  Space,
  Statistic,
  Spin,
  Tooltip,
  Checkbox,
  Grid,
  Flex,
  Breadcrumb,
  Tabs,
} from "antd";
import {
  CheckOutlined,
  CloseOutlined,
  EditOutlined,
  UndoOutlined,
  FilterOutlined,
  SyncOutlined,
  ClockCircleOutlined,
  WarningOutlined,
  SearchOutlined,
  ReloadOutlined,
  ArrowLeftOutlined,
  HomeOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import { attendanceService, superAdmin } from "../../services/api.services";
import { useAuth } from "../../route/AppContext";
import "./AttendanceDecide.css";
import toastService from "../../utils/toastService";
import customParseFormat from "dayjs/plugin/customParseFormat";
import { formatWireTime } from "../../utils/timeFormat";
import WorkSessionsPanel from "./components/WorkSessionsPanel";
import StintEditor from "./components/StintEditor";
import { rowsWorkedMins, shownStints, StintRow, stintProblem, stintRows, toWireStints } from "../../utils/stints";
import IrregularityRanking from "./components/IrregularityRanking";
import MissingCorrectionsCheck from "./components/MissingCorrectionsCheck";
import { formatMins } from "../../utils/workSessions";
import { useAutoSelectSingleState } from "../../hooks/useAutoSelectSingle";
import { useBranchHolidays, HOLIDAY_STATUSES } from "../../hooks/useBranchHolidays";

dayjs.extend(customParseFormat);

const { RangePicker } = DatePicker;
const { Title, Text } = Typography;
const { TextArea } = Input;
const { useBreakpoint } = Grid;

/** Weekly-off and holiday work may carry overtime whatever the salary category. */
const CALENDAR_DAY_STATUSES = ["WEEK_OFF", "HOLIDAY", "HOLIDAY_WORKED"];

/** Staff and Trainees earn no overtime on a working day; the API refuses it as well. */
// Statuses that mean the employee actually worked, so a punch in and a punch out must both exist.
const WORKED_STATUSES = ["PRESENT", "HALF_DAY", "HALF_DAY_ON_DUTY", "HOLIDAY_WORKED"];
const HALF_DAY_MIN_ATTENDED_MINS = 240; // mirrors AttendanceService on the server

// Works the status out from the punches the way the server does for a normal day: a full shift
// is Present, four hours and half the shift is a Half Day, anything shorter is Absent.
// Returns null until both punches are filled in.
const deriveStatusFromPunches = (inT: any, outT: any, record: any): string | null => {
  if (!inT || !outT) return null;
  let mins = outT.hour() * 60 + outT.minute() - (inT.hour() * 60 + inT.minute());
  if (mins < 0) mins += 24 * 60; // crosses midnight
  if (mins === 0) return null;
  return statusForMinutes(Math.max(0, mins - (record?.breakMins || 0)), record);
};

/** The status that many worked minutes, after the break, earn on this day. */
const statusForMinutes = (attended: number, record: any): string => {
  const expected = record?.expectedWorkMins || 0;
  const clearsFull = expected > 0 ? attended >= expected : attended >= 8 * 60;
  const clearsHalf = attended >= HALF_DAY_MIN_ATTENDED_MINS && (expected > 0 ? attended / expected >= 0.5 : true);
  const calendarDay = CALENDAR_DAY_STATUSES.includes(record?.originalStatus);
  if (calendarDay) return clearsHalf && record?.originalStatus === "HOLIDAY" ? "HOLIDAY_WORKED" : record.originalStatus;
  if (clearsFull) return "PRESENT";
  if (clearsHalf) return "HALF_DAY";
  return "ABSENT";
};

// The ticked stints decide the status; null while one of them is still incomplete.
const deriveStatusFromStints = (rows: StintRow[], record: any): string | null =>
  !rows.some((r) => r.counted) || stintProblem(rows, true)
    ? null
    : statusForMinutes(rowsWorkedMins(rows, record?.breakMins || 0), record);

/** A day with more than one stint, on a date HR settles stint by stint and enters the OT by hand. */
const isSplitDay = (r: any) => !!r?.stintCorrection && (r?.sessions || []).length > 1;

// A day marked as worked cannot be approved with a punch missing.
const punchRule = (label: string) => ({ getFieldValue }: any) => ({
  validator: (_: any, value: any) =>
    value || !WORKED_STATUSES.includes(getFieldValue("decidedStatus"))
      ? Promise.resolve()
      : Promise.reject(new Error(`${label} is missing. Enter it before approving.`)),
});

const overtimeNotApplicable = (record: any, status?: string) =>
  record?.categoryEarnsOvertime === false && !CALENDAR_DAY_STATUSES.includes(status || "");

const overtimeNotApplicableText = (record: any) =>
  `Overtime is not applicable for the ${record?.salaryCategoryName || "employee's"} salary category.`;

type ViewMode = "daily" | "weekly" | "monthly" | "quarterly" | "custom";
type TabKey = "PENDING" | "HISTORY" | "RANKING";

const getDateRange = (
  mode: ViewMode,
  selectedDate: dayjs.Dayjs,
  dateRange: [dayjs.Dayjs | null, dayjs.Dayjs | null]
): { startDate: string; endDate: string } => {
  const fmt = "YYYY-MM-DD";
  switch (mode) {
    case "daily":
      return { startDate: selectedDate.format(fmt), endDate: selectedDate.format(fmt) };
    case "weekly":
      return {
        startDate: selectedDate.startOf("week").format(fmt),
        endDate: selectedDate.endOf("week").format(fmt),
      };
    case "monthly":
      return {
        startDate: selectedDate.startOf("month").format(fmt),
        endDate: selectedDate.endOf("month").format(fmt),
      };
    case "quarterly":
      return {
        startDate: selectedDate.subtract(2, "month").startOf("month").format(fmt),
        endDate: selectedDate.endOf("month").format(fmt),
      };
    case "custom":
      if (dateRange[0] && dateRange[1]) {
        return { startDate: dateRange[0].format(fmt), endDate: dateRange[1].format(fmt) };
      }
      return { startDate: dayjs().format(fmt), endDate: dayjs().format(fmt) };
    default:
      return { startDate: dayjs().format(fmt), endDate: dayjs().format(fmt) };
  }
};

export const AttendanceDecide: React.FC = () => {
  const navigate = useNavigate();
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  const { permissions } = useAuth();
  // The page opens with ATTENDANCE_CORRECTION:VIEW_ALL; each action has its own operation.
  const canApprove = permissions.includes("ATTENDANCE_CORRECTION:APPROVE"); // approve, reject, revert
  const canEdit = permissions.includes("ATTENDANCE_CORRECTION:UPDATE");

  // State
  const [loading, setLoading] = useState(false);
  const [records, setRecords] = useState<any[]>([]);
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);
  const { ensure: ensureHolidays, isHoliday } = useBranchHolidays();

  /** Holiday / Holiday Worked are offered only on dates on the branch's holiday calendar. */
  const statusOptions = (holidayOk: boolean, current?: string) =>
    [
      { value: "PRESENT", label: "Present" },
      { value: "HALF_DAY", label: "Half Day" },
      { value: "HALF_DAY_ON_DUTY", label: "Half Day — On Duty" },
      { value: "ABSENT", label: "Absent" },
      { value: "LEAVE", label: "Leave" },
      { value: "HOLIDAY", label: "Holiday" },
      { value: "HOLIDAY_WORKED", label: "Holiday Worked (2x)" },
      { value: "WEEK_OFF", label: "Week Off" },
      { value: "ON_DUTY", label: "On Duty" },
    ].filter((o) => holidayOk || !HOLIDAY_STATUSES.includes(o.value) || o.value === current);
  const [filteredFlags, setFilteredFlags] = useState<string[]>([]);
  
  // Filters
  // Arriving from Payroll Process (?month=2026-10&emp=10264): open on that whole month and employee.
  const linked = useMemo(() => readLinkedContext(), []);
  const [viewMode, setViewMode] = useState<ViewMode>(linked.month ? "custom" : "daily");
  const [selectedDate, setSelectedDate] = useState<dayjs.Dayjs>(dayjs().subtract(1, 'day'));
  const [dateRange, setDateRange] = useState<[dayjs.Dayjs | null, dayjs.Dayjs | null]>(
    linked.month
      ? [dayjs(`${linked.month}-01`).startOf("month"), dayjs(`${linked.month}-01`).endOf("month")]
      : [dayjs().startOf("month"), dayjs().subtract(1, 'day')],
  );
  const [branches, setBranches] = useState<any[]>([]);
  const [divisions, setDivisions] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [shifts, setShifts] = useState<any[]>([]);
  const [selectedBranch, setSelectedBranch] = useState<number | null>(null);
  const [selectedDivision, setSelectedDivision] = useState<number | null>(null);
  const [selectedDepartment, setSelectedDepartment] = useState<number | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
  const [selectedShift, setSelectedShift] = useState<string | null>(null);
  const [selectedStatus, setSelectedStatus] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState<string>(linked.emp || "");
  const [activeTab, setActiveTab] = useState<TabKey>("PENDING");
  const [pendingTotal, setPendingTotal] = useState<number>(0);
  const [rankingReloadKey, setRankingReloadKey] = useState<number>(0);
  // The history is paged by the server (in employee-days); this is the total it reported.
  const [historyTotal, setHistoryTotal] = useState<number>(0);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);

  const handleTabChange = (key: string) => {
    setSelectedRowKeys([]);
    setFilteredFlags([]);
    setSelectedStatus(null);
    setCurrentPage(1);
    // A ranking over a single day says nothing; open it on the last 90 days.
    if (key === "RANKING" && viewMode === "daily") {
      setDateRange([dayjs().subtract(90, "day"), dayjs().subtract(1, "day")]);
      setViewMode("custom");
    }
    setActiveTab(key as TabKey);
  };

  // Modal State
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [modalMode, setModalMode] = useState<"EDIT" | "APPROVE">("EDIT");
  const [editingRecord, setEditingRecord] = useState<any>(null);
  const [isBulkEditModalVisible, setIsBulkEditModalVisible] = useState(false);
  const [modalLoading, setModalLoading] = useState(false);
  // Worked minutes the reviewer took from the work-sessions panel; sent so the day's hours are the
  // stints, not first-in to last-out.
  const [settledWorkMins, setSettledWorkMins] = useState<number | null>(null);
  // The day's stints while HR edits them; null when the day is decided by one in and one out.
  const [stints, setStints] = useState<StintRow[] | null>(null);
  const [form] = Form.useForm();
  const [bulkForm] = Form.useForm();
  const watchedStatus = Form.useWatch("decidedStatus", form);
  const otBlocked = overtimeNotApplicable(editingRecord, watchedStatus);
  const stintsWrong = stints ? stintProblem(stints, WORKED_STATUSES.includes(watchedStatus)) : null;

  // Moving a Staff day off a weekly-off status takes its overtime with it.
  useEffect(() => {
    if (isModalVisible && otBlocked) form.setFieldsValue({ decidedOtMins: 0 });
  }, [isModalVisible, otBlocked, form]);
  
  // Quick Actions (Approve/Reject Modal)
  const [isQuickActionModalVisible, setIsQuickActionModalVisible] = useState(false);
  const [quickActionLoading, setQuickActionLoading] = useState(false);
  const [quickActionType, setQuickActionType] = useState<"APPROVE" | "REJECT">("APPROVE");
  const [quickActionIds, setQuickActionIds] = useState<number[]>([]);
  const [quickActionRecord, setQuickActionRecord] = useState<any>(null);
  const [quickActionRemarks, setQuickActionRemarks] = useState("");

  useEffect(() => {
    const fetchLookups = async () => {
      try {
        const [branchesRes, deptsRes, divsRes, catsRes, shiftsRes] = await Promise.allSettled([
          superAdmin.getActiveBranches(),
          superAdmin.getCommonLookups("DEPT"),
          superAdmin.getCommonLookups("DIV"),
          superAdmin.getAllCategories(),
          superAdmin.getShifts(),
        ]);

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
            parentId: item.parentLookupId ?? item.parentId ?? item.divisionId ?? item.divId ?? item.parentLookup?.lookupId,
          })).filter((item: any) => item.id != null && item.name != null);
        };

        if (branchesRes.status === "fulfilled") {
          const rawBranches = extractApiData(branchesRes.value);
          setBranches(rawBranches.map((b: any) => ({ id: b.branchId || b.id, name: b.branchName || b.name })));
        }
        if (deptsRes.status === "fulfilled") {
          setDepartments(processLookup(deptsRes.value));
        }
        if (divsRes.status === "fulfilled") {
          setDivisions(processLookup(divsRes.value));
        }
        if (catsRes.status === "fulfilled") {
          const rawCats = extractApiData(catsRes.value);
          setCategories(rawCats.map((c: any) => ({ id: c.id, name: c.categoryName })));
        }
        if (shiftsRes.status === "fulfilled") {
          const rawShifts = extractApiData(shiftsRes.value);
          const parsedShifts = rawShifts.map((s: any) => ({
            id: s.shiftId || s.id,
            name: s.shiftName || s.name || s.shiftCode,
          })).filter((s: any) => Boolean(s.name));
          setShifts(parsedShifts);
        }
      } catch (error) {
        console.error("Failed to fetch lookups", error);
      }
    };
    fetchLookups();
  }, []);



  const shiftOptions = useMemo(() => {
    const shiftSet = new Set<string>();
    shifts.forEach((s) => {
      if (s.name) shiftSet.add(s.name);
    });
    records.forEach((r) => {
      if (r.shiftName) shiftSet.add(r.shiftName);
    });
    return Array.from(shiftSet).map((s) => ({ label: s, value: s }));
  }, [shifts, records]);

  const fetchRecords = useCallback(async () => {
    // The ranking tab loads itself; a refresh or Apply just asks it to reload with the current filters.
    if (activeTab === "RANKING") {
      setRankingReloadKey((k) => k + 1);
      return;
    }
    setLoading(true);
    try {
      const { startDate, endDate } = getDateRange(viewMode, selectedDate, dateRange);
      const params: any = { startDate, endDate };
      if (selectedBranch) params.branchId = selectedBranch;
      if (selectedDivision) params.divisionId = selectedDivision;
      if (selectedDepartment) params.departmentId = selectedDepartment;
      if (selectedCategory) params.categoryId = selectedCategory;
      if (searchTerm) params.search = searchTerm;
      
      let data = [];
      if (activeTab === "PENDING") {
        const res = await attendanceService.getPendingDecideRecords(params);
        data = res?.data?.content || res?.data || res || [];
      } else {
        const res = await attendanceService.getDecideHistory({ ...params, page: currentPage, size: pageSize });
        data = res?.data?.content || res?.data || res || [];
        setHistoryTotal(res?.data?.totalElements ?? 0);
      }
      
      data = Array.isArray(data) ? data : [];
      let fetchedData = data.map((r: any) => ({ ...r, key: r.decideId }));
      
      // We don't filter history records on the frontend since the history API
      // endpoint already returns only the decided records.
      setRecords(fetchedData);
      setSelectedRowKeys([]);
    } catch (err: any) {
      toastService.error(err || "Failed to fetch decide records.");
    } finally {
      setLoading(false);
    }
  }, [viewMode, selectedDate, dateRange, activeTab, selectedBranch, selectedDivision, selectedDepartment, selectedCategory, searchTerm, currentPage, pageSize]);

  useEffect(() => {
    // The ranking tab loads itself when it mounts; the history reloads with its page (below).
    if (activeTab === "PENDING") fetchRecords();
  }, [activeTab]);

  useEffect(() => {
    if (activeTab === "HISTORY") fetchRecords();
  }, [activeTab, currentPage, pageSize]);

  // Apply / Enter: filters changed, so the history starts again from its first page.
  const applyFilters = () => {
    if (activeTab === "HISTORY" && currentPage !== 1) setCurrentPage(1);
    else fetchRecords();
  };

  const handleReset = () => {
    setViewMode("daily");
    setSelectedDate(dayjs().subtract(1, 'day'));
    setDateRange([dayjs().startOf("month"), dayjs().subtract(1, 'day')]);
    setSelectedBranch(null);
    setSelectedDivision(null);
    setSelectedDepartment(null);
    setSelectedCategory(null);
    setSelectedShift(null);
    setSelectedStatus(null);
    setSearchTerm("");
    setFilteredFlags([]);
    setSelectedRowKeys([]);
  };

  const getDatePicker = () => {
    switch (viewMode) {
      case "daily":
        return (
          <DatePicker
            value={selectedDate}
            onChange={(d) => setSelectedDate(d || dayjs())}
            allowClear={false}
            style={{ width: "100%" }}
          />
        );
      case "weekly":
        return (
          <DatePicker
            picker="week"
            value={selectedDate}
            onChange={(d) => setSelectedDate(d || dayjs())}
            allowClear={false}
            style={{ width: "100%" }}
          />
        );
      case "monthly":
        return (
          <DatePicker
            picker="month"
            value={selectedDate}
            onChange={(d) => setSelectedDate(d || dayjs())}
            allowClear={false}
            style={{ width: "100%" }}
          />
        );
      case "quarterly":
        return (
          <DatePicker
            picker="quarter"
            value={selectedDate}
            onChange={(d) => setSelectedDate(d || dayjs())}
            allowClear={false}
            style={{ width: "100%" }}
          />
        );
      case "custom":
        return (
          <RangePicker
            value={dateRange as any}
            onChange={(dates) => {
              if (dates && dates[0] && dates[1]) {
                setDateRange([dates[0], dates[1]]);
              }
            }}
            style={{ width: "100%" }}
          />
        );
    }
  };

  // Actions
  const handleApprove = async (id: number, remarks?: string) => {
    try {
      await attendanceService.approveDecideRecord(id, remarks);
      toastService.success("Record approved successfully");
      fetchRecords();
    } catch (err: any) {
      toastService.error(err || "Failed to approve record");
    }
  };

  const handleReject = async (id: number, remarks?: string) => {
    try {
      await attendanceService.rejectDecideRecord(id, remarks);
      toastService.success("Record rejected successfully");
      fetchRecords();
    } catch (err: any) {
      toastService.error(err || "Failed to reject record");
    }
  };

  // The table shows one row per employee-day; the rows underneath it are one per flag. Actions on a
  // day act on all of that day's flags.
  const selectedGroups = () => displayedRecords.filter(g => selectedRowKeys.includes(g.key));
  const selectedDecideIds = () => selectedGroups().flatMap(g => g.actionIds as number[]);

  const handleBulkApprove = async () => {
    if (!selectedRowKeys.length) return;

    // Prevent bulk approving missing punch records
    const brokenSelected = selectedGroups().filter(g => g.hasMissedPunch);
    if (brokenSelected.length > 0) {
      toastService.error(`Cannot bulk approve ${brokenSelected.length} day(s) with missing punches. Please edit them individually.`);
      return;
    }

    const unconfirmed = selectedGroups().filter(g => g.decision === "PENDING" && isSplitDay(g));
    if (unconfirmed.length > 0) {
      toastService.error(`Cannot bulk approve ${unconfirmed.length} day(s) with more than one stint. Please open them and confirm the stints.`);
      return;
    }

    try {
      await attendanceService.bulkApproveDecide({ decideIds: selectedDecideIds() });
      toastService.success(`Bulk approved ${selectedRowKeys.length} day(s)`);
      fetchRecords();
    } catch (err: any) {
      toastService.error(err || "Failed to bulk approve");
    }
  };

  const handleBulkReject = async () => {
    if (!selectedRowKeys.length) return;
    try {
      await attendanceService.bulkRejectDecide({ decideIds: selectedDecideIds() });
      toastService.success(`Bulk rejected ${selectedRowKeys.length} day(s)`);
      fetchRecords();
    } catch (err: any) {
      toastService.error(err || "Failed to bulk reject");
    }
  };

  const handleRevert = async (ids: number[]) => {
    try {
      for (const id of ids) {
        await attendanceService.revertDecideRecord(id);
      }
      toastService.success("Record reverted to pending successfully");
      fetchRecords();
    } catch (err: any) {
      toastService.error(err || "Failed to revert record");
    }
  };

  // Edit Modal Handlers
  const openEditModal = (record: any, mode: "EDIT" | "APPROVE" = "EDIT") => {
    setEditingRecord(record);
    ensureHolidays(record.branchId, record.attendDate);
    setModalMode(mode);
    setSettledWorkMins(null);
    // Pre-fill with previously decided values if record was already EDITED,
    // otherwise fall back to the original values
    const inTime = record.decision === "PENDING" ? record.originalInTime : (record.decidedInTime || record.originalInTime);
    const outTime = record.decidedOutTime || record.originalOutTime;
    // ANOMALY is not a status a reviewer can pick: leave it blank until the punches decide it.
    const storedStatus = record.decidedStatus || record.originalStatus || "PRESENT";
    const derivedStatus = deriveStatusFromPunches(
      inTime ? dayjs(inTime, "HH:mm:ss") : null,
      outTime ? dayjs(outTime, "HH:mm:ss") : null,
      record,
    );
    const savedStints = record.decision !== "PENDING" && record.decidedStints?.length > 0;
    const byStint = !!record.stintCorrection && (savedStints || isSplitDay(record));
    const rows = byStint ? stintRows(record) : null;
    setStints(rows);
    // Worked-day statuses follow the ticked stints; leave and the like stay as recorded.
    const followsStints = rows && record.decision === "PENDING"
      && ["ANOMALY", "HALF_DAY_LEAVE", ...WORKED_STATUSES, ...CALENDAR_DAY_STATUSES].includes(storedStatus);
    const status = followsStints ? (deriveStatusFromStints(rows, record) || undefined)
      : storedStatus === "ANOMALY" || storedStatus === "HALF_DAY_LEAVE"
      ? (derivedStatus || undefined)
      : storedStatus;
    const otMins = overtimeNotApplicable(record, status)
      ? 0
      : record.decidedOtMins !== null && record.decidedOtMins !== undefined
        ? record.decidedOtMins
        : byStint ? null : (record.originalOtMins || 0);
    form.setFieldsValue({
      decidedInTime: inTime ? dayjs(inTime, "HH:mm:ss") : null,
      decidedOutTime: outTime ? dayjs(outTime, "HH:mm:ss") : null,
      decidedOtMins: otMins,
      decidedStatus: status,
      adminRemarks: record.adminRemarks || "",
    });
    setIsModalVisible(true);
  };

  const onStintsChanged = (rows: StintRow[]) => {
    setStints(rows);
    form.setFieldsValue({ decidedStatus: deriveStatusFromStints(rows, editingRecord) || undefined });
  };

  // An ordinary day with a stint the machine missed: carry its times over and leave room for another.
  const splitIntoStints = () => {
    const rows = stintRows({ sessions: editingRecord.sessions, decision: "PENDING" });
    const day = dayjs(editingRecord.attendDate);
    const onDay = (t: any) => (t ? day.hour(t.hour()).minute(t.minute()).second(0) : null);
    const inTime = onDay(form.getFieldValue("decidedInTime"));
    let outTime = onDay(form.getFieldValue("decidedOutTime"));
    if (inTime && outTime && !outTime.isAfter(inTime)) outTime = outTime.add(1, "day");
    // Keep the punches' own dates unless HR has already changed the times.
    const same = (a: any, b: any) => (a?.format("HH:mm") ?? "") === (b?.format("HH:mm") ?? "");
    if (!rows.length || !same(rows[0].inTime, inTime) || !same(rows[0].outTime, outTime)) {
      rows[0] = { inTime, outTime, counted: true };
    }
    form.setFieldsValue({ decidedOtMins: null });
    onStintsChanged([...rows, { inTime: null, outTime: null, counted: true }]);
  };

  // The status follows the punches: once both are filled it is worked out from the hours against
  // the shift. The reviewer can still pick a different status afterwards.
  const onPunchChanged = () => {
    setSettledWorkMins(null); // figures taken from the panel belonged to the old times
    const derived = deriveStatusFromPunches(
      form.getFieldValue("decidedInTime"),
      form.getFieldValue("decidedOutTime"),
      editingRecord,
    );
    const current = form.getFieldValue("decidedStatus");
    if (derived) form.setFieldsValue({ decidedStatus: derived });
    // Overtime follows the punches too, by the server's rule: time worked after the break beyond
    // the shift's expected minutes, counted only from 60 minutes up. Seconds play no part.
    const inT = form.getFieldValue("decidedInTime");
    const outT = form.getFieldValue("decidedOutTime");
    if (inT && outT && !otBlocked) {
      let span = outT.hour() * 60 + outT.minute() - (inT.hour() * 60 + inT.minute());
      if (span < 0) span += 24 * 60;
      const worked = Math.max(0, span - (editingRecord?.breakMins || 0));
      const expected = editingRecord?.expectedWorkMins || 0;
      // A full day earns what lies past the shift; a half day earns what lies past half of it.
      const line = derived === "PRESENT" ? expected : derived === "HALF_DAY" ? Math.floor(expected / 2) : 0;
      const over = line > 0 && worked > line ? worked - line : 0;
      form.setFieldsValue({ decidedOtMins: over >= 60 ? over : 0 });
    }
    if (derived) { /* status already set above */ }
    else if (current && WORKED_STATUSES.includes(current)) form.setFieldsValue({ decidedStatus: undefined });
    form.validateFields(["decidedInTime", "decidedOutTime"]).catch(() => undefined);
  };

  const submitEdit = async (openNext = false) => {
    try {
      const values = await form.validateFields();
      if (!values.decidedStatus || values.decidedStatus === "ANOMALY") {
        toastService.error("Status is still ANOMALY. Choose a status before saving.");
        return;
      }
      const problem = stints ? stintProblem(stints, WORKED_STATUSES.includes(values.decidedStatus)) : null;
      if (problem) {
        toastService.error(problem);
        return;
      }
      setModalLoading(true);
      const payload = {
        ...(stints
          ? { decidedStints: toWireStints(stints) }
          : {
              decidedInTime: values.decidedInTime ? values.decidedInTime.format("HH:mm:ss") : null,
              decidedOutTime: values.decidedOutTime ? values.decidedOutTime.format("HH:mm:ss") : null,
            }),
        decidedOtMins: stints ? values.decidedOtMins ?? 0 : values.decidedOtMins,
        decidedStatus: values.decidedStatus,
        adminRemarks: values.adminRemarks,
        ...(settledWorkMins !== null ? { decidedWorkMins: settledWorkMins } : {}),
      };
      
      // One edit for the whole day: every open flag on it gets the same decided values.
      const ids: number[] = editingRecord.actionIds || [editingRecord.decideId];
      for (const id of ids) {
        await attendanceService.editDecideRecord(id, payload);
      }

      if (modalMode === "APPROVE") {
        for (const id of ids) {
          await attendanceService.approveDecideRecord(id, values.adminRemarks);
        }
        toastService.success("Record approved. Any OT is now awaiting sign-off in Overtime Approvals.");
      } else {
        toastService.success("Edit saved. An admin can now review and approve the record.");
      }
      
      // Approve & next: carry straight on to the following open day in the list, so reviewing a
      // long list is one click per employee instead of close, find, open.
      const idx = displayedRecords.findIndex((g) => g.key === editingRecord.key);
      const next = openNext && modalMode === "APPROVE"
        ? displayedRecords.slice(idx + 1).find((g) => g.decision === "PENDING" || g.decision === "EDITED")
        : null;
      if (next) {
        openEditModal(next, "APPROVE");
      } else {
        setIsModalVisible(false);
        if (openNext) toastService.info("No more records to review.");
      }
      fetchRecords();
    } catch (err: any) {
      if (err.errorFields) return; // validation error
      toastService.error(err || "Failed to edit record");
    } finally {
      setModalLoading(false);
    }
  };

  const openBulkEditModal = () => {
    if (!selectedRowKeys.length) return;
    bulkForm.resetFields();
    selectedGroups().forEach((g) => ensureHolidays(g.branchId, g.attendDate));
    setIsBulkEditModalVisible(true);
  };

  const submitBulkEdit = async () => {
    try {
      const values = await bulkForm.validateFields();
      const payload = {
        decideIds: selectedDecideIds(),
        decidedOtMins: values.decidedOtMins,
        decidedStatus: values.decidedStatus,
        adminRemarks: values.adminRemarks,
      };
      
      await attendanceService.bulkEditDecide(payload);
      toastService.success(`Bulk edited ${selectedRowKeys.length} day(s) successfully`);
      setIsBulkEditModalVisible(false);
      fetchRecords();
    } catch (err: any) {
      if (err.errorFields) return;
      toastService.error(err || "Failed to bulk edit records");
    }
  };

  const openQuickAction = (type: "APPROVE" | "REJECT", group: any) => {
    const effectiveStatus = group.decision === "EDITED" ? group.decidedStatus : group.originalStatus;
    if (type === "APPROVE" && effectiveStatus === "ANOMALY") {
      toastService.error("Status is still ANOMALY. Use Review & Approve to enter the punches and set the status first.");
      return;
    }
    setQuickActionType(type);
    setQuickActionIds(group.actionIds);
    setQuickActionRecord(group);
    setQuickActionRemarks("");
    setIsQuickActionModalVisible(true);
  };

  const submitQuickAction = async () => {
    if (!quickActionIds.length) return;
    setQuickActionLoading(true);
    try {
      if (quickActionType === "APPROVE") {
        for (const id of quickActionIds) {
          await attendanceService.approveDecideRecord(id, quickActionRemarks);
        }
        toastService.success("Record approved successfully");
      } else {
        for (const id of quickActionIds) {
          await attendanceService.rejectDecideRecord(id, quickActionRemarks);
        }
        toastService.success("Record rejected successfully");
      }
      setIsQuickActionModalVisible(false);
      fetchRecords();
    } catch (err: any) {
      toastService.error(err || `Failed to ${quickActionType.toLowerCase()} record`);
    } finally {
      setQuickActionLoading(false);
    }
  };

  // Helpers
  const getFlagColor = (flag: string | undefined | null) => {
    if (!flag) return "default";
    if (flag === "SPLIT_SESSIONS") return "cyan";
    if (flag.includes("OT")) return "purple";
    if (flag.includes("MISSED")) return "volcano";
    if (flag === "ANOMALY") return "purple";
    if (flag.includes("LATE") || flag.includes("EARLY") || flag.includes("UNMATCHED") || flag.includes("LEAVE")) return "orange";
    if (flag.includes("HOLIDAY") || flag.includes("WEEKOFF")) return "geekblue";
    return "default";
  };

  const getFlagLabel = (flag: string | undefined | null) => {
    if (!flag) return "—";
    const map: Record<string, string> = {
      MISSED_IN: "Missed In",
      MISSED_OUT: "Missed Out",
      LATE_IN: "Late In",
      EARLY_OUT: "Early Out",
      OT_ABOVE_THRESHOLD: "OT Above Threshold",
      SPLIT_SESSIONS: "Split Work Sessions",
      HOLIDAY_PUNCH: "Holiday Punch",
      WEEKOFF_PUNCH: "Weekoff Punch",
      ANOMALY: "Anomaly",
      INSUFFICIENT_HOURS: "Insufficient Hours",
      SHORT_MIDDAY_EXIT: "Left Mid-day, Short",
      UNMATCHED_PUNCH: "Unmatched Punch",
      WORKED_ON_LEAVE: "Worked On Leave",
      WORKED_ON_HOLIDAY: "Worked On Holiday",
      WORKED_ON_WEEKOFF: "Worked On Weekoff",
    };
    return map[flag] || flag.replace(/_/g, " ");
  };

  const FLAG_FILTER_OPTIONS = [
    { text: "Missed In", value: "MISSED_IN" },
    { text: "Missed Out", value: "MISSED_OUT" },
    { text: "Late In", value: "LATE_IN" },
    { text: "Early Out", value: "EARLY_OUT" },
    { text: "OT Above Threshold", value: "OT_ABOVE_THRESHOLD" },
    { text: "Split Work Sessions", value: "SPLIT_SESSIONS" },
    { text: "Holiday Punch", value: "HOLIDAY_PUNCH" },
    { text: "Weekoff Punch", value: "WEEKOFF_PUNCH" },
    { text: "Anomaly", value: "ANOMALY" },
    { text: "Insufficient Hours", value: "INSUFFICIENT_HOURS" },
    { text: "Left Mid-day, Short", value: "SHORT_MIDDAY_EXIT" },
    { text: "Unmatched Punch", value: "UNMATCHED_PUNCH" },
    { text: "Worked On Leave", value: "WORKED_ON_LEAVE" },
    { text: "Worked On Holiday", value: "WORKED_ON_HOLIDAY" },
    { text: "Worked On Weekoff", value: "WORKED_ON_WEEKOFF" },
  ];

  const getDecisionColor = (decision: string | undefined | null) => {
    if (!decision) return "default";
    switch (decision) {
      case "EDITED": return "blue";
      case "PENDING": return "gold";
      case "APPROVED": return "green";
      case "REJECTED": return "red";
      default: return "default";
    }
  };

  const columns = [
    {
      title: "Employee",
      key: "employee",
      render: (_: any, r: any) => (
        <>
          <div style={{ fontWeight: 500 }}>{r.empName}</div>
          <div style={{ fontSize: "12px", color: "#888" }}>{r.empNo}</div>
        </>
      ),
    },
    {
      title: "Date",
      dataIndex: "attendDate",
      key: "attendDate",
      render: (text: string) => dayjs(text).format("DD MMM YYYY"),
    },
    {
      title: (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <div>Flag</div>
          {filteredFlags.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
              {filteredFlags.map((f) => (
                <Tag
                  key={f}
                  color={getFlagColor(f)}
                  style={{ margin: 0, fontSize: 9, padding: '0 4px', lineHeight: '14px', border: 'none' }}
                >
                  {getFlagLabel(f)}
                </Tag>
              ))}
            </div>
          )}
        </div>
      ),
      dataIndex: "flagType",
      key: "flagType",
      width: 170,
      filteredValue: filteredFlags.length > 0 ? filteredFlags : null,
      filterDropdown: ({ setSelectedKeys, selectedKeys, confirm, clearFilters }: any) => (
        <div style={{ padding: 12, minWidth: 210 }}>
          <Checkbox.Group
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
              maxHeight: 280,
              overflowY: 'auto',
              overflowX: 'hidden',
              paddingRight: 8,
            }}
            value={selectedKeys}
            onChange={(list) => {
              setSelectedKeys(list);
            }}
          >
            {FLAG_FILTER_OPTIONS.map((opt) => (
              <Checkbox
                key={opt.value}
                value={opt.value}
                style={{ marginInlineStart: 0 }}
              >
                {opt.text}
              </Checkbox>
            ))}
          </Checkbox.Group>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              borderTop: '1px solid #f0f0f0',
              paddingTop: 10,
              marginTop: 10,
            }}
          >
            <Button
              type="link"
              size="small"
              onClick={() => {
                if (clearFilters) clearFilters();
                setFilteredFlags([]);
                confirm();
              }}
              style={{ padding: 0 }}
            >
              Reset
            </Button>
            <Button
              type="primary"
              size="small"
              onClick={() => {
                setFilteredFlags((selectedKeys as string[]) || []);
                confirm();
              }}
            >
              OK
            </Button>
          </div>
        </div>
      ),
      onFilter: (value: any, record: any) => {
        return (record.flagTypes as string[]).includes(value);
      },
      render: (_: string, r: any) => (
        <Space size={[4, 4]} wrap>
          {(r.flagTypes as string[]).map((f) => (
            <Tag key={f} color={getFlagColor(f)} className="flag-tag" style={{ margin: 0 }}>
              {getFlagLabel(f)}
            </Tag>
          ))}
        </Space>
      ),
    },
    {
      title: "Times (In / Out)",
      key: "times",
      render: (_: any, r: any) => {
        const inTime = r.decision === "PENDING" ? r.originalInTime : r.decidedInTime || r.originalInTime;
        const outTime = r.decision === "PENDING" ? r.originalOutTime : r.decidedOutTime || r.originalOutTime;
        
        const settled = r.decision !== "PENDING" && r.decidedStints?.length > 0;
        const stints: any[] = settled ? shownStints(r.decidedStints) : r.sessions || [];
        return (
          <>
            <div>IN: {formatWireTime(inTime)}</div>
            <div>OUT: {formatWireTime(outTime)}</div>
            {stints.length > 1 && (
              <Tooltip
                title={
                  <>
                    {stints.map((s: any, i: number) => (
                      <div key={i}>
                        {s.inTime ? dayjs(s.inTime).format("DD MMM hh:mm A") : "No punch-in"} →{" "}
                        {s.outTime ? dayjs(s.outTime).format("DD MMM hh:mm A") : "No punch-out"}
                      </div>
                    ))}
                    {!settled && <div>At work {formatMins(r.workedMins)} of {formatMins(r.spanMins)}</div>}
                  </>
                }
              >
                <Tag color="cyan" style={{ marginTop: 4 }}>{stints.length} stints</Tag>
              </Tooltip>
            )}
          </>
        );
      },
    },
    {
      title: "OT Mins",
      key: "otMins",
      render: (_: any, r: any) => {
        const ot = r.decision === "PENDING" ? r.originalOtMins : (r.decidedOtMins !== null ? r.decidedOtMins : r.originalOtMins);
        return (
          <span style={{ color: ot >= 60 ? "#d4380d" : "inherit", fontWeight: ot >= 60 ? "bold" : "normal" }}>
            {ot || 0}
          </span>
        );
      }
    },
    {
      // Approving a correction does not make its OT payable — it raises the minutes into Overtime
      // Approvals. Without this column an admin has no way to tell that the OT they signed off is
      // still sitting in someone else's queue.
      title: "OT Approval",
      key: "otApproval",
      render: (_: any, r: any) => {
        const status: string | null = r.otApprovalStatus || null;
        if (!status) {
          const ot = r.decision === "PENDING" ? r.originalOtMins : (r.decidedOtMins ?? r.originalOtMins);
          return ot > 0 && r.decision === "PENDING" && !isSplitDay(r)
            ? <Tooltip title="Approving this correction will send the OT to Overtime Approvals"><Tag>NOT RAISED</Tag></Tooltip>
            : <span style={{ color: "#bfbfbf" }}>—</span>;
        }
        const colors: Record<string, string> = {
          PENDING: "gold",
          APPROVED: "green",
          REJECTED: "red",
          WITHDRAWN: "default",
        };
        const tips: Record<string, string> = {
          PENDING: "Waiting in Overtime Approvals — these minutes are not payable yet",
          APPROVED: `Approved in Overtime Approvals — ${r.otApprovedMins || 0} min(s) now on the register`,
          REJECTED: "Rejected in Overtime Approvals — not payable",
          WITHDRAWN: "Withdrawn — the correction removed or reverted this OT",
        };
        return (
          <Tooltip title={tips[status] || status}>
            <Tag color={colors[status] || "default"}>{status}</Tag>
          </Tooltip>
        );
      },
    },
    {
      title: "Shift",
      dataIndex: "shiftName",
      key: "shiftName",
      render: (text: string) => text || "—",
    },
    {
      title: "Decision",
      dataIndex: "decision",
      key: "decision",
      render: (text: string) => (
        <Tag color={getDecisionColor(text)} className="decision-tag">{text}</Tag>
      ),
    },
    {
      title: "Actions",
      key: "actions",
      render: (_: any, r: any) => {
        // Fully decided (APPROVED/REJECTED) — show Decided label + Revert
        if (r.decision !== "PENDING" && r.decision !== "EDITED") {
          return (
            <Space size="small" className="action-buttons">
              <Tooltip title={r.adminRemarks || "No remarks"}>
                <Tag color={getDecisionColor(r.decision)}>{r.decision}</Tag>
              </Tooltip>
              {canApprove && (
                <Tooltip title="Revert decision back to pending">
                  <Button
                    type="text"
                    size="small"
                    icon={<UndoOutlined />}
                    onClick={() => {
                      Modal.confirm({
                        title: "Revert this decision?",
                        content: "This will move the record back to PENDING. If the record was approved with edited values, the original punch times will be restored on the register.",
                        okText: "Revert",
                        okType: "danger",
                        onOk: () => handleRevert(r.allIds),
                      });
                    }}
                  >
                    Revert
                  </Button>
                </Tooltip>
              )}
            </Space>
          );
        }
        // PENDING or EDITED — show Edit / Approve / Reject
                const isEdited = r.decision === "EDITED";
        return (
          <Space size="small" align="center" className="action-buttons">
            {canEdit && (
              <Tooltip title={isEdited ? "Re-Edit" : "Edit"}>
                <Button
                  type="text"
                  size="small"
                  icon={<EditOutlined style={{ color: "#1890ff", fontSize: 16 }} />}
                  onClick={() => openEditModal(r, "EDIT")}
                />
              </Tooltip>
            )}
            {canApprove && (
              <>
                <Button
                  className="btn-approve"
                  size="small"
                  icon={<CheckOutlined />}
                  onClick={() => openEditModal(r, "APPROVE")}
                >
                  Approve
                </Button>
                <Button
                  className="btn-reject"
                  size="small"
                  icon={<CloseOutlined />}
                  onClick={() => openQuickAction("REJECT", r)}
                >
                  Reject
                </Button>
              </>
            )}
          </Space>
        );
      },
    },
  ];

  // Apply the shift filter once and share it between the table and the stats cards
  // so they are always in sync (#10 shift filter consistency, #15 stats sync)
  const groupedRecords = useMemo(() => {
    const priority = ["OT_ABOVE_THRESHOLD", "SPLIT_SESSIONS"];
    const rank = (f: string) => { const i = priority.indexOf(f); return i === -1 ? priority.length : i; };
    const byDay = new Map<string, any[]>();
    records.forEach((r) => {
      const k = `${r.empNo}|${r.attendDate}`;
      const list = byDay.get(k);
      if (list) list.push(r); else byDay.set(k, [r]);
    });
    return Array.from(byDay.entries()).map(([k, rows]) => {
      const sorted = [...rows].sort((a, b) => rank(a.flagType) - rank(b.flagType));
      const lead = sorted[0];
      const open = sorted.filter((x) => x.decision === "PENDING" || x.decision === "EDITED");
      return {
        ...lead,
        key: k,
        decision: open.some((x) => x.decision === "EDITED") ? "EDITED" : lead.decision,
        flagTypes: sorted.map((x) => x.flagType as string),
        hasMissedPunch: sorted.some((x) => x.flagType && x.flagType.includes("MISSED")),
        allIds: sorted.map((x) => x.decideId as number),
        actionIds: open.map((x) => x.decideId as number),
      };
    });
  }, [records]);

  const displayedRecords = useMemo(() => {
    let result = groupedRecords;
    if (selectedShift) {
      const targetShift = selectedShift.trim().toLowerCase();
      result = result.filter(r => 
        r.shiftName && r.shiftName.trim().toLowerCase() === targetShift
      );
    }
    if (selectedStatus) {
      result = result.filter(r => (r.flagTypes as string[]).includes(selectedStatus));
    }
    return result;
  }, [groupedRecords, selectedShift, selectedStatus]);

  // Stats derived from displayed (filtered) records, not raw records
  useEffect(() => {
    if (activeTab === "PENDING") {
      setPendingTotal(displayedRecords.length);
    }
  }, [activeTab, displayedRecords.length]);

  const pendingCount = activeTab === "PENDING" ? displayedRecords.length : pendingTotal;
  const otCount = displayedRecords.filter(r => (r.originalOtMins || 0) >= 60).length;
  const anomalyCount = displayedRecords.filter(r => r.hasMissedPunch).length;


  // Where a filter has only one choice, pick it (no extra requests).
  useAutoSelectSingleState([
    { value: selectedBranch, options: branches.map((b: any) => ({ value: b.id })), set: setSelectedBranch },
    { value: selectedDivision, options: divisions.map((d: any) => ({ value: d.id })), set: setSelectedDivision },
    { value: selectedDepartment, options: departments.map((d: any) => ({ value: d.id })), set: setSelectedDepartment },
    { value: selectedCategory, options: categories.map((c: any) => ({ value: c.id })), set: setSelectedCategory },
  ]);

  return (
    <div className="decide-container">
      <Row className="decide-header-row" align="middle" justify="space-between" gutter={[16, 16]}>
        <Col xs={24}>
          {isMobile ? (
            <Flex vertical gap="middle">
              <Flex justify="space-between" align="center">
                <span
                  onClick={() => navigate(-1)}
                  style={{ cursor: "pointer", color: "black", display: "flex", alignItems: "center", gap: "8px", fontSize: "16px", fontWeight: 500 }}
                >
                  <ArrowLeftOutlined /> Back
                </span>
                <Button icon={<SyncOutlined />} onClick={fetchRecords} loading={loading} size="small">
                  Refresh
                </Button>
                {canApprove && (
                  <MissingCorrectionsCheck size="small" getRange={() => getDateRange(viewMode, selectedDate, dateRange)} onFixed={fetchRecords} />
                )}
              </Flex>
              <div>
                <Title level={3} style={{ margin: 0 }}>Attendance Correction</Title>
                <Breadcrumb
                  style={{ marginTop: 4 }}
                  items={[
                    { title: <HomeOutlined />, onClick: () => navigate("/") },
                    { title: "Attendance", onClick: () => navigate("/attendance") },
                    { title: "Attendance Correction" },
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
                  <Title level={2} style={{ margin: 0 }}>Attendance Correction</Title>
                  <Breadcrumb
                    style={{ marginTop: 4 }}
                    items={[
                      { title: <HomeOutlined />, onClick: () => navigate("/") },
                      { title: "Attendance", onClick: () => navigate("/attendance") },
                      { title: "Attendance Correction" },
                    ]}
                  />
                </div>
              </Flex>
              <Space>
                {canApprove && (
                  <MissingCorrectionsCheck getRange={() => getDateRange(viewMode, selectedDate, dateRange)} onFixed={fetchRecords} />
                )}
                <Button icon={<SyncOutlined />} onClick={fetchRecords} loading={loading}>
                  Refresh
                </Button>
              </Space>
            </Flex>
          )}
        </Col>
      </Row>

      <Row gutter={16} style={{ marginBottom: 24 }}>
        <Col span={8}>
          <Card className="stats-card">
            <Statistic title="Pending Reviews" value={pendingCount} prefix={<ClockCircleOutlined />} />
          </Card>
        </Col>
        <Col span={8}>
          <Card className="stats-card">
            <Statistic title="OT Flags (≥60m)" value={otCount} valueStyle={{ color: '#cf1322' }} prefix={<WarningOutlined />} />
          </Card>
        </Col>
        <Col span={8}>
          <Card className="stats-card">
            <Statistic title="Missed Punches" value={anomalyCount} valueStyle={{ color: '#d48806' }} />
          </Card>
        </Col>
      </Row>

      <Card className="filter-card">
        <div
          className="filter-container"
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              fetchRecords();
            }
          }}
        >
          <div className="filter-item-120">
            <div className="filter-label">View Mode</div>
            <Select
              value={viewMode}
              onChange={(value) => setViewMode(value)}
              className="w-100 h-32"
              options={[
                { value: "daily", label: "Daily" },
                { value: "weekly", label: "Weekly" },
                { value: "monthly", label: "Monthly" },
                { value: "quarterly", label: "3 Months" },
                { value: "custom", label: "Custom" },
              ]}
            />
          </div>
          <div className="filter-item-220">
            <div className="filter-label">Select Period</div>
            {getDatePicker()}
          </div>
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
                setSelectedDepartment(null);
              }}
              options={divisions.map((d) => ({ label: d.name, value: d.id }))}
            />
          </div>
          <div className="filter-item-160">
            <div className="filter-label">Department</div>
            <Select
              placeholder="All Departments"
              allowClear
              showSearch
              optionFilterProp="label"
              className="w-100"
              value={selectedDepartment}
              onChange={(v) => setSelectedDepartment(v ?? null)}
              options={departments.map((d) => ({ label: d.name, value: d.id }))}
            />
          </div>
          <div className="filter-item-140">
            <div className="filter-label">Shift</div>
            <Select
              placeholder="All Shifts"
              allowClear
              showSearch
              optionFilterProp="label"
              className="w-100"
              value={selectedShift}
              onChange={(v) => setSelectedShift(v ?? null)}
              options={shiftOptions}
            />
          </div>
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
          <div className="filter-item-220">
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 600, color: "#737791", letterSpacing: "0.5px" }}>SEARCH</div>
            <Input
              placeholder="Search by Emp No or Name..."
              prefix={<SearchOutlined style={{ color: "#bfbfbf", fontSize: 14 }} />}
              allowClear
              style={{ borderRadius: 8 }}
              className="w-100 h-32"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onPressEnter={applyFilters}
            />
          </div>
          <div className="filter-item-200">
            <div className="filter-label">Status</div>
            <Select
              placeholder="All Status"
              allowClear
              showSearch
              optionFilterProp="label"
              className="w-100"
              value={selectedStatus}
              onChange={(v) => setSelectedStatus(v ?? null)}
              options={FLAG_FILTER_OPTIONS.map((f) => ({
                label: f.text,
                value: f.value,
              }))}
            />
          </div>
          <div className="filter-actions">
            <Button 
              type="primary" 
              icon={<SearchOutlined />} 
              className="h-32"
              onClick={applyFilters}
              loading={loading}
            >
              Apply
            </Button>
            <Button 
              icon={<ReloadOutlined />} 
              className="h-32"
              onClick={handleReset}
            >
              Reset
            </Button>
          </div>
        </div>
      </Card>

      <Card variant="borderless" className="table-card">
        <Tabs
          activeKey={activeTab}
          onChange={handleTabChange}
          tabBarExtraContent={
            activeTab === "PENDING" && selectedRowKeys.length > 0 && (
              <Space wrap align="center">
                {canEdit && <Button onClick={openBulkEditModal}>Bulk Edit Selected ({selectedRowKeys.length})</Button>}
                {canApprove && (
                  <Button className="btn-approve" onClick={handleBulkApprove}>
                    <CheckOutlined /> Approve Selected ({selectedRowKeys.length})
                  </Button>
                )}
                {canApprove && (
                  <Button className="btn-reject" onClick={handleBulkReject}>
                    <CloseOutlined /> Reject Selected ({selectedRowKeys.length})
                  </Button>
                )}
              </Space>
            )
          }
          items={[
            {
              key: "PENDING",
              label: `Pending (${pendingCount})`,
            },
            {
              key: "HISTORY",
              label: "Approval History",
            },
            {
              key: "RANKING",
              label: "Irregularity Ranking",
            },
          ]}
        />
        {activeTab === "RANKING" ? (
          <IrregularityRanking
            reloadKey={rankingReloadKey}
            fetchRanking={async () => {
              const { startDate, endDate } = getDateRange(viewMode, selectedDate, dateRange);
              const params: any = { startDate, endDate };
              if (selectedBranch) params.branchId = selectedBranch;
              if (selectedDivision) params.divisionId = selectedDivision;
              if (selectedDepartment) params.departmentId = selectedDepartment;
              if (selectedCategory) params.categoryId = selectedCategory;
              if (searchTerm) params.search = searchTerm;
              const res = await attendanceService.getIrregularityRanking(params);
              return res?.data || [];
            }}
            onViewCorrections={(empNo) => {
              setSearchTerm(empNo);
              handleTabChange("PENDING");
            }}
          />
        ) : (
        <Table
          rowSelection={activeTab === "PENDING" ? {
            selectedRowKeys,
            onChange: setSelectedRowKeys,
            getCheckboxProps: (record: any) => ({
              disabled: record.hasMissedPunch,
              name: record.empName,
            }),
          } : undefined}
          columns={columns}
          dataSource={displayedRecords}
          loading={loading}
          pagination={activeTab === "HISTORY" ? {
            // The server pages the history by employee-day; the table shows one page at a time.
            current: currentPage,
            pageSize: pageSize,
            total: historyTotal,
            showSizeChanger: true,
            pageSizeOptions: ["10", "20", "50", "100"],
            showTotal: (total) => `Total ${total} days`,
            onChange: (page, size) => {
              if (size !== pageSize) {
                setPageSize(size);
                setCurrentPage(1);
              } else {
                setCurrentPage(page);
              }
            },
          } : {
            current: currentPage,
            pageSize: pageSize,
            showSizeChanger: true,
            pageSizeOptions: ["10", "20", "50", "100"],
            showTotal: (total) => `Total ${total} records`,
            onChange: (page) => {
              setCurrentPage(page);
            },
            onShowSizeChange: (_, newSize) => {
              setPageSize(newSize);
              setCurrentPage(1);
              fetchRecords();
            },
          }}
          scroll={{ x: 1000 }}
          onChange={(paginationInfo, filters) => {
            if (filters.flagType) {
              setFilteredFlags(filters.flagType as string[]);
            } else {
              setFilteredFlags([]);
            }
          }}
        />
        )}
      </Card>

      {/* Edit / Approve Modal */}
      <Modal
        title={
          <span>
            {modalMode === "APPROVE" ? "Review & Approve Record" : (editingRecord?.decision === "EDITED" ? "Re-Edit Attendance" : "Edit Attendance")}
            {modalMode === "APPROVE" && editingRecord && (() => {
              const open = displayedRecords.filter((g) => g.decision === "PENDING" || g.decision === "EDITED");
              const pos = open.findIndex((g) => g.key === editingRecord.key);
              return pos >= 0 ? <span className="review-progress">{pos + 1} of {open.length} to review</span> : null;
            })()}
          </span>
        }
        open={isModalVisible}
        onCancel={() => setIsModalVisible(false)}
        width={680}
        centered
        footer={[
          <Button key="cancel" onClick={() => setIsModalVisible(false)} disabled={modalLoading}>Cancel</Button>,
          <Button key="ok" type={modalMode === "APPROVE" ? "default" : "primary"} loading={modalLoading} onClick={() => submitEdit(false)}>
            {modalMode === "APPROVE" ? "Approve" : "Save Edit"}
          </Button>,
          modalMode === "APPROVE" && (
            <Button key="next" type="primary" loading={modalLoading} onClick={() => submitEdit(true)}>
              Approve &amp; next
            </Button>
          ),
        ]}
      >
        <Spin spinning={modalLoading} tip="Processing...">
        {editingRecord && (
          <>
            <div className="review-employee">
              <div className="review-avatar">{(editingRecord.empName || "?").trim().charAt(0).toUpperCase()}</div>
              <div className="review-employee-main">
                <div className="review-employee-name">
                  {editingRecord.empName}
                  <span className="review-empno">{editingRecord.empNo}</span>
                </div>
                <div className="review-employee-meta">
                  {[editingRecord.departmentName, editingRecord.designationName, editingRecord.branchName]
                    .filter(Boolean)
                    .join("  ·  ") || "Department and designation not set"}
                </div>
              </div>
              <div className="review-date">
                <div className="review-date-day">{dayjs(editingRecord.attendDate).format("DD MMM YYYY")}</div>
                <div className="review-date-week">{dayjs(editingRecord.attendDate).format("dddd")}</div>
              </div>
            </div>

            <div className="review-facts">
              <div className="review-fact">
                <span className="review-fact-label">Shift{editingRecord.shiftName ? ` · ${editingRecord.shiftName}` : ""}</span>
                <span className="review-fact-value">
                  {editingRecord.shiftStartTime && editingRecord.shiftEndTime
                    ? `${formatWireTime(editingRecord.shiftStartTime)} – ${formatWireTime(editingRecord.shiftEndTime)}`
                    : "—"}
                </span>
              </div>
              <div className="review-fact">
                <span className="review-fact-label">Original in</span>
                <span className="review-fact-value">{formatWireTime(editingRecord.originalInTime, { fallback: "Missing" })}</span>
              </div>
              <div className="review-fact">
                <span className="review-fact-label">Original out</span>
                <span className="review-fact-value">{formatWireTime(editingRecord.originalOutTime, { fallback: "Missing" })}</span>
              </div>
              <div className="review-fact">
                <span className="review-fact-label">Original OT</span>
                <span className="review-fact-value">{editingRecord.originalOtMins || 0} mins</span>
              </div>
            </div>

            <div className="review-flags">
              {(editingRecord.flagTypes || [editingRecord.flagType]).map((f: string) => (
                <Tag key={f} color={getFlagColor(f)} style={{ marginInlineEnd: 6 }}>
                  {getFlagLabel(f)}
                </Tag>
              ))}
              {editingRecord.otApprovalStatus && (
                <Tag color={editingRecord.otApprovalStatus === "APPROVED" ? "green" : editingRecord.otApprovalStatus === "REJECTED" ? "red" : "gold"}>
                  OT {editingRecord.otApprovalStatus}
                  {editingRecord.otApprovalStatus === "APPROVED" ? ` · ${editingRecord.otApprovedMins || 0} mins on the register` : ""}
                </Tag>
              )}
            </div>

            {stints && (
              <StintEditor
                rows={stints}
                onChange={onStintsChanged}
                punches={editingRecord.sessions || []}
                attendDate={editingRecord.attendDate}
                breakMins={editingRecord.breakMins || 0}
                expectedMins={editingRecord.expectedWorkMins || 480}
                problem={stintsWrong}
              />
            )}

            {!stints && editingRecord.sessions && editingRecord.sessions.length > 1 && (
              <WorkSessionsPanel
                sessions={editingRecord.sessions}
                spanMins={editingRecord.spanMins}
                breakMins={editingRecord.breakMins}
                expectedWorkMins={editingRecord.expectedWorkMins}
                onApply={(workedMins, overtimeMins) => {
                  const ot = otBlocked ? 0 : overtimeMins;
                  setSettledWorkMins(workedMins);
                  form.setFieldsValue({ decidedOtMins: ot });
                  toastService.success(`Using ${formatMins(workedMins)} worked and ${ot} OT mins`);
                }}
              />
            )}

            <div className="review-note">
              <ClockCircleOutlined /> OT here is a claim, not a payable entry. It goes to{" "}
              <Text strong>Overtime Approvals</Text> and stays off the register until approved there.
            </div>

            <Form
              form={form}
              layout="vertical"
              onValuesChange={(changed) => {
                if ("decidedInTime" in changed || "decidedOutTime" in changed) onPunchChanged();
              }}
            >
              {!stints && (
              <>
              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item
                    name="decidedInTime"
                    label="New Punch In"
                    dependencies={["decidedStatus"]}
                    rules={[punchRule("Punch In")]}
                    extra={editingRecord.shiftStartTime && (
                      <a onClick={() => { form.setFieldsValue({ decidedInTime: dayjs(editingRecord.shiftStartTime, "HH:mm:ss") }); onPunchChanged(); }}>
                        Use shift start
                      </a>
                    )}
                  >
                    <TimePicker format="hh:mm A" use12Hours needConfirm={false} style={{ width: "100%" }} />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item
                    name="decidedOutTime"
                    label="New Punch Out"
                    dependencies={["decidedStatus"]}
                    rules={[punchRule("Punch Out")]}
                    extra={editingRecord.shiftEndTime && (
                      <a onClick={() => { form.setFieldsValue({ decidedOutTime: dayjs(editingRecord.shiftEndTime, "HH:mm:ss") }); onPunchChanged(); }}>
                        Use shift end
                      </a>
                    )}
                  >
                    <TimePicker format="hh:mm A" use12Hours needConfirm={false} style={{ width: "100%" }} />
                  </Form.Item>
                </Col>
              </Row>
              {editingRecord.stintCorrection && (
                <Button type="link" size="small" style={{ padding: 0, marginBottom: 12 }} onClick={splitIntoStints}>
                  Worked another stint this day? Add it
                </Button>
              )}
              </>
              )}
              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item
                    name="decidedOtMins"
                    label="OT Mins to claim (0 to remove)"
                    extra={otBlocked
                      ? overtimeNotApplicableText(editingRecord)
                      : "Sent to Overtime Approvals — not payable until approved there."}
                  >
                    <InputNumber min={0} style={{ width: "100%" }} disabled={otBlocked}
                                 placeholder={stints ? "Empty means no OT" : undefined} />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item
                    name="decidedStatus"
                    label="Status"
                    extra={stints
                      ? "One status for the day, suggested from the ticked stints; change it if needed."
                      : "Worked out from the punch in and out; change it only if needed."}
                    rules={[{ required: true, message: "Enter the punch in and out, or choose a status" }]}
                  >
                    <Select
                      placeholder="Set from punch times"
                      options={statusOptions(
                        isHoliday(editingRecord?.branchId, editingRecord?.attendDate),
                        form.getFieldValue("decidedStatus"),
                      )}
                    />
                  </Form.Item>
                </Col>
              </Row>
              <Form.Item name="adminRemarks" label="Admin Remarks">
                <TextArea rows={3} placeholder="Reason for edits..." />
              </Form.Item>
            </Form>
          </>
        )}
        </Spin>
      </Modal>

      {/* Quick Action Modal (Approve/Reject) */}
      <Modal
        title={quickActionType === "APPROVE" ? "Confirm Approval" : "Confirm Rejection"}
        open={isQuickActionModalVisible}
        onOk={submitQuickAction}
        onCancel={() => setIsQuickActionModalVisible(false)}
        okText={quickActionType === "APPROVE" ? "Approve" : "Reject"}
        okButtonProps={{ danger: quickActionType === "REJECT", loading: quickActionLoading }}
        cancelButtonProps={{ disabled: quickActionLoading }}
      >
        <p>
          Are you sure you want to {quickActionType.toLowerCase()} this record{quickActionIds.length > 1 ? ` (all ${quickActionIds.length} flags on this day)` : ""}?
          {quickActionType === "APPROVE"
            ? (quickActionRecord?.decision === "EDITED"
              ? " The edited punch times and status will be applied to the register."
              : " Original punch times and status will be kept.")
            : " It will be hidden from the register, and any OT on the day will not be paid."}
        </p>
        {quickActionType === "APPROVE" && (() => {
          const rec = quickActionRecord;
          const ot = rec ? (rec.decidedOtMins ?? rec.originalOtMins ?? 0) : 0;
          if (!ot) return null;
          if (overtimeNotApplicable(rec, rec.decidedStatus || rec.originalStatus)) {
            return (
              <p style={{ color: "#8c8c8c" }}>
                No overtime will be raised. {overtimeNotApplicableText(rec)}
              </p>
            );
          }
          return (
            <p style={{ color: "#8c8c8c" }}>
              The {ot} OT min(s) on this day will be raised in <Text strong>Overtime Approvals</Text> and
              stay off the register until an overtime approver signs them off.
            </p>
          );
        })()}
        <Input.TextArea
          rows={3}
          placeholder="Optional remarks..."
          value={quickActionRemarks}
          onChange={(e) => setQuickActionRemarks(e.target.value)}
        />
      </Modal>

      {/* Bulk Edit Modal */}
      <Modal
        title={`Bulk Edit ${selectedRowKeys.length} Day(s)`}
        open={isBulkEditModalVisible}
        onOk={submitBulkEdit}
        onCancel={() => setIsBulkEditModalVisible(false)}
        okText="Apply to All"
        width={500}
      >
        <p>Apply identical edits to all selected records. Leave fields empty if you do not want to override them.</p>
        <Form form={bulkForm} layout="vertical">
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="decidedOtMins"
                label="OT Mins to claim (0 to remove)"
                extra="Each record's OT is raised separately in Overtime Approvals."
              >
                <InputNumber min={0} style={{ width: "100%" }} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="decidedStatus" label="Status Override">
                <Select
                  allowClear
                  placeholder="Select to override"
                  options={statusOptions(
                    selectedGroups().length > 0 &&
                      selectedGroups().every((g) => isHoliday(g.branchId, g.attendDate)),
                  )}
                />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item name="adminRemarks" label="Admin Remarks">
            <TextArea rows={3} placeholder="Reason for bulk edits..." />
          </Form.Item>
        </Form>
      </Modal>

    </div>
  );
};

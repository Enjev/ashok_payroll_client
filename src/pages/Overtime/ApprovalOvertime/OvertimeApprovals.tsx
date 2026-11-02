import React, { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
    CheckOutlined,
    CloseOutlined,
    ReloadOutlined,
    ArrowLeftOutlined,
    HomeOutlined,
    ClockCircleOutlined,
    TableOutlined,
    AppstoreOutlined,
    SearchOutlined,
    DeleteOutlined,
} from "@ant-design/icons";
import {
    Button,
    Grid,
    Spin,
    Table,
    Tag,
    Typography,
    Modal,
    Input,
    Descriptions,
    Flex,
    Row,
    Col,
    Breadcrumb,
    Select,
    DatePicker,
    Tabs,
    Tooltip,
    Card,
    Avatar,
    Space,
    Switch,
    Popconfirm,
    Checkbox,
    Pagination,
} from "antd";
import dayjs, { Dayjs } from "dayjs";
import quarterOfYear from "dayjs/plugin/quarterOfYear";
import weekOfYear from "dayjs/plugin/weekOfYear";
import advancedFormat from "dayjs/plugin/advancedFormat";
import toastService from "../../../utils/toastService";
import { overtimeService, superAdmin, attendanceService } from "../../../services/api.services";
import { usePageTitle } from "../../../hooks/usePageTitle";
import { formatWireTime } from "../../../utils/timeFormat";
import "./OvertimeApprovals.css";

dayjs.extend(quarterOfYear);
dayjs.extend(weekOfYear);
dayjs.extend(advancedFormat);

const { Title } = Typography;
const { TextArea } = Input;
const { RangePicker } = DatePicker;
const { useBreakpoint } = Grid;

type ViewMode = "daily" | "weekly" | "monthly" | "quarterly" | "custom";

interface OvertimeApprovalRow {
    key: number | string;
    overtimeId: number;
    decideId?: number;
    /** Set when the attendance decision is already made and only the OT request is awaiting approval. */
    otRequestId?: number;
    empNo: string;
    empName: string;
    shift?: string;
    overtimeDate: string;
    otStartTime: string;
    otEndTime: string;
    otMinutes: number;
    otRateMultiplier: number;
    comments: string;
    reason: string;
    status: string;
    source: string;
    createdDateTime: string;
    branchId?: number;
    divisionId?: number;
    departmentId?: number;
    designationId?: number;
    salaryCategoryId?: number;
    gender?: string;
    accommodationId?: number;
    /** The attendance flag a decision row came from (OT_ABOVE_THRESHOLD, LATE_IN…). Not set on OT requests. */
    flagType?: string;
}

const normalizeShift = (shift?: string) => {
    const value = (shift || "").trim().toLowerCase();
    return value === "-" ? "" : value;
};

const isOtFlag = (flag?: string) => !!flag && /^OT[_ ]|OVERTIME/i.test(flag);

/**
 * One decision row per employee, day and shift. A day can carry several attendance flags (LATE_IN
 * beside OT_ABOVE_THRESHOLD) and each snapshots the same overtime, so listing every flag showed the
 * same minutes twice. The overtime flag is the one to act on; with no overtime flag the first stays.
 */
const collapseDecideRows = (rows: OvertimeApprovalRow[]): OvertimeApprovalRow[] => {
    const byDay = new Map<string, OvertimeApprovalRow>();
    for (const r of rows) {
        const key = `${r.empNo}|${dayjs(r.overtimeDate).format("YYYY-MM-DD")}|${normalizeShift(r.shift)}`;
        const kept = byDay.get(key);
        if (!kept || (!isOtFlag(kept.flagType) && isOtFlag(r.flagType))) byDay.set(key, r);
    }
    return Array.from(byDay.values());
};

/**
 * One row per employee, day and shift. A correction shows up twice: as the OT request and as the
 * attendance decision that raised it. The OT request is the item that can still be acted on, so it
 * wins; the decision row is kept only when no OT request exists for that employee-day-shift. A blank
 * shift on either side matches on employee and day alone.
 */
const mergeByEmployeeDayShift = (rows: OvertimeApprovalRow[]): OvertimeApprovalRow[] => {
    const dayKey = (r: OvertimeApprovalRow) => `${r.empNo}|${dayjs(r.overtimeDate).format("YYYY-MM-DD")}`;

    const requestsByDay = new Map<string, OvertimeApprovalRow[]>();
    for (const r of rows) {
        if (r.decideId) continue;
        const key = dayKey(r);
        requestsByDay.set(key, [...(requestsByDay.get(key) || []), r]);
    }

    const seenRequestIds = new Set<number>();
    return rows.filter((r) => {
        if (!r.decideId) return true;

        const covered = (requestsByDay.get(dayKey(r)) || []).some((o) => {
            const a = normalizeShift(o.shift);
            const b = normalizeShift(r.shift);
            return !a || !b || a === b;
        });
        if (covered) return false;

        // Several flags on one day point at the same OT request; show it once.
        if (r.otRequestId) {
            if (seenRequestIds.has(r.otRequestId)) return false;
            seenRequestIds.add(r.otRequestId);
        }
        return true;
    });
};

// Helper: derive start/end dates from view mode selection
const getDateRange = (
    mode: ViewMode,
    selectedDate: Dayjs,
    dateRange: [Dayjs | null, Dayjs | null] | null
): { startDate: string | null; endDate: string | null } => {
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
                startDate: selectedDate.startOf("quarter").format(fmt),
                endDate: selectedDate.endOf("quarter").format(fmt),
            };
        case "custom":
            // Handle null dateRange
            if (!dateRange || !dateRange[0] || !dateRange[1]) {
                return {
                    startDate: null,
                    endDate: null,
                };
            }
            return {
                startDate: dateRange[0].format(fmt),
                endDate: dateRange[1].format(fmt),
            };
        default:
            return {
                startDate: selectedDate.format(fmt),
                endDate: selectedDate.format(fmt),
            };
    }
};

const OvertimeApprovals: React.FC = () => {
    const navigate = useNavigate();
    const screens = useBreakpoint();
    const isMobile = !screens.md;
    usePageTitle("Overtime Approvals");

    const [approvals, setApprovals] = useState<OvertimeApprovalRow[]>([]);
    const [loading, setLoading] = useState(false);
    const [approverEmpNo, setApproverEmpNo] = useState<string>("");
    const [actionModalOpen, setActionModalOpen] = useState(false);
    const [actionType, setActionType] = useState<"approve" | "reject">("approve");
    const [selectedRecord, setSelectedRecord] = useState<OvertimeApprovalRow | null>(null);
    const [remarks, setRemarks] = useState<string>("");

    // Filter states
    const [displayMode, setDisplayMode] = useState<ViewMode>("weekly");
    const [selectedDate, setSelectedDate] = useState<Dayjs>(dayjs());
    const [dateRange, setDateRange] = useState<[Dayjs | null, Dayjs | null]>([null, null]);
    const [selectedEmployeeNo, setSelectedEmployeeNo] = useState<string | undefined>(undefined);
    const [empSearchText, setEmpSearchText] = useState<string>("");
    const [filteredApprovals, setFilteredApprovals] = useState<OvertimeApprovalRow[]>([]);
    const [pendingPagination, setPendingPagination] = useState({
        current: 1,
        pageSize: 10,
        total: 0,
    });
    const [historyPagination, setHistoryPagination] = useState({
        current: 1,
        pageSize: 10,
        total: 0,
    });
    const [activeTab, setActiveTab] = useState<string>("pending");
    const [historyApprovals, setHistoryApprovals] = useState<OvertimeApprovalRow[]>([]);
    const [historyLoading, setHistoryLoading] = useState(false);
    const [viewMode, setViewMode] = useState<"table" | "card">("table");
    const [branches, setBranches] = useState<{ id: number; name: string }[]>([]);
    const [selectedBranch, setSelectedBranch] = useState<number | null>(null);
    const [divisions, setDivisions] = useState<{ id: number; name: string }[]>([]);
    const [selectedDivision, setSelectedDivision] = useState<number | null>(null);
    const [departments, setDepartments] = useState<any[]>([]);
    const [selectedDept, setSelectedDept] = useState<number | null>(null);
    const [designations, setDesignations] = useState<any[]>([]);
    const [selectedDesig, setSelectedDesig] = useState<number | null>(null);
    const [categories, setCategories] = useState<any[]>([]);
    const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
    const [genders, setGenders] = useState<{ id: any; name: string }[]>([]);
    const [selectedGender, setSelectedGender] = useState<string | null>(null);
    const [accommodations, setAccommodations] = useState<{ id: any; name: string }[]>([]);
    const [selectedAccommodation, setSelectedAccommodation] = useState<number | null>(null);

    // Row selection and delete state
    const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);
    const [deleteLoading, setDeleteLoading] = useState(false);
    const [singleDeletingId, setSingleDeletingId] = useState<number | null>(null);

    useEffect(() => {
        setSelectedRowKeys([]);
    }, [activeTab]);

    useEffect(() => {
        const userData = localStorage.getItem("user");
        if (userData) {
            const user = JSON.parse(userData);
            setApproverEmpNo(user.empNo || user.username);
        }
    }, []);

    // Lookups are static for the page; load them once.
    useEffect(() => {
        fetchBranches();
        fetchDivisions();
        fetchDepartments();
        fetchDesignations();
        fetchCategories();
        fetchGenderAndAccom();
    }, []);

    // Bumped by Apply/Reset/actions so the effect below runs after state has committed (fresh filters).
    const [reloadToken, setReloadToken] = useState(0);
    const reload = () => setReloadToken((t) => t + 1);

    // Load only the visible tab; switching tabs loads the other one.
    useEffect(() => {
        if (!approverEmpNo) return;
        if (activeTab === "pending") {
            fetchApprovals();
        } else {
            fetchHistory();
        }
    }, [approverEmpNo, activeTab, displayMode, selectedDate, dateRange, reloadToken]);

    const applyFilters = useCallback(() => {
        const source = activeTab === "pending" ? approvals : historyApprovals;
        let filtered = [...source];

        // Filter by employee search / selection
        if (empSearchText.trim()) {
            const q = empSearchText.trim().toLowerCase();
            filtered = filtered.filter((item) =>
                (item.empNo && item.empNo.toLowerCase().includes(q)) ||
                (item.empName && item.empName.toLowerCase().includes(q))
            );
        } else if (selectedEmployeeNo) {
            filtered = filtered.filter((item) => item.empNo === selectedEmployeeNo);
        }

        if (selectedBranch) {
            filtered = filtered.filter((item) => item.branchId === selectedBranch);
        }
        if (selectedDivision) {
            filtered = filtered.filter((item) => item.divisionId === selectedDivision);
        }
        if (selectedDept) {
            filtered = filtered.filter((item) => item.departmentId === selectedDept);
        }
        if (selectedDesig) {
            filtered = filtered.filter((item) => item.designationId === selectedDesig);
        }
        if (selectedCategory) {
            filtered = filtered.filter((item) => item.salaryCategoryId === selectedCategory);
        }
        if (selectedGender) {
            filtered = filtered.filter((item) => item.gender && item.gender.toLowerCase() === selectedGender.toLowerCase());
        }
        if (selectedAccommodation) {
            filtered = filtered.filter((item) => item.accommodationId === selectedAccommodation);
        }

        // Apply date range filter based on view mode
        const { startDate, endDate } = getDateRange(displayMode, selectedDate, dateRange);

        if (startDate && endDate) {
            const start = dayjs(startDate);
            const end = dayjs(endDate);

            filtered = filtered.filter((item) => {
                const itemDate = dayjs(item.overtimeDate);
                return itemDate.isSameOrAfter(start, 'day') && itemDate.isSameOrBefore(end, 'day');
            });
        }

        setFilteredApprovals(filtered);
    }, [approvals, historyApprovals, activeTab, empSearchText, selectedEmployeeNo, selectedBranch, selectedDivision, selectedDept, selectedDesig, selectedCategory, selectedGender, selectedAccommodation, displayMode, selectedDate, dateRange]);

    useEffect(() => {
        applyFilters();
    }, [approvals, historyApprovals, activeTab, displayMode, selectedDate, dateRange, selectedBranch, selectedDivision, selectedDept, selectedDesig, selectedCategory, selectedGender, selectedAccommodation, empSearchText]);

    const handleApply = () => {
        applyFilters();
        setPendingPagination(prev => ({ ...prev, current: 1 }));
        setHistoryPagination(prev => ({ ...prev, current: 1 }));
        reload();
    };

    const mapRows = (data: any[]): OvertimeApprovalRow[] =>
        data.map((row: any, index: number) => ({
            key: row.overtimeId || index,
            overtimeId: row.overtimeId,
            // These rows are OT requests: act on them through the overtime endpoints, whatever raised them.
            otRequestId: row.overtimeId,
            empNo: row.empNo,
            empName: row.empName,
            shift: row.shift,
            overtimeDate: row.overtimeDate,
            otStartTime: formatWireTime(row.otStartTime),
            otEndTime: formatWireTime(row.otEndTime),
            otMinutes: row.otMinutes,
            otRateMultiplier: row.otRateMultiplier,
            comments: row.comments,
            reason: row.reason,
            status: row.status,
            source: row.source || "EMPLOYEE_REQUEST",
            createdDateTime: row.createdDateTime,
            branchId: row.branchId || row.branch?.id,
            divisionId: row.divisionId || row.division?.id,
            departmentId: row.departmentId || row.department?.id,
            designationId: row.designationId || row.designation?.id,
            salaryCategoryId: row.salaryCategoryId || row.salaryCategory?.id,
            gender: row.gender,
            accommodationId: row.accommodationId || row.accommodation?.id,
        }));

    // Only the most recent fetch may update state, so a slow earlier response can't overwrite a newer one.
    const latestApprovalsRequest = React.useRef(0);
    const latestHistoryRequest = React.useRef(0);

    const fetchApprovals = async (page?: number, pageSize?: number) => {
        const requestId = ++latestApprovalsRequest.current;
        setLoading(true);
        try {
            const { startDate, endDate } = getDateRange(displayMode, selectedDate, dateRange);
            const fmt = "YYYY-MM-DD";
            const params: any = {
                startDate: startDate || dayjs().subtract(30, 'day').format(fmt),
                endDate: endDate || dayjs().format(fmt),
            };
            if (selectedBranch) params.branchId = selectedBranch;
            if (selectedDivision) params.divisionId = selectedDivision;
            if (selectedDept) params.departmentId = selectedDept;
            if (selectedCategory) params.categoryId = selectedCategory;
            if (empSearchText.trim()) params.search = empSearchText.trim();

            const [otRes, pendingDecideRes, historyDecideRes] = await Promise.allSettled([
                approverEmpNo ? overtimeService.getPendingApprovals(approverEmpNo) : Promise.resolve([]),
                attendanceService.getPendingDecideRecords(params),
                attendanceService.getDecideHistory({ ...params, otOnly: true })
            ]);

            const otRaw = otRes.status === "fulfilled"
                ? (otRes.value?.data && Array.isArray(otRes.value.data) ? otRes.value.data : Array.isArray(otRes.value) ? otRes.value : [])
                : [];
            const mappedOt = mapRows(otRaw);

            const pendingDecideRaw = pendingDecideRes.status === "fulfilled"
                ? (pendingDecideRes.value?.data && Array.isArray(pendingDecideRes.value.data) ? pendingDecideRes.value.data : Array.isArray(pendingDecideRes.value) ? pendingDecideRes.value : [])
                : [];

            const historyDecideRaw = historyDecideRes.status === "fulfilled"
                ? (historyDecideRes.value?.data && Array.isArray(historyDecideRes.value.data) ? historyDecideRes.value.data : Array.isArray(historyDecideRes.value) ? historyDecideRes.value : [])
                : [];

            // Filter for records with OT Above Threshold or pending OT approval
            const otPendingDecide = pendingDecideRaw.filter((r: any) =>
                r.flagType === "OT_ABOVE_THRESHOLD" ||
                r.flagType === "OT Above Threshold" ||
                (r.flagType && r.flagType.toUpperCase().includes("OT")) ||
                (r.originalOtMins >= 60 || r.decidedOtMins >= 60)
            );

            const otHistoryPending = historyDecideRaw.filter((r: any) =>
                r.otApprovalStatus === "PENDING"
            );

            const allOtDecide = [...otPendingDecide, ...otHistoryPending];
            const seenDecideIds = new Set<number>();
            const mappedDecide: OvertimeApprovalRow[] = [];

            for (const r of allOtDecide) {
                if (seenDecideIds.has(r.decideId)) continue;
                seenDecideIds.add(r.decideId);

                const inTime = r.decidedInTime || r.originalInTime;
                const outTime = r.decidedOutTime || r.originalOutTime;
                const otMins = r.decidedOtMins !== null && r.decidedOtMins !== undefined
                    ? r.decidedOtMins
                    : (r.originalOtMins || 0);

                mappedDecide.push({
                    key: `decide_${r.decideId}`,
                    overtimeId: r.decideId,
                    decideId: r.decideId,
                    otRequestId: r.otApprovalStatus === "PENDING" && r.decision !== "PENDING" && r.decision !== "EDITED"
                        ? r.otRequestId
                        : undefined,
                    empNo: r.empNo,
                    empName: r.empName,
                    shift: r.shiftName,
                    overtimeDate: r.attendDate || r.attendanceDate || r.date,
                    otStartTime: inTime ? formatWireTime(inTime) : "—",
                    otEndTime: outTime ? formatWireTime(outTime) : "—",
                    otMinutes: otMins,
                    otRateMultiplier: 1.5,
                    comments: r.adminRemarks || (r.flagType === "OT_ABOVE_THRESHOLD" ? "OT Above Threshold" : (r.flagType || "OT Above Threshold")),
                    reason: "OT Above Threshold",
                    status: "OT Above Threshold",
                    flagType: r.flagType,
                    source: "ATTENDANCE_CORRECTION",
                    createdDateTime: r.attendDate || r.attendanceDate || r.date || "",
                    branchId: r.branchId,
                    divisionId: r.divisionId,
                    departmentId: r.departmentId,
                    designationId: r.designationId,
                    salaryCategoryId: r.categoryId || r.salaryCategoryId,
                    gender: r.gender,
                    accommodationId: r.accommodationId,
                });
            }

            if (requestId !== latestApprovalsRequest.current) return;
            const merged = mergeByEmployeeDayShift([...mappedOt, ...collapseDecideRows(mappedDecide)]);
            setApprovals(merged);
            setPendingPagination(prev => ({
                current: page ?? prev.current,
                pageSize: pageSize ?? prev.pageSize,
                total: merged.length,
            }));
        } catch (e: any) {
            if (requestId !== latestApprovalsRequest.current) return;
            console.error("Error fetching pending approvals:", e);
            setApprovals([]);
            setPendingPagination(prev => ({ ...prev, current: 1, total: 0 }));
        } finally {
            if (requestId === latestApprovalsRequest.current) setLoading(false);
        }
    };

    const fetchHistory = async (page?: number, pageSize?: number) => {
        const requestId = ++latestHistoryRequest.current;
        setHistoryLoading(true);
        try {
            const { startDate, endDate } = getDateRange(displayMode, selectedDate, dateRange);
            const fmt = "YYYY-MM-DD";
            const params: any = {
                startDate: startDate || dayjs().subtract(30, 'day').format(fmt),
                endDate: endDate || dayjs().format(fmt),
            };
            if (selectedBranch) params.branchId = selectedBranch;
            if (selectedDivision) params.divisionId = selectedDivision;
            if (selectedDept) params.departmentId = selectedDept;
            if (selectedCategory) params.categoryId = selectedCategory;
            if (empSearchText.trim()) params.search = empSearchText.trim();

            const [otHistRes, decideHistRes] = await Promise.allSettled([
                approverEmpNo ? overtimeService.getAllApprovals(approverEmpNo) : Promise.resolve([]),
                attendanceService.getDecideHistory({ ...params, otOnly: true })
            ]);

            const otHistRaw = otHistRes.status === "fulfilled"
                ? (otHistRes.value?.data && Array.isArray(otHistRes.value.data) ? otHistRes.value.data : Array.isArray(otHistRes.value) ? otHistRes.value : [])
                : [];
            const mappedOt = mapRows(otHistRaw);

            const decideHistRaw = decideHistRes.status === "fulfilled"
                ? (decideHistRes.value?.data && Array.isArray(decideHistRes.value.data) ? decideHistRes.value.data : Array.isArray(decideHistRes.value) ? decideHistRes.value : [])
                : [];

            const otDecideHistory = decideHistRaw.filter((r: any) =>
                (r.otApprovalStatus === "APPROVED" || r.otApprovalStatus === "REJECTED" || (r.decision === "APPROVED" && (r.flagType === "OT_ABOVE_THRESHOLD" || r.originalOtMins >= 60))) &&
                r.otApprovalStatus !== "PENDING"
            );

            // An approved correction that left no overtime minutes has nothing to pay or approve, so it
            // does not belong in the overtime history (it showed up as an APPROVED 0h 0m row).
            const otDecideWithMinutes = otDecideHistory.filter((r: any) => {
                if (r.otApprovalStatus === "REJECTED" || r.decision === "REJECTED") return true;
                const mins = r.otApprovedMins || (r.decidedOtMins ?? r.originalOtMins ?? 0);
                return mins > 0;
            });

            const mappedDecideHistory: OvertimeApprovalRow[] = otDecideWithMinutes.map((r: any, idx: number) => {
                const inTime = r.decidedInTime || r.originalInTime;
                const outTime = r.decidedOutTime || r.originalOutTime;
                const otMins = r.otApprovedMins || (r.decidedOtMins !== null && r.decidedOtMins !== undefined ? r.decidedOtMins : (r.originalOtMins || 0));
                const status = r.otApprovalStatus === "REJECTED" || r.decision === "REJECTED"
                    ? "REJECTED"
                    : "APPROVED";

                return {
                    key: `decide_hist_${r.decideId || idx}`,
                    overtimeId: r.decideId,
                    decideId: r.decideId,
                    empNo: r.empNo,
                    empName: r.empName,
                    shift: r.shiftName,
                    overtimeDate: r.attendDate || r.attendanceDate || r.date,
                    otStartTime: inTime ? formatWireTime(inTime) : "—",
                    otEndTime: outTime ? formatWireTime(outTime) : "—",
                    otMinutes: otMins,
                    otRateMultiplier: 1.5,
                    comments: r.adminRemarks || (status === "APPROVED" ? "Approved" : "Rejected"),
                    reason: r.flagType === "OT_ABOVE_THRESHOLD" ? "OT Above Threshold" : (r.flagType || "Overtime"),
                    status: status,
                    flagType: r.flagType,
                    source: "ATTENDANCE_CORRECTION",
                    createdDateTime: r.attendDate || r.attendanceDate || r.date || "",
                    branchId: r.branchId,
                    divisionId: r.divisionId,
                    departmentId: r.departmentId,
                    designationId: r.designationId,
                    salaryCategoryId: r.categoryId || r.salaryCategoryId,
                    gender: r.gender,
                    accommodationId: r.accommodationId,
                };
            });

            if (requestId !== latestHistoryRequest.current) return;
            const merged = mergeByEmployeeDayShift([...mappedOt, ...collapseDecideRows(mappedDecideHistory)]);
            setHistoryApprovals(merged);
            setHistoryPagination(prev => ({
                current: page ?? prev.current,
                pageSize: pageSize ?? prev.pageSize,
                total: merged.length,
            }));
        } catch (e: any) {
            if (requestId !== latestHistoryRequest.current) return;
            console.error("Error fetching approval history:", e);
            setHistoryApprovals([]);
            setHistoryPagination(prev => ({ ...prev, current: 1, total: 0 }));
        } finally {
            if (requestId === latestHistoryRequest.current) setHistoryLoading(false);
        }
    };

    const fetchBranches = async () => {
        try {
            const resp = await superAdmin.getActiveBranches();
            const raw = resp?.data && Array.isArray(resp.data) ? resp.data : Array.isArray(resp) ? resp : [];
            const branchList = raw.map((b: any) => ({
                id: b.branchId || b.id,
                name: b.branchName || b.name,
            }));
            setBranches(branchList);
        } catch (e: any) {
            console.error("Error fetching branches:", e);
            setBranches([]);
        }
    };

    const fetchDivisions = async () => {
        try {
            const resp = await superAdmin.getCommonLookups("DIV");
            const raw = resp?.data && Array.isArray(resp.data) ? resp.data : [];
            const list = raw.map((item: any) => ({
                id: item.lookupId ?? item.id,
                name: item.lookupValue ?? item.name
            })).filter((item: any) => item.id != null && item.name != null);
            setDivisions(list);
        } catch (e: any) {
            setDivisions([]);
        }
    };

    const fetchDepartments = async () => {
        try {
            const resp = await superAdmin.getCommonLookups("DEPT");
            const raw = resp?.data && Array.isArray(resp.data) ? resp.data : [];
            const deptList = raw.map((item: any) => ({
                id: item.lookupId ?? item.id,
                name: item.lookupValue ?? item.name
            })).filter((item: any) => item.id != null && item.name != null);
            setDepartments(deptList);
        } catch (e: any) {
            console.error("Error fetching departments:", e);
            setDepartments([]);
        }
    };

    const fetchDesignations = async () => {
        try {
            const resp = await superAdmin.getCommonLookups("DESG");
            const raw = resp?.data && Array.isArray(resp.data) ? resp.data : [];
            const desigList = raw.map((item: any) => ({
                id: item.lookupId ?? item.id,
                name: item.lookupValue ?? item.name
            })).filter((item: any) => item.id != null && item.name != null);
            setDesignations(desigList);
        } catch (e: any) {
            console.error("Error fetching designations:", e);
            setDesignations([]);
        }
    };

    const fetchCategories = async () => {
        try {
            const resp = await superAdmin.getAllCategories();
            const raw = resp?.data && Array.isArray(resp.data) ? resp.data : Array.isArray(resp) ? resp : [];
            setCategories(raw.map((c: any) => ({
                id: c.id,
                name: c.categoryName || c.name,
            })));
        } catch (e: any) {
            setCategories([]);
        }
    };

    const fetchGenderAndAccom = async () => {
        try {
            const [gRes, aRes] = await Promise.allSettled([
                superAdmin.getCommonLookups("GENDER"),
                superAdmin.getCommonLookups("ACCOMMODATION"),
            ]);
            if (gRes.status === "fulfilled") {
                const raw = gRes.value?.data && Array.isArray(gRes.value.data) ? gRes.value.data : [];
                const list = raw.map((item: any) => ({
                    id: item.lookupValue ?? item.lookupId ?? item.name ?? item.id,
                    name: item.lookupValue ?? item.name
                })).filter((item: any) => item.name != null);
                setGenders(list.length > 0 ? list : [
                    { id: "Male", name: "Male" },
                    { id: "Female", name: "Female" },
                    { id: "Other", name: "Other" }
                ]);
            }
            if (aRes.status === "fulfilled") {
                const raw = aRes.value?.data && Array.isArray(aRes.value.data) ? aRes.value.data : [];
                const list = raw.map((item: any) => ({
                    id: item.lookupId ?? item.id,
                    name: item.lookupValue ?? item.name
                })).filter((item: any) => item.id != null && item.name != null);
                setAccommodations(list);
            }
        } catch {}
    };

    const handleReset = () => {
        setEmpSearchText("");
        setSelectedEmployeeNo(undefined);
        setSelectedBranch(null);
        setSelectedDivision(null);
        setSelectedDept(null);
        setSelectedDesig(null);
        setSelectedCategory(null);
        setSelectedGender(null);
        setSelectedAccommodation(null);
        setDisplayMode("weekly");
        setSelectedDate(dayjs());
        setDateRange([null, null]);
        setSelectedRowKeys([]);
        setPendingPagination(prev => ({ ...prev, current: 1 }));
        setHistoryPagination(prev => ({ ...prev, current: 1 }));
        reload();
    };

    const handleOpenActionModal = (record: OvertimeApprovalRow, type: "approve" | "reject") => {
        setSelectedRecord(record);
        setActionType(type);
        setRemarks("");
        setActionModalOpen(true);
    };

    const handleSubmitAction = async () => {
        if (!selectedRecord) return;
        try {
            // The attendance decision is already made; only the OT request itself is pending, and
            // the decide endpoints reject a record that is no longer PENDING/EDITED.
            const overtimeRequestId = selectedRecord.otRequestId ?? selectedRecord.overtimeId;
            if (!selectedRecord.otRequestId && (selectedRecord.decideId || selectedRecord.source === "ATTENDANCE_CORRECTION")) {
                const decideId = selectedRecord.decideId || selectedRecord.overtimeId;
                const adminRemarks = remarks.trim() || (actionType === "approve" ? "Approved via Overtime Approvals" : "Rejected via Overtime Approvals");
                if (actionType === "approve") {
                    await attendanceService.approveDecideRecord(decideId, adminRemarks);
                } else {
                    await attendanceService.rejectDecideRecord(decideId, adminRemarks);
                }
                toastService.success(`Overtime ${actionType === "approve" ? "approved" : "rejected"} successfully`);
                setActionModalOpen(false);
                setSelectedRecord(null);
                setRemarks("");
                reload();
                return;
            }

            const payload = { approverEmpNo, comments: remarks };
            let resp;
            if (actionType === "approve") {
                resp = await overtimeService.approveOvertime(overtimeRequestId, payload);
            } else {
                resp = await overtimeService.rejectOvertime(overtimeRequestId, payload);
            }

            if (resp?.status === "success" || resp?.data) {
                toastService.success(`Overtime ${actionType === "approve" ? "approved" : "rejected"} successfully`);
                setActionModalOpen(false);
                setSelectedRecord(null);
                setRemarks("");
                reload();
            } else {
                toastService.error(resp?.message || `Failed to ${actionType} overtime`);
            }
        } catch (e: any) {
            toastService.error(typeof e === "string" ? e : e?.message || `Failed to ${actionType} overtime`);
        }
    };

    const handleDeleteSelected = async () => {
        if (selectedRowKeys.length === 0) return;
        setDeleteLoading(true);
        try {
            const recordsToDelete = historyApprovals.filter(r => selectedRowKeys.includes(r.overtimeId) || selectedRowKeys.includes(r.key));
            for (const r of recordsToDelete) {
                if (!r.otRequestId && (r.decideId || r.source === "ATTENDANCE_CORRECTION")) {
                    await attendanceService.revertDecideRecord(r.decideId || r.overtimeId);
                } else {
                    await overtimeService.deleteOvertime(r.overtimeId);
                }
            }
            toastService.success(`Successfully deleted / reverted ${recordsToDelete.length || selectedRowKeys.length} overtime record(s)`);
            setSelectedRowKeys([]);
            reload();
        } catch (e: any) {
            console.error("Error deleting overtime records:", e);
            toastService.error(typeof e === "string" ? e : e?.message || "Failed to delete selected overtime records");
        } finally {
            setDeleteLoading(false);
        }
    };

    const handleSingleDelete = async (overtimeId: number, record?: OvertimeApprovalRow) => {
        setSingleDeletingId(overtimeId);
        try {
            if (record && !record.otRequestId && (record.decideId || record.source === "ATTENDANCE_CORRECTION")) {
                await attendanceService.revertDecideRecord(record.decideId || overtimeId);
                toastService.success("Overtime record reverted successfully");
            } else {
                await overtimeService.deleteOvertime(overtimeId);
                toastService.success("Overtime record deleted successfully");
            }
            setSelectedRowKeys((prev) => prev.filter((k) => k !== overtimeId && k !== `decide_${overtimeId}` && k !== `decide_hist_${overtimeId}`));
            reload();
        } catch (e: any) {
            console.error("Error deleting overtime record:", e);
            toastService.error(typeof e === "string" ? e : e?.message || "Failed to delete overtime record");
        } finally {
            setSingleDeletingId(null);
        }
    };

    const formatDuration = (minutes: number) => {
        const hours = Math.floor(minutes / 60);
        const mins = minutes % 60;
        return `${hours}h ${mins}m`;
    };

    const getStatusColor = (status: string) => {
        if (status === "OT Above Threshold" || status === "OT_ABOVE_THRESHOLD") return "purple";
        if (status === "APPROVED") return "green";
        if (status === "REJECTED") return "red";
        if (status === "PENDING") return "gold";
        return "default";
    };

    const columns = [
        {
            title: "Date",
            dataIndex: "overtimeDate",
            width: 120,
            render: (date: string) => dayjs(date).format("DD MMM YYYY"),
        },
        {
            title: "Employee",
            dataIndex: "empName",
            width: 160,
            render: (name: string, record: OvertimeApprovalRow) => (
                <div>
                    <div>{name}</div>
                    <small style={{ color: "#8c8c8c" }}>
                        {record.empNo}{normalizeShift(record.shift) ? ` · ${record.shift}` : ""}
                    </small>
                </div>
            ),
        },
        {
            title: "Time",
            key: "time",
            width: 160,
            render: (_: any, record: OvertimeApprovalRow) => (
                <Tag>{record.otStartTime} - {record.otEndTime}</Tag>
            ),
        },
        {
            title: "Duration",
            dataIndex: "otMinutes",
            width: 110,
            render: (mins: number) => <Tag color="blue">{formatDuration(mins)}</Tag>,
        },
        {
            // An approver needs to know whether the employee asked for this or whether HR raised it
            // off a corrected punch record — approving the latter is what puts the minutes on the
            // attendance register and into the OT payout.
            title: "Raised by",
            dataIndex: "source",
            width: 150,
            render: (source: string) =>
                source === "ATTENDANCE_CORRECTION" ? (
                    <Tooltip title="Raised by the Attendance Correction page. Approving it writes these minutes onto the attendance register, which is what the OT payout bills.">
                        <Tag color="purple">Attendance correction</Tag>
                    </Tooltip>
                ) : (
                    <Tag>Employee request</Tag>
                ),
        },
        {
            title: "Multiplier",
            dataIndex: "otRateMultiplier",
            width: 100,
            render: (multiplier: number) => <span>{multiplier}X</span>,
        },
        {
            title: "Status",
            dataIndex: "status",
            width: 160,
            render: (status: string) => <Tag color={getStatusColor(status)}>{status}</Tag>,
        },
        {
            title: "Comments",
            dataIndex: "comments",
            width: 200,
            ellipsis: true,
        },
        {
            title: "Actions",
            key: "action",
            width: activeTab === "pending" ? 180 : 80,
            fixed: "right" as const,
            align: "center" as const,
            render: (_: any, record: OvertimeApprovalRow) => {
                if (activeTab === "pending") {
                    const canAct = record.status === "PENDING" || record.status === "OT Above Threshold" || record.status === "OT_ABOVE_THRESHOLD";
                    if (!canAct) return null;
                    return (
                        <Space size="small">
                            <Button
                                className="btn-approve"
                                size="small"
                                icon={<CheckOutlined />}
                                onClick={() => handleOpenActionModal(record, "approve")}
                            >
                                Approve
                            </Button>
                            <Button
                                className="btn-reject"
                                size="small"
                                icon={<CloseOutlined />}
                                onClick={() => handleOpenActionModal(record, "reject")}
                            >
                                Reject
                            </Button>
                        </Space>
                    );
                }

                // History section: only show delete icon
                return (
                    <Popconfirm
                        title="Delete Overtime Record"
                        description="Are you sure you want to delete this record? This action cannot be undone."
                        onConfirm={() => handleSingleDelete(record.overtimeId, record)}
                        okText="Yes, Delete"
                        cancelText="Cancel"
                        okButtonProps={{ danger: true, loading: singleDeletingId === record.overtimeId }}
                    >
                        <Tooltip title="Delete">
                            <Button
                                type="text"
                                icon={<DeleteOutlined style={{ color: "#1890ff", fontSize: 16 }} />}
                                loading={singleDeletingId === record.overtimeId}
                            />
                        </Tooltip>
                    </Popconfirm>
                );
            },
        },
    ].filter((col: any) => !col.hidden);

    const getDatePicker = () => {
        switch (displayMode) {
            case "daily":
                return (
                    <DatePicker
                        value={selectedDate}
                        onChange={(d) => setSelectedDate(d || dayjs())}
                        allowClear={false}
                        style={{ width: 220 }}
                    />
                );
            case "weekly":
                return (
                    <DatePicker
                        picker="week"
                        value={selectedDate}
                        onChange={(d) => setSelectedDate(d || dayjs())}
                        allowClear={false}
                        style={{ width: 220 }}
                    />
                );
            case "monthly":
                return (
                    <DatePicker
                        picker="month"
                        value={selectedDate}
                        onChange={(d) => setSelectedDate(d || dayjs())}
                        allowClear={false}
                        style={{ width: 220 }}
                    />
                );
            case "quarterly":
                return (
                    <DatePicker
                        picker="quarter"
                        value={selectedDate}
                        onChange={(d) => setSelectedDate(d || dayjs())}
                        allowClear={false}
                        style={{ width: 220 }}
                    />
                );
            case "custom":
                return (
                    <RangePicker
                        value={dateRange && dateRange[0] && dateRange[1] ? (dateRange as [Dayjs, Dayjs]) : null}
                        onChange={(dates) => setDateRange(dates ? (dates as [Dayjs, Dayjs]) : [null, null])}
                        style={{ width: 260 }}
                    />
                );
            default:
                return null;
        }
    };

    const renderCardView = (data: OvertimeApprovalRow[]) => {
        if (data.length === 0) {
            return (
                <div style={{ textAlign: "center", padding: 48, color: "#8c8c8c" }}>
                    No records found matching your filters.
                </div>
            );
        }

        return (
            <Row gutter={[16, 16]} style={{ marginTop: 8 }}>
                {data.map((record) => {
                    const isSelected = selectedRowKeys.includes(record.overtimeId) || selectedRowKeys.includes(record.key);
                    return (
                        <Col xs={24} sm={12} md={8} lg={6} key={record.key || record.overtimeId}>
                            <Card
                                hoverable
                                size="small"
                                title={
                                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                                        {activeTab === "history" && (
                                            <Checkbox
                                                checked={isSelected}
                                                onChange={(e) => {
                                                    const rowKey = record.key || record.overtimeId;
                                                    if (e.target.checked) {
                                                        setSelectedRowKeys([...selectedRowKeys, rowKey]);
                                                    } else {
                                                        setSelectedRowKeys(selectedRowKeys.filter((k) => k !== rowKey));
                                                    }
                                                }}
                                            />
                                        )}
                                        <span style={{ fontWeight: 600 }}>{record.empName}</span>
                                    </div>
                                }
                                extra={<Tag color={getStatusColor(record.status)}>{record.status}</Tag>}
                                style={{
                                    borderRadius: 8,
                                    border: isSelected ? "1px solid #ff7875" : "1px solid #f0f0f0",
                                    backgroundColor: isSelected ? "#fff2f0" : "#ffffff",
                                    transition: "all 0.2s ease",
                                }}
                                actions={
                                    activeTab === "pending"
                                        ? (record.status === "PENDING" || record.status === "OT Above Threshold" || record.status === "OT_ABOVE_THRESHOLD")
                                            ? [
                                                  <Button
                                                      key="approve"
                                                      className="btn-approve"
                                                      size="small"
                                                      icon={<CheckOutlined />}
                                                      onClick={() => handleOpenActionModal(record, "approve")}
                                                  >
                                                      Approve
                                                  </Button>,
                                                  <Button
                                                      key="reject"
                                                      className="btn-reject"
                                                      size="small"
                                                      icon={<CloseOutlined />}
                                                      onClick={() => handleOpenActionModal(record, "reject")}
                                                  >
                                                      Reject
                                                  </Button>,
                                              ]
                                            : []
                                        : [
                                              <Popconfirm
                                                  key="delete"
                                                  title="Delete Overtime Record"
                                                  description="Are you sure you want to delete this record? This action cannot be undone."
                                                  onConfirm={() => handleSingleDelete(record.overtimeId, record)}
                                                  okText="Yes, Delete"
                                                  cancelText="Cancel"
                                                  okButtonProps={{ danger: true, loading: singleDeletingId === record.overtimeId }}
                                              >
                                                  <Tooltip title="Delete">
                                                      <Button
                                                          type="text"
                                                          icon={<DeleteOutlined style={{ color: "#1890ff", fontSize: 16 }} />}
                                                          loading={singleDeletingId === record.overtimeId}
                                                      />
                                                  </Tooltip>
                                              </Popconfirm>,
                                          ]
                                }
                        >
                            <div style={{ fontSize: "13px", lineHeight: "1.9" }}>
                                <div><span style={{ color: '#8c8c8c' }}>ID:</span> <span style={{ fontWeight: 500 }}>{record.empNo}</span></div>
                                <div><span style={{ color: '#8c8c8c' }}>Date:</span> {dayjs(record.overtimeDate).format("DD MMM YYYY")}</div>
                                <div><span style={{ color: '#8c8c8c' }}>Time:</span> <Tag style={{ marginInlineEnd: 0 }}>{record.otStartTime} - {record.otEndTime}</Tag></div>
                                <div style={{ marginTop: 6, paddingTop: 6, borderTop: '1px dashed #f0f0f0' }}>
                                    <Tag color="blue">{formatDuration(record.otMinutes)}</Tag>
                                    <span style={{ color: '#8c8c8c', marginLeft: 6 }}>× {record.otRateMultiplier}</span>
                                </div>
                                {record.comments && (
                                    <div style={{ marginTop: 6, color: '#595959', fontSize: 12 }}>
                                        <ClockCircleOutlined style={{ marginRight: 4 }} />
                                        {record.comments}
                                    </div>
                                )}
                            </div>
                        </Card>
                    </Col>
                    );
                })}
            </Row>
        );
    };

    const isLoading = activeTab === 'pending' ? loading : historyLoading;

    return (
        <div style={{ padding: isMobile ? "16px" : "24px" }}>
            {/* ── Header ──────────────────────────────── */}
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
                                                              <Title level={3} style={{ margin: 0 }}>Overtime Approvals</Title>
                                                              <Breadcrumb style={{ marginTop: 4 }} items={[
                                                                  { title: <HomeOutlined />, onClick: () => navigate("/") },
                                                                  { title: "Overtime" },
                                                                  { title: "Approvals" },
                                                              ]} />
                                                          </div>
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
                                    <Title level={2} style={{ margin: 0 }}>Overtime Approvals</Title>
                                    <Breadcrumb style={{ marginTop: 4, cursor: "pointer" }} items={[
                                        { title: <HomeOutlined />, onClick: () => navigate("/") },
                                        { title: "Overtime" },
                                        { title: "Approvals" },
                                    ]} />
                                </div>
                            </Flex>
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
                    )}
                </Col>
            </Row>

            {/* ── Filter Card ─────────────────────────── */}
            <Card variant="borderless" style={{ marginBottom: 24 }} styles={{ body: { padding: "16px 24px" } }}>
                <div
                    style={{ display: "flex", alignItems: "flex-end", gap: 20, flexWrap: "wrap" }}
                    onKeyDown={(e) => {
                        if (e.key === "Enter") {
                            handleApply();
                        }
                    }}
                >
                    <div style={{ width: 100 }}>
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>View Mode</div>
                        <Select
                            value={displayMode}
                            onChange={(value) => setDisplayMode(value as ViewMode)}
                            style={{ width: '100%' }}
                            options={[
                                { label: 'Daily', value: 'daily' },
                                { label: 'Weekly', value: 'weekly' },
                                { label: 'Monthly', value: 'monthly' },
                                { label: '3 Months', value: 'quarterly' },
                                { label: 'Custom', value: 'custom' },
                            ]}
                        />
                    </div>

                    <div style={{ width: 260 }}>
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Select Period</div>
                        {getDatePicker()}
                    </div>

                    <div style={{ width: 170 }}>
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Branch</div>
                        <Select
                            placeholder="Select Branch"
                            value={selectedBranch}
                            onChange={(value) => setSelectedBranch(value)}
                            allowClear
                            showSearch
                            optionFilterProp="label"
                            style={{ width: "100%" }}
                            options={branches.map(b => ({ label: b.name, value: b.id }))}
                        />
                    </div>

                    <div style={{ width: 160 }}>
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Division</div>
                        <Select
                            placeholder="Select Division"
                            value={selectedDivision}
                            onChange={(value) => setSelectedDivision(value)}
                            allowClear
                            showSearch
                            optionFilterProp="label"
                            style={{ width: "100%" }}
                            options={divisions.map(d => ({ label: d.name, value: d.id }))}
                        />
                    </div>

                    <div style={{ width: 160 }}>
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Department</div>
                        <Select
                            placeholder="Select Department"
                            value={selectedDept}
                            onChange={(value) => setSelectedDept(value)}
                            allowClear
                            showSearch
                            optionFilterProp="label"
                            style={{ width: "100%" }}
                            options={departments.map(d => ({ label: d.name, value: d.id }))}
                        />
                    </div>

                    <div style={{ width: 160 }}>
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Designation</div>
                        <Select
                            placeholder="Select Designation"
                            value={selectedDesig}
                            onChange={(value) => setSelectedDesig(value)}
                            allowClear
                            showSearch
                            optionFilterProp="label"
                            style={{ width: "100%" }}
                            options={designations.map(d => ({ label: d.name, value: d.id }))}
                        />
                    </div>

                    <div style={{ width: 160 }}>
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Salary Category</div>
                        <Select
                            placeholder="Select Category"
                            value={selectedCategory}
                            onChange={(value) => setSelectedCategory(value)}
                            allowClear
                            showSearch
                            optionFilterProp="label"
                            style={{ width: "100%" }}
                            options={categories.map(c => ({ label: c.name, value: c.id }))}
                        />
                    </div>

                    <div style={{ width: 130 }}>
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Gender</div>
                        <Select
                            placeholder="Select Gender"
                            value={selectedGender}
                            onChange={(value) => setSelectedGender(value)}
                            allowClear
                            showSearch
                            optionFilterProp="label"
                            style={{ width: "100%" }}
                            options={genders.map(g => ({ label: g.name, value: g.name }))}
                        />
                    </div>

                    <div style={{ width: 160 }}>
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Accommodation</div>
                        <Select
                            placeholder="Select Accommodation"
                            value={selectedAccommodation}
                            onChange={(value) => setSelectedAccommodation(value)}
                            allowClear
                            showSearch
                            optionFilterProp="label"
                            style={{ width: "100%" }}
                            options={accommodations.map(a => ({ label: a.name, value: a.id }))}
                        />
                    </div>

                    <div style={{ width: 180 }}>
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Search Employee</div>
                        <Input
                            placeholder="Search by Emp No or Name..."
                            prefix={<SearchOutlined style={{ color: "#94a3b8" }} />}
                            value={empSearchText}
                            onChange={(e) => {
                                setEmpSearchText(e.target.value);
                                setSelectedEmployeeNo(e.target.value ? e.target.value : undefined);
                            }}
                            onPressEnter={reload}
                            allowClear
                            autoComplete="off"
                            style={{ width: "100%", height: "32px" }}
                        />
                    </div>

                    <Button
                        type="primary"
                        className="apply-btn"
                        icon={<SearchOutlined />}
                        onClick={handleApply}
                        style={{ height: '32px', padding: isMobile ? 0 : undefined }}
                    >
                        {!isMobile && "Apply"}
                    </Button>

                    <Button
                        className="reset-btn"
                        icon={<ReloadOutlined />}
                        onClick={handleReset}
                        style={{ height: '32px', padding: isMobile ? 0 : undefined }}
                    >
                        {!isMobile && "Reset"}
                    </Button>
                </div>
            </Card>

            {/* ── Tabs ────────────────────────────────── */}
            <Tabs
                activeKey={activeTab}
                onChange={setActiveTab}
                items={[
                    {
                        key: "pending",
                        label: (
                            <span>
                                Approvals
                            </span>
                        ),
                    },
                    {
                        key: "history",
                        label: (
                            <span>
                                History
                            </span>
                        ),
                    },
                ]}
                tabBarStyle={{ background: "white", paddingLeft: 0 }}
            />

            {/* ── Selection Action Bar (Delete Option in History) ── */}
            {activeTab === "history" && selectedRowKeys.length > 0 && (
                <div
                    style={{
                        marginBottom: 16,
                        padding: "10px 16px",
                        backgroundColor: "#fff1f0",
                        border: "1px solid #ffccc7",
                        borderRadius: 8,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        boxShadow: "0 1px 3px rgba(255, 77, 79, 0.08)",
                    }}
                >
                    <Space size="middle">
                        <span style={{ fontSize: 13, fontWeight: 600, color: "#cf1322" }}>
                            {selectedRowKeys.length} {selectedRowKeys.length === 1 ? "record" : "records"} selected
                        </span>
                        <Button
                            type="link"
                            size="small"
                            onClick={() => setSelectedRowKeys([])}
                            style={{ padding: 0 }}
                        >
                            Clear selection
                        </Button>
                    </Space>
                    <Popconfirm
                        title="Delete Selected Overtime Records"
                        description={`Are you sure you want to delete ${selectedRowKeys.length} selected overtime record(s)? This action cannot be undone.`}
                        onConfirm={handleDeleteSelected}
                        okText="Yes, Delete"
                        cancelText="Cancel"
                        okButtonProps={{ danger: true, loading: deleteLoading }}
                    >
                        <Button
                            type="primary"
                            danger
                            icon={<DeleteOutlined />}
                            loading={deleteLoading}
                            style={{ fontWeight: 500 }}
                        >
                            Delete Selected ({selectedRowKeys.length})
                        </Button>
                    </Popconfirm>
                </div>
            )}

            {/* ── Content ─────────────────────────────── */}
            {isLoading ? (
                <div style={{ textAlign: "center", padding: 50 }}>
                    <Spin size="large" />
                </div>
            ) : (
                viewMode === "table" ? (
                    <Table
                        rowKey="key"
                        rowSelection={
                            activeTab === "history"
                                ? {
                                      selectedRowKeys,
                                      onChange: (keys) => setSelectedRowKeys(keys),
                                  }
                                : undefined
                        }
                        columns={columns}
                        dataSource={filteredApprovals}
                        pagination={{
                            current: (activeTab === "pending" ? pendingPagination : historyPagination).current,
                            pageSize: (activeTab === "pending" ? pendingPagination : historyPagination).pageSize,
                            total: filteredApprovals.length,
                            showSizeChanger: true,
                            pageSizeOptions: ["10", "20", "50", "100"],
                            showTotal: (total, range) => `${range[0]}-${range[1]} of ${total} items`,
                            // Rows are already in memory and paginated client-side, so no re-fetch here.
                            onChange: (page, pageSize) => {
                                if (activeTab === "pending") {
                                    setPendingPagination(prev => ({ ...prev, current: page, pageSize }));
                                } else {
                                    setHistoryPagination(prev => ({ ...prev, current: page, pageSize }));
                                }
                            },
                            onShowSizeChange: (_current, size) => {
                                if (activeTab === "pending") {
                                    setPendingPagination(prev => ({ ...prev, current: 1, pageSize: size }));
                                } else {
                                    setHistoryPagination(prev => ({ ...prev, current: 1, pageSize: size }));
                                }
                            },
                        }}
                        size="small"
                        scroll={{ x: "max-content" }}
                    />
                ) : (
                    (() => {
                        const currentPagination = activeTab === "pending" ? pendingPagination : historyPagination;
                        const startIndex = (currentPagination.current - 1) * currentPagination.pageSize;
                        const pagedCards = filteredApprovals.slice(startIndex, startIndex + currentPagination.pageSize);
                        return (
                            <>
                                {renderCardView(pagedCards)}
                                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16 }}>
                                    <Pagination
                                        current={currentPagination.current}
                                        pageSize={currentPagination.pageSize}
                                        total={filteredApprovals.length}
                                        showSizeChanger
                                        pageSizeOptions={["10", "20", "50", "100"]}
                                        showTotal={(total, range) => `${range[0]}-${range[1]} of ${total} items`}
                                        onChange={(page, pageSize) => {
                                            if (activeTab === "pending") {
                                                setPendingPagination(prev => ({ ...prev, current: page, pageSize }));
                                            } else {
                                                setHistoryPagination(prev => ({ ...prev, current: page, pageSize }));
                                            }
                                        }}
                                        onShowSizeChange={(_current, size) => {
                                            if (activeTab === "pending") {
                                                setPendingPagination(prev => ({ ...prev, current: 1, pageSize: size }));
                                            } else {
                                                setHistoryPagination(prev => ({ ...prev, current: 1, pageSize: size }));
                                            }
                                        }}
                                    />
                                </div>
                            </>
                        );
                    })()
                )
            )}

            {/* ── Action Modal ─────────────────────────── */}
            <Modal
                title={actionType === "approve" ? "Approve Overtime" : "Reject Overtime"}
                open={actionModalOpen}
                onCancel={() => {
                    setActionModalOpen(false);
                    setSelectedRecord(null);
                    setRemarks("");
                }}
                onOk={handleSubmitAction}
                okText={actionType === "approve" ? "Approve" : "Reject"}
                okButtonProps={{ danger: actionType === "reject" }}
            >
                {selectedRecord && (
                    <>
                        <Descriptions column={1} bordered size="small" style={{ marginBottom: 16 }}>
                            <Descriptions.Item label="Employee">{selectedRecord.empName} ({selectedRecord.empNo})</Descriptions.Item>
                            <Descriptions.Item label="Date">{dayjs(selectedRecord.overtimeDate).format("DD MMM YYYY")}</Descriptions.Item>
                            <Descriptions.Item label="Time">{selectedRecord.otStartTime} - {selectedRecord.otEndTime}</Descriptions.Item>
                            <Descriptions.Item label="Duration">{formatDuration(selectedRecord.otMinutes)}</Descriptions.Item>
                            <Descriptions.Item label="Multiplier">{selectedRecord.otRateMultiplier}X</Descriptions.Item>
                            <Descriptions.Item label="Reason / Notes">{selectedRecord.comments || selectedRecord.reason}</Descriptions.Item>
                        </Descriptions>

                        <div>
                            <label>Approver Remarks:</label>
                            <TextArea
                                rows={3}
                                value={remarks}
                                onChange={(e) => setRemarks(e.target.value)}
                                placeholder="Enter your remarks (optional)"
                                style={{ marginTop: 8 }}
                            />
                        </div>
                    </>
                )}
            </Modal>
        </div>
    );
};

export default OvertimeApprovals;

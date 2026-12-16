import React, { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
    Row, Col, Typography, Card, Form, DatePicker, TimePicker, Select,
    Button, Table, Tag, Input, Breadcrumb, Flex, Divider, Space,
    Spin, Empty, Badge, Tooltip, Alert, Modal, Grid, Checkbox, Steps, Descriptions
} from "antd";
import type { ColumnsType } from "antd/es/table";
import {
    LoginOutlined, LogoutOutlined, SearchOutlined, UserOutlined,
    PlusOutlined, CheckCircleOutlined, WarningOutlined, HomeOutlined,
    ArrowLeftOutlined, HistoryOutlined, ReloadOutlined, TeamOutlined,
    ClockCircleOutlined, AuditOutlined
} from "@ant-design/icons";
import dayjs from "dayjs";
import customParseFormat from "dayjs/plugin/customParseFormat";
import { attendanceService, superAdmin, overtimeService } from "../../services/api.services";
import toastService from "../../utils/toastService";
import { formatWireTime } from "../../utils/timeFormat";
import type { ManualPunchRequest } from "../../types";
import { ManualPunchStatusTag } from "./ManualPunchApproval/ManualPunchStatusTag";
import { useBranchHolidays, HOLIDAY_STATUSES } from "../../hooks/useBranchHolidays";

dayjs.extend(customParseFormat);

/** Statuses that describe time actually spent at work, and so take an in/out pair. */
const TIMED_STATUSES = ["PRESENT", "HALF_DAY", "HALF_DAY_LEAVE", "HALF_DAY_ON_DUTY",
                        "ON_DUTY", "HOLIDAY_WORKED", "OVERTIME"];

const { Title, Text } = Typography;

// ── Types ──────────────────────────────────────────────────────
interface EmployeeOption {
    empNo: string;
    empName: string;
    department: string;
    phone?: string;
    shiftId?: number;
    shiftName?: string;
    shiftStart?: string;
    shiftEnd?: string;
    categoryName?: string;
    branchId?: number;
}

interface ShiftItem {
    shiftId: number;
    shiftName: string;
    shiftCode?: string;
    startTime: string;
    endTime: string;
    isNextDay?: boolean;
    isActive?: boolean;
}

/** The day as it stands before the entry, shown against what the entry will change it to. */
interface DayState {
    status?: string;
    firstInTime?: string;
    lastOutTime?: string;
    totalWorkHours?: number;
}

/** What the API knows about an employee-day, to pre-fill and check a manual overtime entry. */
interface OvertimeDayContext {
    shiftName?: string;
    shiftStart?: string;
    shiftEnd?: string;
    firstIn?: string;
    lastOut?: string;
    eligible: boolean;
    notEligibleMessage?: string;
    existing: { startTime?: string; endTime?: string; minutes?: number; status?: string }[];
}

/** Past this, From/To is more likely a slip than overtime. */
const OT_SUSPICIOUS_MINS = 12 * 60;

// ── Helpers ────────────────────────────────────────────────────
const fmt12 = (t: string | null | undefined) => formatWireTime(t);

const minsOfDay = (d: dayjs.Dayjs) => d.hour() * 60 + d.minute();

/** Minutes from `from` to `to`, a `to` at or before `from` meaning the next day — as the API reads it. */
const windowMins = (from?: dayjs.Dayjs | null, to?: dayjs.Dayjs | null): number | null => {
    if (!from || !to) return null;
    const diff = minsOfDay(to) - minsOfDay(from);
    if (diff === 0) return 0;
    return diff < 0 ? diff + 24 * 60 : diff;
};

const fmtDuration = (mins: number) => `${Math.floor(mins / 60)}h ${mins % 60}m`;

const parseTimeToDayjs = (timeStr?: string | null): dayjs.Dayjs | null => {
    if (!timeStr) return null;
    const clean = timeStr.trim();
    const parts = clean.split(":");
    if (parts.length >= 2) {
        const h = parseInt(parts[0], 10);
        const m = parseInt(parts[1], 10);
        const s = parts[2] ? parseInt(parts[2], 10) : 0;
        if (!isNaN(h) && !isNaN(m)) {
            return dayjs().hour(h).minute(m).second(s);
        }
    }
    const d = dayjs(clean, ["HH:mm:ss", "HH:mm", "hh:mm A", "h:mm A"]);
    return d.isValid() ? d : null;
};

// ─────────────────────────────────────────────────────────────────────────────

const { Option } = Select;

const ManualPunchAdmin: React.FC = () => {
    const screens = Grid.useBreakpoint();
    const isMobile = !screens.md;
    const navigate = useNavigate();
    const [form] = Form.useForm();
    const attendanceStatus = Form.useWatch("status", form);
    const hasPermission = Form.useWatch("hasPermission", form);
    const hasOnDuty = Form.useWatch("hasOnDuty", form);
    const punchDateValue = Form.useWatch("punchDate", form);
    const { ensure: ensureHolidays, isHoliday } = useBranchHolidays();
    const otFrom = Form.useWatch("otInTime", form);
    const otTo = Form.useWatch("otOutTime", form);

    // Admin user info
    const [adminName, setAdminName] = useState("");
    const [adminEmpNo, setAdminEmpNo] = useState("");

    // Shifts dropdown state
    const [shifts, setShifts] = useState<ShiftItem[]>([]);
    const [shiftsLoading, setShiftsLoading] = useState(false);
    const shiftsRef = useRef<ShiftItem[]>([]);
    shiftsRef.current = shifts;

    // Employee search / roster
    const [empSearch, setEmpSearch] = useState("");
    const [searchLoading, setSearchLoading] = useState(false);
    const [employeeOptions, setEmployeeOptions] = useState<EmployeeOption[]>([]);
    const [selectedEmployee, setSelectedEmployee] = useState<EmployeeOption | null>(null);
    const [rosterLoading, setRosterLoading] = useState(false);

    // Punch log for today (for selected employee)
    const [punchLog, setPunchLog] = useState<any[]>([]);
    const [punchLogLoading, setPunchLogLoading] = useState(false);

    // The selected day as it stands, and any requests for it still awaiting approval
    const [dayState, setDayState] = useState<DayState | null>(null);
    const [dayRequests, setDayRequests] = useState<ManualPunchRequest[]>([]);

    // Manual overtime: the day's shift, punches and eligibility, and the day it was last pre-filled for
    const [otContext, setOtContext] = useState<OvertimeDayContext | null>(null);
    const [otContextLoading, setOtContextLoading] = useState(false);
    const otPrefilledFor = useRef("");

    // Requests submitted from this screen during this session
    const [recentRequests, setRecentRequests] = useState<ManualPunchRequest[]>([]);

    // Confirm modal
    const [confirmVisible, setConfirmVisible] = useState(false);
    const [pendingValues, setPendingValues] = useState<any>(null);
    const [submitting, setSubmitting] = useState(false);

    // Punch validation / conflict state
    const [validating, setValidating] = useState(false);
    const [conflictData, setConflictData] = useState<any>(null);
    const [conflictModalVisible, setConflictModalVisible] = useState(false);
    const [blockedError, setBlockedError] = useState<string | null>(null);

    // Machine Assignment for Workers — 2-step modal
    const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
    const [assignModalStep, setAssignModalStep] = useState(0); // 0 = Assign Machine, 1 = Log Performance
    const [modalPunchDate, setModalPunchDate] = useState<string>("");
    const [assignForm] = Form.useForm();
    const [performanceForm] = Form.useForm();
    const [assignLoading, setAssignLoading] = useState(false);
    const [availableMachines, setAvailableMachines] = useState<any[]>([]);
    const [availableGrades, setAvailableGrades] = useState<{ id: number; grade: string }[]>([]);
    const [workCapacities, setWorkCapacities] = useState<any[]>([]);
    const [jobDescriptions, setJobDescriptions] = useState<any[]>([]);
    const [divList, setDivList] = useState<{ id: number; name: string }[]>([]);
    const [empAssignDefaults, setEmpAssignDefaults] = useState<any>(null); // Stores backend defaults for the worker
    const [savedAssignmentId, setSavedAssignmentId] = useState<number | string | null>(null); // ID returned after step 1 save
    const selectedAssignModalDivision = Form.useWatch("modalDivisionId", assignForm);

    // ── Load Shifts ───────────────────────────────────────────────
    const loadShifts = useCallback(async () => {
        setShiftsLoading(true);
        try {
            let res: any;
            try {
                res = await superAdmin.getActiveShiftList();
            } catch {
                res = await superAdmin.getAllShifts();
            }

            const rawList = res?.data?.result || res?.data?.content || res?.data || (Array.isArray(res) ? res : []);
            if (Array.isArray(rawList)) {
                const mapped: ShiftItem[] = rawList
                    .map((s: any) => ({
                        shiftId: s.shiftId ?? s.id,
                        shiftName: s.shiftName ?? s.shift_name ?? s.name,
                        shiftCode: s.shiftCode ?? s.shift_code ?? s.code,
                        startTime: s.startTime ?? s.start_time ?? s.shiftStartTime,
                        endTime: s.endTime ?? s.end_time ?? s.shiftEndTime,
                        isNextDay: s.isNextDay ?? s.is_next_day ?? false,
                        isActive: s.isActive ?? s.is_active ?? (s.status === 1 || s.status === undefined),
                    }))
                    .filter((s: any) => s.shiftId != null && s.shiftName && s.isActive !== false);
                setShifts(mapped);
                shiftsRef.current = mapped;
                return mapped;
            }
        } catch (error) {
            console.error("Failed to load shifts:", error);
        } finally {
            setShiftsLoading(false);
        }
        return [];
    }, []);

    // ── Init ──────────────────────────────────────────────────────
    useEffect(() => {
        const userData = localStorage.getItem("user");
        if (userData) {
            const user = JSON.parse(userData);
            setAdminName(user.empName || user.username || "Admin");
            setAdminEmpNo(user.empNo || "");
        }

        // Default form values
        form.setFieldsValue({
            punchDate: dayjs(),
            status: "PRESENT",
            shiftId: undefined,
            inTime: undefined,
            outTime: undefined,
            hasOvertime: false,
            hasPermission: false,
            hasOnDuty: false,
            remarks: "",
        });

        loadShifts();
    }, [loadShifts]);

    // ── Manual overtime: load the day, pre-fill From = shift end, To = last punch ──
    useEffect(() => {
        if (attendanceStatus !== "OVERTIME" || !selectedEmployee || !punchDateValue) {
            setOtContext(null);
            return;
        }
        const empNo = selectedEmployee.empNo;
        const day = punchDateValue.format("YYYY-MM-DD");
        let cancelled = false;

        setOtContextLoading(true);
        overtimeService.getOvertimeDayContext(empNo, day)
            .then((res: any) => {
                if (cancelled) return;
                const ctx: OvertimeDayContext | null = res?.data ?? null;
                setOtContext(ctx);

                // Once per employee-day, so a correction the operator typed is not overwritten.
                const key = `${empNo}|${day}`;
                if (!ctx || otPrefilledFor.current === key) return;
                otPrefilledFor.current = key;

                const from = parseTimeToDayjs(ctx.shiftEnd);
                const to = parseTimeToDayjs(ctx.lastOut);
                const span = windowMins(from, to);
                const worked = !!span && span <= OT_SUSPICIOUS_MINS;
                form.setFieldsValue({ otInTime: from ?? undefined, otOutTime: worked ? to : undefined });
            })
            .catch(() => { if (!cancelled) setOtContext(null); })
            .finally(() => { if (!cancelled) setOtContextLoading(false); });

        return () => { cancelled = true; };
    }, [attendanceStatus, selectedEmployee?.empNo, punchDateValue]);

    // Holiday / Holiday Worked only apply on the employee's branch holiday calendar
    const punchDateStr = punchDateValue ? dayjs(punchDateValue).format("YYYY-MM-DD") : null;
    const holidayOk = isHoliday(selectedEmployee?.branchId, punchDateStr);

    useEffect(() => {
        ensureHolidays(selectedEmployee?.branchId, punchDateStr);
    }, [selectedEmployee?.branchId, punchDateStr, ensureHolidays]);

    useEffect(() => {
        if (!holidayOk && HOLIDAY_STATUSES.includes(attendanceStatus)) {
            // Only clear once the calendar has loaded for this branch and date
            if (selectedEmployee?.branchId && punchDateStr) form.setFieldValue("status", undefined);
        }
    }, [holidayOk, attendanceStatus]);

    // ── Search Employees ──────────────────────────────────────────
    const searchEmployees = useCallback(async (query: string) => {
        if (!query || query.length < 2) return;
        setSearchLoading(true);
        try {
            // Use the existing employee list endpoint if available, otherwise mock
            const res = await attendanceService.getCurrentRoster(query);
            if (res?.data) {
                const r = res.data;
                setEmployeeOptions([{
                    empNo: r.empNo || query,
                    empName: r.empName || query,
                    department: r.branchName || "—",
                    phone: r.mobileNo || r.mobile || "—",
                    shiftName: r.shiftName,
                    shiftStart: r.shiftStartTime,
                    shiftEnd: r.shiftEndTime,
                    categoryName: r.salaryCategoryName
                }]);
            } else {
                setEmployeeOptions([]);
            }
        } catch {
            setEmployeeOptions([]);
        } finally {
            setSearchLoading(false);
        }
    }, []);

    // ── Fetch roster for selected employee ────────────────────────
    const loadEmployeeRoster = async (empNo: string, currentShifts: ShiftItem[] = shiftsRef.current) => {
        setRosterLoading(true);
        try {
            const res = await attendanceService.getCurrentRoster(empNo);
            if (res?.data) {
                const r = res.data;
                const empShiftStart = r.shiftStartTime || r.startTime;
                const empShiftEnd = r.shiftEndTime || r.endTime;

                setSelectedEmployee((prev) =>
                    prev
                        ? {
                            ...prev,
                            empName: r.empName || prev.empName,
                            department: r.branchName || prev.department,
                            branchId: r.branchId ?? prev.branchId,
                            phone: r.mobileNo || r.mobile,
                            shiftId: r.shiftId,
                            shiftName: r.shiftName,
                            shiftStart: empShiftStart ?? r.shiftStartTime,
                            shiftEnd: empShiftEnd ?? r.shiftEndTime,
                            categoryName: r.salaryCategoryName || prev.categoryName
                        }
                        : null
                );

                // Auto-match shift from loaded shifts if available
                const matched = currentShifts.find(
                    (s) => (r.shiftId && s.shiftId === r.shiftId) ||
                           (r.shiftName && s.shiftName?.toLowerCase() === r.shiftName?.toLowerCase())
                );

                if (matched) {
                    form.setFieldValue("shiftId", matched.shiftId);
                    const sTime = parseTimeToDayjs(matched.startTime);
                    const eTime = parseTimeToDayjs(matched.endTime);
                    if (sTime && eTime) {
                        form.setFieldsValue({
                            inTime: sTime,
                            outTime: eTime,
                        });
                    }
                } else if (empShiftStart && empShiftEnd) {
                    const sTime = parseTimeToDayjs(empShiftStart);
                    const eTime = parseTimeToDayjs(empShiftEnd);
                    if (sTime && eTime) {
                        form.setFieldsValue({
                            inTime: sTime,
                            outTime: eTime,
                        });
                    }
                }
            }
        } catch {
            // No roster — continue anyway
        } finally {
            setRosterLoading(false);
        }
    };

    // ── Handle Shift Selection ────────────────────────────────────
    const handleShiftChange = (shiftId?: number) => {
        if (!shiftId) return;
        const found = shifts.find((s) => s.shiftId === shiftId);
        if (found && found.startTime && found.endTime) {
            const startDayjs = parseTimeToDayjs(found.startTime);
            const endDayjs = parseTimeToDayjs(found.endTime);
            if (startDayjs && endDayjs) {
                form.setFieldsValue({
                    inTime: startDayjs,
                    outTime: endDayjs,
                });
            }
        }
    };

    // ── Fetch today's punch log and auto-set next direction ───────
    const loadPunchLog = async (empNo: string, date: dayjs.Dayjs) => {
        setPunchLogLoading(true);
        try {
            const day = date.format("YYYY-MM-DD");
            const [res, reqRes] = await Promise.all([
                attendanceService.getDailySummary(empNo, day).catch(() => null),
                attendanceService.getManualPunchRequestsForDay(empNo, day).catch(() => null),
            ]);
            const punches: any[] = Array.isArray(res?.data?.punches) ? res.data.punches : [];
            setPunchLog(punches);
            setDayState(res?.data ? {
                status: res.data.status,
                firstInTime: res.data.firstInTime,
                lastOutTime: res.data.lastOutTime,
                totalWorkHours: res.data.totalWorkHours,
            } : null);
            const reqs: ManualPunchRequest[] = Array.isArray(reqRes?.data) ? reqRes.data : [];
            setDayRequests(reqs.filter((r) => r.status === "PENDING"));

            // Default to PRESENT
            form.setFieldValue("status", "PRESENT");
        } catch {
            setPunchLog([]);
            setDayState(null);
            setDayRequests([]);
            form.setFieldValue("status", "PRESENT");
        } finally {
            setPunchLogLoading(false);
        }
    };

    const handleCancelRequest = async (req: ManualPunchRequest) => {
        try {
            const res = await attendanceService.cancelManualPunchRequest(req.id);
            const updated: ManualPunchRequest = res?.data;
            toastService.success("Manual punch request cancelled");
            setDayRequests((prev) => prev.filter((r) => r.id !== req.id));
            if (updated) setRecentRequests((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
        } catch (err: any) {
            toastService.error(typeof err === "string" ? err : "Failed to cancel request");
        }
    };

    const handleEmpNoSearch = async () => {
        const empNo = form.getFieldValue("empNo")?.trim();
        if (!empNo) return;

        setSearchLoading(true);
        try {
            const res = await superAdmin.searchEmployeesQuickDebounced(empNo);
            const employees = res?.data || [];

            if (employees.length === 0) {
                setSelectedEmployee(null);
                toastService.error("No employee has such no");
                return;
            }

            const matchedEmp = employees.find((e: any) => e.empNo.toLowerCase() === empNo.toLowerCase()) || employees[0];

            const emp: EmployeeOption = {
                empNo: matchedEmp.empNo,
                empName: matchedEmp.empName,
                department: matchedEmp.department || "—",
                categoryName: matchedEmp.categoryName
            };

            setSelectedEmployee(emp);
            form.setFieldValue("empNo", matchedEmp.empNo); // Update input to exact empNo

            const loadedShifts = shiftsRef.current.length > 0 ? shiftsRef.current : await loadShifts();
            await loadEmployeeRoster(matchedEmp.empNo, loadedShifts);
            const date = form.getFieldValue("punchDate") || dayjs();
            await loadPunchLog(matchedEmp.empNo, date);
        } catch (error) {
            setSelectedEmployee(null);
            toastService.error("Failed to search for employee");
        } finally {
            setSearchLoading(false);
        }
    };

    const handleDateChange = () => {
        if (selectedEmployee) {
            const date = form.getFieldValue("punchDate") || dayjs();
            loadPunchLog(selectedEmployee.empNo, date);
        }
    };

    // One attendance per day: a day with both punches takes overtime, not a second entry
    const dayAlreadyRecorded = !!dayState?.firstInTime && !!dayState?.lastOutTime
        && attendanceStatus !== "OVERTIME";

    // ── Manual overtime: what the entered From/To amounts to, and what is wrong with it ──
    const otMins = windowMins(otFrom, otTo);
    const otShiftStart = parseTimeToDayjs(otContext?.shiftStart);
    const otShiftEnd = parseTimeToDayjs(otContext?.shiftEnd);
    const otLastOut = parseTimeToDayjs(otContext?.lastOut);
    const otOvernightShift = !!otShiftStart && !!otShiftEnd && minsOfDay(otShiftEnd) <= minsOfDay(otShiftStart);

    const otOverlap = (otContext?.existing ?? []).find((o) => {
        const s = parseTimeToDayjs(o.startTime);
        const e = parseTimeToDayjs(o.endTime);
        if (!s || !e || !otFrom || !otTo) return false;
        const span = (a: dayjs.Dayjs, b: dayjs.Dayjs): [number, number] => {
            const start = minsOfDay(a);
            let end = minsOfDay(b);
            if (end <= start) end += 24 * 60;
            return [start, end];
        };
        const mine = span(otFrom, otTo);
        const other = span(s, e);
        return mine[0] < other[1] && other[0] < mine[1];
    });

    const otWarnings: string[] = [];
    if (attendanceStatus === "OVERTIME" && otContext) {
        if (otMins !== null && otMins > OT_SUSPICIOUS_MINS) {
            otWarnings.push(`That is ${fmtDuration(otMins)} of overtime. Check From and To.`);
        }
        if (otFrom && otShiftEnd && !otOvernightShift && minsOfDay(otFrom) < minsOfDay(otShiftEnd)) {
            otWarnings.push(`From is before the shift ends (${fmt12(otContext.shiftEnd)}); those hours are regular time.`);
        }
        if (otTo && otLastOut && !otOvernightShift && minsOfDay(otTo) > minsOfDay(otLastOut)) {
            otWarnings.push(`To is after the last punch (${fmt12(otContext.lastOut)}).`);
        }
        if (!otContext.firstIn && !otContext.lastOut) {
            otWarnings.push("No punches are recorded for this day.");
        }
    }

    const otSubmitBlocked = attendanceStatus === "OVERTIME"
        && !!otContext && (!otContext.eligible || !!otOverlap || otMins === 0);

    // ── Submit ────────────────────────────────────────────────────
    const handleFormSubmit = async () => {
        try {
            const values = await form.validateFields();
            if (!selectedEmployee) return;
            setBlockedError(null);

            if (values.status === "OVERTIME" && (!values.otInTime || !values.otOutTime)) {
                toastService.error("From Time and To Time are required for Overtime");
                return;
            }

            setPendingValues(values);
            setConfirmVisible(true);
        } catch {
            // Form validation errors shown inline
        }
    };
    const filteredModalMachines = useMemo(() => {
        if (!selectedAssignModalDivision) return availableMachines;
        return availableMachines.filter((m: any) => m.divisionId === selectedAssignModalDivision);
    }, [selectedAssignModalDivision, availableMachines]);

    const openAssignMachineModal = async (empNo: string, punchDate: string) => {
        try {
            setAssignLoading(true);
            setAssignModalStep(0);
            setSavedAssignmentId(null);
            setModalPunchDate(punchDate);
            performanceForm.resetFields();

            const [machRes, divRes, wcRes, jdRes, empRes] = await Promise.all([
                superAdmin.getAllActiveMachines(),
                superAdmin.getCommonLookups("DIV"),
                superAdmin.getAllActiveWorkCapacities(),
                superAdmin.getAllActiveJobDetails(),
                superAdmin.getUnassignedEmployeeByEmpNoForMachine(empNo, punchDate)
            ]);

            const defaults = empRes ?? null;
            const cat = (selectedEmployee?.categoryName || '').trim().toUpperCase();
            const isWorker = cat === 'WORKER' || cat.includes('WORKER');
            if (!isWorker && (!defaults || (!defaults.grade && (!defaults.availableGrades || defaults.availableGrades.length === 0)))) {
                return;
            }

            setAvailableMachines(machRes?.data || machRes || []);
            const rawDiv = divRes?.data && Array.isArray(divRes.data) ? divRes.data : [];
            setDivList(rawDiv.map((item: any) => ({ id: item.lookupId ?? item.id, name: item.lookupValue ?? item.name })).filter((item: any) => item.id != null && item.name != null));
            setWorkCapacities(wcRes?.data || wcRes || []);
            setJobDescriptions(jdRes?.data || jdRes || []);

            setEmpAssignDefaults(defaults);

            if (defaults) {
                setAvailableGrades(defaults.availableGrades || []);
                assignForm.setFieldsValue({
                    workGradeId: defaults.availableGrades?.length === 1
                        ? defaults.availableGrades[0].id
                        : (defaults.grade ? defaults.availableGrades?.find((g: any) => g.grade === defaults.grade)?.id : undefined),
                    modalDivisionId: undefined,
                    machineIds: [],
                    workCapacityIds: defaults.workCapacityIds || [],
                    jobDetailIds: defaults.jobDetailIds || []
                });
            } else {
                assignForm.resetFields();
            }

            setIsAssignModalOpen(true);
        } catch (e: any) {
            toastService.error("Failed to load machine assignment details: " + (e.message || e));
        } finally {
            setAssignLoading(false);
        }
    };

    /** Step 1: Save the machine assignment, receive the new ID, then move to Step 2. */
    const handleSaveAndNext = async () => {
        try {
            const values = await assignForm.validateFields();
            if (!selectedEmployee) return;
            setAssignLoading(true);
            const res = await superAdmin.assignMachine({
                empNo: selectedEmployee.empNo,
                machineIds: values.machineIds,
                workGradeId: values.workGradeId,
                workCapacityIds: values.workCapacityIds,
                jobDetailIds: values.jobDetailIds,
                date: modalPunchDate || pendingValues?.punchDate?.format('YYYY-MM-DD') || dayjs().format('YYYY-MM-DD'),
                shiftId: pendingValues?.shiftId || selectedEmployee?.shiftId
            });
            const assignmentId = res?.data?.id ?? res?.id ?? null;
            setSavedAssignmentId(assignmentId);
            toastService.success("Machine assigned! Now log performance (optional).");
            setAssignModalStep(1);
        } catch (e: any) {
            if (typeof e === 'string') toastService.error(e);
        } finally {
            setAssignLoading(false);
        }
    };

    /** Step 1 alternate: Save and close without going to Step 2. */
    const handleSaveAssignAndClose = async () => {
        try {
            const values = await assignForm.validateFields();
            if (!selectedEmployee) return;
            setAssignLoading(true);
            await superAdmin.assignMachine({
                empNo: selectedEmployee.empNo,
                machineIds: values.machineIds,
                workGradeId: values.workGradeId,
                workCapacityIds: values.workCapacityIds,
                jobDetailIds: values.jobDetailIds,
                date: modalPunchDate || pendingValues?.punchDate?.format('YYYY-MM-DD') || dayjs().format('YYYY-MM-DD'),
                shiftId: pendingValues?.shiftId || selectedEmployee?.shiftId
            });
            toastService.success("Machine assigned successfully.");
            setIsAssignModalOpen(false);
        } catch (e: any) {
            if (typeof e === 'string') toastService.error(e);
        } finally {
            setAssignLoading(false);
        }
    };

    /** Step 2: Log performance and close. */
    const handleSavePerformance = async () => {
        if (!savedAssignmentId) {
            toastService.error("No assignment found to log performance for.");
            return;
        }
        try {
            setAssignLoading(true);
            const values = await performanceForm.validateFields();
            await superAdmin.updateMachinePerformance(String(savedAssignmentId), {
                efficiencyText: values.efficiencyText,
                workHours: values.workHours,
                performance: values.performance
            });
            toastService.success("Performance logged successfully!");
            setIsAssignModalOpen(false);
        } catch (e: any) {
            if (typeof e === 'string') toastService.error(e);
        } finally {
            setAssignLoading(false);
        }
    };

    const handleConfirm = async () => {
        if (!pendingValues || !selectedEmployee) return;
        setSubmitting(true);
        try {
            const punchDate = pendingValues.punchDate.format("YYYY-MM-DD");

            if (pendingValues.status === "OVERTIME") {
                const overtimeData = {
                    empNo: selectedEmployee.empNo,
                    overtimeDate: punchDate,
                    otStartTime: pendingValues.otInTime?.format("HH:mm:ss"),
                    otEndTime: pendingValues.otOutTime?.format("HH:mm:ss"),
                    otRateMultiplier: 1.0,
                    comments: pendingValues.remarks,
                };
                await overtimeService.createOvertimeRequest(overtimeData);
                toastService.success(`Overtime request submitted for ${selectedEmployee.empName}`);
                
                setConfirmVisible(false);
                await loadPunchLog(selectedEmployee.empNo, pendingValues.punchDate);
            } else {
                const payload: any = {
                    empNo: selectedEmployee.empNo,
                    attendDate: punchDate,
                    status: pendingValues.status,
                    inTime: TIMED_STATUSES.includes(pendingValues.status) ? pendingValues.inTime?.format("HH:mm:ss") : undefined,
                    outTime: TIMED_STATUSES.includes(pendingValues.status) ? pendingValues.outTime?.format("HH:mm:ss") : undefined,
                    ...(pendingValues.shiftId ? { shiftId: pendingValues.shiftId } : {}),
                    permissionMins: pendingValues.hasPermission ? parseInt(pendingValues.permissionMins, 10) : undefined,
                    onDutyMins: pendingValues.hasOnDuty ? parseInt(pendingValues.onDutyMins, 10) : undefined,
                    remarks: pendingValues.remarks,
                };

            const res = await attendanceService.createManualPunchRequest(payload);
            const created: ManualPunchRequest | undefined = res?.data;
            if (created) setRecentRequests((prev) => [created, ...prev]);
            toastService.success(`Submitted for approval — ${selectedEmployee.empName}'s attendance will be recorded once approved`);

            setConfirmVisible(false);
            await loadPunchLog(selectedEmployee.empNo, pendingValues.punchDate);

            const cat = (selectedEmployee.categoryName || '').trim().toUpperCase();
            const isWorker = cat === 'WORKER' || cat.includes('WORKER');
            if (isWorker || !cat) {
                await openAssignMachineModal(selectedEmployee.empNo, punchDate);
            }
            }

            form.setFieldsValue({
                status: "PRESENT",
                shiftId: undefined,
                inTime: undefined,
                outTime: undefined,
                
                hasPermission: false,
                permissionMins: undefined,
                hasOnDuty: false,
                onDutyMins: undefined,
                remarks: "",
            });
        } catch (err: any) {
            // The API's own reason (e.g. "Overtime is not applicable for the Staff salary category")
            // is shown as a toast at the side. The confirm dialog is closed so it does not sit on top.
            const errorMessage = typeof err === "string"
                ? err
                : err?.response?.data?.message || err?.message || "Failed to submit manual punch for approval";
            setConfirmVisible(false);
            // Same text as the api client's own 400 toast, so toastService dedupes it into one.
            toastService.error(errorMessage);
        } finally {
            setSubmitting(false);
        }
    };

    // ── Punch log columns ─────────────────────────────────────────
    const punchLogCols: ColumnsType<any> = [
        {
            title: "Time",
            dataIndex: "punchTime",
            render: (t: string) => dayjs(t).format("hh:mm A"),
        },
        {
            title: "Direction",
            dataIndex: "punchDirection",
            render: (d: string) => (
                <Tag
                    icon={d === "IN" ? <LoginOutlined /> : <LogoutOutlined />}
                    color={d === "IN" ? "success" : "warning"}
                >
                    {d}
                </Tag>
            ),
        },
        {
            title: "Location",
            dataIndex: "punchLocation",
            render: (v: string) => v || "—",
        },
    ];

    // ── Requests submitted this session ───────────────────────────
    const recentCols: ColumnsType<ManualPunchRequest> = [
        {
            title: "Employee",
            key: "emp",
            render: (_: any, r: ManualPunchRequest) => (
                <Space>
                    <UserOutlined style={{ color: "#1890ff" }} />
                    <div>
                        <div style={{ fontWeight: 500 }}>{r.empName}</div>
                        <Text type="secondary" style={{ fontSize: 12 }}>{r.empNo}</Text>
                    </div>
                </Space>
            ),
        },
        {
            title: "Date",
            dataIndex: "attendDate",
            render: (d: string) => dayjs(d).format("DD MMM YYYY"),
        },
        {
            title: "Entry",
            key: "entry",
            render: (_: any, r: ManualPunchRequest) => (
                <div>
                    <Tag>{r.proposedStatus}</Tag>
                    {(r.proposedInTime || r.proposedOutTime) && (
                        <Text type="secondary" style={{ fontSize: 12 }}>
                            {fmt12(r.proposedInTime) || "—"} → {fmt12(r.proposedOutTime) || "—"}
                        </Text>
                    )}
                </div>
            ),
        },
        {
            title: "Requested",
            key: "requested",
            render: (_: any, r: ManualPunchRequest) => (
                <div>
                    <div>{r.requestedByName || r.requestedByEmpNo || "—"}</div>
                    {r.requestedAt && (
                        <Text type="secondary" style={{ fontSize: 12 }}>{dayjs(r.requestedAt).format("DD MMM, hh:mm A")}</Text>
                    )}
                </div>
            ),
        },
        {
            title: "Approval",
            dataIndex: "status",
            render: (_: any, r: ManualPunchRequest) => <ManualPunchStatusTag status={r.status} />,
        },
    ];

    const shiftOptions = shifts.map((s) => {
        const timeDisplay = s.startTime && s.endTime
            ? ` (${fmt12(s.startTime)} – ${fmt12(s.endTime)}${s.isNextDay ? " +1d" : ""})`
            : "";
        const codeDisplay = s.shiftCode && !s.shiftName.toLowerCase().includes(s.shiftCode.toLowerCase())
            ? ` [${s.shiftCode}]`
            : "";
        return {
            value: s.shiftId,
            label: `${s.shiftName}${codeDisplay}${timeDisplay}`,
        };
    });

    return (
        <div style={{ padding: 24 }}>
            {/* Header */}
            <Row style={{ marginBottom: 24 }}>
                <Col span={24}>
                    {isMobile ? (
                        <Flex vertical gap="middle">
                            <Flex justify="space-between" align="center">
                                <span
                                  onClick={() => navigate(-1)}
                                  style={{ cursor: "pointer", color: "black", display: "flex", alignItems: "center", gap: "8px", fontSize: "16px", fontWeight: 500 }}
                                >
                                  <ArrowLeftOutlined /> Back
                                </span>
                                <Space>
                                    <Button
                                        type="primary"
                                        icon={<TeamOutlined />}
                                        onClick={() => navigate("/attendance/manual-punch/bulk")}
                                        size="small"
                                    >
                                        Bulk Manual Attendance
                                    </Button>
                                    <Button
                                        icon={<AuditOutlined />}
                                        onClick={() => navigate("/attendance/manual-punch/approvals")}
                                        size="small"
                                    >
                                        Approvals
                                    </Button>
                                </Space>
                            </Flex>
                            <div>
                                <Title level={3} style={{ margin: 0 }}>
                                    Manual Attendance Entry
                                </Title>
                                <Breadcrumb
                                    style={{ marginTop: 4 }}
                                    items={[
                                        { title: <HomeOutlined />, onClick: () => navigate("/") },
                                        { title: "Attendance", onClick: () => navigate("/attendance") },
                                        { title: "Manual Attendance" },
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
                                    <Title level={2} style={{ margin: 0 }}>
                                        Manual Attendance Entry
                                    </Title>
                                    <Breadcrumb
                                        style={{ marginTop: 4 }}
                                        items={[
                                            { title: <HomeOutlined />, onClick: () => navigate("/") },
                                            { title: "Attendance", onClick: () => navigate("/attendance") },
                                            { title: "Manual Attendance" },
                                        ]}
                                    />
                                </div>
                            </Flex>
                            <Space>
                                <Button
                                    type="primary"
                                    icon={<TeamOutlined />}
                                    onClick={() => navigate("/attendance/manual-punch/bulk")}
                                >
                                    Bulk Manual Attendance
                                </Button>
                                <Button
                                    icon={<AuditOutlined />}
                                    onClick={() => navigate("/attendance/manual-punch/approvals")}
                                >
                                    Manual Punch Approvals
                                </Button>
                            </Space>
                        </Flex>
                    )}
                </Col>
            </Row>

            <Row gutter={[24, 24]}>
                {/* ── LEFT: Entry Form ───────────────────────────────────────── */}
                <Col xs={24} lg={14}>
                    <Card
                        variant="borderless"
                        title={
                            <Flex align="center" gap={8}>
                                <PlusOutlined style={{ color: "#1890ff" }} />
                                <span>Record Attendance Entry</span>
                            </Flex>
                        }
                        style={{ height: "100%" }}
                    >
                        <Form form={form} layout="vertical" size="middle">
                            {/* Employee Search */}
                            <div style={{
                                background: "#f6f8ff",
                                borderRadius: 10,
                                padding: 16,
                                marginBottom: 20,
                                border: "1px dashed #91caff",
                            }}>
                                <Text strong style={{ display: "block", marginBottom: 12, fontSize: 14 }}>
                                    <SearchOutlined style={{ marginRight: 6 }} />
                                    Find Employee
                                </Text>
                                <label style={{ display: "block", fontSize: 13, fontWeight: 500, marginBottom: 8, color: "#262626" }}>
                                    Employee ID / Name <span style={{ color: "#ff4d4f" }}>*</span>
                                </label>
                                <div style={{
                                    display: "flex",
                                    flexDirection: screens.xs ? "column" : "row",
                                    alignItems: screens.xs ? "stretch" : "flex-start",
                                    gap: "10px",
                                    width: "100%",
                                }}>
                                    <div style={{ flex: "1 1 auto", width: screens.xs ? "100%" : undefined }}>
                                        <Form.Item
                                            name="empNo"
                                            style={{ marginBottom: 0, width: "100%" }}
                                            rules={[{ required: true, message: "Enter employee number or name" }]}
                                        >
                                            <Input
                                                prefix={<UserOutlined style={{ color: "#bfbfbf" }} />}
                                                placeholder="e.g. EMP001 or Name (Praveen Kumar) "
                                                onPressEnter={handleEmpNoSearch}
                                                style={{ height: "40px", borderRadius: "6px", width: "100%" }}
                                            />
                                        </Form.Item>
                                    </div>
                                    <Button
                                        type="primary"
                                        icon={<SearchOutlined />}
                                        onClick={handleEmpNoSearch}
                                        loading={searchLoading || rosterLoading}
                                        style={{
                                            height: "40px",
                                            width: screens.xs ? "100%" : "130px",
                                            flex: "0 0 auto",
                                            borderRadius: "6px",
                                            marginBottom: 0,
                                            fontWeight: 500,
                                        }}
                                    >
                                        Search
                                    </Button>
                                </div>

                                {/* Employee card after search */}
                                {selectedEmployee && (
                                    <div style={{
                                        background: "#fff",
                                        borderRadius: 8,
                                        padding: "12px 16px",
                                        marginTop: 12,
                                        border: "1px solid #b7eb8f",
                                        display: "flex",
                                        alignItems: "center",
                                        gap: 16,
                                    }}>
                                        <div style={{
                                            width: 44, height: 44, borderRadius: "50%",
                                            background: "#1890ff", display: "flex",
                                            alignItems: "center", justifyContent: "center",
                                            color: "#fff", fontSize: 20, flexShrink: 0,
                                        }}>
                                            <UserOutlined />
                                        </div>
                                        <div style={{ flex: 1 }}>
                                            <Text strong style={{ fontSize: 15 }}>
                                                {selectedEmployee.empName}
                                            </Text>
                                            <div style={{ display: "flex", gap: 16, marginTop: 2 }}>
                                                <Text type="secondary" style={{ fontSize: 12 }}>
                                                    ID: {selectedEmployee.empNo}
                                                </Text>
                                                <Text type="secondary" style={{ fontSize: 12 }}>
                                                    Ph: {selectedEmployee.phone || "—"}
                                                </Text>
                                                {rosterLoading ? (
                                                    <Spin size="small" />
                                                ) : selectedEmployee.shiftName ? (
                                                    <Text type="secondary" style={{ fontSize: 12 }}>
                                                        Shift: {selectedEmployee.shiftName} ({fmt12(selectedEmployee.shiftStart)} – {fmt12(selectedEmployee.shiftEnd)})
                                                    </Text>
                                                ) : (
                                                    <Text type="warning" style={{ fontSize: 12 }}>No shift assigned</Text>
                                                )}
                                            </div>
                                        </div>
                                        <CheckCircleOutlined style={{ color: "#52c41a", fontSize: 20 }} />
                                    </div>
                                )}
                            </div>

                            <Divider style={{ margin: "0 0 20px" }} />

                            {/* Punch Detail Fields */}
                            <Row gutter={16}>
                                <Col span={12}>
                                    <Form.Item
                                        name="punchDate"
                                        label="Date"
                                        rules={[{ required: true, message: "Select date" }]}
                                    >
                                        <DatePicker
                                            style={{ width: "100%" }}
                                            disabledDate={(d) => d.isAfter(dayjs(), "day")}
                                            allowClear={false}
                                            onChange={handleDateChange}
                                        />
                                    </Form.Item>
                                </Col>
                                <Col span={12}>
                                    <Form.Item
                                        name="status"
                                        label="Attendance Status"
                                        rules={[{ required: true }]}
                                    >
                                        <Select
                                            options={[
                                                { value: "PRESENT", label: "Present" },
                                                { value: "ABSENT", label: "Absent" },
                                                { value: "HALF_DAY", label: "Half Day" },
                                                { value: "HALF_DAY_ON_DUTY", label: "Half Day \u2014 On Duty" },
                                                { value: "HOLIDAY", label: "Holiday" },
                                                { value: "HOLIDAY_WORKED", label: "Holiday Worked (2x)" },
                                                { value: "LEAVE", label: "Leave" },
                                                { value: "WEEK_OFF", label: "Week Off" },
                                                { value: "ON_DUTY", label: "On Duty (Full Day)" },
                                                { value: "OVERTIME", label: "Overtime" },
                                            ].filter((o) => holidayOk || !HOLIDAY_STATUSES.includes(o.value))}
                                        />
                                    </Form.Item>
                                </Col>
                            </Row>

                            {/* Shift Field Dropdown — overtime follows the day's own shift, so none to pick */}
                            {attendanceStatus !== "OVERTIME" && (
                            <Row gutter={16}>
                                <Col span={24}>
                                    <Form.Item
                                        name="shiftId"
                                        label="Shift"
                                        tooltip="Selecting a shift automatically populates the IN Time and OUT Time"
                                    >
                                        <Select
                                            placeholder="Select Shift (Auto-populates IN & OUT times)"
                                            allowClear
                                            showSearch
                                            loading={shiftsLoading}
                                            optionFilterProp="label"
                                            filterOption={(input, option) =>
                                                (option?.label ?? "").toLowerCase().includes(input.toLowerCase())
                                            }
                                            onChange={handleShiftChange}
                                            options={shiftOptions}
                                        />
                                    </Form.Item>
                                </Col>
                            </Row>
                            )}

                            {TIMED_STATUSES.includes(attendanceStatus) && attendanceStatus !== "OVERTIME" && (
                                <Row gutter={16}>
                                    <Col span={12}>
                                        <Form.Item
                                            name="inTime"
                                            label="IN Time"
                                            rules={[{ required: true, message: "Select IN time" }]}
                                        >
                                            <TimePicker
                                                style={{ width: "100%" }}
                                                format="hh:mm A"
                                                use12Hours
                                                placeholder="hh:mm AM/PM"
                                                needConfirm={false}
                                                showNow={false}
                                                allowClear={false}
                                            />
                                        </Form.Item>
                                    </Col>
                                    <Col span={12}>
                                        <Form.Item
                                            name="outTime"
                                            label="OUT Time"
                                            rules={[{ required: true, message: "Select OUT time" }]}
                                        >
                                            <TimePicker
                                                style={{ width: "100%" }}
                                                format="hh:mm A"
                                                use12Hours
                                                placeholder="hh:mm AM/PM"
                                                needConfirm={false}
                                                showNow={false}
                                                allowClear={false}
                                            />
                                        </Form.Item>
                                    </Col>
                                </Row>
                            )}

                            {attendanceStatus === "OVERTIME" && (
                                <Row gutter={16}>
                                    <Col span={12}>
                                        <Form.Item
                                            name="otInTime"
                                            label="From Time"
                                            rules={[{ required: true, message: "Enter From time" }]}
                                        >
                                            <TimePicker
                                                style={{ width: "100%" }}
                                                format="hh:mm A"
                                                use12Hours
                                                placeholder="hh:mm AM/PM"
                                                needConfirm={false}
                                                showNow={false}
                                                allowClear={false}
                                            />
                                        </Form.Item>
                                    </Col>
                                    <Col span={12}>
                                        <Form.Item
                                            name="otOutTime"
                                            label="To Time"
                                            rules={[{ required: true, message: "Enter To time" }]}
                                        >
                                            <TimePicker
                                                style={{ width: "100%" }}
                                                format="hh:mm A"
                                                use12Hours
                                                placeholder="hh:mm AM/PM"
                                                needConfirm={false}
                                                showNow={false}
                                                allowClear={false}
                                            />
                                        </Form.Item>
                                    </Col>
                                </Row>
                            )}

                            {attendanceStatus === "OVERTIME" && selectedEmployee && (
                                <Spin spinning={otContextLoading}>
                                    <Flex vertical gap={8} style={{ marginBottom: 16 }}>
                                        {otContext && (
                                            <Text type="secondary" style={{ fontSize: 12 }}>
                                                {otContext.shiftName ? `${otContext.shiftName} ends ${fmt12(otContext.shiftEnd)}` : "No shift on this day"}
                                                {` · In ${fmt12(otContext.firstIn)} · Last punch ${fmt12(otContext.lastOut)}`}
                                            </Text>
                                        )}
                                        {otContext && !otContext.eligible && (
                                            <Alert
                                                type="error"
                                                showIcon
                                                message={otContext.notEligibleMessage || "Overtime is not applicable for this employee."}
                                            />
                                        )}
                                        {otOverlap && (
                                            <Alert
                                                type="error"
                                                showIcon
                                                message={`Overlaps overtime already on this day: ${fmt12(otOverlap.startTime)} - ${fmt12(otOverlap.endTime)} (${otOverlap.status}).`}
                                            />
                                        )}
                                        {otMins === 0 && (
                                            <Alert type="error" showIcon message="From and To are the same time." />
                                        )}
                                        {otMins !== null && otMins > 0 && (
                                            <Text strong>Overtime: <Tag color="blue">{fmtDuration(otMins)}</Tag></Text>
                                        )}
                                        {otWarnings.map((w) => (
                                            <Alert key={w} type="warning" showIcon message={w} />
                                        ))}
                                    </Flex>
                                </Spin>
                            )}

                            {TIMED_STATUSES.includes(attendanceStatus) && attendanceStatus !== "OVERTIME" && (
                                <Row gutter={16}>
                                    <Col span={12}>
                                        <Form.Item name="hasPermission" valuePropName="checked">
                                            <Checkbox>Add Permission</Checkbox>
                                        </Form.Item>
                                        {hasPermission && (
                                            <Form.Item name="permissionMins" rules={[{ required: true, message: "Required" }]}>
                                                <Input type="number" min={1} addonAfter="mins" placeholder="e.g. 120" />
                                            </Form.Item>
                                        )}
                                    </Col>
                                    <Col span={12}>
                                        <Form.Item name="hasOnDuty" valuePropName="checked">
                                            <Checkbox>Add Partial On Duty</Checkbox>
                                        </Form.Item>
                                        {hasOnDuty && (
                                            <Form.Item name="onDutyMins" rules={[{ required: true, message: "Required" }]}>
                                                <Input type="number" min={1} addonAfter="mins" placeholder="e.g. 120" />
                                            </Form.Item>
                                        )}
                                    </Col>
                                </Row>
                            )}

                            <Row>
                                <Col span={24}>
                                    <Form.Item name="remarks" label="Remarks (optional)">
                                        <Input.TextArea
                                            rows={2}
                                            placeholder="Why is this manual entry needed?"
                                        />
                                    </Form.Item>
                                </Col>
                            </Row>



                            {selectedEmployee && dayAlreadyRecorded && (
                                <Alert
                                    type="warning"
                                    showIcon
                                    message="Attendance already recorded for this day"
                                    description={`In ${fmt12(dayState?.firstInTime)}, out ${fmt12(dayState?.lastOutTime)}. For extra work on the same day, add it as overtime.`}
                                    action={
                                        <Button size="small" onClick={() => form.setFieldValue("status", "OVERTIME")}>
                                            Add Overtime
                                        </Button>
                                    }
                                    style={{ marginBottom: 16 }}
                                />
                            )}
                            {blockedError && (
                                <Alert
                                    type="error"
                                    showIcon
                                    message="Could not submit"
                                    description={blockedError}
                                    style={{ marginBottom: 16 }}
                                    closable
                                    onClose={() => setBlockedError(null)}
                                />
                            )}
                            <Button
                                type="primary"
                                size="large"
                                block
                                icon={<LoginOutlined />}
                                onClick={handleFormSubmit}
                                disabled={!selectedEmployee || otSubmitBlocked || dayAlreadyRecorded}
                                loading={submitting}
                            >
                                {"Submit For Approval"}
                            </Button>
                            {!selectedEmployee && (
                                <Text type="secondary" style={{ display: "block", textAlign: "center", marginTop: 8, fontSize: 12 }}>
                                    Search and select an employee first
                                </Text>
                            )}
                        </Form>
                    </Card>
                </Col>

                {/* ── RIGHT: Today's Punch Log ──────────────────────────────── */}
                <Col xs={24} lg={10}>
                    <Card
                        variant="borderless"
                        title={
                            <Flex align="center" justify="space-between">
                                <Flex align="center" gap={8}>
                                    <HistoryOutlined style={{ color: "#722ed1" }} />
                                    <span>
                                        {selectedEmployee
                                            ? `${selectedEmployee.empName}'s Punch Log`
                                            : "Punch Log"}
                                    </span>
                                </Flex>
                                {selectedEmployee && (
                                    <Tooltip title="Refresh">
                                        <Button
                                            size="small"
                                            icon={<ReloadOutlined />}
                                            type="text"
                                            onClick={() =>
                                                loadPunchLog(
                                                    selectedEmployee.empNo,
                                                    form.getFieldValue("punchDate") || dayjs()
                                                )
                                            }
                                        />
                                    </Tooltip>
                                )}
                            </Flex>
                        }
                        style={{ height: "100%" }}
                    >
                        {selectedEmployee && !punchLogLoading && dayRequests.length > 0 && (
                            <Alert
                                type="warning"
                                showIcon
                                icon={<ClockCircleOutlined />}
                                style={{ marginBottom: 12 }}
                                message="Awaiting approval — not yet part of attendance"
                                description={
                                    <Space direction="vertical" style={{ width: "100%" }}>
                                        {dayRequests.map((r) => (
                                            <Flex key={r.id} justify="space-between" align="center" wrap="wrap" gap={8}>
                                                <span>
                                                    <Tag>{r.proposedStatus}</Tag>
                                                    {(r.proposedInTime || r.proposedOutTime) &&
                                                        `${fmt12(r.proposedInTime) || "—"} → ${fmt12(r.proposedOutTime) || "—"}`}
                                                    <Text type="secondary" style={{ fontSize: 12, marginLeft: 8 }}>
                                                        by {r.requestedByName || r.requestedByEmpNo}
                                                    </Text>
                                                </span>
                                                <Button size="small" danger onClick={() => handleCancelRequest(r)}>
                                                    Cancel request
                                                </Button>
                                            </Flex>
                                        ))}
                                    </Space>
                                }
                            />
                        )}
                        {!selectedEmployee ? (
                            <Empty
                                image={Empty.PRESENTED_IMAGE_SIMPLE}
                                description="Search for an employee to see their punch log"
                            />
                        ) : punchLogLoading ? (
                            <div style={{ textAlign: "center", padding: 40 }}>
                                <Spin />
                            </div>
                        ) : punchLog.length === 0 ? (
                            <Empty
                                image={Empty.PRESENTED_IMAGE_SIMPLE}
                                description={`No punches found for ${selectedEmployee.empName} on the selected date`}
                            />
                        ) : (
                            <Table
                                size="small"
                                dataSource={punchLog.map((p, i) => ({ ...p, key: p.punchId || i }))}
                                columns={punchLogCols}
                                pagination={false}
                            />
                        )}
                    </Card>
                </Col>
            </Row>

            {/* ── Recent Manual Entries Table ────────────────────────────────── */}
            {recentRequests.length > 0 && (
                <Card
                    variant="borderless"
                    title={
                        <Flex align="center" gap={8}>
                            <CheckCircleOutlined style={{ color: "#52c41a" }} />
                            <span>Submitted For Approval This Session</span>
                            <Badge count={recentRequests.length} style={{ backgroundColor: "#52c41a" }} />
                        </Flex>
                    }
                    extra={
                        <Button type="link" onClick={() => navigate("/attendance/manual-punch/approvals")}>
                            View all requests
                        </Button>
                    }
                    style={{ marginTop: 24 }}
                >
                    <Table
                        rowKey="id"
                        dataSource={recentRequests}
                        columns={recentCols}
                        pagination={false}
                        size="small"
                    />
                </Card>
            )}

            {/* ── Confirm Modal ──────────────────────────────────────────────── */}
            <Modal
                title={
                    <Flex align="center" gap={8}>
                        <WarningOutlined style={{ color: "#faad14" }} />
                        Submit Manual Attendance For Approval
                    </Flex>
                }
                open={confirmVisible}
                onCancel={() => setConfirmVisible(false)}
                onOk={handleConfirm}
                okText="Submit For Approval"
                cancelText="Cancel"
                confirmLoading={submitting}
                okButtonProps={{ danger: false, type: "primary" }}
                width={520}
            >
                {pendingValues && selectedEmployee && (
                    <div>
                        <Text type="secondary" style={{ display: "block", marginBottom: 16 }}>
                            This entry will be sent for approval. It becomes attendance only once it is approved.
                        </Text>
                        {[
                            { label: "Employee", value: `${selectedEmployee.empName} (${selectedEmployee.empNo})` },
                            { label: "Status", value: pendingValues.status },
                            { label: "Date", value: pendingValues.punchDate?.format("DD MMMM YYYY") },
                            ...(TIMED_STATUSES.includes(pendingValues.status) && pendingValues.inTime && pendingValues.outTime ? [
                                { label: "Time", value: `${pendingValues.inTime?.format("hh:mm A")} to ${pendingValues.outTime?.format("hh:mm A")}` }
                            ] : []),
                            ...(pendingValues.hasPermission ? [{ label: "Permission", value: `${pendingValues.permissionMins} mins` }] : []),
                            ...(pendingValues.hasOnDuty ? [{ label: "On Duty", value: `${pendingValues.onDutyMins} mins` }] : []),
                            { label: "Requested By", value: adminName },
                        ].map(({ label, value }) => (
                            <Flex justify="space-between" key={label} style={{ padding: "6px 0", borderBottom: "1px solid #f5f5f5" }}>
                                <Text type="secondary">{label}</Text>
                                <Text strong>{value}</Text>
                            </Flex>
                        ))}
                        <Descriptions
                            size="small"
                            bordered
                            column={1}
                            style={{ marginTop: 16 }}
                            title={<Text style={{ fontSize: 13 }}>What will change once approved</Text>}
                            items={[
                                {
                                    key: "status",
                                    label: "Status",
                                    children: <span>{dayState?.status || "No record"} → <Text strong>{pendingValues.status}</Text></span>,
                                },
                                ...(TIMED_STATUSES.includes(pendingValues.status) && pendingValues.status !== "OVERTIME" ? [{
                                      key: "time",
                                      label: "In / Out",
                                      children: (
                                          <span>
                                              {fmt12(dayState?.firstInTime) || "---"} - {fmt12(dayState?.lastOutTime) || "---"}
                                              {" ➔ "}
                                              <Text strong>
                                                  {pendingValues.inTime?.format("hh:mm A") || "---"} - {pendingValues.outTime?.format("hh:mm A") || "---"}
                                              </Text>
                                          </span>
                                      ),
                                  }] : []),
                                  ...(pendingValues.status === "OVERTIME" ? [{
                                      key: "overtime",
                                      label: "Overtime",
                                      children: (
                                          <Text strong>
                                              {pendingValues.otInTime?.format("hh:mm A") || "---"} - {pendingValues.otOutTime?.format("hh:mm A") || "---"}
                                          </Text>
                                      ),
                                  }] : []),
                            ]}
                        />
                        <Alert
                            type="info"
                            showIcon
                            message="Pending until approved. Approved entries are recorded and locked."
                            style={{ marginTop: 16 }}
                        />
                    </div>
                )}
            </Modal>

            {/* Assign Machine – 2-Step Modal */}
            <Modal
                title={
                    <div>
                        <div style={{ marginBottom: 12 }}>{`Machine Assignment — ${selectedEmployee?.empName}`}</div>
                        <Steps
                            size="small"
                            current={assignModalStep}
                            items={[
                                { title: 'Assign Machine' },
                                { title: 'Log Performance' }
                            ]}
                        />
                    </div>
                }
                open={isAssignModalOpen}
                onCancel={() => setIsAssignModalOpen(false)}
                footer={null}
                destroyOnHidden
                width={600}
            >
                {assignModalStep === 0 && (
                    <div>
                        {/* Worker summary info */}
                        {empAssignDefaults && (
                            <Descriptions
                                size="small"
                                bordered
                                column={2}
                                style={{ marginBottom: 20, marginTop: 8 }}
                            >
                                <Descriptions.Item label="Skill" span={2}>{empAssignDefaults.skill || '—'}</Descriptions.Item>
                                <Descriptions.Item label="Grade">{empAssignDefaults.grade || '—'}</Descriptions.Item>
                                <Descriptions.Item label="Work Capacity">{empAssignDefaults.displayWorkCapacity || '—'}</Descriptions.Item>
                                <Descriptions.Item label="Efficiency">{empAssignDefaults.displayEfficiency || '—'}</Descriptions.Item>
                                <Descriptions.Item label="Division">{empAssignDefaults.division || '—'}</Descriptions.Item>
                                <Descriptions.Item label="Department" span={2}>{empAssignDefaults.department || '—'}</Descriptions.Item>
                            </Descriptions>
                        )}

                        <Form form={assignForm} layout="vertical">
                            <Form.Item name="workGradeId" label="Working Grade" rules={[{ required: true, message: 'Please select a working grade' }]}>
                                <Select placeholder="Select Working Grade" showSearch optionFilterProp="label">
                                    {availableGrades.map((g: any) => <Option key={g.id} value={g.id} label={g.grade}>{g.grade}</Option>)}
                                </Select>
                            </Form.Item>
                            <Form.Item name="modalDivisionId" label="Division (to filter machines)">
                                <Select placeholder="Select Division" allowClear showSearch optionFilterProp="label" onChange={() => assignForm.setFieldValue('machineIds', [])}>
                                    {divList.map((d: any) => <Option key={d.id} value={d.id} label={d.name}>{d.name}</Option>)}
                                </Select>
                            </Form.Item>
                            <Form.Item name="machineIds" label="Machine(s)" rules={[{ required: true, message: 'Please select at least one machine' }]}>
                                <Select placeholder="Select Machine" mode="multiple" showSearch optionFilterProp="label" disabled={!selectedAssignModalDivision && divList.length > 0}>
                                    {filteredModalMachines.map((m: any) => <Option key={m.machineId} value={m.machineId} label={m.machineName}>{m.machineName}</Option>)}
                                </Select>
                            </Form.Item>
                            <Form.Item name="workCapacityIds" label="Work Capacity" rules={[{ required: true, message: 'Please select work capacity' }]}>
                                <Select placeholder="Select Work Capacity" mode="multiple" showSearch optionFilterProp="label">
                                    {workCapacities.map((w: any) => <Option key={w.capacityId || w.id} value={w.capacityId || w.id} label={w.capacityName || w.name}>{w.capacityName || w.name}</Option>)}
                                </Select>
                            </Form.Item>
                            <Form.Item name="jobDetailIds" label="Skill / Job Description" rules={[{ required: true, message: 'Please select job description' }]}>
                                <Select placeholder="Select Job Description" mode="multiple" showSearch optionFilterProp="label">
                                    {jobDescriptions.map((j: any) => <Option key={j.jobDetailId || j.id} value={j.jobDetailId || j.id} label={j.jobDetailName || j.name}>{j.jobDetailName || j.name}</Option>)}
                                </Select>
                            </Form.Item>
                        </Form>

                        <Flex justify="end" gap={8} style={{ marginTop: 8 }}>
                            <Button onClick={() => setIsAssignModalOpen(false)}>Cancel</Button>
                            <Button onClick={handleSaveAssignAndClose} loading={assignLoading}>Save & Close</Button>
                            <Button type="primary" onClick={handleSaveAndNext} loading={assignLoading}>Save & Log Performance →</Button>
                        </Flex>
                    </div>
                )}

                {assignModalStep === 1 && (
                    <div>
                        <Alert
                            type="success"
                            showIcon
                            message="Machine assigned successfully! You can optionally log the performance for this shift now."
                            style={{ marginBottom: 20 }}
                        />
                        <Form form={performanceForm} layout="vertical">
                            <Form.Item name="efficiencyText" label="Efficiency">
                                <Input placeholder="e.g. 90%, High, Normal" />
                            </Form.Item>
                            <Form.Item name="workHours" label="Work Hours">
                                <Input placeholder="e.g. 8.5" />
                            </Form.Item>
                            <Form.Item name="performance" label="Performance Notes">
                                <Input.TextArea rows={3} placeholder="Notes about this worker's performance today" />
                            </Form.Item>
                        </Form>

                        <Flex justify="end" gap={8} style={{ marginTop: 8 }}>
                            <Button onClick={() => setIsAssignModalOpen(false)}>Skip</Button>
                            <Button type="primary" onClick={handleSavePerformance} loading={assignLoading}>Save Performance</Button>
                        </Flex>
                    </div>
                )}
            </Modal>

        </div>
    );
};

export default ManualPunchAdmin;

import React, { useState, useEffect, useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
    Row,
    Col,
    Typography,
    Card,
    DatePicker,
    TimePicker,
    Button,
    Table,
    Tag,
    Space,
    Input,
    Select,
    Breadcrumb,
    Flex,
    Spin,
    Empty,
    Modal,
    Tooltip,
    Radio,
    Alert,
    Checkbox,
    Grid,
} from "antd";
import {
    ReloadOutlined,
    SearchOutlined,
    UserOutlined,
    CheckCircleOutlined,
    CloseCircleOutlined,
    ClockCircleOutlined,
    CalendarOutlined,
    EyeOutlined,
    HomeOutlined,
    ArrowLeftOutlined,
    ExclamationCircleOutlined,
    EditOutlined,
    FileTextOutlined,
    FilePdfOutlined,
    FileExcelOutlined,
    DownloadOutlined,
    UploadOutlined,
} from "@ant-design/icons";
import dayjs, { Dayjs } from "dayjs";
import quarterOfYear from "dayjs/plugin/quarterOfYear";
import weekOfYear from "dayjs/plugin/weekOfYear";
import advancedFormat from "dayjs/plugin/advancedFormat";
import { usePermissions } from "../../hooks/usePermission";
import { superAdmin, attendanceService } from "../../services/api.services";
import toastService from "../../utils/toastService";
import ImportAttendanceModal from "./components/ImportAttendanceModal";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import ExcelJS from "exceljs";
import { saveAs } from "file-saver";
import { formatWireTime } from "../../utils/timeFormat";

dayjs.extend(quarterOfYear);
dayjs.extend(weekOfYear);
dayjs.extend(advancedFormat);

const { Title, Text } = Typography;
const { RangePicker } = DatePicker;
const { useBreakpoint } = Grid;

type ViewMode = "daily" | "weekly" | "monthly" | "quarterly" | "custom";

// Helper: derive start/end dates from view mode selection
const getDateRange = (
    mode: ViewMode,
    selectedDate: Dayjs,
    dateRange: [Dayjs | null, Dayjs | null]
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
                startDate: selectedDate.startOf("quarter").format(fmt),
                endDate: selectedDate.endOf("quarter").format(fmt),
            };
        case "custom":
            return {
                startDate: dateRange[0]?.format(fmt) || dayjs().subtract(7, "d").format(fmt),
                endDate: dateRange[1]?.format(fmt) || dayjs().format(fmt),
            };
        default:
            return {
                startDate: selectedDate.format(fmt),
                endDate: selectedDate.format(fmt),
            };
    }
};

const AttendanceRegister: React.FC = () => {
    const [viewMode, setViewMode] = useState<ViewMode>("daily");
    const [selectedDate, setSelectedDate] = useState<Dayjs>(dayjs().subtract(1, 'day'));
    const [dateRange, setDateRange] = useState<[Dayjs | null, Dayjs | null]>([
        dayjs().subtract(7, "d").subtract(1, 'day'),
        dayjs().subtract(1, 'day'),
    ]);
    const [filteredStatus, setFilteredStatus] = useState<string[]>([]);
    const [loading, setLoading] = useState(false);
    const [pagination, setPagination] = useState({
        current: 1,
        pageSize: 10,
        total: 0,
    });
    const [empNo, setEmpNo] = useState<string>("");
    const [searchTerm, setSearchTerm] = useState("");

    // New Filter States
    const [departments, setDepartments] = useState<any[]>([]);
    const [designations, setDesignations] = useState<any[]>([]);
    const [categories, setCategories] = useState<any[]>([]);
    const [branches, setBranches] = useState<any[]>([]);
    const [divisions, setDivisions] = useState<any[]>([]);
    const [shifts, setShifts] = useState<any[]>([]);
    
    const [selectedDept, setSelectedDept] = useState<number | null>(null);
    const [selectedDesig, setSelectedDesig] = useState<number | null>(null);
    const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
    const [selectedBranch, setSelectedBranch] = useState<number | null>(null);
    const [selectedDivision, setSelectedDivision] = useState<number | null>(null);
    const [selectedShift, setSelectedShift] = useState<number | null>(null);

    const [rawData, setRawData] = useState<any[]>([]);
    const [managerMode, setManagerMode] = useState(false);
    const [exportFormat, setExportFormat] = useState<"pdf" | "excel">("pdf");
    const [importModalVisible, setImportModalVisible] = useState(false);
    const navigate = useNavigate();
    const screens = useBreakpoint();
    const isMobile = !screens.md;
    const { hasPermission, hasAnyPermission } = usePermissions();

    // The page opens with ATTENDANCE_REGISTER:VIEW_ALL (everyone) or VIEW_TEAM (reporting hierarchy).
    // Button-level gating: import needs ATTENDANCE:IMPORT; export/download needs an EXPORT op.
    const seesEveryone = hasPermission("ATTENDANCE_REGISTER:VIEW_ALL");
    const seesTeam = hasPermission("ATTENDANCE_REGISTER:VIEW_TEAM");
    const canImportAttendance = hasPermission("ATTENDANCE:IMPORT");
    const canExportAttendance = hasAnyPermission([
        "ATTENDANCE_REGISTER:EXPORT",
        "ATTENDANCE:EXPORT",
    ]);

    useEffect(() => {
        const userData = localStorage.getItem("user");
        if (userData) {
            const user = JSON.parse(userData);
            setEmpNo(user.empNo || user.username || "");

            // Manager: enable manager mode if permission
            if (seesEveryone) {
                setManagerMode(true);
            }
        }
        fetchLookups();
    }, [seesEveryone]);

    const fetchLookups = async () => {
        try {
            const results = await Promise.allSettled([
                superAdmin.getCommonLookups("DEPT"),
                superAdmin.getCommonLookups("DESG"),
                superAdmin.getAllCategories(),
                superAdmin.getActiveBranches(),
                superAdmin.getCommonLookups("DIV"),
                superAdmin.getShifts(),
            ]);

            const [deptRes, desigRes, catRes, branchRes, divRes, shiftRes] = results;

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

            if (deptRes.status === "fulfilled" && deptRes.value?.status) {
                setDepartments(processLookup(deptRes.value));
            }
            if (desigRes.status === "fulfilled" && desigRes.value?.status) {
                setDesignations(processLookup(desigRes.value));
            }
            if (catRes.status === "fulfilled") {
                const rawCats = extractApiData(catRes.value);
                setCategories(rawCats.map((c: any) => ({
                    id: c.id ?? c.lookupId,
                    name: c.categoryName ?? c.name ?? c.lookupValue,
                })).filter((c: any) => c.id != null && c.name != null));
            }
            if (branchRes.status === "fulfilled" && branchRes.value?.status) {
                const rawBranches = extractApiData(branchRes.value);
                setBranches(rawBranches.map((b: any) => ({ id: b.branchId || b.id, name: b.branchName || b.name, companyName: b.companyName })));
            }
            if (divRes.status === "fulfilled" && divRes.value?.status) {
                setDivisions(processLookup(divRes.value));
            }
            if (shiftRes.status === "fulfilled" && shiftRes.value?.status) {
                const rawShifts = extractApiData(shiftRes.value);
                setShifts(rawShifts.map((s: any) => ({ id: s.shiftId, name: s.shiftName })));
            }
        } catch (error) {
            console.error("Error fetching lookups:", error);
        }
    };

    const filteredDepartments = useMemo(() => {
        if (!selectedDivision) return departments;
        return departments.filter((d) => d.parentId === selectedDivision);
    }, [departments, selectedDivision]);

    const [empOptions, setEmpOptions] = useState<{ value: string; label: string }[]>([]);

    const handleEmpSearch = async (value: string) => {
        if (value.length >= 3) {
            try {
                const res = await superAdmin.searchEmployeesQuickDebounced(value);
                if (res && res.data) {
                    setEmpOptions(res.data.map((e: any) => ({ value: e.empNo, label: `${e.empName} (${e.empNo})` })));
                }
            } catch { }
        } else {
            setEmpOptions([]);
        }
    };

    const fetchData = useCallback(async (page?: number, pageSize?: number) => {
        if (!empNo) return;
        setLoading(true);
        try {
            const { startDate, endDate } = getDateRange(viewMode, selectedDate, dateRange);
            let records: any[] = [];

            // Permission logic
            if (seesEveryone) {
                // Everyone view: fetch ALL attendances in the date range
                const res: any = await attendanceService.getAllAttendanceRange(startDate, endDate, selectedDept, selectedDesig, selectedCategory, selectedBranch, selectedDivision, selectedShift);
                records = Array.isArray(res?.data) ? res.data : [];
            } else if (seesTeam) {
                // Hierarchy/Manager view: fetch attendance for child employees + self
                const res: any = await attendanceService.getReportingAttendanceRange(empNo, startDate, endDate, selectedDept, selectedDesig, selectedCategory, selectedBranch, selectedDivision, selectedShift);
                records = Array.isArray(res?.data) ? res.data : [];
            } else {
                // Self view: if they somehow end up here without the above permissions, show empty or their own
                const res = await attendanceService.getRangeSummary(empNo, startDate, endDate);
                records = Array.isArray(res?.data) ? res.data : [];
            }
            setRawData(records);
            setPagination(prev => ({
                current: page ?? prev.current,
                pageSize: pageSize ?? prev.pageSize,
                total: records.length,
            }));
        } catch {
            setRawData([]);
            setPagination(prev => ({ ...prev, current: 1, total: 0 }));
        } finally {
            setLoading(false);
        }
    }, [empNo, viewMode, selectedDate, dateRange, seesEveryone, seesTeam, selectedDept, selectedDesig, selectedCategory, selectedBranch, selectedDivision, selectedShift]);

    useEffect(() => {
        if (empNo) fetchData();
    }, [empNo, viewMode, selectedDate, fetchData]);

    // The route guard already requires one of these; this covers a permission removed mid-session.
    if (!seesEveryone && !seesTeam) {
        return (
            <div style={{ padding: 40, textAlign: "center" }}>
                <Card>
                    <Title level={3} type="danger">Access Denied</Title>
                    <Text>You do not have permission to view the Attendance Register.</Text>
                    <div style={{ marginTop: 20 }}>
                        <Button type="primary" onClick={() => navigate("/")}>Return to Dashboard</Button>
                    </div>
                </Card>
            </div>
        );
    }

    const handleViewDetails = (record: any) => {
        navigate(`/attendance/details/${record.empId || record.empNo || empNo}`, {
            state: { date: selectedDate ? selectedDate.format() : null }
        });
    };

    const handleReset = () => {
        setViewMode("daily");
        setSelectedDate(dayjs().subtract(1, 'day'));
        setDateRange([dayjs().subtract(7, "d").subtract(1, 'day'), dayjs().subtract(1, 'day')]);
        setSearchTerm("");
        setSelectedBranch(null);
        setSelectedDivision(null);
        setSelectedDept(null);
        setSelectedDesig(null);
        setSelectedCategory(null);
        setSelectedShift(null);
        setPagination(prev => ({ ...prev, current: 1 }));
    };



    // Search filter
    const filteredData = rawData.filter((r) => {
        if (selectedShift) {
            const shiftObj = shifts.find(s => s.id === selectedShift);
            if (shiftObj && r.shiftName !== shiftObj.name && r.shiftId !== selectedShift) {
                return false;
            }
        }
        if (!searchTerm) return true;
        const q = searchTerm.toLowerCase();
        return (
            (r.empNo || "").toLowerCase().includes(q) ||
            (r.empName || "").toLowerCase().includes(q)
        );
    });

    // Map API response to table row
    let dailyDataSource = filteredData.map((item, idx) => ({
        key: item.summaryId || idx,
        empId: item.empNo,
        empName: item.empName || item.empNo,
        shift: item.shiftName || "—",
        inTime: formatWireTime(item.firstInTime),
        outTime: formatWireTime(item.lastOutTime),
        totalHours:
            item.totalWorkHours != null ? `${item.totalWorkHours.toFixed(1)} h` : "0 h",
        status: item.isLateEntry && item.status === "PRESENT" ? "LATE" : item.status,
        detailedStatus: item.detailedStatus || {},
        overtimeMins: item.overtimeMins || 0,
        permissionMins: item.permissionMins || 0,
        onDutyMins: item.onDutyMins || 0,
        onDutyLocation: item.onDutyLocation,
        // New v1.099 fields
        requiresAction: item.requiresAction || false,
        actionType: item.actionType || null,
        isResolved: item.isResolved || false,
        attendDate: item.attendDate || item.attendanceDate || item.date || "—",
        rawDate: item.attendDate || item.attendanceDate || item.date || null,
        branchId: item.branchId || 1,
    }));

    // Sort by date (chronologically) and then by employee name
    dailyDataSource = dailyDataSource.sort((a: any, b: any) => {
        if (!a.rawDate || !b.rawDate) return 0;
        const dateA = dayjs(a.rawDate);
        const dateB = dayjs(b.rawDate);
        const dateDiff = dateA.diff(dateB, 'day');
        if (dateDiff !== 0) return dateDiff;
        // If same date, sort by employee name
        return (a.empName || "").localeCompare(b.empName || "");
    });

    const presentCount = filteredData.filter((r) => r.status === "PRESENT" || r.status === "P").length;
    const halfDayCount = filteredData.filter((r) => r.status === "HALF_DAY" || r.status === "HALF_DAY_LEAVE" || r.status === "HALF_DAY_ON_DUTY" || r.status === "HALF_DAY_PERMISSION" || r.status === "HD").length;
    const absentCount = filteredData.filter((r) => r.status === "ABSENT" || r.status === "A" || r.status === "ANOMALY").length;
    const weekOffCount = filteredData.filter((r) => r.status === "WEEK_OFF" || r.status === "WEEKOFF" || r.status === "WO").length;
    const holidayCount = filteredData.filter((r) => r.status === "HOLIDAY" || r.status === "NATIONAL_HOLIDAY" || r.status === "NH").length;
    const holidayWorkedCount = filteredData.filter((r) => r.status === "HOLIDAY_WORKED" || r.status === "HW").length;
    const leaveCount = filteredData.filter((r) => r.status === "LEAVE" || r.status === "L" || r.status === "ON_LEAVE").length;
    const onDutyCount = filteredData.filter((r) => r.status === "ON_DUTY" || r.status === "OD" || (r.onDutyMins && r.onDutyMins > 0)).length;
    const lopCount = filteredData.filter((r) => r.status === "ABSENT" || r.status === "ANOMALY" || r.status === "LOP").length;

    const lateCount = filteredData.filter((r) => r.isLateEntry).length;
    const overtimeMins = filteredData.reduce((sum, r) => sum + (r.overtimeMins || 0), 0);
    const overtimeHrs = Math.floor(overtimeMins / 60);
    const needsAttentionCount = filteredData.filter((r) => r.requiresAction === true && r.isResolved !== true).length;

    const statCards = [
        {
            key: "total",
            code: "TOTAL",
            label: "Total Records",
            color: "blue",
            count: filteredData.length,
        },
        {
            key: "P",
            code: "P",
            label: "Present",
            color: "green",
            count: presentCount,
        },
        {
            key: "HD",
            code: "HD",
            label: "Half day",
            color: "gold",
            count: halfDayCount,
        },
        {
            key: "A",
            code: "A",
            label: "Absent",
            color: "red",
            count: absentCount,
        },
        {
            key: "WO",
            code: "WO",
            label: "Week off",
            color: "default",
            count: weekOffCount,
        },
        {
            key: "NH",
            code: "NH",
            label: "National / declared holiday",
            color: "blue",
            count: holidayCount,
        },
        {
            key: "HW",
            code: "HW",
            label: "Holiday worked",
            color: "purple",
            count: holidayWorkedCount,
        },
        {
            key: "L",
            code: "L",
            label: "Leave",
            color: "orange",
            count: leaveCount,
        },
        {
            key: "OD",
            code: "OD",
            label: "On duty",
            color: "cyan",
            count: onDutyCount,
        },
        {
            key: "LOP",
            code: "LOP",
            label: "Loss of pay",
            color: "volcano",
            count: lopCount,
        },
    ];

    const dailyColumns = [
        { title: "Emp ID", dataIndex: "empId", key: "empId", width: 100, align: "center" },
        { title: "Date", dataIndex: "attendDate", key: "attendDate", width: 120, align: "center" },
        {
            title: "Employee Name",
            dataIndex: "empName",
            key: "empName",
            width: 250,
            render: (text: string, record: any) => (
                <Space style={{ cursor: "pointer" }} onClick={() => handleViewDetails(record)}>
                    <UserOutlined style={{ color: "#1890ff" }} />
                    <span style={{ fontWeight: 500, color: "#1890ff" }}>{text}</span>
                </Space>
            ),
        },
        { title: "Shift", dataIndex: "shift", key: "shift", width: 140 },
        { title: "In Time", dataIndex: "inTime", key: "inTime", width: 100, align: "center" },
        { title: "Out Time", dataIndex: "outTime", key: "outTime", width: 100, align: "center" },
        { title: "Work Hours", dataIndex: "totalHours", key: "totalHours", width: 110, align: "center" },
        {
            title: (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <div>Status</div>
                    {filteredStatus.length > 0 && (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
                            {filteredStatus.map(s => {
                                let color = "green";
                                if (s === "ABSENT" || s === "MISSED_OUT" || s === "MISSED_IN") color = "red";
                                else if (s === "LATE" || s === "LATE_ENTRY") color = "gold";
                                else if (s === "ON_DUTY") color = "blue";
                                else if (s === "HALF_DAY") color = "orange";
                                else if (s === "ANOMALY") color = "purple";
                                else if (s.includes("EARLY")) color = "cyan";

                                return (
                                    <Tag key={s} color={color} style={{ margin: 0, fontSize: 9, padding: '0 4px', lineHeight: '14px', border: 'none' }}>
                                        {s.replace(/_/g, ' ')}
                                    </Tag>
                                );
                            })}
                        </div>
                    )}
                </div>
            ),
            dataIndex: "status",
            key: "status",
            filteredValue: filteredStatus,
            className: "compact-filter-column",
            width: 140,
            align: "left",
            filterDropdown: ({ setSelectedKeys, selectedKeys, confirm, clearFilters }: any) => {
                const options = [
                    { text: "Present", value: "PRESENT" },
                    { text: "Absent", value: "ABSENT" },
                    { text: "Late", value: "LATE" },
                    { text: "Half Day", value: "HALF_DAY" },
                    { text: "On Duty", value: "ON_DUTY" },
                    { text: "Anomaly", value: "ANOMALY" },
                    { text: "Late Entry", value: "LATE_ENTRY" },
                    { text: "Early Punch In", value: "EARLY_PUNCH_IN_ALLOWED" },
                    { text: "Early Punch Out", value: "EARLY_PUNCH_OUT_ALLOWED" },
                ];
                return (
                    <div style={{ padding: 12 }}>
                        <Checkbox.Group
                            style={{ display: 'flex', flexDirection: 'column', gap: 10, maxHeight: 280, overflowY: 'auto', overflowX: 'hidden', paddingRight: 8 }}
                            value={selectedKeys}
                            onChange={(list) => {
                                if (list.length <= 3) {
                                    setSelectedKeys(list);
                                }
                            }}
                        >
                            {options.map(opt => (
                                <Checkbox
                                    key={opt.value}
                                    value={opt.value}
                                    disabled={selectedKeys.length >= 3 && !selectedKeys.includes(opt.value)}
                                    style={{ marginInlineStart: 0 }}
                                >
                                    {opt.text}
                                </Checkbox>
                            ))}
                        </Checkbox.Group>
                        <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid #f0f0f0', paddingTop: 10, marginTop: 10 }}>
                            <Button type="link" size="small" onClick={() => { clearFilters && clearFilters(); confirm(); }} style={{ padding: 0 }}>Reset</Button>
                            <Button type="primary" size="small" onClick={() => confirm()}>OK</Button>
                        </div>
                    </div>
                );
            },
            onFilter: (value: any, record: any) => {
                const ds = record.detailedStatus || {};
                let effectiveStatus: string = record.isLateEntry && record.status === "PRESENT" ? "LATE" : (record.status || "");
                if (ds.detailStatus && ds.detailStatus !== "NORMAL") {
                    effectiveStatus = ds.detailStatus;
                }
                return effectiveStatus === value;
            },
            render: (status: string, record: any) => {
                const detailedStatus = record.detailedStatus || {};
                let color = "green";
                let icon = <CheckCircleOutlined />;
                let displayStatus = status;

                // Determine which status to display (detail status takes priority if exists)
                if (record.requiresAction && !record.isResolved) {
                    displayStatus = "PENDING HR";
                    color = "magenta";
                    icon = <ExclamationCircleOutlined />;
                } else if (detailedStatus.detailStatus && detailedStatus.detailStatus !== "NORMAL") {
                    displayStatus = detailedStatus.detailStatus.replace(/_/g, " ");

                    if (detailedStatus.missedOut || detailedStatus.detailStatus === "MISSED_OUT") {
                        color = "red"; icon = <CloseCircleOutlined />;
                    } else if (detailedStatus.missedIn || detailedStatus.detailStatus === "MISSED_IN") {
                        color = "red"; icon = <CloseCircleOutlined />;
                        displayStatus = "MISSED IN";
                    } else if (detailedStatus.lateEntry || detailedStatus.detailStatus === "LATE_ENTRY") {
                        color = "gold"; icon = <ClockCircleOutlined />;
                        displayStatus = detailedStatus.minutesLate
                            ? `Late ${detailedStatus.minutesLate}m`
                            : "Late Entry";
                    } else if (detailedStatus.detailStatus === "EARLY_PUNCH_IN_ALLOWED" || detailedStatus.detailStatus === "EARLY_PUNCH_OUT_ALLOWED") {
                        color = "cyan"; icon = <ClockCircleOutlined />;
                    } else if (detailedStatus.earlyPunchIn || detailedStatus.earlyPunchOut) {
                        color = "orange"; icon = <ClockCircleOutlined />;
                    } else if (detailedStatus.earlyPunchInWithGrace || detailedStatus.earlyPunchOutWithGrace) {
                        color = "gold"; icon = <ClockCircleOutlined />;
                    }
                } else {
                    // Standard status colors
                    if (status === "ABSENT") { color = "red"; icon = <CloseCircleOutlined />; }
                    else if (status === "LATE") { color = "gold"; icon = <ClockCircleOutlined />; }
                    else if (status === "ON_DUTY") { color = "blue"; icon = <CalendarOutlined />; }
                    else if (status === "HALF_DAY") { color = "orange"; icon = <ClockCircleOutlined />; }
                    else if (status === "ANOMALY") { color = "purple"; icon = <ExclamationCircleOutlined />; }
                }

                return (
                    <Space direction="vertical" size={4}>
                        <Tag icon={icon} color={color}>{displayStatus}</Tag>
                        {record.permissionMins > 0 && (
                            <Text type="secondary" style={{ fontSize: "10px" }}>
                                Permission: {record.permissionMins}m
                            </Text>
                        )}
                        {record.onDutyMins > 0 && (
                            <Text type="secondary" style={{ fontSize: "10px" }}>
                                {record.onDutyLocation ? `${record.onDutyLocation}` : "On Duty"}
                            </Text>
                        )}
                    </Space>
                );
            },
        },
        {
            title: "Actions",
            key: "action",
            width: 80,
            align: "center",
            render: (_: any, record: any) => (
                <Tooltip title="View Details">
                    <Button type="text" icon={<EyeOutlined style={{ color: "#1890ff", fontSize: 16 }} />} onClick={() => handleViewDetails(record)} />
                </Tooltip>
            ),
        },
    ];

    const getDatePicker = () => {
        switch (viewMode) {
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
                        value={dateRange}
                        onChange={(dates) => setDateRange(dates as any)}
                        style={{ width: 260 }}
                    />
                );
            default:
                return null;
        }
    };

    const getTitle = () => {
        if (viewMode === "daily") return `Attendance for ${selectedDate.format("DD MMMM YYYY")}`;
        if (viewMode === "monthly") return `Summary for ${selectedDate.format("MMMM YYYY")}`;
        if (viewMode === "quarterly")
            return `Summary for Q${(selectedDate as any).quarter()} ${selectedDate.year()}`;
        if (viewMode === "weekly")
            return `Summary for Week ${(selectedDate as any).week()}, ${selectedDate.year()}`;
        return "Attendance Custom Range Summary";
    };

    const exportToPDF = () => {
        const doc = new jsPDF({ orientation: "landscape" });
        const pageWidth = doc.internal.pageSize.getWidth();
        
        // Header Banner
        doc.setFontSize(20);
        doc.setTextColor(24, 43, 73);
        doc.setFont("helvetica", "bold");
        doc.text("Ashok Textile Mills Pvt Ltd", 14, 18);
        
        doc.setFontSize(14);
        doc.setTextColor(71, 85, 105);
        doc.setFont("helvetica", "normal");
        doc.text(getTitle(), 14, 26);
        
        doc.setFontSize(9);
        doc.setTextColor(100, 116, 139);
        const isFiltered = (selectedBranch || selectedDivision || selectedDept || selectedDesig || selectedCategory || searchTerm);
        
        let filterText = `Report Period: ${isFiltered ? 'Filtered Results' : 'System-wide'}`;
        if (selectedBranch) {
            const selectedBranchObj = branches.find(b => b.id === selectedBranch);
            if (selectedBranchObj) {
                filterText += ` | Branch: ${selectedBranchObj.name}`;
            }
        }
        
        doc.text(filterText, 14, 33);

        // Summary section
        const metrics = [
            { label: 'Total Records', value: filteredData.length, color: [24, 144, 255] },
            { label: 'Present', value: presentCount, color: [56, 158, 13] },
            { label: 'Half day', value: halfDayCount, color: [250, 173, 20] },
            { label: 'Absent', value: absentCount, color: [207, 19, 34] },
            { label: 'Week off', value: weekOffCount, color: [100, 116, 139] },
            { label: 'Holiday', value: holidayCount, color: [22, 119, 255] },
            { label: 'Holiday worked', value: holidayWorkedCount, color: [114, 46, 209] },
            { label: 'Leave', value: leaveCount, color: [250, 140, 22] },
            { label: 'On duty', value: onDutyCount, color: [19, 194, 194] },
            { label: 'Loss of pay', value: lopCount, color: [245, 34, 45] },
        ];

        const boxY = 40;
        const boxHeight = 16;
        const gap = 4;
        const totalGaps = (metrics.length - 1) * gap;
        const boxWidth = (pageWidth - 28 - totalGaps) / Math.max(6, metrics.length);

        metrics.forEach((m, idx) => {
            const x = 14 + idx * (boxWidth + gap);
            doc.setFillColor(248, 250, 252);
            doc.setDrawColor(226, 232, 240);
            doc.roundedRect(x, boxY, boxWidth, boxHeight, 2, 2, "FD");

            doc.setFontSize(7);
            doc.setTextColor(100, 116, 139);
            doc.text(m.label, x + 4, boxY + 6);

            doc.setFontSize(11);
            doc.setTextColor(m.color[0], m.color[1], m.color[2]);
            doc.text(String(m.value), x + 4, boxY + 13);
        });

        const tableColumn = ["Emp ID", "Date", "Employee Name", "Shift", "In Time", "Out Time", "Work Hours", "Status"];
        const tableRows: any[] = [];

        dailyDataSource.forEach(record => {
            const ticketData = [
                record.empId,
                record.attendDate,
                record.empName,
                record.shift,
                record.inTime,
                record.outTime,
                record.totalHours,
                record.status
            ];
            tableRows.push(ticketData);
        });

        autoTable(doc, {
            head: [tableColumn],
            body: tableRows,
            startY: 65,
            styles: {
                fontSize: 8,
                cellPadding: 2.5,
                textColor: [30, 41, 59],
                lineColor: [226, 232, 240],
                lineWidth: 0.2,
            },
            headStyles: {
                fillColor: [24, 43, 73],
                textColor: [255, 255, 255],
                fontStyle: "bold",
                fontSize: 8.5,
            },
            bodyStyles: {
                textColor: [71, 85, 105],
            },
            alternateRowStyles: {
                fillColor: [248, 250, 252],
            },
            margin: { left: 14, right: 14 },
        });

        let finalY = (doc as any).lastAutoTable.finalY || 40;
        const currentPageHeight = doc.internal.pageSize.getHeight();
        if (finalY + 50 > currentPageHeight) {
            doc.addPage();
            finalY = 40;
        } else {
            finalY += 40;
        }

        doc.setFontSize(10);
        doc.setTextColor(24, 43, 73);
        doc.setFont("helvetica", "bold");
        
        const lineY = finalY - 8;
        doc.setDrawColor(100);
        doc.setLineWidth(0.5);
        
        // Supervisor (Left)
        doc.text("Supervisor", 40, finalY, { align: "center" });
        doc.line(20, lineY, 60, lineY);
        
        // Manager (Center)
        doc.text("Manager", pageWidth / 2, finalY, { align: "center" });
        doc.line(pageWidth / 2 - 25, lineY, pageWidth / 2 + 25, lineY);
        
        // General Manager (Right)
        doc.text("General Manager", pageWidth - 40, finalY, { align: "center" });
        doc.line(pageWidth - 65, lineY, pageWidth - 15, lineY);

        doc.save(`Attendance_Register_${dayjs().format('YYYYMMDD_HHmm')}.pdf`);
    };

    const exportToExcel = async () => {
        const workbook = new ExcelJS.Workbook();
        const worksheet = workbook.addWorksheet('Attendance Register');

        worksheet.columns = [
            { header: 'Emp ID', key: 'empId', width: 15 },
            { header: 'Date', key: 'attendDate', width: 15 },
            { header: 'Employee Name', key: 'empName', width: 30 },
            { header: 'Shift', key: 'shift', width: 20 },
            { header: 'In Time', key: 'inTime', width: 15 },
            { header: 'Out Time', key: 'outTime', width: 15 },
            { header: 'Work Hours', key: 'totalHours', width: 15 },
            { header: 'Status', key: 'status', width: 20 }
        ];

        dailyDataSource.forEach(record => {
            worksheet.addRow({
                empId: record.empId,
                attendDate: record.attendDate,
                empName: record.empName,
                shift: record.shift,
                inTime: record.inTime,
                outTime: record.outTime,
                totalHours: record.totalHours,
                status: record.status
            });
        });

        worksheet.getRow(1).font = { bold: true };

        const buffer = await workbook.xlsx.writeBuffer();
        const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
        saveAs(blob, `Attendance_Register_${dayjs().format('YYYYMMDD_HHmm')}.xlsx`);
    };

    return (
        <div style={{ padding: 24 }}>
            {/* Header */}
            <Row gutter={[16, 16]} align="middle" style={{ marginBottom: 24 }}>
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
                                {canImportAttendance && (
                                <Button
                                    type="primary"
                                    icon={<UploadOutlined />}
                                    onClick={() => setImportModalVisible(true)}
                                    size="small"
                                    style={{ backgroundColor: '#1890ff', borderColor: '#1890ff' }}
                                >
                                    Import attendance
                                </Button>
                                )}
                            </Flex>
                            <div>
                                <Title level={3} style={{ margin: 0 }}>
                                    Attendance Register
                                </Title>
                                <Breadcrumb
                                    style={{ marginTop: "4px" }}
                                    items={[
                                        { title: <HomeOutlined />, onClick: () => navigate("/") },
                                        { title: "Attendance", onClick: () => navigate("/attendance") },
                                        { title: "Attendance Register" },
                                    ]}
                                />
                            </div>
                            <Flex gap="middle" align="center" justify="center" wrap="wrap">
                                <Space align="center">
                                    <Text strong style={{ fontSize: 13, color: '#595959' }}>Format:</Text>
                                    <Select
                                        value={exportFormat}
                                        onChange={(val) => setExportFormat(val)}
                                        options={[
                                            { value: "pdf", label: "PDF" },
                                            { value: "excel", label: "Excel" }
                                        ]}
                                        style={{ width: 110 }}
                                        size="small"
                                    />
                                    {canExportAttendance && (
                                    <Button
                                        type="primary"
                                        icon={<DownloadOutlined />}
                                        onClick={() => exportFormat === "pdf" ? exportToPDF() : exportToExcel()}
                                        disabled={dailyDataSource.length === 0}
                                        size="small"
                                    >
                                        Download
                                    </Button>
                                    )}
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
                                        Attendance Register
                                    </Title>
                                    <Breadcrumb
                                        style={{ marginTop: "4px" }}
                                        items={[
                                            { title: <HomeOutlined />, onClick: () => navigate("/") },
                                            { title: "Attendance", onClick: () => navigate("/attendance") },
                                            { title: "Attendance Register" },
                                        ]}
                                    />
                                </div>
                            </Flex>
                            <Flex gap="middle" align="center">
                                {canImportAttendance && (
                                <Button
                                    type="primary"
                                    icon={<UploadOutlined />}
                                    onClick={() => setImportModalVisible(true)}
                                    style={{ backgroundColor: '#1890ff', borderColor: '#1890ff' }}
                                >
                                    Import attendance
                                </Button>
                                )}
                                <Space align="center">
                                    <Text strong style={{ fontSize: 13, color: '#595959' }}>Format:</Text>
                                    <Select
                                        value={exportFormat}
                                        onChange={(val) => setExportFormat(val)}
                                        options={[
                                            { value: "pdf", label: "PDF" },
                                            { value: "excel", label: "Excel" }
                                        ]}
                                        style={{ width: 130 }}
                                    />
                                    {canExportAttendance && (
                                    <Button
                                        type="primary"
                                        icon={<DownloadOutlined />}
                                        onClick={() => exportFormat === "pdf" ? exportToPDF() : exportToExcel()}
                                        disabled={dailyDataSource.length === 0}
                                    >
                                        Download
                                    </Button>
                                    )}
                                </Space>
                            </Flex>
                        </Flex>
                    )}
                </Col>
            </Row>

            {/* Controls */}
            <Card variant="borderless" style={{ marginBottom: 24 }}>
                <div style={{ display: "flex", alignItems: "flex-end", gap: 16, flexWrap: "wrap" }}>
                    <div>
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500 }}>View Mode</div>
                        <Select
                            value={viewMode}
                            onChange={(value) => setViewMode(value)}
                            style={{ width: 120 }}
                            options={[
                                { value: "daily", label: "Daily" },
                                { value: "weekly", label: "Weekly" },
                                { value: "monthly", label: "Monthly" },
                                { value: "quarterly", label: "3 Months" },
                                { value: "custom", label: "Custom" },
                            ]}
                        />
                    </div>

                    <div>
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500 }}>Select Period</div>
                        {getDatePicker()}
                    </div>

                    <div>
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500 }}>Branch</div>
                        <Select
                            placeholder="All Branches"
                            allowClear
                            showSearch
                            optionFilterProp="label"
                            style={{ width: 160 }}
                            value={selectedBranch}
                            onChange={(v) => setSelectedBranch(v ?? null)}
                            options={branches.map((b) => ({ label: b.name, value: b.id }))}
                        />
                    </div>

                    <div>
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500 }}>Division</div>
                        <Select
                            placeholder="All Divisions"
                            allowClear
                            showSearch
                            optionFilterProp="label"
                            style={{ width: 160 }}
                            value={selectedDivision}
                            onChange={(v) => {
                                setSelectedDivision(v ?? null);
                                setSelectedDept(null);
                            }}
                            options={divisions.map((d) => ({ label: d.name, value: d.id }))}
                        />
                    </div>

                    <div>
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500 }}>Shift</div>
                        <Select
                            placeholder="All Shifts"
                            allowClear
                            showSearch
                            optionFilterProp="label"
                            style={{ width: 160 }}
                            value={selectedShift}
                            onChange={(v) => setSelectedShift(v ?? null)}
                            options={shifts.map((s) => ({ label: s.name, value: s.id }))}
                        />
                    </div>

                    <div>
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500 }}>Department</div>
                        <Select
                            placeholder="All Departments"
                            allowClear
                            showSearch
                            optionFilterProp="label"
                            style={{ width: 160 }}
                            value={selectedDept}
                            onChange={(v) => setSelectedDept(v ?? null)}
                            options={filteredDepartments.map((d) => ({ label: d.name, value: d.id }))}
                        />
                    </div>

                    <div>
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500 }}>Designation</div>
                        <Select
                            placeholder="All Designations"
                            allowClear
                            showSearch
                            optionFilterProp="label"
                            style={{ width: 160 }}
                            value={selectedDesig}
                            onChange={(v) => setSelectedDesig(v ?? null)}
                            options={designations.map((d) => ({ label: d.name, value: d.id }))}
                        />
                    </div>

                    <div>
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500 }}>Salary Category</div>
                        <Select
                            placeholder="All Categories"
                            allowClear
                            showSearch
                            optionFilterProp="label"
                            style={{ width: 160 }}
                            value={selectedCategory}
                            onChange={(v) => setSelectedCategory(v ?? null)}
                            options={categories.map((c) => ({ label: c.name, value: c.id }))}
                        />
                    </div>

                    <div style={{ width: 180 }}>
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500 }}>Search Employee</div>
                        <Input
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            onPressEnter={() => fetchData(1, pagination.pageSize)}
                            prefix={<SearchOutlined />}
                            placeholder="Search employee name or ID..."
                            allowClear
                            autoComplete="off"
                            style={{ width: "100%", height: "32px" }}
                        />
                    </div>

                    <div>
                        <Space>
                            <Button type="primary" icon={<SearchOutlined />} onClick={() => fetchData(1, pagination.pageSize)} loading={loading}>
                                Apply
                            </Button>
                            <Button icon={<ReloadOutlined />} onClick={handleReset}>
                                Reset
                            </Button>
                        </Space>
                    </div>
                </div>
            </Card>

            {/* Stats Cards - Single row matching Monthly Summary labels */}
            <div
                style={{
                    display: "flex",
                    flexDirection: "row",
                    alignItems: "stretch",
                    gap: 8,
                    marginBottom: 20,
                    width: "100%",
                    overflowX: "auto",
                    paddingBottom: 4,
                }}
            >
                {statCards.map((item) => (
                    <Card
                        key={item.key}
                        variant="borderless"
                        style={{
                            flex: "1 1 0",
                            minWidth: 0,
                            borderRadius: 8,
                            boxShadow: "0 1px 2px rgba(0, 0, 0, 0.04)",
                            border: "1px solid #f0f0f0",
                            backgroundColor: "#ffffff",
                        }}
                        styles={{
                            body: {
                                padding: "8px 10px 8px 10px",
                                display: "flex",
                                flexDirection: "column",
                                justifyContent: "space-between",
                                height: "100%",
                            },
                        }}
                    >
                        <Tooltip title={item.label}>
                            <div style={{ display: "flex", alignItems: "center", gap: 5, marginBottom: 4, width: "100%", overflow: "hidden" }}>
                                <Tag
                                    color={item.color}
                                    style={{
                                        margin: 0,
                                        padding: "0 4px",
                                        fontSize: 10,
                                        lineHeight: "16px",
                                        fontWeight: 700,
                                        borderRadius: 3,
                                        flexShrink: 0,
                                    }}
                                >
                                    {item.code}
                                </Tag>
                                <span
                                    style={{
                                        fontSize: 11,
                                        color: "#595959",
                                        fontWeight: 500,
                                        whiteSpace: "nowrap",
                                        overflow: "hidden",
                                        textOverflow: "ellipsis",
                                        flex: 1,
                                    }}
                                >
                                    {item.label}
                                </span>
                            </div>
                        </Tooltip>
                        <div
                            style={{
                                fontSize: 18,
                                fontWeight: 700,
                                color: "#1f1f1f",
                                lineHeight: "24px",
                                paddingLeft: 2,
                            }}
                        >
                            {item.count}
                        </div>
                    </Card>
                ))}
            </div>

            {/* Register Table */}
            <Card
                variant="borderless"
                title={getTitle()}
            >
                {loading ? (
                    <div style={{ textAlign: "center", padding: 40 }}>
                        <Spin size="large" />
                    </div>
                ) : dailyDataSource.length === 0 ? (
                    <Empty description="No attendance records found for this period" />
                ) : (
                    <Table
                        columns={dailyColumns as any}
                        dataSource={dailyDataSource}
                        pagination={{
                            current: pagination.current,
                            pageSize: pagination.pageSize,
                            total: dailyDataSource.length,
                            showSizeChanger: true,
                            pageSizeOptions: ["10", "20", "50", "100"],
                            showTotal: (total, range) => `${range[0]}-${range[1]} of ${total} records`,
                            onChange: (page, pageSize) => {
                                setPagination(prev => ({ ...prev, current: page, pageSize }));
                                fetchData(page, pageSize);
                            },
                            onShowSizeChange: (_current, size) => {
                                setPagination(prev => ({ ...prev, current: 1, pageSize: size }));
                                fetchData(1, size);
                            },
                        }}
                        onChange={(_pagination, filters) => {
                            if (filters.status) {
                                const newStatus = filters.status.slice(0, 3);
                                setFilteredStatus(newStatus as string[]);
                            } else {
                                setFilteredStatus([]);
                            }
                        }}
                    />
                )}
            </Card>



            {/* Import Attendance Modal */}
            <ImportAttendanceModal
                open={importModalVisible}
                onClose={() => setImportModalVisible(false)}
                onImportComplete={() => {
                    setImportModalVisible(false);
                    fetchData();
                }}
            />
        </div>
    );
};

export default AttendanceRegister;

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
    AutoComplete,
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
    const { hasPermission } = usePermissions();

    useEffect(() => {
        const userData = localStorage.getItem("user");
        if (userData) {
            const user = JSON.parse(userData);
            setEmpNo(user.empNo || user.username || "");

            // Manager: enable manager mode if permission
            if (hasPermission("ATTENDANCE:ADMIN")) {
                setManagerMode(true);
            }
        }
        fetchLookups();
    }, [hasPermission]);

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

    const fetchData = useCallback(async () => {
        if (!empNo) return;
        setLoading(true);
        try {
            const { startDate, endDate } = getDateRange(viewMode, selectedDate, dateRange);
            let records: any[] = [];

            // Permission logic
            if (hasPermission("ATTENDANCE:ADMIN")) {
                // Admin view: fetch ALL attendances in the date range
                const res: any = await attendanceService.getAllAttendanceRange(startDate, endDate, selectedDept, selectedDesig, selectedCategory, selectedBranch, selectedDivision, selectedShift);
                records = Array.isArray(res?.data) ? res.data : [];
            } else if (hasPermission("ATTENDANCE:VIEW_ALL")) {
                // Hierarchy/Manager view: fetch attendance for child employees + self
                const res: any = await attendanceService.getReportingAttendanceRange(empNo, startDate, endDate, selectedDept, selectedDesig, selectedCategory, selectedBranch, selectedDivision, selectedShift);
                records = Array.isArray(res?.data) ? res.data : [];
            } else {
                // Self view: if they somehow end up here without the above permissions, show empty or their own
                const res = await attendanceService.getRangeSummary(empNo, startDate, endDate);
                records = Array.isArray(res?.data) ? res.data : [];
            }
            setRawData(records);
        } catch {
            setRawData([]);
        } finally {
            setLoading(false);
        }
    }, [empNo, viewMode, selectedDate, dateRange, hasPermission, selectedDept, selectedDesig, selectedCategory, selectedBranch, selectedDivision, selectedShift]);

    useEffect(() => {
        if (empNo) fetchData();
    }, [empNo, viewMode, selectedDate, fetchData]);

    // Role verification: Admin or View All only
    if (!hasPermission("ATTENDANCE:ADMIN") && !hasPermission("ATTENDANCE:VIEW_ALL")) {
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

    const presentCount = filteredData.filter((r) => r.status === "PRESENT").length;
    const absentCount = filteredData.filter((r) => r.status === "ABSENT").length;
    const lateCount = filteredData.filter((r) => r.isLateEntry).length;
    const overtimeMins = filteredData.reduce((sum, r) => sum + (r.overtimeMins || 0), 0);
    const overtimeHrs = Math.floor(overtimeMins / 60);
    const needsAttentionCount = filteredData.filter((r) => r.requiresAction === true && r.isResolved !== true).length;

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
            width: 120,
            align: "center",
            render: (_: any, record: any) => (
                <Space>
                    <Tooltip title="View Details">
                        <Button type="text" icon={<EyeOutlined />} onClick={() => handleViewDetails(record)} />
                    </Tooltip>
                    {record.isResolved && (
                        <Tooltip title="Resolved">
                            <CheckCircleOutlined style={{ color: "#52c41a", fontSize: 16, padding: "4px 8px" }} />
                        </Tooltip>
                    )}
                </Space>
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
            { label: 'Late', value: lateCount, color: [250, 173, 20] },
            { label: 'Absent', value: absentCount, color: [207, 19, 34] },
            { label: 'Overtime Hrs', value: `${overtimeHrs}h`, color: [114, 46, 209] }
        ];
        if (needsAttentionCount > 0) {
            metrics.push({ label: 'Needs Attention', value: needsAttentionCount, color: [250, 140, 22] });
        }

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
                                <Button
                                    type="primary"
                                    icon={<UploadOutlined />}
                                    onClick={() => setImportModalVisible(true)}
                                    size="small"
                                    style={{ backgroundColor: '#1890ff', borderColor: '#1890ff' }}
                                >
                                    Import attendance
                                </Button>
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
                                    <Button
                                        type="primary"
                                        icon={<DownloadOutlined />}
                                        onClick={() => exportFormat === "pdf" ? exportToPDF() : exportToExcel()}
                                        disabled={dailyDataSource.length === 0}
                                        size="small"
                                    >
                                        Download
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
                                <Button
                                    type="primary"
                                    icon={<UploadOutlined />}
                                    onClick={() => setImportModalVisible(true)}
                                    style={{ backgroundColor: '#1890ff', borderColor: '#1890ff' }}
                                >
                                    Import attendance
                                </Button>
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
                                    <Button
                                        type="primary"
                                        icon={<DownloadOutlined />}
                                        onClick={() => exportFormat === "pdf" ? exportToPDF() : exportToExcel()}
                                        disabled={dailyDataSource.length === 0}
                                    >
                                        Download
                                    </Button>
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

                    <div style={{ flex: 1 }}>
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500 }}>Search</div>
                        <Input
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            onPressEnter={fetchData}
                            prefix={<SearchOutlined />}
                            placeholder="Search employee name or ID..."
                            allowClear
                            style={{ width: "100%", height: "32px" }}
                        />
                    </div>

                    <div>
                        <Space>
                            <Button type="primary" icon={<SearchOutlined />} onClick={fetchData} loading={loading}>
                                Apply
                            </Button>
                            <Button icon={<ReloadOutlined />} onClick={handleReset}>
                                Reset
                            </Button>
                        </Space>
                    </div>
                </div>
            </Card>

            {/* Stats Cards */}
            <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
                <Col xs={12} sm={6} md={4} lg={4}>
                    <Card variant="borderless" styles={{ body: { padding: "16px 24px" } }}>
                        <div style={{ color: "#595959", fontSize: 12, fontWeight: 500, marginBottom: 4 }}>Total Records</div>
                        <div style={{ fontSize: 24, fontWeight: 600, color: "#262626" }}>{filteredData.length}</div>
                    </Card>
                </Col>
                <Col xs={12} sm={6} md={4} lg={4}>
                    <Card variant="borderless" styles={{ body: { padding: "16px 24px" } }}>
                        <div style={{ color: "#595959", fontSize: 12, fontWeight: 500, marginBottom: 4 }}>Present</div>
                        <div style={{ fontSize: 24, fontWeight: 600, color: "#262626", display: "flex", alignItems: "center", gap: 8 }}>
                            <CheckCircleOutlined style={{ color: "#3f8600", fontSize: 20 }} />
                            {presentCount}
                        </div>
                    </Card>
                </Col>
                <Col xs={12} sm={6} md={4} lg={4}>
                    <Card variant="borderless" styles={{ body: { padding: "16px 24px" } }}>
                        <div style={{ color: "#595959", fontSize: 12, fontWeight: 500, marginBottom: 4 }}>Late</div>
                        <div style={{ fontSize: 24, fontWeight: 600, color: "#262626", display: "flex", alignItems: "center", gap: 8 }}>
                            <ClockCircleOutlined style={{ color: "#faad14", fontSize: 20 }} />
                            {lateCount}
                        </div>
                    </Card>
                </Col>
                <Col xs={12} sm={6} md={4} lg={4}>
                    <Card variant="borderless" styles={{ body: { padding: "16px 24px" } }}>
                        <div style={{ color: "#595959", fontSize: 12, fontWeight: 500, marginBottom: 4 }}>Absent</div>
                        <div style={{ fontSize: 24, fontWeight: 600, color: "#262626", display: "flex", alignItems: "center", gap: 8 }}>
                            <CloseCircleOutlined style={{ color: "#cf1322", fontSize: 20 }} />
                            {absentCount}
                        </div>
                    </Card>
                </Col>
                <Col xs={12} sm={6} md={4} lg={4}>
                    <Card variant="borderless" styles={{ body: { padding: "16px 24px" } }}>
                        <div style={{ color: "#595959", fontSize: 12, fontWeight: 500, marginBottom: 4 }}>Overtime Hrs</div>
                        <div style={{ fontSize: 24, fontWeight: 600, color: "#262626", display: "flex", alignItems: "center", gap: 8 }}>
                            <ClockCircleOutlined style={{ color: "#722ed1", fontSize: 20 }} />
                            {overtimeHrs > 0 ? `${overtimeHrs}h` : "0h"}
                        </div>
                    </Card>
                </Col>

                <Col xs={12} sm={6} md={4} lg={4}>
                    <Card
                        variant="borderless"
                        styles={{ body: { padding: "16px 24px" } }}
                        style={{ borderColor: needsAttentionCount > 0 ? "#faad14" : undefined }}
                    >
                        <div style={{ color: "#595959", fontSize: 12, fontWeight: 500, marginBottom: 4 }}>Needs Attention</div>
                        <div style={{ fontSize: 24, fontWeight: 600, color: needsAttentionCount > 0 ? "#d46b08" : "#262626", display: "flex", alignItems: "center", gap: 8 }}>
                            <ExclamationCircleOutlined style={{ color: needsAttentionCount > 0 ? "#faad14" : "#d9d9d9", fontSize: 20 }} />
                            {needsAttentionCount}
                        </div>
                    </Card>
                </Col>
            </Row>

            {/* Register Table */}
            <Card
                bordered={false}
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
                        pagination={{ defaultPageSize: 10, showSizeChanger: true, pageSizeOptions: ["10", "20", "50", "100"] }}
                        onChange={(pagination, filters) => {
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

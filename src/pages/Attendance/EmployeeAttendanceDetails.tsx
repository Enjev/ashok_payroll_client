import React, { useState, useEffect, useCallback, useRef } from 'react';
import { toast } from 'react-toastify';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import {
    Switch,
    Table,
    Tag,
    Typography,
    Row,
    Col,
    Card,
    Calendar,
    Badge,
    Space,
    Button,
    Breadcrumb,
    Divider,
    Flex,
    Spin,
    Empty,
    Tooltip,
    Tabs,
    DatePicker,
    Dropdown,
    Modal,
    List,
    Form,
    Input,
    TimePicker,
    Checkbox,
    Grid,
    Select,
} from 'antd';
import {
    CheckCircleOutlined,
    ClockCircleOutlined,
    CloseCircleOutlined,
    CalendarOutlined,
    TableOutlined,
    ArrowLeftOutlined,
    UserOutlined,
    HomeOutlined,
    HistoryOutlined,
    MoreOutlined,
} from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import type { MenuProps } from 'antd';
import type { Dayjs } from 'dayjs';
import dayjs from 'dayjs';
import { attendanceService, superAdmin } from '../../services/api.services';
import { usePermissions } from '../../hooks/usePermission';
import { formatWireTime } from "../../utils/timeFormat";
import { readLinkedContext } from "../../utils/linkedContext";
import '../Shift/Shift.css';

const { Text, Title } = Typography;
const { useBreakpoint } = Grid;

// ── Helpers ──────────────────────────────────────────────────────────────────
const fmt12 = (t: string | null | undefined) => formatWireTime(t);

const getStatusMeta = (status: string, isLate?: boolean) => {
    if (isLate && status === 'PRESENT') {
        return { label: 'Late', color: '#faad14' };
    }
    switch (status) {
        case 'PRESENT':
            return { label: 'Present', color: '#52c41a' };
        case 'ABSENT':
            return { label: 'Absent', color: '#f5222d' };
        case 'ANOMALY':
            return { label: 'Anomaly', color: '#f5222d' };
        case 'HALF_DAY':
            return { label: 'Half Day', color: '#fa8c16' };
        case 'HALF_DAY_LEAVE':
            return { label: 'Half Day Leave', color: '#d48806' };
        case 'HALF_DAY_ON_DUTY':
            return { label: 'Half Day OD', color: '#13c2c2' };
        case 'HALF_DAY_PERMISSION':
            return { label: 'Half Day Perm', color: '#faad14' };
        case 'LEAVE':
            return { label: 'Leave', color: '#1890ff' };
        case 'ON_DUTY':
            return { label: 'On Duty', color: '#2f54eb' };
        case 'WEEK_OFF':
            return { label: 'Week Off', color: '#8c8c8c' };
        case 'HOLIDAY':
            return { label: 'Holiday', color: '#722ed1' };
        case 'HOLIDAY_WORKED':
            return { label: 'Holiday Worked', color: '#eb2f96' };
        default:
            return { label: status ? status.replace(/_/g, ' ') : '—', color: '#8c8c8c' };
    }
};

interface EmployeeAttendanceDetailsProps {
    empNo?: string;
    empName?: string;
    isTab?: boolean;
}

const EmployeeAttendanceDetails: React.FC<EmployeeAttendanceDetailsProps> = ({
    empNo: propEmpNo,
    empName: propEmpName,
    isTab = false,
}) => {
    const { empId } = useParams<{ empId: string }>();
    const navigate = useNavigate();
    const location = useLocation();
    const screens = useBreakpoint();
    const isMobile = !screens.md;

    const [currentEmpNo, setCurrentEmpNo] = useState<string>(propEmpNo || empId || '');
    const [showCalendar, setShowCalendar] = useState(true);
    const [activeTab, setActiveTab] = useState('attendance');
    const { hasPermission } = usePermissions();

    // Roster & Profile
    const [rosterLoading, setRosterLoading] = useState(false);
    const [currentRoster, setCurrentRoster] = useState<any>(null);
    const [rosterHistory, setRosterHistory] = useState<any[]>([]);
    const [empJobDetails, setEmpJobDetails] = useState<{
        empName?: string;
        department?: string;
        division?: string;
        designation?: string;
        branchName?: string;
        photo?: string;
    } | null>(null);

    // Monthly attendance
    // Opened from the register (state.date) or from a link such as Payroll Process (?month=YYYY-MM).
    const [selectedMonth, setSelectedMonth] = useState<Dayjs>(() => {
        if (location.state?.date) return dayjs(location.state.date);
        const { month } = readLinkedContext(location.search);
        return month ? dayjs(`${month}-01`) : dayjs();
    });
    const [monthData, setMonthData] = useState<Record<string, any>>({});
    const [attendanceList, setAttendanceList] = useState<any[]>([]);
    const [attendLoading, setAttendLoading] = useState(false);

    // Stats
    const [stats, setStats] = useState({
        present: 0,
        absent: 0,
        late: 0,
        leave: 0,
        halfDay: 0,
        halfDayLeave: 0,
        halfDayOnDuty: 0,
        onDuty: 0,
        weekOff: 0,
        holiday: 0,
        holidayWorked: 0,
        overtimeMins: 0,
        permissionMins: 0,
        onDutyMins: 0,
    });

    // Action modal
    const [actionModalVisible, setActionModalVisible] = useState(false);
    const [actionModalData, setActionModalData] = useState<any>(null);
    const [selectedPunchesToDelete, setSelectedPunchesToDelete] = useState<number[]>([]);

    // Employee switcher (page header only)
    const [empOptions, setEmpOptions] = useState<{ label: string; value: string }[]>([]);
    const [empSearching, setEmpSearching] = useState(false);
    const searchSeq = useRef(0);

    const searchEmployees = useCallback((query: string) => {
        const text = query.trim();
        if (text.length === 1) return;
        const seq = ++searchSeq.current;
        setEmpSearching(true);
        superAdmin.searchEmployeesQuick(text, null, null, null, 30)
            .then((res: any) => {
                if (seq !== searchSeq.current) return; // a newer search superseded this one
                const rows = Array.isArray(res?.data) ? res.data : (Array.isArray(res?.data?.content) ? res.data.content : (Array.isArray(res) ? res : []));
                setEmpOptions(rows.map((e: any) => {
                    const no = String(e.empNo || e.employeeNo || e.id);
                    const name = e.empName || `${e.firstName || ''} ${e.lastName || ''}`.trim() || e.name || '';
                    return { label: `${no} - ${name}`, value: no };
                }));
            })
            .catch(() => { if (seq === searchSeq.current) setEmpOptions([]); })
            .finally(() => { if (seq === searchSeq.current) setEmpSearching(false); });
    }, []);

    const switchEmployee = (empNo: string) => {
        if (!empNo || empNo === currentEmpNo) return;
        // Clear the previous employee so their data is not shown while the next one loads.
        setEmpJobDetails(null);
        setCurrentRoster(null);
        setRosterHistory([]);
        setAttendanceList([]);
        setMonthData({});
        // replace: the Back button should still return to the register, not step through employees.
        navigate(`/attendance/details/${empNo}`, { replace: true, state: { date: selectedMonth.format() } });
    };

    const employeeSwitcher = (
        <Select
            showSearch
            filterOption={false}
            placeholder="Switch employee (ID or name)"
            style={{ width: isMobile ? '100%' : 320 }}
            loading={empSearching}
            value={null}
            options={empOptions}
            onFocus={() => { if (empOptions.length === 0) searchEmployees(''); }}
            onSearch={searchEmployees}
            onSelect={(v) => switchEmployee(String(v))}
            notFoundContent={empSearching ? <Spin size="small" /> : 'No employees found'}
        />
    );

    // ── Resolve empNo from prop, URL, or localStorage ─────────────────
    useEffect(() => {
        if (propEmpNo) {
            setCurrentEmpNo(propEmpNo);
        } else if (!empId) {
            const userData = localStorage.getItem('user');
            if (userData) {
                const user = JSON.parse(userData);
                setCurrentEmpNo(user.empNo || user.username || '');
            }
        } else {
            setCurrentEmpNo(empId);
        }
    }, [propEmpNo, empId]);

    // ── Fetch current roster + history + profile ─────────────────────────────
    const fetchRoster = useCallback(async () => {
        if (!currentEmpNo) return;
        setRosterLoading(true);
        try {
            const [currRes, histRes, empRes] = await Promise.allSettled([
                attendanceService.getCurrentRoster(currentEmpNo),
                attendanceService.getRosterHistory(currentEmpNo),
                superAdmin.getEmployeeById(currentEmpNo),
            ]);

            if (currRes.status === 'fulfilled' && currRes.value?.data) {
                setCurrentRoster(currRes.value.data);
            }
            if (histRes.status === 'fulfilled') {
                const raw = histRes.value?.data;
                setRosterHistory(Array.isArray(raw) ? raw : []);
            }
            if (empRes.status === 'fulfilled') {
                const payload = empRes.value?.data || empRes.value?.result || empRes.value;
                const job = payload?.employeeJob || payload?.jobDetail;
                const empBasic = payload?.employee;
                if (job || empBasic) {
                    setEmpJobDetails({
                        empName: empBasic?.empName || `${empBasic?.firstName || ''} ${empBasic?.lastName || ''}`.trim(),
                        department: job?.department,
                        division: job?.division,
                        designation: job?.designation,
                        branchName: job?.branchName,
                        photo: empBasic?.employeePhotoId || empBasic?.photo,
                    });
                }
            }
        } finally {
            setRosterLoading(false);
        }
    }, [currentEmpNo]);

    // ── Fetch monthly attendance ──────────────────────────────────────────────
    const fetchMonthly = useCallback(async (month: Dayjs) => {
        if (!currentEmpNo) return;
        setAttendLoading(true);
        try {
            const res = await attendanceService.getMonthlySummary(
                currentEmpNo,
                month.year(),
                month.month() + 1
            );
            const rawList: any[] = Array.isArray(res?.data) ? res.data : [];
            setAttendanceList(rawList);

            // Build map for calendar
            const map: Record<string, any> = {};
            rawList.forEach((item) => { map[item.attendDate] = item; });
            setMonthData(map);

            // Compute stats across all attendance statuses
            let present = 0;
            let absent = 0;
            let late = 0;
            let leave = 0;
            let halfDay = 0;
            let halfDayLeave = 0;
            let halfDayOnDuty = 0;
            let onDuty = 0;
            let weekOff = 0;
            let holiday = 0;
            let holidayWorked = 0;
            let overtimeMins = 0;
            let permissionMins = 0;
            let onDutyMins = 0;

            rawList.forEach((r) => {
                const status = (r.status || '').toUpperCase();

                switch (status) {
                    case 'PRESENT':
                        present += 1;
                        break;
                    case 'ABSENT':
                    case 'ANOMALY':
                        absent += 1;
                        break;
                    case 'HALF_DAY':
                        halfDay += 1;
                        break;
                    case 'HALF_DAY_LEAVE':
                        halfDayLeave += 1;
                        break;
                    case 'HALF_DAY_ON_DUTY':
                        halfDayOnDuty += 1;
                        break;
                    case 'LEAVE':
                        leave += 1;
                        break;
                    case 'ON_DUTY':
                        onDuty += 1;
                        break;
                    case 'WEEK_OFF':
                        weekOff += 1;
                        break;
                    case 'HOLIDAY':
                        holiday += 1;
                        break;
                    case 'HOLIDAY_WORKED':
                        holidayWorked += 1;
                        break;
                    default:
                        break;
                }

                if (r.isLateEntry) late += 1;

                overtimeMins += (r.overtimeMins || 0);
                permissionMins += (r.permissionMins || 0);
                onDutyMins += (r.onDutyMins || 0);
            });

            setStats({
                present,
                absent,
                late,
                leave,
                halfDay,
                halfDayLeave,
                halfDayOnDuty,
                onDuty,
                weekOff,
                holiday,
                holidayWorked,
                overtimeMins,
                permissionMins,
                onDutyMins,
            });
        } catch {
            setAttendanceList([]);
            setMonthData({});
        } finally {
            setAttendLoading(false);
        }
    }, [currentEmpNo]);

    useEffect(() => {
        if (currentEmpNo) {
            fetchRoster();
            fetchMonthly(selectedMonth);
        }
    }, [currentEmpNo, fetchRoster]);

    // Re-fetch when month changes
    useEffect(() => {
        if (currentEmpNo) fetchMonthly(selectedMonth);
    }, [selectedMonth]);

    // ── Handle Context Menu Actions ────────────────────────────────────────────
    const handleContextMenuClick = (key: string, dateStr: string, data: any) => {
        if (key === 'delete') {
            if (!data || !data.punches || data.punches.length === 0) {
                toast.warn("No punches on this date to delete.");
                return;
            }
            if (data.punches.length === 1) {
                Modal.confirm({
                    title: 'Delete Punch',
                    content: `Are you sure you want to delete the punch at ${fmt12(data.punches[0].punchTime.split('T')[1])}?`,
                    okText: 'Yes, Delete',
                    okType: 'danger',
                    onOk: async () => {
                        try {
                            await attendanceService.deletePunch(data.punches[0].punchId);
                            toast.success("Punch deleted successfully");
                            fetchMonthly(selectedMonth);
                        } catch (e: any) {
                            toast.error(e || "Failed to delete punch");
                        }
                    }
                });
            } else {
                setSelectedPunchesToDelete([]);
                setActionModalData({ dateStr, data, type: 'delete' });
                setActionModalVisible(true);
            }
        } else if (key === 'overwrite') {
            setActionModalData({ dateStr, data, type: 'overwrite' });
            setActionModalVisible(true);
        }
    };

    const handleOverwriteSubmit = async (values: any) => {
        if (!actionModalData) return;
        const { dateStr } = actionModalData;
        const { inTime, outTime, remarks, reason } = values;

        try {
            setAttendLoading(true);

            await attendanceService.overwritePunches({
                empNo: currentEmpNo,
                attendDate: dateStr,
                inTime: inTime ? inTime.format('HH:mm:ss') : undefined,
                outTime: outTime ? outTime.format('HH:mm:ss') : undefined,
                remarks: remarks || "HR Override",
                reason: (reason || "").trim()
            });

            toast.success("Punches overwritten successfully");
            setActionModalVisible(false);
            fetchMonthly(selectedMonth);
        } catch (e: any) {
            toast.error(e || "Failed to overwrite punches");
            setAttendLoading(false);
        }
    };

    const handleBulkDeleteSubmit = async () => {
        if (!selectedPunchesToDelete || selectedPunchesToDelete.length === 0) return;
        try {
            setAttendLoading(true);
            for (const punchId of selectedPunchesToDelete) {
                await attendanceService.deletePunch(punchId);
            }
            toast.success(`${selectedPunchesToDelete.length} punch(es) deleted successfully`);
            fetchMonthly(selectedMonth);
            setActionModalVisible(false);
            setSelectedPunchesToDelete([]);
        } catch (e: any) {
            toast.error(e || "Failed to delete punches");
            setAttendLoading(false);
        }
    };

    // ── Calendar cell renderer ─────────────────────────────────────────────────
    const dateCellRender = (value: Dayjs) => {
        if (value.isAfter(dayjs(), 'day')) return null;
        if (value.month() !== selectedMonth.month()) return null;

        const dateStr = value.format('YYYY-MM-DD');
        const data = monthData[dateStr];

        const hasPunches = data?.punches && data.punches.length > 0;
        const menuItems: MenuProps['items'] = [];
        
        if (hasPunches && hasPermission('ATTENDANCE:DELETE')) {
            menuItems.push({ key: 'delete', label: 'Delete', danger: true });
        }

        if (!data) {
            return menuItems.length > 0 ? (
                <div style={{ position: 'absolute', inset: 0 }}>
                    <Dropdown
                        menu={{ items: menuItems, onClick: ({ key }) => handleContextMenuClick(key, dateStr, data) }}
                        trigger={['click']}
                    >
                        <div style={{ position: 'absolute', bottom: 4, right: 4, cursor: 'pointer', padding: '2px 6px', zIndex: 2 }}>
                            <MoreOutlined style={{ fontSize: '16px', color: '#aaa' }} />
                        </div>
                    </Dropdown>
                </div>
            ) : null;
        }

        const base = getStatusMeta(data.status, data.isLateEntry);
        // A worked week off or holiday keeps its status, so say that it was worked.
        const workedOffDay = (data.status === 'WEEK_OFF' || data.status === 'HOLIDAY') && (data.firstInTime || data.lastOutTime);
        const meta = workedOffDay ? { label: `${base.label} (worked)`, color: '#eb2f96' } : base;
        const tip = (
            <div>
                <div><strong>{meta.label.toUpperCase()}</strong></div>
                {data.firstInTime && <div>In: {fmt12(data.firstInTime)}</div>}
                {data.lastOutTime && <div>Out: {fmt12(data.lastOutTime)}</div>}
                {data.totalWorkHours != null && <div>Hours: {data.totalWorkHours.toFixed(1)} h</div>}
                {data.permissionMins > 0 && <div>Permission: {data.permissionMins}m</div>}
                {data.onDutyMins > 0 && <div>On Duty: {data.onDutyMins}m {data.onDutyLocation ? `(${data.onDutyLocation})` : ""}</div>}
            </div>
        );

        const timeText = data.firstInTime && data.lastOutTime
            ? `${fmt12(data.firstInTime)} – ${fmt12(data.lastOutTime)}`
            : data.firstInTime ? `${fmt12(data.firstInTime)} – ?`
                : null;

        return (
            <div style={{ height: '100%', minHeight: '80px', width: '100%', display: 'flex', flexDirection: 'column', paddingTop: 4, position: 'relative' }}>
                <Tooltip title={tip}>
                    <div style={{ width: '100%', height: '100%' }}>
                        <Badge color={meta.color} text={<span style={{ fontSize: '13px', fontWeight: 500 }}>{meta.label}</span>} />
                        {timeText && <div style={{ color: 'rgba(0, 0, 0, 0.65)', fontSize: '12px', marginTop: 2, marginLeft: 12 }}>{timeText}</div>}
                        {data.overtimeMins > 0 && <div style={{ color: '#722ed1', fontSize: '12px', fontWeight: 500, marginLeft: 12 }}>OT: {(data.overtimeMins / 60).toFixed(1)}h</div>}
                    </div>
                </Tooltip>

                {menuItems.length > 0 && (
                    <Dropdown
                        menu={{ items: menuItems, onClick: ({ key }) => handleContextMenuClick(key, dateStr, data) }}
                        trigger={['click']}
                    >
                        <div style={{ position: 'absolute', bottom: 4, right: 4, cursor: 'pointer', padding: '2px 6px', zIndex: 2 }}>
                            <MoreOutlined style={{ fontSize: '16px', color: '#888' }} />
                        </div>
                    </Dropdown>
                )}
            </div>
        );
    };

    // ── Attendance table columns ──────────────────────────────────────────────
    const logsColumns: ColumnsType<any> = [
        {
            title: 'Date',
            dataIndex: 'attendDate',
            key: 'date',
            render: (d: string) => dayjs(d).format('DD MMM YYYY'),
        },
        { title: 'Shift', dataIndex: 'shiftName', key: 'shift', render: (v: string) => v || '—' },
        { title: 'In Time', dataIndex: 'firstInTime', key: 'inTime', render: fmt12 },
        { title: 'Out Time', dataIndex: 'lastOutTime', key: 'outTime', render: fmt12 },
        {
            title: 'Work Hours',
            dataIndex: 'totalWorkHours',
            key: 'hours',
            render: (v: number | null) => v != null ? `${v.toFixed(1)} h` : '—',
        },
        {
            title: 'Status',
            key: 'status',
            render: (_: any, r: any) => {
                const isLate = r.isLateEntry && r.status === 'PRESENT';
                let color = 'default';
                let label = r.status ? r.status.replace(/_/g, ' ') : '—';

                if (isLate) {
                    color = 'warning';
                    label = 'LATE';
                } else {
                    switch (r.status) {
                        case 'PRESENT':
                            color = 'success';
                            label = 'PRESENT';
                            break;
                        case 'ABSENT':
                        case 'ANOMALY':
                            color = 'error';
                            label = r.status;
                            break;
                        case 'HALF_DAY':
                            color = 'orange';
                            label = 'HALF DAY';
                            break;
                        case 'HALF_DAY_LEAVE':
                            color = 'gold';
                            label = 'HALF DAY LEAVE';
                            break;
                        case 'HALF_DAY_ON_DUTY':
                            color = 'cyan';
                            label = 'HALF DAY OD';
                            break;
                        case 'HALF_DAY_PERMISSION':
                            color = 'warning';
                            label = 'HALF DAY PERM';
                            break;
                        case 'LEAVE':
                            color = 'blue';
                            label = 'LEAVE';
                            break;
                        case 'ON_DUTY':
                            color = 'geekblue';
                            label = 'ON DUTY';
                            break;
                        case 'WEEK_OFF':
                            color = 'default';
                            label = 'WEEK OFF';
                            break;
                        case 'HOLIDAY':
                            color = 'purple';
                            label = 'HOLIDAY';
                            break;
                        case 'HOLIDAY_WORKED':
                            color = 'magenta';
                            label = 'HOLIDAY WORKED';
                            break;
                        default:
                            color = 'default';
                    }
                }

                return (
                    <Space direction="vertical" size={0}>
                        <Tag color={color}>{label}</Tag>
                        {r.permissionMins > 0 && (
                            <Text type="secondary" style={{ fontSize: '10px' }}>Perm: {r.permissionMins}m</Text>
                        )}
                        {r.onDutyMins > 0 && (
                            <Text type="secondary" style={{ fontSize: '10px' }}>OD: {r.onDutyMins}m</Text>
                        )}
                    </Space>
                );
            },
        },
        {
            title: 'Overtime',
            dataIndex: 'overtimeMins',
            key: 'overtime',
            render: (mins: number) =>
                mins > 0 ? (
                    <Tag color="purple">{`${Math.floor(mins / 60)}h ${mins % 60}m`}</Tag>
                ) : '—',
        },
    ];

    // ── Roster history columns ────────────────────────────────────────────────
    const rosterColumns: ColumnsType<any> = [
        { title: 'Roster ID', dataIndex: 'rosterId', key: 'rosterId', width: 100 },
        { title: 'Shift Code', dataIndex: 'shiftCode', key: 'shiftCode' },
        { title: 'Shift Name', dataIndex: 'shiftName', key: 'shiftName' },
        {
            title: 'Effective From',
            dataIndex: 'effectiveFrom',
            key: 'from',
            render: (d: string) => dayjs(d).format('DD MMM YYYY'),
        },
        {
            title: 'Effective To',
            dataIndex: 'effectiveTo',
            key: 'to',
            render: (d: string | null) => d ? dayjs(d).format('DD MMM YYYY') : 'Active',
        },
    ];

    // ── Render ────────────────────────────────────────────────────────────────
    return (
        <div className={isTab ? undefined : (isMobile ? "shift-page-container-mobile" : "shift-page-container")} style={isTab ? { padding: '12px 0' } : undefined}>
            {/* Page Header - only when not embedded in tab */}
            {!isTab && (
                <Row gutter={[16, 16]} align="middle" className="shift-header-row">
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
                                </Flex>
                                <div>
                                    <Title level={3} className="shift-title">Attendance Details</Title>
                                    <Breadcrumb
                                        className="shift-breadcrumb-pointer"
                                        items={[
                                            { title: <HomeOutlined />, onClick: () => navigate('/') },
                                            { title: 'Attendance Register', onClick: () => navigate('/attendance/register') },
                                            { title: 'Employee Details' },
                                        ]}
                                    />
                                </div>
                                {employeeSwitcher}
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
                                        <Title level={2} className="shift-title">Attendance Details</Title>
                                        <Breadcrumb
                                            className="shift-breadcrumb-pointer"
                                            items={[
                                                { title: <HomeOutlined />, onClick: () => navigate('/') },
                                                { title: 'Attendance Register', onClick: () => navigate('/attendance/register') },
                                                { title: 'Employee Details' },
                                            ]}
                                        />
                                    </div>
                                </Flex>
                                {employeeSwitcher}
                            </Flex>
                        )}
                    </Col>
                </Row>
            )}

            <Row gutter={[24, 24]}>
                {/* Sidebar */}
                <Col xs={24} lg={6}>
                    <Card
                        variant="borderless"
                        title={isTab ? "Shift Details" : undefined}
                        style={{ textAlign: isTab ? 'left' : 'center' }}
                    >
                        {rosterLoading ? (
                            <div style={{ textAlign: 'center', padding: '20px 0' }}><Spin /></div>
                        ) : (
                            <>
                                {!isTab && (
                                    <>
                                        <div style={{ padding: '24px 0' }}>
                                            {empJobDetails?.photo ? (
                                                <img
                                                    src={empJobDetails.photo}
                                                    alt="Employee Photo"
                                                    style={{
                                                        width: 80, height: 80, borderRadius: '50%',
                                                        objectFit: 'cover', margin: '0 auto 16px', display: 'block',
                                                        boxShadow: '0 4px 10px rgba(24, 144, 255, 0.3)',
                                                    }}
                                                />
                                            ) : (
                                                <div style={{
                                                    width: 80, height: 80, borderRadius: '50%',
                                                    background: '#1890ff', display: 'flex', alignItems: 'center',
                                                    justifyContent: 'center', margin: '0 auto 16px', color: 'white', fontSize: 32,
                                                    boxShadow: '0 4px 10px rgba(24, 144, 255, 0.3)',
                                                }}>
                                                    <UserOutlined />
                                                </div>
                                            )}
                                            <Title level={4} style={{ margin: 0 }}>
                                                {currentRoster?.empName || empJobDetails?.empName || propEmpName || currentEmpNo}
                                            </Title>
                                            <Text type="secondary">{currentEmpNo}</Text>
                                            {currentRoster && (
                                                <div style={{ marginTop: 8 }}>
                                                    <Tag color="blue">{currentRoster.shiftName || 'No Shift'}</Tag>
                                                </div>
                                            )}
                                        </div>
                                        <Divider style={{ margin: '12px 0' }} />
                                    </>
                                )}
                                <div style={{ textAlign: 'left', padding: isTab ? '4px 0' : '0 12px' }}>
                                    <div style={{ marginBottom: 12 }}>
                                        <Text type="secondary" style={{ fontSize: 12 }}>Current Shift</Text>
                                        <div style={{ fontWeight: 500 }}>
                                            {currentRoster ? `${currentRoster.shiftName} (${currentRoster.shiftCode})` : 'No shift assigned'}
                                        </div>
                                    </div>
                                    {currentRoster && (
                                        <div style={{ marginBottom: 12 }}>
                                            <Text type="secondary" style={{ fontSize: 12 }}>Shift Hours</Text>
                                            <div style={{ fontWeight: 500 }}>
                                                {fmt12(currentRoster.shiftStartTime)} – {fmt12(currentRoster.shiftEndTime)}
                                            </div>
                                        </div>
                                    )}
                                    <div style={{ marginBottom: 12 }}>
                                        <Text type="secondary" style={{ fontSize: 12 }}>Branch</Text>
                                        <div style={{ fontWeight: 500 }}>
                                            {currentRoster?.branchName || empJobDetails?.branchName || '—'}
                                        </div>
                                    </div>
                                    <div style={{ marginBottom: 12 }}>
                                        <Text type="secondary" style={{ fontSize: 12 }}>Division</Text>
                                        <div style={{ fontWeight: 500 }}>
                                            {empJobDetails?.division || currentRoster?.divisionName || '—'}
                                        </div>
                                    </div>
                                    <div style={{ marginBottom: 12 }}>
                                        <Text type="secondary" style={{ fontSize: 12 }}>Department</Text>
                                        <div style={{ fontWeight: 500 }}>
                                            {empJobDetails?.department || currentRoster?.departmentName || '—'}
                                        </div>
                                    </div>
                                </div>
                            </>
                        )}
                    </Card>

                    {/* Monthly Stats */}
                    <Card variant="borderless" style={{ marginTop: 24 }} title="Monthly Statistics">
                        <Row gutter={[10, 10]}>
                            {[
                                { label: 'Present', value: stats.present, color: '#52c41a' },
                                { label: 'Absent', value: stats.absent, color: '#f5222d' },
                                { label: 'Late', value: stats.late, color: '#faad14' },
                                { label: 'Leave', value: stats.leave, color: '#1890ff' },
                                { label: 'Half Day', value: stats.halfDay, color: '#fa8c16' },
                                { label: 'Half Day Leave', value: stats.halfDayLeave, color: '#d48806' },
                                { label: 'Half Day OD', value: stats.halfDayOnDuty, color: '#13c2c2' },
                                { label: 'On Duty', value: stats.onDuty, color: '#2f54eb' },
                                { label: 'Week Off', value: stats.weekOff, color: '#8c8c8c' },
                                { label: 'Holiday', value: stats.holiday, color: '#722ed1' },
                                { label: 'Holiday Worked', value: stats.holidayWorked, color: '#eb2f96' },
                                {
                                    label: 'Overtime',
                                    value: stats.overtimeMins > 0 ? `${Math.floor(stats.overtimeMins / 60)}h ${stats.overtimeMins % 60}m` : '0h',
                                    color: '#722ed1',
                                },
                            ].map(({ label, value, color }) => (
                                <Col span={12} key={label}>
                                    <div style={{
                                        padding: '8px 4px',
                                        borderRadius: '6px',
                                        background: '#fafafa',
                                        textAlign: 'center',
                                        border: '1px solid #f0f0f0'
                                    }}>
                                        <Text type="secondary" style={{ fontSize: 11, display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={label}>
                                            {label}
                                        </Text>
                                        <div style={{ fontSize: 18, fontWeight: 700, color, marginTop: 2 }}>{value}</div>
                                    </div>
                                </Col>
                            ))}
                        </Row>
                    </Card>
                </Col>

                {/* Main Content */}
                <Col xs={24} lg={18}>
                    <Card variant="borderless">
                        <Tabs
                            activeKey={activeTab}
                            onChange={setActiveTab}
                            tabBarExtraContent={
                                activeTab === 'attendance' ? (
                                    <Space>
                                        <DatePicker
                                            picker="month"
                                            value={selectedMonth}
                                            onChange={(d) => d && setSelectedMonth(d)}
                                            allowClear={false}
                                        />
                                        <CalendarOutlined />
                                        <Switch
                                            checked={showCalendar}
                                            onChange={setShowCalendar}
                                            checkedChildren="Calendar"
                                            unCheckedChildren="Table"
                                        />
                                        <TableOutlined />
                                    </Space>
                                ) : null
                            }
                            items={[
                                {
                                    key: 'attendance',
                                    label: 'Attendance',
                                    children: attendLoading ? (
                                        <div style={{ textAlign: 'center', padding: 40 }}><Spin size="large" /></div>
                                    ) : attendanceList.length === 0 ? (
                                        <Empty description="No attendance records found for this month" />
                                    ) : showCalendar ? (
                                        <>
                                            <Calendar
                                                value={selectedMonth}
                                                dateCellRender={dateCellRender}
                                                onPanelChange={(date) => setSelectedMonth(date)}
                                                headerRender={() => null}  // controlled by the tab header datepicker
                                            />
                                            <Divider style={{ margin: '16px 0 12px 0' }} />
                                            <div style={{ display: 'flex', gap: 14, justifyContent: 'center', flexWrap: 'wrap', padding: '4px 0' }}>
                                                <Badge color="#52c41a" text="Present" />
                                                <Badge color="#f5222d" text="Absent" />
                                                <Badge color="#faad14" text="Late" />
                                                <Badge color="#1890ff" text="Leave" />
                                                <Badge color="#fa8c16" text="Half Day" />
                                                <Badge color="#d48806" text="Half Day Leave" />
                                                <Badge color="#13c2c2" text="Half Day OD" />
                                                <Badge color="#2f54eb" text="On Duty" />
                                                <Badge color="#8c8c8c" text="Week Off" />
                                                <Badge color="#722ed1" text="Holiday" />
                                                <Badge color="#eb2f96" text="Holiday Worked" />
                                            </div>
                                        </>
                                    ) : (
                                        <Table
                                            dataSource={attendanceList.map((r, i) => ({ ...r, key: r.summaryId || i }))}
                                            columns={logsColumns}
                                            pagination={{ pageSize: 15 }}
                                        />
                                    ),
                                },
                                {
                                    key: 'roster',
                                    label: (
                                        <span>
                                            <HistoryOutlined /> Roster History
                                        </span>
                                    ),
                                    children: rosterLoading ? (
                                        <div style={{ textAlign: 'center', padding: 40 }}><Spin size="large" /></div>
                                    ) : rosterHistory.length === 0 ? (
                                        <Empty description="No roster history found" />
                                    ) : (
                                        <Table
                                            dataSource={rosterHistory.map((r, i) => ({ ...r, key: r.rosterId || i }))}
                                            columns={rosterColumns}
                                            pagination={{ pageSize: 10 }}
                                        />
                                    ),
                                },
                            ]}
                        />
                    </Card>
                </Col>
            </Row>

            <Modal
                title={actionModalData?.type === 'overwrite' ? `Overwrite Punches (${actionModalData?.dateStr})` : `Delete Punches (${actionModalData?.dateStr})`}
                open={actionModalVisible}
                onCancel={() => setActionModalVisible(false)}
                footer={null}
                destroyOnHidden
            >
                {actionModalData?.type === 'overwrite' ? (
                    <Form
                        layout="vertical"
                        onFinish={handleOverwriteSubmit}
                        initialValues={{
                            inTime: actionModalData.data?.firstInTime ? dayjs(`2000-01-01T${actionModalData.data.firstInTime}`) : null,
                            outTime: actionModalData.data?.lastOutTime ? dayjs(`2000-01-01T${actionModalData.data.lastOutTime}`) : null,
                        }}
                    >
                        <p style={{ marginBottom: 16, color: 'gray' }}>This will delete all existing punches for this date and create new IN and/or OUT punches.</p>
                        <Form.Item label="IN Time" name="inTime">
                            <TimePicker format="hh:mm A" use12Hours style={{ width: '100%' }} />
                        </Form.Item>
                        <Form.Item label="OUT Time" name="outTime">
                            <TimePicker format="hh:mm A" use12Hours style={{ width: '100%' }} />
                        </Form.Item>
                        <Form.Item
                            label="Reason (recorded in the audit trail)"
                            name="reason"
                            rules={[
                                { required: true, whitespace: true, message: 'Please give a reason for the overwrite' },
                                { max: 500, message: 'Reason must be at most 500 characters' },
                            ]}
                        >
                            <Input.TextArea rows={3} maxLength={500} showCount placeholder="e.g. Device missed the punch; confirmed with supervisor" />
                        </Form.Item>
                        <Form.Item>
                            <Space style={{ width: '100%', justifyContent: 'flex-end' }}>
                                <Button onClick={() => setActionModalVisible(false)}>Cancel</Button>
                                <Button type="primary" htmlType="submit" loading={attendLoading} danger>
                                    Overwrite Punches
                                </Button>
                            </Space>
                        </Form.Item>
                    </Form>
                ) : (
                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                        <Checkbox.Group
                            style={{ width: '100%' }}
                            value={selectedPunchesToDelete}
                            onChange={(checkedValues) => setSelectedPunchesToDelete(checkedValues as number[])}
                        >
                            <List
                                dataSource={actionModalData?.data?.punches || []}
                                renderItem={(item: any) => (
                                    <List.Item>
                                        <Checkbox value={item.punchId} style={{ width: '100%' }}>
                                            <div style={{ marginLeft: 8 }}>
                                                <div><Tag color={item.punchDirection === 'IN' ? 'blue' : 'purple'}>{item.punchDirection} PUNCH</Tag></div>
                                                <div style={{ color: 'gray', marginTop: 4 }}>
                                                    Time: {fmt12(item.punchTime.split('T')[1])} | Location: {item.punchLocation || 'Unknown'}
                                                </div>
                                            </div>
                                        </Checkbox>
                                    </List.Item>
                                )}
                            />
                        </Checkbox.Group>
                        <div style={{ marginTop: 24, textAlign: 'right' }}>
                            <Space>
                                <Button onClick={() => setActionModalVisible(false)}>Cancel</Button>
                                <Button
                                    danger
                                    type="primary"
                                    disabled={selectedPunchesToDelete.length === 0}
                                    loading={attendLoading}
                                    onClick={() => {
                                        Modal.confirm({
                                            title: 'Delete Selected Punches',
                                            content: `Are you sure you want to delete ${selectedPunchesToDelete.length} selected punch(es)?`,
                                            okText: 'Yes, Delete',
                                            okType: 'danger',
                                            onOk: handleBulkDeleteSubmit
                                        });
                                    }}
                                >
                                    Delete Selected
                                </Button>
                            </Space>
                        </div>
                    </div>
                )}
            </Modal>
        </div>
    );
};

export default EmployeeAttendanceDetails;

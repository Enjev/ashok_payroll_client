import React, { useState, useEffect, useCallback } from 'react';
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
    TimePicker,
    Checkbox,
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
import { attendanceService } from '../../services/api.services';
import { usePermissions } from '../../hooks/usePermission';

const { Text, Title } = Typography;

// ── Helpers ──────────────────────────────────────────────────────────────────
const fmt12 = (t: string | null | undefined) =>
    t ? dayjs(`2000-01-01T${t}`).format('hh:mm A') : '—';

const statusBadge = (status: string, isLate: boolean): 'success' | 'error' | 'warning' | 'default' => {
    if (isLate && status === 'PRESENT') return 'warning';
    if (status === 'PRESENT') return 'success';
    if (status === 'ABSENT') return 'error';
    return 'default';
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

    const [currentEmpNo, setCurrentEmpNo] = useState<string>(propEmpNo || empId || '');
    const [showCalendar, setShowCalendar] = useState(true);
    const [activeTab, setActiveTab] = useState('attendance');
    const { hasAnyPermission } = usePermissions();

    // Roster
    const [rosterLoading, setRosterLoading] = useState(false);
    const [currentRoster, setCurrentRoster] = useState<any>(null);
    const [rosterHistory, setRosterHistory] = useState<any[]>([]);

    // Monthly attendance
    const [selectedMonth, setSelectedMonth] = useState<Dayjs>(
        location.state?.date ? dayjs(location.state.date) : dayjs()
    );
    const [monthData, setMonthData] = useState<Record<string, any>>({});
    const [attendanceList, setAttendanceList] = useState<any[]>([]);
    const [attendLoading, setAttendLoading] = useState(false);

    // Stats
    const [stats, setStats] = useState({ present: 0, absent: 0, late: 0, overtimeMins: 0, permissionMins: 0, onDutyMins: 0 });

    // Action modal
    const [actionModalVisible, setActionModalVisible] = useState(false);
    const [actionModalData, setActionModalData] = useState<any>(null);
    const [selectedPunchesToDelete, setSelectedPunchesToDelete] = useState<number[]>([]);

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

    // ── Fetch current roster + history ───────────────────────────────────────
    const fetchRoster = useCallback(async () => {
        if (!currentEmpNo) return;
        setRosterLoading(true);
        try {
            const [currRes, histRes] = await Promise.allSettled([
                attendanceService.getCurrentRoster(currentEmpNo),
                attendanceService.getRosterHistory(currentEmpNo),
            ]);

            if (currRes.status === 'fulfilled' && currRes.value?.data) {
                setCurrentRoster(currRes.value.data);
            }
            if (histRes.status === 'fulfilled') {
                const raw = histRes.value?.data;
                setRosterHistory(Array.isArray(raw) ? raw : []);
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

            // Compute stats using backend-aligned weighting
            let present = 0;
            let absent = 0;
            let late = 0;
            let overtimeMins = 0;
            let permissionMins = 0;
            let onDutyMins = 0;

            rawList.forEach((r) => {
                const status = r.status || '';
                
                // Present Days. HOLIDAY_WORKED is a full present day, paid at twice the day rate.
                // HALF_DAY_PERMISSION is no longer produced but survives on older rows, and
                // consolidation counts it as a whole paid day — matched here so the screen and the
                // payslip agree.
                if (['PRESENT', 'ON_DUTY', 'HOLIDAY_WORKED', 'HALF_DAY_PERMISSION'].includes(status)) present += 1.0;
                else if (['HALF_DAY', 'HALF_DAY_LEAVE', 'HALF_DAY_ON_DUTY'].includes(status)) present += 0.5;

                // Absent Days
                if (['ABSENT', 'ANOMALY'].includes(status)) absent += 1.0;
                else if (status === 'HALF_DAY') absent += 0.5;

                // Late entries
                if (r.isLateEntry) late += 1;
                
                // Minutes
                overtimeMins += (r.overtimeMins || 0);
                permissionMins += (r.permissionMins || 0);
                onDutyMins += (r.onDutyMins || 0);
            });
            
            setStats({ present, absent, late, overtimeMins, permissionMins, onDutyMins });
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
        const { dateStr, data } = actionModalData;
        const { inTime, outTime } = values;

        const branchId = data?.branchId || currentRoster?.branchId || 1;

        try {
            setAttendLoading(true);

            if (data?.punches && data.punches.length > 0) {
                for (const punch of data.punches) {
                    await attendanceService.deletePunch(punch.punchId);
                }
            }

            if (inTime) {
                await attendanceService.recordPunch({
                    empNo: currentEmpNo,
                    branchId,
                    punchDirection: "IN",
                    punchTime: `${dateStr}T${inTime.format('HH:mm:ss')}`,
                    punchLocation: "HR Override"
                });
            }

            if (outTime) {
                await attendanceService.recordPunch({
                    empNo: currentEmpNo,
                    branchId,
                    punchDirection: "OUT",
                    punchTime: `${dateStr}T${outTime.format('HH:mm:ss')}`,
                    punchLocation: "HR Override"
                });
            }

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
        
        if (hasAnyPermission(['ATTENDANCE:UPDATE', 'ATTENDANCE:ADMIN'])) {
            menuItems.push({ key: 'overwrite', label: 'Overwrite', className: 'menu-item-overwrite' });
        }
        
        if (hasPunches && hasAnyPermission(['ATTENDANCE:DELETE', 'ATTENDANCE:ADMIN'])) {
            if (menuItems.length > 0) menuItems.push({ type: 'divider' });
            menuItems.push({ key: 'delete', label: 'Delete', danger: true });
        }

        if (!data || menuItems.length === 0) {
            return (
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
            );
        }

        const status = statusBadge(data.status, data.isLateEntry);
        const tip = (
            <div>
                <div><strong>{data.isLateEntry ? 'LATE' : data.status}</strong></div>
                {data.firstInTime && <div>In: {fmt12(data.firstInTime)}</div>}
                {data.lastOutTime && <div>Out: {fmt12(data.lastOutTime)}</div>}
                {data.totalWorkHours != null && <div>Hours: {data.totalWorkHours.toFixed(1)} h</div>}
                {data.permissionMins > 0 && <div>Permission: {data.permissionMins}m</div>}
                {data.onDutyMins > 0 && <div>On Duty: {data.onDutyMins}m {data.onDutyLocation ? `(${data.onDutyLocation})` : ""}</div>}
            </div>
        );

        const statusText = data.status.replace(/_/g, ' ');
        const timeText = data.firstInTime && data.lastOutTime
            ? `${fmt12(data.firstInTime)} – ${fmt12(data.lastOutTime)}`
            : data.firstInTime ? `${fmt12(data.firstInTime)} – ?`
                : null;



        return (
            <div style={{ height: '100%', minHeight: '80px', width: '100%', display: 'flex', flexDirection: 'column', paddingTop: 4, position: 'relative' }}>
                <Tooltip title={tip}>
                    <div style={{ width: '100%', height: '100%' }}>
                        <Badge status={status} text={<span style={{ fontSize: '13px', fontWeight: 500 }}>{statusText}</span>} />
                        {timeText && <div style={{ color: 'rgba(0, 0, 0, 0.65)', fontSize: '12px', marginTop: 2, marginLeft: 14 }}>{timeText}</div>}
                        {data.overtimeMins > 0 && <div style={{ color: '#52c41a', fontSize: '12px', fontWeight: 500, marginLeft: 14 }}>OT: {(data.overtimeMins / 60).toFixed(1)}h</div>}
                    </div>
                </Tooltip>

                <Dropdown
                    menu={{ items: menuItems, onClick: ({ key }) => handleContextMenuClick(key, dateStr, data) }}
                    trigger={['click']}
                >
                    <div style={{ position: 'absolute', bottom: 4, right: 4, cursor: 'pointer', padding: '2px 6px', zIndex: 2 }}>
                        <MoreOutlined style={{ fontSize: '16px', color: '#888' }} />
                    </div>
                </Dropdown>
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
                const label = r.isLateEntry && r.status === 'PRESENT' ? 'LATE' : r.status;
                const color = label === 'LATE' ? 'warning' : label === 'ABSENT' ? 'error' : label === 'ON_DUTY' ? 'processing' : 'success';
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
        <div style={{ padding: isTab ? '12px 0' : '24px' }}>
            {/* Page Header - only when not embedded in tab */}
            {!isTab && (
                <Row gutter={[16, 16]} align="middle" style={{ marginBottom: 24 }}>
                    <Col span={24}>
                        <Flex justify="space-between" align="center" wrap="wrap" gap="middle">
                            <Flex align="center" gap="large">
                                <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigate('/attendance/register')}>
                                    Back
                                </Button>
                                <div>
                                    <Title level={2} style={{ margin: 0 }}>Attendance Details</Title>
                                    <Breadcrumb
                                        style={{ marginTop: '4px' }}
                                        items={[
                                            { title: <HomeOutlined />, onClick: () => navigate('/') },
                                            { title: 'Attendance Register', onClick: () => navigate('/attendance/register') },
                                            { title: 'Employee Details' },
                                        ]}
                                    />
                                </div>
                            </Flex>
                        </Flex>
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
                                            <div style={{
                                                width: 80, height: 80, borderRadius: '50%',
                                                background: '#1890ff', display: 'flex', alignItems: 'center',
                                                justifyContent: 'center', margin: '0 auto 16px', color: 'white', fontSize: 32,
                                                boxShadow: '0 4px 10px rgba(24, 144, 255, 0.3)',
                                            }}>
                                                <UserOutlined />
                                            </div>
                                            <Title level={4} style={{ margin: 0 }}>
                                                {currentRoster?.empName || propEmpName || currentEmpNo}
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
                                    {currentRoster ? (
                                        <>
                                            <div style={{ marginBottom: 12 }}>
                                                <Text type="secondary" style={{ fontSize: 12 }}>Current Shift</Text>
                                                <div style={{ fontWeight: 500 }}>
                                                    {currentRoster.shiftName} ({currentRoster.shiftCode})
                                                </div>
                                            </div>
                                            <div style={{ marginBottom: 12 }}>
                                                <Text type="secondary" style={{ fontSize: 12 }}>Shift Hours</Text>
                                                <div style={{ fontWeight: 500 }}>
                                                    {fmt12(currentRoster.shiftStartTime)} – {fmt12(currentRoster.shiftEndTime)}
                                                </div>
                                            </div>
                                            <div style={{ marginBottom: 12 }}>
                                                <Text type="secondary" style={{ fontSize: 12 }}>Branch</Text>
                                                <div style={{ fontWeight: 500 }}>{currentRoster.branchName || '—'}</div>
                                            </div>
                                        </>
                                    ) : (
                                        <Text type="secondary">No shift assigned</Text>
                                    )}
                                </div>
                            </>
                        )}
                    </Card>

                    {/* Monthly Stats */}
                    <Card variant="borderless" style={{ marginTop: 24 }} title="Monthly Statistics">
                        <Row gutter={[16, 16]}>
                            {[
                                { label: 'Present', value: stats.present, color: '#52c41a' },
                                { label: 'Absent', value: stats.absent, color: '#f5222d' },
                                { label: 'Late', value: stats.late, color: '#faad14' },
                                {
                                    label: 'Overtime',
                                    value: stats.overtimeMins > 0 ? `${Math.floor(stats.overtimeMins / 60)}h ${stats.overtimeMins % 60}m` : '0h',
                                    color: '#722ed1',
                                },
                                {
                                    label: 'On Duty',
                                    value: stats.onDutyMins > 0 ? `${Math.floor(stats.onDutyMins / 60)}h ${stats.onDutyMins % 60}m` : '0h',
                                    color: '#1890ff',
                                },
                            ].map(({ label, value, color }) => (
                                <Col span={12} key={label}>
                                    <div style={{ textAlign: 'center' }}>
                                        <Text type="secondary" style={{ fontSize: 12 }}>{label}</Text>
                                        <div style={{ fontSize: 20, fontWeight: 700, color }}>{value}</div>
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
                                            <Divider />
                                            <div style={{ display: 'flex', gap: 16, justifyContent: 'center' }}>
                                                <Badge status="success" text="Present" />
                                                <Badge status="error" text="Absent" />
                                                <Badge status="warning" text="Late" />
                                                <Badge status="default" text="Off / No Data" />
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
                destroyOnClose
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

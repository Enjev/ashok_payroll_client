import React, { useState, useEffect, useCallback } from "react";
import { toast } from "react-toastify";
import { Calendar, Badge, Spin, Empty, Tooltip, Dropdown, Modal, List, Tag, Button, Form, Input, TimePicker, Space, Checkbox, Select, Row, Col, Card, Typography } from "antd";
import type { MenuProps } from 'antd';
import { MoreOutlined } from '@ant-design/icons';
import type { Dayjs } from "dayjs";
import dayjs from "dayjs";
import { attendanceService } from "../../../services/api.services";
import { usePermissions } from "../../../hooks/usePermission";

const { Text } = Typography;

interface DaySummary {
    attendDate: string;
    status: string;        // PRESENT | ABSENT | LATE | ON_DUTY | HALF_DAY | etc.
    firstInTime: string | null;
    lastOutTime: string | null;
    totalWorkHours: number | null;
    isLateEntry: boolean;
    permissionMins: number;
    onDutyMins: number;
    overtimeMins: number;
    onDutyLocation: string | null;
    punches?: any[];
}

const statusBadge: Record<string, "success" | "error" | "warning" | "default" | "processing"> = {
    PRESENT: "success",
    ABSENT: "error",
    LATE: "warning",
    ON_DUTY: "processing",
    HALF_DAY: "warning",
};

const AttendanceCalendar: React.FC = () => {
    const [empNo, setEmpNo] = useState<string>("");
    const [monthData, setMonthData] = useState<Record<string, DaySummary>>({});
    const [loading, setLoading] = useState(false);
    const [currentMonth, setCurrentMonth] = useState(dayjs());
    const { hasPermission } = usePermissions();

    const [actionModalVisible, setActionModalVisible] = useState(false);
    const [actionModalData, setActionModalData] = useState<any>(null);
    const [selectedPunchesToDelete, setSelectedPunchesToDelete] = useState<number[]>([]);

    useEffect(() => {
        const userData = localStorage.getItem("user");
        if (userData) {
            const user = JSON.parse(userData);
            setEmpNo(user.empNo || user.username || "");
        }
    }, []);

    const [stats, setStats] = useState({ present: 0, absent: 0, late: 0, overtimeMins: 0, permissionMins: 0, onDutyMins: 0 });

    const fetchMonth = useCallback(async (date: Dayjs) => {
        if (!empNo) return;
        setLoading(true);
        try {
            const res = await attendanceService.getMonthlySummary(
                empNo,
                date.year(),
                date.month() + 1   // API expects 1-12
            );
            const rawList: DaySummary[] = Array.isArray(res?.data) ? res.data : [];
            const map: Record<string, DaySummary> = {};
            
            let present = 0;
            let absent = 0;
            let late = 0;
            let overtimeMins = 0;
            let permissionMins = 0;
            let onDutyMins = 0;

            rawList.forEach((item) => {
                map[item.attendDate] = item;
                const status = item.status || '';
                
                // HOLIDAY_WORKED is a full present day, paid at twice the day rate by the salary
                // engine. HALF_DAY_PERMISSION is no longer produced but survives on older rows, and
                // consolidation counts it as a whole paid day — so it is counted that way here too
                // rather than as half present and half absent, which disagreed with the server.
                if (['PRESENT', 'ON_DUTY', 'HOLIDAY_WORKED', 'HALF_DAY_PERMISSION'].includes(status)) present += 1.0;
                else if (['HALF_DAY', 'HALF_DAY_LEAVE', 'HALF_DAY_ON_DUTY'].includes(status)) present += 0.5;

                if (['ABSENT', 'ANOMALY'].includes(status)) absent += 1.0;
                else if (status === 'HALF_DAY') absent += 0.5;

                if (item.isLateEntry) late += 1;
                
                overtimeMins += (item.overtimeMins || 0);
                permissionMins += (item.permissionMins || 0);
                onDutyMins += (item.onDutyMins || 0);
            });
            setMonthData(map);
            setStats({ present, absent, late, overtimeMins, permissionMins, onDutyMins });
        } catch {
            setMonthData({});
            setStats({ present: 0, absent: 0, late: 0, overtimeMins: 0, permissionMins: 0, onDutyMins: 0 });
        } finally {
            setLoading(false);
        }
    }, [empNo]);

    useEffect(() => {
        if (empNo) fetchMonth(currentMonth);
    }, [empNo, currentMonth, fetchMonth]);

    const handleContextMenuClick = (key: string, dateStr: string, data: any) => {
        if (key === 'delete') {
            if (!data || !data.punches || data.punches.length === 0) {
                toast.warn("No punches on this date to delete.");
                return;
            }
            if (data.punches.length === 1) {
                Modal.confirm({
                    title: 'Delete Punch',
                    content: `Are you sure you want to delete the punch at ${dayjs(`2000-01-01T${data.punches[0].punchTime.split('T')[1]}`).format('hh:mm A')}?`,
                    okText: 'Yes, Delete',
                    okType: 'danger',
                    onOk: async () => {
                        try {
                            await attendanceService.deletePunch(data.punches[0].punchId);
                            toast.success("Punch deleted successfully");
                            fetchMonth(currentMonth);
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
            setLoading(true);

            await attendanceService.overwritePunches({
                empNo: empNo,
                attendDate: dateStr,
                inTime: inTime ? inTime.format('HH:mm:ss') : undefined,
                outTime: outTime ? outTime.format('HH:mm:ss') : undefined,
                remarks: remarks || "HR Override",
                reason: (reason || "").trim()
            });

            toast.success("Punches overwritten successfully");
            setActionModalVisible(false);
            fetchMonth(currentMonth);
        } catch (e: any) {
            toast.error(e || "Failed to overwrite punches");
            setLoading(false);
        }
    };

    const handleBulkDeleteSubmit = async () => {
        if (!selectedPunchesToDelete || selectedPunchesToDelete.length === 0) return;
        try {
            setLoading(true);
            for (const punchId of selectedPunchesToDelete) {
                await attendanceService.deletePunch(punchId);
            }
            toast.success(`${selectedPunchesToDelete.length} punch(es) deleted successfully`);
            fetchMonth(currentMonth);
            setActionModalVisible(false);
            setSelectedPunchesToDelete([]);
        } catch (e: any) {
            toast.error(e || "Failed to delete punches");
            setLoading(false);
        }
    };

    const dateCellRender = (value: Dayjs) => {
        // Don't show future dates
        if (value.isAfter(dayjs(), "day")) return null;

        const dateStr = value.format("YYYY-MM-DD");
        const data = monthData[dateStr];

        const hasPunches = data?.punches && data.punches.length > 0;
        const menuItems: MenuProps['items'] = [];
        
        if (hasPermission('ATTENDANCE:UPDATE') || hasPermission('ATTENDANCE:APPLY')) {
            menuItems.push({ key: 'overwrite', label: 'Overwrite', className: 'menu-item-overwrite' });
        }
        
        if (hasPunches && hasPermission('ATTENDANCE:DELETE')) {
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

        const badgeStatus = statusBadge[data.status] || "default";
        const fmt12 = (t: string | null) =>
            t ? dayjs(`2000-01-01T${t}`).format("h:mm A") : null;

        const tooltipContent = (
            <div>
                <div><strong>{data.status}</strong></div>
                {data.firstInTime && <div>In: {fmt12(data.firstInTime)}</div>}
                {data.lastOutTime && <div>Out: {fmt12(data.lastOutTime)}</div>}
                {data.totalWorkHours != null && (
                    <div>Hours: {data.totalWorkHours.toFixed(1)} h</div>
                )}
                {data.permissionMins > 0 && <div>Permission: {data.permissionMins}m</div>}
                {data.onDutyMins > 0 && <div>On Duty: {data.onDutyMins}m {data.onDutyLocation ? `(${data.onDutyLocation})` : ""}</div>}
                {data.isLateEntry && <div style={{ color: "#faad14" }}>Late Entry</div>}
            </div>
        );

        const statusText = data.status.replace(/_/g, ' ');
        const timeText = data.firstInTime && data.lastOutTime
            ? `${fmt12(data.firstInTime)} – ${fmt12(data.lastOutTime)}`
            : data.firstInTime ? `${fmt12(data.firstInTime)} – ?`
                : null;



        return (
            <div style={{ height: '100%', minHeight: '80px', width: '100%', display: 'flex', flexDirection: 'column', paddingTop: 4, position: 'relative' }}>
                <Tooltip title={tooltipContent}>
                    <div style={{ width: '100%', height: '100%' }}>
                        <Badge status={badgeStatus} text={<span style={{ fontSize: '13px', fontWeight: 500 }}>{statusText}</span>} />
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

    const handlePanelChange = (date: Dayjs) => {
        setCurrentMonth(date);
    };

    return (
        <div style={{ background: "#fff", padding: 24, borderRadius: 8 }}>
            {loading && (
                <div style={{ textAlign: "center", padding: 16 }}>
                    <Spin />
                </div>
            )}
            {!loading && (
                <>
                    <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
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
                            <Col xs={12} sm={8} md={4} key={label}>
                                <Card variant="borderless" style={{ background: '#fafafa', textAlign: 'center', height: '100%' }}>
                                    <Text type="secondary" style={{ fontSize: 12 }}>{label}</Text>
                                    <div style={{ fontSize: 20, fontWeight: 700, color }}>{value}</div>
                                </Card>
                            </Col>
                        ))}
                    </Row>
                    <Calendar
                        mode="month"
                        dateCellRender={dateCellRender}
                        onPanelChange={handlePanelChange}
                        headerRender={({ value, onChange }) => {
                            const year = value.year();
                            const month = value.month();
                            const months = [];
                            for (let i = 0; i < 12; i++) {
                                months.push(value.clone().month(i).format("MMM"));
                            }
                            const yearOptions = [];
                            for (let i = year - 10; i <= year + 10; i++) {
                                yearOptions.push({ label: `${i}`, value: i });
                            }
                            const monthOptions = months.map((m, index) => ({
                                label: m,
                                value: index,
                            }));

                            return (
                                <div style={{ padding: '8px 0 16px', display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                                    <Select
                                        size="small"
                                        dropdownMatchSelectWidth={false}
                                        value={year}
                                        options={yearOptions}
                                        onChange={(newYear) => {
                                            const now = value.clone().year(newYear);
                                            onChange(now);
                                        }}
                                    />
                                    <Select
                                        size="small"
                                        dropdownMatchSelectWidth={false}
                                        value={month}
                                        options={monthOptions}
                                        onChange={(newMonth) => {
                                            const now = value.clone().month(newMonth);
                                            onChange(now);
                                        }}
                                    />
                                </div>
                            );
                        }}
                    />
                    <div style={{ display: "flex", gap: 16, justifyContent: "center", padding: "12px 24px 0" }}>
                        <Badge status="success" text="Present" />
                        <Badge status="error" text="Absent" />
                        <Badge status="warning" text="Late" />
                        <Badge status="default" text="Off / No Data" />
                    </div>
                </>
            )}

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
                                <Button type="primary" htmlType="submit" loading={loading} danger>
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
                                                    Time: {dayjs(`2000-01-01T${item.punchTime.split('T')[1]}`).format('hh:mm A')} | Location: {item.punchLocation || 'Unknown'}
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
                                    loading={loading}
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

export default AttendanceCalendar;

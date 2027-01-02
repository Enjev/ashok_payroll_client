import React, { useState, useEffect, useCallback } from "react";
import { Table, Tag, Spin, Empty } from "antd";
import dayjs from "dayjs";
import { attendanceService } from "../../../services/api.services";
import { stintTimes } from "../../../utils/stints";

interface AttendanceTableProps {
    empNo?: string;
    startDate?: string;
    endDate?: string;
    onViewDetails?: (record: any) => void;
}

const AttendanceTable: React.FC<AttendanceTableProps> = ({
    empNo: propEmpNo,
    startDate,
    endDate,
    onViewDetails,
}) => {
    const [resolvedEmpNo, setResolvedEmpNo] = useState<string>(propEmpNo || "");
    const [dataSource, setDataSource] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);

    // Resolve empNo from localStorage if not provided as prop
    useEffect(() => {
        if (!propEmpNo) {
            const userData = localStorage.getItem("user");
            if (userData) {
                const user = JSON.parse(userData);
                setResolvedEmpNo(user.empNo || user.username || "");
            }
        } else {
            setResolvedEmpNo(propEmpNo);
        }
    }, [propEmpNo]);

    const fetchData = useCallback(async () => {
        if (!resolvedEmpNo) return;
        const start = startDate || dayjs().startOf("month").format("YYYY-MM-DD");
        const end = endDate || dayjs().format("YYYY-MM-DD");

        setLoading(true);
        try {
            const res = await attendanceService.getRangeSummary(resolvedEmpNo, start, end);
            const rawList: any[] = Array.isArray(res?.data) ? res.data : [];
            const mapped = rawList.map((item, idx) => ({
                key: item.summaryId || idx,
                date: item.attendDate,
                shift: item.shiftName || "—",
                inTime: stintTimes(item, "inTime"),
                outTime: stintTimes(item, "outTime"),
                totalHours: item.totalWorkHours != null ? `${item.totalWorkHours.toFixed(1)} h` : "—",
                status: item.status,
                isLate: item.isLateEntry,
                overtimeMins: item.overtimeMins || 0,
                permissionMins: item.permissionMins || 0,
                onDutyMins: item.onDutyMins || 0,
                onDutyLocation: item.onDutyLocation,
                punches: item.punches || [],
                empNo: item.empNo,
                attendDate: item.attendDate,
            }));
            setDataSource(mapped);
        } catch {
            setDataSource([]);
        } finally {
            setLoading(false);
        }
    }, [resolvedEmpNo, startDate, endDate]);

    useEffect(() => {
        if (resolvedEmpNo) fetchData();
    }, [resolvedEmpNo, fetchData]);

    const columns = [
        {
            title: "Date",
            dataIndex: "date",
            key: "date",
            render: (d: string) => dayjs(d).format("DD MMM YYYY"),
        },
        { title: "Shift", dataIndex: "shift", key: "shift" },
        { title: "In Time", dataIndex: "inTime", key: "inTime", render: (t: string) => <span style={{ whiteSpace: "pre-line" }}>{t}</span> },
        { title: "Out Time", dataIndex: "outTime", key: "outTime", render: (t: string) => <span style={{ whiteSpace: "pre-line" }}>{t}</span> },
        { title: "Work Hours", dataIndex: "totalHours", key: "totalHours" },
        {
            title: "Status",
            dataIndex: "status",
            key: "status",
            render: (status: string, record: any) => {
                let color = "green";
                if (status === "ABSENT") color = "red";
                else if (status === "LATE" || record.isLate) color = "gold";
                else if (status === "ON_DUTY") color = "blue";
                else if (status === "HALF_DAY") color = "orange";
                else if (status === "HALF_DAY_LEAVE" || status === "HALF_DAY_ON_DUTY") color = "orange";
                else if (status === "ANOMALY") color = "volcano";
                else if (status === "HOLIDAY_WORKED") color = "purple";
                else if (status === "HOLIDAY" || status === "WEEK_OFF") color = "default";

                const label = record.isLate && status !== "ABSENT" ? "LATE" : status;
                
                return (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                        <Tag color={color} style={{ margin: 0, width: 'fit-content' }}>{label}</Tag>
                        {record.permissionMins > 0 && (
                            <span style={{ fontSize: '10px', color: '#8c8c8c' }}>Perm: {record.permissionMins}m</span>
                        )}
                        {record.onDutyMins > 0 && (
                            <span style={{ fontSize: '10px', color: '#8c8c8c' }}>OD: {record.onDutyMins}m</span>
                        )}
                    </div>
                );
            },
        },
    ];

    if (loading) {
        return (
            <div style={{ background: "#fff", padding: 40, borderRadius: 8, textAlign: "center" }}>
                <Spin size="large" />
            </div>
        );
    }

    return (
        <div style={{ background: "#fff", padding: 24, borderRadius: 8 }}>
            {dataSource.length === 0 ? (
                <Empty description="No attendance records found for this period" />
            ) : (
                <Table
                    dataSource={dataSource}
                    columns={columns as any}
                    pagination={{ pageSize: 15 }}
                />
            )}
        </div>
    );
};

export default AttendanceTable;

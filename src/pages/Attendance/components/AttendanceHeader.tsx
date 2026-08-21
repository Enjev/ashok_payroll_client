import React, { useState, useEffect, useCallback } from "react";
import { Card, Row, Col, Typography, Spin } from "antd";
import {
    ClockCircleOutlined,
    LoginOutlined,
    LogoutOutlined,
    CalendarOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import { attendanceService } from "../../../services/api.services";

const { Text, Title } = Typography;

interface AttendanceHeaderProps {
    shiftName?: string;
    shiftTime?: string;
}

const AttendanceHeader: React.FC<AttendanceHeaderProps> = () => {
    const [currentTime, setCurrentTime] = useState(dayjs());
    const [summaryLoading, setSummaryLoading] = useState(false);
    const [shiftName, setShiftName] = useState("—");
    const [shiftTime, setShiftTime] = useState("—");
    const [firstInTime, setFirstInTime] = useState<string | null>(null);
    const [lastOutTime, setLastOutTime] = useState<string | null>(null);
    const [totalWorkHours, setTotalWorkHours] = useState<number | null>(null);
    const [empNo, setEmpNo] = useState<string>("");

    // Clock tick
    useEffect(() => {
        const timer = setInterval(() => setCurrentTime(dayjs()), 1000);
        return () => clearInterval(timer);
    }, []);

    // Parse user from localStorage
    useEffect(() => {
        const userData = localStorage.getItem("user");
        if (userData) {
            const user = JSON.parse(userData);
            setEmpNo(user.empNo || user.username || "");
        }
    }, []);

    const fetchRosterAndSummary = useCallback(async () => {
        if (!empNo) return;
        setSummaryLoading(true);
        try {
            // Fetch current shift roster
            const rosterRes = await attendanceService.getCurrentRoster(empNo);
            if (rosterRes?.data) {
                const r = rosterRes.data;
                setShiftName(r.shiftName || "—");
                // Format "HH:mm:ss" to "HH:mm AM/PM"
                const fmt = (t: string) =>
                    t ? dayjs(`2000-01-01T${t}`).format("hh:mm A") : "—";
                setShiftTime(`${fmt(r.shiftStartTime)} - ${fmt(r.shiftEndTime)}`);
            }
        } catch {
            // No roster assigned — silently ignore
        }

        try {
            // Fetch today's attendance summary
            const today = dayjs().format("YYYY-MM-DD");
            const summaryRes = await attendanceService.getDailySummary(empNo, today);
            if (summaryRes?.data) {
                const s = summaryRes.data;
                setFirstInTime(s.firstInTime || null);
                setLastOutTime(s.lastOutTime || null);
                setTotalWorkHours(s.totalWorkHours ?? null);
            }
        } catch {
            // No summary yet today — show defaults
        } finally {
            setSummaryLoading(false);
        }
    }, [empNo]);

    useEffect(() => {
        if (empNo) fetchRosterAndSummary();
    }, [empNo, fetchRosterAndSummary]);

    const fmt12 = (t: string | null) =>
        t ? dayjs(`2000-01-01T${t}`).format("hh:mm A") : "--:--";

    const fmtWorkHours = () => {
        if (totalWorkHours == null) return "0 h 0 m";
        const h = Math.floor(totalWorkHours);
        const m = Math.round((totalWorkHours - h) * 60);
        return `${h} h ${m} m`;
    };

    return (
        <Card
            bordered={false}
            style={{
                marginBottom: 24,
                boxShadow: "0 4px 20px rgba(0,0,0,0.05)",
                borderRadius: 16,
            }}
        >
            <Row gutter={[24, 24]} align="middle">
                {/* Shift Info */}
                <Col xs={24} sm={24} md={8} lg={8} xl={8}>
                    <div style={{ padding: "0 8px" }}>
                        <div style={{ display: "flex", alignItems: "center", marginBottom: 8, color: "#8c8c8c" }}>
                            <CalendarOutlined style={{ marginRight: 6 }} />
                            <Text strong style={{ color: "#595959" }}>
                                {currentTime.format("dddd, DD MMMM YYYY")}
                            </Text>
                        </div>
                        {summaryLoading ? (
                            <Spin size="small" />
                        ) : (
                            <>
                                <Title level={4} style={{ margin: "0 0 4px 0", color: "#262626" }}>
                                    {shiftName}
                                </Title>
                                <div style={{ fontSize: 13, color: "#595959", display: "flex", alignItems: "center" }}>
                                    <ClockCircleOutlined style={{ marginRight: 6, color: "#1890ff" }} />
                                    {shiftTime}
                                </div>
                            </>
                        )}
                    </div>
                </Col>

                {/* Real-time Clock - Center */}
                <Col xs={24} sm={24} md={8} lg={8} xl={8} style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
                    <div style={{ textAlign: "center" }}>
                        <div style={{ fontSize: 32, fontWeight: 700, fontFamily: "monospace", color: "#262626", lineHeight: 1 }}>
                            {currentTime.format("hh:mm:ss A")}
                        </div>
                        <div style={{ fontSize: 12, color: "#8c8c8c", letterSpacing: 1, marginTop: 4 }}>CURRENT TIME</div>
                    </div>
                </Col>

                {/* Daily Stats - Right */}
                <Col xs={24} sm={24} md={8} lg={8} xl={8}>
                    <div
                        style={{
                            display: "flex",
                            flexWrap: "wrap",
                            justifyContent: "space-around",
                            alignItems: "center",
                            gap: "16px 24px",
                            width: "100%",
                        }}
                    >
                        {/* First In */}
                        <div style={{ textAlign: "left" }}>
                            <div style={{ fontSize: 12, fontWeight: 500, color: "#595959", marginBottom: 4 }}>First In</div>
                            <div style={{ fontSize: 16, fontWeight: 600, color: "#262626", display: "flex", alignItems: "center", gap: 6 }}>
                                <LoginOutlined style={{ color: "#52c41a" }} />
                                {summaryLoading ? <Spin size="small" /> : fmt12(firstInTime)}
                            </div>
                        </div>

                        {/* Last Out */}
                        <div style={{ textAlign: "left" }}>
                            <div style={{ fontSize: 12, fontWeight: 500, color: "#595959", marginBottom: 4 }}>Last Out</div>
                            <div style={{ fontSize: 16, fontWeight: 600, color: "#262626", display: "flex", alignItems: "center", gap: 6 }}>
                                <LogoutOutlined style={{ color: "#faad14" }} />
                                {summaryLoading ? <Spin size="small" /> : fmt12(lastOutTime)}
                            </div>
                        </div>

                        {/* Work Hrs */}
                        <div style={{ textAlign: "left" }}>
                            <div style={{ fontSize: 12, fontWeight: 500, color: "#595959", marginBottom: 4 }}>Work Hrs</div>
                            <div style={{ fontSize: 16, fontWeight: 600, color: "#262626", display: "flex", alignItems: "center", gap: 6 }}>
                                <ClockCircleOutlined style={{ color: "#1890ff" }} />
                                {summaryLoading ? <Spin size="small" /> : fmtWorkHours()}
                            </div>
                        </div>
                    </div>
                </Col>
            </Row>
        </Card>
    );
};

export default AttendanceHeader;


import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
    Row, Col, Typography, Space, Switch, Flex, Breadcrumb, Card, Grid
} from "antd";
import {
    AppstoreOutlined, TableOutlined, CalendarOutlined, HomeOutlined, ArrowLeftOutlined
} from "@ant-design/icons";
import dayjs from "dayjs";
import AttendanceHeader from "./components/AttendanceHeader";
import AttendanceCalendar from "./components/AttendanceCalendar";
import AttendanceTable from "./components/AttendanceTable";
import { attendanceService } from "../../services/api.services";
import { usePermissions } from "../../hooks/usePermission";

const { Title, Text } = Typography;
const { useBreakpoint } = Grid;

const Attendance: React.FC = () => {
    const navigate = useNavigate();
    const screens = useBreakpoint();
    const isMobile = !screens.md;
    const { hasPermission } = usePermissions();
    const [viewMode, setViewMode] = useState<"calendar" | "table">("calendar");

    const [empNo, setEmpNo] = useState("");
    const [branchId, setBranchId] = useState(1);

    useEffect(() => {
        const userData = localStorage.getItem("user");
        if (userData) {
            const user = JSON.parse(userData);
            setEmpNo(user.empNo || user.username || "");
            setBranchId(user.branchId || 1);
        }
    }, []);

    return (
        <div style={{ padding: 24 }}>
            {/* Page Header */}
            <Row gutter={[16, 16]} align="middle" style={{ marginBottom: 24 }}>
                <Col span={24}>
                    {isMobile ? (
                        <Flex vertical gap="middle">
                            <Flex justify="space-between" align="center" wrap="wrap" gap="small">
                                <span
                                  onClick={() => navigate(-1)}
                                  style={{ cursor: "pointer", color: "black", display: "flex", alignItems: "center", gap: "8px", fontSize: "16px", fontWeight: 500 }}
                                >
                                  <ArrowLeftOutlined /> Back
                                </span>
                                <Space>
                                    <CalendarOutlined />
                                    <Switch
                                        checkedChildren="Table"
                                        unCheckedChildren="Calendar"
                                        checked={viewMode === "table"}
                                        onChange={(checked) => setViewMode(checked ? "table" : "calendar")}
                                    />
                                    <TableOutlined />
                                </Space>
                            </Flex>
                            <div>
                                <Title level={3} style={{ margin: 0 }}>My Attendance</Title>
                                <Breadcrumb
                                    style={{ marginTop: 4 }}
                                    items={[
                                        { title: <HomeOutlined />, onClick: () => navigate("/") },
                                        { title: "My Attendance" },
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
                                    <Title level={2} style={{ margin: 0 }}>My Attendance</Title>
                                    <Breadcrumb
                                        style={{ marginTop: "4px" }}
                                        items={[
                                            { title: <HomeOutlined />, onClick: () => navigate("/") },
                                            { title: "My Attendance" },
                                        ]}
                                    />
                                </div>
                            </Flex>
                            <Flex align="center" gap="middle">
                                {/* Calendar / Table Toggle */}
                                <Space>
                                    <CalendarOutlined />
                                    <Switch
                                        checkedChildren="Table"
                                        unCheckedChildren="Calendar"
                                        checked={viewMode === "table"}
                                        onChange={(checked) => setViewMode(checked ? "table" : "calendar")}
                                    />
                                    <TableOutlined />
                                </Space>
                            </Flex>
                        </Flex>
                    )}
                </Col>
            </Row>

            {/* Stats Header with live punch */}
            <AttendanceHeader />

            {/* Main Content */}
            <Row gutter={[24, 24]}>
                <Col span={24}>
                    {viewMode === "calendar" ? <AttendanceCalendar /> : <AttendanceTable />}
                </Col>
            </Row>
        </div>
    );
};

export default Attendance;

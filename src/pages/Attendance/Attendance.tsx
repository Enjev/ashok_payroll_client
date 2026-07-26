import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
    Row, Col, Typography, Space, Switch, Flex, Breadcrumb, Card
} from "antd";
import {
    AppstoreOutlined, TableOutlined, CalendarOutlined, HomeOutlined
} from "@ant-design/icons";
import dayjs from "dayjs";
import AttendanceHeader from "./components/AttendanceHeader";
import AttendanceCalendar from "./components/AttendanceCalendar";
import AttendanceTable from "./components/AttendanceTable";
import { attendanceService } from "../../services/api.services";
import { usePermissions } from "../../hooks/usePermission";

const { Title, Text } = Typography;

const Attendance: React.FC = () => {
    const navigate = useNavigate();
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
                    <Flex justify="space-between" align="center" wrap="wrap" gap="middle">
                        <div>
                            <Title level={2} style={{ margin: 0 }}>Attendance</Title>
                            <Breadcrumb
                                style={{ marginTop: "4px" }}
                                items={[
                                    { title: <HomeOutlined />, onClick: () => navigate("/") },
                                    { title: "Attendance" },
                                ]}
                            />
                        </div>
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

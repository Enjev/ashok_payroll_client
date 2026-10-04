import React, { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
    Row,
    Col,
    Typography,
    Breadcrumb,
    Flex,
    Button,
    Tabs,
    Grid,
    Space,
    Switch
} from "antd";
import {
    HomeOutlined,
    ArrowLeftOutlined,
    TableOutlined,
    AppstoreOutlined
} from "@ant-design/icons";
import { usePermissions } from "../../hooks/usePermission";
import { usePageTitle } from "../../hooks/usePageTitle";
import ApplyOvertime from "./ApplyOvertime/ApplyOvertime";
import OvertimeHistory from "./OvertimeHistory/OvertimeHistory";
import "./Overtime.css";

const { Title } = Typography;
const { useBreakpoint } = Grid;

const Overtime: React.FC = () => {
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const [viewType, setViewType] = useState<"table" | "card">("table");
    const { hasPermission } = usePermissions();
    const screens = useBreakpoint();
    const isMobile = !screens.md;
    usePageTitle("Overtime Management");

    const activeTab = searchParams.get("tab") || "apply";

    const handleTabChange = (key: string) => {
        setSearchParams({ tab: key });
    };

    const tabItems = [
        {
            key: "apply",
            label: "Apply Overtime",
            children: <ApplyOvertime />,
        },
        {
            key: "history",
            label: "My History",
            children: <OvertimeHistory viewType={viewType} setViewType={setViewType} />,
        },
    ];

    return (
        <div style={{ background: "#ffffff", minHeight: "100vh" }}>
            {/* Header Section */}
            <Row gutter={[16, 16]} align="middle" style={{ padding: "24px 24px 0 24px" }}>
                <Col span={24}>
                    {isMobile ? (
                        <Flex vertical gap="middle">
                          <Flex justify="space-between" align="center" wrap="wrap" gap="small">
                            <Flex align="center" gap="large">
                              <span
                                onClick={() => navigate(-1)}
                                style={{ cursor: "pointer", color: "black", display: "flex", alignItems: "center", gap: "8px", fontSize: "16px", fontWeight: 500 }}
                              >
                                <ArrowLeftOutlined /> Back
                              </span>
                              <div>
                                                              <Title level={3} style={{ margin: 0 }}>
                                                                  Overtime Management
                                                              </Title>
                                                              <Breadcrumb
                                                                  style={{ marginTop: "4px" }}
                                                                  items={[
                                                                      { title: <HomeOutlined />, onClick: () => navigate("/") },
                                                                      { title: "Overtime" },
                                                                  ]}
                                                              />
                                                          </div>
                            </Flex>
                            {activeTab === "history" && (
                                                                <Space>
                                                                    <TableOutlined />
                                                                    <Switch
                                                                        checked={viewType === "table"}
                                                                        onChange={(checked) => setViewType(checked ? "table" : "card")}
                                                                        checkedChildren="Table"
                                                                        unCheckedChildren="Card"
                                                                    />
                                                                    <AppstoreOutlined />
                                                                </Space>
                                                            )}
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
                                        Overtime Management
                                    </Title>
                                    <Breadcrumb
                                        style={{ marginTop: "4px" }}
                                        items={[
                                            { title: <HomeOutlined />, onClick: () => navigate("/") },
                                            { title: "Overtime" },
                                        ]}
                                    />
                                </div>
                            </Flex>
                            
                            <Flex align="center" gap="middle">
                                {activeTab === "history" && (
                                    <Space>
                                        <TableOutlined />
                                        <Switch
                                            checked={viewType === "table"}
                                            onChange={(checked) => setViewType(checked ? "table" : "card")}
                                            checkedChildren="Table"
                                            unCheckedChildren="Card"
                                        />
                                        <AppstoreOutlined />
                                    </Space>
                                )}
                            </Flex>
                        </Flex>
                    )}
                </Col>
            </Row>

            {/* Tabs */}
            <div style={{ background: "white", marginTop: 24 }}>
                <Tabs
                    activeKey={activeTab}
                    onChange={handleTabChange}
                    items={tabItems}
                    type="line"
                    size="large"
                    tabBarStyle={{
                        marginBottom: 0,
                        paddingLeft: 24,
                        background: "white",
                        borderBottom: "1px solid #f0f0f0"
                    }}
                />
            </div>
        </div>
    );
};

export default Overtime;



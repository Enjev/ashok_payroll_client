import React, { useEffect, useState } from "react";
import { useNavigate, useParams, useLocation } from "react-router-dom";
import { BuildOutlined } from '@ant-design/icons';
import {
    Table,
    Button,
    Spin,
    Card,
    Row,
    Col,
    Typography,
    Breadcrumb,
    Flex,
    Input,
    Space,
    Grid,
} from "antd";
import {
    EditOutlined,
    SearchOutlined,
    ReloadOutlined,
    PlusOutlined,
    ArrowLeftOutlined,
    HomeOutlined,
    TableOutlined,
    AppstoreOutlined,
} from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import { superAdmin } from "../../../../../services/api.services";
import toastService from "../../../../../utils/toastService";
import AddEditState, { StateData } from "./Dialog/AddEditState";
import { usePageTitle } from "../../../../../hooks/usePageTitle";
import "../../Universities/University/Universities.css";

const { Title } = Typography;
const { useBreakpoint } = Grid;

const StatePage: React.FC = () => {
    const navigate = useNavigate();
    const { countryId } = useParams<{ countryId: string }>();
    const location = useLocation();
    const countryName = location.state?.countryName || "Country";
    const screens = useBreakpoint();
    const isMobile = !screens.md;
    usePageTitle("States");

    const [viewMode, setViewMode] = useState<"table" | "card">("table");
    const [addModalOpen, setAddModalOpen] = useState(false);
    const [editModalOpen, setEditModalOpen] = useState(false);
    const [selectedState, setSelectedState] = useState<StateData | null>(null);
    const [states, setStates] = useState<StateData[]>([]);
    const [loading, setLoading] = useState(false);
    const [searchText, setSearchText] = useState("");

    const currentViewMode = isMobile ? "card" : viewMode;

    useEffect(() => {
        if (!countryId) {
            navigate("/payrollsettings/location/countries");
            return;
        }
        fetchStates();
    }, [countryId]);

    const fetchStates = async () => {
        if (!countryId) return;
        setLoading(true);
        try {
            const response = await superAdmin.getGeoTree("STATE", Number(countryId));
            if (response?.status && response?.data) {
                const resultData = response.data || [];
                setStates(resultData);
            } else {
                toastService.error(response?.message || "Failed to fetch states");
                setStates([]);
            }
        } catch (error: any) {
            toastService.error(error?.message || "Failed to fetch states");
            setStates([]);
        } finally {
            setLoading(false);
        }
    };

    const handleSearch = () => {
        const trimmed = searchText.trim().toLowerCase();
        if (!trimmed) {
            fetchStates();
            return;
        }
        setStates((prev) => prev.filter(c => c.nodeName.toLowerCase().includes(trimmed)));
    };

    const handleReset = () => {
        setSearchText("");
        fetchStates();
    };

    const handleAdd = () => {
        setSelectedState(null);
        setAddModalOpen(true);
    };

    const handleEdit = (record: StateData) => {
        setSelectedState(record);
        setEditModalOpen(true);
    };

    const handleView = (record: StateData) => {
        navigate(`/payrollsettings/location/countries/${countryId}/states/${record.geoId}/districts`, {
            state: {
                countryName,
                stateId: record.geoId,
                stateName: record.nodeName
            }
        });
    };

    const handleModalSave = () => {
        fetchStates();
    };

    const columns: ColumnsType<StateData> = [
        {
            title: "State Name",
            dataIndex: "nodeName",
            key: "nodeName",
            width: "50%",
            render: (text) => <strong>{text}</strong>,
        },
        {
            title: "Actions",
            key: "actions",
            width: "50%",
            render: (_, record) => (
                <Space size="middle">
                    <Button
                        type="primary"
                        ghost
                        size="small"
                        icon={<BuildOutlined />}
                        onClick={() => handleView(record)}
                    >
                        View Districts
                    </Button>
                    <Button
                        type="default"
                        size="small"
                        icon={<EditOutlined />}
                        onClick={() => handleEdit(record)}
                    >
                        Edit
                    </Button>
                </Space>
            ),
        },
    ];

    return (
        <div className="master-data-container">
            <Flex justify="space-between" align="center" style={{ marginBottom: 24 }} wrap="wrap" gap="middle">
                <Flex align="center" gap="large">
                    <span 
                        onClick={() => navigate("/payrollsettings/location/countries")} 
                        style={{ cursor: "pointer", color: "black", display: "flex", alignItems: "center", gap: "8px", fontSize: "16px", fontWeight: 500 }}
                    >
                        <ArrowLeftOutlined /> Back
                    </span>
                    <div>
                        <Title level={2} style={{ margin: 0 }}>States ({countryName})</Title>
                        <Breadcrumb
                            style={{ marginTop: 4 }}
                            items={[
                                { title: <HomeOutlined />, onClick: () => navigate("/") },
                                {
                                    title: "Payroll Settings",
                                    onClick: () => navigate("/payrollsettings"),
                                },
                                {
                                    title: "Countries",
                                    onClick: () => navigate("/payrollsettings/location/countries")
                                },
                                { title: countryName },
                                { title: "States" },
                            ]}
                        />
                    </div>
                </Flex>
                {!isMobile && (
                    <Space>
                        <Button
                            type={viewMode === "table" ? "primary" : "default"}
                            icon={<TableOutlined />}
                            onClick={() => setViewMode("table")}
                        />
                        <Button
                            type={viewMode === "card" ? "primary" : "default"}
                            icon={<AppstoreOutlined />}
                            onClick={() => setViewMode("card")}
                        />
                    </Space>
                )}
            </Flex>

            <Card style={{ marginBottom: 24 }} styles={{ body: { padding: "16px 24px" } }}>
                <Flex justify="space-between" align="center" wrap="wrap" gap="middle">
                    <Space size="middle" wrap>
                        <Input
                            placeholder="Search states..."
                            prefix={<SearchOutlined />}
                            value={searchText}
                            onChange={(e) => setSearchText(e.target.value)}
                            onPressEnter={handleSearch}
                            style={{ width: 250 }}
                            allowClear
                        />
                        <Button type="primary" onClick={handleSearch}>
                            Search
                        </Button>
                        <Button icon={<ReloadOutlined />} onClick={handleReset}>
                            Reset
                        </Button>
                    </Space>
                    <Button
                        type="primary"
                        icon={<PlusOutlined />}
                        onClick={handleAdd}
                    >
                        Add State
                    </Button>
                </Flex>
            </Card>

            <Spin spinning={loading}>
                {currentViewMode === "table" ? (
                    <Card styles={{ body: { padding: 0 } }}>
                        <Table
                            columns={columns}
                            dataSource={states}
                            rowKey="geoId"
                            pagination={{
                                pageSize: 10,
                                showSizeChanger: true,
                            }}
                            scroll={{ x: 'max-content' }}
                        />
                    </Card>
                ) : (
                    <Row gutter={[16, 16]}>
                        {states.map((state) => (
                            <Col xs={24} sm={12} md={8} lg={6} key={state.geoId}>
                                <Card
                                    hoverable
                                    actions={[
                                        <Button
                                            type="text"
                                            icon={<BuildOutlined />}
                                            onClick={() => handleView(state)}
                                            style={{ color: '#1890ff' }}
                                        >
                                            Districts
                                        </Button>,
                                        <Button
                                            type="text"
                                            icon={<EditOutlined />}
                                            onClick={() => handleEdit(state)}
                                        >
                                            Edit
                                        </Button>
                                    ]}
                                >
                                    <Card.Meta
                                        title={state.nodeName}
                                        description={`State of ${countryName}`}
                                    />
                                </Card>
                            </Col>
                        ))}
                    </Row>
                )}
            </Spin>

            <AddEditState
                open={addModalOpen}
                onCancel={() => setAddModalOpen(false)}
                onSave={handleModalSave}
                stateData={null}
                countryId={Number(countryId)}
                mode="add"
            />
            
            <AddEditState
                open={editModalOpen}
                onCancel={() => setEditModalOpen(false)}
                onSave={handleModalSave}
                stateData={selectedState}
                countryId={Number(countryId)}
                mode="edit"
            />
        </div>
    );
};

export default StatePage;

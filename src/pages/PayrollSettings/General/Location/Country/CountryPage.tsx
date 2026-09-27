import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { EnvironmentOutlined } from '@ant-design/icons';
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
    Switch,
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
import AddEditCountry, { CountryData } from "./Dialog/AddEditCountry";
import { usePageTitle } from "../../../../../hooks/usePageTitle";
import { usePermissions } from "../../../../../hooks/usePermission";
import { ENTITY, OP, perm } from "../../../../../constants/permissions";
import "../../Universities/University/Universities.css"; // Reuse Universities CSS

const { Title } = Typography;
const { useBreakpoint } = Grid;

const CountryPage: React.FC = () => {
    const navigate = useNavigate();
    const screens = useBreakpoint();
    const isMobile = !screens.md;
    usePageTitle("Countries");
    const { hasPermission } = usePermissions();
    const canCreate = hasPermission(perm(ENTITY.COUNTRY, OP.CREATE));
    const canUpdate = hasPermission(perm(ENTITY.COUNTRY, OP.UPDATE));

    const [viewMode, setViewMode] = useState<"table" | "card">("table");
    const [addModalOpen, setAddModalOpen] = useState(false);
    const [editModalOpen, setEditModalOpen] = useState(false);
    const [selectedCountry, setSelectedCountry] = useState<CountryData | null>(null);
    const [countries, setCountries] = useState<CountryData[]>([]);
    const [loading, setLoading] = useState(false);
    const [searchText, setSearchText] = useState("");

    const currentViewMode = isMobile ? "card" : viewMode;

    useEffect(() => {
        fetchCountries();
    }, []);

    const fetchCountries = async () => {
        setLoading(true);
        try {
            const response = await superAdmin.getGeoTree("COUNTRY");
            if (response?.status && response?.data) {
                // Backend returns list directly for geoTree
                const resultData = response.data || [];
                setCountries(resultData);
            } else {
                toastService.error(response?.message || "Failed to fetch countries");
                setCountries([]);
            }
        } catch (error: any) {
            toastService.error(error?.message || "Failed to fetch countries");
            setCountries([]);
        } finally {
            setLoading(false);
        }
    };

    const handleSearch = () => {
        // Simple client-side search since geoTree is unpaginated
        const trimmed = searchText.trim().toLowerCase();
        if (!trimmed) {
            fetchCountries();
            return;
        }
        setCountries((prev) => prev.filter(c => c.nodeName.toLowerCase().includes(trimmed)));
    };

    const handleReset = () => {
        setSearchText("");
        fetchCountries();
    };

    const handleAdd = () => {
        setSelectedCountry(null);
        setAddModalOpen(true);
    };

    const handleEdit = (record: CountryData) => {
        setSelectedCountry(record);
        setEditModalOpen(true);
    };

    const handleView = (record: CountryData) => {
        navigate(`/payrollsettings/location/countries/${record.geoId}/states`, {
            state: {
                countryId: record.geoId,
                countryName: record.nodeName
            }
        });
    };

    const handleModalSave = () => {
        fetchCountries();
    };

    const columns: ColumnsType<CountryData> = [
        {
            title: "Country Name",
            dataIndex: "nodeName",
            key: "nodeName",
            width: "50%",
        },
        {
            title: "VIEW STATES",
            key: "viewStates",
            width: "25%",
            render: (_, record) => (
                <Button type="link" onClick={() => handleView(record)}>
                    <EnvironmentOutlined />
                </Button>
            ),
        },
        {
            title: "ACTION",
            key: "actions",
            width: "25%",
            render: (_, record) => (
                canUpdate ? (
                    <Button type="link" onClick={() => handleEdit(record)}>
                        <EditOutlined />
                    </Button>
                ) : null
            ),
        },
    ];

    return (
        <div className="master-data-container">
            <Flex justify="space-between" align="center" style={{ marginBottom: 24 }} wrap="wrap" gap="middle">
                <Flex align="center" gap="large">
                    <span
  onClick={() => navigate(-1)}
  style={{ cursor: "pointer", color: "black", display: "flex", alignItems: "center", gap: "8px", fontSize: "16px", fontWeight: 500 }}
>
  <ArrowLeftOutlined /> Back
</span>
                    <div>
                        <Title level={2} style={{ margin: 0 }}>Countries</Title>
                        <Breadcrumb
                            style={{ marginTop: 4 }}
                            items={[
                                { title: <HomeOutlined />, onClick: () => navigate("/") },
                                {
                                    title: "Master Setting",
                                    onClick: () => navigate("/payrollsettings"),
                                },
                                { title: "Location" },
                                { title: "Countries" },
                            ]}
                        />
                    </div>
                </Flex>
                <Flex align="center" gap="middle">
                    {!isMobile && (
                        <Space>
                            <TableOutlined />
                            <Switch
                                checked={viewMode === "table"}
                                onChange={(checked) => setViewMode(checked ? "table" : "card")}
                                checkedChildren="Table"
                                unCheckedChildren="Card"
                            />
                            <AppstoreOutlined />
                        </Space>
                    )}
                    {canCreate && (
                        <Button
                            type="primary"
                            icon={<PlusOutlined />}
                            onClick={handleAdd}
                        >
                            Add Country
                        </Button>
                    )}
                </Flex>
            </Flex>

            <Flex gap="small" style={{ marginBottom: 16 }}>
                <Input
                    placeholder="Search countries..."
                    value={searchText}
                    onChange={(e) => setSearchText(e.target.value)}
                    onPressEnter={handleSearch}
                    allowClear
                    style={{ height: '32px' }}
                />
                <Button
                    type="primary"
                    icon={<SearchOutlined />}
                    onClick={handleSearch}
                    style={{ height: '32px' }}
                >
                    {!isMobile && "Search"}
                </Button>
                <Button icon={<ReloadOutlined />} onClick={handleReset} style={{ height: '32px' }}>
                    {!isMobile && "Reset"}
                </Button>
            </Flex>

            <Spin spinning={loading}>
                {currentViewMode === "table" ? (
                    <Card styles={{ body: { padding: 0 } }}>
                        <Table
                            columns={columns}
                            dataSource={countries}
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
                        {countries.map((country) => (
                            <Col xs={24} sm={12} md={8} lg={6} key={country.geoId}>
                                <Card
                                    hoverable
                                    actions={[
                                        <Button
                                            type="text"
                                            icon={<EnvironmentOutlined />}
                                            onClick={() => handleView(country)}
                                            style={{ color: '#1890ff' }}
                                        >
                                            States
                                        </Button>,
                                        ...(canUpdate ? [
                                            <Button
                                                type="text"
                                                icon={<EditOutlined />}
                                                onClick={() => handleEdit(country)}
                                            >
                                                Edit
                                            </Button>
                                        ] : [])
                                    ]}
                                >
                                    <Card.Meta
                                        title={country.nodeName}
                                        description="Country"
                                    />
                                </Card>
                            </Col>
                        ))}
                    </Row>
                )}
            </Spin>

            <AddEditCountry
                open={addModalOpen}
                onCancel={() => setAddModalOpen(false)}
                onSave={handleModalSave}
                countryData={null}
                mode="add"
            />
            
            <AddEditCountry
                open={editModalOpen}
                onCancel={() => setEditModalOpen(false)}
                onSave={handleModalSave}
                countryData={selectedCountry}
                mode="edit"
            />
        </div>
    );
};

export default CountryPage;

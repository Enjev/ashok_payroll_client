import React, { useEffect, useState } from "react";
import { useNavigate, useParams, useLocation } from "react-router-dom";
import { CompassOutlined } from '@ant-design/icons';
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
import AddEditDistrict, { DistrictData } from "./Dialog/AddEditDistrict";
import { usePageTitle } from "../../../../../hooks/usePageTitle";
import { usePermissions } from "../../../../../hooks/usePermission";
import { ENTITY, OP, perm } from "../../../../../constants/permissions";
import "../../Universities/University/Universities.css";

const { Title } = Typography;
const { useBreakpoint } = Grid;

const DistrictPage: React.FC = () => {
    const navigate = useNavigate();
    const { countryId, stateId } = useParams<{ countryId: string, stateId: string }>();
    const location = useLocation();
    
    // We grab the countryName and stateName passed down through the router state
    const countryName = location.state?.countryName || "Country";
    const stateName = location.state?.stateName || "State";
    
    const screens = useBreakpoint();
    const isMobile = !screens.md;
    usePageTitle("Districts");
    const { hasPermission } = usePermissions();
    const canCreate = hasPermission(perm(ENTITY.DISTRICT, OP.CREATE));
    const canUpdate = hasPermission(perm(ENTITY.DISTRICT, OP.UPDATE));

    const [viewMode, setViewMode] = useState<"table" | "card">("table");
    const [addModalOpen, setAddModalOpen] = useState(false);
    const [editModalOpen, setEditModalOpen] = useState(false);
    const [selectedDistrict, setSelectedDistrict] = useState<DistrictData | null>(null);
    const [districts, setDistricts] = useState<DistrictData[]>([]);
    const [loading, setLoading] = useState(false);
    const [searchText, setSearchText] = useState("");

    const currentViewMode = isMobile ? "card" : viewMode;

    useEffect(() => {
        if (!stateId || !countryId) {
            navigate("/payrollsettings/location/countries");
            return;
        }
        fetchDistricts();
    }, [stateId]);

    const fetchDistricts = async () => {
        if (!stateId) return;
        setLoading(true);
        try {
            const response = await superAdmin.getGeoTree("DISTRICT", Number(stateId));
            if (response?.status && response?.data) {
                const resultData = response.data || [];
                setDistricts(resultData);
            } else {
                toastService.error(response?.message || "Failed to fetch districts");
                setDistricts([]);
            }
        } catch (error: any) {
            toastService.error(error?.message || "Failed to fetch districts");
            setDistricts([]);
        } finally {
            setLoading(false);
        }
    };

    const handleSearch = () => {
        const trimmed = searchText.trim().toLowerCase();
        if (!trimmed) {
            fetchDistricts();
            return;
        }
        setDistricts((prev) => prev.filter(c => c.nodeName.toLowerCase().includes(trimmed)));
    };

    const handleReset = () => {
        setSearchText("");
        fetchDistricts();
    };

    const handleAdd = () => {
        setSelectedDistrict(null);
        setAddModalOpen(true);
    };

    const handleEdit = (record: DistrictData) => {
        setSelectedDistrict(record);
        setEditModalOpen(true);
    };

    const handleModalSave = () => {
        fetchDistricts();
    };

    const columns: ColumnsType<DistrictData> = [
        {
            title: "District Name",
            dataIndex: "nodeName",
            key: "nodeName",
            width: "50%",
        },
        {
            title: "ACTION",
            key: "actions",
            width: "50%",
            render: (_, record) => (
                <Space>
                    {canUpdate && (
                        <Button type="link" onClick={() => handleEdit(record)}>
                            <EditOutlined />
                        </Button>
                    )}
                </Space>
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
                        <Title level={2} style={{ margin: 0 }}>Districts ({stateName})</Title>
                        <Breadcrumb
                            style={{ marginTop: 4 }}
                            items={[
                                { title: <HomeOutlined />, onClick: () => navigate("/") },
                                {
                                    title: "Master Setting",
                                    onClick: () => navigate("/payrollsettings"),
                                },
                                {
                                    title: "Countries",
                                    onClick: () => navigate("/payrollsettings/location/countries")
                                },
                                {
                                    title: countryName,
                                    onClick: () => navigate(`/payrollsettings/location/countries/${countryId}/states`, { state: { countryName } })
                                },
                                { title: stateName },
                                { title: "Districts" },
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
                            Add District
                        </Button>
                    )}
                </Flex>
            </Flex>

            <Flex gap="small" style={{ marginBottom: 16 }}>
                <Input
                    placeholder="Search districts..."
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
                            dataSource={districts}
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
                        {districts.map((district) => (
                            <Col xs={24} sm={12} md={8} lg={6} key={district.geoId}>
                                <Card
                                    hoverable
                                    actions={[
                                        ...(canUpdate ? [
                                            <Button
                                                type="text"
                                                icon={<EditOutlined />}
                                                onClick={() => handleEdit(district)}
                                            >
                                                Edit
                                            </Button>
                                        ] : [])
                                    ]}
                                >
                                    <Card.Meta
                                        title={district.nodeName}
                                        description={`District in ${stateName}`}
                                    />
                                </Card>
                            </Col>
                        ))}
                    </Row>
                )}
            </Spin>

            <AddEditDistrict
                open={addModalOpen}
                onCancel={() => setAddModalOpen(false)}
                onSave={handleModalSave}
                districtData={null}
                stateId={Number(stateId)}
                mode="add"
            />
            
            <AddEditDistrict
                open={editModalOpen}
                onCancel={() => setEditModalOpen(false)}
                onSave={handleModalSave}
                districtData={selectedDistrict}
                stateId={Number(stateId)}
                mode="edit"
            />
        </div>
    );
};

export default DistrictPage;

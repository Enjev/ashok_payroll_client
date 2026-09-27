import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
    Table,
    Button,
    Spin,
    Tag,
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
import { superAdmin } from "../../../../services/api.services";
import toastService from "../../../../utils/toastService";
import AddEditAccommodation, { AccommodationData } from "./Dialog/AddEditAccommodation";
import { usePageTitle } from "../../../../hooks/usePageTitle";
import { usePermissions } from "../../../../hooks/usePermission";
import { ENTITY, OP, perm } from "../../../../constants/permissions";

const { Title } = Typography;
const { useBreakpoint } = Grid;

const AccommodationPage: React.FC = () => {
    const navigate = useNavigate();
    const screens = useBreakpoint();
    const isMobile = !screens.md;
    usePageTitle("Accommodation");
    const { hasPermission } = usePermissions();
    const canCreate = hasPermission(perm(ENTITY.ACCOMMODATION, OP.CREATE));
    const canUpdate = hasPermission(perm(ENTITY.ACCOMMODATION, OP.UPDATE));

    const [viewMode, setViewMode] = useState<"table" | "card">("table");
    const [addModalOpen, setAddModalOpen] = useState(false);
    const [editModalOpen, setEditModalOpen] = useState(false);
    const [selectedAccommodation, setSelectedAccommodation] = useState<AccommodationData | null>(null);
    const [accommodations, setAccommodations] = useState<AccommodationData[]>([]);
    const [loading, setLoading] = useState(false);
    const [searchText, setSearchText] = useState("");

    const [pagination, setPagination] = useState({
        current: 1,
        pageSize: 10,
        total: 0,
    });

    const currentViewMode = isMobile ? "card" : viewMode;

    useEffect(() => {
        fetchAccommodations();
    }, []);

    const fetchAccommodations = async (
        page: number = 1,
        size: number = 10,
        search: string = ""
    ) => {
        setLoading(true);
        try {
            const response = await superAdmin.searchLookupByCategory("ACCOMMODATION", search, page - 1, size);

            if (response?.status && response?.data) {
                const resultData = response.data.content || [];
                const total = response.data.totalElements || 0;
                const currentPage = (response.data.currentPage || 0) + 1;
                const pageSize = response.data.pageSize || size;

                const mapped: AccommodationData[] = resultData.map((lookup: any) => ({
                    accommodationId: lookup.lookupId,
                    accommodationName: lookup.lookupValue,
                    status: lookup.isActive ? 1 : 0,
                }));

                setAccommodations(mapped);
                setPagination({ current: currentPage, pageSize, total });
            } else {
                toastService.error(response?.errmessage || "Failed to fetch accommodation types");
                setAccommodations([]);
                setPagination({ ...pagination, total: 0 });
            }
        } catch (error: any) {
            toastService.error(error?.message || "Failed to fetch accommodation types");
            console.error("Error fetching accommodations:", error);
            setAccommodations([]);
        } finally {
            setLoading(false);
        }
    };

    const handleSearch = () => {
        const trimmed = searchText.trim();
        if (!trimmed) {
            toastService.error("Enter at least one character");
            return;
        }
        fetchAccommodations(1, pagination.pageSize, trimmed);
    };

    const handleReset = () => {
        setSearchText("");
        fetchAccommodations(1, pagination.pageSize);
    };

    const handleTableChange = (page: number, pageSize?: number) => {
        const size = pageSize ?? pagination.pageSize;
        fetchAccommodations(page, size, searchText.trim());
    };

    const handleAdd = () => {
        setSelectedAccommodation(null);
        setAddModalOpen(true);
    };

    const handleEdit = (record: AccommodationData) => {
        setSelectedAccommodation(record);
        setEditModalOpen(true);
    };

    const handleModalSave = () => {
        fetchAccommodations(pagination.current, pagination.pageSize, searchText.trim());
    };

    const columns: ColumnsType<AccommodationData> = [
        {
            title: "Accommodation Type",
            dataIndex: "accommodationName",
            key: "accommodationName",
        },
        {
            title: "Status",
            dataIndex: "status",
            key: "status",
            render: (status: number) => (
                <Tag color={status ? "green" : "red"}>
                    {status ? "Active" : "Inactive"}
                </Tag>
            ),
        },
        {
            title: "Action",
            key: "action",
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
        <div style={{ padding: isMobile ? "16px" : "24px" }}>
            <Row gutter={[16, 16]} align="middle" style={{ marginBottom: 24 }}>
                <Col span={24}>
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
                                    Accommodation
                                </Title>
                                <Breadcrumb
                                    style={{ marginTop: "4px" }}
                                    items={[
                                        { title: <HomeOutlined />, onClick: () => navigate("/") },
                                        {
                                            title: "Master Setting",
                                            onClick: () => navigate("/payrollsettings"),
                                        },
                                        { title: "Accommodation" },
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
                                        onChange={(checked) =>
                                            setViewMode(checked ? "table" : "card")
                                        }
                                        checkedChildren="Table"
                                        unCheckedChildren="Card"
                                    />
                                    <AppstoreOutlined />
                                </Space>
                            )}
                            {canCreate && (
                                <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
                                    Add Accommodation
                                </Button>
                            )}
                        </Flex>
                    </Flex>
                </Col>
            </Row>

            <Flex gap="small" style={{ marginBottom: 16 }}>
                <Input
                    placeholder="Search accommodation types"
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
                    {!isMobile && "Apply"}
                </Button>
                <Button icon={<ReloadOutlined />} onClick={handleReset} style={{ height: '32px' }}>
                    {!isMobile && "Reset"}
                </Button>
            </Flex>

            {loading ? (
                <div style={{ textAlign: "center", padding: "50px" }}>
                    <Spin size="large" />
                </div>
            ) : currentViewMode === "table" ? (
                <Table
                    rowKey="accommodationId"
                    columns={columns}
                    dataSource={accommodations}
                    pagination={{
                        current: pagination.current,
                        pageSize: pagination.pageSize,
                        total: pagination.total,
                        showSizeChanger: true,
                        onChange: handleTableChange,
                        onShowSizeChange: handleTableChange,
                    }}
                />
            ) : (
                <Row gutter={[16, 16]}>
                    {accommodations.map((item) => (
                        <Col xs={24} sm={12} md={8} lg={6} key={item.accommodationId}>
                            <Card
                                title={item.accommodationName}
                                size={isMobile ? "default" : "small"}
                                extra={
                                    canUpdate ? (
                                        <Button
                                            type="text"
                                            icon={<EditOutlined />}
                                            onClick={() => handleEdit(item)}
                                        />
                                    ) : null
                                }
                            >
                                <Flex vertical gap="small">
                                    <Tag color={item.status ? "green" : "red"}>
                                        {item.status ? "Active" : "Inactive"}
                                    </Tag>
                                </Flex>
                            </Card>
                        </Col>
                    ))}
                </Row>
            )}

            <AddEditAccommodation
                open={addModalOpen}
                accommodationData={selectedAccommodation}
                mode="add"
                onSave={handleModalSave}
                onCancel={() => setAddModalOpen(false)}
            />
            <AddEditAccommodation
                open={editModalOpen}
                accommodationData={selectedAccommodation}
                mode="edit"
                onSave={handleModalSave}
                onCancel={() => setEditModalOpen(false)}
            />
        </div>
    );
};

export default AccommodationPage;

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
import AddEditDivision, { DivisionData } from "./Dialog/AddEditDivision";
import { usePageTitle } from "../../../../hooks/usePageTitle";
import { usePermissions } from "../../../../hooks/usePermission";
import { ENTITY, OP, perm } from "../../../../constants/permissions";
import "./Division.css";

const { Title } = Typography;
const { useBreakpoint } = Grid;

const DivisionPage: React.FC = () => {
    const navigate = useNavigate();
    const screens = useBreakpoint();
    const isMobile = !screens.md;
    usePageTitle("Divisions");
    const { hasPermission } = usePermissions();
    const canCreate = hasPermission(perm(ENTITY.DIVISION, OP.CREATE));
    const canUpdate = hasPermission(perm(ENTITY.DIVISION, OP.UPDATE));

    const [viewMode, setViewMode] = useState<"table" | "card">("table");
    const [addModalOpen, setAddModalOpen] = useState(false);
    const [editModalOpen, setEditModalOpen] = useState(false);
    const [selectedDivision, setSelectedDivision] = useState<DivisionData | null>(null);
    const [divisions, setDivisions] = useState<DivisionData[]>([]);
    const [loading, setLoading] = useState(false);
    const [searchText, setSearchText] = useState("");

    const [pagination, setPagination] = useState({
        current: 1,
        pageSize: 10,
        total: 0,
    });

    const currentViewMode = isMobile ? "card" : viewMode;

    useEffect(() => {
        fetchDivisions();
    }, []);

    const fetchDivisions = async (
        page: number = 1,
        size: number = 10,
        search: string = ""
    ) => {
        setLoading(true);
        try {
            // Fetch from Division API
            const response = await superAdmin.searchDivisions(search, page - 1, size);

            if (response?.status && response?.data) {
                const resultData = response.data.content || [];
                const total = response.data.totalElements || 0;
                const currentPage = (response.data.currentPage || 0) + 1;
                const pageSize = response.data.pageSize || size;

                // Map Common Lookup fields to Division fields
                const mappedDivisions: DivisionData[] = resultData.map((lookup: any) => ({
                    divisionId: lookup.lookupId,
                    divisionName: lookup.lookupValue,
                    status: lookup.isActive ? 1 : 0,
                }));

                setDivisions(mappedDivisions);
                setPagination({
                    current: currentPage,
                    pageSize: pageSize,
                    total: total,
                });
            } else {
                toastService.error(
                    response?.errmessage || "Failed to fetch divisions"
                );
                setDivisions([]);
                setPagination({ ...pagination, total: 0 });
            }
        } catch (error: any) {
            toastService.error(error?.message || "Failed to fetch divisions");
            console.error("Error fetching divisions:", error);
            setDivisions([]);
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
        fetchDivisions(1, pagination.pageSize, trimmed);
    };

    const handleReset = () => {
        setSearchText("");
        fetchDivisions(1, pagination.pageSize);
    };

    const handleTableChange = (page: number, pageSize?: number) => {
        const size = pageSize ?? pagination.pageSize;
        fetchDivisions(page, size, searchText.trim());
    };

    const handleAdd = () => {
        setSelectedDivision(null);
        setAddModalOpen(true);
    };

    const handleEdit = (record: DivisionData) => {
        setSelectedDivision(record);
        setEditModalOpen(true);
    };

    const handleModalSave = () => {
        fetchDivisions(pagination.current, pagination.pageSize, searchText.trim());
    };

    const columns: ColumnsType<DivisionData> = [
        {
            title: "Division Name",
            dataIndex: "divisionName",
            key: "divisionName",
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
                                    Divisions
                                </Title>
                                <Breadcrumb
                                    style={{ marginTop: "4px" }}
                                    items={[
                                        { title: <HomeOutlined />, onClick: () => navigate("/") },
                                        {
                                            title: "Master Setting",
                                            onClick: () => navigate("/payrollsettings"),
                                        },
                                        { title: "Divisions" },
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
                                    Add Division
                                </Button>
                            )}
                        </Flex>
                    </Flex>
                </Col>
            </Row>

            <Flex gap="small" style={{ marginBottom: 16 }}>
                <Input
                    placeholder="Search"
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
                    rowKey="divisionId"
                    columns={columns}
                    dataSource={divisions}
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
                    {divisions.map((item) => (
                        <Col xs={24} sm={12} md={8} lg={6} key={item.divisionId}>
                            <Card
                                title={item.divisionName}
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
            <AddEditDivision
                open={addModalOpen}
                divisionData={selectedDivision}
                mode="add"
                onSave={handleModalSave}
                onCancel={() => setAddModalOpen(false)}
            />
            <AddEditDivision
                open={editModalOpen}
                divisionData={selectedDivision}
                mode="edit"
                onSave={handleModalSave}
                onCancel={() => setEditModalOpen(false)}
            />
        </div>
    );
};

export default DivisionPage;
import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
    Table,
    Button,
    Card,
    Spin,
    Row,
    Col,
    Typography,
    Breadcrumb,
    Flex,
    Input,
    Space,
    Grid,
    Switch,
    Tag,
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
import AddEditKycCategory, { KycCategoryData } from "./Dialog/AddEditKycCategory";
import { usePageTitle } from "../../../../hooks/usePageTitle";
import { usePermissions } from "../../../../hooks/usePermission";
import { ENTITY, OP, perm } from "../../../../constants/permissions";
import "./KycCategory.css";

const { Title } = Typography;
const { useBreakpoint } = Grid;

const KycCategoryPage: React.FC = () => {
    const navigate = useNavigate();
    const screens = useBreakpoint();
    const isMobile = !screens.md;
    usePageTitle("KYC Types");
    const { hasPermission } = usePermissions();
    const canCreate = hasPermission(perm(ENTITY.KYC_CATEGORY, OP.CREATE));
    const canUpdate = hasPermission(perm(ENTITY.KYC_CATEGORY, OP.UPDATE));

    const [viewMode, setViewMode] = useState<"table" | "card">("table");
    const [addModalOpen, setAddModalOpen] = useState(false);
    const [editModalOpen, setEditModalOpen] = useState(false);
    const [selectedCategory, setSelectedCategory] = useState<KycCategoryData | null>(null);
    const [categories, setCategories] = useState<KycCategoryData[]>([]);
    const [loading, setLoading] = useState(false);
    const [searchText, setSearchText] = useState("");

    const [pagination, setPagination] = useState({
        current: 1,
        pageSize: 10,
        total: 0,
    });

    const currentViewMode = isMobile ? "card" : viewMode;

    useEffect(() => {
        fetchCategories();
    }, []);

    const fetchCategories = async (
        page: number = 1,
        size: number = 10,
        search: string = ""
    ) => {
        setLoading(true);
        try {
            const response = await superAdmin.searchCommonLookups('KYC_TYPE', search, page - 1, size);

            // Handle various response structures (legacy status: true vs new status: "success")
            const isSuccess = response?.status === true || response?.status === "success";
            const apiData = response?.data;

            if (isSuccess && apiData) {
                // If the backend returns a paginated object
                const resultData = apiData.content || (Array.isArray(apiData) ? apiData : []);
                const total = apiData.totalElements !== undefined ? apiData.totalElements : (Array.isArray(apiData) ? apiData.length : 0);
                const currentPage = (apiData.currentPage || 0) + 1;
                const pageSize = apiData.pageSize || size;

                const mappedCategories: KycCategoryData[] = resultData.map((lookup: any) => ({
                    lookupId: lookup.lookupId,
                    lookupValue: lookup.lookupValue,
                    status: lookup.isActive ? 1 : 0,
                }));

                setCategories(mappedCategories);
                setPagination({
                    current: currentPage,
                    pageSize: pageSize,
                    total: total,
                });
            } else {
                toastService.error(
                    response?.errmessage || response?.message || "Failed to fetch KYC types"
                );
                setCategories([]);
                setPagination({ ...pagination, total: 0 });
            }
        } catch (error: any) {
            toastService.error(
                error?.message || "Failed to fetch KYC types"
            );
            setCategories([]);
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
        fetchCategories(1, pagination.pageSize, trimmed);
    };

    const handleReset = () => {
        setSearchText("");
        fetchCategories(1, pagination.pageSize);
    };

    const handleTableChange = (page: number, pageSize?: number) => {
        const size = pageSize ?? pagination.pageSize;
        fetchCategories(page, size, searchText.trim());
    };

    const handleAdd = () => {
        setSelectedCategory(null);
        setAddModalOpen(true);
    };

    const handleEdit = (record: KycCategoryData) => {
        setSelectedCategory(record);
        setEditModalOpen(true);
    };

    const handleModalSave = () => {
        fetchCategories(pagination.current, pagination.pageSize, searchText.trim());
    };

    const columns: ColumnsType<KycCategoryData> = [
        {
            title: "Category Name",
            dataIndex: "lookupValue",
            key: "lookupValue",
        },
        {
            title: "Status",
            dataIndex: "status",
            key: "status",
            render: (status: number) => (
                <Tag color={status === 1 ? "green" : "red"}>
                    {status === 1 ? "Active" : "Inactive"}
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
                                    KYC Types
                                </Title>
                                <Breadcrumb
                                    style={{ marginTop: "4px" }}
                                    items={[
                                        { title: <HomeOutlined />, onClick: () => navigate("/") },
                                        {
                                            title: "Master Setting",
                                            onClick: () => navigate("/payrollsettings"),
                                        },
                                        { title: "KYC Types" },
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
                                    Add Category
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
                    rowKey="lookupId"
                    columns={columns}
                    dataSource={categories}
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
                    {categories.map((item) => (
                        <Col xs={24} sm={12} md={8} lg={6} key={item.lookupId}>
                            <Card
                                title={item.lookupValue}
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
                                    <Flex justify="space-between">
                                        <span>Status</span>
                                        <Tag color={item.status === 1 ? "green" : "red"}>
                                            {item.status === 1 ? "Active" : "Inactive"}
                                        </Tag>
                                    </Flex>
                                </Flex>
                            </Card>
                        </Col>
                    ))}
                </Row>
            )}
            <AddEditKycCategory
                open={addModalOpen}
                kycData={selectedCategory}
                mode="add"
                onSave={handleModalSave}
                onCancel={() => setAddModalOpen(false)}
            />
            <AddEditKycCategory
                open={editModalOpen}
                kycData={selectedCategory}
                mode="edit"
                onSave={handleModalSave}
                onCancel={() => setEditModalOpen(false)}
            />
        </div>
    );
};

export default KycCategoryPage;

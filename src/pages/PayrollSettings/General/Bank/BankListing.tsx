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
    BankOutlined,
} from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import { superAdmin } from "../../../../services/api.services";
import toastService from "../../../../utils/toastService";
import AddEditBank, { BankData } from "./Dialog/AddEditBank";
import { usePageTitle } from "../../../../hooks/usePageTitle";
import { usePermissions } from "../../../../hooks/usePermission";
import { ENTITY, OP, perm } from "../../../../constants/permissions";
import "./BankListing.css";

const { Title } = Typography;
const { useBreakpoint } = Grid;

const BankListingPage: React.FC = () => {
    const navigate = useNavigate();
    const screens = useBreakpoint();
    const isMobile = !screens.md;
    usePageTitle("Banks");
    const { hasPermission } = usePermissions();
    const canCreate = hasPermission(perm(ENTITY.BANK, OP.CREATE));
    const canUpdate = hasPermission(perm(ENTITY.BANK, OP.UPDATE));

    const [viewMode, setViewMode] = useState<"table" | "card">("table");
    const [addModalOpen, setAddModalOpen] = useState(false);
    const [editModalOpen, setEditModalOpen] = useState(false);
    const [selectedBank, setSelectedBank] = useState<BankData | null>(null);
    const [banks, setBanks] = useState<BankData[]>([]);
    const [loading, setLoading] = useState(false);
    const [searchText, setSearchText] = useState("");

    const [pagination, setPagination] = useState({
        current: 1,
        pageSize: 10,
        total: 0,
    });

    const currentViewMode = isMobile ? "card" : viewMode;

    useEffect(() => {
        fetchBanks();
    }, []);

    const fetchBanks = async (
        page: number = 1,
        size: number = 10,
        search: string = ""
    ) => {
        setLoading(true);
        try {
            const response = await superAdmin.getAllBanks();

            if (response?.status && response.data) {
                let resultData = response.data || [];

                // Apply client-side search filter if search term provided
                if (search && search.trim()) {
                    const searchLower = search.toLowerCase().trim();
                    resultData = resultData.filter((item: any) =>
                        item.bankName?.toLowerCase().includes(searchLower)
                    );
                }

                // Map backend response to BankData interface
                const mappedBanks: BankData[] = resultData.map((item: any) => ({
                    bankId: item.bankId,
                    bankName: item.bankName,
                    bankCode: item.bankCode,
                    isActive: item.isActive,
                    branchCount: item.branchCount || 0,
                }));

                // Apply client-side pagination
                const startIndex = (page - 1) * size;
                const endIndex = startIndex + size;
                const paginatedBanks = mappedBanks.slice(startIndex, endIndex);

                setBanks(paginatedBanks);
                setPagination({
                    current: page,
                    pageSize: size,
                    total: mappedBanks.length,
                });
            } else {
                toastService.error(
                    response?.errmessage || "Failed to fetch banks"
                );
                setBanks([]);
                setPagination(prev => ({ ...prev, total: 0 }));
            }
        } catch (error: any) {
            toastService.error(
                error?.message || "Failed to fetch banks"
            );
            setBanks([]);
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
        fetchBanks(1, pagination.pageSize, trimmed);
    };

    const handleReset = () => {
        setSearchText("");
        fetchBanks(1, pagination.pageSize);
    };

    const handleTableChange = (page: number, pageSize?: number) => {
        const size = pageSize ?? pagination.pageSize;
        fetchBanks(page, size, searchText.trim());
    };

    const handleAdd = () => {
        setSelectedBank(null);
        setAddModalOpen(true);
    };

    const handleEdit = (record: BankData) => {
        setSelectedBank(record);
        setEditModalOpen(true);
    };

    const handleView = (record: BankData) => {
        // Navigate to branches page for this bank
        navigate(`/payrollsettings/banks/${record.bankId}/branches`, {
            state: {
                bankId: record.bankId,
                bankName: record.bankName
            }
        });
    };

    const handleModalSave = () => {
        fetchBanks(pagination.current, pagination.pageSize, searchText.trim());
    };

    const columns: ColumnsType<BankData> = [
        {
            title: "Bank Name",
            dataIndex: "bankName",
            key: "bankName",
        },
        {
            title: "No. of Branches",
            dataIndex: "branchCount",
            key: "branchCount",
        },
        {
            title: "Action",
            key: "action",
            render: (_, record) => (
                <Space>
                    <Button type="link" icon={<BankOutlined />} onClick={() => handleView(record)} />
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
                                    Banks
                                </Title>
                                <Breadcrumb
                                    style={{ marginTop: "4px" }}
                                    items={[
                                        { title: <HomeOutlined />, onClick: () => navigate("/") },
                                        {
                                            title: "Master Setting",
                                            onClick: () => navigate("/payrollsettings"),
                                        },
                                        { title: "Banks" },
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
                                    Add Bank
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
                    rowKey="registryId"
                    columns={columns}
                    dataSource={banks}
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
                    {banks.map((item) => (
                        <Col xs={24} sm={12} md={8} lg={6} key={item.bankId}>
                            <Card
                                title={item.bankName}
                                size={isMobile ? "default" : "small"}
                                extra={
                                    <Space>
                                        <Button
                                            type="text"
                                            icon={<BankOutlined />}
                                            onClick={() => handleView(item)}
                                        />
                                        {canUpdate && (
                                            <Button
                                                type="text"
                                                icon={<EditOutlined />}
                                                onClick={() => handleEdit(item)}
                                            />
                                        )}
                                    </Space>
                                }
                            >
                                <div>
                                    <strong>No. of Branches:</strong> {item.branchCount || 0}
                                </div>
                            </Card>
                        </Col>
                    ))}
                </Row>
            )}
            <AddEditBank
                open={addModalOpen}
                bankData={selectedBank}
                mode="add"
                onSave={handleModalSave}
                onCancel={() => setAddModalOpen(false)}
            />
            <AddEditBank
                open={editModalOpen}
                bankData={selectedBank}
                mode="edit"
                onSave={handleModalSave}
                onCancel={() => setEditModalOpen(false)}
            />
        </div>
    );
};

export default BankListingPage;

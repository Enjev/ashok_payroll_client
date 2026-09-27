import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { BookOutlined } from '@ant-design/icons';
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
import AddEditUniversities, { UniversityData } from "./Dialog/AddEditUniversities";
import { usePageTitle } from "../../../../../hooks/usePageTitle";
import { usePermissions } from "../../../../../hooks/usePermission";
import { ENTITY, OP, perm } from "../../../../../constants/permissions";
import "./Universities.css";

const { Title } = Typography;
const { useBreakpoint } = Grid;

const UniversitiesPage: React.FC = () => {
    const navigate = useNavigate();
    const screens = useBreakpoint();
    const isMobile = !screens.md;
    usePageTitle("Universities");
    const { hasPermission } = usePermissions();
    const canCreate = hasPermission(perm(ENTITY.UNIVERSITY, OP.CREATE));
    const canUpdate = hasPermission(perm(ENTITY.UNIVERSITY, OP.UPDATE));

    const [viewMode, setViewMode] = useState<"table" | "card">("table");
    const [addModalOpen, setAddModalOpen] = useState(false);
    const [editModalOpen, setEditModalOpen] = useState(false);
    const [selectedUniversity, setSelectedUniversity] = useState<UniversityData | null>(null);
    const [universities, setUniversities] = useState<UniversityData[]>([]);
    const [loading, setLoading] = useState(false);
    const [searchText, setSearchText] = useState("");

    const [pagination, setPagination] = useState({
        current: 1,
        pageSize: 10,
        total: 0,
    });

    const currentViewMode = isMobile ? "card" : viewMode;

    useEffect(() => {
        fetchUniversities();
    }, []);

    const fetchUniversities = async (
        page: number = 1,
        size: number = 10,
        search: string = ""
    ) => {
        setLoading(true);
        try {
            const response = await superAdmin.searchUniversities(search, page - 1, size);

            if (response?.status && response?.data) {
                const resultData = response.data.content || [];
                const total = response.data.totalElements || 0;
                const currentPage = (response.data.currentPage || 0) + 1;
                const pageSize = response.data.pageSize || size;

                const mappedUniversities: UniversityData[] = resultData.map((node: any) => ({
                    eduNodeId: node.eduNodeId,
                    universityName: node.nodeName,
                    nodeType: node.nodeType,
                    parentNodeId: node.parentNodeId,
                }));

                setUniversities(mappedUniversities);
                setPagination({
                    current: currentPage,
                    pageSize: pageSize,
                    total: total,
                });
            } else {
                toastService.error(
                    response?.message || "Failed to fetch universities"
                );
                setUniversities([]);
                setPagination(prev => ({ ...prev, total: 0 }));
            }
        } catch (error: any) {
            toastService.error(error?.message || "Failed to fetch universities");
            setUniversities([]);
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
        fetchUniversities(1, pagination.pageSize, trimmed);
    };

    const handleReset = () => {
        setSearchText("");
        fetchUniversities(1, pagination.pageSize);
    };

    const handleTableChange = (page: number, pageSize?: number) => {
        const size = pageSize ?? pagination.pageSize;
        fetchUniversities(page, size, searchText.trim());
    };

    const handleAdd = () => {
        setSelectedUniversity(null);
        setAddModalOpen(true);
    };

    const handleEdit = (record: UniversityData) => {
        setSelectedUniversity(record);
        setEditModalOpen(true);
    };

    const handleView = (record: UniversityData) => {
        // Navigate to institutions page for this university
        navigate(`/payrollsettings/universities/${record.eduNodeId}/institutions`, {
            state: {
                universityId: record.eduNodeId,
                universityName: record.universityName
            }
        });
    };

    const handleModalSave = () => {
        fetchUniversities(pagination.current, pagination.pageSize, searchText.trim());
    };

    const columns: ColumnsType<UniversityData> = [
        {
            title: "University Name",
            dataIndex: "universityName",
            key: "universityName",
        },
        {
            title: "Type",
            dataIndex: "nodeType",
            key: "nodeType",
            render: (nodeType: string) => nodeType || "UNIVERSITY",
        },
        {
            title: "View Institutions",
            dataIndex: "viewInstitutions",
            key: "viewInstitutions",
            render: (_, record) => (
                <Space>
                    <Button type="link" onClick={() => handleView(record)}>
                        <BookOutlined />
                    </Button>
                </Space>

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
                                    Universities
                                </Title>
                                <Breadcrumb
                                    style={{ marginTop: "4px" }}
                                    items={[
                                        { title: <HomeOutlined />, onClick: () => navigate("/") },
                                        {
                                            title: "Master Setting",
                                            onClick: () => navigate("/payrollsettings"),
                                        },
                                        { title: "Universities" },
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
                                    Add University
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
                    rowKey="eduNodeId"
                    columns={columns}
                    dataSource={universities}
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
                    {universities.map((item) => (
                        <Col xs={24} sm={12} md={8} lg={6} key={item.eduNodeId}>
                            <Card
                                title={item.universityName}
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
                                        <span>Type</span>
                                        <strong>{item.nodeType || "UNIVERSITY"}</strong>
                                    </Flex>
                                </Flex>
                            </Card>
                        </Col>
                    ))}
                </Row>
            )}
            <AddEditUniversities
                open={addModalOpen}
                universityData={selectedUniversity}
                mode="add"
                onSave={handleModalSave}
                onCancel={() => setAddModalOpen(false)}
            />
            <AddEditUniversities
                open={editModalOpen}
                universityData={selectedUniversity}
                mode="edit"
                onSave={handleModalSave}
                onCancel={() => setEditModalOpen(false)}
            />
        </div>
    );
};

export default UniversitiesPage;

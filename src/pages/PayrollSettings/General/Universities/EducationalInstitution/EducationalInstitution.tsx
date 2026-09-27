import React, { useEffect, useState } from "react";
import { useNavigate, useParams, useLocation } from "react-router-dom";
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
import AddEditInstitution, { InstitutionData } from "./Dialog/AddEditInstitution";
import { usePageTitle } from "../../../../../hooks/usePageTitle";
import { usePermissions } from "../../../../../hooks/usePermission";
import { ENTITY, OP, perm } from "../../../../../constants/permissions";
import "./EducationalInstitution.css";

const { Title } = Typography;
const { useBreakpoint } = Grid;

const EducationalInstitutionPage: React.FC = () => {
    const navigate = useNavigate();
    const { universityId } = useParams<{ universityId: string }>();
    const location = useLocation();
    const screens = useBreakpoint();
    const isMobile = !screens.md;

    // Get university name from location state or set default
    const universityName = location.state?.universityName || "All Universities";

    usePageTitle(universityId ? `Institutions - ${universityName}` : "Educational Institutions");
    const { hasPermission } = usePermissions();
    const canCreate = hasPermission(perm(ENTITY.EDUCATIONAL_INSTITUTION, OP.CREATE));
    const canUpdate = hasPermission(perm(ENTITY.EDUCATIONAL_INSTITUTION, OP.UPDATE));

    const [viewMode, setViewMode] = useState<"table" | "card">("table");
    const [addModalOpen, setAddModalOpen] = useState(false);
    const [editModalOpen, setEditModalOpen] = useState(false);
    const [selectedInstitution, setSelectedInstitution] = useState<InstitutionData | null>(null);
    const [institutions, setInstitutions] = useState<InstitutionData[]>([]);
    const [loading, setLoading] = useState(false);
    const [searchText, setSearchText] = useState("");

    const [pagination, setPagination] = useState({
        current: 1,
        pageSize: 10,
        total: 0,
    });

    const currentViewMode = isMobile ? "card" : viewMode;

    useEffect(() => {
        fetchInstitutions();
    }, [universityId]);

    const fetchInstitutions = async (
        page: number = 1,
        size: number = 10,
        search: string = ""
    ) => {
        setLoading(true);
        try {
            // Fetch from EduTree API with INSTITUTION filter
            // Using getEduTree instead of getInstitutions in case the specific endpoint isn't available
            const response = await superAdmin.getEduTree("INSTITUTION");

            if (response?.status === "success" && response?.data) {
                const nodes = Array.isArray(response.data) ? response.data : [];

                // Map EduTree fields to Institution fields
                const mappedInstitutions: InstitutionData[] = nodes.map((node: any) => ({
                    eduNodeId: node.eduNodeId,
                    institutionName: node.nodeName,
                    nodeType: node.nodeType,
                    parentNodeId: node.parentNodeId,
                }));

                // Filter by university if universityId is provided
                let filteredByUniversity = mappedInstitutions;
                if (universityId) {
                    filteredByUniversity = mappedInstitutions.filter(
                        inst => inst.parentNodeId === parseInt(universityId)
                    );
                }

                // Client-side search filtering
                let filteredInstitutions = filteredByUniversity;
                if (search) {
                    filteredInstitutions = filteredByUniversity.filter(inst =>
                        inst.institutionName.toLowerCase().includes(search.toLowerCase())
                    );
                }

                // Client-side pagination
                const startIndex = (page - 1) * size;
                const endIndex = startIndex + size;
                const paginatedInstitutions = filteredInstitutions.slice(startIndex, endIndex);

                setInstitutions(paginatedInstitutions);
                setPagination({
                    current: page,
                    pageSize: size,
                    total: filteredInstitutions.length,
                });
            } else {
                toastService.error(
                    response?.message || "Failed to fetch institutions"
                );
            }
        } catch (error: any) {
            toastService.error(error?.message || "Failed to fetch institutions");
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
        fetchInstitutions(1, pagination.pageSize, trimmed);
    };

    const handleReset = () => {
        setSearchText("");
        fetchInstitutions(1, pagination.pageSize);
    };

    const handleTableChange = (page: number, pageSize?: number) => {
        const size = pageSize ?? pagination.pageSize;
        fetchInstitutions(page, size, searchText.trim());
    };

    const handleAdd = () => {
        setSelectedInstitution(null);
        setAddModalOpen(true);
    };

    const handleEdit = (record: InstitutionData) => {
        setSelectedInstitution(record);
        setEditModalOpen(true);
    };

    const handleModalSave = () => {
        fetchInstitutions(pagination.current, pagination.pageSize, searchText.trim());
    };

    const columns: ColumnsType<InstitutionData> = [
        {
            title: "Institution Name",
            dataIndex: "institutionName",
            key: "institutionName",
        },
        {
            title: "Type",
            dataIndex: "nodeType",
            key: "nodeType",
            render: (nodeType: string) => nodeType || "INSTITUTION",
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
                                    {universityId ? `Institutions - ${universityName}` : "Educational Institutions"}
                                </Title>
                                <Breadcrumb
                                    style={{ marginTop: "4px" }}
                                    items={[
                                        { title: <HomeOutlined />, onClick: () => navigate("/") },
                                        {
                                            title: "Master Setting",
                                            onClick: () => navigate("/payrollsettings"),
                                        },
                                        ...(universityId ? [
                                            {
                                                title: "Universities",
                                                onClick: () => navigate("/payrollsettings/universities"),
                                            },
                                            { title: universityName },
                                        ] : [
                                            { title: "Educational Institutions" },
                                        ]),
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
                                    Add Institution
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
                    dataSource={institutions}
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
                    {institutions.map((item) => (
                        <Col xs={24} sm={12} md={8} lg={6} key={item.eduNodeId}>
                            <Card
                                title={item.institutionName}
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
                                        <strong>{item.nodeType || "INSTITUTION"}</strong>
                                    </Flex>
                                </Flex>
                            </Card>
                        </Col>
                    ))}
                </Row>
            )}
            <AddEditInstitution
                open={addModalOpen}
                institutionData={selectedInstitution}
                mode="add"
                parentUniversityId={universityId ? parseInt(universityId) : undefined}
                onSave={handleModalSave}
                onCancel={() => setAddModalOpen(false)}
            />
            <AddEditInstitution
                open={editModalOpen}
                institutionData={selectedInstitution}
                mode="edit"
                onSave={handleModalSave}
                onCancel={() => setEditModalOpen(false)}
            />
        </div>
    );
};

export default EducationalInstitutionPage;

import React, { useState, useEffect } from "react";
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
    Popconfirm,
    Pagination,
} from "antd";
import {
    EditOutlined,
    SearchOutlined,
    ReloadOutlined,
    PlusOutlined,
    ArrowLeftOutlined,
    HomeOutlined,
    SettingOutlined,
    DeleteOutlined,
} from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import { superAdmin } from "../../../../services/api.services";
import toastService from "../../../../utils/toastService";
import { useNavigate } from "react-router-dom";
import AddEditVariableModal from "./Dialogs/AddEditVariableModal";
import { usePageTitle } from "../../../../hooks/usePageTitle";
import { usePermissions } from "../../../../hooks/usePermission";
import { ENTITY, OP, perm } from "../../../../constants/permissions";
import "./Variable.css";
import { setDefaultAutoSelectFamilyAttemptTimeout } from "net";

const { Title } = Typography;
const { useBreakpoint } = Grid;

export interface Variable {
    id: number;
    variableName: string;
    status: number;
    type: number;
    pf: boolean;
    esi: boolean;
    bonus: boolean;
    el: boolean;
    gratuity: boolean;
    ot: boolean;
    createdDateTime: string;
    createdBy: string;
    updatedDateTime: string;
    updatedBy: string;
}

const getTypeName = (type: number) => {
    switch (type) {
        case 0: return "Salary";
        case 1: return "Incentive";
        case 2: return "Deduction";
        default: return "-";
    }
};

const renderBoolean = (value: boolean) => (
    value ? <Tag color="blue">Yes</Tag> : <span style={{ color: '#ccc' }}>-</span>
);

const VariablePage: React.FC = () => {
    const navigate = useNavigate();
    const screens = useBreakpoint();
    const isMobile = !screens.md;
    usePageTitle("Variables");

    const { hasPermission } = usePermissions();
    const canCreate = hasPermission(perm(ENTITY.SALARY_VARIABLE, OP.CREATE));
    const canUpdate = hasPermission(perm(ENTITY.SALARY_VARIABLE, OP.UPDATE));

    const [viewMode, setViewMode] = useState<"table" | "card">("table");
    const [modalOpen, setModalOpen] = useState(false);
    const [modalMode, setModalMode] = useState<"add" | "edit">("add");
    const [selectedVariable, setSelectedVariable] = useState<Variable | null>(
        null
    );
    const [variableData, setVariableData] = useState<Variable[]>([]);
    const [loading, setLoading] = useState(false);
    const [searchText, setSearchText] = useState("");

    const [pagination, setPagination] = useState({
        current: 1,
        pageSize: 10,
        total: 0,
    });

    useEffect(() => {
        fetchVariables();
    }, []);

    const fetchVariables = async (
        page: number = 1,
        size: number = 10,
        search: string = ""
    ) => {
        setLoading(true);
        try {
            const response = await superAdmin.searchVariables(search, page - 1, size);
            if (response.status && response.data) {
                const resultData = response.data.content || [];
                const total = response.data.totalElements || 0;
                const currentPage = (response.data.currentPage || 0) + 1;
                const pageSize = response.data.pageSize || size;

                setVariableData(resultData);

                setPagination({
                    current: currentPage,
                    pageSize: pageSize,
                    total: total,
                });
            }
            else {
                toastService.error(response.errMessage || "Failed to fetch variables");
                setVariableData([]);
                setPagination(prev => ({ ...prev, total: 0 }));
            }
        } catch (error: any) {
            toastService.error(error?.message || error || "Failed to fetch variables");
            setVariableData([]);
        } finally {
            setLoading(false);
        }
    };

    // Pagination
    const handleTableChange = (page: number, pageSize?: number) => {
        fetchVariables(page, pageSize || pagination.pageSize, searchText.trim());
    };

    const handleSearchClick = () => {
        if (searchText.trim()) {
            fetchVariables(1, pagination.pageSize, searchText.trim());
        }
        else {
            toastService.error("enter atleast one character");
        }
    };

    const handleResetClick = () => {
        setSearchText("");
        fetchVariables(1, pagination.pageSize);
    };

    const handleAdd = () => {
        setModalMode("add");
        setSelectedVariable(null);
        setModalOpen(true);
    };

    const handleEdit = (record: Variable) => {
        setModalMode("edit");
        setSelectedVariable(record);
        setModalOpen(true);
    };

    const handleModalSave = (newVar: Variable) => {
        fetchVariables(pagination.current, pagination.pageSize, searchText);
    };


    const handleModalCancel = () => {
        setModalOpen(false);
        setSelectedVariable(null);
    };


    const columns: ColumnsType<Variable> = [
        {
            title: "Variable Name",
            dataIndex: "variableName",
            key: "variableName",
        },
        {
            title: "Type",
            dataIndex: "type",
            key: "type",
            render: (type: number) => getTypeName(type),
        },
        {
            title: "PF",
            dataIndex: "pf",
            key: "pf",
            render: renderBoolean,
        },
        {
            title: "ESI",
            dataIndex: "esi",
            key: "esi",
            render: renderBoolean,
        },
        {
            title: "Bonus",
            dataIndex: "bonus",
            key: "bonus",
            render: renderBoolean,
        },
        {
            title: "EL",
            dataIndex: "el",
            key: "el",
            render: renderBoolean,
        },
        {
            title: "Gratuity",
            dataIndex: "gratuity",
            key: "gratuity",
            render: renderBoolean,
        },
        {
            title: "OT",
            dataIndex: "ot",
            key: "ot",
            render: renderBoolean,
        },
        {
            title: "Status",
            dataIndex: "status",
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
            {/* Header */}
            <Row gutter={[16, 16]} align="middle" style={{ marginBottom: 24 }}>
                <Col span={24}>
                    {isMobile ? (
                        // Mobile Header Layout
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
                                            Variable
                                        </Title>
                                        <Breadcrumb
                                            style={{ marginTop: "4px" }}
                                            items={[
                                                {
                                                    title: <HomeOutlined />,
                                                    onClick: () => navigate("/"),
                                                },
                                                {
                                                    title: "Master Setting",
                                                    onClick: () => navigate("/payrollsettings"),
                                                },
                                                {
                                                    title: "Variable",
                                                },
                                            ]}
                                        />
                                    </div>
                                </Flex>
                                {canCreate && (
                                    <Button
                                        type="primary"
                                        icon={<PlusOutlined />}
                                        onClick={handleAdd}
                                        size="small"
                                    >
                                        Add Variable
                                    </Button>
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
                                    <Title level={2} style={{ margin: 0 }}>Variable</Title>
                                    <Breadcrumb
                                        style={{ marginTop: "4px" }}
                                        items={[
                                            { title: <HomeOutlined />, onClick: () => navigate("/") },
                                            { title: "Master Setting", onClick: () => navigate("/payrollsettings") },
                                            { title: "Variable" },
                                        ]}
                                    />
                                </div>
                            </Flex>
                            {canCreate && (
                                <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
                                    Add Variable
                                </Button>
                            )}
                        </Flex>
                    )}
                </Col>
            </Row>

            {/* Search */}
            <Flex gap="small" style={{ marginBottom: 16 }}>
                <Input
                    placeholder="Search"
                    value={searchText}
                    onChange={(e) => setSearchText(e.target.value)}
                    onPressEnter={handleSearchClick}
                    allowClear
                    style={{ height: '32px' }}
                />
                <Button
                    type="primary"
                    icon={<SearchOutlined />}
                    onClick={handleSearchClick}
                    style={{ height: '32px' }}
                >
                    {!isMobile && "Apply"}
                </Button>
                <Button icon={<ReloadOutlined />} onClick={handleResetClick} style={{ height: '32px' }}>
                    {!isMobile && "Reset"}
                </Button>
            </Flex>

            {/* Table or Card View */}
            <div>
                {loading ? (
                    <div style={{ textAlign: "center", padding: "50px" }}>
                        <Spin size="large" />
                    </div>
                ) : viewMode === "table" ? (
                    <Table
                        rowKey="id"
                        columns={columns}
                        dataSource={variableData}
                        pagination={{
                            current: pagination.current,
                            pageSize: pagination.pageSize,
                            total: pagination.total,
                            onChange: (page, size) => fetchVariables(page, size, searchText),
                        }}
                    />
                ) : (
                    <Row gutter={[16, 16]}>
                        {variableData.map((item) => (
                            <Col xs={24} sm={12} md={8} lg={6} key={item.id}>
                                <Card
                                    title={item.variableName}
                                    size={isMobile ? "default" : "small"}
                                    extra={
                                        <Space>
                                            {canUpdate && (
                                                <Button
                                                    type="text"
                                                    icon={<EditOutlined />}
                                                    onClick={() => handleEdit(item)}
                                                    title="Edit Variable"
                                                    size={isMobile ? "small" : "middle"}
                                                />
                                            )}
                                        </Space>
                                    }
                                    style={{ height: "100%" }}
                                >
                                    <p>Type: {item.type}</p>
                                    <p>Status: {item.status ? "Active" : "Inactive"}</p>
                                </Card>
                            </Col>
                        ))}
                    </Row>


                )}
                <AddEditVariableModal
                    open={modalOpen}
                    mode={modalMode}
                    data={selectedVariable}
                    onSave={handleModalSave}
                    onCancel={() => setModalOpen(false)}
                />
            </div>
        </div>
    );
};

export default VariablePage;

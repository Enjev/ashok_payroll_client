import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
    Table,
    Button,
    Tag,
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
    Select,
    Tooltip,
    Modal,
} from "antd";
import {
    EditOutlined,
    EyeOutlined,
    SearchOutlined,
    ReloadOutlined,
    PlusOutlined,
    ArrowLeftOutlined,
    HomeOutlined,
    TableOutlined,
    AppstoreOutlined,
    ExclamationCircleOutlined,
    BankOutlined,
} from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import { superAdmin } from "../../../../services/api.services";
import toastService from "../../../../utils/toastService";
import AddEditCompany from "./Dialog/AddEditCompany";
import ViewCompanyModal from "./Dialog/ViewCompanyModal";
import { usePageTitle } from "../../../../hooks/usePageTitle";
import { usePermissions } from "../../../../hooks/usePermission";
import { ENTITY, OP, perm } from "../../../../constants/permissions";
import "./Company.css";

const { Title } = Typography;
const { useBreakpoint } = Grid;
const { Option } = Select;

// Company Data Interface matching backend response
export interface CompanyData {
    companyId: number;
    companyCode: string;
    companyName: string;
    companyRegNo?: string;
    pfRegNo?: string;
    esiRegNo?: string;
    ebServiceNo?: string;
    gstNo?: string;
    panNo?: string;
    cinNo?: string;
    logo?: string;
    website?: string;
    email?: string;
    phone?: string;
    isActive: boolean;
    createdBy?: string;
    createdDateTime?: string;
    updatedBy?: string;
    updatedDateTime?: string;
}

const CompanyPage: React.FC = () => {
    const navigate = useNavigate();
    const screens = useBreakpoint();
    const isMobile = !screens.md;
    usePageTitle("Company Management");
    const { hasPermission } = usePermissions();
    const canCreate = hasPermission(perm(ENTITY.COMPANY, OP.CREATE));
    const canUpdate = hasPermission(perm(ENTITY.COMPANY, OP.UPDATE));

    const [viewMode, setViewMode] = useState<"table" | "card">("table");
    const [addModalOpen, setAddModalOpen] = useState(false);
    const [editModalOpen, setEditModalOpen] = useState(false);
    const [viewModalOpen, setViewModalOpen] = useState(false);
    const [selectedCompany, setSelectedCompany] = useState<CompanyData | null>(null);
    const [companies, setCompanies] = useState<CompanyData[]>([]);
    const [loading, setLoading] = useState(false);
    const [searchText, setSearchText] = useState("");
    const [statusFilter, setStatusFilter] = useState<string>("all");

    const [pagination, setPagination] = useState({
        current: 1,
        pageSize: 10,
        total: 0,
    });

    const currentViewMode = isMobile ? "card" : viewMode;

    useEffect(() => {
        fetchCompanies();
    }, []);

    const fetchCompanies = async (
        page: number = 1,
        size: number = 10,
        search: string = searchText,
        status: string = statusFilter
    ) => {
        setLoading(true);
        try {
            const response = await superAdmin.searchCompanies(search, page - 1, size);

            if (response?.status && response.data) {
                const resultData = response.data.content || [];
                const total = response.data.totalElements || 0;
                const currentPage = (response.data.currentPage || 0) + 1;
                const pageSize = response.data.pageSize || size;

                const mappedCompanies: CompanyData[] = resultData.map((item: any) => ({
                    companyId: item.companyId,
                    companyCode: item.companyCode,
                    companyName: item.companyName,
                    companyRegNo: item.companyRegNo,
                    pfRegNo: item.pfRegNo,
                    esiRegNo: item.esiRegNo,
                    ebServiceNo: item.ebServiceNo,
                    gstNo: item.gstNo,
                    panNo: item.panNo,
                    cinNo: item.cinNo,
                    logo: item.logo,
                    website: item.website,
                    email: item.email,
                    phone: item.phone,
                    isActive: item.isActive,
                    createdBy: item.createdBy,
                    createdDateTime: item.createdDateTime,
                    updatedBy: item.updatedBy,
                    updatedDateTime: item.updatedDateTime,
                }));

                // Apply status filter client-side as backend only supports searchTerm
                let filtered = mappedCompanies;
                if (status === "active") {
                    filtered = mappedCompanies.filter(company => company.isActive);
                } else if (status === "inactive") {
                    filtered = mappedCompanies.filter(company => !company.isActive);
                }

                setCompanies(filtered);
                setPagination({
                    current: currentPage,
                    pageSize: pageSize,
                    total: total,
                });
            } else {
                toastService.error(response?.message || "Failed to fetch companies");
                setCompanies([]);
                setPagination(prev => ({ ...prev, total: 0 }));
            }
        } catch (error: any) {
            toastService.error(error?.message || "Failed to fetch companies");
            setCompanies([]);
        } finally {
            setLoading(false);
        }
    };

    const applyFilters = () => {
        fetchCompanies(1, pagination.pageSize, searchText.trim(), statusFilter);
    };

    const handleSearch = () => {
        fetchCompanies(1, pagination.pageSize, searchText.trim());
    };

    const handleReset = () => {
        setSearchText("");
        setStatusFilter("all");
        fetchCompanies(1, pagination.pageSize, "", "all");
    };

    const handleStatusFilterChange = (value: string) => {
        setStatusFilter(value);
        fetchCompanies(1, pagination.pageSize, searchText.trim(), value);
    };

    const handleTableChange = (page: number, pageSize?: number) => {
        const size = pageSize ?? pagination.pageSize;
        fetchCompanies(page, size);
    };

    const handleAdd = () => {
        setSelectedCompany(null);
        setAddModalOpen(true);
    };

    const handleEdit = (record: CompanyData) => {
        setSelectedCompany(record);
        setEditModalOpen(true);
    };

    const handleView = (record: CompanyData) => {
        setSelectedCompany(record);
        setViewModalOpen(true);
    };

    const handleOpenBankAccounts = (record: CompanyData) => {
        navigate(`/payrollsettings/company/${record.companyId}/bank-accounts`, {
            state: {
                companyId: record.companyId,
                companyName: record.companyName,
                companyCode: record.companyCode,
            },
        });
    };

    const handleToggleStatus = async (record: CompanyData) => {
        const newStatus = !record.isActive;
        const action = newStatus ? "activate" : "deactivate";

        // Check for active branches if deactivating
        if (!newStatus) {
            try {
                const branchResponse = await superAdmin.getBranchesByCompany(record.companyId);
                if ((branchResponse?.success || branchResponse?.status === "success") && Array.isArray(branchResponse.data)) {
                    const activeBranches = branchResponse.data.filter((b: any) => b.isActive);
                    if (activeBranches.length > 0) {
                        Modal.warning({
                            title: "Warning: Active Branches Found",
                            content: `This company has ${activeBranches.length} active branch(es). Deactivating the company will NOT automatically deactivate branches. Do you still want to continue?`,
                            okText: "Continue",
                            onOk: async () => {
                                await performStatusUpdate(record.companyId, newStatus, action);
                            },
                        });
                        return;
                    }
                }
            } catch {
                // Continue with status update if branch check fails
            }
        }

        Modal.confirm({
            title: `Confirm ${action}`,
            icon: <ExclamationCircleOutlined />,
            content: `Are you sure you want to ${action} company "${record.companyName}"?`,
            okText: "Yes",
            cancelText: "No",
            onOk: async () => {
                await performStatusUpdate(record.companyId, newStatus, action);
            },
        });
    };

    const performStatusUpdate = async (companyId: number, newStatus: boolean, action: string) => {
        try {
            const response = await superAdmin.updateCompanyStatus(companyId, newStatus);
            if (response?.success || response?.status === "success") {
                toastService.success(`Company ${action}d successfully`);
                fetchCompanies();
            } else {
                toastService.error(response?.message || `Failed to ${action} company`);
            }
        } catch (error: any) {
            toastService.error(error?.message || `Failed to ${action} company`);
        }
    };

    const handleModalSave = () => {
        fetchCompanies();
    };

    const columns: ColumnsType<CompanyData> = [
        {
            title: "Company Code",
            dataIndex: "companyCode",
            key: "companyCode",
            render: (text, record) => (
                <Button type="link" onClick={() => handleView(record)} style={{ padding: 0 }}>
                    {text}
                </Button>
            ),
        },
        {
            title: "Company Name",
            dataIndex: "companyName",
            key: "companyName",
            sorter: (a, b) => a.companyName.localeCompare(b.companyName),
        },
        {
            title: "GST No",
            dataIndex: "gstNo",
            key: "gstNo",
            responsive: ["md"],
        },
        {
            title: "PAN No",
            dataIndex: "panNo",
            key: "panNo",
            responsive: ["lg"],
        },
        {
            title: "Email",
            dataIndex: "email",
            key: "email",
            responsive: ["xl"],
        },
        {
            title: "Phone",
            dataIndex: "phone",
            key: "phone",
            responsive: ["xl"],
        },
        {
            title: "Status",
            dataIndex: "isActive",
            key: "isActive",
            render: (isActive: boolean) => (
                <Tag color={isActive ? "success" : "error"}>
                    {isActive ? "Active" : "Inactive"}
                </Tag>
            ),
        },
        {
            title: "Action",
            key: "action",
            render: (_, record) => (
                <Space>
                    <Tooltip title="View">
                        <Button type="text" icon={<EyeOutlined />} onClick={() => handleView(record)} />
                    </Tooltip>
                    {canUpdate && (
                        <Tooltip title="Edit">
                            <Button type="text" icon={<EditOutlined />} onClick={() => handleEdit(record)} />
                        </Tooltip>
                    )}
                    <Tooltip title="Bank Account Details">
                        <Button
                            type="text"
                            icon={<BankOutlined />}
                            onClick={() => handleOpenBankAccounts(record)}
                        />
                    </Tooltip>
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
                                    Company Management
                                </Title>
                                <Breadcrumb
                                    style={{ marginTop: "4px" }}
                                    items={[
                                        { title: <HomeOutlined />, onClick: () => navigate("/") },
                                        {
                                            title: "Master Setting",
                                            onClick: () => navigate("/payrollsettings"),
                                        },
                                        { title: "Company" },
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
                                    Add Company
                                </Button>
                            )}
                        </Flex>
                    </Flex>
                </Col>
            </Row>

            <Flex gap="small" style={{ marginBottom: 16 }}>
                <Input
                    placeholder="Search by code, name, GST, PAN"
                    value={searchText}
                    onChange={(e) => setSearchText(e.target.value)}
                    onPressEnter={handleSearch}
                    allowClear
                    style={{ flex: 1, minWidth: 200, height: '32px' }}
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
                    rowKey="companyId"
                    columns={columns}
                    dataSource={companies}
                    pagination={{
                        current: pagination.current,
                        pageSize: pagination.pageSize,
                        total: pagination.total,
                        showSizeChanger: true,
                        showTotal: (total: number, range: [number, number]) => `${range[0]}-${range[1]} of ${total} items`,
                        onChange: handleTableChange,
                        onShowSizeChange: handleTableChange,
                    }}
                    scroll={{ x: 800 }}
                />
            ) : (
                <Row gutter={[16, 16]}>
                    {companies.map((item) => (
                        <Col xs={24} sm={12} md={8} lg={6} key={item.companyId}>
                            <Card
                                title={
                                    <Flex justify="space-between" align="center">
                                        <span>{item.companyCode}</span>
                                        <Tag color={item.isActive ? "success" : "error"}>
                                            {item.isActive ? "Active" : "Inactive"}
                                        </Tag>
                                    </Flex>
                                }
                                size={isMobile ? "default" : "small"}
                                extra={
                                    <Space>
                                        <Tooltip title="View">
                                            <Button
                                                type="text"
                                                icon={<EyeOutlined />}
                                                onClick={() => handleView(item)}
                                            />
                                        </Tooltip>
                                        {canUpdate && (
                                            <Tooltip title="Edit">
                                                <Button
                                                    type="text"
                                                    icon={<EditOutlined />}
                                                    onClick={() => handleEdit(item)}
                                                />
                                            </Tooltip>
                                        )}
                                        <Tooltip title="Bank Account Details">
                                            <Button
                                                type="text"
                                                icon={<BankOutlined />}
                                                onClick={() => handleOpenBankAccounts(item)}
                                            />
                                        </Tooltip>
                                    </Space>
                                }
                            >
                                <Flex vertical gap="small">
                                    <div style={{ fontWeight: "bold", wordBreak: 'break-word' }}>
                                        {item.companyName}
                                    </div>
                                    {item.gstNo && (
                                        <div style={{ fontSize: 12, color: "#666" }}>
                                            GST: {item.gstNo}
                                        </div>
                                    )}
                                    {item.panNo && (
                                        <div style={{ fontSize: 12, color: "#666" }}>
                                            PAN: {item.panNo}
                                        </div>
                                    )}
                                    {item.email && (
                                        <div style={{ fontSize: 12, color: "#666", wordBreak: 'break-word' }}>
                                            {item.email}
                                        </div>
                                    )}
                                    <Switch
                                        size="small"
                                        checked={item.isActive}
                                        onChange={() => handleToggleStatus(item)}
                                        checkedChildren="Active"
                                        unCheckedChildren="Inactive"
                                    />
                                </Flex>
                            </Card>
                        </Col>
                    ))}
                </Row>
            )}
            <AddEditCompany
                open={addModalOpen}
                companyData={null}
                mode="add"
                onSave={handleModalSave}
                onCancel={() => setAddModalOpen(false)}
            />
            <ViewCompanyModal
                open={viewModalOpen}
                companyData={selectedCompany}
                onCancel={() => setViewModalOpen(false)}
            />
            <AddEditCompany
                open={editModalOpen}
                companyData={selectedCompany}
                mode="edit"
                onSave={handleModalSave}
                onCancel={() => setEditModalOpen(false)}
            />
        </div>
    );
};

export default CompanyPage;

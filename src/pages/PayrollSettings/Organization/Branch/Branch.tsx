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
import AddEditBranch from "./Dialog/AddEditBranch";
import ViewBranchModal from "./Dialog/ViewBranchModal";
import { usePageTitle } from "../../../../hooks/usePageTitle";
import { usePermissions } from "../../../../hooks/usePermission";
import { ENTITY, OP, perm } from "../../../../constants/permissions";
import "./Branch.css";

const { Title, Text } = Typography;
const { useBreakpoint } = Grid;
const { Option } = Select;

// Branch Data Interface matching backend response
export interface BranchData {
    branchId: number;
    companyId: number;
    companyCode?: string;
    companyName?: string;
    branchCode: string;
    branchName: string;
    address?: string;
    geoId?: number;
    geoLocationName?: string;
    phone?: string;
    email?: string;
    isHeadOffice: boolean;
    isActive: boolean;
    createdBy?: string;
    createdDateTime?: string;
    updatedBy?: string;
    updatedDateTime?: string;
}

// Company option for dropdown
interface CompanyOption {
    companyId: number;
    companyCode: string;
    companyName: string;
}

const BranchPage: React.FC = () => {
    const navigate = useNavigate();
    const screens = useBreakpoint();
    const isMobile = !screens.md;
    usePageTitle("Branch Management");
    const { hasPermission } = usePermissions();
    const canCreate = hasPermission(perm(ENTITY.BRANCH, OP.CREATE));
    const canUpdate = hasPermission(perm(ENTITY.BRANCH, OP.UPDATE));

    const [viewMode, setViewMode] = useState<"table" | "card">("table");
    const [addModalOpen, setAddModalOpen] = useState(false);
    const [editModalOpen, setEditModalOpen] = useState(false);
    const [viewModalOpen, setViewModalOpen] = useState(false);
    const [selectedBranch, setSelectedBranch] = useState<BranchData | null>(null);
    const [branches, setBranches] = useState<BranchData[]>([]);
    const [companies, setCompanies] = useState<CompanyOption[]>([]);
    const [loading, setLoading] = useState(false);
    const [searchText, setSearchText] = useState("");
    const [statusFilter, setStatusFilter] = useState<string>("all");
    const [companyFilter, setCompanyFilter] = useState<number | "all">("all");
    const [headOfficeFilter, setHeadOfficeFilter] = useState<string>("all");

    const [pagination, setPagination] = useState({
        current: 1,
        pageSize: 10,
        total: 0,
    });

    const currentViewMode = isMobile ? "card" : viewMode;

    useEffect(() => {
        fetchCompanies();
        fetchBranches();
    }, []);

    const fetchCompanies = async () => {
        try {
            const response = await superAdmin.getActiveCompanies();
            let companyList = [];
            if (Array.isArray(response)) {
                companyList = response;
            } else if ((response?.success || response?.status === "success") && Array.isArray(response.data)) {
                companyList = response.data;
            } else if (response?.data && Array.isArray(response.data)) {
                companyList = response.data;
            }

            if (companyList.length > 0) {
                const mappedCompanies: CompanyOption[] = companyList.map((item: any) => ({
                    companyId: item.companyId,
                    companyCode: item.companyCode,
                    companyName: item.companyName,
                }));
                setCompanies(mappedCompanies);
            }
        } catch (error: any) {
            console.error("Failed to fetch companies:", error);
        }
    };

    const fetchBranches = async (
        page: number = 1,
        size: number = 10,
        search: string = searchText,
        status: string = statusFilter,
        company: number | "all" = companyFilter,
        headOffice: string = headOfficeFilter
    ) => {
        setLoading(true);
        try {
            const response = await superAdmin.searchBranches(search, page - 1, size);

            let branchList: any[] = [];
            let total = 0;
            let currentPage = page;
            let pageSize = size;

            if (response?.status && response.data) {
                branchList = response.data.content || [];
                total = response.data.totalElements || 0;
                currentPage = (response.data.currentPage || 0) + 1;
                pageSize = response.data.pageSize || size;

                const mappedBranches: BranchData[] = branchList.map((item: any) => ({
                    branchId: item.branchId,
                    companyId: item.companyId,
                    companyCode: item.companyCode,
                    companyName: item.companyName,
                    branchCode: item.branchCode,
                    branchName: item.branchName,
                    address: item.address,
                    geoId: item.geoId,
                    geoLocationName: item.geoLocationName,
                    phone: item.phone,
                    email: item.email,
                    isHeadOffice: item.isHeadOffice,
                    isActive: item.isActive,
                    createdBy: item.createdBy,
                    createdDateTime: item.createdDateTime,
                    updatedBy: item.updatedBy,
                    updatedDateTime: item.updatedDateTime,
                }));

                // Apply remaining filters client-side for now as backend search only supports searchTerm
                let filtered = [...mappedBranches];
                if (company !== "all") {
                    filtered = filtered.filter(branch => branch.companyId === company);
                }
                if (status === "active") {
                    filtered = filtered.filter(branch => branch.isActive);
                } else if (status === "inactive") {
                    filtered = filtered.filter(branch => !branch.isActive);
                }
                if (headOffice === "headOffice") {
                    filtered = filtered.filter(branch => branch.isHeadOffice);
                }

                setBranches(filtered);
                setPagination({
                    current: currentPage,
                    pageSize: pageSize,
                    total: total,
                });
            } else {
                toastService.error(response?.message || "Failed to fetch branches");
                setBranches([]);
                setPagination(prev => ({ ...prev, total: 0 }));
            }
        } catch (error: any) {
            toastService.error(error?.message || "Failed to fetch branches");
            setBranches([]);
        } finally {
            setLoading(false);
        }
    };

    const applyFilters = () => {
        fetchBranches(1, pagination.pageSize, searchText.trim(), statusFilter, companyFilter, headOfficeFilter);
    };

    const handleSearch = () => {
        fetchBranches(1, pagination.pageSize, searchText.trim());
    };

    const handleReset = () => {
        setSearchText("");
        setStatusFilter("all");
        setCompanyFilter("all");
        setHeadOfficeFilter("all");
        fetchBranches(1, pagination.pageSize, "", "all", "all", "all");
    };

    const handleStatusFilterChange = (value: string) => {
        setStatusFilter(value);
        fetchBranches(1, pagination.pageSize, searchText.trim(), value);
    };

    const handleCompanyFilterChange = (value: number | "all") => {
        setCompanyFilter(value);
        fetchBranches(1, pagination.pageSize, searchText.trim(), statusFilter, value);
    };

    const handleHeadOfficeFilterChange = (value: string) => {
        setHeadOfficeFilter(value);
        fetchBranches(1, pagination.pageSize, searchText.trim(), statusFilter, companyFilter, value);
    };

    const handleTableChange = (page: number, pageSize?: number) => {
        const size = pageSize ?? pagination.pageSize;
        fetchBranches(page, size);
    };

    const handleAdd = () => {
        setSelectedBranch(null);
        setAddModalOpen(true);
    };

    const handleEdit = (record: BranchData) => {
        setSelectedBranch(record);
        setEditModalOpen(true);
    };

    const handleView = (record: BranchData) => {
        setSelectedBranch(record);
        setViewModalOpen(true);
    };

    const handleToggleStatus = async (record: BranchData) => {
        const newStatus = !record.isActive;
        const action = newStatus ? "activate" : "deactivate";

        Modal.confirm({
            title: `Confirm ${action}`,
            icon: <ExclamationCircleOutlined />,
            content: `Are you sure you want to ${action} branch "${record.branchName}"?`,
            okText: "Yes",
            cancelText: "No",
            onOk: async () => {
                try {
                    const response = await superAdmin.updateBranchStatus(record.branchId, newStatus);
                    if (response?.success || response?.status === "success") {
                        toastService.success(`Branch ${action}d successfully`);
                        fetchBranches();
                    } else {
                        toastService.error(response?.message || `Failed to ${action} branch`);
                    }
                } catch (error: any) {
                    toastService.error(error?.message || `Failed to ${action} branch`);
                }
            },
        });
    };

    const handleModalSave = () => {
        fetchBranches();
    };

    const columns: ColumnsType<BranchData> = [
        {
            title: "Branch Code",
            dataIndex: "branchCode",
            key: "branchCode",
            sorter: (a, b) => a.branchCode.localeCompare(b.branchCode),
            render: (text, record) => (
                <Button type="link" onClick={() => handleView(record)} style={{ padding: 0 }}>
                    {text}
                </Button>
            ),
        },
        {
            title: "Branch Name",
            dataIndex: "branchName",
            key: "branchName",
            sorter: (a, b) => a.branchName.localeCompare(b.branchName),
        },
        {
            title: "Company",
            key: "company",
            sorter: (a, b) => (a.companyName || "").localeCompare(b.companyName || ""),
            render: (_, record) => (
                <div className="branch-company-info">
                    <span>{record.companyName}</span>
                    <Text type="secondary" className="branch-company-code">
                        {record.companyCode}
                    </Text>
                </div>
            ),
        },
        {
            title: "Location",
            dataIndex: "geoLocationName",
            key: "geoLocationName",
            responsive: ["lg"],
        },
        {
            title: "Head Office",
            dataIndex: "isHeadOffice",
            key: "isHeadOffice",
            render: (isHeadOffice: boolean) => (
                isHeadOffice ? (
                    <Tag color="blue" icon={<BankOutlined />}>
                        Head Office
                    </Tag>
                ) : null
            ),
        },
        {
            title: "Status",
            dataIndex: "isActive",
            key: "isActive",
            sorter: (a, b) => Number(a.isActive) - Number(b.isActive),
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
                                    Branch Management
                                </Title>
                                <Breadcrumb
                                    style={{ marginTop: "4px" }}
                                    items={[
                                        { title: <HomeOutlined />, onClick: () => navigate("/") },
                                        {
                                            title: "Master Setting",
                                            onClick: () => navigate("/payrollsettings"),
                                        },
                                        { title: "Branch" },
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
                                    Add Branch
                                </Button>
                            )}
                        </Flex>
                    </Flex>
                </Col>
            </Row>

            <Flex gap="small" style={{ marginBottom: 16 }} wrap="wrap">
                <Input
                    placeholder="Search by code or name"
                    value={searchText}
                    onChange={(e) => setSearchText(e.target.value)}
                    onPressEnter={handleSearch}
                    allowClear
                    style={{ width: isMobile ? "100%" : 200, height: '32px' }}
                />
                <Select
                    value={companyFilter}
                    onChange={handleCompanyFilterChange}
                    style={{ width: 200, height: '32px' }}
                    placeholder="Filter by Company"
                    showSearch
                    optionFilterProp="children"
                >
                    <Option value="all">All Companies</Option>
                    {companies.map((company) => (
                        <Option key={company.companyId} value={company.companyId}>
                            {company.companyName} ({company.companyCode})
                        </Option>
                    ))}
                </Select>
                <Select
                    value={statusFilter}
                    onChange={handleStatusFilterChange}
                    style={{ width: 120, height: '32px' }}
                >
                    <Option value="all">All Status</Option>
                    <Option value="active">Active</Option>
                    <Option value="inactive">Inactive</Option>
                </Select>
                <Select
                    value={headOfficeFilter}
                    onChange={handleHeadOfficeFilterChange}
                    style={{ width: 140, height: '32px' }}
                >
                    <Option value="all">All Branches</Option>
                    <Option value="headOffice">Head Office Only</Option>
                </Select>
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
                    rowKey="branchId"
                    columns={columns}
                    dataSource={branches}
                    pagination={{
                        current: pagination.current,
                        pageSize: pagination.pageSize,
                        total: pagination.total,
                        showSizeChanger: true,
                        showTotal: (total, range) => `${range[0]}-${range[1]} of ${total} items`,
                        onChange: handleTableChange,
                        onShowSizeChange: handleTableChange,
                    }}
                    scroll={{ x: 900 }}
                />
            ) : (
                <Row gutter={[16, 16]}>
                    {branches.map((item) => (
                        <Col xs={24} sm={12} md={8} lg={6} key={item.branchId}>
                            <Card
                                title={
                                    <Flex justify="space-between" align="center">
                                        <span>{item.branchCode}</span>
                                        <Space>
                                            {item.isHeadOffice && (
                                                <Tag color="blue" icon={<BankOutlined />}>HO</Tag>
                                            )}
                                            <Tag color={item.isActive ? "success" : "error"}>
                                                {item.isActive ? "Active" : "Inactive"}
                                            </Tag>
                                        </Space>
                                    </Flex>
                                }
                                size={isMobile ? "default" : "small"}
                                extra={
                                    <Space>
                                        <Button
                                            type="text"
                                            icon={<EyeOutlined />}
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
                                <Flex vertical gap="small">
                                    <div style={{ fontWeight: "bold", wordBreak: 'break-word' }}>
                                        {item.branchName}
                                    </div>
                                    <div style={{ fontSize: 12, color: "#666" }}>
                                        <strong>Company:</strong> {item.companyName}
                                    </div>
                                    {item.geoLocationName && (
                                        <div style={{ fontSize: 12, color: "#666" }}>
                                            <strong>Location:</strong> {item.geoLocationName}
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

            <AddEditBranch
                open={addModalOpen}
                branchData={null}
                companies={companies}
                mode="add"
                onSave={handleModalSave}
                onCancel={() => setAddModalOpen(false)}
            />
            <AddEditBranch
                open={editModalOpen}
                branchData={selectedBranch}
                companies={companies}
                mode="edit"
                onSave={handleModalSave}
                onCancel={() => setEditModalOpen(false)}
            />
            <ViewBranchModal
                open={viewModalOpen}
                branchData={selectedBranch}
                onClose={() => setViewModalOpen(false)}
            />
        </div>
    );
};

export default BranchPage;

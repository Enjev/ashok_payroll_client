import React, { useEffect, useState, useCallback } from "react";
import { useNavigate, useParams, useLocation } from "react-router-dom";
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
} from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import { superAdmin } from "../../../../../services/api.services";
import toastService from "../../../../../utils/toastService";
import { CompanyBankAccountData } from "../../../../../types";
import { usePageTitle } from "../../../../../hooks/usePageTitle";
import { usePermissions } from "../../../../../hooks/usePermission";
import { ENTITY, OP, perm } from "../../../../../constants/permissions";
import AddEditCompanyBankAccount from "./Dialog/AddEditCompanyBankAccount";
import ViewCompanyBankAccountModal from "./Dialog/ViewCompanyBankAccountModal";
import "./CompanyBankAccount.css";

const { Title, Text } = Typography;
const { useBreakpoint } = Grid;
const { Option } = Select;

const CompanyBankAccountPage: React.FC = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { companyId: routeCompanyId } = useParams<{ companyId: string }>();
    const companyId = Number(routeCompanyId);

    const screens = useBreakpoint();
    const isMobile = !screens.md;

    // State passed from CompanyPage via navigate(..., { state: { companyId, companyName, companyCode } })
    const stateCompany = location.state as {
        companyId?: number;
        companyName?: string;
        companyCode?: string;
    } | null;

    const [companyInfo, setCompanyInfo] = useState<{
        companyName: string;
        companyCode: string;
    }>({
        companyName: stateCompany?.companyName || "",
        companyCode: stateCompany?.companyCode || "",
    });

    usePageTitle(
        companyInfo.companyName
            ? `${companyInfo.companyName} - Bank Account Details`
            : "Company Bank Account Details"
    );

    const { hasPermission } = usePermissions();
    const canCreate = hasPermission(perm(ENTITY.COMPANY_BANK_ACCOUNT, OP.CREATE));
    const canUpdate = hasPermission(perm(ENTITY.COMPANY_BANK_ACCOUNT, OP.UPDATE));

    const [viewMode, setViewMode] = useState<"table" | "card">("table");
    const [accounts, setAccounts] = useState<CompanyBankAccountData[]>([]);
    const [filteredAccounts, setFilteredAccounts] = useState<CompanyBankAccountData[]>([]);
    const [loading, setLoading] = useState(false);
    const [searchText, setSearchText] = useState("");
    const [statusFilter, setStatusFilter] = useState<string>("all");

    const [addModalOpen, setAddModalOpen] = useState(false);
    const [editModalOpen, setEditModalOpen] = useState(false);
    const [viewModalOpen, setViewModalOpen] = useState(false);
    const [selectedAccount, setSelectedAccount] = useState<CompanyBankAccountData | null>(null);

    const [pagination, setPagination] = useState({
        current: 1,
        pageSize: 10,
        total: 0,
    });

    const currentViewMode = isMobile ? "card" : viewMode;

    // Fetch company info if not available from location state
    useEffect(() => {
        if ((!companyInfo.companyName || !companyInfo.companyCode) && companyId) {
            superAdmin
                .getCompanyById(companyId)
                .then((res: any) => {
                    const data = res?.data || res;
                    if (data?.companyName) {
                        setCompanyInfo({
                            companyName: data.companyName,
                            companyCode: data.companyCode || "",
                        });
                    }
                })
                .catch(() => {
                    // Non-blocking error
                });
        }
    }, [companyId, companyInfo.companyName, companyInfo.companyCode]);

    const fetchBankAccounts = useCallback(async () => {
        if (!companyId) return;
        setLoading(true);
        try {
            const response = await superAdmin.getCompanyBankAccounts(companyId);
            let accountList: CompanyBankAccountData[] = [];

            if (response?.data && Array.isArray(response.data)) {
                accountList = response.data;
            } else if (Array.isArray(response)) {
                accountList = response;
            }

            setAccounts(accountList);
        } catch (error: any) {
            toastService.error(error?.message || "Failed to fetch company bank accounts");
            setAccounts([]);
        } finally {
            setLoading(false);
        }
    }, [companyId]);

    useEffect(() => {
        fetchBankAccounts();
    }, [fetchBankAccounts]);

    // Client-side filtering for fast, responsive search and status filter
    useEffect(() => {
        let result = [...accounts];

        if (statusFilter === "active") {
            result = result.filter((item) => item.isActive || item.status === "Active");
        } else if (statusFilter === "inactive") {
            result = result.filter((item) => !item.isActive || item.status === "Inactive");
        }

        if (searchText.trim()) {
            const query = searchText.trim().toLowerCase();
            result = result.filter(
                (item) =>
                    item.bankName?.toLowerCase().includes(query) ||
                    item.accountNumber?.toLowerCase().includes(query) ||
                    item.ifscCode?.toLowerCase().includes(query) ||
                    item.city?.toLowerCase().includes(query) ||
                    item.accountType?.toLowerCase().includes(query) ||
                    item.accountPurpose?.toLowerCase().includes(query)
            );
        }

        setFilteredAccounts(result);
        setPagination((prev) => ({
            ...prev,
            total: result.length,
            current: 1,
        }));
    }, [accounts, searchText, statusFilter]);

    const handleSearch = () => {
        // Triggered by onSearch/Enter; filter effect handles it
    };

    const handleReset = () => {
        setSearchText("");
        setStatusFilter("all");
    };

    const handleAdd = () => {
        setSelectedAccount(null);
        setAddModalOpen(true);
    };

    const handleEdit = (record: CompanyBankAccountData) => {
        setSelectedAccount(record);
        setEditModalOpen(true);
    };

    const handleView = (record: CompanyBankAccountData) => {
        setSelectedAccount(record);
        setViewModalOpen(true);
    };

    const handleToggleStatus = (record: CompanyBankAccountData) => {
        if (!record.bankAccountId) return;
        const newStatus = !record.isActive;
        const action = newStatus ? "activate" : "deactivate";

        Modal.confirm({
            title: `Confirm ${action}`,
            icon: <ExclamationCircleOutlined />,
            content: `Are you sure you want to ${action} account "${record.accountNumber}" (${record.bankName})?`,
            okText: "Yes",
            cancelText: "No",
            onOk: async () => {
                try {
                    const response = await superAdmin.updateCompanyBankAccountStatus(
                        record.bankAccountId!,
                        newStatus
                    );
                    if (response?.status === "success" || response?.status) {
                        toastService.success(`Bank account ${action}d successfully`);
                        fetchBankAccounts();
                    } else {
                        toastService.error(response?.message || `Failed to ${action} bank account`);
                    }
                } catch (error: any) {
                    toastService.error(error?.message || `Failed to ${action} bank account`);
                }
            },
        });
    };

    const columns: ColumnsType<CompanyBankAccountData> = [
        {
            title: "Bank Name",
            dataIndex: "bankName",
            key: "bankName",
            minWidth: 160,
            sorter: (a, b) => a.bankName.localeCompare(b.bankName),
            render: (text, record) => (
                <Button
                    type="link"
                    onClick={() => handleView(record)}
                    style={{ padding: 0, fontWeight: 500 }}
                >
                    {text}
                </Button>
            ),
        },
        {
            title: "IFSC Code",
            dataIndex: "ifscCode",
            key: "ifscCode",
            width: 140,
            render: (text) => <span style={{ fontFamily: "monospace", whiteSpace: "nowrap" }}>{text}</span>,
        },
        {
            title: "Account Number",
            dataIndex: "accountNumber",
            key: "accountNumber",
            width: 180,
            render: (text) => <span style={{ fontFamily: "monospace", fontWeight: 500, whiteSpace: "nowrap" }}>{text}</span>,
        },
        {
            title: "Account Type",
            dataIndex: "accountType",
            key: "accountType",
            width: 150,
            render: (type) => <Tag color="blue">{type}</Tag>,
        },
        {
            title: "City",
            dataIndex: "city",
            key: "city",
            width: 140,
            render: (text) => <span style={{ whiteSpace: "nowrap" }}>{text}</span>,
        },
        {
            title: "Account Purpose",
            dataIndex: "accountPurpose",
            key: "accountPurpose",
            minWidth: 180,
            ellipsis: true,
        },
        {
            title: "Status",
            dataIndex: "isActive",
            key: "isActive",
            width: 110,
            render: (isActive: boolean, record) => {
                const active = isActive !== undefined ? isActive : record.status === "Active";
                return (
                    <Tag color={active ? "success" : "error"}>
                        {active ? "Active" : "Inactive"}
                    </Tag>
                );
            },
        },
        {
            title: "Action",
            key: "action",
            width: 100,
            fixed: "right",
            render: (_, record) => (
                <Space>
                    <Tooltip title="View">
                        <Button
                            type="text"
                            icon={<EyeOutlined />}
                            onClick={() => handleView(record)}
                        />
                    </Tooltip>
                    {canUpdate && (
                        <Tooltip title="Edit">
                            <Button
                                type="text"
                                icon={<EditOutlined />}
                                onClick={() => handleEdit(record)}
                            />
                        </Tooltip>
                    )}
                </Space>
            ),
        },
    ];

    return (
        <div className="company-bank-account-container" style={{ padding: isMobile ? "16px" : "24px" }}>
            <Row gutter={[16, 16]} align="middle" style={{ marginBottom: 24 }}>
                <Col span={24}>
                    <Flex justify="space-between" align="center" wrap="wrap" gap="middle">
                        <Flex align="center" gap="large">
                            <span
                                onClick={() => navigate("/payrollsettings/company")}
                                style={{
                                    cursor: "pointer",
                                    color: "black",
                                    display: "flex",
                                    alignItems: "center",
                                    gap: "8px",
                                    fontSize: "16px",
                                    fontWeight: 500,
                                }}
                            >
                                <ArrowLeftOutlined /> Back
                            </span>
                            <div>
                                <Flex align="center" gap="small" wrap="wrap">
                                    <Title level={2} style={{ margin: 0 }}>
                                        Bank Account Details
                                    </Title>
                                    {companyInfo.companyName && (
                                        <Tag color="purple" style={{ fontSize: 14, padding: "2px 8px" }}>
                                            {companyInfo.companyCode ? `${companyInfo.companyCode} - ` : ""}
                                            {companyInfo.companyName}
                                        </Tag>
                                    )}
                                </Flex>
                                <Breadcrumb
                                    style={{ marginTop: "4px" }}
                                    items={[
                                        { title: <HomeOutlined />, onClick: () => navigate("/") },
                                        {
                                            title: "Master Setting",
                                            onClick: () => navigate("/payrollsettings"),
                                        },
                                        {
                                            title: "Company",
                                            onClick: () => navigate("/payrollsettings/company"),
                                        },
                                        { title: "Bank Account Details" },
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
                                    Add Account
                                </Button>
                            )}
                        </Flex>
                    </Flex>
                </Col>
            </Row>

            <Flex gap="small" style={{ marginBottom: 16 }} wrap="wrap">
                <Input
                    placeholder="Search by bank name, account no, IFSC, city..."
                    value={searchText}
                    onChange={(e) => setSearchText(e.target.value)}
                    onPressEnter={handleSearch}
                    allowClear
                    style={{ flex: 1, minWidth: 200, height: "32px" }}
                />
                <Select
                    value={statusFilter}
                    onChange={(val) => setStatusFilter(val)}
                    style={{ width: 130, height: "32px" }}
                >
                    <Option value="all">All Status</Option>
                    <Option value="active">Active</Option>
                    <Option value="inactive">Inactive</Option>
                </Select>
                <Button
                    type="primary"
                    icon={<SearchOutlined />}
                    onClick={handleSearch}
                    style={{ height: "32px" }}
                >
                    {!isMobile && "Apply"}
                </Button>
                <Button icon={<ReloadOutlined />} onClick={handleReset} style={{ height: "32px" }}>
                    {!isMobile && "Reset"}
                </Button>
            </Flex>

            {loading ? (
                <div style={{ textAlign: "center", padding: "50px" }}>
                    <Spin size="large" />
                </div>
            ) : currentViewMode === "table" ? (
                <Table
                    rowKey="bankAccountId"
                    columns={columns}
                    dataSource={filteredAccounts}
                    sticky={{
                        offsetHeader: 0,
                        getContainer: () => (document.querySelector(".main-content-area") as HTMLElement) || window,
                    }}
                    pagination={{
                        current: pagination.current,
                        pageSize: pagination.pageSize,
                        total: pagination.total,
                        showSizeChanger: true,
                        showTotal: (total: number, range: [number, number]) =>
                            `${range[0]}-${range[1]} of ${total} items`,
                        onChange: (page, pageSize) =>
                            setPagination((prev) => ({
                                ...prev,
                                current: page,
                                pageSize: pageSize || prev.pageSize,
                            })),
                    }}
                    scroll={{ x: 1050 }}
                />
            ) : (
                <Row gutter={[16, 16]}>
                    {filteredAccounts.map((item) => {
                        const active = item.isActive !== undefined ? item.isActive : item.status === "Active";
                        return (
                            <Col xs={24} sm={12} md={8} lg={6} key={item.bankAccountId}>
                                <Card
                                    title={
                                        <Flex justify="space-between" align="center">
                                            <span style={{ fontWeight: 600 }}>{item.bankName}</span>
                                            <Tag color={active ? "success" : "error"}>
                                                {active ? "Active" : "Inactive"}
                                            </Tag>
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
                                        <div style={{ fontSize: 13 }}>
                                            <Text type="secondary">A/C No: </Text>
                                            <Text strong style={{ fontFamily: "monospace" }}>
                                                {item.accountNumber}
                                            </Text>
                                        </div>
                                        <div style={{ fontSize: 12 }}>
                                            <Text type="secondary">IFSC: </Text>
                                            <Text code>{item.ifscCode}</Text>
                                        </div>
                                        <div>
                                            <Tag color="blue">{item.accountType}</Tag>
                                            {item.city && <Tag>{item.city}</Tag>}
                                        </div>
                                        {item.accountPurpose && (
                                            <div style={{ fontSize: 12, color: "#666" }}>
                                                Purpose: {item.accountPurpose}
                                            </div>
                                        )}
                                        <Switch
                                            size="small"
                                            checked={active}
                                            onChange={() => handleToggleStatus(item)}
                                            checkedChildren="Active"
                                            unCheckedChildren="Inactive"
                                        />
                                    </Flex>
                                </Card>
                            </Col>
                        );
                    })}
                </Row>
            )}

            <AddEditCompanyBankAccount
                open={addModalOpen}
                companyId={companyId}
                companyName={companyInfo.companyName}
                accountData={null}
                mode="add"
                onSave={fetchBankAccounts}
                onCancel={() => setAddModalOpen(false)}
            />

            <ViewCompanyBankAccountModal
                open={viewModalOpen}
                accountData={
                    selectedAccount
                        ? {
                              ...selectedAccount,
                              companyName: companyInfo.companyName,
                              companyCode: companyInfo.companyCode,
                          }
                        : null
                }
                onCancel={() => setViewModalOpen(false)}
                onEdit={(acc) => {
                    setSelectedAccount(acc);
                    setEditModalOpen(true);
                }}
            />

            <AddEditCompanyBankAccount
                open={editModalOpen}
                companyId={companyId}
                companyName={companyInfo.companyName}
                accountData={selectedAccount}
                mode="edit"
                onSave={fetchBankAccounts}
                onCancel={() => setEditModalOpen(false)}
            />
        </div>
    );
};

export default CompanyBankAccountPage;

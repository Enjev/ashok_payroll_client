import React, { useEffect, useState } from "react";
import { useNavigate, useParams, useLocation } from "react-router-dom";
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
    Grid,
} from "antd";
import {
    ArrowLeftOutlined,
    HomeOutlined,
    PlusOutlined,
    EditOutlined,
} from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import { superAdmin } from "../../../../../services/api.services";
import toastService from "../../../../../utils/toastService";
import { usePageTitle } from "../../../../../hooks/usePageTitle";
import { usePermissions } from "../../../../../hooks/usePermission";
import { ENTITY, OP, perm } from "../../../../../constants/permissions";
import { BranchData } from "../../../../../types";
import AddEditBankBranch from "./Dialog/AddEditBankBranch";
import "./BankBranch.css";

const { Title } = Typography;
const { useBreakpoint } = Grid;

const BankBranchPage: React.FC = () => {
    const navigate = useNavigate();
    const { bankId } = useParams<{ bankId: string }>();
    const location = useLocation();
    const screens = useBreakpoint();
    const isMobile = !screens.md;

    const bankName = (location.state as any)?.bankName || "Bank";
    usePageTitle(`${bankName} - Branches`);
    const { hasPermission } = usePermissions();
    const canCreate = hasPermission(perm(ENTITY.BANK_BRANCH, OP.CREATE));
    const canUpdate = hasPermission(perm(ENTITY.BANK_BRANCH, OP.UPDATE));

    const [branches, setBranches] = useState<BranchData[]>([]);
    const [loading, setLoading] = useState(false);

    const [pagination, setPagination] = useState({
        current: 1,
        pageSize: 10,
        total: 0,
    });

    const [addModalOpen, setAddModalOpen] = useState(false);
    const [editModalOpen, setEditModalOpen] = useState(false);
    const [selectedBranch, setSelectedBranch] = useState<BranchData | null>(null);

    const handleAdd = () => {
        setSelectedBranch(null);
        setAddModalOpen(true);
    };

    const handleEdit = (record: BranchData) => {
        setSelectedBranch(record);
        setEditModalOpen(true);
    };

    const handleModalSave = () => {
        if (bankId) fetchBranches(Number(bankId));
    };

    useEffect(() => {
        if (bankId) {
            fetchBranches(Number(bankId));
        }
    }, [bankId]);

    const fetchBranches = async (id: number, page: number = 1, size: number = 10) => {
        setLoading(true);
        try {
            const response = await superAdmin.getBranchesByBankId(id, page - 1, size);
            let branchList: any[] = [];

            if (Array.isArray(response)) {
                branchList = response;
                setPagination({ ...pagination, total: branchList.length });
            } else if (response?.data && Array.isArray(response.data)) {
                branchList = response.data;
                setPagination({ ...pagination, total: branchList.length });
            } else if (response?.data?.content && Array.isArray(response.data.content)) {
                branchList = response.data.content;
                setPagination({
                    current: (response.data.currentPage || 0) + 1,
                    pageSize: response.data.pageSize || size,
                    total: response.data.totalElements || 0,
                });
            } else if (response?.status && response?.data && !Array.isArray(response.data)) {
                // If it's a single object instead of an array
                if (Object.keys(response.data).length > 0) {
                    branchList = [response.data];
                    setPagination({ ...pagination, total: 1 });
                }
            }

            if (branchList.length > 0) {
                setBranches(branchList);
            } else {
                setBranches([]);
                // Optional: display a message if none found
                toastService.warning(response?.message || "No branches found");
            }
        } catch (error: any) {
            toastService.error(error?.message || "Failed to fetch branches");
            setBranches([]);
        } finally {
            setLoading(false);
        }
    };

    const columns: ColumnsType<BranchData> = [
        {
            title: "Branch Name",
            dataIndex: "branchName",
            key: "branchName",
        },
        {
            title: "IFSC Code",
            dataIndex: "ifscCode",
            key: "ifscCode",
        },
        {
            title: "Status",
            dataIndex: "isActive",
            key: "isActive",
            render: (isActive: boolean) => (isActive ? "Active" : "Inactive"),
        },
        {
            title: "Action",
            key: "action",
            render: (_, record) => (
                canUpdate ? (
                    <Button type="link" onClick={() => handleEdit(record)}>
                        <EditOutlined />
                    </Button>
                ) : null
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
                                    {bankName} Branches
                                </Title>
                                <Breadcrumb
                                    style={{ marginTop: "4px" }}
                                    items={[
                                        { title: <HomeOutlined />, onClick: () => navigate("/") },
                                        {
                                            title: "Master Setting",
                                            onClick: () => navigate("/payrollsettings"),
                                        },
                                        {
                                            title: "Banks",
                                            onClick: () => navigate("/payrollsettings/banklisting"),
                                        },
                                        { title: "Branches" },
                                    ]}
                                />
                            </div>
                        </Flex>
                        <Flex align="center" gap="middle">
                            {canCreate && (
                                <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
                                    Add Branch
                                </Button>
                            )}
                        </Flex>
                    </Flex>
                </Col>
            </Row>

            {loading ? (
                <div style={{ textAlign: "center", padding: "50px" }}>
                    <Spin size="large" />
                </div>
            ) : (
                <Row gutter={[16, 16]}>
                    <Col xs={24}>
                        <Card>
                            <Table
                                rowKey="branchId"
                                columns={columns}
                                dataSource={branches}
                                pagination={{
                                    current: pagination.current,
                                    pageSize: pagination.pageSize,
                                    total: pagination.total,
                                    showSizeChanger: true,
                                    onChange: (page, pageSize) => fetchBranches(Number(bankId), page, pageSize),
                                }}
                                scroll={{ x: "max-content" }}
                            />
                        </Card>
                    </Col>
                </Row>
            )}

            <AddEditBankBranch
                open={addModalOpen}
                branchData={null}
                bankId={Number(bankId)}
                mode="add"
                onSave={handleModalSave}
                onCancel={() => setAddModalOpen(false)}
            />
            <AddEditBankBranch
                open={editModalOpen}
                branchData={selectedBranch}
                bankId={Number(bankId)}
                mode="edit"
                onSave={handleModalSave}
                onCancel={() => setEditModalOpen(false)}
            />
        </div>
    );
};

export default BankBranchPage;

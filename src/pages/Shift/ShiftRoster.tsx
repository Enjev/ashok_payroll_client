import React, { useState, useEffect } from "react";
import { Table, Typography, Button, Space, Row, Col, Popconfirm, Tag, Breadcrumb, Input, Grid, Flex, Spin, Pagination, Select, Card, Switch, AutoComplete } from "antd";
import { PlusOutlined, ReloadOutlined, EditOutlined, DeleteOutlined, HomeOutlined, ArrowLeftOutlined, SearchOutlined, TableOutlined, AppstoreOutlined } from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import { usePageTitle } from "../../hooks/usePageTitle";
import { shiftRosterService, superAdmin } from "../../services/api.services";
import AddEditShiftRosterModal from "./dialogs/AddEditShiftRosterModal";
import dayjs from "dayjs";
import toastService from "../../utils/toastService";
import './Shift.css';

const { Title } = Typography;
const { useBreakpoint } = Grid;
const { Option } = Select;

const ShiftRoster: React.FC = () => {
    usePageTitle("Shift Roster");
    const navigate = useNavigate();
    const screens = useBreakpoint();
    const isMobile = !screens.md;

    const [loading, setLoading] = useState(false);
    const [data, setData] = useState<any[]>([]);
    const [modalOpen, setModalOpen] = useState(false);
    const [editData, setEditData] = useState<any>(null);
    const [pagination, setPagination] = useState({ current: 1, pageSize: 10, total: 0 });
    const [searchText, setSearchText] = useState("");

    // Filters
    const [selectedBranch, setSelectedBranch] = useState<number | null>(null);
    const [branches, setBranches] = useState<any[]>([]);
    const [departments, setDepartments] = useState<any[]>([]);
    const [selectedDept, setSelectedDept] = useState<number | null>(null);
    const [designations, setDesignations] = useState<any[]>([]);
    const [selectedDesignation, setSelectedDesignation] = useState<number | null>(null);
    const [viewMode, setViewMode] = useState<"table" | "card">("table");

    // Live search timeout
    const [searchTimeout, setSearchTimeout] = useState<NodeJS.Timeout | null>(null);

    // Applied values for fetching
    const [appliedFilters, setAppliedFilters] = useState({
        branchId: null as number | null,
        deptId: null as number | null,
        designationId: null as number | null,
        searchTerm: ""
    });

    useEffect(() => {
        fetchDropdowns();
    }, []);

    useEffect(() => {
        fetchData();
    }, [pagination.current, pagination.pageSize, appliedFilters]);

    const fetchDropdowns = async () => {
        try {
            const [branchRes, deptRes, desgRes] = await Promise.all([
                superAdmin.getActiveBranches(),
                superAdmin.getCommonLookups("DEPT"),
                superAdmin.getCommonLookups("DESG")
            ]);

            const branchList = branchRes.data?.result || branchRes.data || branchRes || [];
            const deptList = deptRes.data?.result || deptRes.data || deptRes || [];
            const desgList = desgRes.data?.result || desgRes.data || desgRes || [];

            setBranches(Array.isArray(branchList) ? branchList.map((b: any) => ({ id: b.branchId || b.id, name: b.branchName || b.name })) : []);
            setDepartments(Array.isArray(deptList) ? deptList.map((d: any) => ({ id: d.lookupId || d.id, name: d.lookupValue || d.name })) : []);
            setDesignations(Array.isArray(desgList) ? desgList.map((d: any) => ({ id: d.lookupId || d.id, name: d.lookupValue || d.name })) : []);
        } catch (_error) {
            // Silently fail - filters will be empty
        }
    };

    const fetchData = async (page = pagination.current, size = pagination.pageSize) => {
        setLoading(true);
        try {
            const response = await shiftRosterService.searchRosters({
                searchTerm: appliedFilters.searchTerm,
                branchId: appliedFilters.branchId || undefined,
                deptId: appliedFilters.deptId || undefined,
                designationId: appliedFilters.designationId || undefined,
                page: page - 1,
                size: size,
                sortBy: 'createdDateTime',
                sortDir: 'desc'
            });

            const result = response.data || response;

            if (result) {
                setData(result.content || []);
                setPagination(prev => ({
                    ...prev,
                    current: (result.number || result.currentPage || 0) + 1,
                    pageSize: result.size || result.pageSize || size,
                    total: result.totalElements || 0
                }));
            } else {
                setData([]);
                setPagination(prev => ({ ...prev, total: 0 }));
            }

        } catch (error: any) {
            toastService.error(error.message || "Failed to fetch shift roster");
            setData([]);
        } finally {
            setLoading(false);
        }
    };

    const handleSearchChange = (value: string) => {
        setSearchText(value);
        
        if (searchTimeout) clearTimeout(searchTimeout);
        
        const timeout = setTimeout(() => {
            // Search is direct fetch
            setAppliedFilters(prev => ({ ...prev, searchTerm: value }));
            setPagination(prev => ({ ...prev, current: 1 }));
        }, 500);

        setSearchTimeout(timeout);
    };

    const handleApply = () => {
        setAppliedFilters(prev => ({
            ...prev,
            branchId: selectedBranch,
            deptId: selectedDept,
            designationId: selectedDesignation,
            searchTerm: searchText // Sync search as well just in case
        }));
        setPagination(prev => ({ ...prev, current: 1 }));
    };

    const handleResetClick = () => {
        setSearchText("");
        setSelectedBranch(null);
        setSelectedDept(null);
        setSelectedDesignation(null);
        setAppliedFilters({
            branchId: null,
            deptId: null,
            designationId: null,
            searchTerm: ""
        });
        setPagination(prev => ({ ...prev, current: 1 }));
    };

    const handleDelete = async (id: number) => {
        try {
            await shiftRosterService.deleteRoster(id);
            toastService.success("Shift assignment deleted");
            fetchData();
        } catch (error: any) {
            toastService.error(error.message || "Failed to delete assignment");
        }
    };

    const columns = [
        {
            title: 'Employee',
            dataIndex: 'empName',
            key: 'empName',
            render: (text: string, record: any) => (
                <div>
                    <div>{text}</div>
                    <small className="shift-text-muted">{record.empNo}</small>
                </div>
            )
        },
        {
            title: 'Shift',
            dataIndex: 'shiftName',
            key: 'shiftName',
            render: (text: string, record: any) => (
                <div>
                    <div>{text}</div>
                    <Tag>{record.shiftStartTime} - {record.shiftEndTime}</Tag>
                </div>
            )
        },
        {
            title: 'Branch',
            dataIndex: 'branchName',
            key: 'branchName',
        },
        {
            title: 'Effective From',
            dataIndex: 'effectiveFrom',
            key: 'effectiveFrom',
            render: (date: string) => dayjs(date).format("DD MMM YYYY")
        },
        {
            title: 'Effective To',
            dataIndex: 'effectiveTo',
            key: 'effectiveTo',
            render: (date: string) => date ? dayjs(date).format("DD MMM YYYY") : <Tag color="green">Indefinite</Tag>
        },
        {
            title: 'Actions',
            key: 'actions',
            render: (_: any, record: any) => (
                <Space>
                    <Button
                        type="text"
                        icon={<EditOutlined className="shift-edit-icon" />}
                        onClick={() => {
                            setEditData(record);
                            setModalOpen(true);
                        }}
                    />
                    <Popconfirm
                        title="Delete Assignment"
                        description="Are you sure you want to remove this shift assignment?"
                        onConfirm={() => handleDelete(record.rosterId)}
                        okText="Yes"
                        cancelText="No"
                    >
                        <Button type="text" danger icon={<DeleteOutlined />} />
                    </Popconfirm>
                </Space>
            )
        }
    ];

    return (
        <div className={isMobile ? "shift-page-container-mobile" : "shift-page-container"}>
            <Row gutter={[16, 16]} align="middle" className="shift-header-row">
                <Col xs={24}>
                    {isMobile ? (
                        <Flex vertical gap="middle">
                            <Flex justify="space-between" align="center">
                                <span 
                                    onClick={() => navigate("/payrollsettings/shift")} 
                                    className="shift-back-link"
                                >
                                    <ArrowLeftOutlined /> Back
                                </span>
                                <Space>
                                    <Button type="primary" icon={<PlusOutlined />} onClick={() => {
                                        setEditData(null);
                                        setModalOpen(true);
                                    }} size="small">Assign Shift</Button>
                                    <Button type="default" icon={<PlusOutlined />} onClick={() => navigate("/shift/bulk-assign")} size="small">Bulk Assign</Button>
                                </Space>
                            </Flex>
                            <div className="shift-header-center">
                                <Title level={3} className="shift-title">Shift Roster</Title>
                                <Breadcrumb className="shift-breadcrumb-center" items={[{ title: <HomeOutlined />, onClick: () => navigate("/") }, { title: "Shift Roster" }]} />
                            </div>
                        </Flex>
                    ) : (
                        <Flex justify="space-between" align="center" wrap="wrap" gap="middle">
                            <Flex align="center" gap="large">
                                <span 
                                    onClick={() => navigate("/payrollsettings/shift")} 
                                    className="shift-back-link-desktop"
                                >
                                    <ArrowLeftOutlined /> Back
                                </span>
                                <div>
                                    <Title level={2} className="shift-title">Shift Roster</Title>
                                    <Breadcrumb className="shift-breadcrumb-pointer" items={[{ title: <HomeOutlined />, onClick: () => navigate("/") }, { title: "Shift Roster" }]} />
                                </div>
                            </Flex>
                            <Flex gap="middle" align="center" wrap="wrap">
                                <Space>
                                    <TableOutlined />
                                    <Switch 
                                        checked={viewMode === "table"} 
                                        onChange={(checked) => setViewMode(checked ? "table" : "card")} 
                                        checkedChildren="Table" 
                                        unCheckedChildren="Card" 
                                    />
                                    <AppstoreOutlined />
                                </Space>
                                <Space>
                                    <Button type="primary" icon={<PlusOutlined />} onClick={() => {
                                        setEditData(null);
                                        setModalOpen(true);
                                    }}>Assign Shift</Button>
                                    <Button type="default" icon={<PlusOutlined />} onClick={() => navigate("/shift/bulk-assign")}>Bulk Assign Shift</Button>
                                </Space>
                            </Flex>
                        </Flex>
                    )}
                </Col>
            </Row>

            {/* Search bar section mirroring Employee.tsx pattern */}
            <Card variant="borderless" className="shift-search-card" styles={{ body: { padding: "16px 24px" } }}>
                <div className="shift-filter-row">
                    <div className={isMobile ? "shift-filter-col-full" : "shift-filter-col-fixed-220"}>
                        <div className="shift-filter-label">Branch</div>
                        <Select 
                            placeholder="Select Branch" 
                            className="shift-filter-select" 
                            allowClear 
                            showSearch 
                            optionFilterProp="children" 
                            value={selectedBranch} 
                            onChange={(val) => setSelectedBranch(val)}
                        >
                            {branches.map(b => <Option key={b.id} value={b.id}>{b.name}</Option>)}
                        </Select>
                    </div>

                    <div className={isMobile ? "shift-filter-col-full" : "shift-filter-col-flex"}>
                        <div className="shift-filter-label">Search Employee</div>
                        <Input
                            value={searchText}
                            onChange={(e) => handleSearchChange(e.target.value)}
                            onPressEnter={handleApply}
                            placeholder="Search name or ID..."
                            prefix={<SearchOutlined style={{ color: '#bfbfbf' }} />}
                            allowClear
                            className="shift-filter-input"
                        />
                    </div>

                    <div className={isMobile ? "shift-filter-col-full" : "shift-filter-col-fixed-220"}>
                        <div className="shift-filter-label">Department</div>
                        <Select 
                            placeholder="Select Department" 
                            className="shift-filter-select" 
                            allowClear 
                            showSearch 
                            optionFilterProp="children" 
                            value={selectedDept} 
                            onChange={(val) => setSelectedDept(val)}
                        >
                            {departments.map(d => <Option key={d.id} value={d.id}>{d.name}</Option>)}
                        </Select>
                    </div>

                    <div className={isMobile ? "shift-filter-col-full" : "shift-filter-col-fixed-220"}>
                        <div className="shift-filter-label">Designation</div>
                        <Select 
                            placeholder="Select Designation" 
                            className="shift-filter-select" 
                            allowClear 
                            showSearch 
                            optionFilterProp="children" 
                            value={selectedDesignation} 
                            onChange={(val) => setSelectedDesignation(val)}
                        >
                            {designations.map(d => <Option key={d.id} value={d.id}>{d.name}</Option>)}
                        </Select>
                    </div>

                    <div className="shift-filter-actions">
                        <Button 
                            type="primary" 
                            icon={<SearchOutlined />} 
                            onClick={handleApply} 
                        >
                            {!isMobile && "Apply"}
                        </Button>
                        <Button 
                            icon={<ReloadOutlined />} 
                            onClick={handleResetClick}
                        >
                            {!isMobile && "Reset"}
                        </Button>
                    </div>
                </div>
            </Card>

            {loading ? (
                <div className="shift-loading-container">
                    <Spin size="large" />
                </div>
            ) : (
                <>
                    {viewMode === "table" ? (
                        <div className="shift-table-container">
                            <Table columns={columns} dataSource={data} rowKey="rosterId" pagination={false} size="small" />
                        </div>
                    ) : (
                        <div className="shift-card-list-container">
                            <Row gutter={[16, 16]}>
                                {data.map((row) => (
                                    <Col xs={24} sm={12} md={8} lg={6} key={row.rosterId}>
                                        <Card hoverable size="small" title={<span className="shift-card-title">{row.empName}</span>} extra={
                                            <Space>
                                                <Button type="text" size="small" icon={<EditOutlined className="shift-edit-icon" />} onClick={() => { setEditData(row); setModalOpen(true); }} />
                                                <Popconfirm title="Delete Assignment" onConfirm={() => handleDelete(row.rosterId)}><Button type="text" danger size="small" icon={<DeleteOutlined />} /></Popconfirm>
                                            </Space>
                                        } className="shift-roster-card">
                                            <div className="shift-roster-card-detail">
                                                <div><span className="shift-text-muted">ID:</span> <span className="shift-text-bold">{row.empNo}</span></div>
                                                <div><span className="shift-text-muted">Shift:</span> <Tag color="blue" style={{ marginInlineEnd: 0 }}>{row.shiftName}</Tag> <small className="shift-text-muted">({row.shiftStartTime} - {row.shiftEndTime})</small></div>
                                                <div><span className="shift-text-muted">Branch:</span> {row.branchName}</div>
                                                <div className="shift-roster-card-divider">
                                                    <strong>{dayjs(row.effectiveFrom).format("DD MMM")}</strong> - {row.effectiveTo ? dayjs(row.effectiveTo).format(" DD MMM YYYY") : <Tag color="green" style={{ marginLeft: 4 }}>Indefinite</Tag>}
                                                </div>
                                            </div>
                                        </Card>
                                    </Col>
                                ))}
                            </Row>
                        </div>
                    )}
                    <Flex justify="flex-end" className="shift-pagination">
                        <Pagination
                            current={pagination.current}
                            pageSize={pagination.pageSize}
                            total={pagination.total}
                            onChange={(page, size) => setPagination(prev => ({ ...prev, current: page, pageSize: size }))}
                            showSizeChanger
                            showTotal={(total, range) => `${range[0]}-${range[1]} of ${total} items`}
                        />
                    </Flex>
                </>
            )}

            <AddEditShiftRosterModal
                open={modalOpen}
                mode={editData ? "edit" : "add"}
                data={editData}
                onCancel={() => setModalOpen(false)}
                onSave={() => fetchData()}
            />
        </div>
    );
};

export default ShiftRoster;

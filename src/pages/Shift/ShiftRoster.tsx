import React, { useState, useEffect } from "react";
import { Table, Typography, Button, Space, Row, Col, Popconfirm, Tag, Breadcrumb, Input, Grid, Flex, Spin, Pagination, Select, Card, Switch, AutoComplete, Tooltip, Alert, Modal, List } from "antd";
import { PlusOutlined, ReloadOutlined, EditOutlined, DeleteOutlined, HomeOutlined, ArrowLeftOutlined, SearchOutlined, TableOutlined, AppstoreOutlined, LockOutlined, UnlockOutlined, SyncOutlined, CheckCircleOutlined, WarningOutlined } from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import { usePageTitle } from "../../hooks/usePageTitle";
import { shiftRosterService, superAdmin, shiftRotationService } from "../../services/api.services";
import { usePermissions } from "../../hooks/usePermission";
import AddEditShiftRosterModal from "./Dialogs/AddEditShiftRosterModal";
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
    const { hasPermission } = usePermissions();

    const [loading, setLoading] = useState(false);
    const [data, setData] = useState<any[]>([]);
    const [modalOpen, setModalOpen] = useState(false);
    const [editData, setEditData] = useState<any>(null);
    const [pagination, setPagination] = useState({ current: 1, pageSize: 10, total: 0 });
    const [searchText, setSearchText] = useState("");

    // Rotation loop health and manual trigger
    const [rotation, setRotation] = useState<any>(null);
    const [rotationBusy, setRotationBusy] = useState(false);

    const fetchRotationStatus = async () => {
        try {
            const resp = await shiftRotationService.getStatus();
            setRotation(resp?.data ?? resp ?? null);
        } catch {
            setRotation(null); // A missing status must never block the roster page itself.
        }
    };

    const handlePreviewRotation = async () => {
        setRotationBusy(true);
        try {
            const resp = await shiftRotationService.preview(undefined, true);
            const result = resp?.data ?? resp;
            const moves = result?.moved ?? [];

            Modal.confirm({
                title: `Rotation preview for ${result?.asOf ?? "today"}`,
                width: 620,
                okText: moves.length ? `Run rotation for ${moves.length} employees` : "Close",
                okButtonProps: { disabled: !moves.length },
                cancelText: "Cancel",
                content: (
                    <div>
                        <Typography.Paragraph type="secondary" style={{ marginBottom: 12 }}>
                            {result?.message}
                        </Typography.Paragraph>
                        {moves.length > 0 && (
                            <List
                                size="small"
                                bordered
                                style={{ maxHeight: 260, overflowY: "auto" }}
                                dataSource={moves.slice(0, 100)}
                                renderItem={(m: any) => (
                                    <List.Item>
                                        <span style={{ fontSize: 13 }}>
                                            <strong>{m.empName}</strong> ({m.empNo}){" "}
                                            <Tag color="default" style={{ marginInline: 6 }}>{m.fromShiftName}</Tag>
                                            →
                                            <Tag color="blue" style={{ marginLeft: 6 }}>{m.toShiftName}</Tag>
                                        </span>
                                    </List.Item>
                                )}
                            />
                        )}
                        {(result?.skipped ?? []).length > 0 && (
                            <Typography.Paragraph type="secondary" style={{ fontSize: 12, marginTop: 12, marginBottom: 0 }}>
                                Skipped: {result.skipped.map((k: any) => `${k.empName} (${k.reason})`).join("; ")}
                            </Typography.Paragraph>
                        )}
                    </div>
                ),
                onOk: async () => {
                    if (!moves.length) return;
                    try {
                        const runResp = await shiftRotationService.run(undefined, true);
                        const runResult = runResp?.data ?? runResp;
                        toastService.success(runResult?.message || "Rotation complete");
                        fetchRotationStatus();
                        fetchData();
                    } catch (e: any) {
                        toastService.error(typeof e === "string" ? e : e?.message || "Rotation failed");
                    }
                },
            });
        } catch (e: any) {
            toastService.error(typeof e === "string" ? e : e?.message || "Could not preview the rotation");
        } finally {
            setRotationBusy(false);
        }
    };

    // Filters
    const [selectedBranch, setSelectedBranch] = useState<number | null>(null);
    const [branches, setBranches] = useState<any[]>([]);
    const [divisions, setDivisions] = useState<any[]>([]);
    const [selectedDivision, setSelectedDivision] = useState<number | null>(null);
    const [departments, setDepartments] = useState<any[]>([]);
    const [selectedDept, setSelectedDept] = useState<number | null>(null);
    const [designations, setDesignations] = useState<any[]>([]);
    const [selectedDesignation, setSelectedDesignation] = useState<number | null>(null);
    const [shifts, setShifts] = useState<any[]>([]);
    const [selectedShift, setSelectedShift] = useState<number | null>(null);
    const [salaryCategories, setSalaryCategories] = useState<any[]>([]);
    const [selectedSalaryCategory, setSelectedSalaryCategory] = useState<number | null>(null);
    const [viewMode, setViewMode] = useState<"table" | "card">("table");

    // Live search timeout
    const [searchTimeout, setSearchTimeout] = useState<NodeJS.Timeout | null>(null);

    // Applied values for fetching
    const [appliedFilters, setAppliedFilters] = useState({
        branchId: null as number | null,
        divisionId: null as number | null,
        shiftId: null as number | null,
        deptId: null as number | null,
        designationId: null as number | null,
        salaryCategoryId: null as number | null,
        searchTerm: ""
    });

    useEffect(() => {
        fetchDropdowns();
        fetchRotationStatus();
    }, []);

    useEffect(() => {
        fetchData();
    }, [pagination.current, pagination.pageSize, appliedFilters]);

    const fetchDropdowns = async () => {
        try {
            const [branchRes, deptRes, desgRes, shiftRes, divRes, catRes] = await Promise.all([
                superAdmin.getActiveBranches(),
                superAdmin.getCommonLookups("DEPT"),
                superAdmin.getCommonLookups("DESG"),
                // Active shifts only — filtering by a retired shift would return rows nobody can act on.
                superAdmin.getActiveShiftList(),
                superAdmin.getCommonLookups("DIV"),
                superAdmin.getAllCategories()
            ]);

            const branchList = branchRes.data?.result || branchRes.data || branchRes || [];
            const deptList = deptRes.data?.result || deptRes.data || deptRes || [];
            const desgList = desgRes.data?.result || desgRes.data || desgRes || [];
            const shiftList = shiftRes?.data?.result || shiftRes?.data || shiftRes || [];
            const divList = divRes.data?.result || divRes.data || divRes || [];
            const catList = catRes?.data?.content || catRes?.data || catRes || [];

            setBranches(Array.isArray(branchList) ? branchList.map((b: any) => ({ id: b.branchId || b.id, name: b.branchName || b.name })) : []);
            setDivisions(Array.isArray(divList) ? divList.map((d: any) => ({ id: d.lookupId || d.id, name: d.lookupValue || d.name })) : []);
            setDepartments(Array.isArray(deptList) ? deptList.map((d: any) => ({
                id: d.lookupId || d.id,
                name: d.lookupValue || d.name,
                parentId: d.parentId || d.parentLookupId || d.parentLookup?.lookupId
            })) : []);
            setDesignations(Array.isArray(desgList) ? desgList.map((d: any) => ({ id: d.lookupId || d.id, name: d.lookupValue || d.name })) : []);
            setShifts(Array.isArray(shiftList) ? shiftList.map((sh: any) => ({
                id: sh.shiftId ?? sh.id,
                name: sh.shiftName ?? sh.name,
                code: sh.shiftCode,
                isRotational: sh.isRotational
            })).filter((sh: any) => sh.id != null) : []);
            setSalaryCategories(Array.isArray(catList) ? catList.map((c: any) => ({
                id: c.categoryId ?? c.id,
                name: c.categoryName ?? c.name
            })).filter((c: any) => c.id != null) : []);
        } catch (_error) {
            // Silently fail - filters will be empty
        }
    };

    const filteredDepartments = React.useMemo(() => {
        if (!selectedDivision) return departments;
        const filtered = departments.filter((d: any) => d.parentId === selectedDivision);
        return filtered.length > 0 ? filtered : departments;
    }, [departments, selectedDivision]);

    const fetchData = async (page = pagination.current, size = pagination.pageSize) => {
        setLoading(true);
        try {
            const response = await shiftRosterService.searchRosters({
                searchTerm: appliedFilters.searchTerm,
                branchId: appliedFilters.branchId || undefined,
                divisionId: appliedFilters.divisionId || undefined,
                shiftId: appliedFilters.shiftId || undefined,
                deptId: appliedFilters.deptId || undefined,
                designationId: appliedFilters.designationId || undefined,
                salaryCategoryId: appliedFilters.salaryCategoryId || undefined,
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
            divisionId: selectedDivision,
            shiftId: selectedShift,
            deptId: selectedDept,
            designationId: selectedDesignation,
            salaryCategoryId: selectedSalaryCategory,
            searchTerm: searchText // Sync search as well just in case
        }));
        setPagination(prev => ({ ...prev, current: 1 }));
    };

    const handleResetClick = () => {
        setSearchText("");
        setSelectedBranch(null);
        setSelectedDivision(null);
        setSelectedShift(null);
        setSelectedDept(null);
        setSelectedDesignation(null);
        setSelectedSalaryCategory(null);
        setAppliedFilters({
            branchId: null,
            divisionId: null,
            shiftId: null,
            deptId: null,
            designationId: null,
            salaryCategoryId: null,
            searchTerm: ""
        });
        setPagination(prev => ({ ...prev, current: 1 }));
    };

    const handleDelete = async (id: number) => {
        try {
            await shiftRosterService.deleteRoster(id);
            toastService.success("Shift assignment deleted");
            fetchData();
            fetchRotationStatus();
        } catch (error: any) {
            toastService.error(error.message || "Failed to delete assignment");
        }
    };

    /**
     * Pin or release an employee. A pinned assignment is skipped by the rotation job, which is
     * how a supervisor stays on days while the rest of their team keeps rotating.
     */
    const handleToggleLock = async (record: any) => {
        const next = !record.isLocked;
        try {
            const resp = await shiftRosterService.setLocked(record.rosterId, next);
            toastService.success(resp?.message || (next ? "Employee pinned to this shift" : "Employee released"));
            fetchData(pagination.current, pagination.pageSize);
        } catch (e: any) {
            toastService.error(typeof e === "string" ? e : e?.message || "Could not update the lock");
        }
    };

    const columns = [
        {
            title: 'EMP ID',
            dataIndex: 'empNo',
            key: 'empNo',
            width: 120,
        },
        {
            title: 'NAME',
            dataIndex: 'empName',
            key: 'empName',
        },
        {
            title: 'Shift',
            dataIndex: 'shiftName',
            key: 'shiftName',
            render: (text: string, record: any) => (
                <div>
                    <div>
                        {text}
                        {record.shiftIsRotational && (
                            <Tooltip title="This shift is part of the rotation loop">
                                <SyncOutlined style={{ marginLeft: 6, opacity: 0.65 }} />
                            </Tooltip>
                        )}
                    </div>
                    <Tag>{record.shiftStartTime} - {record.shiftEndTime}</Tag>
                </div>
            )
        },
        {
            title: 'Assigned By',
            key: 'source',
            width: 150,
            render: (_: any, record: any) => (
                <Space direction="vertical" size={2}>
                    {record.source === 'ROTATION'
                        ? <Tag color="blue" icon={<SyncOutlined />}>Rotation</Tag>
                        : <Tag>Manual</Tag>}
                    {record.isLocked && (
                        <Tooltip title="Pinned — the rotation job skips this employee">
                            <Tag color="gold" icon={<LockOutlined />}>Pinned</Tag>
                        </Tooltip>
                    )}
                </Space>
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
                    {record.shiftIsRotational && (
                        <Tooltip title={record.isLocked
                            ? "Release — the rotation will move this employee again"
                            : "Pin to this shift — the rotation will skip this employee"}>
                            <Button
                                type="text"
                                icon={record.isLocked ? <LockOutlined style={{ color: '#d48806' }} /> : <UnlockOutlined />}
                                onClick={() => handleToggleLock(record)}
                            />
                        </Tooltip>
                    )}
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
                                  onClick={() => navigate(-1)}
                                  style={{ cursor: "pointer", color: "black", display: "flex", alignItems: "center", gap: "8px", fontSize: "16px", fontWeight: 500 }}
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
                            <div>
                                <Title level={3} className="shift-title">Shift Roster</Title>
                                <Breadcrumb className="shift-breadcrumb-pointer" items={[{ title: <HomeOutlined />, onClick: () => navigate("/") }, { title: "Shift Roster" }]} />
                            </div>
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

            {rotation && rotation.state !== "NO_ROTATION" && (
                <Alert
                    style={{ marginBottom: 16 }}
                    type={rotation.valid ? "success" : "warning"}
                    showIcon
                    icon={rotation.valid ? <CheckCircleOutlined /> : <WarningOutlined />}
                    message={rotation.message}
                    description={
                        rotation.valid ? (
                            <Space wrap size={4} style={{ marginTop: 4 }}>
                                {(rotation.loop ?? []).map((step: any, i: number) => (
                                    <span key={step.shiftId}>
                                        <Tag color="blue" style={{ marginRight: 4 }}>
                                            {step.shiftName}
                                            {typeof step.employeeCount === "number" && (
                                                <Typography.Text type="secondary" style={{ fontSize: 11, marginLeft: 6 }}>
                                                    {step.employeeCount}
                                                </Typography.Text>
                                            )}
                                        </Tag>
                                        <span style={{ marginRight: 4, opacity: 0.6 }}>→</span>
                                        {i === (rotation.loop.length - 1) && (
                                            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                                                back to {rotation.loop[0].shiftName}
                                            </Typography.Text>
                                        )}
                                    </span>
                                ))}
                            </Space>
                        ) : (
                            <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>
                                {(rotation.problems ?? []).map((problem: string, i: number) => (
                                    <li key={i} style={{ fontSize: 13 }}>{problem}</li>
                                ))}
                            </ul>
                        )
                    }
                    action={
                        rotation.valid && (hasPermission("SHIFT:CREATE") || hasPermission("SHIFT_ROSTER:CREATE")) ? (
                            <Tooltip title="Show who would move, before writing anything">
                                <Button size="small" icon={<SyncOutlined />} loading={rotationBusy} onClick={handlePreviewRotation}>
                                    Run rotation
                                </Button>
                            </Tooltip>
                        ) : undefined
                    }
                />
            )}

            {/* Search bar section: Branch, Division, Shift, Dep, Design, Searchbar */}
            <Card variant="borderless" className="shift-search-card" styles={{ body: { padding: "16px 24px" } }}>
                <div className="shift-filter-row">
                    {/* 1. Branch */}
                    <div className={isMobile ? "shift-filter-col-full" : "shift-filter-col-fixed"}>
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

                    {/* 2. Division */}
                    <div className={isMobile ? "shift-filter-col-full" : "shift-filter-col-fixed"}>
                        <div className="shift-filter-label">Division</div>
                        <Select 
                            placeholder="Select Division" 
                            className="shift-filter-select" 
                            allowClear 
                            showSearch 
                            optionFilterProp="children" 
                            value={selectedDivision} 
                            onChange={(val) => {
                                setSelectedDivision(val);
                                setSelectedDept(null);
                            }}
                        >
                            {divisions.map(d => <Option key={d.id} value={d.id}>{d.name}</Option>)}
                        </Select>
                    </div>

                    {/* 3. Shift */}
                    <div className={isMobile ? "shift-filter-col-full" : "shift-filter-col-fixed"}>
                        <div className="shift-filter-label">Shift</div>
                        <Select
                            placeholder="Select Shift"
                            className="shift-filter-select"
                            allowClear
                            showSearch
                            optionFilterProp="label"
                            value={selectedShift}
                            onChange={(val) => setSelectedShift(val ?? null)}
                            options={shifts.map(sh => ({
                                value: sh.id,
                                // label drives the type-ahead, so it carries the code too
                                label: sh.code ? `${sh.name} (${sh.code})` : sh.name,
                                title: sh.name
                            }))}
                            optionRender={(opt) => {
                                const sh = shifts.find(x => x.id === opt.value);
                                return (
                                    <Space size={6}>
                                        <span>{sh?.name}</span>
                                        {sh?.code && <Tag style={{ marginInlineEnd: 0 }}>{sh.code}</Tag>}
                                        {sh?.isRotational && (
                                            <Tooltip title="Part of the rotation loop">
                                                <SyncOutlined style={{ opacity: 0.55 }} />
                                            </Tooltip>
                                        )}
                                    </Space>
                                );
                            }}
                        />
                    </div>

                    {/* 4. Department (Dep) */}
                    <div className={isMobile ? "shift-filter-col-full" : "shift-filter-col-fixed"}>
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
                            {filteredDepartments.map(d => <Option key={d.id} value={d.id}>{d.name}</Option>)}
                        </Select>
                    </div>

                    {/* 5. Designation (Design) */}
                    <div className={isMobile ? "shift-filter-col-full" : "shift-filter-col-fixed"}>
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

                    {/* 6. Salary Category */}
                    <div className={isMobile ? "shift-filter-col-full" : "shift-filter-col-fixed"}>
                        <div className="shift-filter-label">Salary Category</div>
                        <Select 
                            placeholder="Select Category" 
                            className="shift-filter-select" 
                            allowClear 
                            showSearch 
                            optionFilterProp="children" 
                            value={selectedSalaryCategory} 
                            onChange={(val) => setSelectedSalaryCategory(val)}
                        >
                            {salaryCategories.map(c => <Option key={c.id} value={c.id}>{c.name}</Option>)}
                        </Select>
                    </div>

                    {/* 7. Search Employee (Searchbar) */}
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

                    {/* Actions */}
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
                onSave={() => {
                    fetchData();
                    fetchRotationStatus();
                }}
            />
        </div>
    );
};

export default ShiftRoster;

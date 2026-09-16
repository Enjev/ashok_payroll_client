import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
    Row, Col, Typography, Card, Form, DatePicker, Select,
    Button, Table, Input, Breadcrumb, Flex, Space,
    Modal, Alert, Progress, AutoComplete
} from "antd";
import type { ColumnsType } from "antd/es/table";
import {
    SearchOutlined,
    CheckCircleOutlined, WarningOutlined, HomeOutlined,
    ArrowLeftOutlined, TeamOutlined
} from "@ant-design/icons";
import dayjs from "dayjs";
import { shiftRosterService, superAdmin } from "../../services/api.services";
import toastService from "../../utils/toastService";

const { Title, Text } = Typography;

interface EmployeeRecord {
    empNo: string;
    empName: string;
    department: string;
    designation: string;
    branchName: string;
    branchId: number;
}

interface ShiftOption {
    id: number;
    name: string;
}

const BulkAssignShift: React.FC = () => {
    const navigate = useNavigate();
    const [form] = Form.useForm();
    const [filterForm] = Form.useForm();
    const [empOptions, setEmpOptions] = useState<{ value: string; label: string }[]>([]);

    const handleEmpSearch = async (value: string) => {
        if (value.length >= 3) {
            try {
                const res = await superAdmin.searchEmployeesQuickDebounced(value);
                if (res && res.data) {
                    setEmpOptions(res.data.map((e: any) => ({ value: e.empNo, label: `${e.empName} (${e.empNo})` })));
                }
            } catch {}
        } else {
            setEmpOptions([]);
        }
    };

    // Filters data
    const [branches, setBranches] = useState<any[]>([]);
    const [departments, setDepartments] = useState<any[]>([]);
    const [designations, setDesignations] = useState<any[]>([]);
    const [categories, setCategories] = useState<any[]>([]);
    const [divisions, setDivisions] = useState<any[]>([]);
    const [shifts, setShifts] = useState<ShiftOption[]>([]);

    // Employees data
    const [employees, setEmployees] = useState<EmployeeRecord[]>([]);
    const [loading, setLoading] = useState(false);
    const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);
    const [pagination, setPagination] = useState({
        current: 1,
        pageSize: 10,
    });

    // Submission state
    const [confirmVisible, setConfirmVisible] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [progress, setProgress] = useState(0);
    const [totalToProcess, setTotalToProcess] = useState(0);

    // Initial setup
    useEffect(() => {
        form.setFieldsValue({
            effectiveFrom: dayjs(),
        });
        loadFilters();
        fetchEmployees();
    }, []);

    const loadFilters = async () => {
        const extractApiData = (response: any) => {
            if (!response) return [];
            if (Array.isArray(response)) return response;
            if (response.data !== undefined) {
                if (Array.isArray(response.data)) return response.data;
                if (response.data.result !== undefined && Array.isArray(response.data.result)) return response.data.result;
                if (response.data.content !== undefined && Array.isArray(response.data.content)) return response.data.content;
            }
            if (response.result !== undefined && Array.isArray(response.result)) return response.result;
            if (response.content !== undefined && Array.isArray(response.content)) return response.content;
            return [];
        };

        const processLookup = (res: any) => {
            const raw = extractApiData(res);
            return raw.map((item: any) => ({
                id: item.lookupId ?? item.id ?? item.value,
                name: item.lookupValue ?? item.categoryName ?? item.name ?? item.label ?? item.value
            })).filter((item: any) => item.id != null && item.name != null);
        };

        const processBranches = (res: any) => {
            const raw = extractApiData(res);
            return raw.map((b: any) => ({
                id: b.branchId ?? b.id ?? b.value,
                name: b.branchName ?? b.name ?? b.label
            })).filter((item: any) => item.id != null && item.name != null);
        };

        const processShifts = (res: any) => {
            const raw = extractApiData(res);
            return raw.map((s: any) => ({
                id: s.shiftId ?? s.id ?? s.value,
                name: s.shiftName ?? s.name ?? s.label
            })).filter((item: any) => item.id != null && item.name != null);
        };

        try {
            const brRes = await superAdmin.getActiveBranches();
            setBranches(processBranches(brRes));
        } catch (_err) {
            console.error("Error fetching branches", _err);
        }

        try {
            const deptRes = await superAdmin.getCommonLookups("DEPT");
            setDepartments(processLookup(deptRes));
        } catch (_err) {
            console.error("Error fetching departments", _err);
        }

        try {
            const desigRes = await superAdmin.getCommonLookups("DESG");
            setDesignations(processLookup(desigRes));
        } catch (_err) {
            console.error("Error fetching designations", _err);
        }

        try {
            const catRes = await superAdmin.getAllCategories();
            setCategories(processLookup(catRes));
        } catch (_err) {
            console.error("Error fetching categories", _err);
        }

        try {
            const divRes = await superAdmin.getCommonLookups("DIV");
            setDivisions(processLookup(divRes));
        } catch (_err) {
            console.error("Error fetching divisions", _err);
        }

        try {
            const shiftRes = await superAdmin.getAllShifts();
            setShifts(processShifts(shiftRes));
        } catch (_err) {
            console.error("Error fetching shifts", _err);
        }
    };

    const fetchEmployees = async () => {
        setLoading(true);
        try {
            const values = filterForm.getFieldsValue();
            const request = {
                gridProperties: { pageNumber: 1, pageSize: 5000 },
                search: { searchTerm: values.searchTerm || "" },
                departmentId: values.departmentId,
                designationId: values.designationId,
                branchId: values.branchId,
                categoryId: values.categoryId,
                divisionId: values.divisionId,
                unassignedShiftOnly: true,
            };
            const res = await superAdmin.getAllEmployees(request);
            if (res?.data?.content) {
                setEmployees(res.data.content);
            } else {
                setEmployees([]);
            }
            setSelectedRowKeys([]);
            setPagination(prev => ({ ...prev, current: 1 }));
        } catch (err: any) {
            toastService.error(typeof err === "string" ? err : "Failed to fetch employees");
        } finally {
            setLoading(false);
        }
    };

    const handleFormSubmit = async () => {
        try {
            await form.validateFields();
            if (selectedRowKeys.length === 0) {
                toastService.error("Please select at least one employee");
                return;
            }
            setConfirmVisible(true);
        } catch (err: any) {
            if (err?.errorFields) {
                toastService.warning("Please check the form for errors and try again.");
            }
        }
    };

    const handleConfirm = async () => {
        const values = form.getFieldsValue();
        const effectiveFrom = values.effectiveFrom.format("YYYY-MM-DD");
        const effectiveTo = values.effectiveTo ? values.effectiveTo.format("YYYY-MM-DD") : null;

        setSubmitting(true);
        setTotalToProcess(selectedRowKeys.length);
        setProgress(0);

        let successCount = 0;
        let failCount = 0;

        for (const empNo of selectedRowKeys) {
            const emp = employees.find(e => e.empNo === empNo);
            if (!emp?.branchId) {
                failCount++;
                setProgress(prev => prev + 1);
                continue;
            }
            try {
                await shiftRosterService.createRoster({
                    empNo: empNo as string,
                    shiftId: values.shiftId,
                    branchId: emp.branchId,
                    effectiveFrom: effectiveFrom,
                    effectiveTo: effectiveTo,
                });
                successCount++;
            } catch (_err) {
                failCount++;
            }
            setProgress(prev => prev + 1);
        }

        setSubmitting(false);
        setConfirmVisible(false);

        if (failCount === 0) {
            toastService.success(`Successfully assigned shift to all ${successCount} employees.`);
            setTimeout(() => navigate("/shift/roster"), 1000);
        } else {
            toastService.warning(`Assigned shift to ${successCount} employees. ${failCount} failed.`);
            setSelectedRowKeys([]);
            fetchEmployees();
        }
    };

    const columns: ColumnsType<EmployeeRecord> = [
        { title: "Emp No", dataIndex: "empNo", key: "empNo", width: 110 },
        { title: "Name", dataIndex: "empName", key: "empName", width: 180 },
        { title: "Branch", dataIndex: "branchName", key: "branchName", width: 140 },
        { title: "Department", dataIndex: "department", key: "department", width: 140, render: (v: string) => v || "—" },
        { title: "Designation", dataIndex: "designation", key: "designation", width: 150, render: (v: string) => v || "—" },
    ];

    return (
        <div style={{ padding: 24 }}>
            {/* Header */}
            <Row style={{ marginBottom: 24 }}>
                <Col span={24}>
                    <Flex justify="space-between" align="center" wrap="wrap" gap="middle">
                        <Flex align="center" gap="large">
                            <span 
                                onClick={() => navigate("/shift/roster")} 
                                style={{ cursor: "pointer", color: "black", display: "flex", alignItems: "center", gap: "8px", fontSize: "16px", fontWeight: 500 }}
                            >
                                <ArrowLeftOutlined /> Back
                            </span>
                            <div>
                                <Title level={2} style={{ margin: 0 }}>
                                    Bulk Assign Shift
                                </Title>
                                <Breadcrumb
                                    style={{ marginTop: 4 }}
                                    items={[
                                        { title: <HomeOutlined />, onClick: () => navigate("/") },
                                        { title: "Shift Roster", onClick: () => navigate("/shift/roster"), className: "cursor-pointer" },
                                        { title: "Bulk Assign" },
                                    ]}
                                />
                            </div>
                        </Flex>
                    </Flex>
                </Col>
            </Row>

            <Card style={{ marginBottom: 24 }}>
                <Form form={filterForm} layout="vertical">
                    <Row gutter={16} align="bottom">
                        <Col span={3}>
                            <Form.Item name="branchId" label="Branch">
                                <Select
                                    placeholder="Branch"
                                    allowClear
                                    showSearch
                                    optionFilterProp="label"
                                    filterOption={(input, option) => (option?.label ?? "").toString().toLowerCase().includes(input.toLowerCase())}
                                    options={branches.map(b => ({ label: b.name, value: b.id }))}
                                />
                            </Form.Item>
                        </Col>
                        <Col span={4}>
                            <Form.Item name="searchTerm" label="Search Employee">
                                <Input 
                                    placeholder="Emp No or Name" 
                                    prefix={<SearchOutlined />} 
                                    onPressEnter={fetchEmployees} 
                                    allowClear 
                                    style={{ height: "32px" }}
                                />
                            </Form.Item>
                        </Col>
                        <Col span={4}>
                            <Form.Item name="departmentId" label="Department">
                                <Select
                                    placeholder="Department"
                                    allowClear
                                    showSearch
                                    optionFilterProp="label"
                                    filterOption={(input, option) => (option?.label ?? "").toString().toLowerCase().includes(input.toLowerCase())}
                                    options={departments.map(d => ({ label: d.name, value: d.id }))}
                                />
                            </Form.Item>
                        </Col>
                        <Col span={4}>
                            <Form.Item name="designationId" label="Designation">
                                <Select
                                    placeholder="Designation"
                                    allowClear
                                    showSearch
                                    optionFilterProp="label"
                                    filterOption={(input, option) => (option?.label ?? "").toString().toLowerCase().includes(input.toLowerCase())}
                                    options={designations.map(d => ({ label: d.name, value: d.id }))}
                                />
                            </Form.Item>
                        </Col>
                        <Col span={3}>
                            <Form.Item name="categoryId" label="Salary Category">
                                <Select
                                    placeholder="Category"
                                    allowClear
                                    showSearch
                                    optionFilterProp="label"
                                    filterOption={(input, option) => (option?.label ?? "").toString().toLowerCase().includes(input.toLowerCase())}
                                    options={categories.map(c => ({ label: c.name, value: c.id }))}
                                />
                            </Form.Item>
                        </Col>
                        <Col span={4}>
                            <Form.Item name="divisionId" label="Division">
                                <Select
                                    placeholder="Division"
                                    allowClear
                                    showSearch
                                    optionFilterProp="label"
                                    filterOption={(input, option) => (option?.label ?? "").toString().toLowerCase().includes(input.toLowerCase())}
                                    options={divisions.map(d => ({ label: d.name, value: d.id }))}
                                />
                            </Form.Item>
                        </Col>
                        <Col span={2}>
                            <Form.Item>
                                <Button type="primary" onClick={fetchEmployees} icon={<SearchOutlined />} block loading={loading}>
                                    Filter
                                </Button>
                            </Form.Item>
                        </Col>
                    </Row>
                </Form>
            </Card>

            <Row gutter={[24, 24]}>
                <Col xs={24} lg={16}>
                    <Card
                        title={
                            <Flex align="center" justify="space-between" wrap="wrap" gap={8}>
                                <Flex align="center" gap={8}>
                                    <TeamOutlined style={{ color: "#1890ff" }} />
                                    <span>Select Employees (Without Shift)</span>
                                </Flex>
                                {employees.length > 0 && (
                                    <Space size="middle">
                                        <span style={{ fontSize: 13, fontWeight: "normal", color: "#8c8c8c" }}>
                                            {selectedRowKeys.length > 0 ? `${selectedRowKeys.length} of ` : ""}{employees.length} unassigned employee{employees.length > 1 ? "s" : ""}
                                        </span>
                                        {selectedRowKeys.length < employees.length ? (
                                            <Button
                                                type="link"
                                                size="small"
                                                style={{ padding: 0 }}
                                                onClick={() => setSelectedRowKeys(employees.map(e => e.empNo))}
                                            >
                                                Select All ({employees.length})
                                            </Button>
                                        ) : (
                                            <Button
                                                type="link"
                                                size="small"
                                                style={{ padding: 0 }}
                                                onClick={() => setSelectedRowKeys([])}
                                            >
                                                Clear Selection
                                            </Button>
                                        )}
                                    </Space>
                                )}
                            </Flex>
                        }
                    >
                        <Table
                            rowSelection={{
                                selectedRowKeys,
                                onChange: (newSelectedRowKeys) => setSelectedRowKeys(newSelectedRowKeys),
                                preserveSelectedRowKeys: true,
                                selections: [
                                    Table.SELECTION_ALL,
                                    Table.SELECTION_INVERT,
                                    Table.SELECTION_NONE,
                                ],
                            }}
                            columns={columns}
                            dataSource={employees}
                            rowKey="empNo"
                            size="small"
                            loading={loading}
                            pagination={{
                                current: pagination.current,
                                pageSize: pagination.pageSize,
                                showSizeChanger: true,
                                pageSizeOptions: ["10", "20", "50", "100"],
                                showTotal: (total, range) => `${range[0]}-${range[1]} of ${total} employees`,
                                onChange: (page, newPageSize) => {
                                    setPagination({
                                        current: page,
                                        pageSize: newPageSize,
                                    });
                                },
                                onShowSizeChange: (_current, newSize) => {
                                    setPagination({
                                        current: 1,
                                        pageSize: newSize,
                                    });
                                },
                            }}
                            scroll={{ x: 'max-content', y: 400 }}
                        />
                    </Card>
                </Col>

                <Col xs={24} lg={8}>
                    <Card title="Shift Assignment Details" style={{ height: "100%" }}>
                        <Form form={form} layout="vertical" size="large">
                            <Form.Item name="shiftId" label="Shift" rules={[{ required: true, message: "Select a shift" }]}>
                                <Select
                                    placeholder="Select Shift"
                                    showSearch
                                    optionFilterProp="label"
                                    filterOption={(input, option) => (option?.label ?? "").toString().toLowerCase().includes(input.toLowerCase())}
                                    options={shifts.map(s => ({ label: s.name, value: s.id }))}
                                />
                            </Form.Item>
                            <Form.Item name="effectiveFrom" label="Effective From" rules={[{ required: true, message: "Select effective from date" }]}>
                                <DatePicker style={{ width: "100%" }} allowClear={false} />
                            </Form.Item>
                            <Form.Item name="effectiveTo" label="Effective To (Optional)">
                                <DatePicker style={{ width: "100%" }} placeholder="Leave empty for indefinite" />
                            </Form.Item>
                            <Form.Item name="remarks" label="Remarks (optional)">
                                <Input.TextArea rows={2} placeholder="Reason for bulk shift assignment" />
                            </Form.Item>
                            <Button
                                type="primary"
                                size="large"
                                block
                                icon={<CheckCircleOutlined />}
                                onClick={handleFormSubmit}
                                disabled={selectedRowKeys.length === 0}
                            >
                                Assign Shift to ({selectedRowKeys.length})
                            </Button>
                        </Form>
                    </Card>
                </Col>
            </Row>

            <Modal
                title={<Flex align="center" gap={8}><WarningOutlined style={{ color: "#faad14" }} /> Confirm Shift Assignment</Flex>}
                open={confirmVisible}
                onCancel={() => !submitting && setConfirmVisible(false)}
                footer={null}
                closable={!submitting}
            >
                {submitting ? (
                    <div style={{ textAlign: "center", padding: 24 }}>
                        <Progress type="circle" percent={Math.round((progress / totalToProcess) * 100)} />
                        <div style={{ marginTop: 16 }}>Processing {progress} of {totalToProcess} employees...</div>
                    </div>
                ) : (
                    <div>
                        <Text type="secondary" style={{ display: "block", marginBottom: 16 }}>
                            You are about to assign a shift to <strong>{selectedRowKeys.length}</strong> employees.
                        </Text>
                        <Alert type="info" showIcon message="This action will override their current shift assignment." style={{ marginBottom: 24 }} />
                        <Flex gap={12} justify="flex-end">
                            <Button onClick={() => setConfirmVisible(false)}>Cancel</Button>
                            <Button type="primary" onClick={handleConfirm}>Yes, Assign Shift</Button>
                        </Flex>
                    </div>
                )}
            </Modal>
        </div>
    );
};

export default BulkAssignShift;

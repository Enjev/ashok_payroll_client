import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
    Row, Col, Typography, Card, Form, DatePicker, TimePicker, Select,
    Button, Table, Input, Breadcrumb, Flex, Space,
    Modal, Alert, Progress, AutoComplete
} from "antd";
import type { ColumnsType } from "antd/es/table";
import {
    LoginOutlined, LogoutOutlined, SearchOutlined,
    CheckCircleOutlined, WarningOutlined, HomeOutlined,
    ArrowLeftOutlined, TeamOutlined
} from "@ant-design/icons";
import dayjs from "dayjs";
import { attendanceService, superAdmin } from "../../services/api.services";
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

const BulkManualPunchAdmin: React.FC = () => {
    const navigate = useNavigate();
    const [form] = Form.useForm();
    const [filterForm] = Form.useForm();
    const punchDirection = Form.useWatch("punchDirection", form);

    // Filters data
    const [branches, setBranches] = useState<any[]>([]);
    const [departments, setDepartments] = useState<any[]>([]);
    const [designations, setDesignations] = useState<any[]>([]);
    const [categories, setCategories] = useState<any[]>([]);
    const [divisions, setDivisions] = useState<any[]>([]);
    const [shifts, setShifts] = useState<any[]>([]);

    // Employees data
    const [employees, setEmployees] = useState<EmployeeRecord[]>([]);
    const [loading, setLoading] = useState(false);
    const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);

    // Submission state
    const [confirmVisible, setConfirmVisible] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [progress, setProgress] = useState(0);
    const [totalToProcess, setTotalToProcess] = useState(0);

    // Initial setup
    useEffect(() => {
        form.setFieldsValue({
            punchDate: dayjs(),
            punchTime: dayjs(),
            inTime: dayjs().hour(9).minute(0),
            outTime: dayjs().hour(18).minute(0),
            punchDirection: "IN_OUT",
        });
        loadFilters();
    }, []);

    const [empOptions, setEmpOptions] = useState<{ value: string; label: string }[]>([]);

    const handleEmpSearchOptions = async (value: string) => {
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

    const loadFilters = async () => {
        try {
            const [brRes, deptRes, desigRes, catRes, divRes, shiftRes] = await Promise.all([
                superAdmin.getBranches(),
                superAdmin.getCommonLookups("DEPT"),
                superAdmin.getCommonLookups("DESG"),
                (superAdmin as any).getAllCategories(),
                superAdmin.getCommonLookups("DIV"),
                superAdmin.getShifts(),
            ]);

            const extractApiData = (response: any) => {
                if (!response) return [];
                if (Array.isArray(response)) return response;
                if (response.data !== undefined && Array.isArray(response.data)) return response.data;
                if (response.data !== undefined && response.data.content !== undefined && Array.isArray(response.data.content)) return response.data.content;
                return [];
            };

            const processLookup = (res: any) => {
                const raw = extractApiData(res);
                return raw.map((item: any) => ({
                    id: item.lookupId ?? item.categoryId ?? item.id ?? item.value,
                    name: item.lookupValue ?? item.categoryName ?? item.name ?? item.label ?? item.value
                })).filter((item: any) => item.id != null && item.name != null);
            };

            const processBranches = (res: any) => {
                const raw = extractApiData(res);
                return raw.map((b: any) => ({
                    id: b.branchId || b.id,
                    name: b.branchName || b.name
                })).filter((item: any) => item.id != null && item.name != null);
            };

            setBranches(processBranches(brRes));
            setDepartments(processLookup(deptRes));
            setDesignations(processLookup(desigRes));
            setCategories(processLookup(catRes));
            setDivisions(processLookup(divRes));
            
            // Map shifts manually since they usually have shiftId/shiftName
            setShifts(extractApiData(shiftRes).map((s: any) => ({
                id: s.shiftId ?? s.id,
                name: s.shiftName ?? s.name
            })));
        } catch (err) {
            console.error("Failed to load filters", err);
        }
    };

    const fetchEmployees = async () => {
        setLoading(true);
        try {
            const values = filterForm.getFieldsValue();
            const request = {
                gridProperties: { pageNumber: 1, pageSize: 1000 }, // fetch up to 1000 for bulk
                search: { searchTerm: values.searchTerm || "" },
                departmentId: values.departmentId,
                designationId: values.designationId,
                branchId: values.branchId,
                categoryId: values.categoryId,
                divisionId: values.divisionId,
                shiftId: values.shiftId,
            };
            const res = await superAdmin.getAllEmployees(request);
            if (res?.data?.content) {
                setEmployees(res.data.content);
            } else {
                setEmployees([]);
            }
            setSelectedRowKeys([]); // reset selection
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
        } catch {
            // Validation error handled by antd
        }
    };

    const handleConfirm = async () => {
        const values = form.getFieldsValue();
        const punchDate = values.punchDate.format("YYYY-MM-DD");
        
        setSubmitting(true);
        setTotalToProcess(selectedRowKeys.length);
        setProgress(0);

        let successCount = 0;
        let failCount = 0;

        for (const empNo of selectedRowKeys) {
            const emp = employees.find(e => e.empNo === empNo);
            try {
                if (values.punchDirection === "IN_OUT") {
                    const inTimeStr = values.inTime.format("HH:mm:ss");
                    const outTimeStr = values.outTime.format("HH:mm:ss");
                    
                    await attendanceService.recordPunch({
                        empNo: empNo as string,
                        branchId: emp?.branchId || 1,
                        punchDirection: "IN",
                        punchTime: `${punchDate}T${inTimeStr}`,
                        punchLocation: "Bulk Manual Entry",
                    });
                    
                    await attendanceService.recordPunch({
                        empNo: empNo as string,
                        branchId: emp?.branchId || 1,
                        punchDirection: "OUT",
                        punchTime: `${punchDate}T${outTimeStr}`,
                        punchLocation: "Bulk Manual Entry",
                    });
                } else {
                    const punchTime = values.punchTime.format("HH:mm:ss");
                    await attendanceService.recordPunch({
                        empNo: empNo as string,
                        branchId: emp?.branchId || 1,
                        punchDirection: values.punchDirection,
                        punchTime: `${punchDate}T${punchTime}`,
                        punchLocation: "Bulk Manual Entry",
                    });
                }
                successCount++;
            } catch (err) {
                console.error(`Failed to punch for ${empNo}`, err);
                failCount++;
            }
            setProgress(prev => prev + 1);
        }

        setSubmitting(false);
        setConfirmVisible(false);

        if (failCount === 0) {
            toastService.success(`Successfully recorded punches for all ${successCount} employees.`);
        } else {
            toastService.warning(`Recorded ${successCount} punches. ${failCount} failed.`);
        }
        
        // Optional: reload employees or clear selection
        setSelectedRowKeys([]);
    };

    const columns: ColumnsType<EmployeeRecord> = [
        { title: "Emp No", dataIndex: "empNo", key: "empNo", width: 100 },
        { title: "Name", dataIndex: "empName", key: "empName", width: 200 },
        { title: "Branch", dataIndex: "branchName", key: "branchName", width: 140 },
        { title: "Department", dataIndex: "department", key: "department", width: 150, render: (v: string) => v || "—" },
        { title: "Designation", dataIndex: "designation", key: "designation", width: 160, render: (v: string) => v || "—" },
    ];

    return (
        <div style={{ padding: 24 }}>
            {/* Header */}
            <Row style={{ marginBottom: 24 }}>
                <Col span={24}>
                    <Flex justify="space-between" align="center" wrap="wrap" gap="middle">
                        <Flex align="center" gap="large">
                            <span 
                                onClick={() => navigate("/attendance/manual-punch")} 
                                style={{ cursor: "pointer", color: "black", display: "flex", alignItems: "center", gap: "8px", fontSize: "16px", fontWeight: 500 }}
                            >
                                <ArrowLeftOutlined /> Back
                            </span>
                            <div>
                                <Title level={2} style={{ margin: 0 }}>
                                    Bulk Manual Punch
                                </Title>
                                <Breadcrumb
                                    style={{ marginTop: 4 }}
                                    items={[
                                        { title: <HomeOutlined />, onClick: () => navigate("/") },
                                        { title: "Attendance", onClick: () => navigate("/attendance") },
                                        { title: "Manual Punch", onClick: () => navigate("/attendance/manual-punch") },
                                        { title: "Bulk" },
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
                                    options={branches.map(b => ({ label: b.name, value: b.id }))}
                                />
                            </Form.Item>
                        </Col>
                        <Col span={3}>
                            <Form.Item name="searchTerm" label="Search Employee">
                                <Input 
                                    placeholder="Emp No or Name" 
                                    prefix={<SearchOutlined />} 
                                    onPressEnter={fetchEmployees} 
                                    allowClear 
                                    style={{ height: '32px' }}
                                />
                            </Form.Item>
                        </Col>
                        <Col span={3}>
                            <Form.Item name="departmentId" label="Department">
                                <Select
                                    placeholder="Department"
                                    allowClear
                                    showSearch
                                    optionFilterProp="label"
                                    options={departments.map(d => ({ label: d.name, value: d.id }))}
                                />
                            </Form.Item>
                        </Col>
                        <Col span={3}>
                            <Form.Item name="designationId" label="Designation">
                                <Select
                                    placeholder="Designation"
                                    allowClear
                                    showSearch
                                    optionFilterProp="label"
                                    options={designations.map(d => ({ label: d.name, value: d.id }))}
                                />
                            </Form.Item>
                        </Col>
                        <Col span={3}>
                            <Form.Item name="categoryId" label="Salary Category">
                                <Select
                                    placeholder="Salary Category"
                                    allowClear
                                    showSearch
                                    optionFilterProp="label"
                                    options={categories.map(c => ({ label: c.name, value: c.id }))}
                                />
                            </Form.Item>
                        </Col>
                        <Col span={3}>
                            <Form.Item name="divisionId" label="Division">
                                <Select
                                    placeholder="Division"
                                    allowClear
                                    showSearch
                                    optionFilterProp="label"
                                    options={divisions.map(d => ({ label: d.name, value: d.id }))}
                                />
                            </Form.Item>
                        </Col>
                        <Col span={3}>
                            <Form.Item name="shiftId" label="Shift">
                                <Select
                                    placeholder="Shift"
                                    allowClear
                                    showSearch
                                    optionFilterProp="label"
                                    options={shifts.map(s => ({ label: s.name, value: s.id }))}
                                />
                            </Form.Item>
                        </Col>
                        <Col span={3}>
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
                    <Card title={<Flex align="center" gap={8}><TeamOutlined style={{ color: "#1890ff" }} /> Select Employees</Flex>}>
                        <Table
                            rowSelection={{
                                selectedRowKeys,
                                onChange: (newSelectedRowKeys) => setSelectedRowKeys(newSelectedRowKeys),
                            }}
                            columns={columns}
                            dataSource={employees}
                            rowKey="empNo"
                            size="small"
                            loading={loading}
                            pagination={{ pageSize: 10 }}
                            scroll={{ x: 'max-content', y: 400 }}
                        />
                    </Card>
                </Col>

                <Col xs={24} lg={8}>
                    <Card title="Bulk Punch Details" style={{ height: "100%" }}>
                        <Form form={form} layout="vertical" size="large">
                            <Form.Item name="punchDate" label="Date" rules={[{ required: true, message: "Select date" }]}>
                                <DatePicker style={{ width: "100%" }} disabledDate={(d) => d.isAfter(dayjs(), "day")} allowClear={false} />
                            </Form.Item>
                            <Form.Item name="punchDirection" label="Punch Type" rules={[{ required: true }]}>
                                <Select
                                    options={[
                                        { value: "IN_OUT", label: <Space><CheckCircleOutlined style={{ color: "#1890ff" }} /> Punch IN & OUT</Space> },
                                        { value: "IN", label: <Space><LoginOutlined style={{ color: "#52c41a" }} /> Punch IN</Space> },
                                        { value: "OUT", label: <Space><LogoutOutlined style={{ color: "#faad14" }} /> Punch OUT</Space> },
                                    ]}
                                />
                            </Form.Item>
                            {punchDirection === "IN_OUT" ? (
                                <Row gutter={16}>
                                    <Col span={12}>
                                        <Form.Item name="inTime" label="IN Time" rules={[{ required: true, message: "Select IN time" }]}>
                                            <TimePicker style={{ width: "100%" }} format="hh:mm A" use12Hours allowClear={false} />
                                        </Form.Item>
                                    </Col>
                                    <Col span={12}>
                                        <Form.Item name="outTime" label="OUT Time" rules={[{ required: true, message: "Select OUT time" }]}>
                                            <TimePicker style={{ width: "100%" }} format="hh:mm A" use12Hours allowClear={false} />
                                        </Form.Item>
                                    </Col>
                                </Row>
                            ) : (
                                <Form.Item name="punchTime" label="Time" rules={[{ required: true, message: "Select time" }]}>
                                    <TimePicker style={{ width: "100%" }} format="hh:mm A" use12Hours allowClear={false} />
                                </Form.Item>
                            )}
                            <Form.Item name="remarks" label="Remarks (optional)">
                                <Input.TextArea rows={2} placeholder="Reason for bulk manual entry" />
                            </Form.Item>
                            <Button
                                type="primary"
                                size="large"
                                block
                                icon={<CheckCircleOutlined />}
                                onClick={handleFormSubmit}
                                disabled={selectedRowKeys.length === 0}
                            >
                                Record Bulk Punch ({selectedRowKeys.length})
                            </Button>
                        </Form>
                    </Card>
                </Col>
            </Row>

            <Modal
                title={<Flex align="center" gap={8}><WarningOutlined style={{ color: "#faad14" }} /> Confirm Bulk Punch</Flex>}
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
                            You are about to record a manual punch for <strong>{selectedRowKeys.length}</strong> employees.
                        </Text>
                        <Alert type="info" showIcon message="This action cannot be easily undone." style={{ marginBottom: 24 }} />
                        <Flex gap={12} justify="flex-end">
                            <Button onClick={() => setConfirmVisible(false)}>Cancel</Button>
                            <Button type="primary" onClick={handleConfirm}>Yes, Record Punches</Button>
                        </Flex>
                    </div>
                )}
            </Modal>
        </div>
    );
};

export default BulkManualPunchAdmin;

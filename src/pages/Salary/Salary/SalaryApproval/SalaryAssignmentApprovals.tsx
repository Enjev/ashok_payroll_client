import React, { useEffect, useState, useMemo } from "react";
import { readLinkedContext } from "../../../../utils/linkedContext";
import {
  Breadcrumb,
  Button,
  Card,
  Col,
  Flex,
  Form,
  Input,
  Row,
  Select,
  Space,
  Table,
  Tag,
  Typography,
  Modal,
  Grid,
  Descriptions,
  Switch,
} from "antd";
import {
  HomeOutlined,
  SearchOutlined,
  ReloadOutlined,
  CheckOutlined,
  CloseOutlined,
  EyeOutlined,
  ArrowLeftOutlined,
  TableOutlined,
  AppstoreOutlined,
} from "@ant-design/icons";
import { useNavigate } from "react-router-dom";

import { usePermissions } from "../../../../hooks/usePermission";
import { superAdmin, Salary } from "../../../../services/api.services";
import toastService from "../../../../utils/toastService";
import "../ViewSalaryAssignment/SalaryAssignment.css";
import { useAutoSelectSingle } from "../../../../hooks/useAutoSelectSingle";

const { Title } = Typography;
const { useBreakpoint } = Grid;

interface SalaryAssignmentRecord {
  id: number;
  empNo: string;
  empName: string;
  department: string;
  designation: string;
  totalSalary: number;
  effectiveFromDate?: string;
  status: string | number;
  variables?: any[];
}

const SalaryAssignmentApprovals: React.FC = () => {
  const navigate = useNavigate();
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  const { hasPermission } = usePermissions();

  const [loading, setLoading] = useState(false);
  const [assignments, setAssignments] = useState<SalaryAssignmentRecord[]>([]);
  const [filteredAssignments, setFilteredAssignments] = useState<SalaryAssignmentRecord[]>([]);
  const [pagination, setPagination] = useState({ current: 1, pageSize: 10, total: 0 });
  const [viewMode, setViewMode] = useState<"table" | "card">("table");

  const [rejectModalVisible, setRejectModalVisible] = useState(false);
  const [rejectForm] = Form.useForm();
  const [selectedRecord, setSelectedRecord] = useState<SalaryAssignmentRecord | null>(null);

  const [detailsModalVisible, setDetailsModalVisible] = useState(false);
  const [detailsRecord, setDetailsRecord] = useState<SalaryAssignmentRecord | null>(null);

  const showDetailsModal = (record: SalaryAssignmentRecord) => {
    setDetailsRecord(record);
    setDetailsModalVisible(true);
  };

  // Lookup option states
  const [filterForm] = Form.useForm();
  const [departments, setDepartments] = useState<any[]>([]);
  const [designations, setDesignations] = useState<any[]>([]);
  const [divisions, setDivisions] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [genders, setGenders] = useState<any[]>([]);
  const [accommodations, setAccommodations] = useState<any[]>([]);
  const [branchOptions, setBranchOptions] = useState<any[]>([]);

  const canApprove = hasPermission("SALARY_ASSIGNMENT:APPROVE");

  // Fetch salary assignments (filtered by PENDING status)
  const fetchPendingAssignments = async (
    page = 1,
    size = pagination.pageSize
  ) => {
    setLoading(true);
    try {
      const values = filterForm.getFieldsValue();
      const response = await Salary.listAssignments({
        page: page - 1,
        size: 100,
        empNo: values.searchTerm?.trim() || undefined,
        branchId: values.branchId || undefined,
        status: "PENDING_APPROVAL",
      });

      const data = response?.data || response;
      const fetchedAssignments = Array.isArray(data?.content) ? data.content : Array.isArray(data) ? data : [];

      let transformedAssignments: SalaryAssignmentRecord[] = fetchedAssignments.map((emp: any) => ({
        id: emp.id || emp.assignmentId,
        empNo: emp.empNo || emp.employeeNo,
        empName: emp.empName || emp.employeeName || emp.name || "N/A",
        department: emp.departmentName || emp.department || "N/A",
        designation: emp.designationName || emp.designation || "N/A",
        totalSalary: emp.totalSalary || 0,
        effectiveFromDate: emp.effectiveDate || emp.effectiveFromDate || "-",
        status: emp.status || "PENDING_APPROVAL",
        variables: emp.variables || [],
      }));

      // Filter by department if selected
      if (values.departmentId) {
        const targetDeptObj = departments.find((d) => (d.lookupId || d.id) === values.departmentId);
        if (targetDeptObj) {
          const targetDeptName = (targetDeptObj.lookupValue || targetDeptObj.name).toLowerCase();
          transformedAssignments = transformedAssignments.filter(
            (r) => r.department && r.department.toLowerCase() === targetDeptName
          );
        }
      }

      // Filter by division if selected
      if (values.divisionId) {
        const divDeptNames = departments
          .filter((d) => (d.parentId || d.parentLookupId) === values.divisionId)
          .map((d) => (d.lookupValue || d.name).toLowerCase());
        if (divDeptNames.length > 0) {
          transformedAssignments = transformedAssignments.filter(
            (r) => r.department && divDeptNames.includes(r.department.toLowerCase())
          );
        }
      }

      // Filter by designation if selected
      if (values.designationId) {
        const targetDesigObj = designations.find((d) => (d.lookupId || d.id) === values.designationId);
        if (targetDesigObj) {
          const targetDesigName = (targetDesigObj.lookupValue || targetDesigObj.name).toLowerCase();
          transformedAssignments = transformedAssignments.filter(
            (r) => r.designation && r.designation.toLowerCase() === targetDesigName
          );
        }
      }

      // Filter by search text
      if (values.searchTerm && values.searchTerm.trim()) {
        const q = values.searchTerm.trim().toLowerCase();
        transformedAssignments = transformedAssignments.filter(
          (r) =>
            (r.empName && r.empName.toLowerCase().includes(q)) ||
            (r.empNo && r.empNo.toLowerCase().includes(q)) ||
            (r.department && r.department.toLowerCase().includes(q)) ||
            (r.designation && r.designation.toLowerCase().includes(q))
        );
      }

      setAssignments(transformedAssignments);
      setFilteredAssignments(transformedAssignments);
      setPagination({
        current: page,
        pageSize: size,
        total: transformedAssignments.length,
      });
    } catch (error: any) {
      const msg = error?.response?.data?.message || error?.message || "Failed to fetch pending assignments";
      toastService.error(msg);
      setAssignments([]);
      setFilteredAssignments([]);
      setPagination((prev) => ({ ...prev, total: 0 }));
    } finally {
      setLoading(false);
    }
  };

  const handleApplyFilters = () => {
    fetchPendingAssignments(1, pagination.pageSize);
  };

  const handleReset = () => {
    filterForm.resetFields();
    setTimeout(() => autoSelectSingle(), 0);
    fetchPendingAssignments(1, pagination.pageSize);
  };

  const handleApprove = (record: SalaryAssignmentRecord) => {
    Modal.confirm({
      title: "Approve Salary Assignment",
      content: `Are you sure you want to approve the salary assignment for ${record.empName} (${record.empNo})?`,
      okText: "Yes, Approve",
      onOk: async () => {
        setLoading(true);
        try {
          await Salary.approveAssignment(record.id);
          toastService.success("Salary assignment approved successfully");
          fetchPendingAssignments(pagination.current, pagination.pageSize);
        } catch (error: any) {
          const msg = error?.response?.data?.message || error?.message || "Failed to approve assignment";
          toastService.error(msg);
        } finally {
          setLoading(false);
        }
      },
    });
  };

  const showRejectModal = (record: SalaryAssignmentRecord) => {
    setSelectedRecord(record);
    rejectForm.resetFields();
    setRejectModalVisible(true);
  };

  const handleReject = async () => {
    try {
      const values = await rejectForm.validateFields();
      if (!selectedRecord) return;

      setLoading(true);
      await Salary.rejectAssignment(selectedRecord.id, values.rejectionReason);
      toastService.success("Salary assignment rejected successfully");
      setRejectModalVisible(false);
      fetchPendingAssignments(pagination.current, pagination.pageSize);
    } catch (error: any) {
      const msg = error?.response?.data?.message || error?.message || "Failed to reject assignment";
      toastService.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const loadFilters = async () => {
    try {
      const extractData = (res: any) => {
        if (!res) return [];
        if (Array.isArray(res)) return res;
        if (res.status && res.data) {
          return Array.isArray(res.data) ? res.data : (res.data.content || []);
        }
        if (res.data && Array.isArray(res.data)) return res.data;
        if (res.content && Array.isArray(res.content)) return res.content;
        return [];
      };

      const [deptRes, desigRes, branchRes, divRes, catRes, genderRes, accomRes] = await Promise.all([
        superAdmin.getCommonLookups("DEPT"),
        superAdmin.getCommonLookups("DESG"),
        superAdmin.getActiveBranches(),
        superAdmin.getCommonLookups("DIV"),
        superAdmin.getAllCategories(),
        superAdmin.getCommonLookups("GENDER"),
        superAdmin.getCommonLookups("ACCOMMODATION"),
      ]);

      setDepartments(extractData(deptRes));
      setDesignations(extractData(desigRes));
      setBranchOptions(
        extractData(branchRes).map((b: any) => ({
          label: b.branchName || b.name,
          value: b.branchId ?? b.id,
        }))
      );
      setDivisions(extractData(divRes));

      const categoriesData = extractData(catRes);
      const transformedCategories = categoriesData.map((cat: any) => ({
        ...cat,
        lookupValue: cat.categoryName || cat.name,
        lookupId: cat.categoryId || cat.id,
      }));
      setCategories(transformedCategories);

      const rawGender = extractData(genderRes);
      if (Array.isArray(rawGender) && rawGender.length > 0) {
        setGenders(rawGender);
      } else {
        setGenders([]); // lookup unavailable: show no gender filter rather than invented ids
      }

      setAccommodations(extractData(accomRes));
    } catch (_error) {
      // Silently fail - filters will be empty
    }
  };

  useEffect(() => {
    // Arriving from Payroll Process (?emp=10264): show that employee straight away.
    const linkedEmp = readLinkedContext().emp;
    if (linkedEmp) filterForm.setFieldsValue({ searchTerm: linkedEmp });
  }, [filterForm]);

  useEffect(() => {
    fetchPendingAssignments();
    loadFilters();
  }, []);

  const mapOptions = (list: any[]) =>
    list.map((item) => ({
      label: item.lookupValue || item.name,
      value: item.lookupId || item.id,
    }));

  const departmentOptions = mapOptions(departments);
  const designationOptions = mapOptions(designations);
  const divisionOptions = mapOptions(divisions);
  const salaryCategoryOptions = categories.map((cat: any) => ({
    label: cat.categoryName || cat.lookupValue || cat.name,
    value: cat.categoryId || cat.lookupId || cat.id,
  }));
  const genderOptions = genders.map(g => ({ label: g.lookupValue || g.name, value: g.lookupValue || g.name }));
  const accommodationOptions = mapOptions(accommodations);

  const columns = [
    { title: "Employee No", dataIndex: "empNo", key: "empNo", width: "10%" },
    { title: "Employee Name", dataIndex: "empName", key: "empName", width: "15%" },
    { title: "Department", dataIndex: "department", key: "department", width: "12%" },
    { title: "Designation", dataIndex: "designation", key: "designation", width: "12%" },
    {
      title: "Proposed Total",
      dataIndex: "totalSalary",
      key: "totalSalary",
      width: "12%",
      render: (amount: number) => `₹${amount?.toFixed(2) || "0.00"}`,
    },
    { title: "Effective From", dataIndex: "effectiveFromDate", key: "effectiveFromDate", width: "12%" },
    {
      title: "Status",
      dataIndex: "status",
      key: "status",
      width: "8%",
      render: (status: string | number) => <Tag color="orange">PENDING</Tag>,
    },
    {
      title: "Actions",
      key: "actions",
      width: "15%",
      render: (_: any, record: SalaryAssignmentRecord) => (
        <Space size="small">
          {canApprove && (
            <>
              <Button
                type="text"
                icon={<CheckOutlined style={{ color: '#52c41a', fontSize: '16px' }} />}
                onClick={() => handleApprove(record)}
                title="Approve"
              />
              <Button
                type="text"
                danger
                icon={<CloseOutlined style={{ fontSize: '16px' }} />}
                onClick={() => showRejectModal(record)}
                title="Reject"
              />
            </>
          )}
          <Button
            type="text"
            icon={<EyeOutlined style={{ color: '#1890ff', fontSize: '16px' }} />}
            onClick={() => showDetailsModal(record)}
            title="View Details"
          />
        </Space>
      ),
    },
  ];

  const renderCardView = (data: SalaryAssignmentRecord[]) => {
    if (data.length === 0) {
      return (
        <div style={{ textAlign: "center", padding: 48, color: "#8c8c8c" }}>
          No records found matching your filters.
        </div>
      );
    }

    return (
      <Row gutter={[16, 16]} style={{ marginTop: 8 }}>
        {data.map((record) => (
          <Col xs={24} sm={12} md={8} lg={6} key={record.id}>
            <Card
              hoverable
              size="small"
              title={<span style={{ fontWeight: 600 }}>{record.empName}</span>}
              extra={<Tag color="orange">PENDING</Tag>}
              style={{ borderRadius: 8, border: '1px solid #f0f0f0' }}
              actions={[
                ...(canApprove
                  ? [
                      <Button
                        key="approve"
                        type="text"
                        size="small"
                        icon={<CheckOutlined style={{ color: '#52c41a' }} />}
                        onClick={() => handleApprove(record)}
                        title="Approve"
                      >
                        Approve
                      </Button>,
                      <Button
                        key="reject"
                        type="text"
                        danger
                        size="small"
                        icon={<CloseOutlined />}
                        onClick={() => showRejectModal(record)}
                        title="Reject"
                      >
                        Reject
                      </Button>,
                    ]
                  : []),
                <Button
                  key="details"
                  type="text"
                  size="small"
                  icon={<EyeOutlined style={{ color: '#1890ff' }} />}
                  onClick={() => showDetailsModal(record)}
                  title="Details"
                >
                  Details
                </Button>,
              ]}
            >
              <div style={{ fontSize: "13px", lineHeight: "1.9" }}>
                <div><span style={{ color: '#8c8c8c' }}>ID:</span> <span style={{ fontWeight: 500 }}>{record.empNo}</span></div>
                <div><span style={{ color: '#8c8c8c' }}>Dept:</span> {record.department}</div>
                <div><span style={{ color: '#8c8c8c' }}>Desig:</span> {record.designation}</div>
                <div><span style={{ color: '#8c8c8c' }}>Effective:</span> {record.effectiveFromDate}</div>
                <div style={{ marginTop: 6, paddingTop: 6, borderTop: '1px dashed #f0f0f0' }}>
                  <span style={{ color: '#8c8c8c' }}>Proposed Total:</span> <Typography.Text strong>₹{record.totalSalary?.toFixed(2) || "0.00"}</Typography.Text>
                </div>
              </div>
            </Card>
          </Col>
        ))}
      </Row>
    );
  };


  // Where a filter has only one choice, pick it (no extra requests).
  const autoSelectSingle = useAutoSelectSingle(filterForm, [
    { name: "branchId", options: branchOptions },
    { name: "divisionId", options: divisionOptions },
    { name: "departmentId", options: departmentOptions },
    { name: "designationId", options: designationOptions },
    { name: "salaryCategoryId", options: salaryCategoryOptions },
    { name: "gender", options: genderOptions },
    { name: "accommodation", options: accommodationOptions },
  ]);

  return (
    <div style={{ padding: isMobile ? "16px" : "24px" }}>
      {/* ── Header ── */}
      <Row gutter={[16, 16]} align="middle" style={{ marginBottom: 24 }}>
        <Col span={24}>
          {isMobile ? (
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
                      Pending Approvals
                    </Title>
                    <Breadcrumb
                      style={{ marginTop: 4 }}
                      items={[
                        { title: <HomeOutlined />, onClick: () => navigate("/") },
                        { title: "Salary", onClick: () => navigate("/salary") },
                        { title: "Salary Assignment Approvals" },
                      ]}
                    />
                  </div>
                </Flex>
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
                  <Title level={2} style={{ margin: 0 }}>
                    Pending Approvals
                  </Title>
                  <Breadcrumb
                    style={{ marginTop: 4 }}
                    items={[
                      { title: <HomeOutlined />, onClick: () => navigate("/") },
                      { title: "Salary", onClick: () => navigate("/salary") },
                      { title: "Salary Assignment Approvals" },
                    ]}
                  />
                </div>
              </Flex>
              <Flex align="center" gap="middle">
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
              </Flex>
            </Flex>
          )}
        </Col>
      </Row>

      {/* Filters Section */}
      <Card style={{ marginBottom: 24 }} styles={{ body: { padding: "16px" } }}>
        <Form form={filterForm} layout="vertical">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '16px' }}>
              <Form.Item name="branchId" label="Branch" style={{ marginBottom: 0 }}>
                <Select placeholder="Branch" allowClear showSearch optionFilterProp="label" options={branchOptions} style={{ width: "100%" }} />
              </Form.Item>
              <Form.Item name="searchTerm" label="Search Employee" style={{ marginBottom: 0 }}>
                <Input
                  placeholder="No or Name"
                  prefix={<SearchOutlined />}
                  onPressEnter={handleApplyFilters}
                  allowClear
                  autoComplete="off"
                  style={{ width: "100%", height: "32px" }}
                />
              </Form.Item>
              <Form.Item name="divisionId" label="Division" style={{ marginBottom: 0 }}>
                <Select placeholder="Division" allowClear showSearch optionFilterProp="label" options={divisionOptions} style={{ width: "100%" }} />
              </Form.Item>
              <Form.Item name="departmentId" label="Department" style={{ marginBottom: 0 }}>
                <Select placeholder="Department" allowClear showSearch optionFilterProp="label" options={departmentOptions} style={{ width: "100%" }} />
              </Form.Item>
              <Form.Item name="designationId" label="Designation" style={{ marginBottom: 0 }}>
                <Select placeholder="Designation" allowClear showSearch optionFilterProp="label" options={designationOptions} style={{ width: "100%" }} />
              </Form.Item>
              <Form.Item name="salaryCategoryId" label="Salary Category" style={{ marginBottom: 0 }}>
                <Select placeholder="Category" allowClear showSearch optionFilterProp="label" options={salaryCategoryOptions} style={{ width: "100%" }} />
              </Form.Item>
              <Form.Item name="gender" label="Gender" style={{ marginBottom: 0 }}>
                <Select placeholder="Gender" allowClear showSearch optionFilterProp="label" options={genderOptions} style={{ width: "100%" }} />
              </Form.Item>
              <Form.Item name="accommodation" label="Accommodation" style={{ marginBottom: 0 }}>
                <Select placeholder="Accommodation" allowClear showSearch optionFilterProp="label" options={accommodationOptions} style={{ width: "100%" }} />
              </Form.Item>
              <Form.Item label={<span style={{ visibility: "hidden" }}>Apply</span>} style={{ marginBottom: 0 }}>
                <Button type="primary" onClick={handleApplyFilters} icon={<SearchOutlined />} block loading={loading}>
                  Apply
                </Button>
              </Form.Item>
              <Form.Item label={<span style={{ visibility: "hidden" }}>Reset</span>} style={{ marginBottom: 0 }}>
                <Button onClick={handleReset} icon={<ReloadOutlined />} block>
                  Reset
                </Button>
              </Form.Item>
          </div>
        </Form>
      </Card>

      <Card loading={loading}>
        {viewMode === "table" ? (
          <Table
            columns={columns}
            dataSource={filteredAssignments}
            pagination={{
              ...pagination,
              showSizeChanger: true,
              pageSizeOptions: ["10", "20", "50", "100"],
              showTotal: (total, range) => `${range[0]}-${range[1]} of ${total} pending requests`,
            }}
            rowKey={(record) => `${record.id}_${record.empNo}`}
            scroll={{ x: isMobile ? 1200 : undefined }}
            onChange={(page) => {
              setPagination({
                current: page.current ?? 1,
                pageSize: page.pageSize ?? 10,
                total: pagination.total,
              });
              fetchPendingAssignments(page.current ?? 1, page.pageSize ?? 10);
            }}
          />
        ) : (
          renderCardView(filteredAssignments)
        )}
      </Card>

      <Modal
        title="Reject Salary Assignment"
        open={rejectModalVisible}
        onOk={handleReject}
        onCancel={() => setRejectModalVisible(false)}
        confirmLoading={loading}
        okText="Reject"
        okButtonProps={{ danger: true }}
      >
        <Form form={rejectForm} layout="vertical">
          <Form.Item
            name="rejectionReason"
            label="Reason for Rejection"
            rules={[{ required: true, message: "Please enter a reason for rejection" }]}
          >
            <Input.TextArea rows={4} placeholder="E.g., Please revise the basic salary to fall within policy..." />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="Salary Assignment Details"
        open={detailsModalVisible}
        onCancel={() => setDetailsModalVisible(false)}
        footer={[
          <Button key="close" onClick={() => setDetailsModalVisible(false)}>
            Close
          </Button>
        ]}
        width={600}
      >
        {detailsRecord && (
          <div>
            <Descriptions bordered column={1} size="small" style={{ marginBottom: 16 }}>
              <Descriptions.Item label="Employee">{detailsRecord.empName} ({detailsRecord.empNo})</Descriptions.Item>
              <Descriptions.Item label="Department">{detailsRecord.department}</Descriptions.Item>
              <Descriptions.Item label="Designation">{detailsRecord.designation}</Descriptions.Item>
              <Descriptions.Item label="Effective From">{detailsRecord.effectiveFromDate}</Descriptions.Item>
              <Descriptions.Item label="Total Salary">
                <Typography.Text strong>₹{detailsRecord.totalSalary?.toFixed(2) || "0.00"}</Typography.Text>
              </Descriptions.Item>
            </Descriptions>

            <Typography.Title level={5}>Salary Breakdown</Typography.Title>
            <Table
              dataSource={detailsRecord.variables || []}
              rowKey="id"
              pagination={false}
              size="small"
              bordered
              columns={[
                {
                  title: "Component",
                  dataIndex: "variableName",
                  key: "variableName",
                },
                {
                  title: "Amount (₹)",
                  dataIndex: "amount",
                  key: "amount",
                  align: "right",
                  render: (val: number) => val?.toFixed(2) || "0.00",
                },
              ]}
              summary={(pageData) => {
                let total = 0;
                if (pageData && pageData.length > 0) {
                  pageData.forEach(({ amount }) => {
                    total += Number(amount) || 0;
                  });
                } else {
                  total = detailsRecord.totalSalary || 0;
                }
                return (
                  <Table.Summary.Row>
                    <Table.Summary.Cell index={0}>
                      <Typography.Text strong>Total Gross Salary</Typography.Text>
                    </Table.Summary.Cell>
                    <Table.Summary.Cell index={1} align="right">
                      <Typography.Text strong>₹{total.toFixed(2)}</Typography.Text>
                    </Table.Summary.Cell>
                  </Table.Summary.Row>
                );
              }}
            />
          </div>
        )}
      </Modal>
    </div>
  );
};

export default SalaryAssignmentApprovals;

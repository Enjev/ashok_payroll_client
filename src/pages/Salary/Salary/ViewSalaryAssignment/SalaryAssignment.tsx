import React, { useEffect, useState } from "react";
import { readLinkedContext } from "../../../../utils/linkedContext";
import {
  Alert,
  Breadcrumb,
  Button,
  Card,
  Col,
  Empty,
  Flex,
  Grid,
  Input,
  Modal,
  Row,
  Select,
  Space,
  Spin,
  Table,
  Tag,
  Typography,
  Form,
  Drawer,
  Switch,
} from "antd";
import dayjs from "dayjs";
import {
  DeleteOutlined,
  HomeOutlined,
  PlusOutlined,
  EditOutlined,
  EyeOutlined,
  SearchOutlined,
  ReloadOutlined,
  ArrowLeftOutlined,
  HistoryOutlined,
  TableOutlined,
  AppstoreOutlined,
} from "@ant-design/icons";
import { useNavigate } from "react-router-dom";

import { usePermissions } from "../../../../hooks/usePermission";
import { superAdmin, Salary } from "../../../../services/api.services";
import toastService from "../../../../utils/toastService";
import "./SalaryAssignment.css";
import { useAutoSelectSingle } from "../../../../hooks/useAutoSelectSingle";

const { Title, Paragraph } = Typography;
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
  variables?: VariableItem[];
}

interface VariableItem {
  id: number;
  variableId: number;
  variableName: string;
  amount: number;
}

const SalaryAssignment: React.FC = () => {
  const navigate = useNavigate();
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  const { hasPermission } = usePermissions();

  const [loading, setLoading] = useState(false);
  const [assignments, setAssignments] = useState<SalaryAssignmentRecord[]>([]);
  const [filteredAssignments, setFilteredAssignments] = useState<SalaryAssignmentRecord[]>([]);
  const [pagination, setPagination] = useState({ current: 1, pageSize: 10, total: 0 });
  const [viewMode, setViewMode] = useState<"table" | "card">("table");
  const [drawerVisible, setDrawerVisible] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState<SalaryAssignmentRecord | null>(null);

  const [filterForm] = Form.useForm();

  const [departments, setDepartments] = useState<any[]>([]);
  const [designations, setDesignations] = useState<any[]>([]);
  const [divisions, setDivisions] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [genders, setGenders] = useState<any[]>([]);
  const [accommodations, setAccommodations] = useState<any[]>([]);
  const [branchOptions, setBranchOptions] = useState<any[]>([]);

  const canCreate = hasPermission("SALARY_ASSIGNMENT:CREATE");
  const canDelete = hasPermission("SALARY_ASSIGNMENT:DELETE");
  const canEdit = hasPermission("SALARY_ASSIGNMENT:UPDATE");
  const canView = hasPermission("SALARY_ASSIGNMENT:VIEW_ALL") || hasPermission("SALARY_ASSIGNMENT:VIEW_OWN");

  // Fetch lookup data (departments, designations, etc.)
  const fetchLookups = async () => {
    try {
      const extractData = (res: any) => {
        if (res.status && res.data) {
          return Array.isArray(res.data) ? res.data : (res.data.content || []);
        }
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
          value: String(b.branchId ?? b.id ?? ""),
        }))
      );
      setDivisions(extractData(divRes));

      const categoriesData = extractData(catRes);
      const transformedCategories = categoriesData.map((cat: any) => ({
        ...cat,
        lookupValue: cat.categoryName || cat.name,
        lookupId: cat.id,
      }));
      setCategories(transformedCategories);

      setGenders(extractData(genderRes));
      setAccommodations(extractData(accomRes));
    } catch (error: any) {
      toastService.warning("Failed to load some filter options");
    }
  };

  // Fetch salary assignments
  const fetchAssignments = async (page = 1, size = 10) => {
    setLoading(true);
    try {
      const values = filterForm.getFieldsValue();

      // Call API to fetch salary assignments
      const response = await Salary.listAssignments({
        page: page - 1,
        size,
        empNo: values.searchTerm, // Using searchTerm as empNo for now
        status: undefined,
      });

      const data = response?.data || response;
      const assignments = Array.isArray(data?.content) ? data.content : Array.isArray(data) ? data : [];

      const transformedAssignments: SalaryAssignmentRecord[] = assignments.map((emp: any) => ({
        id: emp.id || emp.assignmentId,
        empNo: emp.empNo || emp.employeeNo,
        empName: emp.empName || emp.employeeName || emp.name || "N/A",
        department: emp.departmentName || emp.department || "N/A",
        designation: emp.designationName || emp.designation || "N/A",
        totalSalary: emp.totalSalary || emp.basicSalary || 0,
        effectiveFromDate: emp.effectiveDate || emp.effectiveFromDate || "-",
        status: emp.status || "ACTIVE",
        variables: emp.variables || [],
      }));

      setAssignments(transformedAssignments);
      setFilteredAssignments(transformedAssignments);
      setPagination({
        current: page,
        pageSize: size,
        total: data?.totalElements || transformedAssignments.length,
      });
    } catch (error: any) {
      const msg = error?.response?.data?.message || error?.message || "Failed to fetch salary assignments";
      toastService.error(msg);
      setAssignments([]);
      setFilteredAssignments([]);
      setPagination((prev) => ({ ...prev, total: 0 }));
    } finally {
      setLoading(false);
    }
  };

  // Handle Apply filters
  const handleApplyFilters = () => {
    fetchAssignments(1, pagination.pageSize);
  };

  const handleReset = () => {
    filterForm.resetFields();
    setTimeout(() => autoSelectSingle(), 0);
    fetchAssignments(1, pagination.pageSize);
  };

  // Handle Delete
  const handleDelete = (id: number, empNo: string) => {
    Modal.confirm({
      title: "Delete Salary Assignment",
      content: `Are you sure you want to delete the assignment for employee ${empNo}?`,
      okText: "Yes, Delete",
      okType: "danger",
      cancelText: "No",
      onOk: () => {
        setLoading(true);
        Salary.removeAssignment(id)
          .then(() => {
            toastService.success(`Assignment for ${empNo} deleted successfully`);
            fetchAssignments(pagination.current, pagination.pageSize);
          })
          .catch((error: any) => {
            const msg = error?.response?.data?.message || error?.message || "Failed to delete assignment";
            toastService.error(msg);
          })
          .finally(() => {
            setLoading(false);
          });
      },
    });
  };

  // Handle View Details
  const handleViewDetails = (record: SalaryAssignmentRecord) => {
    setSelectedRecord(record);
    setDrawerVisible(true);
  };

  useEffect(() => {
    // Arriving from Payroll Process (?emp=10264): show that employee straight away.
    const linkedEmp = readLinkedContext().emp;
    if (linkedEmp) filterForm.setFieldsValue({ searchTerm: linkedEmp });
    fetchLookups();
    fetchAssignments();
  }, []);

  const mapOptions = (list: any[]) =>
    list.map((item) => ({
      label: item.lookupValue || item.name,
      value: item.lookupId || item.id,
    }));

  const departmentOptions = mapOptions(departments);
  const designationOptions = mapOptions(designations);
  const divisionOptions = mapOptions(divisions);
  const salaryCategoryOptions = mapOptions(categories);
  const genderOptions = genders.map(g => ({ label: g.lookupValue || g.name, value: g.lookupValue || g.name }));
  const accommodationOptions = mapOptions(accommodations);

  const columns = [
    {
      title: "EMPLOYEE NO",
      dataIndex: "empNo",
      key: "empNo",
      width: "10%",
    },
    {
      title: "EMPLOYEE NAME",
      dataIndex: "empName",
      key: "empName",
      width: "15%",
    },
    {
      title: "DEPARTMENT",
      dataIndex: "department",
      key: "department",
      width: "12%",
    },
    {
      title: "DESIGNATION",
      dataIndex: "designation",
      key: "designation",
      width: "12%",
    },
    {
      title: "GROSS SALARY",
      dataIndex: "totalSalary",
      key: "totalSalary",
      width: "12%",
      render: (amount: number) => `₹${amount?.toFixed(2) || "0.00"}`,
    },
    {
      title: "EFFECTIVE FROM",
      dataIndex: "effectiveFromDate",
      key: "effectiveFromDate",
      width: "12%",
    },
    {
      title: "STATUS",
      dataIndex: "status",
      key: "status",
      width: "8%",
      render: (status: string | number) => {
        let color = "default";
        let text = String(status).toUpperCase();
        if (status === 1 || text === "ACTIVE") {
          color = "green";
          text = "ACTIVE";
        } else if (text === "PENDING" || text === "PENDING_APPROVAL") {
          color = "orange";
          text = "PENDING";
        } else if (text === "REJECTED") {
          color = "red";
        } else if (status === 0 || text === "INACTIVE") {
          color = "red";
          text = "INACTIVE";
        }
        return <Tag color={color}>{text}</Tag>;
      },
    },
    {
      title: "ACTIONS",
      key: "actions",
      width: "12%",
      render: (_: any, record: SalaryAssignmentRecord) => (
        <Space size="small">
          <Button
            type="text"
            size="small"
            icon={<EyeOutlined />}
            onClick={() => handleViewDetails(record)}
            title="View Details"
          />
          {canEdit && (record.status === "PENDING" || record.status === "PENDING_APPROVAL") && (
            <Button
              type="text"
              size="small"
              icon={<EditOutlined />}
              onClick={() => navigate(`/salary/assignment/edit/${record.id}`)}
              title="Edit Pending Request"
            />
          )}
          {canDelete && (record.status === "PENDING" || record.status === "PENDING_APPROVAL") && (
            <Button
              type="text"
              danger
              size="small"
              icon={<DeleteOutlined />}
              onClick={() => handleDelete(record.id, record.empNo)}
              title="Withdraw Request"
            />
          )}
        </Space>
      ),
    },
  ];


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
  if (!canView) {
    return (
      <div style={{ padding: 24 }}>
        <Alert
          message="Access Denied"
          description="You do not have permission to view this page."
          type="error"
          showIcon
        />
      </div>
    );
  }

  const renderCardView = (data: SalaryAssignmentRecord[]) => {
    return (
      <Row gutter={[16, 16]}>
        {data.map((record) => (
          <Col xs={24} sm={12} md={8} lg={6} key={`${record.id}_${record.empNo}`}>
            <Card
              hoverable
              size="small"
              title={
                <span style={{ fontWeight: 600 }}>{record.empName}</span>
              }
              extra={<Tag color="green">{record.status || "ACTIVE"}</Tag>}
              style={{ borderRadius: 8, border: '1px solid #f0f0f0' }}
              actions={[
                canEdit && (
                  <Button
                    key="edit"
                    type="text"
                    icon={<EditOutlined style={{ color: "#1890ff" }} />}
                    onClick={() => navigate(`/salary/assignment/edit/${record.id}`)}
                  >
                    Edit
                  </Button>
                ),
                canView && (
                  <Button
                    key="view"
                    type="text"
                    icon={<EyeOutlined />}
                    onClick={() => {
                      setSelectedRecord(record);
                      setDrawerVisible(true);
                    }}
                  >
                    View
                  </Button>
                ),
              ].filter(Boolean) as React.ReactNode[]}
            >
              <div style={{ fontSize: "13px", lineHeight: "1.9" }}>
                <div><span style={{ color: '#8c8c8c' }}>ID:</span> <span style={{ fontWeight: 500 }}>{record.empNo}</span></div>
                <div><span style={{ color: '#8c8c8c' }}>Dept:</span> {record.department || "N/A"}</div>
                <div><span style={{ color: '#8c8c8c' }}>Desig:</span> {record.designation || "N/A"}</div>
                <div style={{ marginTop: 6, paddingTop: 6, borderTop: '1px dashed #f0f0f0' }}>
                  <span style={{ color: '#8c8c8c' }}>Gross Salary: </span>
                  <span style={{ fontWeight: 600 }}>₹{record.totalSalary?.toFixed(2) || "0.00"}</span>
                </div>
              </div>
            </Card>
          </Col>
        ))}
      </Row>
    );
  };


  return (
    <div style={{ padding: 24 }}>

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
                      Salary Apply
                    </Title>
                    <Breadcrumb
                      style={{ marginTop: 4 }}
                      items={[
                        { title: <HomeOutlined />, onClick: () => navigate("/") },
                        { title: <span style={{ cursor: 'pointer' }} onClick={() => navigate("/salary")}>Salary</span> },
                        { title: "Salary Apply" },
                      ]}
                    />
                  </div>
                </Flex>
                <Flex gap="small" align="center" wrap="wrap">
                  {canCreate && (
                    <Button
                      type="primary"
                      icon={<PlusOutlined />}
                      onClick={() => navigate("/salary/assignment/add")}
                      size="small"
                    >
                      New
                    </Button>
                  )}
                  {canCreate && (
                    <Button
                      type="default"
                      icon={<PlusOutlined />}
                      onClick={() => navigate("/salary/assignment/increment")}
                      size="small"
                    >
                      Revision
                    </Button>
                  )}
                  {canView && (
                    <Button
                      type="default"
                      icon={<HistoryOutlined />}
                      onClick={() => navigate("/salary/assignment/audit")}
                      size="small"
                    >
                      Audit
                    </Button>
                  )}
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
                    Salary Apply
                  </Title>
                  <Breadcrumb
                    style={{ marginTop: 4 }}
                    items={[
                      { title: <HomeOutlined />, onClick: () => navigate("/") },
                      { title: <span style={{ cursor: 'pointer' }} onClick={() => navigate("/salary")}>Salary</span> },
                      { title: "Salary Apply" },
                    ]}
                  />
                </div>
              </Flex>
              <Space wrap>
                {canCreate && (
                  <Button
                    type="primary"
                    icon={<PlusOutlined />}
                    onClick={() => navigate("/salary/assignment/add")}
                  >
                    New Salary
                  </Button>
                )}
                {canCreate && (
                  <Button
                    type="default"
                    icon={<PlusOutlined />}
                    onClick={() => navigate("/salary/assignment/increment")}
                  >
                    Salary Revision
                  </Button>
                )}
                {canView && (
                  <Button
                    type="default"
                    icon={<HistoryOutlined />}
                    onClick={() => navigate("/salary/assignment/audit")}
                  >
                    Audit Logs
                  </Button>
                )}
                <Space style={{ marginLeft: 16 }}>
                  <TableOutlined />
                  <Switch
                    checked={viewMode === "table"}
                    onChange={(checked) => setViewMode(checked ? "table" : "card")}
                    checkedChildren="Table"
                    unCheckedChildren="Card"
                  />
                  <AppstoreOutlined />
                </Space>
              </Space>
            </Flex>
          )}
        </Col>
      </Row>

      {/* Filters Section */}
      <Card style={{ marginBottom: 24 }} styles={{ body: { padding: "24px" } }}>
        <Form form={filterForm} layout="vertical">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '16px' }}>
              <Form.Item name="branchId" label="Branch" style={{ marginBottom: 0 }}>
                <Select placeholder="Branch" allowClear showSearch optionFilterProp="label" options={branchOptions} style={{ width: "100%" }} />
              </Form.Item>
              <Form.Item name="searchTerm" label="Search Employee" style={{ marginBottom: 0 }}>
                <Input
                  placeholder="No or Name"
                  prefix={<SearchOutlined />}
                  onPressEnter={() => fetchAssignments(1, pagination.pageSize)}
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
      </Card>      {/* Content Area */}
      <Card loading={loading}>
        {filteredAssignments.length === 0 ? (
          <Empty description="No salary assignments found" />
        ) : viewMode === "table" ? (
          <Table
            columns={columns}
            dataSource={filteredAssignments}
            pagination={{
              ...pagination,
              showSizeChanger: true,
              pageSizeOptions: ["10", "20", "50", "100"],
              showTotal: (total: number, range: [number, number]) => `${range[0]}-${range[1]} of ${total} records`,
            }}
            rowKey={(record: SalaryAssignmentRecord) => `${record.id}_${record.empNo}`}
            scroll={{ x: isMobile ? 1200 : undefined }}
            onChange={(page) => {
              setPagination({
                current: page.current ?? 1,
                pageSize: page.pageSize ?? 10,
                total: pagination.total,
              });
              fetchAssignments(page.current ?? 1, page.pageSize ?? 10);
            }}
          />
        ) : (
          renderCardView(filteredAssignments)
        )}
      </Card>

      {/* Details Drawer */}
      <Drawer
        title={`Salary Details - ${selectedRecord?.empName}`}
        placement="right"
        onClose={() => setDrawerVisible(false)}
        open={drawerVisible}
        width={isMobile ? "100%" : 400}
      >
        {selectedRecord && (
          <div className="salary-assignment-drawer">
            <div className="drawer-section">
              <h4>Employee Information</h4>
              <div className="detail-item">
                <span className="detail-label">Employee No:</span>
                <span className="detail-value">{selectedRecord.empNo}</span>
              </div>
              <div className="detail-item">
                <span className="detail-label">Name:</span>
                <span className="detail-value">{selectedRecord.empName}</span>
              </div>
              <div className="detail-item">
                <span className="detail-label">Department:</span>
                <span className="detail-value">{selectedRecord.department}</span>
              </div>
              <div className="detail-item">
                <span className="detail-label">Designation:</span>
                <span className="detail-value">{selectedRecord.designation}</span>
              </div>
            </div>

            <div className="drawer-section">
              <h4>Salary Breakdown</h4>
              {/* totalSalary from API is the GROSS total (sum of all variables) */}
              {selectedRecord.variables && selectedRecord.variables.length > 0 && (
                <div className="allowance-section">
                  {selectedRecord.variables.map((variable) => (
                    <div key={variable.id} className="detail-item sub-item">
                      <span className="detail-label">{variable.variableName}:</span>
                      <span className="detail-value" style={{ color: "#52c41a" }}>
                        ₹{variable.amount?.toFixed(2)}
                      </span>
                    </div>
                  ))}
                  <div className="detail-item" style={{ marginTop: 8, paddingTop: 8, borderTop: '1px dashed #f0f0f0' }}>
                    <span className="detail-label" style={{ fontWeight: 600 }}>Gross Total:</span>
                    <span className="detail-value" style={{ fontWeight: 600, color: "#16a34a" }}>
                      ₹{selectedRecord.variables.reduce((sum, v) => sum + (Number(v.amount) || 0), 0).toFixed(2)}
                    </span>
                  </div>
                </div>
              )}
            </div>

            <div className="drawer-section">
              <h4>Summary</h4>
              <div className="detail-item">
                <span className="detail-label">Effective From:</span>
                <span className="detail-value">{selectedRecord.effectiveFromDate}</span>
              </div>
              <div className="detail-item">
                <span className="detail-label">Status:</span>
                {(() => {
                  let color = "default";
                  let text = String(selectedRecord.status).toUpperCase();
                  if (selectedRecord.status === 1 || text === "ACTIVE") {
                    color = "green";
                    text = "ACTIVE";
                  } else if (text === "PENDING" || text === "PENDING_APPROVAL") {
                    color = "orange";
                    text = "PENDING";
                  } else if (text === "REJECTED") {
                    color = "red";
                  } else if (selectedRecord.status === 0 || text === "INACTIVE") {
                    color = "red";
                    text = "INACTIVE";
                  }
                  return <Tag color={color}>{text}</Tag>;
                })()}
              </div>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
};

export default SalaryAssignment;

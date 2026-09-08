import React, { useEffect, useState } from "react";
import {
  Alert,
  Breadcrumb,
  Button,
  Card,
  Col,
  DatePicker,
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
} from "antd";
import dayjs from "dayjs";
import { ArrowLeftOutlined, DeleteOutlined, HomeOutlined, PlusOutlined, EditOutlined, EyeOutlined, SearchOutlined, ReloadOutlined } from "@ant-design/icons";
import { useNavigate } from "react-router-dom";

import { usePermissions } from "../../../hooks/usePermission";
import { superAdmin, Salary } from "../../../services/api.services";
import toastService from "../../../utils/toastService";
import "../Salary/ViewSalaryAssignment/SalaryAssignment.css";
import "./AllowanceAndDeduction.css";

const { Title, Paragraph } = Typography;
const { useBreakpoint } = Grid;

interface EmployeeAssignment {
  id: number;
  empNo: string;
  empName: string;
  department: string;
  variableId?: number;
  variableName: string;
  variableType: string;
  amount: number;
  effectiveFromDate?: string;
  payMonth?: string;
  status: string | number;
}

const AllowanceAndDeduction: React.FC = () => {
  const navigate = useNavigate();
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  const { hasPermission } = usePermissions();

  const [loading, setLoading] = useState(false);
  const [assignments, setAssignments] = useState<EmployeeAssignment[]>([]);
  const [filteredAssignments, setFilteredAssignments] = useState<EmployeeAssignment[]>([]);
  const [pagination, setPagination] = useState({ current: 1, pageSize: 10, total: 0 });
  const [allVariables, setAllVariables] = useState<any[]>([]);

  const [filterForm] = Form.useForm();
  const selectedVariableType = Form.useWatch("variableType", filterForm);
  const [departments, setDepartments] = useState<any[]>([]);
  const [designations, setDesignations] = useState<any[]>([]);
  const [divisions, setDivisions] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [genders, setGenders] = useState<any[]>([]);
  const [accommodations, setAccommodations] = useState<any[]>([]);
  const [branchOptions, setBranchOptions] = useState<any[]>([]);
  const [variableTypes, setVariableTypes] = useState<any[]>([]);
  const [variableNames, setVariableNames] = useState<any[]>([]);

  const canCreate = hasPermission("ALLOWANCE_DEDUCTION:CREATE");
  const canDelete = hasPermission("ALLOWANCE_DEDUCTION:DELETE");
  const canView = hasPermission("ALLOWANCE_DEDUCTION:VIEW_ALL");

  const fetchLookups = async () => {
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
      setBranchOptions(extractData(branchRes).map((b: any) => ({
        label: b.branchName || b.name,
        value: String(b.branchId ?? b.id ?? "")
      })));
      setDivisions(extractData(divRes));
      setCategories(extractData(catRes).map((cat: any) => ({
        ...cat,
        lookupValue: cat.categoryName || cat.name,
        lookupId: cat.id || cat.categoryId,
      })));
      setGenders(extractData(genderRes));
      setAccommodations(extractData(accomRes));
    } catch (error: any) {
      toastService.warning("Failed to load some filter options");
    }
  };

  const fetchAssignments = async (page = 1, size = 10) => {
    setLoading(true);
    try {
      // First, fetch all variables to create a mapping
      const variablesResp = await superAdmin.searchVariables("", 0, 1000);
      let fetchedVariables: any[] = [];
      if (variablesResp?.status && variablesResp.data) {
        fetchedVariables = variablesResp.data.content || [];
      }
      setAllVariables(fetchedVariables);

      // Create a map of variable ID to variable name and extract unique names
      const variableMap = new Map<number, string>();
      fetchedVariables.forEach((v: any) => {
        variableMap.set(v.id, v.variableName);
      });

      const typeMap = new Map<number, string>();
      fetchedVariables.forEach((v: any) => {
        if (v.type !== 0 && !typeMap.has(v.type)) {
          const typeDescription = (() => {
            switch (v.type) {
              case 1: return "Incentive";
              case 2: return "Deduction";
              default: return "Unknown";
            }
          })();
          typeMap.set(v.type, typeDescription);
        }
      });
      setVariableTypes(Array.from(typeMap.values()).map((type: string) => ({
        name: type,
        id: type,
        lookupValue: type
      })));

      const values = filterForm.getFieldsValue();

      // Use the correct GET /api/v1/salary/allowance-deduction/assignments endpoint
      const response = await Salary.getAllAssignments({
        page: page - 1,
        size,
        searchTerm: values.searchTerm,
        departmentId: values.departmentId,
        designationId: values.designationId,
        branchId: values.branchId,
        divisionId: values.divisionId,
        categoryId: values.salaryCategoryId,
        gender: values.gender,
        variableType: values.variableType,
        variableName: values.variableName,
        accommodation: values.accommodation,
        payMonth: values.payMonth?.format("YYYY-MM"),
      });

      const data = response?.data || response;
      const batches = Array.isArray(data?.content) ? data.content : Array.isArray(data) ? data : [];

      // Transform the data assuming the API now returns employee-level assignment records
      const transformedEmployees: EmployeeAssignment[] = batches.map((emp: any) => ({
        id: emp.assignmentId || emp.id,
        empNo: emp.empNo || emp.employeeNo,
        empName: emp.empName || emp.employeeName || emp.name,
        department: emp.department || emp.departmentName || "N/A",
        variableType: emp.variableType === "INCENTIVE" ? "Incentive" :
          emp.variableType === "DEDUCTION" ? "Deduction" : emp.variableType || "Salary",
        variableName: variableMap.get(emp.variableId) || (isNaN(Number(emp.variableName)) ? emp.variableName : variableMap.get(Number(emp.variableName))) || emp.variableName || "Unknown",
        amount: emp.amount,
        effectiveFromDate: emp.effectiveFromDate || emp.effectiveDate || "-",
        payMonth: emp.payMonth || "-",
        status: emp.status || "ACTIVE",
      }));

      setAssignments(transformedEmployees);
      setFilteredAssignments(transformedEmployees);
      setPagination({
        current: page,
        pageSize: size,
        total: data?.totalElements || transformedEmployees.length,
      });
    } catch (error: any) {
      const msg = typeof error === "string" ? error : error?.message || "Failed to fetch assignment batches";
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
    fetchAssignments(1, pagination.pageSize);
  };

  useEffect(() => {
    fetchLookups();
    fetchAssignments();
  }, []);

  const variableTypeOptions = variableTypes.map((v) => ({
    label: v.lookupValue || v.name,
    value: v.lookupValue || v.name, // using string value for backend query
  }));

  const variableNameOptions = React.useMemo(() => {
    let filtered = allVariables;
    if (selectedVariableType) {
      const typeMap: { [key: string]: number } = {
        "Salary": 0,
        "Incentive": 1,
        "Deduction": 2,
      };
      const typeNumber = typeMap[selectedVariableType];
      filtered = allVariables.filter((v) => v.type === typeNumber);
    }

    const uniqueMap = new Map<string, string>();
    filtered.forEach(v => {
      if (!uniqueMap.has(v.variableName)) {
        uniqueMap.set(v.variableName, v.variableName);
      }
    });

    return Array.from(uniqueMap.entries()).map(([name]) => ({
      label: name,
      value: name,
    })).sort((a: any, b: any) => a.label.localeCompare(b.label));
  }, [allVariables, selectedVariableType]);

  const mapOptions = (list: any[]) => list.map(item => ({
    label: item.lookupValue || item.name,
    value: item.lookupId || item.id,
  }));

  const departmentOptions = mapOptions(departments);
  const designationOptions = mapOptions(designations);
  const divisionOptions = mapOptions(divisions);
  const salaryCategoryOptions = mapOptions(categories);
  const genderOptions = mapOptions(genders);
  const accommodationOptions = mapOptions(accommodations);

  const handleDeleteEmployee = (assignmentId: number, empNo: string) => {
    Modal.confirm({
      title: "Remove Employee Assignment",
      content: `Are you sure you want to remove employee ${empNo} from this assignment?`,
      okText: "Yes, Remove",
      okType: "danger",
      cancelText: "No",
      onOk: () => {
        setLoading(true);
        Salary.removeEmployeeFromAssignment(assignmentId, empNo)
          .then(() => {
            toastService.success(`Employee ${empNo} removed successfully`);
            fetchAssignments(pagination.current, pagination.pageSize);
          })
          .catch((error: any) => {
            const msg = typeof error === "string" ? error : error?.message || "Failed to remove employee";
            toastService.error(msg);
          })
          .finally(() => {
            setLoading(false);
          });
      },
    });
  };

  const columns = [
    {
      title: "EMPLOYEE NO",
      dataIndex: "empNo",
      key: "empNo",
      width: "12%",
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
      width: "15%",
    },
    {
      title: "VARIABLE TYPE",
      dataIndex: "variableType",
      key: "variableType",
      width: "12%",
      render: (type: string) => (
        <span style={{ color: "#666", fontWeight: 500 }}>{type?.toUpperCase()}</span>
      ),
    },
    {
      title: "VARIABLE NAME",
      dataIndex: "variableName",
      key: "variableName",
      width: "15%",
      render: (name: any, record: any) => {
        if (name && isNaN(Number(name))) return name;
        const v = allVariables.find((item: any) => item.id === Number(name) || item.id === record.variableId);
        return v?.variableName || name || "-";
      },
    },
    {
      title: "AMOUNT",
      dataIndex: "amount",
      key: "amount",
      width: "10%",
      render: (amount: number) => `₹${amount?.toFixed(2) || "0.00"}`,
    },
    {
      title: "PAY MONTH",
      dataIndex: "payMonth",
      key: "payMonth",
      width: "15%",
    },
    {
      title: "STATUS",
      dataIndex: "status",
      key: "status",
      width: "10%",
      render: (status: string | number) => (
        <span style={{ color: "#666", fontWeight: 500 }}>
          {status === 1 || status === "ACTIVE" ? "ACTIVE" : "INACTIVE"}
        </span>
      ),
    },
    {
      title: "ACTIONS",
      key: "actions",
      width: "8%",
      render: (_: any, record: EmployeeAssignment) => (
        canDelete ? (
          <Button
            type="text"
            danger
            size="small"
            icon={<DeleteOutlined />}
            onClick={() => handleDeleteEmployee(record.id, record.empNo)}
            title="Delete"
          />
        ) : null
      ),
    },
  ];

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

  return (
    <div style={{ padding: 24 }}>
      <Row gutter={[16, 16]} align="middle" style={{ marginBottom: 24 }}>
        <Col span={24}>
          {isMobile ? (
            <Flex vertical gap="middle">
              <Flex justify="space-between" align="center" wrap="wrap" gap="small">
                <span 
                  onClick={() => navigate(-1)} 
                  className="shift-back-link"
                >
                  <ArrowLeftOutlined /> Back
                </span>
                {canCreate && (
                  <Button
                    type="primary"
                    icon={<PlusOutlined />}
                    onClick={() => navigate("/salary/allowance-deduction/add-assign")}
                    size="small"
                  >
                    New Assignment
                  </Button>
                )}
              </Flex>
              <div>
                                <Title level={3} style={{ margin: 0 }}>
                  Allowance and Deductions List
                </Title>
                <Breadcrumb
                  style={{ marginTop: 4 }}
                  items={[
                    { title: <HomeOutlined />, onClick: () => navigate("/") },
                    { title: "Salary", onClick: () => navigate("/salary") },
                    { title: "Allowance & Deductions" },
                  ]}
                />
              </div>
            </Flex>
          ) : (
            <Flex justify="space-between" align="center" wrap="wrap" gap="middle">
              <Flex align="center" gap="large">
                <span 
                  onClick={() => navigate(-1)} 
                  className="shift-back-link-desktop"
                >
                  <ArrowLeftOutlined /> Back
                </span>
                <div>
                  <Title level={2} style={{ margin: 0 }}>
                    Allowance and Deductions List
                  </Title>
                  <Breadcrumb
                    style={{ marginTop: 4 }}
                    items={[
                      { title: <HomeOutlined />, onClick: () => navigate("/") },
                      { title: "Salary", onClick: () => navigate("/salary") },
                      { title: "Allowance & Deductions" },
                    ]}
                  />
                </div>
              </Flex>
              <Space>
                {canCreate && (
                  <Button
                    type="primary"
                    icon={<PlusOutlined />}
                    onClick={() => navigate("/salary/allowance-deduction/add-assign")}
                  >
                    New Assignment
                  </Button>
                )}
              </Space>
            </Flex>
          )}
        </Col>
      </Row>

      {/* Filters Section */}
      <Card style={{ marginBottom: 24 }} styles={{ body: { padding: "16px" } }}>
        <Form form={filterForm} layout="vertical">
          <Row gutter={[16, 16]}>
            {/* Row 1 */}
            <Col xs={24} sm={12} md={8} lg={6}>
              <Form.Item name="branchId" label="Branch" style={{ marginBottom: 0 }}>
                <Select
                  placeholder="Branch"
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  options={branchOptions}
                  style={{ width: "100%", height: "38px" }}
                />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12} md={8} lg={6}>
              <Form.Item name="divisionId" label="Division" style={{ marginBottom: 0 }}>
                <Select
                  placeholder="Division"
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  options={divisionOptions}
                  style={{ width: "100%", height: "38px" }}
                />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12} md={8} lg={6}>
              <Form.Item name="salaryCategoryId" label="Salary Category" style={{ marginBottom: 0 }}>
                <Select
                  placeholder="Category"
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  options={salaryCategoryOptions}
                  style={{ width: "100%", height: "38px" }}
                />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12} md={8} lg={6}>
              <Form.Item name="gender" label="Gender" style={{ marginBottom: 0 }}>
                <Select
                  placeholder="Gender"
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  options={genderOptions}
                  style={{ width: "100%", height: "38px" }}
                />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12} md={8} lg={6}>
              <Form.Item name="accommodation" label="Accommodation" style={{ marginBottom: 0 }}>
                <Select
                  placeholder="Accommodation"
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  options={accommodationOptions}
                  style={{ width: "100%", height: "38px" }}
                />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12} md={8} lg={6}>
              <Form.Item name="variableType" label="Variable Type" style={{ marginBottom: 0 }}>
                <Select
                  placeholder="Variable Type"
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  options={variableTypeOptions}
                  style={{ width: "100%", height: "38px" }}
                  onChange={() => filterForm.setFieldValue("variableName", undefined)}
                />
              </Form.Item>
            </Col>

            {/* Row 2 */}
            <Col xs={24} sm={12} md={8} lg={6}>
              <Form.Item name="variableName" label="Variable Name" style={{ marginBottom: 0 }}>
                <Select
                  placeholder="Variable Name"
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  options={variableNameOptions}
                  style={{ width: "100%", height: "38px" }}
                />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12} md={8} lg={6}>
              <Form.Item name="departmentId" label="Department" style={{ marginBottom: 0 }}>
                <Select
                  placeholder="Department"
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  options={departmentOptions}
                  style={{ width: "100%", height: "38px" }}
                />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12} md={8} lg={6}>
              <Form.Item name="payMonth" label="Pay Month" style={{ marginBottom: 0 }}>
                <DatePicker
                  picker="month"
                  style={{ width: "100%", height: "38px" }}
                  format="YYYY-MM"
                  allowClear
                />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12} md={8} lg={6}>
              <Form.Item name="designationId" label="Designation" style={{ marginBottom: 0 }}>
                <Select
                  placeholder="Designation"
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  options={designationOptions}
                  style={{ width: "100%", height: "38px" }}
                />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12} md={8} lg={6}>
              <Form.Item name="searchTerm" label="Search Employee" style={{ marginBottom: 0 }}>
                <Input
                  placeholder="No or Name"
                  prefix={<SearchOutlined />}
                  onPressEnter={() => fetchAssignments(1, pagination.pageSize)}
                  style={{ width: "100%", height: "38px" }}
                />
              </Form.Item>
            </Col>
            <Col xs={12} sm={6} md={4} lg={3}>
              <Form.Item label={<span style={{ visibility: "hidden" }}>Apply</span>} style={{ marginBottom: 0 }}>
                <Button
                  type="primary"
                  onClick={handleApplyFilters}
                  icon={<SearchOutlined />}
                  block
                  loading={loading}
                  style={{ height: "38px" }}
                  title="Apply"
                >
                  {screens.xl ? "Apply" : null}
                </Button>
              </Form.Item>
            </Col>
            <Col xs={12} sm={6} md={4} lg={3}>
              <Form.Item label={<span style={{ visibility: "hidden" }}>Reset</span>} style={{ marginBottom: 0 }}>
                <Button
                  onClick={handleReset}
                  icon={<ReloadOutlined />}
                  block
                  style={{ height: "38px" }}
                  title="Reset"
                >
                  {screens.xl ? "Reset" : null}
                </Button>
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Card>

      <Card loading={loading}>
        {filteredAssignments.length === 0 ? (
          <Empty description="No assignment batches found" />
        ) : (
          <Table
            columns={columns}
            dataSource={filteredAssignments}
            pagination={{
              ...pagination,
              showSizeChanger: true,
              pageSizeOptions: ["10", "20", "50", "100"],
              showTotal: (total: number, range: [number, number]) =>
                `${range[0]}-${range[1]} of ${total} records`,
            }}
            rowKey={(record: EmployeeAssignment) => `${record.id}_${record.empNo}`}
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
        )}
      </Card>
    </div>
  );
};

export default AllowanceAndDeduction;

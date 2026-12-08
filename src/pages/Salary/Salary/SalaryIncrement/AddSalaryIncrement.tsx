import React, { useEffect, useState } from "react";
import {
  Alert,
  Breadcrumb,
  Button,
  Card,
  Col,
  DatePicker,
  Flex,
  Form,
  Grid,
  Input,
  Row,
  Select,
  Space,
  Table,
  Typography,
  Tooltip,
  Switch,
} from "antd";
import {
  HomeOutlined,
  SearchOutlined,
  ArrowLeftOutlined,
  ReloadOutlined,
  WarningOutlined,
  PlusOutlined,
  UnorderedListOutlined,
} from "@ant-design/icons";
import { useNavigate, useLocation } from "react-router-dom";
import dayjs from "dayjs";

import { usePermissions } from "../../../../hooks/usePermission";
import { superAdmin, Salary } from "../../../../services/api.services";
import toastService from "../../../../utils/toastService";
import "../ViewSalaryAssignment/SalaryAssignment.css";
import { useAutoSelectSingle } from "../../../../hooks/useAutoSelectSingle";

const { Title } = Typography;
const { useBreakpoint } = Grid;

interface Employee {
  empNo: string;
  empName: string;
  department: string;
  currentBaseSalary?: number;
  incrementAmount?: number;
  newBaseSalary?: number;
  reportingTo?: string;
  [key: string]: any;
}

interface LookupItem {
  id?: number | string;
  lookupId?: number | string;
  name?: string;
  lookupValue?: string;
  branchId?: number | string;
  branchName?: string;
}

const AddSalaryIncrement: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  const { hasPermission } = usePermissions();

  // State passed from Promotion page when WITH_SALARY is selected
  const promotionState = location.state as {
    fromPromotion?: boolean;
    employeeNo?: string;
    employeeName?: string;
    newSalaryCategoryId?: number;
    effectiveDate?: string;
    branchId?: number | string;
  } | null;

  const [loading, setLoading] = useState(false);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [selectedEmployees, setSelectedEmployees] = useState<React.Key[]>([]);
  const [isPercentageMode, setIsPercentageMode] = useState<boolean>(true);
  const [filterForm] = Form.useForm();

  // Watch fields
  const currentCategoryId = Form.useWatch("currentCategoryId", filterForm);
  const effectiveDate = Form.useWatch("effectiveDate", filterForm);

  const branchId = Form.useWatch("branchId", filterForm);
  const departmentId = Form.useWatch("departmentId", filterForm);
  const designationId = Form.useWatch("designationId", filterForm);
  const divisionId = Form.useWatch("divisionId", filterForm);

  const gender = Form.useWatch("gender", filterForm);
  const accommodation = Form.useWatch("accommodation", filterForm);
  const searchTerm = Form.useWatch("searchTerm", filterForm);

  const hasAnyEmployeeFilterSelected = !!(
    branchId ||
    departmentId ||
    designationId ||
    divisionId ||
    currentCategoryId ||
    gender ||
    accommodation ||
    searchTerm
  );

  const [pagination, setPagination] = useState({ current: 1, pageSize: 10, total: 0 });
  const [departments, setDepartments] = useState<LookupItem[]>([]);
  const [designations, setDesignations] = useState<LookupItem[]>([]);
  const [branches, setBranches] = useState<LookupItem[]>([]);
  const [divisions, setDivisions] = useState<LookupItem[]>([]);
  const [categories, setCategories] = useState<LookupItem[]>([]);
  const [genders, setGenders] = useState<LookupItem[]>([]);
  const [accommodations, setAccommodations] = useState<LookupItem[]>([]);

  const [submitting, setSubmitting] = useState(false);
  const [appliedFilters, setAppliedFilters] = useState<any>(null);

  const [categoryVariables, setCategoryVariables] = useState<any[]>([]);
  useEffect(() => {
    fetchLookups();
  }, []);

  useEffect(() => {
    if (promotionState?.fromPromotion && categories.length > 0 && branches.length > 0) {
      filterForm.setFieldsValue({
        currentCategoryId: promotionState.newSalaryCategoryId,
        effectiveDate: promotionState.effectiveDate ? dayjs(promotionState.effectiveDate) : undefined,
        searchTerm: promotionState.employeeNo || "",
        branchId: promotionState.branchId,
      });
      // Call immediately — fetchEmployees reads directly from form values, no render cycle needed
      fetchEmployees(1, 10);
    }
  }, [categories, branches]);

  useEffect(() => {
    if (currentCategoryId) {
      fetchCategoryDetails(currentCategoryId);
    } else {
      setCategoryVariables([]);
    }
    // Clear and recalculate if category changes after fetch
    if (employees.length > 0) {
      setEmployees([]);
      setSelectedEmployees([]);
    }
  }, [currentCategoryId]);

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
      setBranches(extractData(branchRes));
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
      toastService.error(error?.message || "Failed to load filter options");
    }
  };

  const fetchCategoryDetails = async (categoryId: number | string) => {
    try {
      const response = await superAdmin.getCategoryWithVariables(Number(categoryId));
      const categoryData = response?.data || response;
      if (categoryData && categoryData.variables) {
        setCategoryVariables(categoryData.variables);
      } else {
        setCategoryVariables([]);
      }
    } catch (error: any) {
      toastService.error("Failed to load category variables");
      setCategoryVariables([]);
    }
  };

  const calculateVariableAmounts = (baseSal: number): Record<string, number> => {
    const calculations: Record<string, number> = {};

    categoryVariables.forEach((variable: any) => {
      let amount = 0;
      const variableId = variable.variableId || variable.id;

      if (baseSal && baseSal > 0) {
        const value = parseFloat(variable.value || 0);
        const valueType = variable.valueType || "PERCENTAGE";
        amount = valueType === "FIXED" ? value : (baseSal * value) / 100;
      }

      calculations[`calc_${variableId}`] = Math.round(amount * 100) / 100;
    });
    return calculations;
  };

  const handleIncrementChange = (empNo: string, incrementStr: string) => {
    const incAmt = parseFloat(incrementStr) || 0;

    setEmployees((prev) =>
      prev.map((emp) => {
        if (emp.empNo === empNo && !emp.gradeDriven) {
          const newBase = (emp.currentBaseSalary || 0) + incAmt;
          let updates: any = { incrementAmount: incAmt, newBaseSalary: newBase };
          if (isPercentageMode) {
            const calculations = calculateVariableAmounts(newBase);
            updates = { ...updates, ...calculations };
          }
          return {
            ...emp,
            ...updates,
          };
        }
        return emp;
      })
    );
  };

  const handleVariableChange = (empNo: string, variableId: string, newValue: string) => {
    const valueNum = parseFloat(newValue) || 0;
    setEmployees((prevEmployees) =>
      prevEmployees.map((emp) => {
        if (emp.empNo === empNo) {
          return {
            ...emp,
            [`calc_${variableId}`]: valueNum,
          };
        }
        return emp;
      })
    );
  };

  useEffect(() => {
    if (isPercentageMode && employees.length > 0) {
      setEmployees((prevEmployees) =>
        prevEmployees.map((emp) => {
          if (emp.newBaseSalary && emp.newBaseSalary > 0) {
            const calculations = calculateVariableAmounts(emp.newBaseSalary);
            return {
              ...emp,
              ...calculations,
            };
          }
          return emp;
        })
      );
    }
  }, [isPercentageMode, categoryVariables]);

  const fetchEmployees = async (page = 1, pageSize = 10) => {
    const activeCategoryId = filterForm.getFieldValue("currentCategoryId");
    const activeEffectiveDate = filterForm.getFieldValue("effectiveDate");
    const activeSearchTerm = filterForm.getFieldValue("searchTerm");
    const activeBranch = filterForm.getFieldValue("branchId");
    const activeDept = filterForm.getFieldValue("departmentId");
    const activeDesig = filterForm.getFieldValue("designationId");
    const activeDiv = filterForm.getFieldValue("divisionId");
    const activeGender = filterForm.getFieldValue("gender");
    const activeAccom = filterForm.getFieldValue("accommodation");

    if (!activeCategoryId) {
      toastService.error("Please select a Current Category before fetching employees.");
      return;
    }
    if (!activeEffectiveDate) {
      toastService.error("Please select an Effective Date before fetching employees.");
      return;
    }
    if (!activeBranch) {
      toastService.error("Please select a Branch before fetching employees.");
      return;
    }

    setLoading(true);
    try {
      const values = filterForm.getFieldsValue();
      const response = await superAdmin.getAllEmployees({
        gridProperties: { pageNumber: page, pageSize },
        search: { searchTerm: values.searchTerm || "" },
        departmentId: values.departmentId,
        designationId: values.designationId,
        branchId: values.branchId,
        divisionId: values.divisionId,
        categoryId: values.currentCategoryId,
        gender: values.gender,
        accommodationId: values.accommodation,
        assignedSalaryOnly: true,
      });

      if (response.status && response.data) {
        const dataContent = response.data.content || [];
        if (dataContent.length === 0) {
          toastService.info("No employees found matching your filters.");
          setEmployees([]);
        } else {
          // Fetch current assignments to get current basic salary
          const employeesWithSalaries = await Promise.all(
            dataContent.map(async (emp: any) => {
              let currentBaseSalary = 0;
              try {
                const assRes = await Salary.getCurrentAssignment(emp.empNo);
                if (assRes && assRes.data) {
                  currentBaseSalary = assRes.data.totalSalary || 0;
                }
              } catch (e) {
                // Ignore if no current assignment
              }

              // Worker: the new rate comes from the approved grade promotion (grade assignment
              // total), never from typing. Increment = approved rate - current assigned salary.
              const categoryName = String(
                categories.find((c) => String(c.lookupId) === String(activeCategoryId))?.lookupValue || ""
              );
              const gradeSalary = Number(emp.gradeSalary) || 0;
              const gradeDriven = /worker/i.test(categoryName) && gradeSalary > 0;
              const gradeIncrement = gradeDriven
                ? Math.max(0, Math.round((gradeSalary - currentBaseSalary) * 100) / 100)
                : 0;

              const result: any = {
                ...emp,
                currentBaseSalary,
                gradeDriven,
                incrementAmount: gradeIncrement,
                newBaseSalary: currentBaseSalary + gradeIncrement,
              };

              // Initialize calc fields
              categoryVariables.forEach((variable: any) => {
                const variableId = variable.variableId || variable.id;
                result[`calc_${variableId}`] = 0;
              });

              // Recalculate based on the new base (equals current when there is no increment)
              const calcs = calculateVariableAmounts(result.newBaseSalary);

              return { ...result, ...calcs };
            })
          );

          setEmployees(employeesWithSalaries);
        }

        setAppliedFilters(values);
        setPagination({
          current: (response.data.currentPage || 0) + 1,
          pageSize: response.data.pageSize || pageSize,
          total: response.data.totalElements || 0,
        });
      } else {
        setEmployees([]);
        toastService.info("No employees found matching your filters.");
      }
      setSelectedEmployees([]);
    } catch (error: any) {
      toastService.error(error?.message || "Failed to fetch employees");
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    filterForm.resetFields();
    setTimeout(() => autoSelectSingle(), 0);
    setEmployees([]);
    setAppliedFilters(null);
    setSelectedEmployees([]);
    setPagination({ current: 1, pageSize: 10, total: 0 });
  };

  const handleSave = async () => {
    if (selectedEmployees.length === 0) {
      toastService.warning("Please select at least one employee");
      return;
    }

    setSubmitting(true);
    try {
      const createPromises = selectedEmployees.map(empNo => {
        const employee = employees.find(emp => emp.empNo === empNo);

        if (!employee || !employee.newBaseSalary || employee.newBaseSalary <= 0) {
          throw new Error(`Employee ${empNo} does not have a valid new base salary`);
        }

        const payload = {
          empNo: String(empNo),
          categoryId: Number(currentCategoryId),
          effectiveDate: effectiveDate.format("YYYY-MM-DD"),
          basicSalary: employee.newBaseSalary,
          incrementAmount: employee.incrementAmount,
          isPercentageMode: isPercentageMode,
          // Always include variableAssignments array to satisfy backend @NotNull, and filter out zero values
          variableAssignments: categoryVariables
            .map((variable: any) => {
              const variableId = variable.variableId || variable.id;
              return {
                variableId: variableId,
                variableName: variable.variableName || variable.name,
                calculatedAmount: employee[`calc_${variableId}`] || 0,
              };
            })
            .filter((v: any) => v.calculatedAmount > 0),
        };
        return Salary.createAssignment(payload);
      });

      await Promise.all(createPromises);
      toastService.success("Salary increments submitted for approval.");
      handleReset();
      navigate("/salary/assignment");
    } catch (error: any) {
      const msg = error?.response?.data?.message || error?.message || "Failed to submit increments";
      toastService.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const mapOptions = (list: LookupItem[]) =>
    list.map((item) => ({
      label: item.lookupValue || item.branchName || item.name,
      value: item.lookupId || item.branchId || item.id,
    }));

  const departmentOptions = mapOptions(departments);
  const designationOptions = mapOptions(designations);
  const branchOptions = mapOptions(branches);
  const divisionOptions = mapOptions(divisions);
  const categoryOptions = mapOptions(categories);
  const genderOptions = genders.map((g) => ({
    label: g.lookupValue || g.name,
    value: g.lookupValue || g.name,
  }));
  const accommodationOptions = mapOptions(accommodations);

  const employeeTableColumns = React.useMemo(() => {
    const baseColumns = [
      {
        title: "EMPLOYEE NO",
        dataIndex: "empNo",
        key: "empNo",
        width: 130,
        fixed: "left" as const,
        render: (text: string) => <span style={{ fontWeight: 500 }}>{text}</span>,
      },
      {
        title: "EMPLOYEE NAME",
        dataIndex: "empName",
        key: "empName",
        width: 190,
        fixed: "left" as const,
        render: (text: string, record: Employee) => (
          <Flex align="center" gap="small">
            <span style={{ fontWeight: 500 }}>{text}</span>
            {!record.reportingTo && (
              <Tooltip title="Cannot assign increment: Employee has no reporting manager assigned">
                <WarningOutlined style={{ color: "#faad14" }} />
              </Tooltip>
            )}
          </Flex>
        ),
      },
      {
        title: "DEPARTMENT",
        dataIndex: "department",
        key: "department",
        width: 150,
      },
      {
        title: "CURRENT SALARY",
        dataIndex: "currentBaseSalary",
        key: "currentBaseSalary",
        width: 140,
        render: (val: number) => (val > 0 ? `₹${val.toFixed(2)}` : "-"),
      },
      {
        title: "INCREMENT",
        dataIndex: "incrementAmount",
        key: "incrementAmount",
        width: 150,
        render: (incAmt: number, record: Employee) => (
          <Input
            type="number"
            value={incAmt === 0 ? "" : incAmt}
            onChange={(e) => handleIncrementChange(record.empNo, e.target.value)}
            placeholder="0.00"
            min={0}
            step={0.01}
            style={{ width: "100%" }}
            disabled={!record.reportingTo || !!record.gradeDriven}
            readOnly={!!record.gradeDriven}
            title={record.gradeDriven ? "Worker increment comes from the approved promotion grade" : undefined}
          />
        ),
      },
      {
        title: "NEW SALARY",
        dataIndex: "newBaseSalary",
        key: "newBaseSalary",
        width: 140,
        render: (val: number) => (
          <Typography.Text type="success" strong>
            ₹{(val || 0).toFixed(2)}
          </Typography.Text>
        ),
      },
    ];

    const variableColumns = categoryVariables.map((variable: any) => {
      const variableId = variable.variableId || variable.id;
      return {
        title: (variable.variableName || variable.name || "").toUpperCase(),
        dataIndex: `calc_${variableId}`,
        key: `calc_${variableId}`,
        width: 140,
        render: (amount: number, record: Employee) => {
          if (isPercentageMode) {
            return amount > 0 ? (
              <span style={{ fontWeight: 500, color: "#52c41a" }}>
                ₹{amount.toFixed(2)}
              </span>
            ) : (
              "-"
            );
          } else {
            return (
              <Input
                type="number"
                value={amount || ""}
                onChange={(e) => handleVariableChange(record.empNo, variableId, e.target.value)}
                placeholder="0.00"
                min={0}
                step={0.01}
                style={{ width: "100%" }}
                disabled={!record.reportingTo}
              />
            );
          }
        },
      };
    });

    return [...baseColumns, ...variableColumns];
  }, [categoryVariables, isPercentageMode]);

  const canCreate = hasPermission("SALARY_ASSIGNMENT:CREATE") || hasPermission("SALARY_INCREMENT:CREATE");


  // Where a filter has only one choice, pick it (no extra requests).
  const autoSelectSingle = useAutoSelectSingle(filterForm, [
    { name: "branchId", options: branchOptions },
    { name: "divisionId", options: divisionOptions },
    { name: "departmentId", options: departmentOptions },
    { name: "designationId", options: designationOptions },
    { name: "gender", options: genderOptions },
    { name: "accommodation", options: accommodationOptions },
  ]);
  if (!canCreate) {
    return (
      <div style={{ padding: 24 }}>
        <Alert message="Access Denied" description="You do not have permission to perform this action." type="error" showIcon />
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
                <Flex align="center" gap="large">
                  <span
                    onClick={() => navigate(-1)}
                    style={{ cursor: "pointer", color: "black", display: "flex", alignItems: "center", gap: "8px", fontSize: "16px", fontWeight: 500 }}
                  >
                    <ArrowLeftOutlined /> Back
                  </span>
                  <div>
                    <Title level={3} style={{ margin: 0 }}>
                      Salary Increment
                    </Title>
                    <Breadcrumb
                      style={{ marginTop: 4 }}
                      items={[
                        { title: <HomeOutlined />, onClick: () => navigate("/") },
                        { title: <span style={{ cursor: "pointer" }} onClick={() => navigate("/salary")}>Salary</span> },
                        { title: <span style={{ cursor: "pointer" }} onClick={() => navigate("/salary/assignment")}>Salary Assignments</span> },
                        { title: "Salary Increment" },
                      ]}
                    />
                  </div>
                </Flex>
                <Flex gap="small" align="center" wrap="wrap">
                  <Button
                    type="default"
                    icon={<UnorderedListOutlined />}
                    onClick={() => navigate("/salary/assignment")}
                    size="small"
                  >
                    View Assigned
                  </Button>
                  {canCreate && (
                    <Button
                      type="primary"
                      icon={<PlusOutlined />}
                      onClick={() => navigate("/salary/assignment/add")}
                      size="small"
                    >
                      New Salary
                    </Button>
                  )}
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
                    Salary Increment
                  </Title>
                  <Breadcrumb
                    style={{ marginTop: 4 }}
                    items={[
                      { title: <HomeOutlined />, onClick: () => navigate("/") },
                      { title: <span style={{ cursor: "pointer" }} onClick={() => navigate("/salary")}>Salary</span> },
                      { title: <span style={{ cursor: "pointer" }} onClick={() => navigate("/salary/assignment")}>Salary Assignments</span> },
                      { title: "Salary Increment" },
                    ]}
                  />
                </div>
              </Flex>
              <Space wrap>
                <Button
                  type="default"
                  icon={<UnorderedListOutlined />}
                  onClick={() => navigate("/salary/assignment")}
                >
                  View Assigned Employees
                </Button>
                {canCreate && (
                  <Button
                    type="primary"
                    icon={<PlusOutlined />}
                    onClick={() => navigate("/salary/assignment/add")}
                  >
                    New Salary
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
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "16px" }}>
            <Form.Item name="branchId" label="Branch" rules={[{ required: true, message: "Please select a branch" }]} style={{ marginBottom: 0 }}>
              <Select placeholder="Branch" allowClear showSearch optionFilterProp="label" options={branchOptions} style={{ width: "100%" }} />
            </Form.Item>
            <Form.Item name="searchTerm" label="Search Employee" style={{ marginBottom: 0 }}>
              <Input
                placeholder="No or Name"
                prefix={<SearchOutlined />}
                onPressEnter={() => fetchEmployees(1, pagination.pageSize)}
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
            <Form.Item name="currentCategoryId" label="Current Category" rules={[{ required: true, message: "Please select category" }]} style={{ marginBottom: 0 }}>
              <Select placeholder="Current Category" allowClear showSearch optionFilterProp="label" options={categoryOptions} style={{ width: "100%" }} />
            </Form.Item>
            <Form.Item name="gender" label="Gender" style={{ marginBottom: 0 }}>
              <Select placeholder="Gender" allowClear showSearch optionFilterProp="label" options={genderOptions} style={{ width: "100%" }} />
            </Form.Item>
            <Form.Item name="accommodation" label="Accommodation" style={{ marginBottom: 0 }}>
              <Select placeholder="Accommodation" allowClear showSearch optionFilterProp="label" options={accommodationOptions} style={{ width: "100%" }} />
            </Form.Item>
            <Form.Item name="effectiveDate" label="Effective From Date" rules={[{ required: true, message: "Please select date" }]} style={{ marginBottom: 0 }}>
              <DatePicker style={{ width: "100%" }} format="YYYY-MM-DD" allowClear />
            </Form.Item>
            <Form.Item label={<span style={{ visibility: "hidden" }}>Apply</span>} style={{ marginBottom: 0 }}>
              <Button
                type="primary"
                onClick={() => fetchEmployees(1, pagination.pageSize)}
                icon={<SearchOutlined />}
                block
                loading={loading}
                disabled={!currentCategoryId || !effectiveDate || !branchId}
              >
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

      {/* Content Area */}
      <Card
        title={`Employees (${selectedEmployees.length} selected)`}
        extra={
          <Flex align="center" gap="small">
            <Typography.Text strong>
              {isPercentageMode ? "With Percentage" : "Without Percentage"}
            </Typography.Text>
            <Switch
              checked={isPercentageMode}
              onChange={setIsPercentageMode}
            />
          </Flex>
        }
      >
        <Table
          rowSelection={{
            selectedRowKeys: selectedEmployees,
            onChange: (keys) => setSelectedEmployees(keys),
            getCheckboxProps: (record: Employee) => ({
              disabled: !record.reportingTo,
            }),
          }}
          columns={employeeTableColumns}
          dataSource={employees}
          rowKey="empNo"
          loading={loading}
          pagination={{
            ...pagination,
            showSizeChanger: true,
            pageSizeOptions: ["10", "20", "50", "100"],
            showTotal: (total: number, range: [number, number]) => `${range[0]}-${range[1]} of ${total} records`,
            onChange: (page: number, pageSize: number) => {
              setPagination((prev) => ({ ...prev, current: page, pageSize }));
              fetchEmployees(page, pageSize);
            },
          }}
          scroll={{ x: 1200, y: 400 }}
        />
        <Flex justify="flex-end" gap="middle" style={{ marginTop: 24 }}>
          <Button onClick={() => navigate("/salary/assignment")}>Cancel</Button>
          <Button
            type="primary"
            onClick={handleSave}
            loading={submitting}
            disabled={selectedEmployees.length === 0}
          >
            Submit for Approval ({selectedEmployees.length})
          </Button>
        </Flex>
      </Card>
    </div>
  );
};

export default AddSalaryIncrement;

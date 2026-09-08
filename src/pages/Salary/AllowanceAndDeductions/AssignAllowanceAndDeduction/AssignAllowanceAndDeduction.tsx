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
  Table,
  Typography,
} from "antd";
import { HomeOutlined, SearchOutlined, ArrowLeftOutlined, ReloadOutlined } from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import dayjs from "dayjs";

import { usePermissions } from "../../../../hooks/usePermission";
import { superAdmin, Salary } from "../../../../services/api.services";
import toastService from "../../../../utils/toastService";
import "../../Salary/ViewSalaryAssignment/SalaryAssignment.css";
import "./AssignAllowanceAndDeduction.css";

const { Title } = Typography;
const { useBreakpoint } = Grid;

interface AssignAllowanceAndDeductionProps {}

interface Employee {
  empNo: string;
  empName: string;
  department: string;
  variableName?: string;
  amount?: string | number;
  effectiveFromDate?: string;
  payMonth?: string;
  [key: string]: any; // Catch-all for other fields
}

interface Variable {
  id: number;
  variableName: string;
  type: number;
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

const AssignAllowanceAndDeduction: React.FC<AssignAllowanceAndDeductionProps> = () => {
  const navigate = useNavigate();
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  const { hasPermission } = usePermissions();

  const [loading, setLoading] = useState(false);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [selectedEmployees, setSelectedEmployees] = useState<React.Key[]>([]);
  const [filterForm] = Form.useForm();
  const [allVariables, setAllVariables] = useState<Variable[]>([]);
  const selectedVariableType = Form.useWatch("variableType", filterForm);
  const selectedVariableId = Form.useWatch("variableName", filterForm);
  const selectedVarObj = React.useMemo(() => {
    return allVariables.find((v) => v.id === selectedVariableId);
  }, [allVariables, selectedVariableId]);

  const isMasterVariable = React.useMemo(() => {
    if (!selectedVarObj) return false;
    const name = (selectedVarObj.variableName || "").trim().toLowerCase();
    return (
      name.includes("mess fee") ||
      name.includes("food deduction") ||
      name.includes("bus fee") ||
      name.includes("travel fee") ||
      name.includes("travel deduction") ||
      name.includes("attendance incentive") ||
      name.includes("attendance reward")
    );
  }, [selectedVarObj]);
  
  // Watch all employee filter fields to enable/disable Apply button
  const branchId = Form.useWatch("branchId", filterForm);
  const departmentId = Form.useWatch("departmentId", filterForm);
  const designationId = Form.useWatch("designationId", filterForm);
  const divisionId = Form.useWatch("divisionId", filterForm);
  const salaryCategoryId = Form.useWatch("salaryCategoryId", filterForm);
  const gender = Form.useWatch("gender", filterForm);
  const accommodation = Form.useWatch("accommodation", filterForm);
  const searchTerm = Form.useWatch("searchTerm", filterForm);
  
  // Check if any employee filter is selected
  const hasAnyEmployeeFilterSelected = !!(
    branchId ||
    departmentId ||
    designationId ||
    divisionId ||
    salaryCategoryId ||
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
  const [variableTypes, setVariableTypes] = useState<LookupItem[]>([]);
  const [accommodations, setAccommodations] = useState<LookupItem[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [appliedFilters, setAppliedFilters] = useState<any>(null);

  useEffect(() => {
    // Fetch lookups and variables at start
    fetchLookups();
    fetchVariables();
  }, []);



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
      setCategories(extractData(catRes));
      setGenders(extractData(genderRes));
      setAccommodations(extractData(accomRes));
    } catch (error: any) {
      const msg = typeof error === "string" ? error : error?.message || "Failed to load filter options";
      toastService.error(msg);
    }
  };

  const fetchVariables = async () => {
    try {
      const response = await superAdmin.searchVariables("", 0, 1000);
      if (response.status && response.data) {
        const variables = response.data.content || [];
        
        // Store all variables for later lookup
        setAllVariables(variables);

        // Extract unique variable types with descriptions
        const typeMap = new Map<number, string>();
        variables.forEach((v: Variable) => {
          if (v.type !== 0 && !typeMap.has(v.type)) {
            // Map type number to description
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
      }
    } catch (error: any) {
      const msg = typeof error === "string" ? error : error?.message || "Failed to fetch variables";
      toastService.error(msg);
    }
  };

  const fetchEmployees = async (page = 1, pageSize = 10) => {
    // Validate that at least one employee filter is selected
    if (!hasAnyEmployeeFilterSelected) {
      toastService.error("Please select at least one employee filter (Branch, Department, Designation, Division, Salary Category, Gender, Accommodation, or Search)");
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
        categoryId: values.salaryCategoryId,
        gender: values.gender,
        variableType: values.variableType,
        variableName: values.variableName,
        accommodation: values.accommodation,
        effectiveFromDate: values.payMonth?.format("YYYY-MM-01"),
      });

      if (response.status && response.data) {
        const dataContent = response.data.content || [];
        if (dataContent.length === 0) {
           toastService.info("No employees found matching your filters.");
        }

        const selectedVar = allVariables.find((v) => v.id === values.variableName);
        const displayVarName = selectedVar?.variableName || (values.variableName ? String(values.variableName) : "-");
        const normVarName = (selectedVar?.variableName || "").trim().toLowerCase();

        const isMessFee = normVarName.includes("mess fee") || normVarName.includes("food deduction");
        const isBusFee = normVarName.includes("bus fee") || normVarName.includes("travel fee") || normVarName.includes("travel deduction");
        const isAttendanceIncentive = normVarName.includes("attendance incentive") || normVarName.includes("attendance reward");

        // 1. If Mess Fee: fetch food deductions master (daily rate)
        let foodRules: any[] = [];
        if (isMessFee) {
          try {
            const fdRes = await superAdmin.searchFoodDeductions("", 0, 200);
            foodRules = fdRes?.data?.content || fdRes?.data || [];
          } catch (e) {
            console.warn("Failed to fetch food deductions", e);
          }
        }

        // 2. If Bus Fee: fetch travel deduction rules and assigned employees
        const ruleEmpRateMap = new Map<string, number>();
        const catRuleRateMap = new Map<number, number>();
        if (isBusFee) {
          try {
            const tdRes = await superAdmin.searchTravelDeductions("", 0, 200);
            const travelRules = tdRes?.data?.content || tdRes?.data || [];
            await Promise.all(
              travelRules.map(async (rule: any) => {
                if (rule.status === 0) return;
                const rate = Number(rule.deductionAmountPerDay || 0);
                if (rule.salaryCategory?.id && !catRuleRateMap.has(rule.salaryCategory.id)) {
                  catRuleRateMap.set(rule.salaryCategory.id, rate);
                }
                if (rule.salaryCategoryId && !catRuleRateMap.has(rule.salaryCategoryId)) {
                  catRuleRateMap.set(rule.salaryCategoryId, rate);
                }
                try {
                  const empNosRes = await superAdmin.getAssignedEmpNosForTravelDeduction(rule.id);
                  const empNos = empNosRes?.data || empNosRes || [];
                  if (Array.isArray(empNos)) {
                    empNos.forEach((eno: string) => {
                      ruleEmpRateMap.set(String(eno).trim(), rate);
                    });
                  }
                } catch (err) {
                  console.warn(`Failed to fetch assigned emp nos for travel rule ${rule.id}`, err);
                }
              })
            );
          } catch (e) {
            console.warn("Failed to fetch travel deductions", e);
          }
        }

        // 3. If Attendance Incentive: fetch reward rules
        let rewardRules: any[] = [];
        if (isAttendanceIncentive) {
          try {
            const arRes = await superAdmin.searchAttendanceRewards("", 0, 200);
            rewardRules = arRes?.data?.content || arRes?.data || [];
          } catch (e) {
            console.warn("Failed to fetch attendance rewards", e);
          }
        }

        // 4. If Mess Fee or Attendance Incentive: fetch monthly attendance summaries for attendance calculations
        const empAttendanceMap = new Map<string, any>();
        const empLeaveMap = new Map<string, number>();
        if (isMessFee || isAttendanceIncentive) {
          try {
            const selPayMonth = values.payMonth || dayjs();
            const year = selPayMonth.year();
            const month = selPayMonth.month() + 1;
            const sumRes = await superAdmin.getMonthlyAttendanceSummaries(year, month);
            const summaries = sumRes?.data || [];
            if (Array.isArray(summaries)) {
              summaries.forEach((s: any) => {
                const empNoStr = String(s.empNo).trim();
                empAttendanceMap.set(empNoStr, s);
                const leaves = (Number(s.leaveDays) || 0) + (Number(s.absentDays) || 0);
                empLeaveMap.set(empNoStr, leaves);
              });
            }
          } catch (e) {
            console.warn("Failed to fetch monthly attendance summaries", e);
          }
        }

        // Helper calculations per employee
        const getEmpAmount = (emp: any) => {
          if (isMessFee) {
            const empCatId = emp.jobDetail?.salaryCategoryId || emp.salaryCategoryId || emp.categoryId;
            const empAccom = (emp.jobDetail?.accommodationId || emp.accommodation) ? 1 : 0;
            let rule = foodRules.find(
              (r: any) =>
                (r.status === 1 || r.status === undefined) &&
                (r.salaryCategoryId === empCatId || r.salaryCategory?.id === empCatId) &&
                (r.accommodationProvided === undefined || r.accommodationProvided === empAccom)
            );
            if (!rule) {
              rule = foodRules.find(
                (r: any) =>
                  (r.status === 1 || r.status === undefined) &&
                  (r.salaryCategoryId === empCatId || r.salaryCategory?.id === empCatId)
              );
            }
            if (!rule) {
              rule = foodRules.find((r: any) => r.status === 1 || r.status === undefined);
            }
            if (!rule) return 0;

            const dailyRate = Number(rule.deductionAmountPerDay || 0);
            const empNoStr = String(emp.empNo).trim();
            const attend = empAttendanceMap.get(empNoStr);

            const presentDays = (Number(attend?.presentDays) || 0) + (Number(attend?.holidayWorkedDays) || 0);
            let deductDays = 0;

            // Respect deductOnPresent (default to 1 if not explicitly 0)
            const deductOnPresent = rule.deductOnPresent !== undefined ? rule.deductOnPresent : (rule.deductOnLeave ?? 1);
            if (deductOnPresent === 1) {
              deductDays += presentDays;
            }
            // Respect deductOnAbsent (if 1)
            if (rule.deductOnAbsent === 1) {
              deductDays += (Number(attend?.absentDays) || 0);
            }

            return Math.round(dailyRate * deductDays * 100) / 100;
          }

          if (isBusFee) {
            const empNoStr = String(emp.empNo).trim();
            if (ruleEmpRateMap.has(empNoStr)) {
              return ruleEmpRateMap.get(empNoStr) ?? 0;
            }
            const empCatId = emp.jobDetail?.salaryCategoryId || emp.salaryCategoryId || emp.categoryId;
            if (empCatId && catRuleRateMap.has(empCatId)) {
              return catRuleRateMap.get(empCatId) ?? 0;
            }
            return 0;
          }

          if (isAttendanceIncentive) {
            const empNoStr = String(emp.empNo).trim();
            const empLeaves = empLeaveMap.get(empNoStr) ?? 0;
            const empCatId = emp.jobDetail?.salaryCategoryId || emp.salaryCategoryId || emp.categoryId;
            let rule = rewardRules.find(
              (r: any) =>
                (r.status === 1 || r.status === undefined) &&
                (r.salaryCategoryId === empCatId || r.salaryCategory?.id === empCatId) &&
                empLeaves >= Number(r.minLeaves) &&
                empLeaves <= Number(r.maxLeaves)
            );
            if (!rule) {
              rule = rewardRules.find(
                (r: any) =>
                  (r.status === 1 || r.status === undefined) &&
                  empLeaves >= Number(r.minLeaves) &&
                  empLeaves <= Number(r.maxLeaves)
              );
            }
            return rule ? Number(rule.rewardAmount || 0) : 0;
          }

          return values.amount !== undefined && values.amount !== "" ? parseFloat(values.amount) : "-";
        };

        // Add Variable Name, Amount, and Effective From Date to each employee
        const employeesWithFilters = dataContent.map((emp: any) => ({
          ...emp,
          department: emp.department || emp.jobDetail?.department || "-",
          variableName: displayVarName,
          variableId: selectedVar?.id || values.variableName,
          amount: getEmpAmount(emp),
          effectiveFromDate: values.payMonth?.format("YYYY-MM-01") || dayjs().format("YYYY-MM-01"),
          payMonth: values.payMonth?.format("YYYY-MM") || dayjs().format("YYYY-MM"),
        }));

        setEmployees(employeesWithFilters);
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
      const msg = typeof error === "string" ? error : error?.message || "Failed to fetch employees";
      toastService.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    filterForm.resetFields();
    setEmployees([]);
    setAppliedFilters(null);
    setSelectedEmployees([]);
    setPagination({ current: 1, pageSize: 10, total: 0 });
  };

  const handleVariableTypeChange = () => {
    // Reset variable name selection when type changes
    filterForm.setFieldValue("variableName", undefined);
    filterForm.setFieldValue("amount", undefined);
  };

  const handleVariableNameChange = (val: any) => {
    const selectedVar = allVariables.find((v) => v.id === val);
    const normName = (selectedVar?.variableName || "").trim().toLowerCase();
    const isMaster =
      normName.includes("mess fee") ||
      normName.includes("food deduction") ||
      normName.includes("bus fee") ||
      normName.includes("travel fee") ||
      normName.includes("travel deduction") ||
      normName.includes("attendance incentive") ||
      normName.includes("attendance reward");
    if (isMaster) {
      filterForm.setFieldValue("amount", undefined);
    }
  };

  const handleSave = async () => {
    if (selectedEmployees.length === 0) {
      toastService.warning("Please select at least one employee");
      return;
    }

    if (!appliedFilters?.variableName) {
      toastService.warning("Please apply filters with a Variable Name");
      return;
    }

    // Find the variable to get variableId and variableType
    const selectedVariable = allVariables.find((v) => v.id === appliedFilters.variableName);
    if (!selectedVariable) {
      toastService.warning("Selected variable not found");
      return;
    }

    const normVarName = (selectedVariable.variableName || "").trim().toLowerCase();
    const isMasterVar =
      normVarName.includes("mess fee") ||
      normVarName.includes("food deduction") ||
      normVarName.includes("bus fee") ||
      normVarName.includes("travel fee") ||
      normVarName.includes("travel deduction") ||
      normVarName.includes("attendance incentive") ||
      normVarName.includes("attendance reward");

    if (!isMasterVar && (!appliedFilters?.amount || parseFloat(appliedFilters.amount) <= 0)) {
      toastService.warning("Please enter an amount");
      return;
    }

    setSubmitting(true);
    try {
      const effectiveFromDate = appliedFilters.payMonth?.format("YYYY-MM-01") || dayjs().format("YYYY-MM-01");
      const payMonth = appliedFilters.payMonth?.format("YYYY-MM") || dayjs().format("YYYY-MM");
      const variableType = String(appliedFilters.variableType).toUpperCase();

      const selectedEmpRows = employees.filter((e) => selectedEmployees.includes(e.empNo));
      const payloadEmployees = selectedEmpRows.map((emp) => {
        let empAmt = typeof emp.amount === "number" ? emp.amount : (emp.amount ? parseFloat(emp.amount) : 0);
        if (isNaN(empAmt)) {
          empAmt = parseFloat(appliedFilters?.amount || "0") || 0;
        }
        return {
          empNo: String(emp.empNo),
          amount: empAmt,
        };
      });

      const fallbackAmount =
        payloadEmployees.find((e) => e.amount > 0)?.amount ||
        parseFloat(appliedFilters?.amount || "0") ||
        0.01;

      const payload = {
        variableType,
        variableName: selectedVariable.variableName,
        variableId: selectedVariable.id,
        amount: fallbackAmount,
        effectiveFromDate,
        payMonth,
        employees: payloadEmployees,
      };

      await Salary.assignEmployees(payload);
      toastService.success("Employees assigned successfully");
      handleReset();
      navigate("/salary/allowance-deduction");
    } catch (error: any) {
      const msg = typeof error === "string" ? error : error?.message || "Failed to assign employees";
      toastService.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const departmentOptions = departments.map((d) => ({
    label: d.lookupValue || d.name,
    value: d.lookupId || d.id,
  }));

  const designationOptions = designations.map((d) => ({
    label: d.lookupValue || d.name,
    value: d.lookupId || d.id,
  }));

  const branchOptions = branches.map((b) => ({
    label: b.branchName || b.name,
    value: b.branchId || b.id,
  }));

  const divisionOptions = divisions.map((d) => ({
    label: d.lookupValue || d.name,
    value: d.lookupId || d.id,
  }));

  const salaryCategoryOptions = categories.map((c: any) => ({
    label: c.categoryName || c.lookupValue || c.name,
    value: c.id || c.lookupId,
  }));

  const genderOptions = genders.map((g) => ({
    label: g.lookupValue || g.name,
    value: g.lookupValue || g.name,
  }));

  const variableTypeOptions = variableTypes.map((v) => ({
    label: v.lookupValue || v.name,
    value: v.lookupId || v.id,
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
    
    const uniqueMap = new Map<string, number>();
    filtered.forEach(v => {
      if (!uniqueMap.has(v.variableName)) {
        uniqueMap.set(v.variableName, v.id);
      }
    });
    
    return Array.from(uniqueMap.entries()).map(([name, id]) => ({
      label: name,
      value: id,
    }));
  }, [allVariables, selectedVariableType]);

  const accommodationOptions = accommodations.map((a) => ({
    label: a.lookupValue || a.name,
    value: a.lookupId || a.id,
  }));

  const employeeTableColumns = [
    {
      title: "Employee No",
      dataIndex: "empNo",
      key: "empNo",
      width: "15%",
    },
    {
      title: "Employee Name",
      dataIndex: "empName",
      key: "empName",
      width: "25%",
    },
    {
      title: "Department",
      dataIndex: "department",
      key: "department",
      width: "20%",
      render: (dept: any, record: any) => dept || record.jobDetail?.department || "-",
    },
    {
      title: "Variable Name",
      dataIndex: "variableName",
      key: "variableName",
      width: "20%",
      render: (name: any, record: any) => {
        if (name && isNaN(Number(name))) return name;
        const v = allVariables.find((item) => item.id === Number(name) || item.id === record.variableId);
        return v?.variableName || name || "-";
      },
    },
    {
      title: "Amount",
      dataIndex: "amount",
      key: "amount",
      width: "20%",
      render: (val: any) => {
        if (val === "-" || val === undefined || val === null) return "-";
        const num = parseFloat(val);
        return isNaN(num) ? val : `₹${num.toFixed(2)}`;
      },
    },
    {
      title: "Pay Month",
      dataIndex: "payMonth",
      key: "payMonth",
      width: "20%",
    },
  ];

  const canCreate = hasPermission("ALLOWANCE_DEDUCTION:CREATE");

  if (!canCreate) {
    return (
      <div style={{ padding: 24 }}>
        <Alert
          message="Access Denied"
          description="You do not have permission to assign calculations."
          type="error"
          showIcon
        />
      </div>
    );
  }

  return (
    <div style={{ padding: 24 }}>
      {/* Header */}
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
                <Button
                  type="primary"
                  onClick={() => navigate("/salary/allowance-deduction")}
                  size="small"
                >
                  View Assigned
                </Button>
              </Flex>
              <div>
                                <Title level={3} style={{ margin: 0 }}>
                  Assign Allowance & Deductions
                </Title>
                <Breadcrumb
                  style={{ marginTop: 4 }}
                  items={[
                    { title: <HomeOutlined />, onClick: () => navigate("/") },
                    { title: "Salary", onClick: () => navigate("/salary") },
                    { title: "Assign Allowance & Deductions" },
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
                    Assign Allowance & Deductions
                  </Title>
                  <Breadcrumb
                    style={{ marginTop: 4 }}
                    items={[
                      { title: <HomeOutlined />, onClick: () => navigate("/") },
                      { title: "Salary", onClick: () => navigate("/salary") },
                      { title: "Assign Allowance & Deductions" },
                    ]}
                  />
                </div>
              </Flex>
              <Button
                type="primary"
                onClick={() => navigate("/salary/allowance-deduction")}
              >
                View Assigned Employees
              </Button>
            </Flex>
          )}
        </Col>
      </Row>

      {/* Filter Section */}
      <Card style={{ marginBottom: 24 }} styles={{ body: { padding: "16px" } }}>
        <Form form={filterForm} layout="vertical">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '16px' }}>
              <Form.Item name="branchId" label="Branch" style={{ marginBottom: 0 }}>
                <Select
                  placeholder="Branch"
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  options={branchOptions}
                  style={{ width: "100%" }}
                />
              </Form.Item>
              <Form.Item name="searchTerm" label="Search Employee" style={{ marginBottom: 0 }}>
                <Input 
                  placeholder="No or Name" 
                  prefix={<SearchOutlined />} 
                  onPressEnter={() => fetchEmployees(1, pagination.pageSize)} 
                  style={{ width: "100%", height: "32px" }}
                />
              </Form.Item>
              <Form.Item name="departmentId" label="Department" style={{ marginBottom: 0 }}>
                <Select
                  placeholder="Department"
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  options={departmentOptions}
                  style={{ width: "100%" }}
                />
              </Form.Item>
              <Form.Item name="designationId" label="Designation" style={{ marginBottom: 0 }}>
                <Select
                  placeholder="Designation"
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  options={designationOptions}
                  style={{ width: "100%" }}
                />
              </Form.Item>
              <Form.Item name="divisionId" label="Division" style={{ marginBottom: 0 }}>
                <Select
                  placeholder="Division"
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  options={divisionOptions}
                  style={{ width: "100%" }}
                />
              </Form.Item>
              <Form.Item name="salaryCategoryId" label="Salary Category" style={{ marginBottom: 0 }}>
                <Select
                  placeholder="Salary Category"
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  options={salaryCategoryOptions}
                  style={{ width: "100%" }}
                />
              </Form.Item>
              <Form.Item name="gender" label="Gender" style={{ marginBottom: 0 }}>
                <Select
                  placeholder="Gender"
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  options={genderOptions}
                  style={{ width: "100%" }}
                />
              </Form.Item>
              <Form.Item name="accommodation" label="Accommodation" style={{ marginBottom: 0 }}>
                <Select
                  placeholder="Accommodation"
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  options={accommodationOptions}
                  style={{ width: "100%" }}
                />
              </Form.Item>

              <Form.Item name="variableType" label="Variable Type" style={{ marginBottom: 0 }}>
                <Select
                  placeholder="Variable Type"
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  options={variableTypeOptions}
                  style={{ width: "100%" }}
                  onChange={handleVariableTypeChange}
                />
              </Form.Item>
              <Form.Item name="variableName" label="Variable Name" style={{ marginBottom: 0 }}>
                <Select
                  placeholder="Variable Name"
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  options={variableNameOptions}
                  style={{ width: "100%" }}
                  onChange={handleVariableNameChange}
                />
              </Form.Item>
              <Form.Item name="amount" label="Amount" style={{ marginBottom: 0 }}>
                <Input
                  placeholder={isMasterVariable ? "Auto-fetched from Master" : "Amount"}
                  type="number"
                  step="0.01"
                  disabled={isMasterVariable}
                  style={{ width: "100%", height: "32px" }}
                />
              </Form.Item>
              <Form.Item name="payMonth" label="Pay Month" style={{ marginBottom: 0 }}>
                <DatePicker
                  picker="month"
                  style={{ width: "100%" }}
                  format="YYYY-MM"
                  allowClear
                />
              </Form.Item>
              <Form.Item label={<span style={{ visibility: "hidden" }}>Apply</span>} style={{ marginBottom: 0 }}>
                <Button 
                  type="primary" 
                  onClick={() => fetchEmployees(1, pagination.pageSize)} 
                  icon={<SearchOutlined />} 
                  block 
                  loading={loading}
                  disabled={!hasAnyEmployeeFilterSelected}
                  title={!hasAnyEmployeeFilterSelected ? "Please select at least one employee filter" : ""}
                >
                  Apply
                </Button>
              </Form.Item>
              <Form.Item label={<span style={{ visibility: "hidden" }}>Reset</span>} style={{ marginBottom: 0 }}>
                <Button 
                  onClick={handleReset} 
                  icon={<ReloadOutlined />} 
                  block
                >
                  Reset
                </Button>
              </Form.Item>
          </div>
        </Form>
      </Card>

      {/* Main Content */}
      <Card title={`Select Employees (${selectedEmployees.length} selected)`}>
        <Table
          rowSelection={{
            selectedRowKeys: selectedEmployees,
            onChange: (newSelectedRowKeys) => setSelectedEmployees(newSelectedRowKeys),
          }}
          columns={employeeTableColumns}
          dataSource={employees}
          rowKey="empNo"
          size="small"
          loading={loading}
          pagination={{
            current: pagination.current,
            pageSize: pagination.pageSize,
            total: pagination.total,
            showSizeChanger: true,
            onChange: (page, pageSize) => fetchEmployees(page, pageSize),
          }}
          scroll={{ x: 800, y: 400 }}
        />
        <Row style={{ marginTop: 24 }} justify="end" gutter={16}>
          <Col>
            <Button 
              onClick={handleReset}
            >
              Cancel
            </Button>
          </Col>
          <Col>
            <Button 
              type="primary" 
              onClick={handleSave}
              loading={submitting}
              disabled={selectedEmployees.length === 0}
            >
              Save ({selectedEmployees.length} selected)
            </Button>
          </Col>
        </Row>
      </Card>
    </div>
  );
};

export default AssignAllowanceAndDeduction;

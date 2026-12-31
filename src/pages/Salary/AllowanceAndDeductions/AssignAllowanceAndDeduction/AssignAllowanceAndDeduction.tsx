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
import { useAutoSelectSingle } from "../../../../hooks/useAutoSelectSingle";
import { superAdmin, Salary } from "../../../../services/api.services";
import toastService from "../../../../utils/toastService";
import "../../Salary/ViewSalaryAssignment/SalaryAssignment.css";
import "./AssignAllowanceAndDeduction.css";
import { fetchAllPages } from '../../../../utils/fetchAllPages';
import { formatMoney } from '../../../../utils/formatMoney';
import RangeFilter, { rangeError, rangeLimits } from './RangeFilter';

const { Title } = Typography;
const { useBreakpoint } = Grid;

interface AssignAllowanceAndDeductionProps {}

interface Employee {
  empNo: string;
  empName: string;
  department: string;
  variableName?: string;
  amount?: string | number;
  calculationDetail?: string;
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
  const [categoryVariables, setCategoryVariables] = useState<any[]>([]);
  const [categoryLoading, setCategoryLoading] = useState(false);
  const selectedVariableType = Form.useWatch("variableType", filterForm);
  const selectedVariableId = Form.useWatch("variableName", filterForm);
  const selectedVarObj = React.useMemo(() => {
    if (!selectedVariableId) return null;
    return (
      categoryVariables.find((v: any) => (v.variableId || v.id) === selectedVariableId) ||
      allVariables.find((v) => v.id === selectedVariableId)
    );
  }, [allVariables, categoryVariables, selectedVariableId]);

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
  const isDeduction = selectedVariableType === "Deduction";
  
  // Mandatory filters: Branch, Salary Category, Variable Type, Variable Name
  const isMandatoryFiltersSelected = !!(
    branchId &&
    salaryCategoryId &&
    selectedVariableType &&
    selectedVariableId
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

  // Master-variable amounts (mess/bus/reward) are calculated by the backend
  // preview API — no client-side rule/attendance cache is needed anymore.

  useEffect(() => {
    // Fetch lookups and variables at start
    fetchLookups();
    fetchVariables();
  }, []);

  useEffect(() => {
    if (salaryCategoryId) {
      let isMounted = true;
      setCategoryLoading(true);
      superAdmin
        .getCategoryWithVariables(Number(salaryCategoryId))
        .then((res: any) => {
          if (!isMounted) return;
          const catData = res?.data || res;
          const vars = catData?.variables || [];
          setCategoryVariables(vars);
        })
        .catch(() => {
          if (!isMounted) return;
          setCategoryVariables([]);
        })
        .finally(() => {
          if (isMounted) setCategoryLoading(false);
        });
      return () => {
        isMounted = false;
      };
    } else {
      setCategoryVariables([]);
    }
  }, [salaryCategoryId]);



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
      const response = await fetchAllPages((p, s) => superAdmin.searchVariables("", p, s));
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

  // Master-variable amount calculation moved to the backend
  // (GET /api/v1/salary/allowance-deduction/assign-preview).

  const fetchEmployees = async (page = 1, pageSize = 10) => {
    // Validate mandatory filters: Branch, Salary Category, Variable Type, Variable Name
    if (!branchId || !salaryCategoryId || !selectedVariableType || !selectedVariableId) {
      toastService.error("Branch, Salary Category, Variable Type, and Variable Name are mandatory filters.");
      return;
    }

    const values = filterForm.getFieldsValue();
    const forDeduction = values.variableType === "Deduction";
    const days = forDeduction ? rangeLimits(values.workingDaysRange) : {};
    const salary = forDeduction ? rangeLimits(values.salaryRange) : {};
    const problem = forDeduction
      ? rangeError("Working Days", values.workingDaysRange) || rangeError("Salary", values.salaryRange)
      : null;
    if (problem) {
      toastService.error(problem);
      return;
    }
    if ([days.min, days.max, salary.min, salary.max].some((v) => v !== undefined) && !values.payMonth) {
      toastService.error("Select a Pay Month to filter by working days or salary.");
      return;
    }

    setLoading(true);
    try {
      const employeeFilters = {
        page: page - 1,
        size: pageSize,
        sortBy: "empNo",
        sortDir: "asc",
        searchTerm: values.searchTerm || undefined,
        departmentId: values.departmentId,
        designationId: values.designationId,
        divisionId: values.divisionId,
        branchId: values.branchId,
        categoryId: values.salaryCategoryId,
        gender: values.gender,
        accommodationId: values.accommodation,
        minWorkingDays: days.min,
        maxWorkingDays: days.max,
        minSalary: salary.min,
        maxSalary: salary.max,
      };
      const selectedVar =
        categoryVariables.find((v: any) => (v.variableId || v.id) === values.variableName) ||
        allVariables.find((v) => v.id === values.variableName);
      const displayVarName = selectedVar?.variableName || (values.variableName ? String(values.variableName) : "-");
      const payMonthStr = values.payMonth?.format("YYYY-MM") || dayjs().format("YYYY-MM");
      const effectiveFromDate = values.payMonth?.format("YYYY-MM-01") || dayjs().format("YYYY-MM-01");

      // ── Master variables (Mess Fee / Bus Fee / Attendance Reward) ──────────
      // Amounts are calculated on the BACKEND from master rules + the monthly
      // attendance summary. The API applies the same employee filters and returns
      // only eligible employees (amount > 0), already paginated.
      if (isMasterVariable) {
        const response = await Salary.getAssignPreview({
          ...employeeFilters,
          variableId: Number(selectedVariableId),
          payMonth: payMonthStr,
        });

        const data = response?.data;
        const content = (data?.content || []).map((row: any) => ({
          ...row,
          variableName: displayVarName,
          variableId: selectedVariableId,
          effectiveFromDate,
          payMonth: payMonthStr,
        }));

        setEmployees(content);
        setAppliedFilters(values);
        setPagination({
          current: (data?.currentPage || 0) + 1,
          pageSize: data?.pageSize || pageSize,
          total: data?.totalElements || 0,
        });
        if (content.length === 0) {
          toastService.info("No eligible employees found for this allowance/deduction.");
        }
        setSelectedEmployees([]);
        return;
      }

      // ── Other variables: manual amount, plain employee list ─────────────────
      const response = forDeduction ? await Salary.getAssignCandidates({
        ...employeeFilters,
        variableId: Number(selectedVar?.variableId ?? selectedVar?.id ?? values.variableName),
        payMonth: payMonthStr,
      }) : await superAdmin.getAllEmployees({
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
        accommodationId: values.accommodation,
        effectiveFromDate,
        // An employee holds one assignment per variable per pay month — hide those already assigned.
        excludeAssignedVariableId: Number(selectedVar?.id ?? values.variableName),
        excludeAssignedPayMonth: payMonthStr,
      });

      if (response.status && response.data) {
        const dataContent = response.data.content || [];
        if (dataContent.length === 0) {
          toastService.info("No employees found matching your filters.");
        }

        const parsed = values.amount !== undefined && values.amount !== "" ? parseFloat(values.amount) : "-";
        const employeesWithFilters = dataContent.map((emp: any) => ({
          ...emp,
          department: emp.department || emp.jobDetail?.department || "-",
          variableName: displayVarName,
          variableId: selectedVar?.id || values.variableName,
          amount: parsed,
          calculationDetail: undefined,
          effectiveFromDate,
          payMonth: payMonthStr,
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
    setCategoryVariables([]);
    setPagination({ current: 1, pageSize: 10, total: 0 });
    setTimeout(() => autoSelectSingle(), 0);
  };

  const handleSalaryCategoryChange = () => {
    // Reset dependent fields when salary category changes
    filterForm.setFieldValue("variableType", undefined);
    filterForm.setFieldValue("variableName", undefined);
    filterForm.setFieldValue("amount", undefined);
  };

  const handleVariableTypeChange = () => {
    // Reset variable name selection when type changes
    filterForm.setFieldValue("variableName", undefined);
    filterForm.setFieldValue("amount", undefined);
  };

  const handleVariableNameChange = (val: any) => {
    const selectedVar = 
      categoryVariables.find((v: any) => (v.variableId || v.id) === val) ||
      allVariables.find((v) => v.id === val);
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
    const selectedVariable = 
      categoryVariables.find((v: any) => (v.variableId || v.id) === appliedFilters.variableName) ||
      allVariables.find((v) => v.id === appliedFilters.variableName);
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

      // Issue #6: use 0 as the safe fallback — never silently save a ₹0.01 ghost record.
      // The backend / payroll engine should treat 0-amount records as no-ops.
      const fallbackAmount =
        payloadEmployees.find((e) => e.amount > 0)?.amount ||
        parseFloat(appliedFilters?.amount || "0") ||
        0;

      const payload = {
        variableType,
        variableName: selectedVariable.variableName,
        variableId: selectedVariable.variableId ?? selectedVariable.id,
        amount: fallbackAmount,
        effectiveFromDate,
        payMonth,
        employees: payloadEmployees,
      };

      await Salary.assignEmployees(payload);
      toastService.success(`Assigned to ${payloadEmployees.length} employee(s). Filters kept so you can continue.`);
      // Stay here with the same filters: reload the list (those just assigned drop out) and clear only the ticks.
      setSelectedEmployees([]);
      await fetchEmployees(1, pagination.pageSize);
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

  const variableTypeOptions = React.useMemo(() => {
    if (!salaryCategoryId) return [];

    const types = new Set<string>();
    categoryVariables.forEach((v: any) => {
      if (v.variableType === 1 || v.variableTypeLabel?.toLowerCase() === "incentive") {
        types.add("Incentive");
      } else if (v.variableType === 2 || v.variableTypeLabel?.toLowerCase() === "deduction") {
        types.add("Deduction");
      }
    });

    if (types.size > 0) {
      return Array.from(types).map((type) => ({
        label: type,
        value: type,
      }));
    }

    return [
      { label: "Incentive", value: "Incentive" },
      { label: "Deduction", value: "Deduction" },
    ];
  }, [salaryCategoryId, categoryVariables]);

  const variableNameOptions = React.useMemo(() => {
    if (!salaryCategoryId || !selectedVariableType) return [];

    const typeNum = selectedVariableType === "Incentive" ? 1 : selectedVariableType === "Deduction" ? 2 : 0;
    
    // Filter from category variables first
    const vars = categoryVariables.filter((v: any) => {
      const vType = v.variableType ?? (v.variableTypeLabel?.toLowerCase() === "incentive" ? 1 : v.variableTypeLabel?.toLowerCase() === "deduction" ? 2 : 0);
      return vType === typeNum;
    });

    const uniqueMap = new Map<string, number>();
    vars.forEach((v: any) => {
      const vId = v.variableId || v.id;
      const vName = v.variableName || v.name;
      if (vName && vId && !uniqueMap.has(vName)) {
        uniqueMap.set(vName, vId);
      }
    });

    // Fallback: If no category variables of this type, offer allVariables of this type
    if (uniqueMap.size === 0) {
      allVariables.filter((v) => v.type === typeNum).forEach((v) => {
        if (!uniqueMap.has(v.variableName)) {
          uniqueMap.set(v.variableName, v.id);
        }
      });
    }

    return Array.from(uniqueMap.entries()).map(([name, id]) => ({
      label: name,
      value: id,
    })).sort((a, b) => a.label.localeCompare(b.label));
  }, [salaryCategoryId, selectedVariableType, categoryVariables, allVariables]);

  const accommodationOptions = accommodations.map((a) => ({
    label: a.lookupValue || a.name,
    value: a.lookupId || a.id,
  }));

  // Where a dropdown has only one choice, pick it (no extra requests; see the hook).
  const autoSelectSingle = useAutoSelectSingle(filterForm, [
    { name: "branchId", options: branchOptions },
    { name: "divisionId", options: divisionOptions },
    { name: "departmentId", options: departmentOptions },
    { name: "designationId", options: designationOptions },
    { name: "gender", options: genderOptions },
    { name: "accommodation", options: accommodationOptions },
    { name: "salaryCategoryId", options: salaryCategoryOptions },
    { name: "variableType", options: variableTypeOptions },
    { name: "variableName", options: variableNameOptions },
  ]);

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
    ...(appliedFilters?.variableType === "Deduction" ? [
      {
        title: "Working Days",
        dataIndex: "workingDays",
        key: "workingDays",
        width: 120,
        render: (v: any) => v ?? "-",
      },
      {
        title: "Salary",
        dataIndex: "salary",
        key: "salary",
        width: 170,
        render: (v: any, record: any) => {
          if (v === null || v === undefined) return "-";
          const unit = ({ MONTHLY: " / month", DAILY: " / day", WEEKLY: " / week" } as Record<string, string>)[record.salaryType];
          return `₹${formatMoney(v)}${unit || ""}`;
        },
      },
    ] : []),
    {
      title: "Variable Name",
      dataIndex: "variableName",
      key: "variableName",
      width: "20%",
      render: (name: any, record: any) => {
        if (name && isNaN(Number(name))) return name;
        const v = 
          categoryVariables.find((item: any) => (item.variableId || item.id) === Number(name) || (item.variableId || item.id) === record.variableId) ||
          allVariables.find((item) => item.id === Number(name) || item.id === record.variableId);
        return v?.variableName || name || "-";
      },
    },
    {
      title: "Amount",
      dataIndex: "amount",
      key: "amount",
      width: "20%",
      render: (val: any, record: any) => {
        if (val === "-" || val === undefined || val === null) return "-";
        const num = parseFloat(val);
        const formatted = isNaN(num) ? val : `₹${num.toFixed(2)}`;
        if (record.calculationDetail) {
          return (
            <div>
              <div style={{ fontWeight: 600 }}>{formatted}</div>
              <div style={{ fontSize: "11px", color: "#8c8c8c" }}>{record.calculationDetail}</div>
            </div>
          );
        }
        return formatted;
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
                <Flex align="center" gap="large">
                  <span
                    onClick={() => navigate(-1)}
                    style={{ cursor: "pointer", color: "black", display: "flex", alignItems: "center", gap: "8px", fontSize: "16px", fontWeight: 500 }}
                  >
                    <ArrowLeftOutlined /> Back
                  </span>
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
                <Button
                  type="primary"
                  onClick={() => navigate("/salary/allowance-deduction")}
                  size="small"
                >
                  View Assigned
                </Button>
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
              <Form.Item name="branchId" label="Branch" required style={{ marginBottom: 0 }}>
                <Select
                  placeholder="Branch"
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  options={branchOptions}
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
              <Form.Item name="salaryCategoryId" label="Salary Category" required style={{ marginBottom: 0 }}>
                <Select
                  placeholder="Salary Category"
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  options={salaryCategoryOptions}
                  style={{ width: "100%" }}
                  onChange={handleSalaryCategoryChange}
                />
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

              <Form.Item name="variableType" label="Variable Type" required style={{ marginBottom: 0 }}>
                <Select
                  placeholder={!salaryCategoryId ? "Select Category first" : categoryLoading ? "Loading..." : "Variable Type"}
                  allowClear
                  showSearch
                  disabled={!salaryCategoryId || categoryLoading}
                  optionFilterProp="label"
                  options={variableTypeOptions}
                  style={{ width: "100%" }}
                  onChange={handleVariableTypeChange}
                />
              </Form.Item>
              <Form.Item name="variableName" label="Variable Name" required style={{ marginBottom: 0 }}>
                <Select
                  placeholder={!salaryCategoryId ? "Select Category first" : !selectedVariableType ? "Select Type first" : "Variable Name"}
                  allowClear
                  showSearch
                  disabled={!selectedVariableType || variableNameOptions.length === 0}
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
              {isDeduction && (
                <>
                  <Form.Item
                    name="workingDaysRange"
                    label="Working Days"
                    tooltip="Days present plus holidays worked, from the joining date to the end of the pay month"
                    style={{ marginBottom: 0, gridColumn: isMobile ? undefined : "span 2" }}
                  >
                    <RangeFilter step={0.5} onPressEnter={() => fetchEmployees(1, pagination.pageSize)} />
                  </Form.Item>
                  <Form.Item
                    name="salaryRange"
                    label="Salary (₹)"
                    tooltip="Fixed salary: per month for monthly staff, per day for daily workers"
                    style={{ marginBottom: 0, gridColumn: isMobile ? undefined : "span 2" }}
                  >
                    <RangeFilter onPressEnter={() => fetchEmployees(1, pagination.pageSize)} />
                  </Form.Item>
                </>
              )}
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
                  disabled={!isMandatoryFiltersSelected}
                  title={!isMandatoryFiltersSelected ? "Branch, Salary Category, Variable Type, and Variable Name are mandatory" : ""}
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

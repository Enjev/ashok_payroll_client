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
  Tooltip,
  Switch,
} from "antd";
import { HomeOutlined, SearchOutlined, ArrowLeftOutlined, ReloadOutlined, WarningOutlined, UnorderedListOutlined, PlusOutlined } from "@ant-design/icons";
import { useNavigate, useSearchParams } from "react-router-dom";
import dayjs from "dayjs";

import { usePermissions } from "../../../../hooks/usePermission";
import { superAdmin, Salary } from "../../../../services/api.services";
import toastService from "../../../../utils/toastService";
import "../ViewSalaryAssignment/SalaryAssignment.css";
import { fetchAllPages } from '../../../../utils/fetchAllPages';
import { useAutoSelectSingle } from "../../../../hooks/useAutoSelectSingle";

const { Title } = Typography;
const { useBreakpoint } = Grid;

interface Employee {
  empNo: string;
  empName: string;
  department: string;
  baseSalary?: number;
  variableName?: string;
  effectiveFromDate?: string;
  reportingTo?: string;
  /** Salary from the employee's active Work Grade assignment — populated for Worker category */
  gradeSalary?: number;
  /** Name of the active grade assigned to this employee */
  gradeAssigned?: string;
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

const AddSalaryAssignment: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const targetEmpNo = searchParams.get("empNo");
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  const { hasPermission } = usePermissions();

  const [loading, setLoading] = useState(false);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [selectedEmployees, setSelectedEmployees] = useState<React.Key[]>([]);
  const [isPercentageMode, setIsPercentageMode] = useState<boolean>(true);
  const [filterForm] = Form.useForm();

  // Watch employee filter fields to enable/disable Apply button
  const branchId = Form.useWatch("branchId", filterForm);
  const salaryCategoryId = Form.useWatch("salaryCategoryId", filterForm);
  const effectiveDate = Form.useWatch("effectiveDate", filterForm);

  // Branch, Category, and Effective Date are MANDATORY for Apply button
  const isApplyEnabled = !!(
    branchId &&
    salaryCategoryId &&
    effectiveDate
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
  const [allVariables, setAllVariables] = useState<any[]>([]);
  const [variableTypes, setVariableTypes] = useState<LookupItem[]>([]);

  // New state for category-based variables
  const [categoryVariables, setCategoryVariables] = useState<any[]>([]);
  const [selectedCategoryDetails, setSelectedCategoryDetails] = useState<any>(null);

  // Derived flag: true when selected salary category name is 'worker' (case-insensitive)
  const isWorkerCategory = selectedCategoryDetails?.categoryName?.toLowerCase() === 'worker';

  useEffect(() => {
    fetchLookups();
    fetchVariables();
  }, []);

  // Auto-fill form when targetEmpNo is provided via URL query params
  useEffect(() => {
    if (targetEmpNo && branches.length > 0 && categories.length > 0) {
      loadTargetEmployee(targetEmpNo);
    }
  }, [targetEmpNo, branches.length, categories.length]);

  const loadTargetEmployee = async (empNo: string) => {
    setLoading(true);
    try {
      const empRes = await superAdmin.getEmployeeById(empNo);
      const payload = empRes?.data || empRes?.result || empRes;
      if (!payload) {
        toastService.error(`Could not find employee ${empNo}`);
        return;
      }

      const empData = payload?.employee || payload?.empMaster || payload?.employeeBasic || payload?.basic || payload || {};
      const jobData = payload?.employeeJob || payload?.jobDetail || payload?.job || {};

      // Extract full name accurately from firstName/middleName/lastName or empName
      let nameParts = [
        empData?.firstName || payload?.firstName,
        empData?.middleName || payload?.middleName,
        empData?.lastName || payload?.lastName
      ]
        .filter(Boolean)
        .join(" ")
        .trim();

      let resolvedEmpName =
        nameParts ||
        empData?.empName ||
        payload?.empName ||
        empData?.name ||
        payload?.name;

      // Fallback: If name, gradeSalary or gradeAssigned couldn't be extracted, search employee list
      let resolvedGradeSalary = Number(payload.gradeSalary || jobData?.gradeSalary || empData?.gradeSalary || 0);
      let resolvedGradeAssigned = payload.gradeAssigned || jobData?.gradeAssigned || empData?.gradeAssigned || "";

      try {
        if (!resolvedEmpName || !resolvedGradeSalary || !resolvedGradeAssigned) {
          const listRes = await superAdmin.getAllEmployees({ search: { searchTerm: empNo } });
          const found = (listRes?.data?.content || []).find((e: any) => String(e.empNo) === String(empNo));
          if (found) {
            if (!resolvedEmpName && found.empName) {
              resolvedEmpName = found.empName;
            }
            if (!resolvedGradeSalary && found.gradeSalary) {
              resolvedGradeSalary = Number(found.gradeSalary);
            }
            if (!resolvedGradeAssigned && found.gradeAssigned) {
              resolvedGradeAssigned = found.gradeAssigned;
            }
          }
        }
      } catch (_err) {
        // ignore fallback error
      }

      resolvedEmpName = resolvedEmpName || `Employee ${empNo}`;

      // Extract reporting manager
      const resolvedReportingTo =
        jobData?.reportingTo ||
        (jobData?.reportingManagers && jobData.reportingManagers.length > 0
          ? (jobData.reportingManagers[0].empNo || jobData.reportingManagers[0].empName)
          : null) ||
        payload.reportingTo ||
        empData?.reportingTo ||
        "";

      // Resolve branchId
      const rawBranchId = jobData?.branch?.id ?? jobData?.branchId ?? empData?.branchId;
      const resolvedBranch = branches.find(
        (b) => String(b.branchId ?? b.id ?? "") === String(rawBranchId)
      );
      const branchVal = resolvedBranch ? (resolvedBranch.branchId ?? resolvedBranch.id) : rawBranchId;

      // Resolve salaryCategoryId
      const rawCatId = jobData?.salaryCategory?.id ?? jobData?.salaryCategoryId ?? empData?.salaryCategoryId;
      const resolvedCat = categories.find(
        (c) => String(c.lookupId ?? c.id ?? "") === String(rawCatId) ||
               String((c as any).categoryName ?? c.lookupValue ?? "").toLowerCase() === String(jobData?.salaryCategory?.categoryName ?? "").toLowerCase()
      );
      const catVal = resolvedCat ? (resolvedCat.lookupId ?? resolvedCat.id) : rawCatId;

      const deptVal = jobData?.department?.id ?? jobData?.departmentId ?? empData?.departmentId;
      const desigVal = jobData?.designation?.id ?? jobData?.designationId ?? empData?.designationId;
      const divVal = jobData?.division?.id ?? jobData?.divisionId ?? empData?.divisionId;
      const effDate = dayjs();

      filterForm.setFieldsValue({
        branchId: branchVal,
        salaryCategoryId: catVal,
        departmentId: deptVal,
        designationId: desigVal,
        divisionId: divVal,
        gender: empData?.gender,
        effectiveDate: effDate,
        searchTerm: empNo,
      });

      let catVars: any[] = [];
      let isWorker = false;
      if (catVal) {
        try {
          const catRes = await superAdmin.getCategoryWithVariables(Number(catVal));
          const catData = catRes?.data || catRes;
          if (catData) {
            setSelectedCategoryDetails(catData);
            catVars = catData.variables || [];
            setCategoryVariables(catVars);
            isWorker = String(catData.categoryName || "").toLowerCase() === "worker";
          }
        } catch (_e) {
          // fallback
        }
      }

      const baseSal = isWorker
        ? (resolvedGradeSalary || 0)
        : (jobData?.basicSalary || 0);

      const singleEmployee: Employee = {
        empNo: empData?.employeeNo || empData?.empNo || empNo,
        empName: resolvedEmpName,
        department: jobData?.department?.lookupValue || jobData?.department || jobData?.departmentName || "",
        designation: jobData?.designation?.lookupValue || jobData?.designation || jobData?.designationName || "",
        branch: jobData?.branch?.branchName || jobData?.branchName || "",
        reportingTo: resolvedReportingTo,
        gradeAssigned: resolvedGradeAssigned,
        gradeSalary: resolvedGradeSalary,
        baseSalary: baseSal,
      };

      catVars.forEach((variable: any) => {
        const variableId = variable.variableId || variable.id;
        const value = parseFloat(variable.value || 0);
        const amount = baseSal > 0 ? (baseSal * value) / 100 : 0;
        singleEmployee[`calc_${variableId}`] = Math.round(amount * 100) / 100;
      });

      setEmployees([singleEmployee]);
      setSelectedEmployees([empNo]);
      setAppliedFilters({
        branchId: branchVal,
        salaryCategoryId: catVal,
        departmentId: deptVal,
        designationId: desigVal,
        divisionId: divVal,
        gender: empData?.gender,
        effectiveDate: effDate,
        searchTerm: empNo,
      });
      setPagination({ current: 1, pageSize: 10, total: 1 });

      toastService.success(`Loaded details for employee ${resolvedEmpName}`);
    } catch (err: any) {
      toastService.error(err?.message || `Failed to load employee ${empNo}`);
    } finally {
      setLoading(false);
    }
  };

  // Fetch category details when category is selected
  useEffect(() => {
    if (salaryCategoryId) {
      fetchCategoryDetails(salaryCategoryId);
    } else {
      setCategoryVariables([]);
      setSelectedCategoryDetails(null);
    }
  }, [salaryCategoryId]);

  const fetchVariables = async () => {
    try {
      const response = await fetchAllPages((p, s) => superAdmin.searchVariables("", p, s));
      if (response.status && response.data) {
        const variables = response.data.content || [];
        setAllVariables(variables);

        // Extract unique variable types
        const uniqueTypesMap = new Map<string, string>();
        variables.forEach((v: any) => {
          if (v.variableType && !uniqueTypesMap.has(v.variableType)) {
            uniqueTypesMap.set(v.variableType, v.variableType);
          }
        });

        const types = Array.from(uniqueTypesMap.values()).map((type) => ({
          lookupValue: type,
          name: type,
          lookupId: type,
          id: type,
        }));
        setVariableTypes(types);
      }
    } catch (_error: any) {
      // Silently fail - variables will be empty
    }
  };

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
      // Transform salary category data to match mapOptions structure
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
      const msg = typeof error === "string" ? error : error?.message || "Failed to load filter options";
      toastService.error(msg);
    }
  };

  // Fetch category details to get variables and percentages
  const fetchCategoryDetails = async (categoryId: number | string) => {
    try {
      const response = await superAdmin.getCategoryWithVariables(Number(categoryId));
      const categoryData = response?.data || response;

      if (categoryData) {
        setSelectedCategoryDetails(categoryData);

        // Extract variables from the new endpoint response
        const variables = categoryData.variables || [];
        setCategoryVariables(variables);
      } else {
        setCategoryVariables([]);
      }
    } catch (_error: any) {
      toastService.error("Failed to load category variables");
      setCategoryVariables([]);
    }
  };

  // Calculate variable amounts based on base salary and percentages
  const calculateVariableAmounts = (baseSal: number): Record<string, number> => {
    const calculations: Record<string, number> = {};

    categoryVariables.forEach((variable: any) => {
      let amount = 0;
      const variableId = variable.variableId || variable.id;
      
      if (baseSal && baseSal > 0) {
        const value = parseFloat(variable.value || 0);
        // Legacy categories have no type; they were entered as percentages, so keep that reading.
        const valueType = variable.valueType || "PERCENTAGE";
        amount = valueType === "FIXED" ? value : (baseSal * value) / 100;
      }

      calculations[`calc_${variableId}`] = Math.round(amount * 100) / 100; // Round to 2 decimals
    });

    return calculations;
  };

  // Handle base salary change for a specific employee
  const handleBaseSalaryChange = (empNo: string, newBaseSalary: string) => {
    const salaryNum = parseFloat(newBaseSalary) || 0;

    setEmployees((prevEmployees) =>
      prevEmployees.map((emp) => {
        if (emp.empNo === empNo) {
          let updates: any = { baseSalary: salaryNum };
          if (isPercentageMode) {
            const calculations = calculateVariableAmounts(salaryNum);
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
          if (emp.baseSalary && emp.baseSalary > 0) {
            const calculations = calculateVariableAmounts(emp.baseSalary);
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
    if (!branchId || !salaryCategoryId || !effectiveDate) {
      toastService.error("Branch, Category, and Effective Date are mandatory before applying filters.");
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
        accommodationId: values.accommodation,
        unassignedSalaryOnly: true,
      });

      if (response.status && response.data) {
        const dataContent = response.data.content || [];
        if (dataContent.length === 0) {
          toastService.info("No employees found matching your filters.");
        }

        const employeesWithFilters = dataContent.map((emp: any) => {
          const result: any = {
            ...emp,
            // For Worker category: auto-fill baseSalary from grade salary
            // For other categories: initialize to 0 (user enters manually)
            baseSalary: isWorkerCategory ? (emp.gradeSalary || 0) : 0,
          };

          // Initialize calculated variable amounts as 0 for category variables only
          categoryVariables.forEach((variable: any) => {
            const variableId = variable.variableId || variable.id;
            result[`calc_${variableId}`] = isWorkerCategory && (emp.gradeSalary || 0) > 0
              ? Math.round((((emp.gradeSalary || 0) * (parseFloat(variable.value || 0))) / 100) * 100) / 100
              : 0;
          });

          return result;
        });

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

    const effectiveDate = filterForm.getFieldValue("effectiveDate");
    if (!effectiveDate) {
      toastService.error("Please select an Effective Date before submitting");
      return;
    }

    setSubmitting(true);
    try {
      // For each selected employee, create an assignment with their individual base salary
      const createPromises = selectedEmployees.map(empNo => {
        const employee = employees.find(emp => emp.empNo === empNo);

        // For Worker category: use gradeSalary; for others: use manually entered baseSalary
        const salaryToUse = isWorkerCategory
          ? (employee?.gradeSalary || 0)
          : (employee?.baseSalary || 0);

        if (!employee || !salaryToUse || salaryToUse <= 0) {
          throw new Error(
            isWorkerCategory
              ? `Employee ${empNo} has no active grade salary. Please assign a work grade first.`
              : `Employee ${empNo} does not have a valid base salary set`
          );
        }

        const payload = {
          empNo: String(empNo),
          basicSalary: parseFloat(String(salaryToUse)),
          categoryId: Number(salaryCategoryId),
          effectiveDate: effectiveDate.format("YYYY-MM-DD"),
          isPercentageMode: isWorkerCategory ? false : isPercentageMode,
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

      toastService.success("Salary assignments submitted for approval");
      handleReset();
      if (targetEmpNo) {
        navigate(`/employee/view/${encodeURIComponent(targetEmpNo)}`);
      } else {
        navigate("/salary/assignment");
      }
    } catch (error: any) {
      const msg = error?.response?.data?.message || error?.message || "Failed to create assignments";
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
  const salaryCategoryOptions = mapOptions(categories);
  const genderOptions = genders.map((g) => ({
    label: g.lookupValue || g.name,
    value: g.lookupValue || g.name, // Usually gender uses value
  }));
  const accommodationOptions = mapOptions(accommodations);



  const employeeTableColumns = React.useMemo(() => {
    const baseColumns = [
      {
        title: "Employee No",
        dataIndex: "empNo",
        key: "empNo",
        width: 150,
        fixed: "left" as const,
      },
      {
        title: "Employee Name",
        dataIndex: "empName",
        key: "empName",
        width: 200,
        fixed: "left" as const,
        render: (text: string, record: Employee) => {
          const nameToDisplay = text || record.empName || `Employee ${record.empNo}`;
          return (
            <Flex align="center" gap="small">
              <span style={{ fontWeight: 500 }}>{nameToDisplay}</span>
              {!record.reportingTo && (
                <Tooltip title="Employee has no reporting manager assigned.">
                  <WarningOutlined style={{ color: "#faad14" }} />
                </Tooltip>
              )}
            </Flex>
          );
        },
      },
      {
        title: "Department",
        dataIndex: "department",
        key: "department",
        width: 150,
      },
      // Grade column — only for Worker category
      ...(isWorkerCategory ? [{
        title: "Grade",
        dataIndex: "gradeAssigned",
        key: "gradeAssigned",
        width: 130,
        render: (grade: string) =>
          grade
            ? <span style={{ fontWeight: 500, color: '#1890ff' }}>{grade}</span>
            : <span style={{ color: '#bbb' }}>—</span>,
      }] : []),
      {
        title: "Base Salary",
        dataIndex: "baseSalary",
        key: "baseSalary",
        width: 180,
        render: (baseSalary: number, record: Employee) => {
          if (isWorkerCategory) {
            // Non-editable display for Worker category — salary from grade assignment
            if (record.gradeSalary && record.gradeSalary > 0) {
              return (
                <span style={{ fontWeight: 500 }}>
                  ₹ {Number(record.gradeSalary).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              );
            }
            // Worker but no grade assigned
            return (
              <Tooltip title="No active work grade assigned. Please assign a grade first.">
                <Flex align="center" gap={4}>
                  <WarningOutlined style={{ color: "#faad14" }} />
                  <span style={{ color: '#999', fontSize: 12 }}>No grade salary</span>
                </Flex>
              </Tooltip>
            );
          }
          // Default: editable input for non-Worker categories
          return (
            <Input
              type="number"
              value={baseSalary || ""}
              onChange={(e) => handleBaseSalaryChange(record.empNo, e.target.value)}
              placeholder="Enter salary"
              min={0}
              step={0.01}
              style={{ width: "100%" }}
            />
          );
        },
      },
    ];

    // Display only selected category's variables - NO fallback to all variables
    const variableColumns = categoryVariables.map((variable: any) => {
      const variableId = variable.variableId || variable.id; // Support both new and legacy field names
      return {
        title: variable.variableName || variable.name,
        dataIndex: `calc_${variableId}`,
        key: `calc_${variableId}`,
        width: 150,
        render: (amount: number, record: Employee) => {
          if (isPercentageMode) {
            // Read-only display in percentage mode
            return (
              <span style={{ fontWeight: 500 }}>
                {amount ? `₹ ${Number(amount).toFixed(2)}` : "₹ 0.00"}
              </span>
            );
          } else {
            // Editable input in manual mode
            return (
              <Input
                type="number"
                value={amount || ""}
                onChange={(e) => handleVariableChange(record.empNo, variableId, e.target.value)}
                placeholder="Enter amount"
                min={0}
                step={0.01}
                style={{ width: "100%" }}
              />
            );
          }
        },
      };
    });

    return [...baseColumns, ...variableColumns];
  }, [categoryVariables, isPercentageMode, isWorkerCategory]);

  const canCreate = hasPermission("SALARY_ASSIGNMENT:CREATE");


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
  if (!canCreate) {
    return (
      <div style={{ padding: 24 }}>
        <Alert
          message="Access Denied"
          description="You do not have permission to create salary assignments."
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
                <Flex align="center" gap="large">
                  <span
                    onClick={() => navigate(-1)}
                    style={{ cursor: "pointer", color: "black", display: "flex", alignItems: "center", gap: "8px", fontSize: "16px", fontWeight: 500 }}
                  >
                    <ArrowLeftOutlined /> Back
                  </span>
                  <div>
                    <Title level={3} style={{ margin: 0 }}>
                      New Salary Assignment
                    </Title>
                    <Breadcrumb
                      style={{ marginTop: 4 }}
                      items={[
                        { title: <HomeOutlined />, onClick: () => navigate("/") },
                        { title: "Salary", onClick: () => navigate("/salary") },
                        { title: "Salary Assignments", onClick: () => navigate("/salary/assignment") },
                      ]}
                    />
                  </div>
                </Flex>
                <Flex gap="small" wrap="wrap">
                  <Button
                    icon={<PlusOutlined />}
                    onClick={() => navigate("/salary/assignment/increment")}
                  >
                    Salary Revision
                  </Button>
                  <Button
                    icon={<UnorderedListOutlined />}
                    onClick={() => navigate("/salary/assignment")}
                  >
                    View Assigned
                  </Button>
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
                    New Salary Assignment
                  </Title>
                  <Breadcrumb
                    style={{ marginTop: 4 }}
                    items={[
                      { title: <HomeOutlined />, onClick: () => navigate("/") },
                      { title: "Salary", onClick: () => navigate("/salary") },
                      { title: "Salary Assignments", onClick: () => navigate("/salary/assignment") },
                    ]}
                  />
                </div>
              </Flex>
              <Flex gap="small">
                <Button
                  icon={<PlusOutlined />}
                  onClick={() => navigate("/salary/assignment/increment")}
                >
                  Salary Revision
                </Button>
                <Button
                  icon={<UnorderedListOutlined />}
                  onClick={() => navigate("/salary/assignment")}
                >
                  View Assigned Employees
                </Button>
              </Flex>
            </Flex>
          )}
        </Col>
      </Row>

      <Card style={{ marginBottom: 24 }} styles={{ body: { padding: "16px" } }}>
        <Form form={filterForm} layout="vertical">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '16px' }}>
              <Form.Item name="branchId" label="Branch" style={{ marginBottom: 0 }} rules={[{ required: true, message: "Branch is required" }]}>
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
              <Form.Item name="salaryCategoryId" label="Category" rules={[{ required: true }]} style={{ marginBottom: 0 }}>
                <Select placeholder="Category" allowClear showSearch optionFilterProp="label" options={salaryCategoryOptions} style={{ width: "100%" }} />
              </Form.Item>
              <Form.Item name="effectiveDate" label="Effective Date" rules={[{ required: true }]} style={{ marginBottom: 0 }}>
                <DatePicker style={{ width: "100%" }} format="YYYY-MM-DD" />
              </Form.Item>
              <Form.Item name="gender" label="Gender" style={{ marginBottom: 0 }}>
                <Select placeholder="Gender" allowClear showSearch optionFilterProp="label" options={genderOptions} style={{ width: "100%" }} />
              </Form.Item>
              <Form.Item name="accommodation" label="Accommodation" style={{ marginBottom: 0 }}>
                <Select placeholder="Accommodation" allowClear showSearch optionFilterProp="label" options={accommodationOptions} style={{ width: "100%" }} />
              </Form.Item>
              <Form.Item label={<span style={{ visibility: "hidden" }}>Apply</span>} style={{ marginBottom: 0 }}>
                <Button
                  type="primary"
                  onClick={() => fetchEmployees(1, pagination.pageSize)}
                  icon={<SearchOutlined />}
                  block
                  loading={loading}
                  disabled={!isApplyEnabled}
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

      <Card 
        title={`Select Employees (${selectedEmployees.length} selected)`}
        extra={
          !isWorkerCategory && (
            <Flex align="center" gap="small">
              <Typography.Text strong>
                {isPercentageMode ? "With Percentage" : "Without Percentage"}
              </Typography.Text>
              <Switch 
                checked={isPercentageMode} 
                onChange={setIsPercentageMode} 
              />
            </Flex>
          )
        }
      >
        <Table
          rowSelection={{
            selectedRowKeys: selectedEmployees,
            onChange: (newSelectedRowKeys) => setSelectedEmployees(newSelectedRowKeys),
            getCheckboxProps: (record: Employee) => ({
              // Disable if no reporting manager, OR if Worker category with no grade salary
              disabled: !record.reportingTo || (isWorkerCategory && !(record.gradeSalary && record.gradeSalary > 0)),
            }),
          }}
          columns={employeeTableColumns}
          dataSource={employees}
          rowKey="empNo"
          size="small"
          loading={loading}
          pagination={false}
          scroll={{ x: 1200, y: 400 }}
        />
        <Row style={{ marginTop: 24 }} justify="end" gutter={16}>
          <Col>
            <Button onClick={() => navigate("/salary/assignment")}>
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
              Submit for Approval ({selectedEmployees.length} selected)
            </Button>
          </Col>
        </Row>
      </Card>
    </div>
  );
};

export default AddSalaryAssignment;


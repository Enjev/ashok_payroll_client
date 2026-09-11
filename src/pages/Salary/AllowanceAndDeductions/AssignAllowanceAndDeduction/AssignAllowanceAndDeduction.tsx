import React, { useEffect, useRef, useState } from "react";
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

  // ── Master-data cache ──────────────────────────────────────────────────────
  // Avoids re-fetching food rules, travel rules, reward rules, and attendance
  // summaries on every pagination page change. Invalidated when variable or
  // pay-month changes.
  const masterDataCacheKey = useRef<string | null>(null);
  const cachedFoodRules = useRef<any[]>([]);
  const cachedRuleEmpRateMap = useRef<Map<string, number>>(new Map());
  const cachedCatRuleRateMap = useRef<Map<number, number>>(new Map());
  const cachedRewardRules = useRef<any[]>([]);
  const cachedEmpAttendanceMap = useRef<Map<string, any>>(new Map());
  const cachedEmpLeaveMap = useRef<Map<string, number>>(new Map());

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

  /**
   * Fetches and caches master data needed for amount calculations.
   * Cache is keyed by `variableId-payMonth`. On a cache hit the function
   * returns immediately, making pagination page-changes free of extra API calls.
   *
   * Issue #1 (N+1): travel-rule emp-no calls are batched in groups of BATCH_SIZE
   * instead of firing all in parallel at once.
   */
  const fetchAndCacheMasterData = async (
    values: any,
    isMessFee: boolean,
    isBusFee: boolean,
    isAttendanceIncentive: boolean,
    cacheKey: string,
    emps: any[]
  ) => {
    // 1. Fetch missing attendance summaries FIRST (independent of global cacheKey)
    if (isMessFee || isBusFee || isAttendanceIncentive) {
      try {
        const selPayMonth = values.payMonth || dayjs();
        const year = selPayMonth.year();
        const month = selPayMonth.month() + 1;

        // If payMonth changed, clear the attendance map!
        if (masterDataCacheKey.current !== cacheKey) {
            cachedEmpAttendanceMap.current.clear();
            cachedEmpLeaveMap.current.clear();
        }

        const missingEmpNos = emps
            .map((e: any) => String(e.empNo).trim())
            .filter((empNo) => !cachedEmpAttendanceMap.current.has(empNo));

        if (missingEmpNos.length > 0) {
           const promises = missingEmpNos.map(empNo => 
               superAdmin.getMonthlyAttendanceSummaryForEmployee(empNo, year, month)
           );
           const results = await Promise.all(promises);
           results.forEach((res, idx) => {
               const empNoStr = missingEmpNos[idx];
               if (res?.data) {
                   const s = res.data;
                   cachedEmpAttendanceMap.current.set(empNoStr, s);
                   const leaves = (Number(s.leaveDays) || 0) + (Number(s.absentDays) || 0);
                   cachedEmpLeaveMap.current.set(empNoStr, leaves);
               } else {
                   cachedEmpAttendanceMap.current.set(empNoStr, null);
               }
           });
        }
      } catch (e) {
        console.warn("[MasterData] Failed to fetch monthly attendance summaries", e);
      }
    }

    if (masterDataCacheKey.current === cacheKey) return; // cache hit – skip

    // ── Optimistic lock: claim the cache key IMMEDIATELY before any async work.
    // This prevents a second concurrent caller (e.g. React StrictMode double-invoke
    // or rapid pagination clicks) from seeing a null key and starting a duplicate
    // fetch that cancels the in-flight request.
    masterDataCacheKey.current = cacheKey;

    // Reset all cache buckets before populating
    cachedFoodRules.current = [];
    cachedRuleEmpRateMap.current = new Map();
    cachedCatRuleRateMap.current = new Map();
    cachedRewardRules.current = [];
    // Attendance maps are managed above outside the lock


    try {

    // 1. Mess Fee – food deduction master rules
    if (isMessFee) {
      try {
        const fdRes = await superAdmin.searchFoodDeductions("", 0, 200);
        cachedFoodRules.current = fdRes?.data?.content || fdRes?.data || [];
      } catch (e) {
        console.warn("[MasterData] Failed to fetch food deductions", e);
      }
    }

    // 2. Bus Fee – travel deduction rules + per-employee rate mapping
    //    N+1 mitigation: requests are batched in groups of 5 instead of
    //    firing one request per rule all at once.
    if (isBusFee) {
      try {
        const tdRes = await superAdmin.searchTravelDeductions("", 0, 200);
        const travelRules: any[] = tdRes?.data?.content || tdRes?.data || [];
        const activeRules = travelRules.filter((r: any) => r.status !== 0);

        // Populate category-rate map synchronously (no extra API calls)
        activeRules.forEach((rule: any) => {
          const rate = Number(rule.deductionAmountPerDay || 0);
          if (rule.salaryCategory?.id && !cachedCatRuleRateMap.current.has(rule.salaryCategory.id)) {
            cachedCatRuleRateMap.current.set(rule.salaryCategory.id, rate);
          }
          if (rule.salaryCategoryId && !cachedCatRuleRateMap.current.has(rule.salaryCategoryId)) {
            cachedCatRuleRateMap.current.set(rule.salaryCategoryId, rate);
          }
        });

        // Fetch assigned emp nos in batches of 5 (N+1 mitigation)
        const BATCH_SIZE = 5;
        for (let i = 0; i < activeRules.length; i += BATCH_SIZE) {
          const batch = activeRules.slice(i, i + BATCH_SIZE);
          await Promise.all(
            batch.map(async (rule: any) => {
              const rate = Number(rule.deductionAmountPerDay || 0);
              try {
                const empNosRes = await superAdmin.getAssignedEmpNosForTravelDeduction(rule.id);
                const empNos = empNosRes?.data || empNosRes || [];
                if (Array.isArray(empNos)) {
                  empNos.forEach((eno: string) =>
                    cachedRuleEmpRateMap.current.set(String(eno).trim(), rate)
                  );
                }
              } catch (err) {
                console.warn(`[MasterData] Failed to fetch emp nos for travel rule ${rule.id}`, err);
              }
            })
          );
        }
      } catch (e) {
        console.warn("[MasterData] Failed to fetch travel deductions", e);
      }
    }

    // 3. Attendance Incentive – reward rules
    if (isAttendanceIncentive) {
      try {
        const arRes = await superAdmin.searchAttendanceRewards("", 0, 200);
        cachedRewardRules.current = arRes?.data?.content || arRes?.data || [];
      } catch (e) {
        console.warn("[MasterData] Failed to fetch attendance rewards", e);
      }
    }

    } catch (unexpectedError) {
      // If anything throws outside the individual try/catch blocks, reset the
      // optimistic lock so the next call can retry instead of silently returning
      // a stale/empty cache.
      console.warn("[MasterData] Unexpected error during fetch, resetting cache key", unexpectedError);
      masterDataCacheKey.current = null;
    }
  };

  const fetchEmployees = async (page = 1, pageSize = 10) => {
    // Validate mandatory filters: Branch, Salary Category, Variable Type, Variable Name
    if (!branchId || !salaryCategoryId || !selectedVariableType || !selectedVariableId) {
      toastService.error("Branch, Salary Category, Variable Type, and Variable Name are mandatory filters.");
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
        accommodationId: values.accommodation,
        effectiveFromDate: values.payMonth?.format("YYYY-MM-01"),
      });

      if (response.status && response.data) {
        const dataContent = response.data.content || [];
        if (dataContent.length === 0) {
           toastService.info("No employees found matching your filters.");
        }

        const selectedVar = 
          categoryVariables.find((v: any) => (v.variableId || v.id) === values.variableName) ||
          allVariables.find((v) => v.id === values.variableName);
        const displayVarName = selectedVar?.variableName || (values.variableName ? String(values.variableName) : "-");
        const normVarName = (selectedVar?.variableName || "").trim().toLowerCase();

        const isMessFee = normVarName.includes("mess fee") || normVarName.includes("food deduction");
        const isBusFee = normVarName.includes("bus fee") || normVarName.includes("travel fee") || normVarName.includes("travel deduction");
        const isAttendanceIncentive = normVarName.includes("attendance incentive") || normVarName.includes("attendance reward");

        // Fetch and cache master data (rates, attendance summaries).
        // On a cache hit this is a no-op — safe to call on every page change.
        const masterKey = `${values.variableName}-${values.payMonth?.format("YYYY-MM") ?? "current"}`;
        await fetchAndCacheMasterData(values, isMessFee, isBusFee, isAttendanceIncentive, masterKey, dataContent);

        // Pull resolved values from cache refs (Maps are passed by reference, so
        // getEmpAmount will always read the latest populated data)
        const foodRules = cachedFoodRules.current;
        const ruleEmpRateMap = cachedRuleEmpRateMap.current;
        const rewardRules = cachedRewardRules.current;
        const empAttendanceMap = cachedEmpAttendanceMap.current;
        const empLeaveMap = cachedEmpLeaveMap.current;

        // Check if master rules are configured for the selected category/employees
        if (isMessFee) {
          const hasFoodRuleForCategory = foodRules.some(
            (r: any) =>
              (r.status === 1 || r.status === undefined) &&
              (r.salaryCategoryId === values.salaryCategoryId || r.salaryCategory?.id === values.salaryCategoryId)
          );
          if (!hasFoodRuleForCategory) {
            toastService.warning("No Food Deduction settings configured for this salary category.");
            setEmployees([]);
            setSelectedEmployees([]);
            setPagination((prev) => ({ ...prev, total: 0 }));
            return;
          }
        }

        if (isBusFee) {
          const anyHasTravelRoute = dataContent.some((e: any) =>
            ruleEmpRateMap.has(String(e.empNo).trim())
          );
          if (!anyHasTravelRoute) {
            toastService.warning("No Travel Deduction routes assigned for the selected employees.");
            setEmployees([]);
            setSelectedEmployees([]);
            setPagination((prev) => ({ ...prev, total: 0 }));
            return;
          }
        }

        if (isAttendanceIncentive) {
          const hasRewardRuleForCategory = rewardRules.some(
            (r: any) =>
              (r.status === 1 || r.status === undefined) &&
              (r.salaryCategoryId === values.salaryCategoryId || r.salaryCategory?.id === values.salaryCategoryId)
          );
          if (!hasRewardRuleForCategory) {
            toastService.warning("No Attendance Reward settings configured for this salary category.");
            setEmployees([]);
            setSelectedEmployees([]);
            setPagination((prev) => ({ ...prev, total: 0 }));
            return;
          }
        }

        // Helper calculations per employee
        const getEmpAmount = (emp: any) => {
          if (isMessFee) {
            const empCatId = emp.jobDetail?.salaryCategoryId || emp.salaryCategoryId || emp.categoryId;
            const empAccomId = emp.jobDetail?.accommodationId ?? emp.accommodationId;
            const empAccom = (empAccomId || emp.accommodation) ? 1 : 0;
            // STRICT MATCH: Only matching salary category AND accommodation (NO fallback to other categories)
            const rule = foodRules.find(
              (r: any) =>
                (r.status === 1 || r.status === undefined) &&
                (r.salaryCategoryId === empCatId || r.salaryCategory?.id === empCatId) &&
                (r.accommodationProvided === undefined ||
                 r.accommodationProvided === empAccom ||
                 (empAccomId != null && (r.accommodationProvided === empAccomId || Number(r.accommodationProvided) === Number(empAccomId))))
            );
            if (!rule) return { amount: 0, detail: "No food deduction settings for category & accommodation" };

            const dailyRate = Number(rule.deductionAmountPerDay || 0);
            if (dailyRate <= 0) return { amount: 0, detail: "Daily rate is 0" };

            const empNoStr = String(emp.empNo).trim();
            const attend = empAttendanceMap.get(empNoStr);

            if (!attend) {
              return { amount: 0, detail: "⚠ No attendance data for this month" };
            }

            const presentDays = (Number(attend.presentDays) || 0) + (Number(attend.holidayWorkedDays) || 0);
            let deductDays = 0;

            const deductOnPresent = rule.deductOnPresent !== undefined ? rule.deductOnPresent : 1;
            if (deductOnPresent === 1) {
              deductDays += presentDays;
            }
            if (rule.deductOnAbsent === 1) {
              deductDays += (Number(attend?.absentDays) || 0);
            }

            const total = Math.round(dailyRate * deductDays * 100) / 100;
            return {
              amount: total,
              detail: `${deductDays} days × ₹${dailyRate.toFixed(2)}/day`
            };
          }

          if (isBusFee) {
            const empNoStr = String(emp.empNo).trim();
            // STRICT MATCH: ONLY employees with an assigned travel route (NO category fallback)
            if (!ruleEmpRateMap.has(empNoStr)) {
              return { amount: 0, detail: "No travel route assigned" };
            }
            const dailyRate = ruleEmpRateMap.get(empNoStr) ?? 0;
            if (dailyRate <= 0) return { amount: 0, detail: "Travel daily rate is 0" };

            const attend = empAttendanceMap.get(empNoStr);
            if (!attend) {
              return { amount: 0, detail: "⚠ No attendance data for this month" };
            }
            const presentDays = (Number(attend.presentDays) || 0) + (Number(attend.holidayWorkedDays) || 0);
            const total = Math.round(dailyRate * presentDays * 100) / 100;

            return {
              amount: total,
              detail: `${presentDays} days × ₹${dailyRate.toFixed(2)}/day`
            };
          }

          if (isAttendanceIncentive) {
            const empNoStr = String(emp.empNo).trim();
            const empLeaves = empLeaveMap.get(empNoStr) ?? 0;
            const empCatId = emp.jobDetail?.salaryCategoryId || emp.salaryCategoryId || emp.categoryId;
            // STRICT MATCH: Only matching salary category (NO fallback to other categories)
            const rule = rewardRules.find(
              (r: any) =>
                (r.status === 1 || r.status === undefined) &&
                (r.salaryCategoryId === empCatId || r.salaryCategory?.id === empCatId) &&
                empLeaves >= Number(r.minLeaves) &&
                empLeaves <= Number(r.maxLeaves)
            );
            const reward = rule ? Number(rule.rewardAmount || 0) : 0;
            return {
              amount: reward,
              detail: rule ? `Rule (${rule.minLeaves}-${rule.maxLeaves} leaves, emp had ${empLeaves})` : `Leaves: ${empLeaves} (No reward)`
            };
          }

          const parsed = values.amount !== undefined && values.amount !== "" ? parseFloat(values.amount) : "-";
          return {
            amount: parsed,
            detail: undefined
          };
        };

        // Add Variable Name, Amount, and Effective From Date to each employee
        let employeesWithFilters = dataContent.map((emp: any) => {
          const calc = getEmpAmount(emp);
          return {
            ...emp,
            department: emp.department || emp.jobDetail?.department || "-",
            variableName: displayVarName,
            variableId: selectedVar?.id || values.variableName,
            amount: typeof calc === "object" ? calc.amount : calc,
            calculationDetail: typeof calc === "object" ? calc.detail : undefined,
            effectiveFromDate: values.payMonth?.format("YYYY-MM-01") || dayjs().format("YYYY-MM-01"),
            payMonth: values.payMonth?.format("YYYY-MM") || dayjs().format("YYYY-MM"),
          };
        });

        // If master variable, filter out non-applicable / 0-amount employees completely
        if (isMasterVariable) {
          employeesWithFilters = employeesWithFilters.filter((emp: any) => {
            const amt = typeof emp.amount === "number" ? emp.amount : parseFloat(emp.amount);
            return !isNaN(amt) && amt > 0;
          });

          if (employeesWithFilters.length === 0) {
            toastService.info("No eligible employees found for this allowance/deduction.");
          }
        }

        setEmployees(employeesWithFilters);
        setAppliedFilters(values);
        setPagination({
          current: (response.data.currentPage || 0) + 1,
          pageSize: response.data.pageSize || pageSize,
          total: isMasterVariable ? employeesWithFilters.length : (response.data.totalElements || 0),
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
    // Invalidate master-data cache so next search starts fresh
    masterDataCacheKey.current = null;
  };

  const handleSalaryCategoryChange = () => {
    // Reset dependent fields when salary category changes
    filterForm.setFieldValue("variableType", undefined);
    filterForm.setFieldValue("variableName", undefined);
    filterForm.setFieldValue("amount", undefined);
    masterDataCacheKey.current = null;
  };

  const handleVariableTypeChange = () => {
    // Reset variable name selection when type changes
    filterForm.setFieldValue("variableName", undefined);
    filterForm.setFieldValue("amount", undefined);
    masterDataCacheKey.current = null;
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
    // Invalidate cache whenever the user picks a different variable
    masterDataCacheKey.current = null;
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

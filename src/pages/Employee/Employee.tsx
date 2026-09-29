import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Button,
  Card,
  Col,
  Breadcrumb,
  Flex,
  Grid,
  Input,
  Pagination,
  Switch,
  Row,
  Space,
  Table,
  Tag,
  Typography,
  Spin,
  Select,
  Modal,
  Tabs,
  Tooltip,
  AutoComplete,
} from "antd";
import {
  PlusOutlined,
  EyeOutlined,
  EditOutlined,
  ArrowLeftOutlined,
  SearchOutlined,
  ReloadOutlined,
  TableOutlined,
  AppstoreOutlined,
  HomeOutlined,
  RiseOutlined,
  FileExcelOutlined,
  ExportOutlined,
  DownloadOutlined,
} from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import "./Employee.css";
import { superAdmin } from "../../services/api.services";
import toastService from "../../utils/toastService";
import { usePermissions } from "../../hooks/usePermission";

import { usePageTitle } from "../../hooks/usePageTitle";
import ExcelImportTab from "./AddEmployee/ExcelImportTab";
import RefreshableImg from "../../components/RefreshableImg";
import BulkExportModal, { BULK_EXPORT_MAX } from "./BulkExportModal";

const { Title } = Typography;
const { useBreakpoint } = Grid;

interface EmployeeRecord {
  empNo: string; // Backend field name
  empName: string; // Backend field name
  email: string; // Backend field name
  mobileNo?: string; // Backend field name
  department?: string; // Backend field name
  designation?: string; // Backend field name
  branchName?: string; // Backend field name
  gender?: string;
  dob?: string;
  dateOfJoining?: string;
  // Legacy fields for backward compatibility
  employeeId?: number;
  employeeNo?: string;
  employeeName?: string;
  employeeMail?: string;
  employeeDepartment?: string;
  employeeDesignation?: string;
  employeePhone?: string;
  status?: string; // "DRAFT", "ACTIVE", "INACTIVE"
  employeePhotoId?: string;
  photo?: string;
}

const initialMockData: EmployeeRecord[] = [];

const Employee: React.FC = () => {
  const navigate = useNavigate();
  const screens = useBreakpoint();
  const { hasPermission, hasAnyPermission, checkUrlAccess, isLoading } = usePermissions();
  const isMobile = !screens.md;
  // Any of the five EMPLOYEE view scopes grants list access; the server narrows rows to the
  // user's branch/division/department for the scoped ops, so the client only needs "can view".
  const canViewEmployees = hasAnyPermission(["EMPLOYEE:VIEW_ALL", "EMPLOYEE:VIEW_BRANCHWISE", "EMPLOYEE:VIEW_DIVISIONWISE", "EMPLOYEE:VIEW_DEPARTMENTWISE", "EMPLOYEE:VIEW_OWN"]);
  // Opening the detail profile is its own operation: list access alone must not
  // reveal the full profile, and detail access alone must not allow mutations.
  const canViewDetail = hasPermission("EMPLOYEE:VIEW_DETAIL");
  const canExportEmployees = hasPermission("EMPLOYEE:EXPORT");
  usePageTitle("Employees");
  const [searchText, setSearchText] = useState("");
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);

  const [employees, setEmployees] = useState<EmployeeRecord[]>(initialMockData);
  const [loading, setLoading] = useState(false);
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0,
  });
  const [viewMode, setViewMode] = useState<"table" | "card">("table");
  const [departments, setDepartments] = useState<any[]>([]);
  const [designations, setDesignations] = useState<any[]>([]);
  const [divisions, setDivisions] = useState<any[]>([]);
  const [salaryCategories, setSalaryCategories] = useState<any[]>([]);
  const [selectedDept, setSelectedDept] = useState<number | null>(null);
  const [selectedDesig, setSelectedDesig] = useState<number | null>(null);
  const [selectedDivision, setSelectedDivision] = useState<number | null>(null);
  const [selectedSalaryCategory, setSelectedSalaryCategory] = useState<number | null>(null);
  const [selectedBranch, setSelectedBranch] = useState<number | null>(null);
  const [branches, setBranches] = useState<any[]>([]);
  const [genders, setGenders] = useState<any[]>([]);
  const [selectedGender, setSelectedGender] = useState<string | null>(null);
  const [accommodations, setAccommodations] = useState<any[]>([]);
  const [selectedAccommodation, setSelectedAccommodation] = useState<number | null>(null);
  const [empOptions, setEmpOptions] = useState<{ value: string; label: string }[]>([]);
  const [selectedStatus, setSelectedStatus] = useState<string | null>(null);
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);
  const [isBulkExportOpen, setIsBulkExportOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"ACTIVE" | "INACTIVE">("ACTIVE");
  const [downloadingEmpNo, setDownloadingEmpNo] = useState<string | null>(null);

  const handleEmpSearch = async (value: string) => {
    setSearchText(value);
    if (value && value.trim().length >= 2) {
      try {
        const res = await superAdmin.searchEmployeesQuickDebounced(
          value.trim(),
          selectedDept,
          selectedDesig,
          selectedBranch
        );
        const raw = res?.data || (Array.isArray(res) ? res : []);
        if (Array.isArray(raw)) {
          setEmpOptions(
            raw.map((e: any) => ({
              value: e.empNo || e.employeeNo || String(e.id),
              label: `${e.empNo || e.employeeNo || e.id} - ${e.empName || e.name || ""}`.trim(),
            }))
          );
        }
      } catch {}
    } else {
      setEmpOptions([]);
    }
  };

  const openEditModal = (record: EmployeeRecord) => {
    if (!hasAnyPermission(["EMPLOYEE:UPDATE", "EMPLOYEE:UPDATE_OWN"])) {
      toastService.error("You do not have permission to edit employees");
      return;
    }
    const identifier = record.empNo || record.employeeNo;
    if (identifier) navigate(`/employee/view/${identifier}`);
  };

  useEffect(() => {
    // Initial fetch
    if (!isLoading && canViewEmployees) {
      fetchEmployees(1, pagination.pageSize, null, null, null, null, null, null, "ACTIVE");
      fetchLookups();
    }
  }, [isLoading]);

  // Auto-search when search text is 3+ characters (Quick Search)
  useEffect(() => {
    if (isLoading || !canViewEmployees) return;

    const trimmedSearch = searchText.trim();
    
    // Only trigger API if search has 3+ characters
    if (trimmedSearch.length >= 3) {
      const timer = setTimeout(() => {
        // Quick search resets to page 1
        fetchEmployees(1, pagination.pageSize, selectedDept, selectedDesig, selectedBranch, selectedDivision, selectedSalaryCategory, selectedStatus, activeTab);
      }, 500); // Debounce 500ms

      return () => clearTimeout(timer);
    } else if (trimmedSearch.length === 0) {
      // If search is cleared, reset to initial state
      const timer = setTimeout(() => {
        fetchEmployees(1, pagination.pageSize, selectedDept, selectedDesig, selectedBranch, selectedDivision, selectedSalaryCategory, selectedStatus, activeTab);
      }, 500);

      return () => clearTimeout(timer);
    }
  }, [searchText, activeTab]);
  const fetchLookups = async () => {
    try {
      const results = await Promise.allSettled([
        superAdmin.getCommonLookups("DEPT"),
        superAdmin.getCommonLookups("DESG"),
        superAdmin.getActiveBranches(),
        superAdmin.getDivisions(),
        superAdmin.getAllCategories(),
        superAdmin.getCommonLookups("GENDER"),
        superAdmin.getCommonLookups("ACCOMMODATION"),
      ]);

      const [deptResSettled, desigResSettled, branchResSettled, divisionResSettled, salaryCatResSettled, genderResSettled, accomResSettled] = results;

      const extractApiData = (response: any) => {
        if (!response) return [];
        if (Array.isArray(response)) return response;
        if (response.data !== undefined && Array.isArray(response.data)) return response.data;
        if (response.data !== undefined && response.data.content !== undefined && Array.isArray(response.data.content)) return response.data.content;
        return response;
      };

      const processLookup = (res: any) => {
        const raw = extractApiData(res);
        return raw.map((item: any) => ({
          id: item.lookupId ?? item.id ?? item.value,
          name: item.lookupValue ?? item.name ?? item.label ?? item.value
        })).filter((item: any) => item.id != null && item.name != null);
      };

      // Handle Department Response
      if (deptResSettled.status === "fulfilled") {
        const res = deptResSettled.value;
        if (res.status) setDepartments(processLookup(res));
        else toastService.error(res.errmessage || "Failed to fetch departments");
      } else {
        toastService.error("Unable to reach departments endpoint");
      }

      // Handle Designation Response
      if (desigResSettled.status === "fulfilled") {
        const res = desigResSettled.value;
        if (res.status) setDesignations(processLookup(res));
        else toastService.error(res.errmessage || "Failed to fetch designations");
      } else {
        toastService.error("Unable to reach designations endpoint");
      }

      // Handle Branch Response
      if (branchResSettled.status === "fulfilled") {
        const res = branchResSettled.value;
        if (res.status) {
          setBranches(extractApiData(res).map((b: any) => ({
            id: b.branchId || b.id,
            name: b.branchName || b.name
          })));
        } else {
          toastService.error(res.errmessage || "Failed to fetch branches");
        }
      } else {
        toastService.error("Unable to reach branches endpoint");
      }

      // Handle Division Response
      if (divisionResSettled.status === "fulfilled") {
        const res = divisionResSettled.value;
        if (res.status) {
          setDivisions(extractApiData(res).map((d: any) => ({
            id: d.divisionId || d.id || d.lookupId,
            name: d.divisionName || d.name || d.lookupValue
          })));
        } else {
          toastService.error(res.errmessage || "Failed to fetch divisions");
        }
      } else {
        toastService.error("Unable to reach divisions endpoint");
      }

      // Handle Salary Category Response
      if (salaryCatResSettled.status === "fulfilled") {
        const res = salaryCatResSettled.value;
        if (res.status) {
          setSalaryCategories(extractApiData(res).map((c: any) => ({
            id: c.categoryId || c.id,
            name: c.categoryName || c.name
          })));
        } else {
          toastService.error(res.errmessage || "Failed to fetch salary categories");
        }
      } else {
        toastService.error("Unable to reach salary categories endpoint");
      }

      // Handle Gender Response
      if (genderResSettled && genderResSettled.status === "fulfilled") {
        const parsed = processLookup(genderResSettled.value);
        setGenders(parsed.length > 0 ? parsed : [
          { id: "Male", name: "Male" },
          { id: "Female", name: "Female" },
          { id: "Other", name: "Other" }
        ]);
      }

      // Handle Accommodation Response
      if (accomResSettled && accomResSettled.status === "fulfilled") {
        setAccommodations(processLookup(accomResSettled.value));
      }
    } catch (error) {
      console.error("Error fetching lookups:", error);
      toastService.error("An unexpected error occurred while fetching lookups");
    }
  };


  // Fetch employees
  const fetchEmployees = async (
    page: number = 1,
    size: number = 10,
    deptId: number | null = null,
    desigId: number | null = null,
    branchId: number | null = null,
    divisionId: number | null = null,
    categoryId: number | null = null,
    status: string | null = null,
    tab: "ACTIVE" | "INACTIVE" = activeTab,
    genderVal: string | null = null,
    accommodationVal: number | null = null
  ) => {
    if (!canViewEmployees) return;
    
    // Validation: Ensure search text has at least 3 characters if provided
    const trimmedSearch = searchText.trim();
    if (trimmedSearch.length > 0 && trimmedSearch.length < 3) {
      setLoading(false);
      return; // Block API call silently
    }
    
    setLoading(true);
    try {
      // Determine effective status:
      // If status is passed explicitly (non-empty), use it.
      // Else if selectedStatus is set in the filter, use it.
      // Otherwise default to the selected tab ('ACTIVE' / 'INACTIVE').
      const effectiveStatus = status !== null
        ? (status === "" ? (tab === "ACTIVE" ? "ACTIVE" : "INACTIVE") : status)
        : (selectedStatus || (tab === "ACTIVE" ? "ACTIVE" : "INACTIVE"));

      const request = {
        gridProperties: { pageNumber: page, pageSize: size },
        search: { searchTerm: trimmedSearch || undefined },
        departmentId: deptId !== null ? (deptId === -1 ? undefined : deptId) : (selectedDept || undefined),
        designationId: desigId !== null ? (desigId === -1 ? undefined : desigId) : (selectedDesig || undefined),
        branchId: branchId !== null ? (branchId === -1 ? undefined : branchId) : (selectedBranch || undefined),
        divisionId: divisionId !== null ? (divisionId === -1 ? undefined : divisionId) : (selectedDivision || undefined),
        categoryId: categoryId !== null ? (categoryId === -1 ? undefined : categoryId) : (selectedSalaryCategory || undefined),
        gender: genderVal !== null ? (genderVal || undefined) : (selectedGender || undefined),
        accommodationId: accommodationVal !== null ? (accommodationVal || undefined) : (selectedAccommodation || undefined),
        status: effectiveStatus,
      };

      const response = await superAdmin.getAllEmployees(request);

      if (response.status && response.data) {
        // Backend returns: { content, totalElements, totalPages, page, size }
        setEmployees(response.data.content || []);
        setPagination({
          current: (response.data.page ?? 0) + 1, // Convert 0-based to 1-based
          pageSize: response.data.size ?? size,
          total: response.data.totalElements || 0,
        });
      } else {
        toastService.error(response.errmessage || "Failed to fetch employees");
      }
    } catch (error: any) {
      toastService.error(error || "Failed to fetch employees");
      console.error("Error fetching employees:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleTabChange = (key: string) => {
    const newTab = key as "ACTIVE" | "INACTIVE";
    setActiveTab(newTab);
    setSelectedStatus(null);
    setSelectedRowKeys([]);
    setPagination((prev) => ({ ...prev, current: 1 }));
    fetchEmployees(1, pagination.pageSize, selectedDept, selectedDesig, selectedBranch, selectedDivision, selectedSalaryCategory, null, newTab);
  };

  const handleDownloadRelievingOrder = async (record: EmployeeRecord) => {
    const empNo = record.empNo || record.employeeNo;
    if (!empNo) {
      toastService.error("Employee number not found");
      return;
    }

    try {
      setDownloadingEmpNo(empNo);
      toastService.info(`Generating Relieving Order for ${empNo}...`);
      const blob = await superAdmin.downloadRelievingOrder(empNo);
      
      const url = window.URL.createObjectURL(new Blob([blob], { type: "application/pdf" }));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `Relieving_Order_${empNo}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.parentNode?.removeChild(link);
      window.URL.revokeObjectURL(url);

      toastService.success("Relieving Order downloaded successfully");
    } catch (error: any) {
      console.error("Error downloading relieving order:", error);
      toastService.error(typeof error === "string" ? error : "Failed to download Relieving Order");
    } finally {
      setDownloadingEmpNo(null);
    }
  };

  // Bulk export "all matching" needs every empNo the active filters yield, not
  // just the page the table happens to be showing, so walk the pages.
  const fetchFilteredEmpNos = async (): Promise<string[]> => {
    const trimmedSearch = searchText.trim();
    const empNos: string[] = [];
    let page = 1;
    let totalElements = 0;

    const effectiveStatus = selectedStatus || (activeTab === "ACTIVE" ? "ACTIVE" : "INACTIVE");

    do {
      const request = {
        gridProperties: { pageNumber: page, pageSize: 500 },
        search: { searchTerm: trimmedSearch || undefined },
        departmentId: selectedDept || undefined,
        designationId: selectedDesig || undefined,
        branchId: selectedBranch || undefined,
        divisionId: selectedDivision || undefined,
        categoryId: selectedSalaryCategory || undefined,
        status: effectiveStatus,
      };

      const response = await superAdmin.getAllEmployees(request);
      if (!response?.status || !response.data) {
        throw response?.errmessage || "Failed to fetch employees for bulk export";
      }

      const rows: EmployeeRecord[] = response.data.content || [];
      if (rows.length === 0) break;

      rows.forEach((row) => {
        const identifier = row.empNo || row.employeeNo;
        if (identifier) empNos.push(identifier);
      });

      totalElements = response.data.totalElements || 0;
      page += 1;
      // One past the cap is enough for the server to reject the run with its
      // own message instead of us pulling thousands of rows for nothing.
    } while (empNos.length < totalElements && empNos.length <= BULK_EXPORT_MAX);

    return empNos;
  };

  const handleBulkExportClick = () => {
    if (!hasAnyPermission(["EMPLOYEE:EXPORT", "EMPLOYEE:UPDATE"])) {
      toastService.error("You do not have permission to export employee reports");
      return;
    }
    setIsBulkExportOpen(true);
  };

  const handleSearchClick = () => {
    // Apply button triggers search with current filters + search text
    fetchEmployees(1, pagination.pageSize, selectedDept, selectedDesig, selectedBranch, selectedDivision, selectedSalaryCategory, selectedStatus, activeTab, selectedGender, selectedAccommodation);
  };

  // Pagination
  const handleTableChange = (page: number, pageSize?: number) => {
    fetchEmployees(page, pageSize || pagination.pageSize, selectedDept, selectedDesig, selectedBranch, selectedDivision, selectedSalaryCategory, selectedStatus, activeTab, selectedGender, selectedAccommodation);
  };

  const handleResetClick = () => {
    setSearchText("");
    setSelectedRowKeys([]);
    setSelectedDept(null);
    setSelectedDesig(null);
    setSelectedBranch(null);
    setSelectedDivision(null);
    setSelectedSalaryCategory(null);
    setSelectedGender(null);
    setSelectedAccommodation(null);
    setSelectedStatus(null);
    setEmpOptions([]);
    fetchEmployees(1, pagination.pageSize, null, null, null, null, null, null, activeTab, null, null);
  };

  const openViewModal = (record: EmployeeRecord) => {
    const identifier = record.empNo || record.employeeNo;
    if (!identifier) {
      toastService.error("Unable to load employee details.");
      return;
    }
    navigate(`/employee/view/${identifier}`);
  };

  const handleAddEmployeeClick = () => {
    navigate("/employee/add");
  };

  const handlePromoteEmployeeClick = () => {
    navigate("/employee/promotion");
  };



  const statusColor = (status: number) => (status === 1 ? "success" : "error");

  const getStatusText = (status: string): string => {
    if (status === "DRAFT") return "Draft";
    if (status === "INACTIVE") return "Inactive";
    return "Active";
  };

  const formatPhone = (phone?: string) => {
    if (!phone) return "-";
    return phone;
  };

  const getFullName = (emp: Partial<EmployeeRecord>): string => {
    // Backend returns empName as full name
    return emp.empName || emp.employeeName || "";
  };

  // Transform backend API response to ViewEmployeeModal format
  const transformEmployeeDataForView = (apiResponse: any) => {
    if (!apiResponse) return null;

    console.log('API Response for Transformation:', apiResponse);

    // Helper to safely get nested properties, checking alternative names
    const get = (obj: any, key: string, altKey?: string) => {
      if (!obj) return undefined;
      return obj[key] !== undefined ? obj[key] : (altKey ? obj[altKey] : undefined);
    };

    // Helper to extract list data regardless of naming (singular/plural)
    const getList = (obj: any, key: string, altKey?: string) => {
      const val = get(obj, key, altKey);
      return Array.isArray(val) ? val : [];
    };

    // Helper to extract object data regardless of naming
    const getObj = (obj: any, key: string, altKey?: string) => {
      return get(obj, key, altKey) || {};
    };

    const contact = getObj(apiResponse, 'contactDetail', 'contactDetails');
    const fitness = getObj(apiResponse, 'fitnessDetail', 'fitnessDetails');
    const job = getObj(apiResponse, 'jobDetail', 'jobDetails');
    const bank = getObj(apiResponse, 'bankDetail', 'bankDetails');
    const benefit = getObj(apiResponse, 'benefitDetail', 'benefitDetails');

    // Arrays - standard assumes plural in DTO, but we check singular just in case
    const educationList = getList(apiResponse, 'educationDetails', 'educationDetail');
    const experienceList = getList(apiResponse, 'experienceDetails', 'experienceDetail');
    const familyList = getList(apiResponse, 'familyDetails', 'familyDetail');
    const kycList = getList(apiResponse, 'kycDetails', 'kycDetail');
    const addressList = contact.addressText ? [{
      addressType: "Permanent",
      address: contact.addressText || "",
      townPostal: contact.pincode || "",
      district: "",
      state: contact.location || "",
      nation: "",
    }] : [];


    const transformed = {
      // Basic employee information
      employee: {
        employeeNo: apiResponse.empNo || "",
        employeePhotoId: apiResponse.photo || "",
        firstName: apiResponse.empName || "",
        middleName: "", // Backend DTO doesn't have middle name
        lastName: "",   // Backend DTO doesn't have separately
        gender: apiResponse.gender || "",
        dateOfBirth: apiResponse.dob || "",
        emailId: contact.emailId || "",
        mobileCountryCode: "",
        mobile: contact.mobileNo || "",
        altMobileCountryCode: "",
        altMobile: contact.resMobileNo || "",
        maritalStatus: apiResponse.maritalStatus || "",
        nationality: apiResponse.nationality || "",
        state: apiResponse.nativeState || "",
        motherTongue: apiResponse.motherTongue || "",
      },

      // Fitness information
      employeeFitness: {
        bloodGroup: fitness.bloodGroup || "",
        height: fitness.height || "",
        weight: fitness.weight || "",
        identificationMark1: fitness.idMark1 || "",
        identificationMark2: fitness.idMark2 || "",
        physicalChallenge: fitness.physicalChallenge ? "Yes" : "No",
        handicapCategory: fitness.handicapCategory || "",
      },

      // Job information
      employeeJob: {
        dateOfJoining: job.dateOfJoining || "",
        category: job.category || "",
        division: job.division || "",
        department: job.department || "",
        designation: job.designation || "",
      },

      // Education details
      employeeEducation: educationList.map((edu: any) => ({
        qualification: edu.qualification || "",
        score: edu.score || "",
        department: edu.department || "",
        institution: edu.institute || "",
        universityBoard: edu.institute || "",
        yearOfPass: edu.yearPass || "",
      })),

      // Experience details
      employeeExperience: experienceList.map((exp: any) => ({
        designation: exp.designation || "",
        company: exp.company || "",
        responsibility: exp.responsibility || "",
        period: exp.period || "",
        salary: exp.salary || "",
        specialitySkill: exp.specialitySkill || "",
      })),

      // Benefits information
      employeeBenefits: {
        pf: benefit.isPf ? "Yes" : "No",
        esi: benefit.isEsi ? "Yes" : "No",
        voluntaryPfPercent: benefit.volPfPct !== null && benefit.volPfPct !== undefined ? benefit.volPfPct : "",
        travel: benefit.isTravel ? "Yes" : "No",
        food: benefit.isFood ? "Yes" : "No",
        residence: benefit.isResidence ? "Yes" : "No",
      },

      // Address information
      employeeAddress: addressList,

      // ID Proof / KYC details
      employeeIdProof: kycList.map((kyc: any) => ({
        kycType: kyc.kycType || "",
        nameOnKYC: kyc.nameInKyc || "",
        kycNo: kyc.kycNo || "",
        expiryDate: kyc.expiryDate || "",
      })),

      // Bank account details
      employeeBankAcc: bank.acNo ? [{
        bankName: bank.bankName || "",
        branchName: bank.branchName || "",
        ifscCode: bank.ifscCode || "",
        nameOnKYC: bank.nameInBank || "",
        accountNo: bank.acNo || "",
        status: bank.status || "",
      }] : [],

      // Family data
      employeeFamilyData: familyList.map((family: any) => ({
        relationName: family.relationName || "",
        relationType: family.relationType || "",
        dateOfBirth: family.dob || "",
        mobileCountryCode: "",
        mobile: family.mobileNo || "",
        heirshipStatus: family.heirshipStatus ? "Yes" : "No",
        heirshipPercent: family.heirshipPct || "",
      })),
    };

    console.log('Transformed Data Result:', transformed);
    return transformed;
  };

  const buildBasicViewData = (record: EmployeeRecord | null) => {
    if (!record) return null;

    return {
      employee: {
        employeeNo: record.empNo || record.employeeNo || "",
        firstName: record.empName || record.employeeName || "",
        middleName: "",
        lastName: "",
        gender: record.gender || "",
        dateOfBirth: record.dob || "",
        emailId: record.email || record.employeeMail || "",
        mobile: record.mobileNo || record.employeePhone || "",
        maritalStatus: "",
        nationality: "",
        state: record.department || record.employeeDepartment || "",
        motherTongue: "",
      },
      employeeJob: {
        department: record.department || record.employeeDepartment || "",
        designation: record.designation || record.employeeDesignation || "",
      },
    };
  };

  const handleStatusToggle = async (record: EmployeeRecord, checked: boolean) => {
    const newStatus = checked ? "ACTIVE" : "INACTIVE";
    const empNo = record.empNo || record.employeeNo;
    if (!empNo) {
      toastService.error("Employee ID is missing.");
      return;
    }
    
    if (record.status === "DRAFT" && newStatus === "ACTIVE") {
      toastService.error("Draft employees must be completed from the profile view before activation.");
      return;
    }
    if (record.status === "RESIGNED" || record.status === "EXITED" || record.status === "PENDING" || record.status === "APPROVAL PENDING") {
      toastService.error(`Cannot change status from ${record.status}`);
      return;
    }

    try {
      const payload = { empNo, employeeNo: empNo, status: newStatus };
      await superAdmin.updateEmployee(payload);
      toastService.success(`Employee ${newStatus.toLowerCase()} successfully`);
      
      setEmployees(prev => prev.map(emp => {
        if ((emp.empNo || emp.employeeNo) === empNo) {
          return { ...emp, status: newStatus };
        }
        return emp;
      }));
    } catch (err: any) {
      toastService.error(err.message || "Failed to update status");
    }
  };

  const columns: ColumnsType<EmployeeRecord> = [
    {
      title: "EMP ID",
      dataIndex: "empNo",
      key: "empNo",
      width: 100,
    },
    {
      title: "NAME",
      dataIndex: "empName",
      key: "empName",
    },
    {
      title: "EMAIL",
      dataIndex: "email",
      key: "email",
    },
    {
      title: "PHONE",
      dataIndex: "mobileNo",
      key: "mobileNo",
      render: (phone: string) => phone || '-',
    },
    {
      title: "DEPARTMENT",
      dataIndex: "department",
      key: "department",
      render: (dept: string) => dept || '-',
    },
    {
      title: "DESIGNATION",
      dataIndex: "designation",
      key: "designation",
      render: (desig: string) => desig || '-',
    },
    {
      title: "BRANCH",
      dataIndex: "branchName",
      key: "branchName",
      render: (branch: string) => branch || '-',
    },
    {
      title: "STATUS",
      dataIndex: "status",
      key: "status",
      render: (s: string, record: EmployeeRecord) => {
        const isToggleable = s === "ACTIVE" || s === "INACTIVE" || !s;
        if (!hasAnyPermission(["EMPLOYEE:UPDATE", "EMPLOYEE:UPDATE_OWN"]) || !isToggleable) {
          if (s === "DRAFT") return <Tag color="warning">Draft</Tag>;
          if (s === "INACTIVE") return <Tag color="default">Inactive</Tag>;
          if (s === "RESIGNED" || s === "EXITED") return <Tag color="error">Resigned</Tag>;
          if (s === "APPROVAL PENDING" || s === "PENDING") return <Tag color="processing">Approval Pending</Tag>;
          if (s === "ACTIVE" || !s) return <Tag color="success">Active</Tag>;
          return <Tag color="magenta">{s}</Tag>;
        }

        return (
          <Switch 
            checked={s === "ACTIVE" || !s} 
            onChange={(checked) => handleStatusToggle(record, checked)} 
            checkedChildren="Active" 
            unCheckedChildren="Inactive" 
          />
        );
      },
    },
    {
      title: "Action",
      key: "action",
      width: 170,
      render: (_, record) => {
        const isInactiveOrResigned =
          activeTab === "INACTIVE" ||
          record.status === "INACTIVE" ||
          record.status === "RESIGNED" ||
          record.status === "EXITED";

        const empNo = record.empNo || record.employeeNo;
        const isDownloading = downloadingEmpNo === empNo;

        return (
          <Space size="small">
            {canViewDetail && (
              <Tooltip title="View Details">
                <Button
                  type="text"
                  icon={<EyeOutlined />}
                  onClick={() => openViewModal(record)}
                />
              </Tooltip>
            )}
            {isInactiveOrResigned && canExportEmployees && (
              <Tooltip title="Download Relieving Order">
                <Button
                  type="primary"
                  size="small"
                  icon={<DownloadOutlined />}
                  loading={isDownloading}
                  onClick={() => handleDownloadRelievingOrder(record)}
                  style={{
                    backgroundColor: "#52c41a",
                    borderColor: "#52c41a",
                    fontSize: "12px",
                    display: "inline-flex",
                    alignItems: "center",
                  }}
                >
                  Download
                </Button>
              </Tooltip>
            )}
          </Space>
        );
      },
    },
  ];

  const currentViewMode = isMobile ? "card" : viewMode;

  return (
    <div style={{ padding: isMobile ? 16 : 24 }}>
      <Row gutter={[16, 16]} align="middle" style={{ marginBottom: 24 }}>
        <Col xs={24}>
          {isMobile ? (
            // Mobile Header Layout
            <Flex vertical gap="middle">
              <Flex align="center" gap="large">
                <span
                  onClick={() => navigate(-1)}
                  style={{ cursor: "pointer", color: "black", display: "flex", alignItems: "center", gap: "8px", fontSize: "16px", fontWeight: 500 }}
                >
                  <ArrowLeftOutlined /> Back
                </span>
                <div>
                  <Title level={3} style={{ margin: 0 }}>
                    Employees
                  </Title>
                  <Breadcrumb
                    style={{ marginTop: 4 }}
                    items={[
                      { title: <HomeOutlined />, onClick: () => navigate("/") },
                      { title: "Employees" },
                    ]}
                  />
                </div>
              </Flex>
              <Flex gap="small" align="center" wrap="wrap">
                {hasPermission("EMPLOYEE:CREATE") && (
                  <Space size="small">
                    <Button
                      type="primary"
                      icon={<PlusOutlined />}
                      size="small"
                      onClick={handleAddEmployeeClick}
                    >
                      Add Employee
                    </Button>
                    <Button
                      type="default"
                      icon={<RiseOutlined />}
                      size="small"
                      onClick={handlePromoteEmployeeClick}
                    >
                      Promote
                    </Button>
                  </Space>
                )}
                {hasAnyPermission(["EMPLOYEE:IMPORT", "EMPLOYEE:CREATE"]) && (
                  <Space size="small">
                    <Button
                      type="default"
                      icon={<FileExcelOutlined />}
                      size="small"
                      onClick={() => setIsImportModalOpen(true)}
                    >
                      Import Employees
                    </Button>
                  </Space>
                )}
                {hasAnyPermission(["EMPLOYEE:EXPORT", "EMPLOYEE:UPDATE"]) && (
                  <Space size="small">
                    <Button
                      type="default"
                      icon={<ExportOutlined />}
                      size="small"
                      onClick={handleBulkExportClick}
                    >
                      Bulk Export
                    </Button>
                  </Space>
                )}
              </Flex>
            </Flex>
          ) : (
            // Desktop Header Layout
            <Flex
              justify="space-between"
              align="center"
              wrap="wrap"
              gap="middle"
            >
              <Flex align="center" gap="large">
                <span
                  onClick={() => navigate(-1)}
                  style={{ cursor: "pointer", color: "black", display: "flex", alignItems: "center", gap: "8px", fontSize: "16px", fontWeight: 500 }}
                >
                  <ArrowLeftOutlined /> Back
                </span>
                <div>
                  <Title level={2} style={{ margin: 0 }}>
                    Employees
                  </Title>
                  <Breadcrumb
                    style={{ marginTop: 4 }}
                    items={[
                      { title: <HomeOutlined />, onClick: () => navigate("/") },
                      { title: "Employees" },
                    ]}
                  />
                </div>
              </Flex>
              <Flex gap="middle" align="center" wrap="wrap">
                <Space>
                  <TableOutlined />
                  <Switch
                    checked={viewMode === "table"}
                    onChange={(checked) =>
                      setViewMode(checked ? "table" : "card")
                    }
                    checkedChildren="Table"
                    unCheckedChildren="Card"
                  />
                  <AppstoreOutlined />
                </Space>
                {hasPermission("EMPLOYEE:CREATE") && (
                  <Space>
                    <Button
                      type="primary"
                      icon={<PlusOutlined />}
                      onClick={handleAddEmployeeClick}
                    >
                      Add Employee
                    </Button>
                    <Button
                      type="default"
                      icon={<RiseOutlined />}
                      onClick={handlePromoteEmployeeClick}
                    >
                      Promote Employee
                    </Button>
                  </Space>
                )}
                {hasAnyPermission(["EMPLOYEE:IMPORT", "EMPLOYEE:CREATE"]) && (
                  <Space>
                    <Button
                      type="default"
                      icon={<FileExcelOutlined />}
                      onClick={() => setIsImportModalOpen(true)}
                    >
                      Import Employees
                    </Button>
                  </Space>
                )}
                {hasAnyPermission(["EMPLOYEE:EXPORT", "EMPLOYEE:UPDATE"]) && (
                  <Space>
                    <Button
                      type="default"
                      icon={<ExportOutlined />}
                      onClick={handleBulkExportClick}
                    >
                      Bulk Export
                    </Button>
                  </Space>
                )}
              </Flex>
            </Flex>
          )}
        </Col>
      </Row>

      {/* Active & Inactive Employee Tabs */}
      <Tabs
        activeKey={activeTab}
        onChange={handleTabChange}
        size="large"
        style={{ marginBottom: 16 }}
        items={[
          {
            key: "ACTIVE",
            label: (
              <span style={{ fontSize: 15, fontWeight: 500, padding: "0 8px" }}>
                Active Employees
              </span>
            ),
          },
          {
            key: "INACTIVE",
            label: (
              <span style={{ fontSize: 15, fontWeight: 500, padding: "0 8px" }}>
                Inactive Employees
              </span>
            ),
          },
        ]}
      />

      {/* Search bar section */}
      {canViewEmployees && (
        <Card variant="borderless" style={{ marginBottom: 24 }} styles={{ body: { padding: "16px 24px" } }}>
          <div style={{ display: "flex", alignItems: "flex-end", gap: 16, flexWrap: "wrap" }}>
            {/* 1. Branch */}
            <div style={{ width: 180 }}>
              <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Branch</div>
              <Select
                placeholder="Select Branch"
                style={{ width: '100%' }}
                allowClear
                showSearch
                optionFilterProp="label"
                value={selectedBranch}
                onChange={(val) => {
                  setSelectedBranch(val ?? null);
                }}
                options={branches.map(b => ({ label: b.name, value: b.id }))}
              />
            </div>

            {/* 2. Division */}
            <div style={{ width: 180 }}>
              <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Division</div>
              <Select
                placeholder="Select Division"
                style={{ width: '100%' }}
                allowClear
                showSearch
                optionFilterProp="label"
                value={selectedDivision}
                onChange={(val) => {
                  setSelectedDivision(val ?? null);
                }}
                options={divisions.map(d => ({ label: d.name, value: d.id }))}
              />
            </div>

            {/* 3. Department */}
            <div style={{ width: 180 }}>
              <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Department</div>
              <Select
                placeholder="Select Department"
                style={{ width: '100%' }}
                allowClear
                showSearch
                optionFilterProp="label"
                value={selectedDept}
                onChange={(val) => {
                  setSelectedDept(val ?? null);
                }}
                options={departments.map(d => ({ label: d.name, value: d.id }))}
              />
            </div>

            {/* 4. Designation */}
            <div style={{ width: 180 }}>
              <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Designation</div>
              <Select
                placeholder="Select Designation"
                style={{ width: '100%' }}
                allowClear
                showSearch
                optionFilterProp="label"
                value={selectedDesig}
                onChange={(val) => {
                  setSelectedDesig(val ?? null);
                }}
                options={designations.map(d => ({ label: d.name, value: d.id }))}
              />
            </div>

            {/* 5. Salary Category */}
            <div style={{ width: 180 }}>
              <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Salary Category</div>
              <Select
                placeholder="Select Salary Category"
                style={{ width: '100%' }}
                allowClear
                showSearch
                optionFilterProp="label"
                value={selectedSalaryCategory}
                onChange={(val) => {
                  setSelectedSalaryCategory(val ?? null);
                }}
                options={salaryCategories.map(c => ({ label: c.name, value: c.id }))}
              />
            </div>

            {/* 6. Gender */}
            <div style={{ width: 160 }}>
              <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Gender</div>
              <Select
                placeholder="Select Gender"
                style={{ width: '100%' }}
                allowClear
                showSearch
                optionFilterProp="label"
                value={selectedGender}
                onChange={(val) => {
                  setSelectedGender(val ?? null);
                }}
                options={genders.map(g => ({ label: g.name, value: g.id || g.name }))}
              />
            </div>

            {/* 7. Accommodation */}
            <div style={{ width: 180 }}>
              <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Accommodation</div>
              <Select
                placeholder="Select Accommodation"
                style={{ width: '100%' }}
                allowClear
                showSearch
                optionFilterProp="label"
                value={selectedAccommodation}
                onChange={(val) => {
                  setSelectedAccommodation(val ?? null);
                }}
                options={accommodations.map(a => ({ label: a.name, value: a.id }))}
              />
            </div>

            {/* 8. Status */}
            <div style={{ width: 160 }}>
              <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Status</div>
              <Select
                placeholder="Select Status"
                style={{ width: '100%' }}
                allowClear
                value={selectedStatus}
                onChange={(val) => {
                  setSelectedStatus(val ?? null);
                }}
                options={
                  activeTab === "ACTIVE"
                    ? [
                        { label: "Active", value: "ACTIVE" },
                        { label: "Draft", value: "DRAFT" },
                      ]
                    : [
                        { label: "Inactive", value: "INACTIVE" },
                        { label: "Resigned", value: "RESIGNED" },
                      ]
                }
              />
            </div>

            {/* 9. Search Employee */}
            <div style={{ flex: 1, minWidth: '220px' }}>
              <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Search Employee</div>
              <AutoComplete
                options={empOptions}
                onSearch={handleEmpSearch}
                onSelect={(val: string) => {
                  setSearchText(val);
                  fetchEmployees(
                    1,
                    pagination.pageSize,
                    selectedDept,
                    selectedDesig,
                    selectedBranch,
                    selectedDivision,
                    selectedSalaryCategory,
                    val,
                    activeTab,
                    selectedGender,
                    selectedAccommodation
                  );
                }}
                value={searchText}
                onChange={(val: string) => setSearchText(val)}
                style={{ width: "100%" }}
                popupMatchSelectWidth={false}
              >
                <Input
                  placeholder="Search employee name or ID..."
                  prefix={<SearchOutlined style={{ color: '#bfbfbf' }} />}
                  onPressEnter={handleSearchClick}
                  allowClear
                  autoComplete="off"
                  style={{ width: "100%", height: "32px" }}
                />
              </AutoComplete>
            </div>

            {/* Actions */}
            <div>
              <Button 
                type="primary" 
                icon={<SearchOutlined />} 
                onClick={handleSearchClick}
                loading={loading}
                style={{ height: '32px', width: isMobile ? '32px' : 'auto', padding: isMobile ? '0' : undefined }}
              >
                {!isMobile && "Apply"}
              </Button>
            </div>
            
            <div>
              <Button
                icon={<ReloadOutlined />}
                onClick={handleResetClick}
                title="Reset all filters"
                style={{ height: '32px' }}
              >
                {!isMobile && "Reset"}
              </Button>
            </div>
          </div>
        </Card>
      )}

      {/* Content */}
      {loading ? (
        <div style={{ textAlign: "center", padding: 50 }}>
          <Spin size="large" />
        </div>
      ) : currentViewMode === "table" ? (
        <Table<EmployeeRecord>
          rowKey={(r) => r.empNo || r.employeeNo || `row-${Math.random()}`}
          rowSelection={{
            selectedRowKeys,
            onChange: (newSelectedRowKeys) => setSelectedRowKeys(newSelectedRowKeys),
            // Pagination is server-side, so rows leave the dataSource on every
            // page change; keep their keys anyway.
            preserveSelectedRowKeys: true,
          }}
          columns={columns}
          dataSource={employees}
          pagination={{
            current: pagination.current,
            pageSize: pagination.pageSize,
            total: pagination.total,
            showSizeChanger: true,
            showQuickJumper: false,
            showTotal: (total, range) =>
              `${range[0]}-${range[1]} of ${total} employees`,
            onChange: handleTableChange,
            onShowSizeChange: handleTableChange,
          }}
          size="middle"
          scroll={{ x: "max-content" }}
        />
      ) : (
        <>
          <Row gutter={[16, 16]}>
            {employees.map((emp) => (
              <Col xs={24} sm={12} md={8} lg={6} xl={6} key={emp.empNo || emp.employeeNo}>
                <Card
                  title={getFullName(emp)}
                  size={isMobile ? "default" : "small"}
                  extra={
                    <Tag
                      color={
                        emp.status === "DRAFT"
                          ? "warning"
                          : emp.status === "INACTIVE"
                            ? "default"
                            : emp.status === "RESIGNED" || emp.status === "EXITED"
                              ? "error"
                              : emp.status === "APPROVAL PENDING" || emp.status === "PENDING"
                                ? "processing"
                                : "success"
                      }
                    >
                      {emp.status === "DRAFT"
                        ? "Draft"
                        : emp.status === "INACTIVE"
                          ? "Inactive"
                          : emp.status === "RESIGNED" || emp.status === "EXITED"
                            ? "Resigned"
                            : emp.status === "APPROVAL PENDING" || emp.status === "PENDING"
                              ? "Approval Pending"
                              : "Active"}
                    </Tag>
                  }
                  actions={[
                    canViewDetail && (
                      <Tooltip title="View Details" key="view">
                        <Button
                          type="text"
                          icon={<EyeOutlined />}
                          onClick={() => openViewModal(emp)}
                        />
                      </Tooltip>
                    ),
                    (activeTab === "INACTIVE" ||
                      emp.status === "INACTIVE" ||
                      emp.status === "RESIGNED" ||
                      emp.status === "EXITED") &&
                      canExportEmployees && (
                        <Tooltip title="Download Relieving Order" key="download">
                          <Button
                            type="text"
                            icon={<DownloadOutlined />}
                            loading={downloadingEmpNo === (emp.empNo || emp.employeeNo)}
                            onClick={() => handleDownloadRelievingOrder(emp)}
                            style={{ color: "#52c41a", fontWeight: 500 }}
                          >
                            Relieving Order
                          </Button>
                        </Tooltip>
                      ),
                  ].filter(Boolean)}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "center",
                      marginBottom: 8,
                    }}
                  >
                    <RefreshableImg
                      src={emp.employeePhotoId || emp.photo || "/images/user-profile.png"}
                      alt="Profile"
                      style={{
                        width: 64,
                        height: 64,
                        borderRadius: "50%",
                        objectFit: "cover",
                      }}
                    />
                  </div>
                  <div className="employee-card-line">
                    {emp.empNo || emp.employeeNo || "-"}
                  </div>
                  <div className="employee-card-line">{emp.email || emp.employeeMail}</div>
                  <div className="employee-card-line">
                    {formatPhone(emp.mobileNo || emp.employeePhone)}
                  </div>
                  <div className="employee-card-line">
                    {emp.department || emp.employeeDepartment}{" "}
                    {(emp.designation || emp.employeeDesignation)
                      ? `• ${emp.designation || emp.employeeDesignation}`
                      : ""}
                  </div>
                </Card>
              </Col>
            ))}
          </Row>
          <Flex justify="center" style={{ marginTop: "24px" }}>
            <Pagination
              current={pagination.current}
              pageSize={pagination.pageSize}
              total={pagination.total}
              showSizeChanger={!isMobile}
              showTotal={(total, range) =>
                isMobile
                  ? `${range[0]}-${range[1]} of ${total}`
                  : `${range[0]}-${range[1]} of ${total} employees`
              }
              onChange={handleTableChange}
              onShowSizeChange={handleTableChange}
              size={isMobile ? "small" : "default"}
            />
          </Flex>
        </>
      )}

      <Modal
        title="Import Employees"
        open={isImportModalOpen}
        onCancel={() => setIsImportModalOpen(false)}
        footer={null}
        width={1000}
        destroyOnClose
        style={{ top: 20 }}
      >
        <ExcelImportTab />
      </Modal>

      <BulkExportModal
        open={isBulkExportOpen}
        onClose={() => setIsBulkExportOpen(false)}
        selectedEmpNos={selectedRowKeys.map((key) => String(key))}
        filteredTotal={pagination.total}
        fetchFilteredEmpNos={fetchFilteredEmpNos}
      />

    </div>
  );
};

export default Employee;
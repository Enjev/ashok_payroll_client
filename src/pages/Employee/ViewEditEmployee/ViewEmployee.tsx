import { IMAGE_ACCEPT, MAX_IMAGE_DOC_MB, isWithinMb } from "../../../utils/uploadPolicy";
import React, { useState, useEffect, useRef } from "react";
import {
  Modal,
  Card,
  Row,
  Col,
  Typography,
  Divider,
  Tag,
  Switch,
  Tooltip,
  Button,
  Form,
  Input,
  Flex,
  Select,
  Spin,
  Space,
  DatePicker,
  InputNumber,
  Checkbox,
  ConfigProvider,
  List,
  Empty,
  Pagination,
  Dropdown,
  Tabs,
  Upload,
  Grid,
  Breadcrumb,
} from "antd";
import {
  UserOutlined,
  MailOutlined,
  PhoneOutlined,
  LockOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  ExclamationCircleOutlined,
  ArrowLeftOutlined,
  ArrowRightOutlined,
  EditOutlined,
  CloseOutlined,
  SaveOutlined,
  PlusOutlined,
  MinusCircleOutlined,
  DeleteOutlined,
  DownloadOutlined,
  EllipsisOutlined,
  CameraOutlined,
  HomeOutlined,
} from "@ant-design/icons";
import { useNavigate, useParams } from "react-router-dom";
import dayjs from "dayjs";
import "./ViewEmployee.css";
import "../../Shift/Shift.css";
import { superAdmin, fileUploadService } from "../../../services/api.services";
import { usePageTitle } from "../../../hooks/usePageTitle";
import SalaryDetailsTab from "./Dialog/Tabs/SalaryDetailsTab";
import InvestmentsTab from "./Dialog/Tabs/InvestmentsTab";
import PayslipsTab from "./Dialog/Tabs/PayslipsTab";
import LoansTab from "./Dialog/Tabs/LoansTab";
import TravelTab from "./Dialog/Tabs/TravelTab";
import LogPerformanceTab from "./Dialog/Tabs/LogPerformanceTab";
import AttendanceTab from "./Dialog/Tabs/AttendanceTab";
import { InfoRow, SectionCard, EditableTitle, AddressEditForm, StatutoryDocRow, ActiveTag, formatBenefitWindow } from "./ViewEmployeeHelpers";
import { usePermissions } from "../../../hooks/usePermission";
import toastService from "../../../utils/toastService";
import { viewBlobResponse } from "../../../utils/viewBlobResponse";
import { AddEditReportingTo } from "../AddEmployee/Dialog/ReportingtoModal/AddEditReportingTo";
import { BasicInfoModal } from "./Dialog/EditModals/BasicInfoModal";
import { JobInfoModal } from "./Dialog/EditModals/JobInfoModal";
import { BenefitsModal, BenefitDocs, BenefitDocState } from "./Dialog/EditModals/BenefitsModal";
import { ContactInfoModal } from "./Dialog/EditModals/ContactInfoModal";
import { FitnessModal } from "./Dialog/EditModals/FitnessModal";
import { AddressModal } from "./Dialog/EditModals/AddressModal";
import { BankModal } from "./Dialog/EditModals/BankModal";
import { KycModal } from "./Dialog/EditModals/KycModal";
import { EducationModal } from "./Dialog/EditModals/EducationModal";
import { ExperienceModal } from "./Dialog/EditModals/ExperienceModal";
import { FamilyModal } from "./Dialog/EditModals/FamilyModal";
import { ExportLang } from "../../../utils/employeeProfileLabels";
import RefreshableImg from "../../../components/RefreshableImg";
import RefreshableAvatar from "../../../components/RefreshableAvatar";

const { Title, Text } = Typography;
const { Option } = Select;
const { useBreakpoint } = Grid;

// ─── Status Dropdown ────────────────────────────────────────────────────────

function EmployeeStatusDropdown({ employee, onUpdate }: { employee: any, onUpdate: () => void }) {
  const { hasPermission } = usePermissions();
  const [status, setStatus] = useState(employee.status || "");
  const [loading, setLoading] = useState(false);
  const [saved, setSaved] = useState(false);

  const canUpdateStatus = hasPermission("EMPLOYEE:UPDATE");

  useEffect(() => {
    const s = employee.status?.toUpperCase();
    if (s === "ACTIVE" || s === "APPROVED") setStatus("ACTIVE");
    else if (s === "PENDING" || s === "APPROVAL PENDING") setStatus("PENDING");
    else setStatus(s || "");
  }, [employee.status]);

  if (!canUpdateStatus) {
    const statusColors: Record<string, string> = {
      ACTIVE: "green", APPROVED: "green", INACTIVE: "red",
      PENDING: "orange", "APPROVAL PENDING": "orange", DRAFT: "blue",
    };
    const displayStatus = employee.status?.toUpperCase() || "UNKNOWN";
    return (
      <Tag color={statusColors[displayStatus] || "default"} className="status-tag">
        {displayStatus}
      </Tag>
    );
  }

  const currentStatus = employee.status?.toUpperCase();
  const isApprovedOrActive = currentStatus === "APPROVED" || currentStatus === "ACTIVE";
  const isInactive = currentStatus === "INACTIVE";
  const isDraft = currentStatus === "DRAFT";

  const isEmployeeComplete = isDraft
    ? employee.firstName && employee.gender && employee.dateOfBirth &&
    employee.dateOfJoining && employee.department && employee.designation &&
    (employee.mobile || employee.mobileNo) && (employee.email || employee.emailId) && employee.address
    : true;

  const statusOptions = [
    { value: "ACTIVE", label: "Active", disabled: isDraft && !isEmployeeComplete },
    { value: "INACTIVE", label: "Inactive" },
    { value: "DRAFT", label: "Draft" },
    { value: "PENDING", label: "Approval Pending", disabled: isApprovedOrActive },
  ];

  const performStatusUpdate = async () => {
    if (!status) return;
    setLoading(true);
    try {
      const empNoToUpdate = employee.employeeNo || employee.empNo;
      await superAdmin.updateEmployeeStatus(empNoToUpdate, status);
      toastService.success("Status updated successfully");
      setSaved(true);
      if (onUpdate) onUpdate();
      setTimeout(() => setSaved(false), 2000);
    } catch (err: any) {
      toastService.error(err.message || "Failed to update status");
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!status) return;
    const newStatus = status.toUpperCase();
    if ((currentStatus === "APPROVED" || currentStatus === "ACTIVE") &&
      (newStatus === "PENDING" || newStatus === "APPROVAL PENDING")) {
      Modal.error({ title: "Invalid Status Change", content: "Cannot change from Active/Approved to Approval Pending.", zIndex: 3000 });
      return;
    }
    if (currentStatus === "DRAFT" && (newStatus === "ACTIVE" || newStatus === "APPROVED")) {
      const missingFields: string[] = [];
      if (!employee.firstName && !employee.empName) missingFields.push("Name");
      if (!employee.gender) missingFields.push("Gender");
      if (!employee.dateOfBirth) missingFields.push("Date of Birth");
      if (missingFields.length > 0) {
        Modal.error({ title: "Cannot Activate Incomplete Employee", content: `Missing: ${missingFields.join(", ")}`, zIndex: 3000 });
        return;
      }
    }
    if (status === "INACTIVE") {
      Modal.confirm({
        title: "Mark this employee as Inactive?",
        content: (
          <div>
            <p>Please note, once an employee is marked Inactive:</p>
            <ul style={{ paddingLeft: 20, marginBottom: 0 }}>
              <li>The employee cannot be edited.</li>
              <li>The employee cannot be activated again.</li>
              <li>Login access will be removed.</li>
            </ul>
          </div>
        ),
        okText: "Yes, mark Inactive", okType: "danger", cancelText: "Cancel", zIndex: 3000,
        onOk: async () => { await performStatusUpdate(); },
      });
    } else {
      await performStatusUpdate();
    }
  };

  return (
    <div className="status-control-wrapper">
      <Select
        value={status} className="status-select" onChange={setStatus} disabled={loading || isInactive}
        options={statusOptions} bordered={false} dropdownStyle={{ zIndex: 3000 }}
      />
      <Button
        type={saved ? "default" : "primary"} size="small" onClick={handleSave}
        loading={loading} disabled={status === employee.status || loading || isInactive}
        icon={saved ? <CheckCircleOutlined className="status-saved-icon" /> : null}
        className={saved ? "status-update-btn--saved" : "status-update-btn"}
      >
        {saved ? <span className="status-saved-text">Saved</span> : "Update"}
      </Button>
    </div>
  );
}

// ─── Main Component ─────────────────────────────────────────────────────────

export default function ViewEmployee() {
  const { empNo } = useParams<{ empNo: string }>();
  const navigate = useNavigate();
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  const { hasPermission, hasAnyPermission } = usePermissions();

  // Page data
  const [data, setData] = useState<any>(null);
  const [pageLoading, setPageLoading] = useState(true);

  // Edit state
  const [editingSection, setEditingSection] = useState<string | null>(null);
  const [saveLoading, setSaveLoading] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);
  const [apiEmployees, setApiEmployees] = useState<any[]>([]);
  const [managerPickerModalOpen, setManagerPickerModalOpen] = useState(false);
  const [familyPhoto, setFamilyPhoto] = useState<any>(null);
  const [photoUploading, setPhotoUploading] = useState(false);
  const [exportLang, setExportLang] = useState<ExportLang>("ta");
  const [exporting, setExporting] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [reportGeneratedAt, setReportGeneratedAt] = useState<string | null>(null);
  // Statutory benefit PDFs picked in the Benefits modal, uploaded on save.
  const [benefitDocs, setBenefitDocs] = useState<BenefitDocs>({});

  // Lifted photo states — filled by modal callbacks so save logic can read them
  const [bankPassbookPhotos, setBankPassbookPhotos] = useState<{
    [key: number]: { file?: File; preview?: string };
  }>({});
  const [kycIdProofPhotos, setKycIdProofPhotos] = useState<{
    [key: number]: {
      front: { file: File; preview: string } | null;
      back: { file: File; preview: string } | null;
    };
  }>({});

  // Debounce timer reference - must use useRef so it persists across renders
  const managerSearchTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Forms – one per section
  const [basicForm] = Form.useForm();
  const [jobForm] = Form.useForm();
  const [benefitsForm] = Form.useForm();
  const [contactForm] = Form.useForm();
  const [fitnessForm] = Form.useForm();
  const [addressForm] = Form.useForm();
  const [bankForm] = Form.useForm();
  const [kycForm] = Form.useForm();
  const [educationForm] = Form.useForm();
  const [experienceForm] = Form.useForm();
  const [familyForm] = Form.useForm();

  // Dropdown data
  const [genderOptions, setGenderOptions] = useState<any[]>([]);
  const [maritalOptions, setMaritalOptions] = useState<any[]>([]);
  const [nationOptions, setNationOptions] = useState<any[]>([]);
  const [langOptions, setLangOptions] = useState<any[]>([]);
  const [religionOptions, setReligionOptions] = useState<any[]>([]);
  const [recommendationOptions, setRecommendationOptions] = useState<any[]>([]);
  const [deptOptions, setDeptOptions] = useState<any[]>([]);
  const [desgOptions, setDesgOptions] = useState<any[]>([]);
  const [divOptions, setDivOptions] = useState<any[]>([]);
  const [catOptions, setCatOptions] = useState<any[]>([]);
  const [bloodOptions, setBloodOptions] = useState<any[]>([]);
  const [branchOptions, setBranchOptions] = useState<any[]>([]);
  const [weekOffOptions, setWeekOffOptions] = useState<any[]>([]);
  const [salaryCatOptions, setSalaryCatOptions] = useState<any[]>([]);
  const [accommodationOptions, setAccommodationOptions] = useState<any[]>([]);
  const [geoStates, setGeoStates] = useState<any[]>([]);
  const [geoDistricts, setGeoDistricts] = useState<any[]>([]);
  const [geoCountries, setGeoCountries] = useState<any[]>([]);
  const [handicapOptions, setHandicapOptions] = useState<any[]>([]);
  const [refreshingSection, setRefreshingSection] = useState<string | null>(null);
  const [availableRoles, setAvailableRoles] = useState<any[]>([]);
  const [skillOptions, setSkillOptions] = useState<any[]>([]);

  // Cascading filters for Contact modal
  const contactNation = Form.useWatch('nation', contactForm);
  const contactState = Form.useWatch('contactState', contactForm);

  const filteredContactStates = React.useMemo(() =>
    geoStates.filter((s: any) => !contactNation || s.parentId === contactNation), [geoStates, contactNation]);
  const filteredContactDistricts = React.useMemo(() =>
    geoDistricts.filter((d: any) => !contactState || d.parentId === contactState), [geoDistricts, contactState]);

  // Array Lookups
  const [kycOptions, setKycOptions] = useState<any[]>([]);
  const [qualificationOptions, setQualificationOptions] = useState<any[]>([]);
  const [eduDeptOptions, setEduDeptOptions] = useState<any[]>([]);
  const [relationOptions, setRelationOptions] = useState<any[]>([]);
  const [uniqueBankNames, setUniqueBankNames] = useState<string[]>([]);
  const [branchesByBank, setBranchesByBank] = useState<Record<string, any[]>>({});
  const [selectedBankByField, setSelectedBankByField] = useState<Record<number, string>>({});
  const [finRegistries, setFinRegistries] = useState<any[]>([]);
  const [eduInstitutions, setEduInstitutions] = useState<any[]>([]);
  const [eduUniversities, setEduUniversities] = useState<any[]>([]);
  const [experienceCompanies, setExperienceCompanies] = useState<any[]>([]);

  // Login / password
  const [isUserEnabled, setIsUserEnabled] = useState<boolean>(false);
  const [is2faEnabled, setIs2faEnabled] = useState<boolean>(false);
  const [passwordModalVisible, setPasswordModalVisible] = useState(false);
  const [passwordForm] = Form.useForm();
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [modal, contextHolder] = Modal.useModal();

  const passwordValidationRules = [
    {
      key: "min8",
      label: "Must have at least 8 characters",
      test: (val: string) => val.length >= 8,
    },
    {
      key: "upper",
      label: "Must have at least one uppercase letter (A-Z)",
      test: (val: string) => /[A-Z]/.test(val),
    },
    {
      key: "lower",
      label: "Must have at least one lowercase letter (a-z)",
      test: (val: string) => /[a-z]/.test(val),
    },
    {
      key: "digit",
      label: "Must have at least one number (0-9)",
      test: (val: string) => /[0-9]/.test(val),
    },
    {
      key: "special",
      label: "Must have at least one special character (!@#$%^&*)",
      test: (val: string) => /[^A-Za-z0-9]/.test(val),
    },
  ];

  // Local confirms inside Edit Section modal
  const [pendingBankSave, setPendingBankSave] = useState<{
    empNo: string | number;
    bankAccounts: any[];
  } | null>(null);
  const [primaryConfirm, setPrimaryConfirm] = useState<{
    visible: boolean;
    index: number | null;
    checked: boolean;
  }>({ visible: false, index: null, checked: false });

  const [deleteConfirmIndex, setDeleteConfirmIndex] = useState<number | null>(null);

  // An Inactive employee is read-only: no edits, no reactivation, no login access.
  const isInactiveEmployee = data?.employee?.status?.toUpperCase() === "INACTIVE";
  const canEdit = hasPermission("EMPLOYEE:UPDATE") && !isInactiveEmployee;
  // Account operations on this detail page are separate operations: viewing the
  // profile (or even editing it) must not imply password / login / 2FA control.
  const canPassword = hasPermission("EMPLOYEE:PASSWORD_UPDATE");
  const canLoginAccess = hasPermission("EMPLOYEE:LOGIN_ACCESS");
  const can2fa = hasPermission("EMPLOYEE:TWO_FA_UPDATE");
  // Header actions are separate operations too: being able to view the profile
  // must not imply exporting the report, releasing IT docs, or starting an exit.
  const canExportReport = hasPermission("EMPLOYEE:EXPORT");
  const canExitProcess = hasAnyPermission(["EXIT_PROCESS:APPLY", "EMPLOYEE:UPDATE"]);
  const canItDeclaration = hasAnyPermission(["IT_DECLARATION:APPROVE", "IT_DECLARATION:VIEW_ALL"]);

  // Track which sections have already had their dropdowns loaded
  const loadedSections = React.useRef<Set<string>>(new Set());
  const [dropdownLoading, setDropdownLoading] = useState(false);

  // ── Fetch employee data only ────────────────────────────────────────────────

  useEffect(() => {
    if (!empNo) { toastService.error("No employee ID provided."); navigate("/employee"); return; }
    fetchEmployee(empNo);
  }, [empNo]);

  const fetchEmployee = async (id: string) => {
    setPageLoading(true);
    try {
      const empRes = await superAdmin.getEmployeeById(id);
      const payload = empRes?.data || empRes?.result || empRes;
      if (payload) {
        setData(payload);
        setIsUserEnabled(!!payload.employee?.isUser || !!payload.employee?.userId);
        setIs2faEnabled(!!payload.employee?.is2faEnabled);
        // Seed reporting managers so their labels show correctly in job edit
        const jobData = payload.employeeJob || payload.jobDetail;
        if (jobData?.reportingManagers?.length > 0) {
          setApiEmployees(jobData.reportingManagers.map((m: any) => ({ empNo: m.empNo, empName: m.empName })));
        } else if (jobData?.reportingTo) {
          setApiEmployees([{ empNo: jobData.reportingTo, empName: jobData.reportingToName }]);
        }
      } else {
        toastService.error("Failed to load employee details.");
      }
    } catch (err: any) {
      toastService.error(err?.message || "Failed to load employee details.");
    } finally {
      setPageLoading(false);
    }
  };


  // ── Lazy dropdown loader — called only when an edit modal opens ─────────────

  const extractApiData = (response: any): any => {
    if (!response) return [];
    if (Array.isArray(response)) return response;
    if (Array.isArray(response?.content)) return response.content;
    if (Array.isArray(response?.data?.content)) return response.data.content;
    if (Array.isArray(response?.data?.data)) return response.data.data;
    if (Array.isArray(response?.data)) return response.data;
    if (response?.result !== undefined) return response.result;
    if (response?.data !== undefined) return response.data;
    return response;
  };

  const processLookup = (res: any) => {
    const raw = extractApiData(res);
    return Array.isArray(raw) ? raw.map((item: any) => ({
      id: item.lookupId ?? item.id ?? item.value,
      name: item.lookupValue ?? item.name ?? item.label ?? item.value
    })).filter((item: any) => item.id != null && item.name != null) : [];
  };

  const loadSectionDropdowns = async (section: string) => {
    // Groups that share lookups - load together
    const contactGroup = ['contact', 'address'];
    const isContact = contactGroup.includes(section);
    const groupKey = isContact ? 'contact_address' : section;

    if (loadedSections.current.has(groupKey)) return; // already loaded
    setDropdownLoading(true);

    try {
      if (section === 'basic') {
        const results = await Promise.allSettled([
          superAdmin.getCommonLookups('GENDER'),
          superAdmin.getCommonLookups('MARITAL_STATUS'),
          superAdmin.getCommonLookups('NATION'),
          superAdmin.getCommonLookups('LANG'),
          superAdmin.getCommonLookups('RELIGION'),
          (superAdmin as any).getActiveRoles(),
          (superAdmin as any).getActiveRecommendations()
        ]);
        const [gR, mR, nR, lR, rR, rolesR, recR] = results.map(r => r.status === 'fulfilled' ? r.value : null);
        if (gR) setGenderOptions(processLookup(gR));
        if (mR) setMaritalOptions(processLookup(mR));
        if (nR) setNationOptions(processLookup(nR));
        if (lR) setLangOptions(processLookup(lR));
        if (rR) setReligionOptions(processLookup(rR));
        if (rolesR) setAvailableRoles(extractApiData(rolesR));
        if (recR) {
          const recList = extractApiData(recR).map((rec: any) => ({
            id: rec.recommendationId ?? rec.id ?? rec.value,
            name: rec.name ?? rec.label
          })).filter((item: any) => item.id != null && item.name != null);
          setRecommendationOptions(recList);
        }

      } else if (section === 'job') {
        const results = await Promise.allSettled([
          superAdmin.getCommonLookups('DEPT'),
          superAdmin.getCommonLookups('DESG'),
          superAdmin.searchDivisionsForForms(),
          superAdmin.getCommonLookups('CATEGORY'),
          superAdmin.getActiveBranches(),
          (superAdmin as any).getAllCategories(),
          superAdmin.getCommonLookups('ACCOMMODATION'),
          superAdmin.getCommonLookups('WEEK_OFF'),
        ]);
        const [deptR, desgR, divR, catR, branchR, sCatR, accR, weekOffR] = results.map(r => r.status === 'fulfilled' ? r.value : null);
        if (deptR) setDeptOptions(processLookup(deptR));
        if (desgR) setDesgOptions(processLookup(desgR));
        if (divR) setDivOptions(processLookup(divR));
        if (catR) setCatOptions(processLookup(catR));
        if (accR) setAccommodationOptions(processLookup(accR));
        if (branchR) setBranchOptions(
          extractApiData(branchR).map((b: any) => ({ id: b.branchId || b.id, name: b.branchName || b.name }))
        );
        if (sCatR) setSalaryCatOptions(
          extractApiData(sCatR).map((cat: any) => ({ id: cat.id, name: cat.categoryName }))
        );
        if (weekOffR) setWeekOffOptions(
          processLookup(weekOffR).map((opt: any) => ({ value: opt.id, label: opt.name }))
        );

      } else if (isContact) {
        // Only load countries here — states/districts are fetched lazily inside AddressEditForm
        const countryR = await superAdmin.getGeoTree('COUNTRY');
        setGeoCountries(
          extractApiData(countryR).map((n: any) => ({ id: Number(n.geoId ?? n.id), name: n.nodeName ?? n.name }))
        );

      } else if (section === 'fitness') {
        const [bloodR, handicapR] = await Promise.all([
          superAdmin.getCommonLookups('BLOOD'),
          superAdmin.getCommonLookups('HANDICAP'),
        ]);
        setBloodOptions(processLookup(bloodR));
        setHandicapOptions(processLookup(handicapR));

      } else if (section === 'bank') {
        const finR = await (superAdmin as any).getFinRegistries?.();
        const mappedFin = extractApiData(finR).map((b: any) => ({
          id: b.branchId || b.registryId || b.id,
          bankName: b.bankName,
          branchName: b.branchName,
          ifscCode: b.ifscCode
        }));
        setFinRegistries(mappedFin);
        setUniqueBankNames(Array.from(new Set(mappedFin.map((b: any) => b.bankName).filter(Boolean))) as string[]);
        const branchMap: Record<string, any[]> = {};
        mappedFin.forEach((b: any) => {
          if (b.bankName) { if (!branchMap[b.bankName]) branchMap[b.bankName] = []; branchMap[b.bankName].push(b); }
        });
        setBranchesByBank(branchMap);

      } else if (section === 'kyc') {
        const kycR = await superAdmin.getCommonLookups('KYC_TYPE');
        setKycOptions(processLookup(kycR));

      } else if (section === 'education') {
        const [qualR, eduDeptR, instR, univR] = await Promise.all([
          superAdmin.getCommonLookups('QUAL'),
          superAdmin.getCommonLookups('EDU_DEPT'),
          (superAdmin as any).getEduTree?.('INSTITUTION') || Promise.resolve(null),
          (superAdmin as any).getEduTree?.('UNIVERSITY') || Promise.resolve(null),
        ]);
        setQualificationOptions(processLookup(qualR));
        setEduDeptOptions(processLookup(eduDeptR));
        setEduInstitutions(
          extractApiData(instR).map((n: any) => ({ id: n.eduNodeId || n.id, name: n.nodeName || n.name, parentId: n.parentNodeId ?? n.parentEduNodeId ?? n.parentId }))
        );
        setEduUniversities(
          extractApiData(univR).map((n: any) => ({ id: n.eduNodeId || n.id, name: n.nodeName || n.name }))
        );

      } else if (section === 'experience') {
        const [desgR, compR, skillR] = await Promise.all([
          superAdmin.getCommonLookups('DESG'),
          superAdmin.getCommonLookups('COMPANY'),
          superAdmin.getCommonLookups('SKILL'),
        ]);
        setDesgOptions(processLookup(desgR));
        setExperienceCompanies(processLookup(compR));
        setSkillOptions(processLookup(skillR));

      } else if (section === 'family') {
        const relR = await superAdmin.getCommonLookups('FAMILY_RELATION');
        setRelationOptions(processLookup(relR));
      }

      loadedSections.current.add(groupKey);
    } catch (err: any) {
      toastService.error(`Failed to load options for ${section} form.`);
    } finally {
      setDropdownLoading(false);
    }
  };

  const refetchEmployee = async () => {
    if (!empNo) return;
    try {
      const res = await superAdmin.getEmployeeById(empNo);
      const payload = res?.data || res?.result || res;
      if (payload) {
        setData(payload);
        setIs2faEnabled(!!payload.employee?.is2faEnabled);
      }
    } catch { /* silent */ }
  };

  const fetchManagerOptions = async (keyword: string, pageNumber: number) => {
    try {
      setSearchLoading(true);

      const res = await superAdmin.getAllEmployees({
        gridProperties: { pageNumber, pageSize: 20 },
        search: { searchTerm: keyword },
      });

      const content = res?.data?.content || [];

      setApiEmployees(content);

      // Could use this data to build label map in modal
    } catch (err) {
      // Failed to search managers
    } finally {
      setSearchLoading(false);
    }
  };

  // ── Edit helpers ───────────────────────────────────────────────────────────

  const handleEdit = async (section: string) => {
    if (!data) return;

    // Open modal immediately to improve UX
    setEditingSection(section);

    // Load dropdowns for this section (no-op if already cached)
    await loadSectionDropdowns(section);

    const employee = data.employee || {};
    const job = data.employeeJob || data.jobDetail || {};
    const benefits = data.employeeBenefits || data.benefitDetail || {};
    const addresses = data.employeeAddress || data.contactDetails || [];
    const currentAddress = addresses.find((a: any) => a.addressType === "CURRENT") || addresses[0] || {};
    const permanentAddress = addresses.find((a: any) => a.addressType === "PERMANENT") || {};
    const fitness = data.employeeFitness || data.fitnessDetail || {};
    const kyc = data.employeeIdProof || data.kycDetails || [];
    const education = data.employeeEducation || data.educationDetails || [];
    const experience = data.employeeExperience || data.experienceDetails || [];
    const family = data.employeeFamilyData || data.familyDetails || [];
    const bank = data.employeeBankAcc || data.bankDetails || [];

    // Delay by one tick so React commits dropdown option states before AntD resolves labels
    setTimeout(() => {
      if (section === "basic") {
        basicForm.setFieldsValue({
          firstName: employee.firstName,
          middleName: employee.middleName,
          lastName: employee.lastName,
          genderId: employee.genderId || null,
          dob: employee.dateOfBirth ? dayjs(employee.dateOfBirth) : null,
          maritalStatusId: employee.maritalStatusId || null,
          nationalityId: employee.nationalityId || null,
          motherTongueId: employee.motherTongueId || null,
          religionId: employee.religionId || null,
          recommendationId: employee.recommendationId || null,
          isUser: !!employee.isUser || !!employee.userId,
          roleIds: employee.roleIds && employee.roleIds.length > 0 ? employee.roleIds[0]
            : (employee.roles && employee.roles.length > 0 ? (employee.roles[0].roleId || employee.roles[0].id) : undefined),
        });
      } else if (section === "job") {
        jobForm.setFieldsValue({
          dateOfJoining: job.dateOfJoining ? dayjs(job.dateOfJoining) : null,
          divisionId: job.divisionId || null,
          departmentId: job.departmentId || null,
          designationId: job.designationId || null,
          branchId: job.branchId || null,
          reportsNos: job.reportingManagers?.map((m: any) => m.empNo) || [],
          weekOffDayId: job.weekOffDayId || null,
          salaryCategoryId: job.salaryCategoryId || null,
          accommodationId: job.accommodationId || null,
        });
        if (job.reportingManagers && job.reportingManagers.length > 0) {
          setApiEmployees(job.reportingManagers.map((m: any) => ({
            empNo: m.empNo,
            empName: m.empName || `${m.firstName || ''} ${m.lastName || ''}`.trim()
          })));
        }
      } else if (section === "benefits") {
        benefitsForm.setFieldsValue({
          isPf: benefits.pf === "Yes" || benefits.pf === true,
          pfNo: benefits.pfNo,
          uanNo: benefits.uanNo,
          isEsi: benefits.esi === "Yes" || benefits.esi === true,
          pfEffectiveFrom: benefits.pfEffectiveFrom ? dayjs(benefits.pfEffectiveFrom) : null,
          pfEffectiveTo: benefits.pfEffectiveTo ? dayjs(benefits.pfEffectiveTo) : null,
          esiEffectiveFrom: benefits.esiEffectiveFrom ? dayjs(benefits.esiEffectiveFrom) : null,
          esiEffectiveTo: benefits.esiEffectiveTo ? dayjs(benefits.esiEffectiveTo) : null,
          esiNo: benefits.esiNo,
          uhIdNo: benefits.uhIdNo,
          volPfPct: benefits.voluntaryPfPercent,
          isTravel: benefits.travel === "Yes" || benefits.travel === true,
          isFood: benefits.food === "Yes" || benefits.food === true,
          isResidence: benefits.residence === "Yes" || benefits.residence === true,
        });
      } else if (section === "contact") {
        contactForm.setFieldsValue({
          emailId: currentAddress.emailId || employee.emailId,
          resEmailId: currentAddress.resEmailId || employee.resEmailId,
          mobileNo: currentAddress.mobileNo || employee.mobile,
          resMobileNo: currentAddress.resMobileNo || employee.altMobile || employee.resMobileNo,
          address: currentAddress.address,
          townPostal: currentAddress.townPostal,
          nation: currentAddress.countryGeoId,
          contactState: currentAddress.currentStateGeoId,
          district: currentAddress.districtGeoId,
        });
      } else if (section === "fitness") {
        fitnessForm.setFieldsValue({
          bloodGroupId: fitness.bloodGroupId,
          height: fitness.height,
          weight: fitness.weight,
          idMark1: fitness.identificationMark1 || fitness.idMark1,
          idMark2: fitness.identificationMark2 || fitness.idMark2,
          physicalChallenge: fitness.physicalChallenge === true || fitness.physicalChallenge === "Yes",
          handicapCategory: fitness.handicapCatId,
        });
      } else if (section === "address") {
        const isSame =
          !permanentAddress.address ||
          (permanentAddress.address === currentAddress.address &&
            permanentAddress.townPostal === currentAddress.townPostal &&
            permanentAddress.districtGeoId === currentAddress.districtGeoId);

        addressForm.setFieldsValue({
          address: currentAddress.address,
          townPostal: currentAddress.townPostal,
          district: currentAddress.districtGeoId || null,
          contactState: currentAddress.currentStateGeoId || null,
          nation: currentAddress.countryGeoId || null,
          permanentSameAsCurrent: isSame,
          permanentAddress: isSame ? "" : permanentAddress.address || "",
          permanentTownPostal: isSame ? "" : permanentAddress.townPostal || "",
          permanentDistrict: isSame ? null : permanentAddress.districtGeoId || null,
          permanentState: isSame ? null : permanentAddress.currentStateGeoId || null,
          permanentNation: isSame ? null : permanentAddress.countryGeoId || null,
        });
      } else if (section === "bank") {
        const initBankNames: Record<number, string> = {};
        bankForm.setFieldsValue({
          bankAccount: bank.map((b: any, index: number) => {
            if (b.bankName) initBankNames[index] = b.bankName;
            return {
              bankName: b.bankName,
              branchName: b.branchName,
              ifscCode: b.ifscCode,
              nameInBank: b.nameInBank,   // ✅ was: b.nameOnKYC (wrong field)
              acNo: b.accountNo || b.acNo,
              status: b.status,
              accountType: b.accountType || "SALARY",
              isPrimary: b.isPrimary,
              bankRegistryId: b.branchId,
              passbookImage: b.passbookImage,
            };
          })
        });
        setSelectedBankByField(initBankNames);
      } else if (section === "kyc") {
        kycForm.setFieldsValue({
          idProof: kyc.map((k: any) => ({
            kycId: k.kycDetailId,
            kycType: k.kycTypeId || k.kycType,
            nameOnKYC: k.nameOnKYC,
            kycNo: k.kycNo,
            expiryDate: k.expiryDate ? dayjs(k.expiryDate) : null,
            // ✅ Use the correct backend field names; KycModal.useEffect seeds photos from these
            documentPhoto: k.documentPhoto || k.attachment || null,
            documentPhotoBack: k.documentPhotoBack || k.attachmentBack || null,
          }))
        });
      } else if (section === "education") {
        educationForm.setFieldsValue({
          education: education.map((e: any) => ({
            educationId: e.educationDetailId,
            qualification: e.qualificationId || e.qualification,
            department: e.departmentId ?? e.clgDepartment ?? null,  // ✅ fixed: use departmentId (actual DTO field)
            institution: e.instituteNodeId || e.institution,
            universityBoard: e.universityBoardId || e.universityBoard,
            score: e.score || e.rank,
            yearOfPass: (e.yearPass || e.yearOfPass) ? dayjs(`${e.yearPass || e.yearOfPass}-01-01`) : null,
          }))
        });
      } else if (section === "experience") {
        experienceForm.setFieldsValue({
          experience: experience.map((e: any) => ({
            experienceId: e.experienceDetailId,
            designation: e.expDesignationId || e.designationId || e.designation,
            company: e.companyId || e.company,
            period: e.period,
            responsibility: e.responsibility,
            salary: e.salary,
            specialitySkill: e.specialitySkill ? e.specialitySkill.split(', ') : [],
          }))
        });
      } else if (section === "family") {
        setFamilyPhoto(
          data?.employee?.familyPhoto
            ? { kind: 'existing', preview: data.employee.familyPhoto }
            : null
        );
        familyForm.setFieldsValue({
          familyData: family.map((f: any) => ({
            familyId: f.familyDetailId,
            relationName: f.relationName,
            relationType: f.relationTypeId || f.relationType,
            dateOfBirth: f.dateOfBirth ? dayjs(f.dateOfBirth) : null,
            mobileNo: f.mobile,
            uhIdNo: f.uhIdNo,
            occupation: f.occupation,
            heirshipStatus: f.heirshipStatus === "Yes" || f.heirshipStatus === true,
            heirshipPercent: f.heirshipPercent,
          }))
        });
      }
    }, 0);
  };

  const handleCancelEdit = () => {
    setEditingSection(null);
    basicForm.resetFields();
    jobForm.resetFields();
    benefitsForm.resetFields();
    contactForm.resetFields();
    fitnessForm.resetFields();
    addressForm.resetFields();
    bankForm.resetFields();
    kycForm.resetFields();
    educationForm.resetFields();
    experienceForm.resetFields();
    familyForm.resetFields();
    // Reset lifted photo states when any edit modal is closed
    setBankPassbookPhotos({});
    setFamilyPhoto(null);
    setKycIdProofPhotos({});
  };

  const handleProfilePictureUpload = async (file: File) => {
    if (!empNo || !data) return false;
    const isValidType = file.type === 'image/jpeg' || file.type === 'image/png' || file.type === 'image/webp';
    if (!isValidType) {
      toastService.error('You can only upload image files!');
      return Upload.LIST_IGNORE;
    }
    const isLt2M = isWithinMb(file, MAX_IMAGE_DOC_MB);
    if (!isLt2M) {
      toastService.error('Image must be smaller than 5MB!');
      return Upload.LIST_IGNORE;
    }

    try {
      setPhotoUploading(true);
      const uploadResponse = await fileUploadService.uploadPhoto(file, 'employee');
      const photoUrl = uploadResponse?.data?.key || null;
      if (photoUrl) {
        await superAdmin.updateEmployeePhoto(empNo, photoUrl);
        toastService.success("Profile picture updated successfully!");
        refetchEmployee();
      }
    } catch (err: any) {
      toastService.error(err?.message || "Failed to upload profile picture");
    } finally {
      setPhotoUploading(false);
    }
    return false; // prevent default upload action
  };


  // Fetch child institutions for a given university
  const handleFetchInstitutionsByUniversity = async (universityId: number): Promise<any[]> => {
    try {
      const response = await (superAdmin as any).getEduTree?.('INSTITUTION');
      const allInstitutions = extractApiData(response);
      // Filter institutions where parentNodeId matches the universityId
      const filteredInstitutions = allInstitutions
        .filter((inst: any) => {
          const instParentId = inst.parentNodeId ?? inst.parentEduNodeId ?? inst.parentId;
          return instParentId === universityId;
        })
        .map((inst: any) => ({
          id: inst.eduNodeId || inst.id,
          name: inst.nodeName || inst.name,
          parentId: inst.parentNodeId ?? inst.parentEduNodeId ?? inst.parentId
        }));
      return filteredInstitutions;
    } catch (error) {
      // Error fetching institutions by university
      return [];
    }
  };

  // Handle language addition in BasicInfoModal
  const handleLanguageAdded = (newLanguage: { id: number; name: string }) => {
    setLangOptions(prev => [...prev, newLanguage]);
  };

  const handleDivisionAdded = (newDiv: { id: number; name: string }) => {
    setDivOptions(prev => [...prev, newDiv]);
  };

  const handleDepartmentAdded = (newDept: { id: number; name: string }) => {
    setDeptOptions(prev => [...prev, newDept]);
  };

  const handleDesignationAdded = (newDesg: { id: number; name: string }) => {
    setDesgOptions(prev => [...prev, newDesg]);
  };

  const handleKycTypeAdded = (newKyc: { id: number; name: string }) => {
    setKycOptions(prev => [...prev, newKyc]);
  };

  const handleHandicapAdded = (newHandicap: { id: number; name: string }) => {
    setHandicapOptions(prev => [...prev, newHandicap]);
  };

  const handleCompanyAdded = (newCompany: { id: number; name: string }) => {
    setExperienceCompanies(prev => [...prev, newCompany]);
  };

  const handleRelationshipAdded = (newRelationship: { id: number; name: string }) => {
    setRelationOptions(prev => [...prev, newRelationship]);
  };

  const handleUniversityAdded = (newUniversity: { id: number; name: string }) => {
    setEduUniversities(prev => [...prev, newUniversity]);
  };

  const handleInstitutionAdded = (newInstitution: { id: number; name: string; parentId: number }) => {
    setEduInstitutions(prev => [...prev, newInstitution]);
  };

  const formatPayload = (obj: any): any => {
    if (obj === null || obj === undefined) return obj;
    if (dayjs.isDayjs(obj)) return obj.format("YYYY-MM-DD");
    if (Array.isArray(obj)) return obj.map(formatPayload);
    if (typeof obj === "object") {
      const newObj: any = {};
      Object.keys(obj).forEach(key => {
        newObj[key] = formatPayload(obj[key]);
      });
      return newObj;
    }
    return obj;
  };

  const handleSectionSave = async (section: string) => {
    setSaveLoading(true);
    try {
      let formValues: Record<string, any> = {};
      if (section === "basic") formValues = await basicForm.validateFields();
      else if (section === "job") formValues = await jobForm.validateFields();
      else if (section === "benefits") formValues = benefitsForm.getFieldsValue();
      else if (section === "contact") formValues = await contactForm.validateFields();
      else if (section === "fitness") formValues = fitnessForm.getFieldsValue();
      else if (section === "address") formValues = await addressForm.validateFields();
      else if (section === "bank") {
        // For bank accounts, rely on visible required fields and avoid brittle validateFields
        formValues = bankForm.getFieldsValue(true);
      }
      else if (section === "kyc") formValues = await kycForm.validateFields();
      else if (section === "education") formValues = await educationForm.validateFields();
      else if (section === "experience") formValues = await experienceForm.validateFields();
      else if (section === "family") formValues = await familyForm.validateFields();

      const fv = formatPayload(formValues);
      const empNo = data?.employee?.employeeNo || data?.employee?.empNo;

      if (!empNo) throw new Error("Employee Number not found. Please refresh the page.");

      // ── Call Specialized API based on Section ─────────────────────────────

      if (section === "basic") {
        const selectedRoleId =
          fv.roleIds !== undefined && fv.roleIds !== null && fv.roleIds !== ""
            ? Number(fv.roleIds)
            : null;
        await superAdmin.updateEmployeeBasic(empNo, {
          firstName: fv.firstName,
          middleName: fv.middleName,
          lastName: fv.lastName,
          genderId: fv.genderId,
          dob: fv.dob,
          maritalStatusId: fv.maritalStatusId,
          nationalityId: fv.nationalityId,
          motherTongueId: fv.motherTongueId,
          religionId: fv.religionId,
          recommendationId: fv.recommendationId,
          isUser: fv.isUser,
          roleIds: selectedRoleId !== null && !Number.isNaN(selectedRoleId) ? [selectedRoleId] : [],
        });
      } else if (section === "job") {
        await superAdmin.updateEmployeeJob(empNo, {
          dateOfJoining: fv.dateOfJoining,
          divisionId: fv.divisionId,
          departmentId: fv.departmentId,
          designationId: fv.designationId,
          branchId: fv.branchId,
          // Managers are edited in their own section; sending [] here would wipe them.
          ...(fv.reportsNos !== undefined ? { reportsNos: fv.reportsNos } : {}),
          weekOffDayId: fv.weekOffDayId || null,
          salaryCategoryId: fv.salaryCategoryId,
          accommodationId: fv.accommodationId,
        });
      } else if (section === "benefits") {
        // Upload any newly picked statutory PDFs first, so the keys go out with the save.
        // An empty string tells the API to clear a document the user removed; undefined
        // leaves whatever is already on file untouched.
        const resolveDoc = async (
          doc: BenefitDocState | undefined,
          type: "epfForm2" | "esicPehchan"
        ): Promise<string | undefined> => {
          if (!doc) return undefined;
          if (doc.file) {
            const resp = await fileUploadService.uploadPhoto(doc.file, type);
            return resp?.data?.key || resp?.key;
          }
          if (doc.cleared) return "";
          return undefined;
        };

        const [epfForm2Doc, esicPehchanDoc] = await Promise.all([
          resolveDoc(benefitDocs.epfForm2, "epfForm2"),
          resolveDoc(benefitDocs.esicPehchan, "esicPehchan"),
        ]);

        await superAdmin.updateEmployeeBenefits(empNo, {
          isPf: !!fv.isPf,
          pfNo: fv.pfNo,
          uanNo: fv.uanNo,
          isEsi: !!fv.isEsi,
          // Dates only matter while the matching benefit is on; an empty date means "no limit".
          // formatPayload has already turned the dayjs values into "YYYY-MM-DD" strings.
          pfEffectiveFrom: fv.isPf && fv.pfEffectiveFrom ? fv.pfEffectiveFrom : null,
          pfEffectiveTo: fv.isPf && fv.pfEffectiveTo ? fv.pfEffectiveTo : null,
          esiEffectiveFrom: fv.isEsi && fv.esiEffectiveFrom ? fv.esiEffectiveFrom : null,
          esiEffectiveTo: fv.isEsi && fv.esiEffectiveTo ? fv.esiEffectiveTo : null,
          esiNo: fv.esiNo,
          uhIdNo: fv.uhIdNo,
          volPfPct: fv.volPfPct,
          ...(epfForm2Doc !== undefined && { epfForm2Doc }),
          ...(esicPehchanDoc !== undefined && { esicPehchanDoc }),
        });
        setBenefitDocs({});
      } else if (section === "fitness") {
        await superAdmin.updateEmployeeFitness(empNo, {
          bloodGroupId: fv.bloodGroupId,
          height: fv.height,
          weight: fv.weight,
          idMark1: fv.idMark1,
          idMark2: fv.idMark2,
          physicalChallenge: !!fv.physicalChallenge,
          handicapCatId: !!fv.physicalChallenge ? fv.handicapCategory : null,
        });
      } else if (section === "contact") {
        const contactDetails = (data.employeeAddress || []).map((a: any) => {
          if (a.addressType === "CURRENT") {
            return {
              ...a,
              addressType: "CURRENT",
              addressText: fv.address,
              pincode: fv.townPostal ? parseInt(fv.townPostal.toString().replace(/\D/g, '')) : null,
              countryGeoId: fv.nation,
              geoId: fv.contactState,
              districtGeoId: fv.district,
              emailId: fv.emailId,
              resEmailId: fv.resEmailId,
              mobileNo: fv.mobileNo,
              resMobileNo: fv.resMobileNo,
              isPrimary: true,
            };
          }
          return {
            ...a,
            emailId: fv.emailId,
            resEmailId: fv.resEmailId,
            mobileNo: fv.mobileNo,
            resMobileNo: fv.resMobileNo
          };
        });
        await superAdmin.updateEmployeeContact(empNo, contactDetails);
      } else if (section === "address") {
        const existingCurrent = (data.employeeAddress || []).find((a: any) => a.addressType === "CURRENT") || {};
        const existingPermanent = (data.employeeAddress || []).find((a: any) => a.addressType === "PERMANENT") || {};

        const currentContactDetails = {
          addressType: "CURRENT",
          isPrimary: true,
          addressText: fv.address,
          pincode: fv.townPostal ? parseInt(fv.townPostal.toString().replace(/\D/g, '')) : null,
          districtGeoId: fv.district,
          geoId: fv.contactState,
          countryGeoId: fv.nation,
          emailId: existingCurrent.emailId || null,
          resEmailId: existingCurrent.resEmailId || null,
          mobileNo: existingCurrent.mobileNo || null,
          resMobileNo: existingCurrent.resMobileNo || null
        };

        const finalAddresses = [currentContactDetails];

        if (fv.permanentSameAsCurrent) {
          finalAddresses.push({
            ...currentContactDetails,
            addressType: "PERMANENT",
            isPrimary: false
          });
        } else if (fv.permanentAddress) {
          finalAddresses.push({
            addressType: "PERMANENT",
            isPrimary: false,
            addressText: fv.permanentAddress,
            pincode: fv.permanentTownPostal ? parseInt(fv.permanentTownPostal.toString().replace(/\D/g, '')) : null,
            districtGeoId: fv.permanentDistrict,
            geoId: fv.permanentState,
            countryGeoId: fv.permanentNation,
            emailId: existingPermanent.emailId || existingCurrent.emailId || null,
            resEmailId: existingPermanent.resEmailId || existingCurrent.resEmailId || null,
            mobileNo: existingPermanent.mobileNo || existingCurrent.mobileNo || null,
            resMobileNo: existingPermanent.resMobileNo || existingCurrent.resMobileNo || null
          });
        }

        await superAdmin.updateEmployeeContact(empNo, finalAddresses);
      } else if (section === "bank") {
        const bankAccounts = fv.bankAccount || [];
        const hasPrimary = bankAccounts.some((acc: any) => acc?.isPrimary === true);

        if (!hasPrimary) {
          // Ask for confirmation before saving without a primary account – keep inside modal
          setSaveLoading(false);
          setPendingBankSave({ empNo, bankAccounts });
          return;
        }

        const bankDetails = await Promise.all(bankAccounts.map(async (b: any, index: number) => {
          // ✅ Use the lifted passbook photos state (file uploaded by BankModal → bubbled up via onPassbookPhotosChange)
          const liftedPhoto = bankPassbookPhotos[index];
          let attachmentUrl = b.passbookImage || null;  // existing URL in form (prefilled on open)

          if (liftedPhoto?.file) {
            try {
              const uploadResp = await fileUploadService.uploadPhoto(liftedPhoto.file, 'employee', { docType: 'passbook' });
              attachmentUrl = uploadResp?.data?.key || attachmentUrl;
            } catch (err) {
              console.error("Failed to upload passbook photo", err);
            }
          }

          return {
            branchId: b.bankRegistryId,
            bankId: b.bankId,
            bankName: b.bankName,
            branchName: b.branchName,
            ifscCode: b.ifscCode,
            nameInBank: b.nameInBank,
            acNo: b.acNo,
            status: b.status,
            accountType: b.accountType || "SALARY",
            isPrimary: b.isPrimary || false,
            passbookImage: attachmentUrl
          };
        }));
        await superAdmin.updateEmployeeBank(empNo, bankDetails);
      } else if (section === "kyc") {
        const kycDetails = await Promise.all((fv.idProof || []).map(async (k: any, index: number) => {
          // ✅ Use lifted KYC photo state from KycModal (bubbled via onIdProofPhotosChange)
          const liftedPhotos = kycIdProofPhotos[index];
          const existingRecord = kyc.find((old: any) => old.kycDetailId === k.kycId);

          // Start with existing URLs (from prefill)
          let attachmentUrl = k.documentPhoto || existingRecord?.documentPhoto || existingRecord?.attachment || null;
          let attachmentBackUrl = k.documentPhotoBack || existingRecord?.documentPhotoBack || existingRecord?.attachmentBack || null;

          // Upload new front photo if a new file was selected
          if (liftedPhotos?.front?.file) {
            try {
              const frontResp = await fileUploadService.uploadPhoto(liftedPhotos.front.file, 'idProof', { kycType: k.kycType, side: 'front' });
              attachmentUrl = frontResp?.data?.key || attachmentUrl;
            } catch (err) {
              console.error("Failed to upload KYC front photo", err);
            }
          }

          // Upload new back photo if a new file was selected
          if (liftedPhotos?.back?.file) {
            try {
              const backResp = await fileUploadService.uploadPhoto(liftedPhotos.back.file, 'idProof', { kycType: k.kycType, side: 'back' });
              attachmentBackUrl = backResp?.data?.key || attachmentBackUrl;
            } catch (err) {
              console.error("Failed to upload KYC back photo", err);
            }
          }

          return {
            kycDetailId: k.kycId,
            kycTypeId: k.kycType,
            nameInKyc: k.nameOnKYC,
            kycNo: k.kycNo,
            expiryDate: k.expiryDate,
            attachment: attachmentUrl,
            attachmentBack: attachmentBackUrl,
          };
        }));
        await superAdmin.updateEmployeeKyc(empNo, kycDetails);
      } else if (section === "education") {
        const educationDetails = (fv.education || []).map((e: any) => ({
          educationDetailId: e.educationId,
          qualificationId: e.qualification,
          clgDepartment: e.department,   // ✅ EducationDetailDTO.clgDepartment is Integer — form field 'department' holds the ID
          instituteNodeId: e.institution,
          universityBoardId: e.universityBoard,
          score: e.score ?? null,
          rank: e.score ?? null,
          yearPass: e.yearOfPass ? dayjs(e.yearOfPass).year() : null,
        }));
        await superAdmin.updateEmployeeEducation(empNo, educationDetails);
      } else if (section === "experience") {
        const experienceDetails = (fv.experience || []).map((e: any) => ({
          experienceDetailId: e.experienceId,
          expDesignationId: e.designation,
          companyId: e.company,
          period: e.period,
          responsibility: e.responsibility,
          salary: e.salary,
          specialitySkill: Array.isArray(e.specialitySkill) ? e.specialitySkill.join(', ') : e.specialitySkill,
        }));
        await superAdmin.updateEmployeeExperience(empNo, experienceDetails);
      } else if (section === "family") {
        setPhotoUploading(true);
        let familyPhotoUrl = null;
        if (familyPhoto?.kind === 'new' && familyPhoto.file) {
          // It's a newly selected file
          const uploadResponse = await fileUploadService.uploadPhoto(familyPhoto.file, 'employee');
          familyPhotoUrl = uploadResponse?.data?.key || null;
        } else if (familyPhoto?.preview) {
          // Keep existing
          familyPhotoUrl = familyPhoto.preview;
        } else {
          // Null means it was removed
          familyPhotoUrl = null;
        }
        setPhotoUploading(false);

        const familyDetails = (fv.familyData || []).map((f: any) => ({
          familyDetailId: f.familyId,
          relationName: f.relationName,
          relationTypeId: f.relationType,
          dob: f.dateOfBirth,
          mobileNo: f.mobileNo,
          uhIdNo: f.uhIdNo,
          occupation: f.occupation,
          heirshipStatus: !!f.heirshipStatus,
          heirshipPct: f.heirshipPercent,
        }));

        await superAdmin.updateEmployeeFamily(empNo, familyDetails);

        // Patch basic info with the family photo
        if (familyPhotoUrl !== data?.employee?.familyPhoto) {
          await superAdmin.updateEmployeeFamilyPhoto(empNo, familyPhotoUrl);
        }
      }

      setRefreshingSection(section);
      toastService.success("Changes saved successfully");
      setEditingSection(null);
      await refetchEmployee();
      setRefreshingSection(null);
    } catch (err: any) {
      if (err?.errorFields) {
        toastService.error("Please fill all required fields");
      } else {
        toastService.error(err?.message || err?.data?.message || "Failed to save changes");
      }
    } finally {
      setSaveLoading(false);
    }
  };

  // ── Login / Password ──────────────────────────────────────────────────────

  const handleUserToggle = async (checked: boolean) => {
    const empNoVal = data?.employee?.employeeNo;
    if (!empNoVal) { toastService.error("Employee Number not found"); return; }
    modal.confirm({
      title: `${checked ? "Enable" : "Disable"} login access?`,
      content: checked ? "The employee will be able to log in with their email." : "Login access will be revoked.",
      zIndex: 2000,
      onOk: async () => {
        try {
          await superAdmin.toggleUserAccess(empNoVal, checked);
          setIsUserEnabled(checked);
          toastService.success(`Login access ${checked ? "enabled" : "disabled"}.`);
        } catch (err: any) {
          toastService.error(typeof err === "string" ? err : err.message || "Failed");
        }
      },
    });
  };

  const handle2FaToggle = async (checked: boolean) => {
    const empNoVal = data?.employee?.employeeNo;
    if (!empNoVal) { toastService.error("Employee Number not found"); return; }
    modal.confirm({
      title: `${checked ? "Enable" : "Disable"} two-factor authentication?`,
      content: checked
        ? "The employee will be asked for an OTP sent to their email on every login."
        : "The employee will be able to log in with password only.",
      zIndex: 2000,
      onOk: async () => {
        try {
          await superAdmin.toggleUser2Fa(empNoVal, checked);
          setIs2faEnabled(checked);
          toastService.success(`Two-factor authentication ${checked ? "enabled" : "disabled"}.`);
        } catch (err: any) {
          toastService.error(typeof err === "string" ? err : err.message || "Failed");
        }
      },
    });
  };

  const handlePasswordSubmit = async () => {
    try {
      const values = await passwordForm.validateFields();
      setPasswordLoading(true);
      const empData = data?.employee || {};

      if (empData.userId != null) {
        await superAdmin.adminChangePassword(empData.userId, values.password);
        setPasswordModalVisible(false);
        passwordForm.resetFields();
        toastService.success("Password changed successfully");
      } else {
        await superAdmin.toggleUserAccess(empData.employeeNo, true, values.password);
        setPasswordModalVisible(false);
        passwordForm.resetFields();
        setIsUserEnabled(true);
        toastService.success("Password set and login enabled");
      }
    } catch (err: any) {
      if (err?.errorFields) {
        return;
      }
      const msg =
        typeof err === "string"
          ? err
          : err?.response?.data?.message || err?.message || "Failed to change password";
      passwordForm.setFields([{ name: "password", errors: [msg] }]);
      toastService.error(msg);
    } finally {
      setPasswordLoading(false);
    }
  };

  // ── Export Report (server-generated, bilingual) ──────────────────────────
  // Replaces the old client-side jsPDF export: the backend renders via
  // Gotenberg (real Chromium/HarfBuzz text shaping), caches the PDF per
  // (employee, language), and this just fetches or triggers it.
  // Deliberately does not touch result.downloadUrl. That is a presigned storage URL,
  // and handing it to window.open both opened the PDF in a tab instead of saving it and
  // failed outright over https — storage answers on plain http from a host with no valid
  // certificate. The bytes are downloaded separately through the API; this only records
  // the timestamp and surfaces what the backend could not fill in.
  const noteReportResult = (
    result:
      | { downloadUrl?: string; generatedAt?: string; warnings?: string[] | null }
      | undefined
  ) => {
    if (result?.generatedAt) setReportGeneratedAt(result.generatedAt);

    // The backend reports whatever it could not fill in (no heir flagged, no bank
    // row, ...) as plain sentences. Surface them alongside the report — never
    // instead of it. Empty or absent is the normal case, and then nothing shows.
    const warnings = result?.warnings;
    const messages = Array.isArray(warnings) ? warnings.filter(Boolean) : [];
    if (messages.length === 0) return;

    modal.info({
      title: "Report generated — some data is missing",
      zIndex: 2000,
      width: 560,
      content: (
        <ul style={{ margin: "8px 0 0", paddingLeft: 20 }}>
          {messages.map((message, index) => (
            <li key={index} style={{ marginBottom: 6 }}>{message}</li>
          ))}
        </ul>
      ),
    });
  };

  // Show whether a report already exists as soon as the page (or the language
  // selector) settles, so "Export Report" isn't a blind action. Deliberately the
  // status endpoint and not the report endpoint: the latter renders on a cache
  // miss, which would kick off a generation on every first view of an employee.
  useEffect(() => {
    if (!empNo) return;
    let cancelled = false;
    (async () => {
      try {
        const status = await superAdmin.getPersonalFileReportStatus(empNo as string, exportLang);
        if (!cancelled) setReportGeneratedAt(status?.generatedAt ?? null);
      } catch {
        // Non-critical: the button still works, it just can't say when the
        // cached copy was made. Staying quiet beats a toast on page load.
        if (!cancelled) setReportGeneratedAt(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [empNo, exportLang]);

  // Two calls on purpose. The first returns the generation metadata — whether it had to
  // render, and which fields came out blank — which is what HR needs to see; the second
  // pulls the bytes. Folding them into one would mean either losing the warnings or
  // encoding them into headers on a binary response.
  const saveReport = async (lang: ExportLang) => {
    const response = await superAdmin.downloadPersonalFileReport(empNo as string, lang);
    viewBlobResponse(response, `PersonalFile_${empNo}.pdf`);
  };

  const handleExportReport = async (lang: ExportLang) => {
    setExporting(true);
    try {
      const result = await superAdmin.getPersonalFileReport(empNo as string, lang);
      noteReportResult(result);
      await saveReport(lang);
      toastService.success(result?.regenerated ? "Report generated" : "Report ready");
    } catch (error: any) {
      toastService.error(typeof error === "string" ? error : "Failed to load report");
    } finally {
      setExporting(false);
    }
  };

  const handleRegenerateReport = async (lang: ExportLang) => {
    setRegenerating(true);
    try {
      const result = await superAdmin.regeneratePersonalFileReport(empNo as string, lang);
      noteReportResult(result);
      await saveReport(lang);
      toastService.success("Report regenerated");
    } catch (error: any) {
      toastService.error(typeof error === "string" ? error : "Failed to regenerate report");
    } finally {
      setRegenerating(false);
    }
  };


  // ── Render ─────────────────────────────────────────────────────────────────

  if (pageLoading) {
    return (
      <div className="loading-container">
        <Spin size="large" />
      </div>
    );
  }

  if (!data) return null;

  const employee = data.employee || {};
  const fitness = data.employeeFitness || data.fitnessDetail || {};
  const job = data.employeeJob || data.jobDetail || {};
  const addresses = data.employeeAddress || data.contactDetails || [];
  const currentAddress = addresses.find((a: any) => a.addressType === "CURRENT") || addresses[0] || {};
  const permanentAddress = addresses.find((a: any) => a.addressType === "PERMANENT") || {};
  const benefits = data.employeeBenefits || data.benefitDetail || {};
  const education = data.employeeEducation || data.educationDetails || [];
  const experience = data.employeeExperience || data.experienceDetails || [];
  const family = data.employeeFamilyData || data.familyDetails || [];
  const kyc = data.employeeIdProof || data.kycDetails || [];
  const bank = data.employeeBankAcc || data.bankDetails || [];

  const fullName = `${employee.firstName || ""} ${employee.middleName || ""} ${employee.lastName || ""}`.trim();

  const titleProps = {
    canEdit,
    onEdit: handleEdit,
  };

  /**
   * Generic DOB Handlers to support masking, future date prevention, and age validation
   */
  const handleGenericDobKeyDown = (
    e: React.KeyboardEvent<HTMLElement>,
    form: any,
    fieldName: string | (string | number)[],
    minAge: number = 0
  ) => {
    const allowedKeys = ['Backspace', 'Tab', 'ArrowLeft', 'ArrowRight', 'Delete', 'Enter'];
    if (allowedKeys.includes(e.key) || e.ctrlKey || e.metaKey) return;

    if (!/^\d$/.test(e.key)) {
      e.preventDefault();
      return;
    }

    const target = e.target as HTMLInputElement;
    let val = target.value.replace(/\D/g, '');

    if (val.length >= 8) {
      e.preventDefault();
      return;
    }

    setTimeout(() => {
      let newVal = target.value.replace(/\D/g, '');
      if (newVal.length > 2 && newVal.length <= 4) {
        target.value = newVal.slice(0, 2) + '/' + newVal.slice(2);
      } else if (newVal.length > 4) {
        target.value = newVal.slice(0, 2) + '/' + newVal.slice(2, 4) + '/' + newVal.slice(4, 8);
      }

      if (newVal.length === 8) {
        const parsedDate = dayjs(`${newVal.slice(4, 8)}-${newVal.slice(2, 4)}-${newVal.slice(0, 2)}`);
        if (parsedDate.isValid()) {
          const age = dayjs().diff(parsedDate, "year");
          const isTooYoung = age < minAge;
          const isFuture = parsedDate.isAfter(dayjs());

          if (isTooYoung || isFuture) {
            const errorMsg = isFuture ? "Date cannot be in the future" : `Must be at least ${minAge} years of age`;
            form.setFieldValue(fieldName, undefined);
            target.value = '';
            setTimeout(() => {
              form.setFields([{
                name: fieldName,
                value: undefined,
                errors: [errorMsg]
              }]);
            }, 50);
          }
        }
      }
    }, 0);
  };

  const handleGenericDobChange = (
    date: dayjs.Dayjs | null,
    form: any,
    fieldName: string | (string | number)[],
    minAge: number = 0
  ) => {
    if (date && date.isValid()) {
      const age = dayjs().diff(date, "year");
      const isTooYoung = age < minAge;
      const isFuture = date.isAfter(dayjs());

      if (isTooYoung || isFuture) {
        const errorMsg = isFuture ? "Date cannot be in the future" : `Must be at least ${minAge} years of age`;
        form.setFieldValue(fieldName, undefined);
        setTimeout(() => {
          form.setFields([{
            name: fieldName,
            value: undefined,
            errors: [errorMsg]
          }]);
        }, 50);
      }
    }
  };

  const handleDobKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    handleGenericDobKeyDown(e, basicForm, 'dob', 15);
  };

  const handleDobChange = (date: dayjs.Dayjs | null) => {
    handleGenericDobChange(date, basicForm, 'dob', 15);
  };

  const handleBankNameSelect = (bankName: string, fieldIndex: number) => {
    setSelectedBankByField(prev => ({ ...prev, [fieldIndex]: bankName }));

    // Use setFieldValue on specific paths instead of setFieldsValue(all)
    // This is more efficient and avoids re-render issues in Form.List
    bankForm.setFieldValue(['bankAccount', fieldIndex, 'bankName'], bankName);
    bankForm.setFieldValue(['bankAccount', fieldIndex, 'bankRegistryId'], undefined);
    bankForm.setFieldValue(['bankAccount', fieldIndex, 'branchName'], '');
    bankForm.setFieldValue(['bankAccount', fieldIndex, 'ifscCode'], '');

    // Explicitly validate this field path to show the required error for the branch selection
    bankForm.validateFields([['bankAccount', fieldIndex, 'bankRegistryId']]);
  };

  const handleBranchSelect = (bankRegistryId: number, fieldIndex: number) => {
    // String comparison for IDs to avoid type mismatches (number vs string)
    const selectedBank = finRegistries.find((bank) =>
      String(bank.id) === String(bankRegistryId) ||
      String(bank.registryId) === String(bankRegistryId)
    );
    if (!selectedBank) return;

    // Update specific fields. This ensures Ant Design's Form.List knows exactly what changed.
    bankForm.setFieldValue(['bankAccount', fieldIndex, 'bankRegistryId'], bankRegistryId);
    bankForm.setFieldValue(['bankAccount', fieldIndex, 'bankName'],
      selectedBank.bankName || selectedBank.name || bankForm.getFieldValue(['bankAccount', fieldIndex, 'bankName']));
    bankForm.setFieldValue(['bankAccount', fieldIndex, 'branchName'], selectedBank.branchName ?? '');
    bankForm.setFieldValue(['bankAccount', fieldIndex, 'ifscCode'], selectedBank.ifscCode ?? '');

    // Reset the error for this specific field manually and then re-validate to be absolutely sure the inline error disappears.
    bankForm.setFields([
      {
        name: ['bankAccount', fieldIndex, 'bankRegistryId'],
        errors: [],
        value: bankRegistryId,
      },
    ]);
  };

  const renderModalContent = () => {
    if (!editingSection) return null;

    switch (editingSection) {
      default:
        return null;
    }
  };

  const sectionLabels: Record<string, string> = {
    basic: "Basic Information",
    job: "Job Information",
    benefits: "Benefits",
    contact: "Contact Information",
    fitness: "Fitness & Health",
    address: "Address",
    bank: "Bank Accounts",
    kyc: "ID Proof",
    education: "Education",
    experience: "Experience",
    family: "Family"
  };

  // Build the "more actions" menu from only the operations this user may perform.
  const moreActionItems = [
    canExportReport
      ? { key: "regenerate", label: "Regenerate Report", onClick: () => handleRegenerateReport(exportLang) }
      : null,
    canItDeclaration ? { type: "divider" as const } : null,
    canItDeclaration ? { key: "1", label: "Release IT Declaration" } : null,
    canItDeclaration ? { key: "2", label: "Release Proof Of Investments" } : null,
    canExitProcess ? { type: "divider" as const } : null,
    canExitProcess
      ? {
          key: "3",
          label: "Initiate Exit Process",
          danger: true,
          onClick: () => navigate(`/employee/${empNo}/exit-process`),
        }
      : null,
  ].filter(Boolean) as any[];

  return (
    <div className={`view-employee-container ${isMobile ? "shift-page-container-mobile" : "shift-page-container"}`}>
      {contextHolder}

      {/* Page Header */}
      <Row gutter={[16, 16]} align="middle" className="shift-header-row">
        <Col xs={24}>
          {isMobile ? (
            <Flex vertical gap="middle">
              <Flex align="center" gap="large">
                <span 
                  onClick={() => navigate(-1)} 
                  style={{ cursor: "pointer", color: "black", display: "flex", alignItems: "center", gap: "8px", fontSize: "16px", fontWeight: 500 }}
                >
                  <ArrowLeftOutlined /> Back
                </span>
                <div>
                  <Title level={3} className="shift-title">Employee Details</Title>
                  <Breadcrumb
                    className="shift-breadcrumb-pointer"
                    items={[
                      { title: <HomeOutlined />, onClick: () => navigate("/") },
                      { title: "Employee", onClick: () => navigate("/employee") },
                      { title: fullName || "Employee Details" },
                    ]}
                  />
                </div>
              </Flex>
              <Flex align="center" gap="small" wrap="wrap">
                {canExportReport && (
                  <>
                    <Select
                      value={exportLang}
                      onChange={(v) => setExportLang(v)}
                      options={[
                        { value: "ta", label: "EN + TA" },
                        { value: "hi", label: "EN + HI" },
                      ]}
                      size="small"
                      style={{ width: 96 }}
                    />
                    <Button
                      type="primary"
                      icon={<DownloadOutlined />}
                      loading={exporting}
                      disabled={regenerating}
                      size="small"
                      onClick={() => handleExportReport(exportLang)}
                    >
                      Export
                    </Button>
                  </>
                )}
                {moreActionItems.length > 0 && (
                  <Dropdown
                    disabled={regenerating}
                    menu={{ items: moreActionItems }}
                  >
                    <Button icon={<EllipsisOutlined />} size="small" className="more-actions-btn" />
                  </Dropdown>
                )}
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
                  <Title level={2} className="shift-title">Employee Details</Title>
                  <Breadcrumb
                    className="shift-breadcrumb-pointer"
                    items={[
                      { title: <HomeOutlined />, onClick: () => navigate("/") },
                      { title: "Employee", onClick: () => navigate("/employee") },
                      { title: fullName || "Employee Details" },
                    ]}
                  />
                </div>
              </Flex>
              <Flex align="center" gap="small">
                {canExportReport && (
                  <>
                    <Select
                      value={exportLang}
                      onChange={(v) => setExportLang(v)}
                      options={[
                        { value: "ta", label: "English + Tamil" },
                        { value: "hi", label: "English + Hindi" },
                      ]}
                      style={{ width: 160 }}
                    />
                    <Button
                      type="primary"
                      icon={<DownloadOutlined />}
                      loading={exporting}
                      disabled={regenerating}
                      onClick={() => handleExportReport(exportLang)}
                    >
                      Export Report
                    </Button>
                  </>
                )}
                {moreActionItems.length > 0 && (
                  <Dropdown
                    disabled={regenerating}
                    menu={{ items: moreActionItems }}
                  >
                    <Button icon={<EllipsisOutlined />} className="more-actions-btn" />
                  </Dropdown>
                )}
                {regenerating && (
                  <Flex align="center" gap={8}>
                    <Spin size="small" />
                    <Text type="secondary" style={{ fontSize: 13 }}>Regenerating report…</Text>
                  </Flex>
                )}
              </Flex>
            </Flex>
          )}
        </Col>
      </Row>

      <style>{`
        .employee-view-left-col { display: flex; flex-direction: column; gap: 24px; }
        .employee-view-right-col { display: flex; flex-direction: column; gap: 24px; }
        @media (min-width: 992px) {
          .employee-view-left-col { border-right: 1px solid #f0f0f0; }
        }
          .employee-view-left-col { border-right: 1px solid #f0f0f0; }
        }
        .premium-list-item {
          background: #ffffff;
          border: 1px solid #f0f0f0;
          border-radius: 12px;
          padding: 32px 24px 16px 24px !important;
          margin-bottom: 24px;
          position: relative;
          transition: all 0.3s ease;
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.02);
        }
        .premium-list-item:hover {
          border-color: #d0e8fb;
          box-shadow: 0 6px 16px rgba(0, 0, 0, 0.04);
        }
        .item-delete-btn {
          position: absolute !important;
          top: 12px !important;
          right: 12px !important;
          z-index: 10;
          color: #ff4d4f !important;
          opacity: 0.6;
          border-radius: 8px !important;
          width: 32px !important;
          height: 32px !important;
          display: flex !important;
          align-items: center;
          justify-content: center;
          transition: all 0.2s !important;
          border: none !important;
          background: transparent !important;
        }
        .item-delete-btn:hover {
          opacity: 1 !important;
          color: #ff4d4f !important;
          background: #fff1f0 !important;
          transform: scale(1.1);
        }
        .profile-avatar-container {
          position: relative;
          display: inline-block;
          border-radius: 50%;
        }
        .profile-avatar-upload {
          position: absolute;
          bottom: 0;
          right: 0;
          z-index: 10;
        }
        .profile-avatar-edit-icon {
          width: 32px;
          height: 32px;
          background-color: #9E9E9E;
          border: 2px solid white;
          border-radius: 50%;
          display: flex;
          justify-content: center;
          align-items: center;
          color: white;
          cursor: pointer;
          box-shadow: 0 2px 6px rgba(0,0,0,0.2);
          transition: all 0.2s ease;
        }
        .profile-avatar-edit-icon:hover {
          background-color: #757575;
          transform: scale(1.05);
        }
      `}</style>


      {/* Profile Header */}
      <Card className="profile-header-card">
        <Row gutter={24} align="middle">
          <Col>
            <div className="profile-avatar-container">
              <RefreshableAvatar size={100} icon={<UserOutlined />} src={employee.employeePhotoId} className="profile-avatar" />
              {canEdit && (
                <Upload
                  name="avatar"
                  showUploadList={false}
                  beforeUpload={handleProfilePictureUpload}
                  disabled={photoUploading}
                  accept={IMAGE_ACCEPT}
                  className="profile-avatar-upload"
                >
                  <div className="profile-avatar-edit-icon" title="Update Profile Picture">
                    {photoUploading ? <Spin size="small" /> : <EditOutlined style={{ fontSize: '14px' }} />}
                  </div>
                </Upload>
              )}
            </div>
          </Col>
          <Col flex="auto">
            <Title level={3} className="profile-name">{fullName}</Title>
            <Flex gap="small" align="center" wrap="wrap">
              <Text className="profile-emp-no">{employee.employeeNo || "-"}</Text>
              <EmployeeStatusDropdown employee={employee} onUpdate={refetchEmployee} />
            </Flex>
            <div className="profile-contact-row">
              {employee.emailId && <Tag icon={<MailOutlined />} color="blue" className="profile-contact-tag">{employee.emailId}</Tag>}
              {employee.mobile && <Tag icon={<PhoneOutlined />} color="green" className="profile-contact-tag">{employee.mobile}</Tag>}
            </div>
          </Col>
          <Col>
            <Flex gap={12} align="start">
              {employee.roleDisplayNames && employee.roleDisplayNames.length > 0 && (
                <div className="profile-info-box">
                  <Text strong className="profile-info-box-title">User Roles</Text>
                  <Flex gap="4px" wrap="wrap" justify="center" className="profile-roles-wrapper">
                    {employee.roleDisplayNames.map((displayName: string, idx: number) => (
                      <Tag key={idx} color="purple" className="profile-role-tag">
                        {displayName}
                      </Tag>
                    ))}
                  </Flex>
                </div>
              )}
              <div className="profile-info-box">
                <Text strong className="profile-info-box-title">Password</Text>
                <Button size="small" icon={<LockOutlined />} onClick={() => setPasswordModalVisible(true)} disabled={!canPassword || isInactiveEmployee}>
                  {employee.hashpassword === 1 ? "Change" : "Set"}
                </Button>
              </div>
              <div className="profile-info-box">
                <Text strong className="profile-info-box-title">Can Login</Text>
                <Tooltip title={isInactiveEmployee ? "Employee is inactive" : !canLoginAccess ? "No permission" : !employee.emailId ? "Email required" : ""}>
                  <Switch checked={isUserEnabled} onChange={handleUserToggle} disabled={!canLoginAccess || !employee.emailId || isInactiveEmployee}
                    className={isUserEnabled ? "profile-login-switch--active" : ""} />
                </Tooltip>
              </div>
              <div className="profile-info-box">
                <Text strong className="profile-info-box-title">2FA</Text>
                <Tooltip title={!can2fa ? "No permission" : !isUserEnabled ? "No user account" : ""}>
                  <Switch checked={is2faEnabled} onChange={handle2FaToggle} disabled={!can2fa || !isUserEnabled || isInactiveEmployee}
                    className={is2faEnabled ? "profile-login-switch--active" : ""} />
                </Tooltip>
              </div>
            </Flex>
          </Col>
        </Row>
      </Card>

      {/* ── Tabs Layout ── */}
      <Tabs
        defaultActiveKey="1"
        className="profile-login-label-col"
        tabBarGutter={40}
        tabBarStyle={{ marginBottom: 24 }}
        items={[
          {
            key: "1",
            label: "Overview",
            children: (
              <Row gutter={[24, 24]} className="profile-stats-row">
                <Col xs={24} lg={24} className="employee-view-left-col">
                  {/* Basic Info */}
                  <SectionCard
                    title={<EditableTitle label="Basic Information" section="basic" {...titleProps} />}
                    loading={refreshingSection === "basic"}
                  >
                    <Row gutter={[16, 0]}>
                      <Col span={12}>
                        <InfoRow label="First Name" value={employee.firstName} />
                        <InfoRow label="Last Name" value={employee.lastName} />
                        <InfoRow label="Middle Name" value={employee.middleName} />
                        <InfoRow label="Gender" value={employee.gender} />
                        <InfoRow label="Date of Birth" value={employee.dateOfBirth} />
                        <InfoRow label="Mother Tongue" value={employee.motherTongue} />
                        <InfoRow label="Religion" value={employee.religion} />
                        <InfoRow label="Recommendation" value={employee.recommendation} />
                      </Col>
                      <Col span={12}>
                        <InfoRow label="Marital Status" value={employee.maritalStatus} />
                        <InfoRow label="Nationality" value={employee.nationality} />
                        <InfoRow label="Role" value={employee.roleDisplayNames?.length > 0 ? employee.roleDisplayNames.join(", ") : "-"} />
                      </Col>
                    </Row>
                  </SectionCard>

                  {/* Benefits */}
                  <SectionCard
                    title={<EditableTitle label="Benefits" section="benefits" {...titleProps} />}
                    loading={refreshingSection === "benefits"}
                  >
                    <Row gutter={[16, 0]}>
                      <Col span={12}>
                        <InfoRow label="PF Eligible" value={benefits.pf === "Yes" || benefits.pf === true ? "Yes" : "No"} />
                        {(benefits.pf === "Yes" || benefits.pf === true) && (
                          <InfoRow label="PF applies" value={formatBenefitWindow(benefits.pfEffectiveFrom, benefits.pfEffectiveTo)} />
                        )}
                        <InfoRow label="PF No" value={benefits.pfNo} />
                        <InfoRow label="UAN No" value={benefits.uanNo} />
                        <InfoRow label="ESI Eligible" value={benefits.esi === "Yes" || benefits.esi === true ? "Yes" : "No"} />
                        {(benefits.esi === "Yes" || benefits.esi === true) && (
                          <InfoRow label="ESI applies" value={formatBenefitWindow(benefits.esiEffectiveFrom, benefits.esiEffectiveTo)} />
                        )}
                        <InfoRow label="Residence" value={<ActiveTag active={benefits.residence === "Yes" || benefits.residence === true} />} />
                      </Col>
                      <Col span={12}>
                        <InfoRow label="ESI No" value={benefits.esiNo} />
                        <InfoRow label="UH ID No" value={benefits.uhIdNo} />
                        <InfoRow label="Voluntary PF %" value={benefits.voluntaryPfPercent} />
                        <InfoRow label="Travel" value={<ActiveTag active={benefits.travel === "Yes" || benefits.travel === true} />} />
                        <InfoRow label="Food" value={<ActiveTag active={benefits.food === "Yes" || benefits.food === true} />} />
                      </Col>
                    </Row>

                    {/* Statutory filings — only shown for the benefits the employee is enrolled in */}
                    {(benefits.pf === "Yes" || benefits.esi === "Yes") && (
                      <>
                        <Divider style={{ margin: "12px 0" }} />
                        <Text type="secondary" style={{ fontSize: 12, display: "block", marginBottom: 8 }}>
                          Statutory Documents
                        </Text>
                        <Row gutter={[16, 8]}>
                          {benefits.pf === "Yes" && (
                            <Col span={12}>
                              <StatutoryDocRow label="EPF Form 2 (Revised)" url={benefits.epfForm2Doc} />
                            </Col>
                          )}
                          {benefits.esi === "Yes" && (
                            <Col span={12}>
                              <StatutoryDocRow label="ESIC e-Pehchan Card" url={benefits.esicPehchanDoc} />
                            </Col>
                          )}
                        </Row>
                      </>
                    )}
                  </SectionCard>

                  {/* Reporting Manager */}
                  <SectionCard
                    title={
                      <Flex align="center" justify="space-between" className="reporting-manager-header">
                        <Text strong className="reporting-manager-title">Reporting Manager</Text>
                        {canEdit && (
                          <Tooltip title="Edit Reporting Manager">
                            <Button
                              type="text"
                              size="small"
                              icon={<EditOutlined className="edit-title-icon" />}
                              onClick={() => setManagerPickerModalOpen(true)}
                            />
                          </Tooltip>
                        )}
                      </Flex>
                    }
                    loading={refreshingSection === "reportingManager"}
                  >
                    {job.reportingManagers && job.reportingManagers.length > 0 ? (
                      <div>
                        {job.reportingManagers.map((manager: any, idx: number) => (
                          <div key={idx} className="reporting-manager-entry">
                            {idx > 0 && <Divider className="reporting-manager-divider" />}
                            <Text strong className="reporting-manager-index">{idx + 1}.</Text>
                            <InfoRow label="Employee No" value={manager.empNo} />
                            <InfoRow label="Name" value={manager.empName} />
                          </div>
                        ))}
                      </div>
                    ) : (
                      <Text type="secondary">
                        {job.reportingToName ? `${job.reportingToName}` : "No reporting manager assigned"}
                      </Text>
                    )}
                  </SectionCard>

                  {/* Bank Accounts */}
                  <SectionCard
                    title={<EditableTitle label="Bank Accounts" section="bank" {...titleProps} />}
                    loading={refreshingSection === "bank"}
                  >
                    {bank.length === 0 && <Text type="secondary">No bank accounts added.</Text>}
                    {bank.map((b: any, idx: number) => (
                      <div key={idx} className="bank-entry">
                        {idx > 0 && <Divider className="bank-entry-divider" />}
                        <Text strong className="bank-entry-title">
                          {b.bankName} {b.isPrimary && <Tag color="green" className="bank-primary-tag">Primary</Tag>}
                        </Text>
                        <Row gutter={[16, 0]}>
                          <Col span={12}>
                            <InfoRow label="Branch" value={b.branchName} />
                            <InfoRow label="IFSC Code" value={b.ifscCode} />
                            <InfoRow label="Account No" value={b.accountNo || b.acNo} />
                          </Col>
                          <Col span={12}>
                            <InfoRow label="Name in Bank" value={b.nameOnKYC || b.nameInBank} />
                            <InfoRow label="Account Type" value={b.accountType} />
                            <InfoRow label="Status" value={b.status} />
                          </Col>
                        </Row>
                        {b.passbookImage && (
                          <div style={{ marginTop: '12px' }}>
                            <Text type="secondary" style={{ display: 'block', marginBottom: '8px', fontSize: '12px' }}>
                              Passbook / Image:
                            </Text>
                            <RefreshableImg
                              src={b.passbookImage}
                              alt="Passbook"
                              style={{ maxWidth: '100%', maxHeight: '150px', borderRadius: '4px', border: '1px solid #d9d9d9' }}
                            />
                          </div>
                        )}
                      </div>
                    ))}
                  </SectionCard>

                  {/* Fitness & Health */}
                  <SectionCard
                    title={<EditableTitle label="Fitness & Health" section="fitness" {...titleProps} />}
                    loading={refreshingSection === "fitness"}
                  >
                    <Row gutter={[16, 0]}>
                      <Col span={12}>
                        <InfoRow label="Blood Group" value={fitness.bloodGroup} />
                        <InfoRow label="Height (cm)" value={fitness.height} />
                        <InfoRow label="Weight (kg)" value={fitness.weight} />
                        <InfoRow label="Handicap Category" value={fitness.handicapCategory} />
                      </Col>
                      <Col span={12}>
                        <InfoRow label="ID Mark 1" value={fitness.identificationMark1 || fitness.idMark1} />
                        <InfoRow label="ID Mark 2" value={fitness.identificationMark2 || fitness.idMark2} />
                        <InfoRow label="Physical Challenge" value={fitness.physicalChallenge === "Yes" || fitness.physicalChallenge === true ? "Yes" : "No"} />
                      </Col>
                    </Row>
                  </SectionCard>

                  {/* Experience */}
                  <SectionCard
                    title={<EditableTitle label="Experience" section="experience" {...titleProps} />}
                    loading={refreshingSection === "experience"}
                  >
                    {experience.length === 0 && <Text type="secondary">No experience details added.</Text>}
                    {experience.map((exp: any, idx: number) => (
                      <div key={idx} className="detail-entry">
                        {idx > 0 && <Divider className="detail-entry-divider" />}
                        <Text strong className="detail-entry-title">
                          {exp.designation} at {exp.company}
                        </Text>
                        <InfoRow label="Period" value={exp.period} />
                        <InfoRow label="Responsibility" value={exp.responsibility} />
                        <InfoRow label="Skills" value={exp.specialitySkill} />
                      </div>
                    ))}
                  </SectionCard>
                </Col>

                <Col xs={24} lg={24} className="employee-view-right-col">
                  {/* Job Info */}
                  <SectionCard
                    title={<EditableTitle label="Job Information" section="job" {...titleProps} />}
                    loading={refreshingSection === "job"}
                  >
                    <Row gutter={[16, 0]}>
                      <Col span={12}>
                        <InfoRow label="Date of Joining" value={job.dateOfJoining} />
                        <InfoRow label="Salary Category" value={job.salaryCategoryName} />
                        <InfoRow label="Division" value={job.division} />
                        <InfoRow label="Branch" value={job.branchName} />
                      </Col>
                      <Col span={12}>
                        <InfoRow label="Department" value={job.department} />
                        <InfoRow label="Designation" value={job.designation} />
                        <InfoRow label="Week Off" value={job.weekOffDayLabel || "-"} />
                        <InfoRow label="Accommodation" value={job.accommodationName} />
                      </Col>
                    </Row>
                  </SectionCard>

                  {/* Contact Information */}
                  <SectionCard
                    title={<EditableTitle label="Contact Information" section="contact" {...titleProps} />}
                    loading={refreshingSection === "contact"}
                  >
                    <InfoRow label="Email" value={employee.emailId} />
                    <InfoRow label="Residence Email" value={employee.resEmailId} />
                    <InfoRow label="Mobile Number" value={employee.mobile ? `${employee.mobileCountryCode || ""} ${employee.mobile}`.trim() : "-"} />
                    <InfoRow label="Residence Mobile" value={employee.altMobile ? `${employee.altMobileCountryCode || ""} ${employee.altMobile}`.trim() : "-"} />
                  </SectionCard>

                  {/* Address */}
                  <SectionCard
                    title={<EditableTitle label="Address" section="address" {...titleProps} />}
                    loading={refreshingSection === "address"}
                  >
                    <Text strong className="address-display-title">Current Address</Text>
                    <InfoRow label="Street Name / House No" value={currentAddress.address} />
                    <InfoRow label="Town/Postal" value={currentAddress.townPostal} />
                    <InfoRow label="District" value={currentAddress.district || currentAddress.districtName} />
                    <InfoRow label="State" value={currentAddress.currentState || currentAddress.state || currentAddress.stateName} />
                    <InfoRow label="Country" value={currentAddress.country || currentAddress.nation || currentAddress.countryName} />

                    <Divider className="address-display-divider" />
                    <Flex align="center" gap="small" className="address-permanent-header">
                      <Text strong className="address-permanent-label">Permanent Address</Text>
                      {(!permanentAddress.address || (
                        permanentAddress.address === currentAddress.address &&
                        permanentAddress.townPostal === currentAddress.townPostal &&
                        permanentAddress.districtGeoId === currentAddress.districtGeoId
                      )) && (
                          <Tag color="blue" bordered={false} className="address-same-tag">Same as Current</Tag>
                        )}
                    </Flex>

                    {permanentAddress.address && !(
                      permanentAddress.address === currentAddress.address &&
                      permanentAddress.townPostal === currentAddress.townPostal &&
                      permanentAddress.districtGeoId === currentAddress.districtGeoId
                    ) && (
                        <>
                          <InfoRow label="Street Name / House No" value={permanentAddress.address} />
                          <InfoRow label="Town/Postal" value={permanentAddress.townPostal} />
                          <InfoRow label="District" value={permanentAddress.district || permanentAddress.districtName} />
                          <InfoRow label="State" value={permanentAddress.state || permanentAddress.stateName} />
                          <InfoRow label="Country" value={permanentAddress.nation || permanentAddress.countryName} />
                        </>
                      )}
                  </SectionCard>

                  {/* ID Proof */}
                  <SectionCard
                    title={<EditableTitle label="ID Proof" section="kyc" {...titleProps} />}
                    loading={refreshingSection === "kyc"}
                  >
                    {kyc.length === 0 && <Text type="secondary">No ID proofs added.</Text>}
                    {kyc.map((k: any, idx: number) => (
                      <div key={idx} className="detail-entry">
                        {idx > 0 && <Divider className="detail-entry-divider" />}
                        <Text strong className="detail-entry-title">{k.kycType}</Text>
                        <InfoRow label="Name on KYC" value={k.nameOnKYC} />
                        <InfoRow label="KYC Number" value={k.kycNo} />
                        <InfoRow label="Expiry Date" value={k.expiryDate ? dayjs(k.expiryDate).format("DD/MM/YYYY") : "-"} />

                        {(k.documentPhoto || k.documentPhotoBack) && (
                          <div style={{ marginTop: 16 }}>
                            <Row gutter={16}>
                              {k.documentPhoto && (
                                <Col>
                                  <div style={{ marginBottom: 4 }}>
                                    <Text type="secondary" style={{ fontSize: 12 }}>Front Side</Text>
                                  </div>
                                  <RefreshableImg
                                    src={k.documentPhoto}
                                    alt="KYC Front"
                                    style={{ width: 120, height: 80, objectFit: "cover", borderRadius: 4, border: "1px solid #d9d9d9" }}
                                  />
                                </Col>
                              )}
                              {k.documentPhotoBack && (
                                <Col>
                                  <div style={{ marginBottom: 4 }}>
                                    <Text type="secondary" style={{ fontSize: 12 }}>Back Side</Text>
                                  </div>
                                  <RefreshableImg
                                    src={k.documentPhotoBack}
                                    alt="KYC Back"
                                    style={{ width: 120, height: 80, objectFit: "cover", borderRadius: 4, border: "1px solid #d9d9d9" }}
                                  />
                                </Col>
                              )}
                            </Row>
                          </div>
                        )}
                      </div>
                    ))}
                  </SectionCard>

                  {/* Education */}
                  <SectionCard
                    title={<EditableTitle label="Education" section="education" {...titleProps} />}
                    loading={refreshingSection === "education"}
                  >
                    {education.length === 0 && <Text type="secondary">No education details added.</Text>}
                    {education.map((edu: any, idx: number) => (
                      <div key={idx} className="detail-entry">
                        {idx > 0 && <Divider className="detail-entry-divider" />}
                        <Text strong className="detail-entry-title">{edu.qualification}</Text>
                        <InfoRow label="Institution" value={edu.institution} />
                        <InfoRow label="University/Board" value={edu.universityBoard} />
                        <InfoRow label="Department" value={edu.department} />
                        <InfoRow label="Rank/Score" value={edu.score || edu.rank} />
                        <InfoRow label="Year of Pass" value={edu.yearPass || edu.yearOfPass} />
                      </div>
                    ))}
                  </SectionCard>

                  {/* Family */}
                  <SectionCard
                    title={<EditableTitle label="Family" section="family" {...titleProps} />}
                    loading={refreshingSection === "family"}
                  >
                    {data?.employee?.familyPhoto && (
                      <div style={{ marginBottom: "20px" }}>
                        <Text strong style={{ display: "block", marginBottom: "8px", color: "var(--ant-color-text-secondary, #666)" }}>Family Photo</Text>
                        <RefreshableImg
                          src={data.employee.familyPhoto}
                          alt="Family"
                          style={{ maxWidth: "100%", maxHeight: "200px", objectFit: "cover", borderRadius: "8px", border: "1px solid #d9d9d9" }}
                        />
                      </div>
                    )}
                    {family.length === 0 && <Text type="secondary">No family details added.</Text>}
                    {family.map((fam: any, idx: number) => (
                      <div key={idx} className="detail-entry">
                        {idx > 0 && <Divider className="detail-entry-divider" />}
                        <Text strong className="detail-entry-title">
                          {fam.relationName} ({fam.relationType})
                        </Text>
                        <Row gutter={[16, 0]}>
                          <Col span={12}>
                            <InfoRow label="Date of Birth" value={fam.dateOfBirth} />
                            <InfoRow label="Mobile" value={fam.mobile} />
                          </Col>
                          <Col span={12}>
                            <InfoRow label="Occupation" value={fam.occupation} />
                            <InfoRow label="Heirship Status" value={fam.heirshipStatus === "Yes" || fam.heirshipStatus === true ? "Yes" : "No"} />
                            <InfoRow label="Heirship %" value={fam.heirshipPercent} />
                          </Col>
                        </Row>
                      </div>
                    ))}
                  </SectionCard>
                </Col>
              </Row>
            ),
          },
          {
            key: "2",
            label: "Salary Details",
            children: (
              <div className="tab-content-wrapper">
                <SalaryDetailsTab empNo={empNo || ""} />
              </div>
            ),
          },
          {
            key: "3",
            label: "Log Performance",
            children: (
              <div className="tab-content-wrapper">
                <LogPerformanceTab empNo={empNo || ""} />
              </div>
            ),
          },
          {
            key: "4",
            label: "Attendance Details",
            children: (
              <div className="tab-content-wrapper">
                <AttendanceTab
                  empNo={empNo || ""}
                  empName={
                    data?.employee?.empName ||
                    (data?.employee?.firstName ? `${data.employee.firstName} ${data.employee.lastName || ""}`.trim() : "")
                  }
                />
              </div>
            ),
          },
          /*
          {
            key: "investments",
            label: "Investments",
            children: (
              <div className="tab-content-wrapper">
                <InvestmentsTab empNo={empNo || ""} />
              </div>
            ),
          },
          */
          {
            key: "5",
            label: "Payslips & Forms",
            children: (
              <div className="tab-content-wrapper">
                <PayslipsTab empNo={empNo || ""} />
              </div>
            ),
          },
          {
            key: "6",
            label: "Loans",
            children: (
              <div className="tab-content-wrapper">
                <LoansTab empNo={empNo || ""} />
              </div>
            ),
          },
          {
            key: "travel",
            label: "Bus Travel",
            children: (
              <div className="tab-content-wrapper">
                <TravelTab empNo={empNo || ""} />
              </div>
            ),
          },
        ]}
      />

      {/* ── Password Modal ── */}
      <Modal
        title={
          <Title level={4} className="password-modal-title">
            {employee.hashpassword === 1 ? "Change Password" : "Set Password"}
          </Title>
        }
        open={passwordModalVisible}
        centered
        onCancel={() => {
          setPasswordModalVisible(false);
          passwordForm.resetFields();
        }}
        onOk={handlePasswordSubmit}
        confirmLoading={passwordLoading}
        width={400}
        styles={{ body: { padding: "24px 24px 0" } }}
      >
        <Form form={passwordForm} layout="vertical">
          <Form.Item
            name="password"
            label="New Password"
            validateTrigger={["onChange", "onBlur"]}
            rules={[
              { required: true, message: "Please enter a password" },
              {
                validator(_, value) {
                  if (!value) {
                    return Promise.reject(new Error("Please enter a password"));
                  }
                  for (const rule of passwordValidationRules) {
                    if (!rule.test(value)) {
                      return Promise.reject(new Error(rule.label));
                    }
                  }
                  if (value.length > 100) {
                    return Promise.reject(new Error("Password cannot exceed 100 characters"));
                  }
                  return Promise.resolve();
                },
              },
            ]}
          >
            <Input.Password placeholder="Enter at least 8 characters" />
          </Form.Item>
        </Form>
      </Modal>

      {/* Basic Info Modal */}
      <BasicInfoModal
        open={editingSection === "basic"}
        onCancel={handleCancelEdit}
        onOk={() => handleSectionSave("basic")}
        saveLoading={saveLoading}
        dropdownLoading={dropdownLoading}
        form={basicForm}
        genderOptions={genderOptions}
        maritalOptions={maritalOptions}
        nationOptions={nationOptions}
        langOptions={langOptions}
        religionOptions={religionOptions}
        recommendationOptions={recommendationOptions}
        availableRoles={availableRoles}
        handleDobKeyDown={handleDobKeyDown}
        handleDobChange={handleDobChange}
        onLanguageAdded={handleLanguageAdded}
      />

      {/* Job Info Modal */}
      <JobInfoModal
        open={editingSection === "job"}
        onCancel={handleCancelEdit}
        onOk={() => handleSectionSave("job")}
        saveLoading={saveLoading}
        dropdownLoading={dropdownLoading}
        form={jobForm}
        catOptions={catOptions}
        divOptions={divOptions}
        salaryCatOptions={salaryCatOptions}
        deptOptions={deptOptions}
        desgOptions={desgOptions}
        branchOptions={branchOptions}
        accommodationOptions={accommodationOptions}
        weekOffOptions={weekOffOptions}
        onDivisionAdded={handleDivisionAdded}
        onDepartmentAdded={handleDepartmentAdded}
        onDesignationAdded={handleDesignationAdded}
      />

      {/* Benefits Modal */}
      <BenefitsModal
        open={editingSection === "benefits"}
        onCancel={handleCancelEdit}
        onOk={() => handleSectionSave("benefits")}
        saveLoading={saveLoading}
        dropdownLoading={dropdownLoading}
        form={benefitsForm}
        initialData={data?.employeeBenefits || data?.benefitDetail || {}}
        onBenefitDocsChange={setBenefitDocs}
      />

      {/* Contact Info Modal */}
      <ContactInfoModal
        open={editingSection === "contact"}
        onCancel={handleCancelEdit}
        onOk={() => handleSectionSave("contact")}
        saveLoading={saveLoading}
        dropdownLoading={dropdownLoading}
        form={contactForm}
      />

      {/* Fitness Modal */}
      <FitnessModal
        open={editingSection === "fitness"}
        onCancel={handleCancelEdit}
        onOk={() => handleSectionSave("fitness")}
        saveLoading={saveLoading}
        dropdownLoading={dropdownLoading}
        form={fitnessForm}
        bloodOptions={bloodOptions}
        handicapOptions={handicapOptions}
        onHandicapAdded={handleHandicapAdded}
      />

      {/* Address Modal */}
      <AddressModal
        open={editingSection === "address"}
        onCancel={handleCancelEdit}
        onOk={() => handleSectionSave("address")}
        saveLoading={saveLoading}
        dropdownLoading={dropdownLoading}
        form={addressForm}
        geoCountries={geoCountries}
      />

      {/* Bank Modal */}
      <BankModal
        open={editingSection === "bank"}
        onCancel={handleCancelEdit}
        onOk={() => handleSectionSave("bank")}
        saveLoading={saveLoading}
        dropdownLoading={dropdownLoading}
        form={bankForm}
        uniqueBankNames={uniqueBankNames}
        branchesByBank={branchesByBank}
        finRegistries={finRegistries}
        selectedBankByField={selectedBankByField}
        refreshingSection={refreshingSection}
        pendingBankSave={pendingBankSave}
        primaryConfirm={primaryConfirm}
        deleteConfirmIndex={deleteConfirmIndex}
        setDeleteConfirmIndex={setDeleteConfirmIndex}
        setPendingBankSave={setPendingBankSave}
        setPrimaryConfirm={setPrimaryConfirm}
        setSaveLoading={setSaveLoading}
        setEditingSection={setEditingSection}
        setRefreshingSection={setRefreshingSection}
        refetchEmployee={refetchEmployee}
        handleBankNameSelect={handleBankNameSelect}
        handleBranchSelect={handleBranchSelect}
        onPassbookPhotosChange={setBankPassbookPhotos}
      />

      {/* KYC Modal */}
      <KycModal
        open={editingSection === "kyc"}
        onCancel={handleCancelEdit}
        onOk={() => handleSectionSave("kyc")}
        saveLoading={saveLoading}
        dropdownLoading={dropdownLoading}
        form={kycForm}
        kycOptions={kycOptions}
        deleteConfirmIndex={deleteConfirmIndex}
        setDeleteConfirmIndex={setDeleteConfirmIndex}
        onKycTypeAdded={handleKycTypeAdded}
        onIdProofPhotosChange={setKycIdProofPhotos}
      />

      {/* Education Modal */}
      <EducationModal
        open={editingSection === "education"}
        onCancel={handleCancelEdit}
        onOk={() => handleSectionSave("education")}
        saveLoading={saveLoading}
        dropdownLoading={dropdownLoading}
        form={educationForm}
        qualificationOptions={qualificationOptions}
        eduInstitutions={eduInstitutions}
        eduUniversities={eduUniversities}
        eduDeptOptions={eduDeptOptions}
        deleteConfirmIndex={deleteConfirmIndex}
        setDeleteConfirmIndex={setDeleteConfirmIndex}
        onFetchInstitutionsByUniversity={handleFetchInstitutionsByUniversity}
        onUniversityAdded={handleUniversityAdded}
        onInstitutionAdded={handleInstitutionAdded}
      />

      {/* Experience Modal */}
      <ExperienceModal
        open={editingSection === "experience"}
        onCancel={handleCancelEdit}
        onOk={() => handleSectionSave("experience")}
        saveLoading={saveLoading}
        dropdownLoading={dropdownLoading}
        form={experienceForm}
        desgOptions={desgOptions}
        experienceCompanies={experienceCompanies}
        skillOptions={skillOptions}
        deleteConfirmIndex={deleteConfirmIndex}
        setDeleteConfirmIndex={setDeleteConfirmIndex}
        onCompanyAdded={handleCompanyAdded}
      />

      {/* Family Modal */}
      <FamilyModal
        open={editingSection === "family"}
        onCancel={handleCancelEdit}
        onOk={() => handleSectionSave("family")}
        saveLoading={saveLoading}
        dropdownLoading={dropdownLoading}
        form={familyForm}
        relationOptions={relationOptions}
        handleGenericDobKeyDown={handleGenericDobKeyDown}
        handleGenericDobChange={handleGenericDobChange}
        deleteConfirmIndex={deleteConfirmIndex}
        setDeleteConfirmIndex={setDeleteConfirmIndex}
        onRelationshipAdded={handleRelationshipAdded}
        familyPhoto={familyPhoto}
        setFamilyPhoto={setFamilyPhoto}
        photoUploading={photoUploading}
      />

      {/* Reusable Reporting Manager Modal */}
      <AddEditReportingTo
        isOpen={managerPickerModalOpen}
        selectedManagers={
          (data?.employeeJob || data?.jobDetail)?.reportingManagers?.map((m: any) => m.empNo) || []
        }
        onApply={async (managers: any) => {
          setManagerPickerModalOpen(false);
          const empNoVal = data?.employee?.employeeNo || data?.employee?.empNo;
          if (!empNoVal) { toastService.error("Employee number not found"); return; }
          try {
            const job = data?.employeeJob || data?.jobDetail || {};
            setRefreshingSection("reportingManager");
            await superAdmin.updateEmployeeJob(empNoVal, {
              dateOfJoining: job.dateOfJoining,
              divisionId: job.divisionId,
              departmentId: job.departmentId,
              designationId: job.designationId,
              branchId: job.branchId,
              reportsNos: managers,
              weekOffDayId: job.weekOffDayId,
              salaryCategoryId: job.salaryCategoryId,
              accommodationId: job.accommodationId,
            });
            toastService.success("Reporting manager updated successfully");
            await refetchEmployee();
          } catch (err: any) {
            toastService.error(err?.message || err?.data?.message || "Failed to update reporting manager");
          } finally {
            setRefreshingSection(null);
          }
        }}
        onCancel={() => setManagerPickerModalOpen(false)}
      />

    </div>
  );
}








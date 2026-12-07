import { IMAGE_ACCEPT, IMAGE_PDF_ACCEPT, isAllowedImage, isAllowedImageOrPdf, isWithinMb, MAX_IMAGE_DOC_MB } from "../../../utils/uploadPolicy";
import React, { useState, useMemo, useEffect, useCallback, useRef } from "react";

const BRANCH_PAGE_SIZE = 100;
import {
  Modal,
  App,
  Steps,
  Form,
  Input,
  Select,
  DatePicker,
  InputNumber,
  Switch,
  Button,
  Checkbox,
  Flex,
  Row,
  Col,
  Divider,
  Upload,
  Grid,
  Spin,
  Typography,
  Breadcrumb,
  Card,
  Input as AntInput,
  Tag,
  List,
  Empty,
  Pagination,
} from "antd";
import "./AddEmployee.css";
import {
  UserOutlined,
  HeartOutlined,
  SolutionOutlined,
  BookOutlined,
  ClockCircleOutlined,
  GiftOutlined,
  PhoneOutlined,
  IdcardOutlined,
  BankOutlined,
  TeamOutlined,
  PlusOutlined,
  MinusCircleOutlined,
  HomeOutlined,
  CheckOutlined,
  DeleteOutlined,
  FilePdfOutlined,
  ArrowLeftOutlined
} from "@ant-design/icons";

import dayjs from 'dayjs';
import { superAdmin, fileUploadService, userService } from "../../../services/api.services";
import toastService from "../../../utils/toastService";
import { useAuth } from "../../../route/AppContext";
import { useNavigate, useBlocker } from "react-router-dom";
import WarningDialog from "../../../components/WarningDialog";
import { AddEditReportingTo } from "./Dialog/ReportingtoModal/AddEditReportingTo";
import { PhotoCaptureModal } from "../../../components/WebCam/PhotoCaptureModal";
import {
  extractApiData,
  processLookup,
  createSearchHandler,
  createFilterMemo,
  normalizePincode,
} from "./employeeFormUtils";
import type { BankOption } from "./employeeFormUtils";
import { toProperCase } from "../../../utils/stringUtils";
import { getErrorMessage } from '../../../utils/errorMessage';
import ViewFileButton from '../../../components/DocumentViewer/ViewFileButton';
const { TextArea } = Input;
const { Option } = Select;
const { useBreakpoint } = Grid;
const { Title } = Typography;

export interface EmployeeFormData {
  // Step 1: Basic Employee Info
  employeeId?: string;
  employeePhotoId?: string;
  employeePhoto?: File; // For temporary storage
  empNo: string;
  firstName: string;
  middleName?: string;
  lastName: string;
  genderId: number;
  dob: dayjs.Dayjs;
  maritalStatusId?: number;
  nationalityId?: number;


  motherTongueId?: number;
  religionId?: number;
  recommendationId?: number;

  // Step 2: Fitness & Health
  bloodGroup: string;
  height: number;
  weight: number;
  identificationMark1?: string;
  identificationMark2?: string;
  physicalChallenge: boolean;
  handicapCategory?: string;

  // Step 3: Job Information
  dateOfJoining: dayjs.Dayjs;
  category: string;
  division: string;
  department: string;
  designation: string;
  branchId?: number; // New Branch Field
  salaryCategoryId?: number; // Added field
  reportsNo?: string; // Reporting Manager
  reportsNos?: string[]; // Reporting Managers (max 5) - backend `JobDetailDTO.reportsNos`
  reportsToName?: string;
  weekOffDayId?: number;
  accommodationId?: number;


  // Step 4: Education (Multiple records)
  education: Array<{
    qualification: string;
    score?: string;
    department?: string;
    institution: string;
    universityBoard: string;
    yearOfPass: number;
  }>;

  // Step 5: Experience (Multiple records)
  experience: Array<{
    designation: string;
    company: string;
    responsibility?: string;
    period: string;
    salary?: number;
    specialitySkill?: string;
  }>;

  // Step 6: Benefit Detail
  benefitDetail: {
    isPf: boolean;
    isEsi: boolean;
    volPfPct?: number;
    pfNo?: string;
    uanNo?: string;
    esiNo?: string;
    uhIdNo?: string;
  };

  // Step 7: Contact Information
  mobileNo: string;
  resMobileNo?: string;
  emailId: string;
  resEmailId?: string;
  address: string;
  townPostal: string;

  permanentSameAsCurrent?: boolean;
  permanentAddress?: string;
  permanentTownPostal?: string;
  permanentState?: string;
  permanentNation?: string;
  permanentDistrict?: string;

  contactState?: string;
  nation: string;
  district?: string;

  // Step 8: ID Proof (Multiple records)
  idProof: Array<{
    kycType: string;
    nameOnKYC: string;
    kycNo: string;
    expiryDate: dayjs.Dayjs;
    documentPhotoId?: string; // Backend reference
    documentPhoto?: File; // For temporary storage
    documentPhotoBackId?: string; // For back side of document
    documentPhotoBack?: File; // For temporary storage of back side
  }>;

  // Step 9: Bank Account (Multiple records)
  bankAccount: Array<{
    bankRegistryId?: number;
    bankId?: number; // Added to support sending bankId
    bankName: string;
    branchName: string;
    ifscCode: string;
    nameInBank: string;
    acNo: string;
    status: string;
    isPrimary?: boolean;
  }>;

  // Step 10: Family Data (Multiple records)
  familyData: Array<{
    relationName: string;
    relationType: string;
    dateOfBirth?: dayjs.Dayjs;
    heirshipStatus: boolean;
    heirshipPercent?: number;
    mobileNo?: string;
    occupation?: string;
  }>;
  isUser?: boolean;
  isDraft?: boolean;
  roleIds?: number[];
  status?: string;
  statusApproved?: boolean;
}

// ─── Step metadata ─────────────────────────────────────────────────────
export const AddEmployeeModal: React.FC = () => {
  const navigate = useNavigate();
  const isSubmitting = React.useRef(false);
  const [current, setCurrent] = useState(0);
  const [form] = Form.useForm<EmployeeFormData>();
  const formScrollRef = React.useRef<HTMLDivElement>(null);
  const allFormValues = Form.useWatch([], form);

  // Navigation blocker
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      !isSubmitting.current &&
      form.isFieldsTouched() &&
      currentLocation.pathname !== nextLocation.pathname
  );

  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);

  const handleConfirmCancel = () => {
    setIsCancelModalOpen(false);
    isSubmitting.current = true;
    navigate('/employee');
  };
  const { modal } = App.useApp();
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  const rowGutter = [isMobile ? 8 : 16, isMobile ? 8 : 16] as [number, number];
  const { user } = useAuth();

  const [apiEmployees, setApiEmployees] = useState<Array<{ empNo: string; firstName?: string; lastName?: string; empName?: string }>>([]);
  const [managerPickerModalOpen, setManagerPickerModalOpen] = useState(false);
  const [managerLabelMap, setManagerLabelMap] = useState<Record<string, string>>({});
  const [availableRoles, setAvailableRoles] = useState<Array<{ roleId: number; roleCode: string; roleDisplayName: string; roleDescription: string }>>([]);
  const [selectedRoleIds, setSelectedRoleIds] = useState<number[]>([]);

  // ... existing states ...



  // API-based dropdown data
  const [apiLoading, setApiLoading] = useState(false);
  const [apiDepartments, setApiDepartments] = useState<Array<{ id: number; name: string }>>([]);
  const [apiDesignations, setApiDesignations] = useState<Array<{ id: number; name: string }>>([]);
  const [apiDivisions, setApiDivisions] = useState<Array<{ id: number; name: string }>>([]);
  const [apiBranches, setApiBranches] = useState<Array<{ id: number; name: string }>>([]); // New Branch State
  const [apiSalaryCategories, setApiSalaryCategories] = useState<Array<{ id: number; name: string }>>([]);
  const [accommodationOptions, setAccommodationOptions] = useState<Array<{ id: number; name: string }>>([]);
  const [weekOffPatternOptions, setWeekOffPatternOptions] = useState<Array<{ value: number; label: string }>>([]);
  const [apiBloodGroups, setApiBloodGroups] = useState<Array<{ id: number; name: string }>>([]);
  const [geoCountries, setGeoCountries] = useState<Array<{ id: number; name: string }>>([]);
  const [geoStates, setGeoStates] = useState<Array<{ id: number; name: string; parentId?: number }>>([]);
  const [geoDistricts, setGeoDistricts] = useState<Array<{ id: number; name: string; parentId?: number }>>([]);
  const [finRegistries, setFinRegistries] = useState<BankOption[]>([]);
  const [uniqueBankNames, setUniqueBankNames] = useState<string[]>([]);
  const [selectedBankByField, setSelectedBankByField] = useState<{ [key: number]: string }>({});
  const [branchesByBank, setBranchesByBank] = useState<{ [bankName: string]: BankOption[] }>({});
  const [eduInstitutions, setEduInstitutions] = useState<Array<{ id: number; name: string; parentId?: number }>>([]);
  const [eduUniversities, setEduUniversities] = useState<Array<{ id: number; name: string }>>([]);
  const [experienceCompanies, setExperienceCompanies] = useState<Array<{ id: number; name: string }>>([]);
  const [kycOptions, setKycOptions] = useState<Array<{ id: number; name: string }>>([]);
  const [maritalOptions, setMaritalOptions] = useState<any[]>([]);
  const [genderOptions, setGenderOptions] = useState<any[]>([]);
  const [religionOptions, setReligionOptions] = useState<any[]>([]);
  const [recommendationOptions, setRecommendationOptions] = useState<any[]>([]);
  const [categoryOptions, setCategoryOptions] = useState<any[]>([]);
  const [handicapOptions, setHandicapOptions] = useState<any[]>([]);
  const [relationOptions, setRelationOptions] = useState<any[]>([]);
  const [qualificationOptions, setQualificationOptions] = useState<any[]>([]);
  const [eduDeptOptions, setEduDeptOptions] = useState<any[]>([]);
  const [nationOptions, setNationOptions] = useState<any[]>([]);
  const [langOptions, setLangOptions] = useState<any[]>([]);
  const [apiSpecialitySkills, setApiSpecialitySkills] = useState<Array<{ id: number; name: string }>>([]);

  // Search states
  const [departmentSearch, setDepartmentSearch] = useState("");
  const [designationSearch, setDesignationSearch] = useState("");
  const [divisionSearch, setDivisionSearch] = useState("");
  const [categorySearch, setCategorySearch] = useState("");
  const [salaryCategorySearch, setSalaryCategorySearch] = useState("");
  const [relationSearch, setRelationSearch] = useState("");
  const [qualificationSearch, setQualificationSearch] = useState("");
  const [nationalitySearch, setNationalitySearch] = useState("");
  const [bloodGroupSearch, setBloodGroupSearch] = useState("");
  const [universitySearch, setUniversitySearch] = useState("");
  const [institutionSearch, setInstitutionSearch] = useState("");
  const [motherTongueSearch, setMotherTongueSearch] = useState("");
  const [companySearch, setCompanySearch] = useState("");
  const [eduDepartmentSearch, setEduDepartmentSearch] = useState("");
  const [kycSearch, setKycSearch] = useState("");
  const [skillSearch, setSkillSearch] = useState("");
  const [geoCountrySearch, setGeoCountrySearch] = useState("");
  const [geoStateSearch, setGeoStateSearch] = useState("");
  const [geoDistrictSearch, setGeoDistrictSearch] = useState("");
  const [geoPermanentCountrySearch, setGeoPermanentCountrySearch] = useState("");
  const [geoPermanentStateSearch, setGeoPermanentStateSearch] = useState("");
  const [geoPermanentDistrictSearch, setGeoPermanentDistrictSearch] = useState("");
  const [activeListIndex, setActiveListIndex] = useState<number | null>(null);
  const [eduParentId, setEduParentId] = useState<number | null>(null);
  const [searchLoading, setSearchLoading] = useState(false);


  // Photo upload states
  const [employeePhoto, setEmployeePhoto] = useState<File | null>(null);
  const [employeePhotoPreview, setEmployeePhotoPreview] = useState<string>('');
  const [familyPhoto, setFamilyPhoto] = useState<File | null>(null);
  const [familyPhotoPreview, setFamilyPhotoPreview] = useState<string>('');
  const [isPhotoCaptureModalOpen, setIsPhotoCaptureModalOpen] = useState(false);
  const [idProofPhotos, setIdProofPhotos] = useState<{
    [key: number]: {
      front: { file: File; preview: string; } | null;
      back: { file: File; preview: string; } | null;
    }
  }>({});
  const [passbookPhotos, setPassbookPhotos] = useState<{
    [key: number]: { file: File; preview: string; } | null;
  }>({});
  const [photoUploading, setPhotoUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [navigating, setNavigating] = useState(false);

  // Generic Add Lookup Modal State
  const [isAddLookupModalOpen, setIsAddLookupModalOpen] = useState(false);
  const [recommendationSearch, setRecommendationSearch] = useState("");
  const [isAddRecommendationModalOpen, setIsAddRecommendationModalOpen] = useState(false);
  const [addRecommendationLoading, setAddRecommendationLoading] = useState(false);
  const [recommendationForm] = Form.useForm();
  const [newLookupValue, setNewLookupValue] = useState("");
  const [activeLookupCategory, setActiveLookupCategory] = useState<string | null>(null);
  const [addLookupLoading, setAddLookupLoading] = useState(false);

  // Bank & Branch Inline Creation States
  const [bankSearch, setBankSearch] = useState("");
  const [branchSearch, setBranchSearch] = useState("");
  const [bankSearchForModal, setBankSearchForModal] = useState(""); // Modal-specific state
  const [branchSearchForModal, setBranchSearchForModal] = useState(""); // Modal-specific state
  const [branchIFSC, setBranchIFSC] = useState("");
  const [isAddBankModalOpen, setIsAddBankModalOpen] = useState(false);
  const [isAddBranchModalOpen, setIsAddBranchModalOpen] = useState(false);
  const [activeFieldIndexForBank, setActiveFieldIndexForBank] = useState<number | null>(null);
  const [addBankLoading, setAddBankLoading] = useState(false);
  const [addBranchLoading, setAddBranchLoading] = useState(false);

  // Geo Tree (State/District/Country) Inline Creation States
  const [isAddCountryModalOpen, setIsAddCountryModalOpen] = useState(false);
  const [isAddStateModalOpen, setIsAddStateModalOpen] = useState(false);
  const [isAddDistrictModalOpen, setIsAddDistrictModalOpen] = useState(false);
  const [countrySearchForModal, setCountrySearchForModal] = useState("");
  const [stateSearchForModal, setStateSearchForModal] = useState("");
  const [districtSearchForModal, setDistrictSearchForModal] = useState("");
  const [selectedCountryIdForState, setSelectedCountryIdForState] = useState<number | null>(null);
  const [selectedStateIdForDistrict, setSelectedStateIdForDistrict] = useState<number | null>(null);
  const [addressTypeForCountry, setAddressTypeForCountry] = useState<'current' | 'permanent'>('current');
  const [addCountryLoading, setAddCountryLoading] = useState(false);
  const [addStateLoading, setAddStateLoading] = useState(false);
  const [addDistrictLoading, setAddDistrictLoading] = useState(false);

  // ADD: Cascading geo load states
  const [currentLoadingStates, setCurrentLoadingStates] = useState(false);
  const [permanentLoadingStates, setPermanentLoadingStates] = useState(false);
  const [currentLoadingDistricts, setCurrentLoadingDistricts] = useState(false);
  const [permanentLoadingDistricts, setPermanentLoadingDistricts] = useState(false);

  // Watchers for conditional fields
  const isPhysicalChallenge = Form.useWatch('physicalChallenge', form);

  // ── Step-Based API Loading Infrastructure ──────────────────────────────────
  // Track which steps have had their APIs loaded (caching layer)
  const loadedSteps = React.useRef<Set<number>>(new Set());
  // Track selected country/state IDs for cascading geo loads
  const selectedGeoIds = React.useRef<{ countryId?: number; stateId?: number }>({
    countryId: undefined,
    stateId: undefined,
  });
  // Error state for step API loading
  const [apiLoadError, setApiLoadError] = useState<string | null>(null);

  // ── Step Validation Configuration (Industry Standard) ──────────────────────
  const stepValidationConfig = {
    0: { name: "Basic Info", mandatory: true, hasData: false },
    1: { name: "Job", mandatory: true, hasData: false },
    2: { name: "Benefits", mandatory: false, hasData: false },
    3: { name: "Contact", mandatory: true, hasData: false },
    4: { name: "Bank Account", mandatory: false, hasData: false }, // Only validate if form opened
    5: { name: "ID Proof", mandatory: false, hasData: false }, // Only validate if form opened
    6: { name: "Fitness", mandatory: false, hasData: false },
    7: { name: "Education", mandatory: false, hasData: false }, // Only validate if form opened
    8: { name: "Experience", mandatory: false, hasData: false }, // Only validate if form opened
    9: { name: "Family Data", mandatory: true, hasData: false },
  };

  // ── Helper Functions for Navigation ──────────────────────────────────────

  // Get step names for error messages
  const getStepName = (stepIndex: number): string => {
    return stepValidationConfig[stepIndex as keyof typeof stepValidationConfig]?.name || `Step ${stepIndex}`;
  };

  // Check if a step has user-entered data (for conditional mandatory logic)
  const stepHasData = (stepIndex: number): boolean => {
    const formValues = form.getFieldsValue();
    switch (stepIndex) {
      case 4: // Bank Account - only validate if form opened
        return (formValues.bankAccount || []).length > 0;
      case 5: // ID Proof - only validate if form opened
        return (formValues.idProof || []).length > 0;
      case 7: // Education - only validate if form opened
        return (formValues.education || []).length > 0;
      case 8: // Experience - only validate if form opened
        return (formValues.experience || []).length > 0;
      default:
        return false;
    }
  };

  // Determine if step validation should be enforced
  const isStepMandatory = (stepIndex: number): boolean => {
    const config = stepValidationConfig[stepIndex as keyof typeof stepValidationConfig];
    if (!config) return false;

    // If step has no mandatory flag, it's optional
    if (!config.mandatory) return false;

    // If it's marked optional but has data, make it mandatory
    if (!config.mandatory && stepHasData(stepIndex)) return true;

    return config.mandatory;
  };

  // Get missing fields for a step (for detailed error messages)
  const getMissingFieldsForStep = (stepIndex: number): string[] => {
    const formValues = form.getFieldsValue();
    const missing: string[] = [];

    switch (stepIndex) {
      case 0: // Basic Info
        if (!formValues.empNo) missing.push("Employee Number");
        if (!formValues.firstName) missing.push("First Name");
        if (!formValues.lastName) missing.push("Last Name");
        if (!formValues.genderId) missing.push("Gender");
        if (!formValues.dob || !dayjs(formValues.dob).isValid()) missing.push("Date of Birth");
        break;
      case 1: // Job
        if (!formValues.dateOfJoining || !dayjs(formValues.dateOfJoining).isValid()) missing.push("Date of Joining");
        if (!formValues.division) missing.push("Division");
        if (!formValues.department) missing.push("Department");
        if (!formValues.designation) missing.push("Designation");
        if (!formValues.salaryCategoryId) missing.push("Salary Category");
        break;
      case 3: // Contact
        if (!formValues.mobileNo) missing.push("Mobile Number");
        if (!formValues.address) missing.push("Address");
        if (!formValues.nation) missing.push("Country");
        if (!formValues.contactState) missing.push("State");
        if (formValues.permanentSameAsCurrent === false) {
          if (!formValues.permanentAddress) missing.push("Permanent Address");
          if (!formValues.permanentNation) missing.push("Permanent Country");
          if (!formValues.permanentState) missing.push("Permanent State");
        }
        break;
      case 4: // Bank Account - validate if form opened
        const bankAccounts = formValues.bankAccount || [];
        if (bankAccounts.length > 0) {
          bankAccounts.forEach((bank: any, idx: number) => {
            if (!bank.bankName) missing.push(`Bank ${idx + 1}: Bank name required`);
            if (!bank.bankRegistryId) missing.push(`Bank ${idx + 1}: Branch required`);
            if (!bank.nameInBank) missing.push(`Bank ${idx + 1}: Account holder name required`);
            if (!bank.acNo) missing.push(`Bank ${idx + 1}: Account number required`);
            if (!bank.status) missing.push(`Bank ${idx + 1}: Status required`);
          });
        }
        break;
      case 5: // ID Proof - validate if form opened
        const idProof = formValues.idProof || [];
        if (idProof.length > 0) {
          idProof.forEach((proof: any, idx: number) => {
            if (!proof.kycType) missing.push(`ID ${idx + 1}: KYC type required`);
            if (!proof.nameOnKYC) missing.push(`ID ${idx + 1}: Name on KYC required`);
            if (!proof.kycNo) missing.push(`ID ${idx + 1}: KYC number required`);
          });
        }
        break;
      case 7: // Education - validate if form opened
        const education = formValues.education || [];
        if (education.length > 0) {
          education.forEach((edu: any, idx: number) => {
            if (!edu.qualification) missing.push(`Education ${idx + 1}: Qualification required`);
          });
        }
        break;
      case 8: // Experience - validate if form opened
        const experience = formValues.experience || [];
        if (experience.length > 0) {
          experience.forEach((exp: any, idx: number) => {
            if (!exp.designation) missing.push(`Experience ${idx + 1}: Designation required`);
            if (!exp.company) missing.push(`Experience ${idx + 1}: Company required`);
            if (!exp.period) missing.push(`Experience ${idx + 1}: Period required`);
          });
        }
        break;
      case 9: // Family Data
        const familyData = formValues.familyData || [];
        if (familyPhoto && familyData.length === 0) {
          missing.push("At least one family member is required if a family group photo is uploaded");
        }
        if (familyData.length > 0) {
          familyData.forEach((fam: any, idx: number) => {
            if (!fam.relationName) missing.push(`Family ${idx + 1}: Relation name required`);
            if (!fam.relationType) missing.push(`Family ${idx + 1}: Relation type required`);
          });
        }
        break;
    }

    return missing;
  };

  // Validate a specific step and return error if any
  const validateStepStrict = async (stepIndex: number): Promise<{ valid: boolean; errors: string[] }> => {
    if (!isStepMandatory(stepIndex)) {
      return { valid: true, errors: [] };
    }

    const formValues = form.getFieldsValue();

    // ── Special handling for optional list-forms ──────────────────────────────
    // If form is opened (has data), validate all fields
    if (stepIndex === 4) { // Bank Account
      const bankAccounts = formValues.bankAccount || [];
      if (bankAccounts.length > 0) {
        try {
          for (let idx = 0; idx < bankAccounts.length; idx++) {
            await form.validateFields([
              ['bankAccount', idx, 'bankName'],
              ['bankAccount', idx, 'bankRegistryId'],
              ['bankAccount', idx, 'nameInBank'],
              ['bankAccount', idx, 'acNo'],
              ['bankAccount', idx, 'status'],
            ] as any);
          }
        } catch (error: any) {
          // Validation failed, get missing fields
          const missing = getMissingFieldsForStep(4);
          if (missing.length > 0) return { valid: false, errors: missing };
          return { valid: false, errors: ["Bank Account validation failed"] };
        }
      }
      return { valid: true, errors: [] };
    }

    if (stepIndex === 5) { // ID Proof
      const idProof = formValues.idProof || [];
      if (idProof.length > 0) {
        try {
          for (let idx = 0; idx < idProof.length; idx++) {
            await form.validateFields([
              ['idProof', idx, 'kycType'],
              ['idProof', idx, 'nameOnKYC'],
              ['idProof', idx, 'kycNo'],
            ] as any);
          }
        } catch (error: any) {
          // Validation failed, get missing fields
          const missing = getMissingFieldsForStep(5);
          if (missing.length > 0) return { valid: false, errors: missing };
          return { valid: false, errors: ["ID Proof validation failed"] };
        }
      }
      return { valid: true, errors: [] };
    }

    if (stepIndex === 7) { // Education
      const education = formValues.education || [];
      if (education.length > 0) {
        try {
          for (let idx = 0; idx < education.length; idx++) {
            await form.validateFields([
              ['education', idx, 'qualification'],
            ] as any);
          }
        } catch (error: any) {
          // Validation failed, get missing fields
          const missing = getMissingFieldsForStep(7);
          if (missing.length > 0) return { valid: false, errors: missing };
          return { valid: false, errors: ["Education validation failed"] };
        }
      }
      return { valid: true, errors: [] };
    }

    if (stepIndex === 8) { // Experience
      const experience = formValues.experience || [];
      if (experience.length > 0) {
        try {
          for (let idx = 0; idx < experience.length; idx++) {
            await form.validateFields([
              ['experience', idx, 'designation'],
              ['experience', idx, 'company'],
              ['experience', idx, 'period'],
            ] as any);
          }
        } catch (error: any) {
          // Validation failed, get missing fields
          const missing = getMissingFieldsForStep(8);
          if (missing.length > 0) return { valid: false, errors: missing };
          return { valid: false, errors: ["Experience validation failed"] };
        }
      }
      return { valid: true, errors: [] };
    }

    // ── Standard field validation for other steps ───────────────────────────────
    const fields = getCurrentStepFields(stepIndex);
    if (fields.length === 0) {
      return { valid: true, errors: [] };
    }

    try {
      await form.validateFields(fields as any);
      const missing = getMissingFieldsForStep(stepIndex);
      if (missing.length > 0) {
        return { valid: false, errors: missing };
      }
      return { valid: true, errors: [] };
    } catch (error: any) {
      const errorFields = error.errorFields?.map((f: any) => f.name?.[0]).filter(Boolean) || [];
      const missing = getMissingFieldsForStep(stepIndex);
      return { valid: false, errors: missing.length > 0 ? missing : ["Validation failed"] };
    }
  };

  // Find the next navigable step (skipping empty optional steps)
  const findNextNavigableStep = async (fromStep: number): Promise<number> => {
    let targetStep = fromStep + 1;
    const totalSteps = 10;

    while (targetStep < totalSteps) {
      const isMandatory = isStepMandatory(targetStep);

      if (isMandatory) {
        // Mandatory step - return it as target (user must validate)
        return targetStep;
      } else if (!stepHasData(targetStep)) {
        // Optional step with no data - skip it
        targetStep++;
      } else {
        // Optional step with data - user must validate before continuing
        return targetStep;
      }
    }

    return Math.min(targetStep, totalSteps - 1);
  };

  // Can navigate forward with validation
  const canNavigateForward = async (fromStep: number, toStep: number): Promise<{ allowed: boolean; reason?: string; missingFields?: string[] }> => {
    if (toStep <= fromStep) {
      return { allowed: true }; // Backward always allowed
    }

    // Validate current step first
    const validation = await validateStepStrict(fromStep);
    if (!validation.valid) {
      return {
        allowed: false,
        reason: `Cannot proceed: ${getStepName(fromStep)} incomplete`,
        missingFields: validation.errors
      };
    }

    // Check all mandatory steps between from and to
    for (let step = fromStep + 1; step < toStep; step++) {
      if (isStepMandatory(step)) {
        const stepValidation = await validateStepStrict(step);
        if (!stepValidation.valid) {
          return {
            allowed: false,
            reason: `Cannot skip ${getStepName(step)}: incomplete`,
            missingFields: stepValidation.errors
          };
        }
      }
    }

    return { allowed: true };
  };

  // Check if a step's APIs are already cached
  const isStepApiLoaded = (stepIndex: number): boolean => {
    return loadedSteps.current.has(stepIndex);
  };

  // Mark a step as having its APIs loaded
  const markStepAsLoaded = (stepIndex: number): void => {
    loadedSteps.current.add(stepIndex);
  };

  // Fetch Step 0 APIs on component mount
  useEffect(() => {
    loadStepApis(0);
  }, []);

  // Load APIs when current step changes (if not already loaded)
  useEffect(() => {
    if (current > 0) {
      loadStepApis(current);
    }
  }, [current]);

  // Reset scroll to top of the inner form container when step changes
  useEffect(() => {
    if (formScrollRef.current) {
      formScrollRef.current.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
  }, [current]);

  // Reset form when modal opens
  useEffect(() => {
    setEmployeePhoto(null);
    setEmployeePhotoPreview('');
    setFamilyPhoto(null);
    setFamilyPhotoPreview('');
    setIdProofPhotos({});
    setPassbookPhotos({});
    form.resetFields();
  }, []);



  const fetchApiData = async () => {
    setApiLoading(true);
    try {

      // Fetch API data in parallel
      const [
        geoCountriesRes,
        geoStatesRes,
        geoDistrictsRes,
        allBanksRes,
        eduInstRes,
        eduUnivRes,
        companyRes,
        departmentsRes,
        designationsRes,
        divisionsRes,
        bloodGroupsRes,
        kycTypesRes,
        maritalRes,
        genderRes,
        categoryRes,
        handicapRes,
        relationRes,
        qualificationRes,
        eduDeptRes,
        nationRes,
        langRes,
        religionRes,

        skillRes,
        branchesRes,
        salaryCatsRes,
        accommodationRes,
        weekOffRes
      ] = await Promise.allSettled([
        (superAdmin as any).getGeoTree('COUNTRY'),
        (superAdmin as any).getGeoTree('STATE'),
        (superAdmin as any).getGeoTree('DISTRICT'),
        superAdmin.getAllBanks(), // NEW: Get all banks from master_bank table
        (superAdmin as any).getEduTree?.('INSTITUTION'),
        (superAdmin as any).getEduTree?.('UNIVERSITY'),
        superAdmin.getCommonLookups('COMPANY'),
        superAdmin.getCommonLookups('DEPT'),
        superAdmin.getCommonLookups('DESG'),
        superAdmin.searchDivisionsForForms(),
        superAdmin.getCommonLookups('BLOOD'),
        superAdmin.getCommonLookups('KYC_TYPE'),
        superAdmin.getCommonLookups('MARITAL_STATUS'),
        superAdmin.getCommonLookups('GENDER'),
        superAdmin.getCommonLookups('CATEGORY'),
        superAdmin.getCommonLookups('HANDICAP'),
        superAdmin.getCommonLookups('FAMILY_RELATION'),
        superAdmin.getCommonLookups('QUAL'),
        superAdmin.getCommonLookups('EDU_DEPT'),
        superAdmin.getCommonLookups('NATION'),
        superAdmin.getCommonLookups('LANG'),
        superAdmin.getCommonLookups('RELIGION'),
        superAdmin.getCommonLookups('SKILL'),
        superAdmin.getActiveBranches(),
        (superAdmin as any).getAllCategories(),
        superAdmin.getCommonLookups('ACCOMMODATION'),
        superAdmin.getCommonLookups('WEEK_OFF')
      ]).then(results => results.map(r => r.status === 'fulfilled' ? r.value : null));

      const countriesData = extractApiData(geoCountriesRes).map((node: any) => ({
        id: Number(node.geoId ?? node.id), // Convert to number
        name: node.nodeName ?? node.name
      }));
      const statesData = extractApiData(geoStatesRes).map((node: any) => ({
        id: Number(node.geoId ?? node.id), // Convert to number
        name: node.nodeName ?? node.name,
        parentId: node.parentGeoId ?? node.parentId ?? null
      }));
      const districtsData = extractApiData(geoDistrictsRes).map((node: any) => ({
        id: Number(node.geoId ?? node.id), // Convert to number
        name: node.nodeName ?? node.name,
        parentId: node.parentGeoId ?? node.parentId ?? null
      }));
      const bankData = extractApiData(allBanksRes).map((bank: any) => ({
        id: bank.bankId,
        name: bank.bankName,
        branchName: undefined, // Will be filled when branches are fetched
        ifscCode: undefined, // Will be filled when branches are fetched
        bankId: bank.bankId // FK to master_bank
      }));

      // Extract unique bank names from master_bank table (all banks, not just those with branches)
      const uniqueNames: string[] = extractApiData(allBanksRes)
        .map((bank: any) => bank.bankName)
        .filter((name: string) => name && name.trim() !== "")
        .sort() as string[];

      setUniqueBankNames(uniqueNames);

      // Initialize empty branchesByBank - branches will be loaded dynamically when bank is selected
      setBranchesByBank({});

      // Also initialize finRegistries with master bank data (for consistency)
      setFinRegistries(bankData);

      const instData = extractApiData(eduInstRes).map((node: any) => ({
        id: node.eduNodeId ?? node.id,
        name: node.nodeName ?? node.name,
        parentId: node.parentNodeId
      }));
      const univData = extractApiData(eduUnivRes).map((node: any) => ({
        id: node.eduNodeId ?? node.id,
        name: node.nodeName ?? node.name
      }));
      setGeoCountries(countriesData);
      setGeoStates(statesData);
      setGeoDistricts(districtsData);
      setEduInstitutions(instData);
      setEduUniversities(univData);

      // Apply standard processing for all Common Lookups
      setApiDepartments(processLookup(departmentsRes));
      setApiDesignations(processLookup(designationsRes));
      setApiDivisions(processLookup(divisionsRes));
      setApiBloodGroups(processLookup(bloodGroupsRes));
      setKycOptions(processLookup(kycTypesRes));
      setMaritalOptions(processLookup(maritalRes));
      setGenderOptions(processLookup(genderRes));
      setCategoryOptions(processLookup(categoryRes));
      setHandicapOptions(processLookup(handicapRes));
      setRelationOptions(processLookup(relationRes));
      setQualificationOptions(processLookup(qualificationRes));
      setEduDeptOptions(processLookup(eduDeptRes));
      setNationOptions(processLookup(nationRes));
      setLangOptions(processLookup(langRes));
      setReligionOptions(processLookup(religionRes));


      setApiSpecialitySkills(processLookup(skillRes));
      setExperienceCompanies(processLookup(companyRes));

      const branchList = extractApiData(branchesRes).map((b: any) => ({
        id: b.branchId || b.id,
        name: b.branchName || b.name
      }));
      setApiBranches(branchList);

      const salaryCatsData = extractApiData(salaryCatsRes).map((cat: any) => ({
        id: cat.id,
        name: cat.categoryName
      }));
      setApiSalaryCategories(salaryCatsData);

      setAccommodationOptions(processLookup(accommodationRes));
      // Map id->value and name->label for Select component compatibility
      setWeekOffPatternOptions(processLookup(weekOffRes).map((opt: any) => ({ value: opt.id, label: opt.name })));


      // Do not preload reporting managers; load via search-on-demand in modal
      setApiEmployees([]);

      // Fetch available roles and pre-select EMPLOYEE by default
      try {
        const rolesRes = await (superAdmin as any).getActiveRoles();
        const rolesData = rolesRes?.data || rolesRes || [];
        const rolesArray = Array.isArray(rolesData) ? rolesData : [];
        setAvailableRoles(rolesArray);

        // Pre-select the WORKER role by default
        const employeeRole = rolesArray.find((r: any) => String(r.roleCode || '').toUpperCase() === 'WORKER' || String(r.roleDisplayName || '').toUpperCase() === 'WORKER');
        if (employeeRole) {
          setSelectedRoleIds([employeeRole.roleId]);
          form.setFieldValue('roleIds', [employeeRole.roleId]);
        }
      } catch (err) {
        // Failed to load roles, continue without them
      }


    } catch (error) {
      toastService.error('Failed to load some dropdown data. Using fallback values.');
    } finally {
      setApiLoading(false);
    }
  };

  // ─── Step-Based API Lazy Loading Function ─────────────────────────────────────
  const loadStepApis = async (stepIndex: number) => {
    // Skip if this step's APIs are already cached
    if (isStepApiLoaded(stepIndex)) {
      return;
    }

    setApiLoading(true);
    setApiLoadError(null);

    try {
      // STEP 0: Basic Employee Info
      if (stepIndex === 0) {
        const [genderRes, maritalRes, nationRes, langRes, religionRes2, rolesRes] = await Promise.allSettled([
          superAdmin.getCommonLookups('GENDER'),
          superAdmin.getCommonLookups('MARITAL_STATUS'),
          superAdmin.getCommonLookups('NATION'),
          superAdmin.getCommonLookups('LANG'),
          superAdmin.getCommonLookups('RELIGION'),
          (superAdmin as any).getActiveRoles(),
        ]).then(results => results.map(r => r.status === 'fulfilled' ? r.value : null));

        setGenderOptions(processLookup(genderRes));
        setMaritalOptions(processLookup(maritalRes));
        setNationOptions(processLookup(nationRes));
        setLangOptions(processLookup(langRes));
        setReligionOptions(processLookup(religionRes2));

        const rolesData = rolesRes?.data || rolesRes || [];
        const rolesArray = Array.isArray(rolesData) ? rolesData : [];
        setAvailableRoles(rolesArray);

        const employeeRole = rolesArray.find((r: any) => String(r.roleCode || '').toUpperCase() === 'WORKER' || String(r.roleDisplayName || '').toUpperCase() === 'WORKER');
        if (employeeRole) {
          setSelectedRoleIds([employeeRole.roleId]);
          form.setFieldValue('roleIds', [employeeRole.roleId]);
        }

        // Fetch active recommendations independently so it never gets silently dropped
        try {
          const recRes = await superAdmin.getActiveRecommendations();
          const recData = recRes?.data ?? recRes ?? [];
          const recArray = Array.isArray(recData) ? recData : [];
          const recList = recArray.map((rec: any) => ({
            id: rec.recommendationId ?? rec.id ?? rec.value,
            name: rec.name ?? rec.label
          })).filter((item: any) => item.id != null && item.name != null);
          setRecommendationOptions(recList);
        } catch {
          setRecommendationOptions([]);
        }
      }
      else if (stepIndex === 1) {
        // STEP 1: Job Information
        const [categoryRes, divisionRes, deptRes, desgRes, branchRes, salaryCatRes, accommodationRes, weekOffRes] = await Promise.allSettled([
          superAdmin.getCommonLookups('CATEGORY'),
          superAdmin.searchDivisionsForForms(),
          superAdmin.getCommonLookups('DEPT'),
          superAdmin.getCommonLookups('DESG'),
          superAdmin.getActiveBranches(),
          (superAdmin as any).getAllCategories(),
          superAdmin.getCommonLookups('ACCOMMODATION'),
          superAdmin.getCommonLookups('WEEK_OFF'),
        ]).then(results => results.map(r => r.status === 'fulfilled' ? r.value : null));

        setCategoryOptions(processLookup(categoryRes));
        setApiDivisions(processLookup(divisionRes));
        setApiDepartments(processLookup(deptRes));
        setApiDesignations(processLookup(desgRes));

        const branchList = extractApiData(branchRes).map((b: any) => ({
          id: b.branchId || b.id,
          name: b.branchName || b.name
        }));
        setApiBranches(branchList);

        const salaryCatsData = extractApiData(salaryCatRes).map((cat: any) => ({
          id: cat.id,
          name: cat.categoryName
        }));
        setApiSalaryCategories(salaryCatsData);

        setAccommodationOptions(processLookup(accommodationRes));
        setWeekOffPatternOptions(processLookup(weekOffRes).map((opt: any) => ({ value: opt.id, label: opt.name })));
      } else if (stepIndex === 2) {
        // STEP 2: Benefits Detail (No APIs needed)
      }
      else if (stepIndex === 3) {
        // STEP 3: Contact Information
        const [countryRes] = await Promise.allSettled([
          superAdmin.getGeoTree('COUNTRY'),
        ]).then(results => results.map(r => r.status === 'fulfilled' ? r.value : null));

        const countriesData = extractApiData(countryRes).map((node: any) => ({
          id: Number(node.geoId ?? node.id),
          name: node.nodeName ?? node.name
        }));
        setGeoCountries(countriesData);
      } else if (stepIndex === 4) {
        // STEP 4: Bank Account Information
        const [allBanksRes] = await Promise.allSettled([
          superAdmin.getAllBanks(),
        ]).then(results => results.map(r => r.status === 'fulfilled' ? r.value : null));

        const bankData = extractApiData(allBanksRes).map((bank: any) => ({
          id: bank.bankId,
          name: bank.bankName,
          branchName: undefined,
          ifscCode: undefined,
          bankId: bank.bankId
        }));

        const uniqueNames: string[] = extractApiData(allBanksRes)
          .map((bank: any) => bank.bankName)
          .filter((name: string) => name && name.trim() !== '')
          .sort() as string[];

        setUniqueBankNames(uniqueNames);
        setFinRegistries(bankData);  // 🔧 FIX: This was missing! Keep finRegistries in sync
        setBranchesByBank({});
      } else if (stepIndex === 5) {
        // STEP 5: ID Proof
        const [kycRes] = await Promise.allSettled([
          superAdmin.getCommonLookups('KYC_TYPE'),
        ]).then(results => results.map(r => r.status === 'fulfilled' ? r.value : null));

        setKycOptions(processLookup(kycRes));
      } else if (stepIndex === 6) {
        // STEP 6: Fitness & Health
        const [bloodRes, handicapRes] = await Promise.allSettled([
          superAdmin.getCommonLookups('BLOOD'),
          superAdmin.getCommonLookups('HANDICAP'),
        ]).then(results => results.map(r => r.status === 'fulfilled' ? r.value : null));

        setApiBloodGroups(processLookup(bloodRes));
        setHandicapOptions(processLookup(handicapRes));
      } else if (stepIndex === 7) {
        // STEP 7: Education
        const [qualRes, eduDeptRes, instRes, univRes] = await Promise.allSettled([
          superAdmin.getCommonLookups('QUAL'),
          superAdmin.getCommonLookups('EDU_DEPT'),
          (superAdmin as any).getEduTree?.('INSTITUTION') || Promise.resolve(null),
          (superAdmin as any).getEduTree?.('UNIVERSITY') || Promise.resolve(null),
        ]).then(results => results.map(r => r.status === 'fulfilled' ? r.value : null));

        setQualificationOptions(processLookup(qualRes));
        setEduDeptOptions(processLookup(eduDeptRes));

        const instData = extractApiData(instRes).map((node: any) => ({
          id: node.eduNodeId ?? node.id,
          name: node.nodeName ?? node.name,
          parentId: node.parentNodeId
        }));
        const univData = extractApiData(univRes).map((node: any) => ({
          id: node.eduNodeId ?? node.id,
          name: node.nodeName ?? node.name
        }));

        setEduInstitutions(instData);
        setEduUniversities(univData);
      } else if (stepIndex === 8) {
        // STEP 8: Experience
        const [companyRes, skillRes] = await Promise.allSettled([
          superAdmin.getCommonLookups('COMPANY'),
          superAdmin.getCommonLookups('SKILL'),
        ]).then(results => results.map(r => r.status === 'fulfilled' ? r.value : null));

        setExperienceCompanies(processLookup(companyRes));
        setApiSpecialitySkills(processLookup(skillRes));
      } else if (stepIndex === 9) {
        // STEP 9: Family Data
        const [relationRes] = await Promise.allSettled([
          superAdmin.getCommonLookups('FAMILY_RELATION'),
        ]).then(results => results.map(r => r.status === 'fulfilled' ? r.value : null));

        setRelationOptions(processLookup(relationRes));
      }

      markStepAsLoaded(stepIndex);
    } catch (error: any) {
      const errorMsg = `Failed to load options for Step ${stepIndex}. Please try again.`;
      setApiLoadError(errorMsg);
      toastService.error(errorMsg);
    } finally {
      setApiLoading(false);
    }
  };

  // Local search functions using consistent pattern
  const handleDepartmentSearch = (searchTerm: string) => {
    setSearchLoading(true);
    setDepartmentSearch(searchTerm);
    setTimeout(() => setSearchLoading(false), 300);
  };

  const handleDesignationSearch = (searchTerm: string) => {
    setSearchLoading(true);
    setDesignationSearch(searchTerm);
    setTimeout(() => setSearchLoading(false), 300);
  };

  const handleRecommendationSearch = (searchTerm: string) => {
    setRecommendationSearch(searchTerm);
  };

  const handleDivisionSearch = (searchTerm: string) => {
    setSearchLoading(true);
    setDivisionSearch(searchTerm);
    setTimeout(() => setSearchLoading(false), 300);
  };

  const handleCategorySearch = (searchTerm: string) => {
    setSearchLoading(true);
    setCategorySearch(searchTerm);
    setTimeout(() => setSearchLoading(false), 300);
  };

  const handleRelationSearch = (searchTerm: string) => {
    setSearchLoading(true);
    setRelationSearch(searchTerm);
    setTimeout(() => setSearchLoading(false), 300);
  };

  const handleQualificationSearch = (searchTerm: string) => {
    setSearchLoading(true);
    setQualificationSearch(searchTerm);
    setTimeout(() => setSearchLoading(false), 300);
  };

  const handleNationalitySearch = (searchTerm: string) => {
    setSearchLoading(true);
    setNationalitySearch(searchTerm);
    setTimeout(() => setSearchLoading(false), 300);
  };

  const handleBloodGroupSearch = (searchTerm: string) => {
    setSearchLoading(true);
    setBloodGroupSearch(searchTerm);
    setTimeout(() => setSearchLoading(false), 300);
  };

  const handleUniversitySearch = (searchTerm: string) => {
    setSearchLoading(true);
    setUniversitySearch(searchTerm);
    setTimeout(() => setSearchLoading(false), 300);
  };

  const handleInstitutionSearch = (searchTerm: string) => {
    setSearchLoading(true);
    setInstitutionSearch(searchTerm);
    setTimeout(() => setSearchLoading(false), 300);
  };

  const handleMotherTongueSearch = (searchTerm: string) => {
    setSearchLoading(true);
    setMotherTongueSearch(searchTerm);
    setTimeout(() => setSearchLoading(false), 300);
  };

  const handleCompanySearch = (searchTerm: string) => {
    setSearchLoading(true);
    setCompanySearch(searchTerm);
    setTimeout(() => setSearchLoading(false), 300);
  };

  const handleEduDepartmentSearch = (searchTerm: string) => {
    setSearchLoading(true);
    setEduDepartmentSearch(searchTerm);
    setTimeout(() => setSearchLoading(false), 300);
  };

  const handleKycSearch = (searchTerm: string) => {
    setSearchLoading(true);
    setKycSearch(searchTerm);
    setTimeout(() => setSearchLoading(false), 300);
  };

  const handleSkillSearch = (searchTerm: string) => {
    setSearchLoading(true);
    setSkillSearch(searchTerm);
    setTimeout(() => setSearchLoading(false), 300);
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

      const total = Number(res?.data?.totalElements || 0);

      // Build label map for display names in the modal
      const labelMap: Record<string, string> = {};
      content.forEach((emp: any) => {
        const label = emp.empName || `${emp.firstName || ""} ${emp.lastName || ""}`.trim() || emp.empNo;
        if (emp.empNo) labelMap[emp.empNo] = label;
      });

    } catch (err) {
      // Failed to search managers
    } finally {
      setSearchLoading(false);
    }
  };


  // Filter states by selected country
  const getStatesByCountry = (countryId?: number | string) => {
    if (!countryId) {
      return [];
    }
    const numCountryId = Number(countryId);
    const filtered = geoStates.filter((state) => {
      return state.parentId === numCountryId;
    });
    return filtered;
  };

  // Filter districts by selected state
  const getDistrictsByState = (stateId?: number | string) => {
    if (!stateId) {
      return [];
    }
    const numStateId = Number(stateId);
    const filtered = geoDistricts.filter((district) => {
      return district.parentId === numStateId;
    });
    return filtered;
  };

  // Handle current country change - reset state and district
  const handleCurrentCountryChange = () => {
    form.setFieldsValue({
      contactState: undefined,
      district: undefined
    });
  };

  // Handle current state change - reset district
  const handleCurrentStateChange = () => {
    form.setFieldsValue({
      district: undefined
    });
  };

  // Handle permanent country change - reset permanent state and district
  const handlePermanentCountryChange = () => {
    form.setFieldsValue({
      permanentState: undefined,
      permanentDistrict: undefined
    });
  };

  // Handle permanent state change - reset permanent district
  const handlePermanentStateChange = () => {
    form.setFieldsValue({
      permanentDistrict: undefined
    });
  };

  // Get filtered states and districts for current address
  const currentCountryId = Form.useWatch('nation', form);
  const currentStateId = Form.useWatch('contactState', form);
  const filteredCurrentStates = useMemo(() => getStatesByCountry(currentCountryId), [currentCountryId, geoStates]);
  const filteredCurrentDistricts = useMemo(() => getDistrictsByState(currentStateId), [currentStateId, geoDistricts]);

  // Get filtered states and districts for permanent address
  const permanentCountryId = Form.useWatch('permanentNation', form);
  const permanentStateId = Form.useWatch('permanentState', form);
  const filteredPermanentStates = useMemo(() => getStatesByCountry(permanentCountryId), [permanentCountryId, geoStates]);
  const filteredPermanentDistricts = useMemo(() => getDistrictsByState(permanentStateId), [permanentStateId, geoDistricts]);

  // ─── Cascading API Loads for Geo Trees ───────────────────────────────────────
  // Load States when current country is selected
  useEffect(() => {
    const countryId = Number(currentCountryId);
    if (!countryId) return;

    const loadStates = async () => {
      setCurrentLoadingStates(true);
      try {
        const res = await superAdmin.getGeoTree('STATE', countryId);

        // Handle nested response structure
        let extractedData = [];
        if (Array.isArray(res)) {
          extractedData = res;
        } else if (res?.data) {
          extractedData = Array.isArray(res.data) ? res.data : [];
        } else if (res?.content) {
          extractedData = Array.isArray(res.content) ? res.content : [];
        }

        const statesData = extractedData.map((node: any) => {
          const mapped = {
            id: Number(node.geoId ?? node.id),
            name: node.nodeName ?? node.name,
            parentId: Number(node.parentGeoId ?? node.parentId ?? countryId)
          };
          return mapped;
        });

        setGeoStates(statesData);
      } catch (error) {
        // Error loading states, continue
      } finally {
        setCurrentLoadingStates(false);
      }
    };

    loadStates();
    selectedGeoIds.current.countryId = countryId;
  }, [currentCountryId]);

  // Load Districts when current state is selected
  useEffect(() => {
    const stateId = Number(currentStateId);
    if (!stateId) return;

    const loadDistricts = async () => {
      setCurrentLoadingDistricts(true);
      try {
        const res = await superAdmin.getGeoTree('DISTRICT', stateId);

        // Handle nested response structure
        let extractedData = [];
        if (Array.isArray(res)) {
          extractedData = res;
        } else if (res?.data) {
          extractedData = Array.isArray(res.data) ? res.data : [];
        } else if (res?.content) {
          extractedData = Array.isArray(res.content) ? res.content : [];
        }

        const districtsData = extractedData.map((node: any) => {
          const mapped = {
            id: Number(node.geoId ?? node.id),
            name: node.nodeName ?? node.name,
            parentId: Number(node.parentGeoId ?? node.parentId ?? stateId)
          };
          return mapped;
        });

        setGeoDistricts(districtsData);
      } catch (error) {
        // Error loading districts, continue
      } finally {
        setCurrentLoadingDistricts(false);
      }
    };

    loadDistricts();
    selectedGeoIds.current.stateId = stateId;
  }, [currentStateId]);

  // Load States when permanent country is selected
  useEffect(() => {
    const countryId = Number(permanentCountryId);
    if (!countryId) return;

    const loadStates = async () => {
      setPermanentLoadingStates(true);
      try {
        const res = await superAdmin.getGeoTree('STATE', Number(permanentCountryId));
        const extractedData = Array.isArray(res) ? res :
          res?.data ? (Array.isArray(res.data) ? res.data : res.data.content || []) : res?.content || [];

        const statesData = extractedData.map((node: any) => ({
          id: Number(node.geoId ?? node.id),
          name: node.nodeName ?? node.name,
          parentId: node.parentGeoId ?? node.parentId ?? Number(permanentCountryId)
        }));

        setGeoStates(statesData);
      } catch (error) {
        // Error loading states
      } finally {
        setPermanentLoadingStates(false);
      }
    };

    loadStates();
  }, [permanentCountryId]);

  // Load Districts when permanent state is selected
  useEffect(() => {
    const stateId = Number(permanentStateId);
    if (!stateId) return;

    const loadDistricts = async () => {
      setPermanentLoadingDistricts(true);
      try {
        const res = await superAdmin.getGeoTree('DISTRICT', stateId);

        let extractedData = [];
        if (Array.isArray(res)) {
          extractedData = res;
        } else if (res?.data) {
          extractedData = Array.isArray(res.data) ? res.data : [];
        } else if (res?.content) {
          extractedData = Array.isArray(res.content) ? res.content : [];
        }

        const districtsData = extractedData.map((node: any) => ({
          id: Number(node.geoId ?? node.id),
          name: node.nodeName ?? node.name,
          parentId: Number(node.parentGeoId ?? node.parentId ?? stateId)
        }));

        setGeoDistricts(districtsData);
      } catch (error) {
        // Error loading districts
      } finally {
        setPermanentLoadingDistricts(false);
      }
    };

    loadDistricts();
  }, [permanentStateId]);




  const handleBankNameSelect = async (bankName: string, fieldIndex: number) => {
    // Store selected bank name for this field
    setSelectedBankByField(prev => ({ ...prev, [fieldIndex]: bankName }));

    // Use setFieldValue on specific paths instead of setFieldsValue(all)
    // This is more efficient and ensures specific fields update properly in Form.List
    form.setFieldValue(['bankAccount', fieldIndex, 'bankName'], bankName);
    form.setFieldValue(['bankAccount', fieldIndex, 'bankRegistryId'], undefined);
    form.setFieldValue(['bankAccount', fieldIndex, 'branchName'], '');
    form.setFieldValue(['bankAccount', fieldIndex, 'ifscCode'], '');

    // Reset validation for this field to show the required error for branch selection
    form.validateFields([['bankAccount', fieldIndex, 'bankRegistryId']]);

    // Fetch branches for the selected bank
    try {
      // Find the bankId from the finRegistries (bank master data)
      // Try exact match first
      let bankRecord = finRegistries?.find((bank) => bank.name === bankName);

      // If not found, try trimmed match
      if (!bankRecord && finRegistries?.length) {
        bankRecord = finRegistries.find((bank) => bank.name?.trim() === bankName?.trim());
      }

      if (bankRecord?.bankId) {
        setSearchLoading(true);

        const branchesRes = await superAdmin.getBranchesByBankId(
          bankRecord.bankId,
          0,
          BRANCH_PAGE_SIZE
        );

        if (branchesRes) {
          const branches = extractApiData(branchesRes).map((branch: any) => ({
            id: branch.branchId || branch.id,
            name: bankName,
            branchName: branch.branchName,
            ifscCode: branch.ifscCode,
            bankId: branch.bankId || bankRecord?.bankId
          }));

          // Update branchesByBank with fetched branches
          setBranchesByBank((prev) => {
            const updated = {
              ...prev,
              [bankName]: branches
            };
            return updated;
          });

          if (branches.length === 0) {
            toastService.warning(`No branches found for ${bankName}`);
          }
        } else {
          toastService.error('No branches found for this bank');
        }
      } else {
        if (!finRegistries?.length) {
          toastService.error('Bank data not loaded. Please refresh and try again.');
        } else {
          toastService.error(`Bank "${bankName}" not found in master data. Please select a valid bank.`);
        }
      }
    } catch (error) {
      toastService.error("Failed to load branches for selected bank");
    } finally {
      setSearchLoading(false);
    }
  };

  // A bank can have thousands of branches, so only a page is loaded up front;
  // typing in the IFSC/Branch select searches the server and merges the matches in.
  const branchSearchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const handleBranchSearch = (term: string, fieldIndex: number) => {
    setBranchSearch(term);
    if (branchSearchTimer.current) clearTimeout(branchSearchTimer.current);
    const bankName = selectedBankByField[fieldIndex];
    const searchTerm = term.trim();
    if (!bankName || !searchTerm) return;

    branchSearchTimer.current = setTimeout(async () => {
      const bankRecord = finRegistries?.find((bank) => bank.name?.trim() === bankName.trim());
      if (!bankRecord?.bankId) return;
      try {
        const res = await superAdmin.getBranchesByBankId(bankRecord.bankId, 0, BRANCH_PAGE_SIZE, searchTerm);
        const found = extractApiData(res).map((branch: any) => ({
          id: branch.branchId || branch.id,
          name: bankName,
          branchName: branch.branchName,
          ifscCode: branch.ifscCode,
          bankId: branch.bankId || bankRecord.bankId
        }));
        setBranchesByBank((prev) => {
          const existing = prev[bankName] || [];
          const seen = new Set(existing.map((b) => b.id));
          return { ...prev, [bankName]: [...existing, ...found.filter((b: any) => !seen.has(b.id))] };
        });
      } catch {
        // keep the already-loaded options if the search request fails
      }
    }, 300);
  };

  const handleBranchSelect = (bankRegistryId: number, fieldIndex: number) => {
    const selectedBankName = selectedBankByField[fieldIndex];
    let selectedBranch;

    // First try to find in branchesByBank
    if (selectedBankName && branchesByBank[selectedBankName]) {
      selectedBranch = branchesByBank[selectedBankName].find((b) => b.id === bankRegistryId);
    }

    // Fallback: search across all branches if somehow not in the mapped list
    if (!selectedBranch) {
      for (const branches of Object.values(branchesByBank)) {
        selectedBranch = branches.find((b) => b.id === bankRegistryId);
        if (selectedBranch) break;
      }
    }

    if (!selectedBranch) {
      console.warn(`Branch with ID ${bankRegistryId} not found`);
      return;
    }

    // Update specific fields. This ensures Ant Design's Form.List knows exactly what changed.
    form.setFieldValue(['bankAccount', fieldIndex, 'bankRegistryId'], bankRegistryId);
    form.setFieldValue(['bankAccount', fieldIndex, 'bankName'], selectedBranch.name);
    form.setFieldValue(['bankAccount', fieldIndex, 'bankId'], selectedBranch.bankId);
    form.setFieldValue(['bankAccount', fieldIndex, 'branchName'], selectedBranch.branchName ?? '');
    form.setFieldValue(['bankAccount', fieldIndex, 'ifscCode'], selectedBranch.ifscCode ?? '');

    // Reset the error for this specific field manually to be absolutely sure the inline error disappears.
    form.setFields([
      {
        name: ['bankAccount', fieldIndex, 'bankRegistryId'],
        errors: [],
        value: bankRegistryId
      },
    ]);
  };

  const safeDivisions = useMemo(
    () => (apiDivisions || []).filter((d: any) => d && d.id !== undefined && d.id !== null && d.name),
    [apiDivisions]
  );
  const safeDepartments = useMemo(
    () => (apiDepartments || []).filter((d: any) => d && d.id !== undefined && d.id !== null && d.name),
    [apiDepartments]
  );
  const safeDesignations = useMemo(
    () => (apiDesignations || []).filter((d: any) => d && d.id !== undefined && d.id !== null && d.name),
    [apiDesignations]
  );
  const safeCategories = useMemo(
    () => (categoryOptions || []).filter((c: any) => c && c.id !== undefined && c.id !== null && c.name),
    [categoryOptions]
  );
  const safeRelations = useMemo(
    () => (relationOptions || []).filter((r: any) => r && r.id !== undefined && r.id !== null && r.name),
    [relationOptions]
  );
  const safeBloodGroups = useMemo(
    () =>
      (apiBloodGroups || []).filter((b: any, idx: number) => {
        const id = b?.id ?? `bg-${idx}`;
        const label = b?.name;
        return id !== undefined && id !== null && label;
      }),
    [apiBloodGroups]
  );

  const safeLanguages = useMemo(
    () => (langOptions || []).filter((l: any) => l && l.id !== undefined && l.id !== null && l.name),
    [langOptions]
  );

  const safeCompanies = useMemo(
    () => (experienceCompanies || []).filter((c: any) => c && c.id !== undefined && c.id !== null && c.name),
    [experienceCompanies]
  );

  const safeEduDepartments = useMemo(
    () => (eduDeptOptions || []).filter((d: any) => d && d.id !== undefined && d.id !== null && d.name),
    [eduDeptOptions]
  );

  const safeKycOptions = useMemo(
    () => (kycOptions || []).filter((k: any) => k && k.id !== undefined && k.id !== null && k.name),
    [kycOptions]
  );

  const safeSkills = useMemo(
    () => (apiSpecialitySkills || []).filter((s: any) => s && s.id !== undefined && s.id !== null && s.name),
    [apiSpecialitySkills]
  );

  // Function to handle adding a new division
  // Function to handle adding a new generic lookup
  const handleAddNewLookup = async () => {
    if (!newLookupValue.trim() || !activeLookupCategory) {
      toastService.error("Please enter a value");
      return;
    }

    setAddLookupLoading(true);
    try {
      let response;
      if (activeLookupCategory === 'UNIVERSITY' || activeLookupCategory === 'INSTITUTION') {
        response = await superAdmin.createEduNode({
          nodeName: newLookupValue.trim(),
          nodeType: activeLookupCategory,
          parentNodeId: activeLookupCategory === 'INSTITUTION' ? eduParentId : null
        });
      } else {
        response = await superAdmin.createCommonLookup({
          categoryCode: activeLookupCategory,
          lookupValue: newLookupValue.trim(),
          isActive: true
        });
      }

      if (response && response.status === "success") {
        toastService.success(`${getCategoryDisplayName(activeLookupCategory)} added successfully`);

        const newRecord = {
          id: activeLookupCategory === 'UNIVERSITY' || activeLookupCategory === 'INSTITUTION'
            ? response.data.eduNodeId
            : response.data.lookupId,
          name: activeLookupCategory === 'UNIVERSITY' || activeLookupCategory === 'INSTITUTION'
            ? response.data.nodeName
            : response.data.lookupValue,
          parentId: activeLookupCategory === 'INSTITUTION' ? eduParentId : undefined
        };

        // Update the specific state list based on category
        switch (activeLookupCategory) {
          case 'DIVISION':
            setApiDivisions((prev: any) => [...prev, newRecord]);
            form.setFieldsValue({ division: newRecord.id });
            setDivisionSearch("");
            break;
          case 'CATEGORY': // Job Nature / Category
            setCategoryOptions((prev: any) => [...prev, newRecord]);
            form.setFieldsValue({ category: newRecord.id });
            setCategorySearch("");
            break;
          case 'DEPT':
            setApiDepartments((prev: any) => [...prev, newRecord]);
            form.setFieldsValue({ department: newRecord.id });
            setDepartmentSearch("");
            break;
          case 'DESG':
            setApiDesignations((prev: any) => [...prev, newRecord]);
            if (activeListIndex !== null) {
              const experience = form.getFieldValue('experience') || [];
              if (experience[activeListIndex]) {
                experience[activeListIndex].designation = newRecord.id;
                form.setFieldsValue({ experience });
              }
            } else {
              form.setFieldsValue({ designation: newRecord.id });
            }
            setDesignationSearch("");
            break;
          case 'BLOOD':
            setApiBloodGroups((prev: any) => [...prev, newRecord]);
            form.setFieldsValue({ bloodGroup: newRecord.id });
            break;
          case 'RELATION':
          case 'FAMILY_RELATION':
            setRelationOptions((prev: any) => [...prev, newRecord]);
            if (activeListIndex !== null) {
              const familyData = form.getFieldValue('familyData') || [];
              if (familyData[activeListIndex]) {
                familyData[activeListIndex].relationType = newRecord.id;
                form.setFieldsValue({ familyData });
              }
            }
            break;
          case 'NATION':
            setNationOptions((prev: any) => [...prev, newRecord]);
            form.setFieldsValue({ nationalityId: newRecord.id });
            break;
          case 'HANDICAP':
            setHandicapOptions((prev: any) => [...prev, newRecord]);
            form.setFieldsValue({ handicapCategory: newRecord.id });
            break;
          case 'LANG':
            setLangOptions((prev: any) => [...prev, newRecord]);
            form.setFieldsValue({ motherTongueId: newRecord.id });
            setMotherTongueSearch("");
            break;
          case 'QUAL':
            setQualificationOptions((prev: any) => [...prev, newRecord]);
            // For education, it's in a Form.List
            if (activeListIndex !== null) {
              const education = form.getFieldValue('education') || [];
              education[activeListIndex] = {
                ...education[activeListIndex],
                qualification: newRecord.id
              };
              form.setFieldsValue({ education });
            }
            break;
          case 'UNIVERSITY':
            setEduUniversities((prev: any) => [...prev, newRecord]);
            if (activeListIndex !== null) {
              const education = form.getFieldValue('education') || [];
              education[activeListIndex] = {
                ...education[activeListIndex],
                universityBoard: newRecord.id
              };
              form.setFieldsValue({ education });
            }
            setUniversitySearch("");
            break;
          case 'INSTITUTION':
            setEduInstitutions((prev: any) => [...prev, newRecord]);
            if (activeListIndex !== null) {
              const education = form.getFieldValue('education') || [];
              education[activeListIndex] = {
                ...education[activeListIndex],
                institution: newRecord.id
              };
              form.setFieldsValue({ education });
            }
            setInstitutionSearch("");
            break;
          case 'COMPANY':
            setExperienceCompanies((prev: any) => [...prev, newRecord]);
            if (activeListIndex !== null) {
              const experience = form.getFieldValue('experience') || [];
              if (experience[activeListIndex]) {
                experience[activeListIndex].company = newRecord.id;
                form.setFieldsValue({ experience });
              }
            }
            setCompanySearch("");
            break;
          case 'EDU_DEPT':
            setEduDeptOptions((prev: any) => [...prev, newRecord]);
            if (activeListIndex !== null) {
              const education = form.getFieldValue('education') || [];
              if (education[activeListIndex]) {
                education[activeListIndex].department = newRecord.id;
                form.setFieldsValue({ education });
              }
            }
            setEduDepartmentSearch("");
            break;
          case 'KYC_TYPE':
            setKycOptions((prev: any) => [...prev, newRecord]);
            if (activeListIndex !== null) {
              const idProof = form.getFieldValue('idProof') || [];
              if (idProof[activeListIndex]) {
                idProof[activeListIndex].kycType = newRecord.id;
                form.setFieldsValue({ idProof });
              }
            }
            setKycSearch("");
            break;
          case 'SKILL':
            setApiSpecialitySkills((prev: any) => [...prev, newRecord]);
            if (activeListIndex !== null) {
              const experience = form.getFieldValue('experience') || [];
              if (experience[activeListIndex]) {
                const currentSkills = experience[activeListIndex].specialitySkill || [];
                const skillsArray = Array.isArray(currentSkills) ? [...currentSkills] : [];
                if (!skillsArray.includes(newRecord.name)) {
                  skillsArray.push(newRecord.name);
                }
                experience[activeListIndex].specialitySkill = skillsArray;
                form.setFieldsValue({ experience });
              }
            }
            setSkillSearch("");
            break;
        }

        // Close modal and reset
        setIsAddLookupModalOpen(false);
        setNewLookupValue("");
        setActiveLookupCategory(null);
        setActiveListIndex(null);
        setEduParentId(null);
      } else {
        toastService.error(response?.message || "Failed to add record");
      }
    } catch (error: any) {

      toastService.error(error.message || "Failed to add record");
    } finally {
      setAddLookupLoading(false);
    }
  };

  const handleAddRecommendation = async () => {
    try {
      const values = await recommendationForm.validateFields();
      setAddRecommendationLoading(true);

      const response = await superAdmin.createRecommendation({
        name: values.name.trim(),
        phoneNumber: values.phoneNumber.trim(),
        isActive: true
      });

      if (response && response.status === "success") {
        toastService.success("Recommendation added successfully");

        const newRec = {
          id: response.data.recommendationId ?? response.data.id,
          name: response.data.name
        };

        setRecommendationOptions(prev => [...prev, newRec]);
        form.setFieldsValue({ recommendationId: newRec.id });
        setRecommendationSearch("");
        setIsAddRecommendationModalOpen(false);
        recommendationForm.resetFields();
      } else {
        toastService.error("Failed to add recommendation");
      }
    } catch (error: any) {
      if (error?.errorFields) {
        return; // Form validation failed, handled by Ant Design
      }
      toastService.error(error.message || "Failed to add recommendation");
    } finally {
      setAddRecommendationLoading(false);
    }
  };

  // Handle adding a new bank
  const handleAddBank = async () => {
    if (!bankSearchForModal.trim()) {
      toastService.error("Please enter a bank name");
      return;
    }

    setAddBankLoading(true);
    try {
      const response = await (superAdmin as any).createBank({
        bankName: bankSearchForModal.trim()
      });

      if (response && response.status === "success") {
        toastService.success("Bank added successfully");



        // Create the new bank object
        const newBank: BankOption = {
          id: response.data.bankId,
          name: bankSearchForModal.trim(),
          branchName: undefined,
          ifscCode: undefined,
          bankId: response.data.bankId
        };



        // IMMEDIATELY add new bank to finRegistries (synchronously)
        // This ensures the bank is available in handleBankNameSelect()
        const updatedFinRegistries = !finRegistries.some((b) => b.bankId === newBank.bankId)
          ? [...finRegistries, newBank]
          : finRegistries;

        setFinRegistries(updatedFinRegistries);


        // Add to unique bank names
        setUniqueBankNames((prev) => {
          if (!prev.includes(bankSearchForModal.trim())) {
            return [...prev, bankSearchForModal.trim()];
          }
          return prev;
        });

        // If a field index is set, pre-select the newly added bank
        if (activeFieldIndexForBank !== null) {


          // Set form values
          form.setFieldValue(['bankAccount', activeFieldIndexForBank, 'bankName'], bankSearchForModal.trim());
          form.setFieldValue(['bankAccount', activeFieldIndexForBank, 'bankRegistryId'], undefined);
          form.setFieldValue(['bankAccount', activeFieldIndexForBank, 'branchName'], '');
          form.setFieldValue(['bankAccount', activeFieldIndexForBank, 'ifscCode'], '');

          // Update selectedBankByField state
          setSelectedBankByField((prev) => {
            const updated = { ...prev, [activeFieldIndexForBank]: bankSearchForModal.trim() };

            return updated;
          });

          // Directly fetch branches for the newly created bank (without searching finRegistries)
          // This avoids state closure issues
          try {
            const branchesRes = await superAdmin.getBranchesByBankId(
              newBank.bankId!
            );

            if (branchesRes) {
              const branches = extractApiData(branchesRes).map((branch: any) => ({
                id: branch.branchId || branch.id,
                name: bankSearchForModal.trim(),
                branchName: branch.branchName,
                ifscCode: branch.ifscCode,
                bankId: branch.bankId || newBank.bankId
              }));

              // Update branchesByBank with fetched branches
              setBranchesByBank((prev) => ({
                ...prev,
                [bankSearchForModal.trim()]: branches
              }));


            }
          } catch (error) {

          }
        }

        // Close modal and reset
        setIsAddBankModalOpen(false);
        setBankSearchForModal("");
        setBankSearch("");
        setActiveFieldIndexForBank(null);
      } else {
        toastService.error(response?.message || "Failed to add bank");
      }
    } catch (error: any) {

      toastService.error(error.message || "Failed to add bank");
    } finally {
      setAddBankLoading(false);
    }
  };

  // Handle adding a new branch
  const handleAddBranch = async () => {
    if (!branchSearchForModal.trim()) {
      toastService.error("Please enter a branch name");
      return;
    }

    if (!branchIFSC.trim()) {
      toastService.error("Please enter an IFSC code");
      return;
    }

    // Validate IFSC code format: exactly 11 characters, pattern ^[A-Z]{4}0[A-Z0-9]{6}$
    const ifscCode = branchIFSC.trim().toUpperCase();
    if (ifscCode.length !== 11) {
      toastService.error("IFSC code must be exactly 11 characters");
      return;
    }

    const ifscPattern = /^[A-Z]{4}0[A-Z0-9]{6}$/;
    if (!ifscPattern.test(ifscCode)) {
      toastService.error("Invalid IFSC code format. Expected: 4 uppercase letters, then 0, then 6 alphanumeric characters (e.g., HDFC0001234)");
      return;
    }

    // Get the bank name from the form field directly (more reliable than state)
    let selectedBankName: string | undefined = undefined;
    if (activeFieldIndexForBank !== null) {
      selectedBankName = form.getFieldValue(['bankAccount', activeFieldIndexForBank, 'bankName']);
    }

    // Fallback to selectedBankByField state if form value not available
    if (!selectedBankName && activeFieldIndexForBank !== null) {
      selectedBankName = selectedBankByField[activeFieldIndexForBank];
    }

    if (!selectedBankName) {
      toastService.error("Please select a bank first");
      return;
    }

    setAddBranchLoading(true);
    try {
      // Get the bankId from finRegistries (master bank data)
      const bankRecord = finRegistries.find((bank) => bank.name === selectedBankName);

      if (!bankRecord?.bankId) {

        toastService.error("Bank ID not found. Please select a bank from the dropdown first.");
        return;
      }

      // Call createFinRegistry to create bank branch in master/bank-branch
      const response = await superAdmin.createFinRegistry({
        bankId: bankRecord.bankId,
        branchName: branchSearchForModal.trim(),
        ifscCode: ifscCode
      });

      if (response && response.status === "success") {
        toastService.success("Branch added successfully");

        // Construct the new branch object matching BankOption structure
        const newBranch: BankOption = {
          id: response.data.branchId || response.data.id,
          name: selectedBankName,
          branchName: branchSearchForModal.trim(),
          ifscCode: ifscCode, // Use the validated uppercase version
          bankId: response.data.bankId || bankRecord.bankId
        };

        // Optimistically update the branchesByBank mapping
        setBranchesByBank((prev) => {
          const updated = { ...prev };
          const validBankName = selectedBankName as string;
          if (!updated[validBankName]) {
            updated[validBankName] = [];
          }
          // Avoid duplicates
          if (!updated[validBankName].some((b: BankOption) => b.id === newBranch.id)) {
            updated[validBankName] = [...updated[validBankName], newBranch];
          }
          return updated;
        });

        // Also update finRegistries for consistency
        setFinRegistries((prev) => {
          if (!prev.some((b) => b.id === newBranch.id)) {
            return [...prev, newBranch];
          }
          return prev;
        });

        // Pre-select the newly added branch
        if (activeFieldIndexForBank !== null) {
          form.setFieldValue(['bankAccount', activeFieldIndexForBank, 'bankRegistryId'], newBranch.id);
          handleBranchSelect(newBranch.id, activeFieldIndexForBank);
        }

        // Close modal and reset
        setIsAddBranchModalOpen(false);
        setBranchSearchForModal("");
        setBranchSearch("");
        setBranchIFSC("");
        setActiveFieldIndexForBank(null);
      } else {
        toastService.error(response?.message || "Failed to add branch");
      }
    } catch (error: any) {


      // Extract error message from various response formats
      toastService.error(getErrorMessage(error, "Failed to add branch"));
    } finally {
      setAddBranchLoading(false);
    }
  };

  // Handle adding a new country
  const handleAddCountry = async () => {
    if (!countrySearchForModal.trim()) {
      toastService.error("Please enter a country name");
      return;
    }

    setAddCountryLoading(true);
    try {
      const response = await (superAdmin as any).createGeoNode({
        parentGeoId: null,
        nodeName: countrySearchForModal.trim(),
        nodeType: "COUNTRY"
      });

      if (response && response.status === "success") {
        toastService.success("Country added successfully");

        // Add new country to geoCountries array
        const newCountryData = {
          id: response.data.geoId,
          name: countrySearchForModal.trim(),
          parentId: null
        };

        setGeoCountries((prev) => {
          if (!prev.some((c) => c.id === newCountryData.id)) {
            return [...prev, newCountryData];
          }
          return prev;
        });

        // Auto-populate the form field with newly created country
        const fieldName = addressTypeForCountry === 'current' ? 'nation' : 'permanentNation';
        form.setFieldValue(fieldName, newCountryData.id);

        // Close modal and reset
        setIsAddCountryModalOpen(false);
        setCountrySearchForModal("");
        setAddressTypeForCountry('current');
      } else {
        toastService.error(response?.message || "Failed to add country");
      }
    } catch (error: any) {
      let errorMessage = "Failed to add country";
      if (error.response?.data?.message) {
        errorMessage = error.response.data.message;
      } else if (error.response?.data?.errors) {
        errorMessage = Object.values(error.response.data.errors).join(", ");
      } else if (error.message) {
        errorMessage = error.message;
      }

      toastService.error(errorMessage);
    } finally {
      setAddCountryLoading(false);
    }
  };

  // Handle adding a new state
  const handleAddState = async () => {
    if (!stateSearchForModal.trim()) {
      toastService.error("Please enter a state name");
      return;
    }

    if (selectedCountryIdForState === null) {
      toastService.error("Please select a country first");
      return;
    }

    setAddStateLoading(true);
    try {
      const response = await (superAdmin as any).createGeoNode({
        parentGeoId: selectedCountryIdForState,
        nodeName: stateSearchForModal.trim(),
        nodeType: "STATE"
      });

      if (response && response.status === "success") {
        toastService.success("State added successfully");

        // Add new state to geoStates array
        const newStateData = {
          id: response.data.geoId,
          name: stateSearchForModal.trim(),
          parentId: selectedCountryIdForState
        };

        setGeoStates((prev) => {
          if (!prev.some((s) => s.id === newStateData.id)) {
            return [...prev, newStateData];
          }
          return prev;
        });

        // Auto-populate the state field with newly created state
        form.setFieldValue('contactState', newStateData.id);

        // Close modal and reset
        setIsAddStateModalOpen(false);
        setStateSearchForModal("");
        setSelectedCountryIdForState(null);
      } else {
        toastService.error(response?.message || "Failed to add state");
      }
    } catch (error: any) {


      let errorMessage = "Failed to add state";
      if (error.response?.data?.message) {
        errorMessage = error.response.data.message;
      } else if (error.response?.data?.errors) {
        errorMessage = Object.values(error.response.data.errors).join(", ");
      } else if (error.message) {
        errorMessage = error.message;
      }

      toastService.error(errorMessage);
    } finally {
      setAddStateLoading(false);
    }
  };

  // Handle adding a new district
  const handleAddDistrict = async () => {
    if (!districtSearchForModal.trim()) {
      toastService.error("Please enter a district name");
      return;
    }

    if (selectedStateIdForDistrict === null) {
      toastService.error("Please select a state first");
      return;
    }

    setAddDistrictLoading(true);
    try {
      const response = await (superAdmin as any).createGeoNode({
        parentGeoId: selectedStateIdForDistrict,
        nodeName: districtSearchForModal.trim(),
        nodeType: "DISTRICT"
      });

      if (response && response.status === "success") {
        toastService.success("District added successfully");

        // Add new district to geoDistricts array
        const newDistrictData = {
          id: response.data.geoId,
          name: districtSearchForModal.trim(),
          parentId: selectedStateIdForDistrict
        };

        setGeoDistricts((prev) => {
          if (!prev.some((d) => d.id === newDistrictData.id)) {
            return [...prev, newDistrictData];
          }
          return prev;
        });

        // Auto-populate the district field with newly created district
        if (addressTypeForCountry === 'permanent') {
          form.setFieldValue('permanentDistrict', newDistrictData.id);
        } else {
          form.setFieldValue('district', newDistrictData.id);
        }

        // Close modal and reset
        setIsAddDistrictModalOpen(false);
        setDistrictSearchForModal("");
        setSelectedStateIdForDistrict(null);
      } else {
        toastService.error(response?.message || "Failed to add district");
      }
    } catch (error: any) {


      let errorMessage = "Failed to add district";
      if (error.response?.data?.message) {
        errorMessage = error.response.data.message;
      } else if (error.response?.data?.errors) {
        errorMessage = Object.values(error.response.data.errors).join(", ");
      } else if (error.message) {
        errorMessage = error.message;
      }

      toastService.error(errorMessage);
    } finally {
      setAddDistrictLoading(false);
    }
  };

  // Helper to get display name
  const getCategoryDisplayName = (code: string) => {
    switch (code) {
      case 'DIVISION': return 'Division';
      case 'CATEGORY': return 'Job Nature';
      case 'DEPT': return 'Department';
      case 'DESG': return 'Designation';
      case 'BLOOD': return 'Blood Group';
      case 'QUAL': return 'Qualification';
      case 'UNIVERSITY': return 'University';
      case 'INSTITUTION': return 'Institution';
      case 'NATION': return 'Nationality';
      case 'RELATION':
      case 'FAMILY_RELATION': return 'Relationship';
      case 'LANG': return 'Mother Tongue';
      case 'HANDICAP': return 'Handicap Category';
      case 'SKILL': return 'Skill';
      case 'EDU_DEPT': return 'Education Department';
      case 'COMPANY': return 'Company';
      case 'KYC_TYPE': return 'KYC Type';
      default: return 'Record';
    }
  };

  // Filter data based on search terms
  const filteredDepartments = useMemo(() => {
    if (!departmentSearch.trim()) return safeDepartments;
    return safeDepartments.filter((dept: any) => dept.name.toLowerCase().includes(departmentSearch.toLowerCase()));
  }, [safeDepartments, departmentSearch]);

  const filteredLanguages = useMemo(() => {
    if (!motherTongueSearch.trim()) return safeLanguages;
    return safeLanguages.filter((l: any) => (l.name || "").toLowerCase().includes(motherTongueSearch.toLowerCase()));
  }, [safeLanguages, motherTongueSearch]);

  const filteredCompanies = useMemo(() => {
    if (!companySearch.trim()) return safeCompanies;
    return safeCompanies.filter((c: any) => (c.name || "").toLowerCase().includes(companySearch.toLowerCase()));
  }, [safeCompanies, companySearch]);

  const filteredEduDepartments = useMemo(() => {
    if (!eduDepartmentSearch.trim()) return safeEduDepartments;
    return safeEduDepartments.filter((d: any) => (d.name || "").toLowerCase().includes(eduDepartmentSearch.toLowerCase()));
  }, [safeEduDepartments, eduDepartmentSearch]);

  const filteredKycOptions = useMemo(() => {
    if (!kycSearch.trim()) return safeKycOptions;
    return safeKycOptions.filter((k: any) => (k.name || "").toLowerCase().includes(kycSearch.toLowerCase()));
  }, [safeKycOptions, kycSearch]);

  const filteredSkills = useMemo(() => {
    if (!skillSearch.trim()) return safeSkills;
    return safeSkills.filter((s: any) => (s.name || "").toLowerCase().includes(skillSearch.toLowerCase()));
  }, [safeSkills, skillSearch]);

  // Photo upload handlers
  const handleEmployeePhotoUpload = (file: File) => {
    // Validation
    const isImage = isAllowedImage(file);
    const isLt5M = isWithinMb(file, MAX_IMAGE_DOC_MB);

    if (!isImage) {
      toastService.error('You can only upload JPG, JPEG, PNG or WEBP images!');
      return;
    }

    if (!isLt5M) {
      toastService.error('Image must be smaller than 5MB!');
      return;
    }

    // Store file and create preview
    setEmployeePhoto(file);
    const reader = new FileReader();
    reader.onload = (e) => {
      setEmployeePhotoPreview(e.target?.result as string);
    };
    reader.readAsDataURL(file);

    // Close the modal after photo is captured/uploaded
    setIsPhotoCaptureModalOpen(false);
  };

  const handleEmployeePhotoRemove = () => {
    setEmployeePhoto(null);
    setEmployeePhotoPreview('');
  };

  const handleFamilyPhotoUpload = (file: File) => {
    if (!file.type.startsWith('image/')) {
      toastService.error('You can only upload image files!');
      return false;
    }
    setFamilyPhoto(file);
    const reader = new FileReader();
    reader.onload = (e) => {
      setFamilyPhotoPreview(e.target?.result as string);
    };
    reader.readAsDataURL(file);
    return false;
  };

  const handleFamilyPhotoRemove = () => {
    setFamilyPhoto(null);
    setFamilyPhotoPreview('');
  };

  const handleIdProofPhotoUpload = (file: File, fieldIndex: number, side: 'front' | 'back') => {
    // Validation: same types and size the server allows (jpg, jpeg, png, webp, pdf; 5 MB)
    if (!isAllowedImageOrPdf(file)) {
      toastService.error('You can only upload JPG, JPEG, PNG, WEBP or PDF files!');
      return false;
    }

    if (!isWithinMb(file, MAX_IMAGE_DOC_MB)) {
      toastService.error(`File must be smaller than ${MAX_IMAGE_DOC_MB}MB!`);
      return false;
    }

    // Store in array with field index and side
    setIdProofPhotos(prev => ({
      ...prev,
      [fieldIndex]: {
        ...prev[fieldIndex],
        [side]: { file, preview: '' }
      }
    }));

    // Create preview
    const reader = new FileReader();
    reader.onload = (e) => {
      setIdProofPhotos(prev => ({
        ...prev,
        [fieldIndex]: {
          ...prev[fieldIndex],
          [side]: {
            file,
            preview: e.target?.result as string
          }
        }
      }));
    };
    reader.readAsDataURL(file);

    return false; // Prevent auto-upload
  };

  const handleIdProofPhotoChange = (info: any, fieldIndex: number, side: 'front' | 'back') => {
    if (info.file.status === 'removed') {
      setIdProofPhotos(prev => ({
        ...prev,
        [fieldIndex]: {
          ...prev[fieldIndex],
          [side]: null
        }
      }));
    }
  };

  const handleIdProofPhotoRemove = (fieldIndex: number, side: 'front' | 'back') => {
    setIdProofPhotos(prev => ({
      ...prev,
      [fieldIndex]: {
        ...prev[fieldIndex],
        [side]: null
      }
    }));
  };

  const handlePassbookPhotoUpload = (file: File, fieldIndex: number) => {
    if (!isAllowedImageOrPdf(file)) {
      toastService.error('You can only upload JPG, JPEG, PNG, WEBP or PDF files!');
      return false;
    }
    const isLt5M = file.size / 1024 / 1024 < 5;
    if (!isLt5M) {
      toastService.error('File must be smaller than 5MB!');
      return false;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      setPassbookPhotos(prev => ({
        ...prev,
        [fieldIndex]: { file, preview: e.target?.result as string }
      }));
    };
    reader.readAsDataURL(file);
    return false;
  };

  const handlePassbookPhotoRemove = (fieldIndex: number) => {
    setPassbookPhotos(prev => {
      const newState = { ...prev };
      delete newState[fieldIndex];
      return newState;
    });
  };

  const filteredDesignations = useMemo(() => {
    if (!designationSearch.trim()) return safeDesignations;
    return safeDesignations.filter((desig: any) => desig.name.toLowerCase().includes(designationSearch.toLowerCase()));
  }, [safeDesignations, designationSearch]);

  const filteredRecommendations = useMemo(() => {
    if (!recommendationSearch.trim()) return recommendationOptions;
    return recommendationOptions.filter((rec: any) => rec.name.toLowerCase().includes(recommendationSearch.toLowerCase()));
  }, [recommendationOptions, recommendationSearch]);

  const filteredDivisions = useMemo(() => {
    if (!divisionSearch.trim()) return safeDivisions;
    return safeDivisions.filter((div: any) => div.name.toLowerCase().includes(divisionSearch.toLowerCase()));
  }, [safeDivisions, divisionSearch]);

  const filteredCategories = useMemo(() => {
    if (!categorySearch.trim()) return safeCategories;
    return safeCategories.filter((cat: any) => cat.name.toLowerCase().includes(categorySearch.toLowerCase()));
  }, [safeCategories, categorySearch]);

  const filteredRelations = useMemo(() => {
    if (!relationSearch.trim()) return safeRelations;
    return safeRelations.filter((rel: any) => rel.name.toLowerCase().includes(relationSearch.toLowerCase()));
  }, [safeRelations, relationSearch]);

  // Filtered universities by search term
  const filteredUniversities = useMemo(() => {
    if (!universitySearch.trim()) return eduUniversities;
    return eduUniversities.filter((univ: any) => univ.name.toLowerCase().includes(universitySearch.toLowerCase()));
  }, [eduUniversities, universitySearch]);

  // Filtered institutions by search term (note: parent filtering done in render)
  const getFilteredInstitutions = (universityId: number | null) => {
    let filtered = universityId
      ? eduInstitutions.filter((inst) => inst.parentId === universityId)
      : [];
    if (institutionSearch.trim()) {
      filtered = filtered.filter((inst: any) => inst.name.toLowerCase().includes(institutionSearch.toLowerCase()));
    }
    return filtered;
  };

  // No longer needed: handlePhysicalChallengeChange
  // Form.useWatch handles the UI interaction now

  // Check if a step is completed (has required fields filled)
  const isStepCompleted = (stepIndex: number): boolean => {
    try {
      const formValues = form.getFieldsValue();

      switch (stepIndex) {
        case 0: // Basic Info
          if ((form.getFieldError('empNo') || []).length > 0) return false;
          return !!(formValues.empNo && formValues.firstName && formValues.lastName &&
            formValues.genderId && formValues.dob && dayjs(formValues.dob).isValid());
        case 1: // Job
          return !!(formValues.dateOfJoining && dayjs(formValues.dateOfJoining).isValid() &&
            formValues.salaryCategoryId);
        case 2: // Benefits (Optional, but check if touched/filled)
          const bd = formValues.benefitDetail;
          return !!(bd && (bd.isPf || bd.isEsi || bd.pfNo || bd.uanNo || bd.esiNo || (bd.volPfPct !== undefined && bd.volPfPct !== null)));
        case 3: // Contact
          const samePermanent = formValues.permanentSameAsCurrent !== false;
          if ((form.getFieldError('mobileNo') || []).length > 0) return false;
          if ((form.getFieldError('emailId') || []).length > 0) return false;
          if (formValues.mobileNo && !/^[6-9][0-9]{9}$/.test(formValues.mobileNo)) return false;
          if (formValues.emailId && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formValues.emailId.trim())) return false;
          const hasCurrentContact = !!(formValues.mobileNo && formValues.address &&
            formValues.nation && formValues.contactState);
          if (samePermanent) return hasCurrentContact;
          return hasCurrentContact && !!(formValues.permanentAddress && formValues.permanentNation && formValues.permanentState);
        case 4: // Bank Account
          const bankAccount = formValues.bankAccount || [];
          if (bankAccount.length === 0) return false;
          return bankAccount.every((bank: any) =>
            bank.bankRegistryId && bank.nameInBank && bank.acNo && bank.status
          );
        case 5: // ID Proof
          const idProof = formValues.idProof || [];
          if (idProof.length === 0) return false;
          return idProof.every((proof: any) =>
            proof.kycType && proof.nameOnKYC && proof.kycNo
          );
        case 6: // Fitness (Optional)
          return !!(formValues.bloodGroup || formValues.height || formValues.weight || formValues.identificationMark1 || formValues.identificationMark2 || formValues.physicalChallenge === true);
        case 7: // Education
          const eduList = formValues.education || [];
          if (eduList.length === 0) return false;
          const hasEducation = eduList.every((edu: any) =>
            edu.qualification
          );
          return hasEducation;
        case 8: // Experience
          const experience = formValues.experience || [];
          if (experience.length === 0) return false;
          return experience.every((exp: any) =>
            exp.designation && exp.company && exp.period
          );
        case 9: // Family Data
          const familyData = formValues.familyData || [];
          if (familyData.length === 0) return false;
          return familyData.every((fam: any) =>
            fam.relationName && fam.relationType
          );
        default:
          return false;
      }
    } catch (error) {
      return false;
    }
  };

  const canNavigateFromStep = (stepIndex: number): boolean => {
    // Optional steps always allow forward navigation
    const optionalSteps = [2, 4, 5, 6, 7, 8, 9];
    if (optionalSteps.includes(stepIndex)) return true;
    return isStepCompleted(stepIndex);
  };

  // Define getCurrentStepFields before it's used in navigateToStep
  const getCurrentStepFields = useCallback((step: number): (string | (string | number)[])[] => {
    switch (step) {
      case 0: // Basic Info
        return ['empNo', 'firstName', 'lastName', 'genderId', 'dob', 'isUser'];
      case 1: // Job
        return ['dateOfJoining', 'division', 'department', 'designation', 'salaryCategoryId'];
      case 2: // Benefits - optional
        return [];
      case 3: // Contact
        const sameAsCurrent = form.getFieldValue('permanentSameAsCurrent');
        return sameAsCurrent !== false
          ? ['mobileNo', 'address', 'nation', 'contactState']
          : ['mobileNo', 'address', 'nation', 'contactState', 'permanentAddress', 'permanentNation', 'permanentState'];
      case 4: // Bank Account - optional, modal handles own validation
        return [];
      case 5: // ID Proof - optional list
        return [];
      case 6: // Fitness - optional
        return [];
      case 7: // Education
        return ['education'];
      case 8: // Experience
        return ['experience'];
      case 9: // Family Data
        return ['familyData'];
      default:
        return [];
    }
  }, [form]);

  /**
   * Validates a single step for icon-click navigation.
   *
   * CRITICAL: form.validateFields() only validates currently MOUNTED (rendered) fields.
   * When iterating over intermediate steps, those form inputs are not in the DOM,
   * so validateFields silently passes even if values are missing.
   *
   * Strategy:
   *   step === current  →  form.validateFields  (fields ARE rendered, shows inline errors)
   *   step !== current  →  form store value check (fields NOT rendered, read raw values)
   */
  const validateSingleStepForIconNav = async (
    step: number
  ): Promise<{ valid: boolean; errorMessage?: string }> => {
    const isCurrentStep = step === current;
    // MUST use getFieldsValue(true) — without `true`, Ant Design only returns values
    // for currently MOUNTED fields. When validating intermediate steps (e.g. step 1
    // while current=0), those fields are unmounted and their values come back as
    // undefined, causing false "fields not filled" errors even when the user filled them.
    const v = form.getFieldsValue(true);

    try {
      switch (step) {

        // ── Mandatory: Basic Info ─────────────────────────────────────────────
        case 0: {
          if (isCurrentStep) {
            await form.validateFields(['empNo', 'firstName', 'lastName', 'genderId', 'dob'] as any);
            return { valid: true };
          }
          const empNoErrors = form.getFieldError('empNo');
          if (empNoErrors && empNoErrors.length > 0) {
            return { valid: false, errorMessage: empNoErrors[0] };
          }
          // Intermediate – read directly from form store (fields not in DOM)
          const missing0: string[] = [];
          if (!v.empNo) missing0.push('Employee Number');
          if (!v.firstName) missing0.push('First Name');
          if (!v.lastName) missing0.push('Last Name');
          if (!v.genderId) missing0.push('Gender');
          if (!v.dob || !dayjs(v.dob).isValid()) missing0.push('Date of Birth');
          if (missing0.length > 0) return { valid: false, errorMessage: missing0.slice(0, 3).join(', ') };
          return { valid: true };
        }

        // ── Mandatory: Job ────────────────────────────────────────────────────
        case 1: {
          if (isCurrentStep) {
            await form.validateFields(['dateOfJoining', 'division', 'department', 'designation', 'salaryCategoryId', 'reportsNos'] as any);
            return { valid: true };
          }
          const missing1: string[] = [];
          if (!v.dateOfJoining || !dayjs(v.dateOfJoining).isValid()) missing1.push('Date of Joining');
          if (!v.division) missing1.push('Division');
          if (!v.department) missing1.push('Department');
          if (!v.designation) missing1.push('Designation');
          if (!v.salaryCategoryId) missing1.push('Salary Category');
          if (!v.reportsNos || v.reportsNos.length === 0) missing1.push('Reporting Manager');
          if (missing1.length > 0) return { valid: false, errorMessage: missing1.slice(0, 3).join(', ') };
          return { valid: true };
        }

        // ── Mandatory: Contact ────────────────────────────────────────────────
        case 3: {
          if (isCurrentStep) {
            const sameAsCurrent = form.getFieldValue('permanentSameAsCurrent');
            const contactFields = sameAsCurrent !== false
              ? ['mobileNo', 'emailId', 'address', 'nation', 'contactState']
              : ['mobileNo', 'emailId', 'address', 'nation', 'contactState', 'permanentAddress', 'permanentNation', 'permanentState'];
            await form.validateFields(contactFields as any);
            return { valid: true };
          }

          // ── Intermediate check (when user is on another step like Job/Benefits) ──
          // 1. Check if Ant Design already flagged mobile or email as invalid/duplicate
          const mobileErrors = form.getFieldError('mobileNo');
          if (mobileErrors && mobileErrors.length > 0) {
            return { valid: false, errorMessage: mobileErrors[0] };
          }
          const emailErrors = form.getFieldError('emailId');
          if (emailErrors && emailErrors.length > 0) {
            return { valid: false, errorMessage: emailErrors[0] };
          }

          // 2. Validate format patterns
          if (v.mobileNo && !/^[6-9][0-9]{9}$/.test(v.mobileNo)) {
            return { valid: false, errorMessage: 'Mobile number must be a valid 10-digit number starting with 6-9' };
          }
          if (v.emailId && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.emailId.trim())) {
            return { valid: false, errorMessage: 'Please enter a valid email address' };
          }

          // 3. Check uniqueness if format is valid
          if (v.mobileNo && /^[6-9][0-9]{9}$/.test(v.mobileNo)) {
            try {
              const res = await superAdmin.checkUniqueness({ mobile: v.mobileNo });
              if (res && res.data && res.data.mobileExists) {
                return { valid: false, errorMessage: 'This mobile number is already registered to another employee' };
              }
            } catch {
              return { valid: false, errorMessage: 'Could not verify the mobile number. Please try again.' };
            }
          }


          // 4. Required fields check
          const missing3: string[] = [];
          if (!v.mobileNo) missing3.push('Mobile Number');
          if (!v.address) missing3.push('Address');
          if (!v.nation) missing3.push('Country');
          if (!v.contactState) missing3.push('State');
          if (v.permanentSameAsCurrent === false) {
            if (!v.permanentAddress) missing3.push('Permanent Address');
            if (!v.permanentNation) missing3.push('Permanent Country');
            if (!v.permanentState) missing3.push('Permanent State');
          }
          if (missing3.length > 0) return { valid: false, errorMessage: missing3.slice(0, 3).join(', ') };
          return { valid: true };
        }

        // ── Conditional: Bank Account (validate only if rows exist) ──────────
        case 4: {
          const banks: any[] = v.bankAccount || [];
          if (banks.length === 0) return { valid: true }; // Not started – skip
          if (isCurrentStep) {
            const bankFields: (string | number)[][] = [];
            banks.forEach((_: any, idx: number) => {
              bankFields.push(
                ['bankAccount', idx, 'bankName'],
                ['bankAccount', idx, 'bankRegistryId'],
                ['bankAccount', idx, 'nameInBank'],
                ['bankAccount', idx, 'acNo'],
                ['bankAccount', idx, 'status'],
              );
            });
            await form.validateFields(bankFields as any);
            return { valid: true };
          }
          const missing4: string[] = [];
          banks.forEach((bank: any, idx: number) => {
            if (!bank.bankName) missing4.push(`Bank ${idx + 1}: Bank name`);
            if (!bank.bankRegistryId) missing4.push(`Bank ${idx + 1}: Branch`);
            if (!bank.nameInBank) missing4.push(`Bank ${idx + 1}: Account holder name`);
            if (!bank.acNo) missing4.push(`Bank ${idx + 1}: Account number`);
            if (!bank.status) missing4.push(`Bank ${idx + 1}: Status`);
          });
          if (missing4.length > 0) return { valid: false, errorMessage: missing4.slice(0, 3).join(', ') };
          return { valid: true };
        }

        // ── Conditional: ID Proof (validate only if rows exist) ──────────────
        case 5: {
          const idProofs: any[] = v.idProof || [];
          if (idProofs.length === 0) return { valid: true }; // Not started – skip
          if (isCurrentStep) {
            const idFields: (string | number)[][] = [];
            idProofs.forEach((_: any, idx: number) => {
              idFields.push(
                ['idProof', idx, 'kycType'],
                ['idProof', idx, 'nameOnKYC'],
                ['idProof', idx, 'kycNo'],
              );
            });
            await form.validateFields(idFields as any);
            return { valid: true };
          }
          const missing5: string[] = [];
          idProofs.forEach((proof: any, idx: number) => {
            if (!proof.kycType) missing5.push(`ID ${idx + 1}: KYC type`);
            if (!proof.nameOnKYC) missing5.push(`ID ${idx + 1}: Name on KYC`);
            if (!proof.kycNo) missing5.push(`ID ${idx + 1}: KYC number`);
          });
          if (missing5.length > 0) return { valid: false, errorMessage: missing5.slice(0, 3).join(', ') };
          return { valid: true };
        }

        // ── Conditional: Education (validate only if rows exist) ─────────────
        case 7: {
          const eduList: any[] = v.education || [];
          if (eduList.length === 0) return { valid: true }; // Not started – skip
          if (isCurrentStep) {
            const eduFields: (string | number)[][] = [];
            eduList.forEach((_: any, idx: number) => {
              eduFields.push(
                ['education', idx, 'qualification']
              );
            });
            await form.validateFields(eduFields as any);
            return { valid: true };
          }
          const missing7: string[] = [];
          eduList.forEach((edu: any, idx: number) => {
            if (!edu.qualification) missing7.push(`Education ${idx + 1}: Qualification`);
          });
          if (missing7.length > 0) return { valid: false, errorMessage: missing7.slice(0, 3).join(', ') };
          return { valid: true };
        }

        // ── Conditional: Experience (validate only if rows exist) ─────────────
        case 8: {
          const expList: any[] = v.experience || [];
          if (expList.length === 0) return { valid: true }; // Not started – skip
          if (isCurrentStep) {
            const expFields: (string | number)[][] = [];
            expList.forEach((_: any, idx: number) => {
              expFields.push(
                ['experience', idx, 'designation'],
                ['experience', idx, 'company'],
                ['experience', idx, 'period'],
              );
            });
            await form.validateFields(expFields as any);
            return { valid: true };
          }
          const missing8: string[] = [];
          expList.forEach((exp: any, idx: number) => {
            if (!exp.designation) missing8.push(`Experience ${idx + 1}: Designation`);
            if (!exp.company) missing8.push(`Experience ${idx + 1}: Company`);
            if (!exp.period) missing8.push(`Experience ${idx + 1}: Period`);
          });
          if (missing8.length > 0) return { valid: false, errorMessage: missing8.slice(0, 3).join(', ') };
          return { valid: true };
        }

        // ── Optional steps – always pass ─────────────────────────────────────
        case 2:  // Benefits
        case 6:  // Fitness
        case 9:  // Family Data
        default:
          return { valid: true };
      }
    } catch (err: any) {
      // form.validateFields threw – extract actual error messages if available
      let errorMsg = `Please complete all required fields in ${getStepName(step)}.`;
      if (err?.errorFields && Array.isArray(err.errorFields) && err.errorFields.length > 0) {
        const fieldErrors = err.errorFields
          .map((f: any) => f.errors?.join(', '))
          .filter(Boolean);
        if (fieldErrors.length > 0) {
          const unique = Array.from(new Set(fieldErrors));
          errorMsg = unique.slice(0, 3).join(', ') + (unique.length > 3 ? ` (+${unique.length - 3} more)` : '');
        }
      }
      return {
        valid: false,
        errorMessage: errorMsg,
      };
    }
  };

  const navigateToStep = async (targetStep: number) => {
    if (targetStep === current) return;

    try {
      setApiLoading(true);

      // ── BACKWARD NAVIGATION ─────────────────────────────────────────────
      // Always allow free navigation to any previously visited step.
      if (targetStep < current) {
        await loadStepApis(targetStep);
        setCurrent(targetStep);
        return;
      }

      // ── FORWARD / JUMP NAVIGATION ────────────────────────────────────────
      // Sequentially validate every step up to (but not including) `targetStep`.
      // Stop at the first step that fails and navigate the user there.
      for (let step = 0; step < targetStep; step++) {
        const result = await validateSingleStepForIconNav(step);

        if (!result.valid) {
          // If the failing step is not the current view, bring the user there
          // so they can see the highlighted error fields.
          if (step !== current) {
            await loadStepApis(step);
            setCurrent(step);
          }
          toastService.error(
            result.errorMessage
              ? `${getStepName(step)}: ${result.errorMessage}`
              : `The ${getStepName(step)} page has validation errors. Please resolve them before proceeding.`
          );
          return;
        }
      }

      // All intermediate steps valid – navigate to target.
      await loadStepApis(targetStep);
      setCurrent(targetStep);

    } catch (error: any) {
      toastService.error(`Error: ${error?.message || "Failed to navigate"}`);
    } finally {
      setApiLoading(false);
    }
  };


  const stepMeta = useMemo(
    () => [
      { title: "Basic Info", icon: <UserOutlined /> },
      { title: "Job", icon: <SolutionOutlined /> },
      { title: "Benefits", icon: <GiftOutlined /> },
      { title: "Contact", icon: <PhoneOutlined /> },
      { title: "Bank Account", icon: <BankOutlined /> },
      { title: "ID Proof", icon: <IdcardOutlined /> },
      { title: "Fitness", icon: <HeartOutlined /> },
      { title: "Education", icon: <BookOutlined /> },
      { title: "Experience", icon: <ClockCircleOutlined /> },
      { title: "Family", icon: <TeamOutlined /> },
    ],
    []
  );

  // Grouping: 6-4 (0-5, 6-9)
  const groupRanges = [
    { start: 0, end: 5 },
    { start: 6, end: 9 },
  ];
  const groupIndex = groupRanges.findIndex(r => current >= r.start && current <= r.end);
  const group = groupRanges[groupIndex] || groupRanges[0];
  const visibleSteps = stepMeta.slice(group.start, group.end + 1);
  const currentInGroup = current - group.start;

  const isCurrentStepFilled = useMemo(() => {
    const fields = getCurrentStepFields(current);
    if (fields.length === 0) return true;
    return fields.every((field: any) => {
      const value = Array.isArray(field)
        ? field.reduce((obj: any, key: any) => obj?.[key], allFormValues)
        : (allFormValues as any)?.[field as string];

      // Special check for dayjs objects
      if (dayjs.isDayjs(value)) return true;

      // Special check for arrays (like roleIds)
      if (Array.isArray(value)) return value.length > 0;

      return value !== undefined && value !== null && value !== "";
    });
  }, [current, allFormValues, getCurrentStepFields]);

  const next = async () => {
    setNavigating(true);
    try {
      await navigateToStep(Math.min(current + 1, stepMeta.length - 1));
    } finally {
      setNavigating(false);
    }
  };

  const prev = () => navigateToStep(Math.max(current - 1, 0));

  const handleSave = async (isDraft: boolean = false) => {
    try {
      isSubmitting.current = true;
      setSaving(true);
      setPhotoUploading(true);

      const isValidSelection = (value: any, options: any[]) => {
        if (value === null || value === undefined || value === "") return true;
        return options.some((opt) => String(opt.id ?? opt.lookupId ?? opt.value) === String(value));
      };

      // If user is on the last step, ensure it is validated before saving
      if (current === 9) {
        const familyData: any[] = form.getFieldValue('familyData') || [];
        if (familyData.length > 0) {
          const familyFields: (string | number)[][] = [];
          familyData.forEach((_: any, idx: number) => {
            familyFields.push(
              ['familyData', idx, 'relationName'],
              ['familyData', idx, 'relationType'],
            );
          });
          await form.validateFields(familyFields as any);
        }
      }



      // Proactive validation for dynamic lists (even if user skipped back and forth)
      if (!isDraft) {
        const eduData: any[] = form.getFieldValue('education') || [];
        if (eduData.length > 0) {
          const eduFields: (string | number)[][] = [];
          eduData.forEach((_: any, idx: number) => {
            eduFields.push(
              ['education', idx, 'qualification'],
            );
          });
          await form.validateFields(eduFields as any);
        }

        const expData: any[] = form.getFieldValue('experience') || [];
        if (expData.length > 0) {
          const expFields: (string | number)[][] = [];
          expData.forEach((_: any, idx: number) => {
            expFields.push(
              ['experience', idx, 'designation'],
              ['experience', idx, 'company'],
            );
          });
          await form.validateFields(expFields as any);
        }
      }

      // Upload employee photo if provided — returns public URL
      let employeePhotoUrl = null;
      if (employeePhoto) {
        const uploadResponse = await fileUploadService.uploadPhoto(employeePhoto, 'employee');
        employeePhotoUrl = uploadResponse?.data?.key || null;
      }

      // Upload family photo if provided
      let familyPhotoUrl = null;
      if (familyPhoto) {
        const uploadResponse = await fileUploadService.uploadPhoto(familyPhoto, 'employee');
        familyPhotoUrl = uploadResponse?.data?.key || null;
      }

      // Upload ID proof photos and keep returned URLs (front & back)
      const idProofFields = form.getFieldValue('idProof') || [];
      const idProofData: any[] = [];
      for (let i = 0; i < idProofFields.length; i++) {
        const idProof = idProofFields[i];
        const frontPhoto = idProofPhotos[i]?.front?.file;
        const backPhoto = idProofPhotos[i]?.back?.file;

        let documentPhotoUrl = null;
        let documentPhotoBackUrl = null;

        if (frontPhoto) {
          const frontResp = await fileUploadService.uploadPhoto(frontPhoto, 'idProof', { kycType: idProof.kycType, side: 'front' });
          documentPhotoUrl = frontResp?.data?.key || null;
        }
        if (backPhoto) {
          const backResp = await fileUploadService.uploadPhoto(backPhoto, 'idProof', { kycType: idProof.kycType, side: 'back' });
          documentPhotoBackUrl = backResp?.data?.key || null;
        }

        idProofData.push({ ...idProof, documentPhotoUrl, documentPhotoBackUrl });
      }

      // Upload passbook photos
      const bankFields = form.getFieldValue('bankAccount') || [];
      const uploadedPassbookUrls: { [key: number]: string } = {};
      for (let i = 0; i < bankFields.length; i++) {
        const pPhoto = passbookPhotos[i]?.file;
        if (pPhoto) {
          const resp = await fileUploadService.uploadPhoto(pPhoto, 'bank');
          uploadedPassbookUrls[i] = resp?.data?.key || null;
        }
      }

      // Validate required fields only (core identifiers + contact)
      const requiredFields = isDraft
        ? ['empNo', 'firstName']
        : [
          'empNo', 'firstName', 'lastName', 'genderId', 'dob',
          'dateOfJoining', 'division', 'department', 'designation', 'salaryCategoryId', 'reportsNos', 'mobileNo', 'address'
        ];
      if (!isDraft && form.getFieldValue('isUser')) {
        requiredFields.push('emailId');
      }
      await form.validateFields(requiredFields as any);

      const allFormValues = form.getFieldsValue(true);

      const firstName = allFormValues.firstName || '';
      const middleName = allFormValues.middleName || '';
      const lastName = allFormValues.lastName || '';
      const empName = [firstName, middleName, lastName]
        .filter(Boolean)
        .join(' ')
        .trim();

      const selectedContactState = geoStates.find((s) => s.id === allFormValues.contactState);
      const contactStateName = selectedContactState?.name;
      // Use IDs for contact nation/state
      const contactNationId = allFormValues.nation;
      const contactStateId = allFormValues.contactState;
      const sameAsCurrent = allFormValues.permanentSameAsCurrent !== false;

      // Validate form fields before save
      // Strict ID-exists checks to prevent backend 404
      const validateLookup = (field: string, value: any, options: any[]) => {
        // If it's a number, it's an ID from a prior selection - allow it
        if (typeof value === 'number') return;

        // If it's a string and not empty, check if it's in the options (it might be a manual text entry)
        if (typeof value === 'string' && value.trim() !== "") {
          if (!isValidSelection(value, options)) {
            setPhotoUploading(false);
            setSaving(false);
            throw new Error(`Please pick a valid ${field} from the dropdown.`);
          }
        }
      };

      if (!isDraft) {
        validateLookup("division", allFormValues.division, apiDivisions);
        validateLookup("department", allFormValues.department, apiDepartments);
        validateLookup("designation", allFormValues.designation, apiDesignations);
        validateLookup("category", allFormValues.category, categoryOptions);
        validateLookup("blood group", allFormValues.bloodGroup, apiBloodGroups);
        validateLookup("gender", allFormValues.genderId, genderOptions);
        validateLookup("marital status", allFormValues.maritalStatusId, maritalOptions);
        validateLookup("nationality", allFormValues.nationalityId, nationOptions);
        validateLookup("mother tongue", allFormValues.motherTongueId, langOptions);
        validateLookup("contact state", allFormValues.contactState, geoStates);
        validateLookup("contact country", allFormValues.nation, geoCountries);

        if (!sameAsCurrent) {
          validateLookup("permanent state", allFormValues.permanentState, geoStates);
          validateLookup("permanent country", allFormValues.permanentNation, geoCountries);
        }
      }

      const pincodeValue = normalizePincode(allFormValues.townPostal);
      const permanentPincodeValue = sameAsCurrent
        ? pincodeValue
        : normalizePincode(allFormValues.permanentTownPostal);

      const contactDistrictId = allFormValues.district ? Number(allFormValues.district) : null;
      const permanentStateId = sameAsCurrent ? contactStateId : (allFormValues.permanentState || null);
      const permanentNationId = sameAsCurrent ? contactNationId : (allFormValues.permanentNation || null);
      const permanentDistrictId = sameAsCurrent ? allFormValues.district : (allFormValues.permanentDistrict || null);

      if (!isDraft && !sameAsCurrent) {
        await form.validateFields(['permanentAddress', 'permanentNation', 'permanentState'] as any);
      }

      const bankDetails = (allFormValues.bankAccount || []).map((bank: any, index: number) => {
        // Use bankRegistryId from the form - ensure it's always set
        const bankRegistryId = bank.bankRegistryId ?? (typeof bank.bankName === 'number' ? bank.bankName : null);

        // Convert status label to backend format
        const statusLabel = bank.status === 'Active' ? 'Operative' : (bank.status === 'Inactive' ? 'In-operative' : bank.status);

        return {
          branchId: bankRegistryId,
          bankId: bank.bankId,
          bankName: bank.bankName,
          branchName: bank.branchName,
          ifscCode: bank.ifscCode,
          nameInBank: bank.nameInBank,
          acNo: bank.acNo,
          status: statusLabel || 'Operative',
          accountType: bank.accountType || "SALARY",
          isPrimary: bank.isPrimary === true || index === 0,
          passbookImage: uploadedPassbookUrls[index] || bank.passbookImage || null
        };
      });

      if (!isDraft) {
        // Guardrails
        if (bankDetails.length > 0 && bankDetails.some((b: { branchId: number | null }) => !b.branchId)) {
          toastService.error("Please select a bank from the list so we can map the registry.");
          setPhotoUploading(false);
          setSaving(false);
          return;
        }

        if (idProofData.some((kyc) => !kyc.kycType)) {
          toastService.error("Please pick a valid KYC type for each ID proof.");
          setPhotoUploading(false);
          setSaving(false);
          return;
        }

        // Validate education selections
        const educationList = allFormValues.education || [];
        for (const edu of educationList) {
          validateLookup("qualification", edu?.qualification, qualificationOptions);
          validateLookup("education department", edu?.department, eduDeptOptions);
        }

        // Validate experience selections
        const experienceList = allFormValues.experience || [];
        for (const exp of experienceList) {
          validateLookup("experience designation", exp?.designation, apiDesignations);
          if (exp?.company) {
            validateLookup("experience company", exp.company, experienceCompanies);
          }
        }
      }

      // Get marital status string from lookup
      const maritalStatusString = allFormValues.maritalStatusId
        ? (maritalOptions.find((m: any) => m.id === allFormValues.maritalStatusId)?.name || null)
        : null;

      const permanentAddressValue = sameAsCurrent ? allFormValues.address : allFormValues.permanentAddress;

      // Build employee data matching backend expected format
      const employeeData: any = {
        empNo: allFormValues.empNo,
        firstName,
        middleName,
        lastName,
        empName,
        photo: employeePhotoUrl,
        familyPhoto: familyPhotoUrl,
        genderId: allFormValues.genderId ? Number(allFormValues.genderId) : null,
        dob: allFormValues.dob ? dayjs(allFormValues.dob).format('YYYY-MM-DD') : null,
        maritalStatus: maritalStatusString,
        motherTongueId: allFormValues.motherTongueId ? Number(allFormValues.motherTongueId) : null,
        nationalityId: allFormValues.nationalityId ? Number(allFormValues.nationalityId) : null,
        religionId: allFormValues.religionId ? Number(allFormValues.religionId) : null,
        recommendationId: allFormValues.recommendationId ? Number(allFormValues.recommendationId) : null,
        isUser: !!allFormValues.isUser,
        roleIds: selectedRoleIds.length > 0 ? selectedRoleIds : undefined,
        isDraft: isDraft,
        status: (() => {
          if (isDraft) return "DRAFT";
          if (allFormValues.status === "3") return "ACTIVE";
          if (allFormValues.status === "2") return "PENDING";
          if (allFormValues.status === "1") return "DRAFT";
          if (allFormValues.status === "0") return "INACTIVE";
          // If no status is selected in the form, default to ACTIVE for a full save
          return "ACTIVE";
        })(),

        // Fitness detail - construct if any field has a value
        fitnessDetail: (allFormValues.height || allFormValues.weight || allFormValues.identificationMark1 ||
          allFormValues.identificationMark2 || allFormValues.physicalChallenge === true ||
          allFormValues.bloodGroup) ? {
          bloodGroupId: allFormValues.bloodGroup ?? null,
          height: allFormValues.height?.toString() || null,
          weight: allFormValues.weight?.toString() || null,
          idMark1: allFormValues.identificationMark1 || null,
          idMark2: allFormValues.identificationMark2 || null,
          physicalChallenge: allFormValues.physicalChallenge === true,
          handicapCatId: allFormValues.physicalChallenge ? (allFormValues.handicapCategory ?? null) : null
        } : null,

        // Contact Details - only include if we have at least email or mobile
        // For drafts with no contact info yet, skip entirely to avoid null-constraint errors
        contactDetails: (() => {
          const hasContactInfo = !!(allFormValues.emailId || allFormValues.mobileNo || allFormValues.address);
          if (isDraft && !hasContactInfo) {
            return undefined; // skip - backend won't insert a contact row
          }

          const currentAddress = {
            addressType: "CURRENT",
            isPrimary: true,
            mobileNo: allFormValues.mobileNo || null,
            resMobileNo: allFormValues.resMobileNo || null,
            emailId: allFormValues.emailId || null,
            resEmailId: allFormValues.resEmailId || null,
            addressText: allFormValues.address || null,
            pincode: pincodeValue,
            geoId: selectedContactState?.id ?? null,
            countryGeoId: contactNationId ? Number(contactNationId) : null,
            districtGeoId: contactDistrictId ?? null
          };

          // If permanentSameAsCurrent is true, send only CURRENT address
          if (allFormValues.permanentSameAsCurrent) {
            return [currentAddress];
          }

          // Otherwise, send both CURRENT and PERMANENT addresses
          const permanentAddress = {
            addressType: "PERMANENT",
            isPrimary: false,
            mobileNo: allFormValues.mobileNo || null,
            resMobileNo: null,
            emailId: allFormValues.emailId || null,
            resEmailId: null,
            addressText: permanentAddressValue || allFormValues.address || null,
            pincode: permanentPincodeValue ?? pincodeValue,
            geoId: permanentStateId ? Number(permanentStateId) : (selectedContactState?.id ?? null),
            countryGeoId: permanentNationId ? Number(permanentNationId) : (contactNationId ? Number(contactNationId) : null),
            districtGeoId: permanentDistrictId ? Number(permanentDistrictId) : (contactDistrictId ?? null)
          };

          return [currentAddress, permanentAddress];
        })(),

        jobDetail: {
          dateOfJoining: allFormValues.dateOfJoining ? dayjs(allFormValues.dateOfJoining).format('YYYY-MM-DD') : null,
          divisionId: allFormValues.division ?? null,
          departmentId: allFormValues.department ?? null,
          designationId: allFormValues.designation ?? null,
          reportsNo: allFormValues.reportsNos?.[0] ?? null,
          reportsNo2: allFormValues.reportsNos?.[1] ?? null,
          reportsNo3: allFormValues.reportsNos?.[2] ?? null,
          reportsNo4: allFormValues.reportsNos?.[3] ?? null,
          reportsNo5: allFormValues.reportsNos?.[4] ?? null,
          reportsNos: allFormValues.reportsNos || [],
          branchId: allFormValues.branchId ?? null,
          salaryCategoryId: allFormValues.salaryCategoryId ?? null,
          accommodationId: allFormValues.accommodationId ?? null,
          weekOffDayId: allFormValues.weekOffDayId ?? null
        },

        bankDetails: bankDetails,

        benefitDetail: {
          isPf: !!allFormValues.benefitDetail?.isPf,
          isEsi: !!allFormValues.benefitDetail?.isEsi,
          pfEffectiveFrom: allFormValues.benefitDetail?.isPf && allFormValues.benefitDetail?.pfEffectiveFrom
            ? allFormValues.benefitDetail.pfEffectiveFrom.format("YYYY-MM-DD") : null,
          pfEffectiveTo: allFormValues.benefitDetail?.isPf && allFormValues.benefitDetail?.pfEffectiveTo
            ? allFormValues.benefitDetail.pfEffectiveTo.format("YYYY-MM-DD") : null,
          esiEffectiveFrom: allFormValues.benefitDetail?.isEsi && allFormValues.benefitDetail?.esiEffectiveFrom
            ? allFormValues.benefitDetail.esiEffectiveFrom.format("YYYY-MM-DD") : null,
          esiEffectiveTo: allFormValues.benefitDetail?.isEsi && allFormValues.benefitDetail?.esiEffectiveTo
            ? allFormValues.benefitDetail.esiEffectiveTo.format("YYYY-MM-DD") : null,
          volPfPct: allFormValues.benefitDetail?.volPfPct !== undefined && allFormValues.benefitDetail?.volPfPct !== null ? allFormValues.benefitDetail.volPfPct : null,
          pfNo: allFormValues.benefitDetail?.pfNo || null,
          uanNo: allFormValues.benefitDetail?.uanNo || null,
          esiNo: allFormValues.benefitDetail?.esiNo || null,
          uhIdNo: allFormValues.benefitDetail?.uhIdNo || null
        },

        // Education
        educationDetails: (allFormValues.education || []).map((edu: any) => ({
          educationDetailId: edu.id || edu.educationDetailId || null,
          qualificationId: edu.qualification ?? null,
          clgDepartment: edu.department ?? null,
          instituteNodeId: edu.institution ?? null,
          universityBoardId: edu.universityBoard ?? null,
          score: edu.score ?? null,
          yearPass: edu.yearOfPass ?? null
        })),

        experienceDetails: (allFormValues.experience || []).map((exp: any) => ({
          experienceDetailId: exp.id || exp.experienceDetailId || null,
          expDesignationId: exp.designation ?? null,
          companyId: exp.company ?? null,
          responsibility: exp.responsibility || null,
          period: exp.period ?? null,
          salary: exp.salary ? exp.salary.toString() : null,
          specialitySkill: Array.isArray(exp.specialitySkill) ? exp.specialitySkill.join(', ') : (exp.specialitySkill || null)
        })),

        kycDetails: idProofData
          .map((kyc: any) => ({
            kycDetailId: kyc.id || kyc.kycDetailId || null,
            kycTypeId: kyc.kycType,
            nameInKyc: kyc.nameOnKYC || null,
            kycNo: kyc.kycNo || null,
            expiryDate: kyc.expiryDate ? dayjs(kyc.expiryDate).format('YYYY-MM-DD') : null,
            attachment: kyc.documentPhotoUrl || null,
            attachmentBack: kyc.documentPhotoBackUrl || null
          }))
          .filter((kyc: any) => kyc.kycTypeId !== null && kyc.nameInKyc && kyc.kycNo),

        familyDetails: (allFormValues.familyData || [])
          .map((family: any) => ({
            familyDetailId: family.id || family.familyDetailId || null,
            relationName: family.relationName,
            relationTypeId: family.relationType,
            dob: family.dateOfBirth ? dayjs(family.dateOfBirth).format('YYYY-MM-DD') : null,
            heirshipStatus: !!family.heirshipStatus,
            heirshipPct: family.heirshipPercent || 0,
            occupation: family.occupation || null,
            mobileNo: family.mobileNo || null,
            uhIdNo: family.uhIdNo || null,
          }))
          .filter((family: any) => family.relationTypeId != null && family.relationName && family.relationName.trim() !== '')
      };

      // Final server-side duplicate check for name+DOB before submission
      if (!isDraft && firstName && lastName && allFormValues.dob) {
        let dupCheck: any;
        try {
          dupCheck = await superAdmin.checkUniqueness({
            firstName,
            middleName: middleName || undefined,
            lastName,
            dob: dayjs(allFormValues.dob).format('YYYY-MM-DD'),
          });
        } catch {
          toastService.error("Could not verify duplicate employee. Please try again.");
          setPhotoUploading(false);
          setSaving(false);
          isSubmitting.current = false;
          return;
        }
        if (dupCheck?.data?.nameDobExists) {
          toastService.error("An employee with this name and date of birth already exists");
          setPhotoUploading(false);
          setSaving(false);
          isSubmitting.current = false;
          return;
        }
      }

      const response = isDraft
        ? await superAdmin.insertEmployeeDraft(employeeData)
        : await superAdmin.insertEmployee(employeeData);

      if (response && response.status === "success") {
        toastService.success(response.message || "Employee saved successfully!");
        form.resetFields();
        navigate('/employee');
      } else {
        toastService.error(response?.errmessage || response?.message || "Failed to save employee");
      }
    } catch (error: any) {
      if (Array.isArray(error?.errorFields) && error.errorFields.length > 0) {
        const details = error.errorFields
          .map((f: any) => f.errors?.[0])
          .filter(Boolean)
          .slice(0, 3)
          .join('; ');
        toastService.error(details ? `Please fix: ${details}` : 'Please complete the required fields');
        return;
      }
      const errMsg = error?.errmessage || error?.message || error?.response?.data?.errmessage || error?.response?.data?.message || (typeof error === 'string' ? error : "Failed to save employee");
      toastService.error(errMsg);
    } finally {
      setPhotoUploading(false);
      setSaving(false);
      isSubmitting.current = false;
    }
  };

  const handleDobKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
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
          if (age < 15 || parsedDate.isAfter(dayjs())) {
            form.setFieldsValue({ dob: undefined });
            target.value = '';
            setTimeout(() => {
              form.setFields([{ name: 'dob', value: undefined, errors: ['Employee must be above 15 years of age'] }]);
            }, 50);
          }
        }
      }
    }, 0);
  };

  const handleDobChange = (date: dayjs.Dayjs | null) => {
    if (date && date.isValid()) {
      const age = dayjs().diff(date, "year");
      if (age < 15 || date.isAfter(dayjs())) {
        form.setFieldsValue({ dob: undefined });
        setTimeout(() => {
          form.setFields([{ name: 'dob', value: undefined, errors: ['Employee must be above 15 years of age'] }]);
        }, 50);
      }
    }
  };

  const renderStepContent = () => {
    switch (current) {
      case 0:
        return (
          <Row gutter={[16, 16]} align="middle">
            {/* Row 1: Photo and Key Details */}
            <Col xs={24} sm={24} md={3} lg={3}>
              <Form.Item name="employeePhoto" className="photo-form-item">
                <div className="compact-photo-upload">
                  <div
                    className="compact-upload-placeholder upload-placeholder-clickable"
                    onClick={() => setIsPhotoCaptureModalOpen(true)}
                  >
                    {!employeePhoto ? (
                      <div>
                        <UserOutlined className="compact-upload-icon" />
                        <span>Add Photo</span>
                      </div>
                    ) : (
                      <div className="compact-photo-wrapper">
                        <img
                          src={employeePhotoPreview}
                          alt="Employee"
                          className="compact-photo-img"
                        />
                      </div>
                    )}
                  </div>
                  {employeePhoto && (
                    <Button
                      type="text"
                      size="small"
                      danger
                      htmlType="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleEmployeePhotoRemove();
                      }}
                    >
                      Remove
                    </Button>
                  )}
                </div>
              </Form.Item>
            </Col>

            <Col xs={24} md={7}>
              <Form.Item
                name="firstName"
                label="First Name"
                normalize={toProperCase}
                rules={[
                  { required: true, message: "First name is required" },
                  {
                    validator: async (_, value) => {
                      if (!value) return Promise.resolve();
                      const lastName = form.getFieldValue('lastName');
                      const dob = form.getFieldValue('dob');
                      if (lastName && dob) {
                        const middleName = form.getFieldValue('middleName');
                        try {
                          const res = await superAdmin.checkUniqueness({
                            firstName: value,
                            middleName: middleName || undefined,
                            lastName,
                            dob: dayjs(dob).format('YYYY-MM-DD'),
                          });
                          if (res?.data?.nameDobExists) {
                            return Promise.reject(new Error("An employee with this name and date of birth already exists"));
                          }
                        } catch { /* ignore server glitches */ }
                      }
                      return Promise.resolve();
                    }
                  }
                ]}
              >
                <Input placeholder="Enter first name" />
              </Form.Item>
            </Col>

            <Col xs={24} md={7}>
              <Form.Item name="middleName" label="Middle Name" normalize={toProperCase}>
                <Input placeholder="Enter middle name" />
              </Form.Item>
            </Col>

            <Col xs={24} md={7}>
              <Form.Item
                name="lastName"
                label="Last Name"
                normalize={toProperCase}
                rules={[
                  { required: true, message: "Last name is required" },
                  {
                    validator: async (_, value) => {
                      if (!value) return Promise.resolve();
                      const firstName = form.getFieldValue('firstName');
                      const dob = form.getFieldValue('dob');
                      if (firstName && dob) {
                        const middleName = form.getFieldValue('middleName');
                        try {
                          const res = await superAdmin.checkUniqueness({
                            firstName,
                            middleName: middleName || undefined,
                            lastName: value,
                            dob: dayjs(dob).format('YYYY-MM-DD'),
                          });
                          if (res?.data?.nameDobExists) {
                            return Promise.reject(new Error("An employee with this name and date of birth already exists"));
                          }
                        } catch { /* ignore server glitches */ }
                      }
                      return Promise.resolve();
                    }
                  }
                ]}
              >
                <Input placeholder="Enter last name" />
              </Form.Item>
            </Col>

            {/* Row 2: Details */}
            <Col xs={24} md={8}>
              <Form.Item
                name="empNo"
                label="Employee No"
                validateTrigger="onBlur"
                rules={[
                  { required: true, message: "Employee number is required" },
                  { pattern: /^[0-9]{4,10}$/, message: "Must be numeric and 4-10 digits" },
                  {
                    validator: async (_, value) => {
                      if (!value || value.length < 4 || value.length > 10) return Promise.resolve();
                      try {
                        const res = await superAdmin.checkUniqueness({ empNo: value });
                        if (res && res.data && res.data.empNoExists) {
                          return Promise.reject(new Error("This Employee Number is already in use"));
                        }
                        return Promise.resolve();
                      } catch (error: any) {
                        return Promise.resolve();
                      }
                    }
                  }
                ]}
              >
                <Input placeholder="e.g. 100001" className="emp-no-input" />
              </Form.Item>
            </Col>

            <Col xs={24} md={8}>
              <Form.Item name="genderId" label="Gender" rules={[{ required: true }]}>
                <Select placeholder="Select gender" loading={apiLoading} allowClear showSearch optionFilterProp="children">
                  {genderOptions.map((g: any) => (
                    <Option key={g.id ?? g.lookupId ?? g.value} value={g.id ?? g.lookupId ?? g.value}>
                      {g.lookupValue ?? g.name ?? g.value ?? g.code}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>

            <Col xs={24} sm={12} md={8} lg={8}>
              <Form.Item
                name="dob"
                label="Date of Birth"
                rules={[
                  { required: true, message: "Please Enter Date of Birth" },
                  {
                    validator: (_: any, value: any) => {
                      if (!value) return Promise.resolve();
                      if (value.isAfter(dayjs())) {
                        return Promise.reject(new Error("Employee must be above 15 years of age"));
                      }
                      const age = dayjs().diff(value, "year");
                      if (age < 15) {
                        return Promise.reject(new Error("Employee must be above 15 years of age"));
                      }
                      const firstName = form.getFieldValue('firstName');
                      const lastName = form.getFieldValue('lastName');
                      if (firstName && lastName) {
                        const middleName = form.getFieldValue('middleName');
                        return superAdmin.checkUniqueness({
                          firstName,
                          middleName: middleName || undefined,
                          lastName,
                          dob: dayjs(value).format('YYYY-MM-DD'),
                        }).then((res: any) => {
                          if (res?.data?.nameDobExists) {
                            return Promise.reject(new Error("An employee with this name and date of birth already exists"));
                          }
                          return Promise.resolve();
                        }).catch((err: any) => {
                          if (err?.response?.data?.message) return Promise.reject(err);
                          return Promise.resolve();
                        });
                      }
                      return Promise.resolve();
                    }
                  }
                ]}
              >
                <DatePicker
                  className="date-picker-full"
                  format="DD/MM/YYYY"
                  placeholder="DD/MM/YYYY"
                  placement="topLeft"
                  disabledDate={(current) =>
                    current && current > dayjs().subtract(15, "year").endOf("day")
                  }
                  onKeyDown={handleDobKeyDown}
                  onChange={handleDobChange}
                />
              </Form.Item>
            </Col>

            <Col xs={24} md={12} className="hidden-col">
              <Form.Item name="empName" label="Full Name" normalize={toProperCase}>
                <Input placeholder="Full Name" />
              </Form.Item>
            </Col>

            <Col xs={24} md={8}>
              <Form.Item name="maritalStatusId" label="Marital Status">
                <Select placeholder="Select marital status" loading={apiLoading} allowClear showSearch optionFilterProp="children">
                  {maritalOptions.map((m: any) => (
                    <Option key={m.id ?? m.lookupId ?? m.value} value={m.id ?? m.lookupId ?? m.value}>
                      {m.lookupValue ?? m.name ?? m.value ?? m.code}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>

            <Col xs={24} md={8}>
              <Form.Item name="nationalityId" label="Nationality">
                <Select optionFilterProp="children"
                  placeholder="Select nationality"
                  loading={apiLoading}
                  allowClear
                  showSearch

                  onSearch={handleNationalitySearch}
                  notFoundContent={
                    searchLoading ? <Spin size="small" /> : (
                      <div className="not-found-container">
                        <div className="not-found-text">No nationality found</div>
                        <Button
                          type="primary"
                          size="small"
                          icon={<PlusOutlined />}
                          onClick={() => {
                            setNewLookupValue(nationalitySearch);
                            setActiveLookupCategory("NATION");
                            setIsAddLookupModalOpen(true);
                          }}
                        >
                          Add "{nationalitySearch}"
                        </Button>
                      </div>
                    )
                  }
                >
                  {nationOptions.map((n: any) => (
                    <Option key={n.id} value={n.id}>
                      {n.name}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>

            <Col xs={24} md={8}>
              <Form.Item name="motherTongueId" label="Mother Tongue">
                <Select optionFilterProp="children"
                  placeholder="Select mother tongue"
                  loading={apiLoading || searchLoading}
                  allowClear
                  showSearch

                  onSearch={handleMotherTongueSearch}
                  notFoundContent={
                    searchLoading ? <Spin size="small" /> : (
                      <div className="not-found-container">
                        <div className="not-found-text">No language found</div>
                        <Button
                          type="primary"
                          size="small"
                          icon={<PlusOutlined />}
                          onClick={() => {
                            setNewLookupValue(motherTongueSearch);
                            setActiveLookupCategory("LANG");
                            setIsAddLookupModalOpen(true);
                          }}
                        >
                          Add "{motherTongueSearch}"
                        </Button>
                      </div>
                    )
                  }
                >
                  {filteredLanguages.map((l: any) => (
                    <Option key={l.id} value={l.id}>
                      {l.name}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>

            <Col xs={24} md={8}>
              <Form.Item name="religionId" label="Religion">
                <Select placeholder="Select religion" loading={apiLoading} allowClear showSearch optionFilterProp="children">
                  {religionOptions.map((r: any) => (
                    <Option key={r.id ?? r.lookupId ?? r.value} value={r.id ?? r.lookupId ?? r.value}>
                      {r.name ?? r.lookupValue ?? r.value ?? r.code}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>

            <Col xs={24} md={8}>
              <Form.Item name="recommendationId" label="Recommendation">
                <Select
                  placeholder="Select recommendation"
                  loading={apiLoading}
                  allowClear
                  showSearch
                  optionFilterProp="children"
                  onSearch={handleRecommendationSearch}
                  notFoundContent={
                    apiLoading ? <Spin size="small" /> : (
                      <div className="not-found-container">
                        <div className="not-found-text">No recommendation found</div>
                        <Button
                          type="primary"
                          size="small"
                          icon={<PlusOutlined />}
                          onClick={() => {
                            recommendationForm.setFieldsValue({ name: recommendationSearch });
                            setIsAddRecommendationModalOpen(true);
                          }}
                        >
                          Add "{recommendationSearch}"
                        </Button>
                      </div>
                    )
                  }
                >
                  {filteredRecommendations.map((r: any) => (
                    <Option key={r.id} value={r.id}>
                      {r.name}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>

            <Col xs={24}>
                <Row gutter={[24, 24]} align="top" className="account-setup-row">
                  <Col xs={24} md={12}>
                    <Form.Item
                      label={<span className="account-setup-label">Assign Role</span>}
                    >
                      <Select
                        placeholder="Select a role"
                        value={selectedRoleIds.length > 0 ? selectedRoleIds[0] : undefined}
                        onChange={(val) => {
                          const newRoleIds = val ? [val] : [];
                          setSelectedRoleIds(newRoleIds);
                          form.setFieldValue('roleIds', newRoleIds);
                        }}
                        loading={availableRoles.length === 0}
                        style={{ width: '100%' }}
                        allowClear
                      >
                        {availableRoles.map(role => (
                          <Select.Option key={role.roleId} value={role.roleId}>
                            {role.roleDisplayName || role.roleCode}
                          </Select.Option>
                        ))}
                      </Select>
                    </Form.Item>
                    
                    {selectedRoleIds.length === 0 && (
                      <div className="role-warning-text" style={{ marginTop: '-12px', marginBottom: '16px' }}>
                        {allFormValues?.isUser
                          ? 'No role selected — the default WORKER role will be assigned on save.'
                          : 'No role selected — a role can be assigned when login access is enabled.'}
                      </div>
                    )}
                  </Col>

                  <Col xs={24} md={12}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                      <Form.Item
                        name="isUser"
                        label={<span className="account-setup-label">Enable Login Access?</span>}
                        valuePropName="checked"
                        className="minimal-form-item"
                        style={{ marginBottom: 0 }}
                      >
                        <Switch
                          checkedChildren="YES"
                          unCheckedChildren="NO"
                        />
                      </Form.Item>
                      {allFormValues?.isUser && (
                        <div className="password-alert" style={{ marginTop: '28px', padding: '4px 12px', marginBottom: 0 }}>
                          Default password: <strong>Welcome@123</strong> | Reset on first login.
                        </div>
                      )}
                    </div>
                  </Col>
                </Row>
            </Col>
          </Row>
        );

      case 1: // Job
        return (
          <Row gutter={rowGutter}>
            <Col xs={24} md={12}>
              <Form.Item
                name="dateOfJoining"
                label="Date of Joining"
                rules={[
                  { required: true, message: "Date of joining is required" }
                ]}
              >
                <DatePicker className="date-picker-full" placeholder="Select joining date" />
              </Form.Item>
            </Col>

            <Col xs={24} md={12}>
              <Form.Item
                name="salaryCategoryId"
                label="Salary Category"
                rules={[{ required: true, message: 'Please select a salary category' }]}
              >
                <Select
                  placeholder="Select salary category"
                  loading={apiLoading}
                  allowClear
                  showSearch
                  optionFilterProp="children"
                >
                  {apiSalaryCategories.map((cat: any) => (
                    <Option key={cat.id} value={cat.id}>
                      {cat.name}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="division" label="Division" rules={[{ required: true, message: 'Please select a division' }]}>
                <Select optionFilterProp="children"
                  placeholder="Select division"
                  loading={apiLoading || searchLoading}
                  showSearch

                  onSearch={handleDivisionSearch}
                  notFoundContent={
                    searchLoading ? <Spin size="small" /> : (
                      <div className="not-found-container">
                        <div className="not-found-text">No division found</div>
                        <Button
                          type="primary"
                          size="small"
                          icon={<PlusOutlined />}
                          onClick={() => {
                            setNewLookupValue(divisionSearch);
                            setActiveLookupCategory("DIV");
                            setIsAddLookupModalOpen(true);
                          }}
                        >
                          Add "{divisionSearch}"
                        </Button>
                      </div>
                    )
                  }
                >
                  {filteredDivisions.map((div: any) => {
                    const id = div.id;
                    const label = div.name;
                    return (
                      <Option key={id} value={id}>
                        {label}
                      </Option>
                    );
                  })}
                </Select>
              </Form.Item>
            </Col>


            <Col xs={24} md={12}>
              <Form.Item name="department" label="Department" rules={[{ required: true }]}>
                <Select optionFilterProp="children"
                  placeholder="Select department"
                  loading={apiLoading || searchLoading}
                  showSearch

                  onSearch={handleDepartmentSearch}
                  notFoundContent={
                    searchLoading ? <Spin size="small" /> : (
                      <div className="not-found-container">
                        <div className="not-found-text">No department found</div>
                        <Button
                          type="primary"
                          size="small"
                          icon={<PlusOutlined />}
                          onClick={() => {
                            setNewLookupValue(departmentSearch);
                            setActiveLookupCategory("DEPT");
                            setIsAddLookupModalOpen(true);
                          }}
                        >
                          Add "{departmentSearch}"
                        </Button>
                      </div>
                    )
                  }
                >
                  {filteredDepartments.map((dept: any) => {
                    const id = dept.id;
                    const name = dept.name;
                    return (
                      <Option key={id} value={id}>
                        {name}
                      </Option>
                    );
                  })}
                </Select>
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="designation" label="Designation" rules={[{ required: true }]}>
                <Select optionFilterProp="children"
                  placeholder="Select designation"
                  loading={apiLoading}
                  showSearch

                  onSearch={handleDesignationSearch}
                  notFoundContent={
                    searchLoading ? <Spin size="small" /> : (
                      <div className="not-found-container">
                        <div className="not-found-text">No designation found</div>
                        <Button
                          type="primary"
                          size="small"
                          icon={<PlusOutlined />}
                          onClick={() => {
                            setNewLookupValue(designationSearch);
                            setActiveLookupCategory("DESG");
                            setIsAddLookupModalOpen(true);
                          }}
                        >
                          Add "{designationSearch}"
                        </Button>
                      </div>
                    )
                  }
                  allowClear
                >
                  {filteredDesignations.map((designation: any) => {
                    const id = designation.id;
                    const label = designation.name;
                    return (
                      <Option key={id} value={id}>
                        {label}
                      </Option>
                    );
                  })}
                </Select>
              </Form.Item>
            </Col>

            <Col xs={24} md={12}>
              <Form.Item name="branchId" label="Branch">
                <Select
                  placeholder="Select branch"
                  loading={apiLoading}
                  allowClear
                  showSearch
                  optionFilterProp="children"
                >
                  {apiBranches.map((b: any) => (
                    <Option key={b.id} value={b.id}>
                      {b.name}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>

            <Col xs={24} md={12}>
              <Form.Item
                label="Reporting To (Max 5)"
                required
              >
                <Form.Item
                  name="reportsNos"
                  noStyle
                  rules={[
                    {
                      validator: (_, value) => {
                        if (!value || value.length === 0) {
                          return Promise.reject(new Error("Please select at least one reporting manager"));
                        }
                        if (value.length > 5) {
                          return Promise.reject(new Error("Maximum 5 reporting managers allowed"));
                        }
                        return Promise.resolve();
                      }
                    }
                  ]}
                >
                  <Input type="hidden" />
                </Form.Item>

                <Button icon={<TeamOutlined />} onClick={() => setManagerPickerModalOpen(true)} className="manager-picker-btn">
                  Select Reporting Managers
                </Button>
                <div className="manager-list-container">
                  {((allFormValues?.reportsNos || []) as string[]).length > 0 ? (
                    <>
                      <div className="manager-tag-list">
                        {((allFormValues?.reportsNos || []) as string[]).map((empNo) => {
                          const manager = apiEmployees?.find((emp: any) => emp.empNo === empNo);
                          const managerName = managerLabelMap[empNo] || manager?.empName || manager?.firstName || empNo;
                          return (
                            <Tag
                              key={empNo}
                              closable
                              className="manager-tag"
                              onClose={(e) => {
                                e.preventDefault();
                                const current = (form.getFieldValue("reportsNos") || []) as string[];
                                form.setFieldValue(
                                  "reportsNos",
                                  current.filter((x) => x !== empNo)
                                );
                              }}
                              title={`${managerName} (${empNo})`}
                            >
                              {managerName}
                            </Tag>
                          );
                        })}
                      </div>
                    </>
                  ) : (
                    <div className="no-managers-text">No managers selected</div>
                  )}
                </div>
              </Form.Item>
            </Col>

            <Col xs={24} md={12}>
              <Form.Item
                name="weekOffDayId"
                label="Week off"
              >
                <Select showSearch optionFilterProp="children"
                  className="week-off-select"
                  placeholder="Select week-off day"
                  allowClear
                >
                  <Option key="placeholder" value="">Select week-off day</Option>
                  {weekOffPatternOptions.map((opt: any) => (
                    <Option key={opt.value} value={opt.value}>{opt.label}</Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>

            <Col xs={24} md={12}>
              <Form.Item name="accommodationId" label="Accommodation">
                <Select
                  placeholder="Select accommodation"
                  allowClear
                  showSearch
                  optionFilterProp="children"
                >
                  {accommodationOptions.map(opt => (
                    <Option key={opt.id} value={opt.id}>{opt.name}</Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
          </Row >
        );

      case 2: // Benefits
        return (
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name={['benefitDetail', 'isPf']} label="Provident Fund" valuePropName="checked">
                <Switch />
              </Form.Item>
            </Col>
            <Form.Item noStyle shouldUpdate={(a, b) => a.benefitDetail?.isPf !== b.benefitDetail?.isPf}>
              {({ getFieldValue }) => getFieldValue(['benefitDetail', 'isPf']) ? (
                <>
                  <Col span={12}>
                    <Form.Item name={['benefitDetail', 'pfEffectiveFrom']} label="PF applies from"
                      extra="Leave empty if PF applies from the start">
                      <DatePicker className="input-number-full" format="DD MMM YYYY" />
                    </Form.Item>
                  </Col>
                  <Col span={12}>
                    <Form.Item name={['benefitDetail', 'pfEffectiveTo']} label="PF applies until"
                      extra="Leave empty if there is no end">
                      <DatePicker className="input-number-full" format="DD MMM YYYY" />
                    </Form.Item>
                  </Col>
                </>
              ) : null}
            </Form.Item>
            <Col span={12}>
              <Form.Item
                name={['benefitDetail', 'pfNo']}
                label="PF Number"
                normalize={(value) => value ? value.replace(/[^0-9]/g, '') : value}
              >
                <Input placeholder="PF Number" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name={['benefitDetail', 'uanNo']}
                label="UAN Number"
                normalize={(value) => value ? value.replace(/[^0-9]/g, '') : value}
              >
                <Input placeholder="UAN Number" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name={['benefitDetail', 'volPfPct']} label="Voluntary PF %">
                <InputNumber className="input-number-full" placeholder="e.g., 5" min={0} max={100} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name={['benefitDetail', 'isEsi']} label="Employee State Insurance" valuePropName="checked">
                <Switch />
              </Form.Item>
            </Col>
            <Form.Item noStyle shouldUpdate={(a, b) => a.benefitDetail?.isEsi !== b.benefitDetail?.isEsi}>
              {({ getFieldValue }) => getFieldValue(['benefitDetail', 'isEsi']) ? (
                <>
                  <Col span={12}>
                    <Form.Item name={['benefitDetail', 'esiEffectiveFrom']} label="ESI applies from"
                      extra="Leave empty if ESI applies from the start">
                      <DatePicker className="input-number-full" format="DD MMM YYYY" />
                    </Form.Item>
                  </Col>
                  <Col span={12}>
                    <Form.Item name={['benefitDetail', 'esiEffectiveTo']} label="ESI applies until"
                      extra="Leave empty if there is no end">
                      <DatePicker className="input-number-full" format="DD MMM YYYY" />
                    </Form.Item>
                  </Col>
                </>
              ) : null}
            </Form.Item>
            <Col span={12}>
              <Form.Item
                name={['benefitDetail', 'esiNo']}
                label="ESI Number"
                normalize={(value) => value ? value.replace(/[^0-9]/g, '') : value}
              >
                <Input placeholder="ESI Number" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name={['benefitDetail', 'uhIdNo']}
                label="UH ID Number"
              >
                <Input placeholder="UH ID Number" />
              </Form.Item>
            </Col>
          </Row>
        );

      case 7: // Education (Multiple records)
        return (
          <Form.List name="education">
            {(fields, { add, remove }) => (
              <>
                {fields.map(({ key, name, ...restField }) => (
                  <div key={key} className="premium-list-item">
                    <Button
                      type="text"
                      danger
                      className="item-delete-btn"
                      icon={<DeleteOutlined />}
                      onClick={() => remove(name)}
                    />
                    <Row gutter={16}>
                      <Col span={12}>
                        <Form.Item {...restField} name={[name, 'qualification']} label="Qualification" rules={[{ required: true }]}>
                          <Select optionFilterProp="children"
                            placeholder="Select qualification"
                            showSearch
                            allowClear
                            loading={apiLoading}

                            onSearch={handleQualificationSearch}
                            notFoundContent={
                              searchLoading ? <Spin size="small" /> : (
                                <div className="not-found-container">
                                  <div className="not-found-text">No qualification found</div>
                                  <Button
                                    type="primary"
                                    size="small"
                                    icon={<PlusOutlined />}
                                    onClick={() => {
                                      setNewLookupValue(qualificationSearch);
                                      setActiveLookupCategory("QUAL");
                                      setActiveListIndex(name);
                                      setIsAddLookupModalOpen(true);
                                    }}
                                  >
                                    Add "{qualificationSearch}"
                                  </Button>
                                </div>
                              )
                            }
                          >
                            {qualificationOptions.map((q: any) => (
                              <Option key={q.id} value={q.id}>
                                {q.name}
                              </Option>
                            ))}
                          </Select>
                        </Form.Item>
                      </Col>
                      <Col span={12}>
                        <Form.Item {...restField} name={[name, 'universityBoard']} label="University/Board">
                          <Select optionFilterProp="children"
                            placeholder="Select university/board"
                            showSearch
                            allowClear

                            onSearch={handleUniversitySearch}
                            notFoundContent={
                              searchLoading ? <Spin size="small" /> : (
                                <div className="not-found-container">
                                  <div className="not-found-text">No university found</div>
                                  <Button
                                    type="primary"
                                    size="small"
                                    icon={<PlusOutlined />}
                                    onClick={() => {
                                      setNewLookupValue(universitySearch);
                                      setActiveLookupCategory("UNIVERSITY");
                                      setActiveListIndex(name);
                                      setIsAddLookupModalOpen(true);
                                    }}
                                  >
                                    Add "{universitySearch}"
                                  </Button>
                                </div>
                              )
                            }
                            onChange={() => {
                              // Reset institution when university changes
                              const currentValues = form.getFieldsValue();
                              const education = [...(currentValues.education || [])];
                              if (education[name]) {
                                education[name].institution = undefined as any;
                                form.setFieldValue('education', education);
                              }
                            }}
                          >
                            {filteredUniversities.map((univ, idx) => {
                              const id = (univ as any).id ?? `univ-${idx}`;
                              return (
                                <Option key={id} value={id}>
                                  {(univ as any).name}
                                </Option>
                              );
                            })}
                          </Select>
                        </Form.Item>
                      </Col>
                      <Col span={12}>
                        <Form.Item
                          noStyle
                          shouldUpdate={(prevValues, currentValues) => {
                            const prevEdu = prevValues.education?.[name];
                            const currEdu = currentValues.education?.[name];
                            return prevEdu?.universityBoard !== currEdu?.universityBoard;
                          }}
                        >
                          {({ getFieldValue }) => {
                            const universityId = getFieldValue(['education', name, 'universityBoard']);
                            const filteredInstitutionsList = getFilteredInstitutions(universityId);

                            return (
                              <Form.Item
                                {...restField}
                                name={[name, 'institution']}
                                label="Institution"
                              >
                                <Select optionFilterProp="children"
                                  placeholder={universityId ? "Select institution" : "Select University first"}
                                  showSearch
                                  allowClear
                                  disabled={!universityId}

                                  onSearch={handleInstitutionSearch}
                                  notFoundContent={
                                    searchLoading ? <Spin size="small" /> : (
                                      <div className="not-found-container">
                                        <div className="not-found-text">
                                          {!universityId ? "Please select a University first" : "No institution found"}
                                        </div>
                                        {universityId && (
                                          <Button
                                            type="primary"
                                            size="small"
                                            icon={<PlusOutlined />}
                                            onClick={() => {
                                              setNewLookupValue(institutionSearch);
                                              setActiveLookupCategory("INSTITUTION");
                                              setActiveListIndex(name);
                                              setEduParentId(universityId);
                                              setIsAddLookupModalOpen(true);
                                            }}
                                          >
                                            Add "{institutionSearch}"
                                          </Button>
                                        )}
                                      </div>
                                    )
                                  }
                                >
                                  {filteredInstitutionsList.map((inst, idx) => {
                                    const id = (inst as any).id ?? `inst-${idx}`;
                                    return (
                                      <Option key={id} value={id}>
                                        {(inst as any).name}
                                      </Option>
                                    );
                                  })}
                                </Select>
                              </Form.Item>
                            );
                          }}
                        </Form.Item>
                      </Col>
                      <Col span={12}>
                        <Form.Item {...restField} name={[name, 'department']} label="Department/Specialization">
                          <Select optionFilterProp="children"
                            placeholder="Select department"
                            showSearch
                            allowClear
                            loading={apiLoading || searchLoading}

                            onSearch={handleEduDepartmentSearch}
                            notFoundContent={
                              searchLoading ? <Spin size="small" /> : (
                                <div className="not-found-container">
                                  <div className="not-found-text">No department found</div>
                                  <Button
                                    type="primary"
                                    size="small"
                                    icon={<PlusOutlined />}
                                    onClick={() => {
                                      setNewLookupValue(eduDepartmentSearch);
                                      setActiveLookupCategory("EDU_DEPT");
                                      setActiveListIndex(name);
                                      setIsAddLookupModalOpen(true);
                                    }}
                                  >
                                    Add "{eduDepartmentSearch}"
                                  </Button>
                                </div>
                              )
                            }
                          >
                            {filteredEduDepartments.map((d: any) => (
                              <Option key={d.id} value={d.id}>
                                {d.name}
                              </Option>
                            ))}
                          </Select>
                        </Form.Item>
                      </Col>
                      <Col span={12}>
                        <Form.Item {...restField} name={[name, 'yearOfPass']} label="Year of Passing">
                          <InputNumber className="input-number-full" placeholder="e.g., 2020" min={1950} max={2030} />
                        </Form.Item>
                      </Col>
                      <Col span={12}>
                        <Form.Item {...restField} name={[name, 'score']} label="Rank/Score">
                          <Input placeholder="e.g., First Class, A+, 85%" />
                        </Form.Item>
                      </Col>
                    </Row>
                  </div>
                ))}
                <Form.Item>
                  <Button type="dashed" onClick={() => add()} block icon={<PlusOutlined />}>
                    Add Education
                  </Button>
                </Form.Item>
              </>
            )}
          </Form.List>
        );

      case 8: // Experience (Multiple records)
        return (
          <Form.List name="experience">
            {(fields, { add, remove }) => (
              <>
                {fields.map(({ key, name, ...restField }) => (
                  <div key={key} className="premium-list-item">
                    <Button
                      type="text"
                      danger
                      className="item-delete-btn"
                      icon={<DeleteOutlined />}
                      onClick={() => remove(name)}
                    />
                    <Row gutter={16}>
                      <Col span={12}>
                        <Form.Item {...restField} name={[name, 'designation']} label="Designation" rules={[{ required: true }]}>
                          <Select optionFilterProp="children"
                            placeholder="Select designation"
                            showSearch
                            allowClear
                            loading={apiLoading}

                            onSearch={handleDesignationSearch}
                            notFoundContent={
                              searchLoading ? <Spin size="small" /> : (
                                <div className="not-found-container">
                                  <div className="not-found-text">No designation found</div>
                                  <Button
                                    type="primary"
                                    size="small"
                                    icon={<PlusOutlined />}
                                    onClick={() => {
                                      setNewLookupValue(designationSearch);
                                      setActiveLookupCategory("DESG");
                                      setActiveListIndex(name);
                                      setIsAddLookupModalOpen(true);
                                    }}
                                  >
                                    Add "{designationSearch}"
                                  </Button>
                                </div>
                              )
                            }
                          >
                            {apiDesignations.map((desig: any) => (
                              <Option key={desig.id} value={desig.id}>
                                {desig.name}
                              </Option>
                            ))}
                          </Select>
                        </Form.Item>
                      </Col>
                      <Col span={12}>
                        <Form.Item {...restField} name={[name, 'company']} label="Previous Employer/Company" rules={[]}>
                          <Select optionFilterProp="children"
                            placeholder="Select previous employer/company (optional)"
                            showSearch
                            allowClear
                            loading={apiLoading || searchLoading}

                            onSearch={handleCompanySearch}
                            notFoundContent={
                              searchLoading ? <Spin size="small" /> : (
                                <div className="not-found-container">
                                  <div className="not-found-text">No company found</div>
                                  <Button
                                    type="primary"
                                    size="small"
                                    icon={<PlusOutlined />}
                                    onClick={() => {
                                      setNewLookupValue(companySearch);
                                      setActiveLookupCategory("COMPANY");
                                      setActiveListIndex(name);
                                      setIsAddLookupModalOpen(true);
                                    }}
                                  >
                                    Add "{companySearch}"
                                  </Button>
                                </div>
                              )
                            }
                          >
                            {filteredCompanies.map((c: any) => (
                              <Option key={c.id} value={c.id}>
                                {c.name}
                              </Option>
                            ))}
                          </Select>
                        </Form.Item>
                      </Col>
                      <Col span={24}>
                        <Form.Item {...restField} name={[name, 'responsibility']} label="Responsibilities">
                          <TextArea rows={3} placeholder="Describe job responsibilities" />
                        </Form.Item>
                      </Col>
                      <Col span={12}>
                        <Form.Item
                          {...restField}
                          name={[name, 'period']}
                          label="Period (Years)"
                          rules={[
                            { required: true, message: "Please enter period" },
                            {
                              pattern: /^[0-9]+(\.[0-9]{1,2})?$/,
                              message: "Enter valid period (e.g. 2.5 years)"
                            }
                          ]}
                        >
                          <Input placeholder="0.0" type="number" step="0.1" min="0" />
                        </Form.Item>
                      </Col>
                      <Col span={12}>
                        <Form.Item {...restField} name={[name, 'salary']} label="Salary">
                          <InputNumber className="input-number-full" placeholder="e.g., 50000" min={0} />
                        </Form.Item>
                      </Col>
                      <Col span={24}>
                        <Form.Item {...restField} name={[name, 'specialitySkill']} label="Special Skills">
                          <Select optionFilterProp="children"
                            placeholder="Select common skills (optional)"
                            showSearch
                            allowClear
                            loading={apiLoading || searchLoading}

                            onSearch={handleSkillSearch}
                            mode="tags"
                            notFoundContent={
                              searchLoading ? <Spin size="small" /> : (
                                <div className="not-found-container">
                                  <div className="not-found-text">No skill found</div>
                                  <Button
                                    type="primary"
                                    size="small"
                                    icon={<PlusOutlined />}
                                    onClick={() => {
                                      setNewLookupValue(skillSearch);
                                      setActiveLookupCategory("SKILL");
                                      setActiveListIndex(name);
                                      setIsAddLookupModalOpen(true);
                                    }}
                                  >
                                    Add "{skillSearch}"
                                  </Button>
                                </div>
                              )
                            }
                          >
                            {filteredSkills.map((skill: any) => (
                              <Option key={skill.id} value={skill.name}>
                                {skill.name}
                              </Option>
                            ))}
                          </Select>
                        </Form.Item>
                      </Col>
                    </Row>
                  </div>
                ))}
                <Form.Item>
                  <Button type="dashed" onClick={() => add()} block icon={<PlusOutlined />}>
                    Add Experience
                  </Button>
                </Form.Item>
              </>
            )}
          </Form.List>
        );


      case 3: // Contact Information
        return (
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="mobileNo"
                label="Mobile Number"
                validateFirst
                validateTrigger={["onBlur"]}
                rules={[
                  { required: true, message: "Mobile number is required" },
                  { pattern: /^[6-9][0-9]{9}$/, message: "Must be a valid 10-digit Indian mobile starting with 6-9" },
                  {
                    validator: async (_, value) => {
                      if (!value) return Promise.resolve();
                      // Skip uniqueness check if format is invalid
                      if (!/^[6-9][0-9]{9}$/.test(value)) return Promise.resolve();
                      try {
                        const res = await superAdmin.checkUniqueness({ mobile: value });
                        if (res && res.data && res.data.mobileExists) {
                          return Promise.reject(new Error("This mobile number is already registered to another employee"));
                        }
                        return Promise.resolve();
                      } catch (error) {
                        return Promise.resolve();
                      }
                    }
                  }
                ]}
              >
                <Input
                  placeholder="Enter mobile number"
                  maxLength={10}
                  onKeyPress={(e) => {
                    if (!/[0-9]/.test(e.key)) {
                      e.preventDefault();
                    }
                  }}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="resMobileNo" label="Residence Mobile">
                <Input
                  placeholder="Enter residence mobile (optional)"
                  maxLength={10}
                  onKeyPress={(e) => {
                    if (!/[0-9]/.test(e.key)) {
                      e.preventDefault();
                    }
                  }}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="emailId"
                label="Email"
                validateFirst
                validateTrigger={["onBlur"]}
                dependencies={['isUser']}
                rules={[
                  ({ getFieldValue }) => ({
                    required: !!getFieldValue('isUser'),
                    message: 'Email is required when login access is enabled'
                  }),
                  {
                    type: 'email',
                    transform: (value) => value ? value.trim() : value,
                    message: 'Please enter a valid email address'
                  }
                ]}
              >
                <Input placeholder="Enter email address" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="resEmailId" label="Residence Email">
                <Input placeholder="Enter residence email (optional)" />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Title level={5} className="section-title">Current Address</Title>
              <Form.Item name="address" label="Street Name / House No" rules={[{ required: true }]} normalize={toProperCase}>
                <TextArea rows={2} placeholder="Enter street name / house no" />
              </Form.Item>
            </Col>

            <Col span={6}>
              <Form.Item name="nation" label="Country" rules={[{ required: true, message: 'Please select a country' }]}>
                <Select optionFilterProp="children"
                  showSearch
                  placeholder="Select country"
                  onChange={handleCurrentCountryChange}
                  filterOption={(i, o) => (o?.children as unknown as string).toLowerCase().includes(i.toLowerCase())}
                  onSearch={setGeoCountrySearch}
                  notFoundContent={
                    geoCountrySearch.trim() ? (
                      <div className="not-found-container">
                        <div className="not-found-text">No country found</div>
                        <Button
                          type="primary"
                          size="small"
                          icon={<PlusOutlined />}
                          onClick={() => {
                            setAddressTypeForCountry('current');
                            setCountrySearchForModal(geoCountrySearch);
                            setIsAddCountryModalOpen(true);
                          }}
                        >
                          Add "{geoCountrySearch}"
                        </Button>
                      </div>
                    ) : null
                  }
                >
                  {geoCountries.map((country) => (
                    <Option key={country.id} value={country.id}>
                      {country.name}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            <Col span={6}>
              <Form.Item name="contactState" label="State" rules={[{ required: true, message: 'Please select a state' }]}>
                <Select optionFilterProp="children"
                  showSearch
                  placeholder={currentCountryId ? "Select or search state" : "Select Country first"}
                  onChange={handleCurrentStateChange}
                  disabled={!currentCountryId}
                  loading={currentLoadingStates}
                  filterOption={(input, option) =>
                    (option?.children as unknown as string)?.toLowerCase().includes(input.toLowerCase())
                  }
                  notFoundContent={
                    currentLoadingStates ? (
                      <div className="not-found-container">
                        <Spin size="small" /> Loading states...
                      </div>
                    ) : (
                      <div className="not-found-container">No states available</div>
                    )
                  }
                >
                  {filteredCurrentStates.map((state) => (
                    <Option key={state.id} value={state.id}>
                      {state.name}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            <Col span={6}>
              <Form.Item name="district" label="District">
                <Select optionFilterProp="children"
                  showSearch
                  onSearch={(val) => setGeoDistrictSearch(val)}
                  placeholder={currentStateId ? "Select or search district" : "Select State first"}
                  loading={currentLoadingDistricts}
                  disabled={!currentStateId}
                  filterOption={(input, option) =>
                    (option?.children as unknown as string)?.toLowerCase().includes(input.toLowerCase())
                  }
                  dropdownRender={(menu) => (
                    <>
                      {menu}
                      {!currentLoadingDistricts &&
                        geoDistrictSearch.trim() &&
                        filteredCurrentDistricts.filter(d => d.name.toLowerCase() === geoDistrictSearch.trim().toLowerCase()).length === 0 ? (
                        <>
                          <Divider style={{ margin: '8px 0' }} />
                          <div style={{ padding: '0 8px 4px' }}>
                            <Button
                              type="text"
                              icon={<PlusOutlined />}
                              onClick={() => {
                                setAddressTypeForCountry('current');
                                setSelectedStateIdForDistrict(Number(currentStateId));
                                setDistrictSearchForModal(geoDistrictSearch);
                                setIsAddDistrictModalOpen(true);
                              }}
                              style={{ width: '100%', textAlign: 'left', color: '#1890ff' }}
                            >
                              Add "{geoDistrictSearch}"
                            </Button>
                          </div>
                        </>
                      ) : null}
                    </>
                  )}
                  notFoundContent={
                    currentLoadingDistricts ? (
                      <div className="not-found-container">
                        <Spin size="small" /> Loading districts...
                      </div>
                    ) : geoDistrictSearch.trim() ? (
                      <div className="not-found-container">
                        <div className="not-found-text">No district found</div>
                        <Button
                          type="primary"
                          size="small"
                          icon={<PlusOutlined />}
                          onClick={() => {
                            setAddressTypeForCountry('current');
                            setSelectedStateIdForDistrict(Number(currentStateId));
                            setDistrictSearchForModal(geoDistrictSearch);
                            setIsAddDistrictModalOpen(true);
                          }}
                        >
                          Add "{geoDistrictSearch}"
                        </Button>
                      </div>
                    ) : (
                      <div className="not-found-container">No districts available</div>
                    )
                  }
                >
                  {filteredCurrentDistricts.map((dist) => (
                    <Option key={dist.id} value={dist.id}>
                      {dist.name}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            <Col span={6}>
              <Form.Item
                name="townPostal"
                label="Pincode"
                rules={[
                  { pattern: /^[0-9]{6}$/, message: "Pincode must be exactly 6 digits" }
                ]}
              >
                <Input placeholder="e.g., 400001" maxLength={6} />
              </Form.Item>
            </Col>

            <Col span={24}>
              <Form.Item name="permanentSameAsCurrent" valuePropName="checked" className="permanent-same-checkbox">
                <Checkbox>
                  Permanent Address is same as Current
                </Checkbox>
              </Form.Item>
            </Col>

            <Form.Item noStyle shouldUpdate={(prev, curr) => prev.permanentSameAsCurrent !== curr.permanentSameAsCurrent}>
              {() => !form.getFieldValue('permanentSameAsCurrent') && (
                <Col span={24}>
                  <Divider />
                  <Title level={5} className="section-title">Permanent Address</Title>
                  <Form.Item
                    name="permanentAddress"
                    label="Street Name / House No"
                    required
                    rules={[{
                      validator: (_, value) => {
                        if (form.getFieldValue('permanentSameAsCurrent') || value) return Promise.resolve();
                        return Promise.reject(new Error("Permanent address is required"));
                      }
                    }]}
                    normalize={toProperCase}
                  >
                    <TextArea rows={2} placeholder="Enter street name / house no" />
                  </Form.Item>
                  <Row gutter={[24, 0]}>
                    <Col span={6}>
                      <Form.Item
                        name="permanentNation"
                        label="Country"
                        required
                        rules={[{
                          validator: (_, value) => {
                            if (form.getFieldValue('permanentSameAsCurrent') || value) return Promise.resolve();
                            return Promise.reject(new Error("Please select a permanent country"));
                          }
                        }]}
                      >
                        <Select optionFilterProp="children"
                          showSearch
                          placeholder="Select country"
                          onChange={handlePermanentCountryChange}
                          filterOption={(i, o) => (o?.children as unknown as string).toLowerCase().includes(i.toLowerCase())}
                          onSearch={setGeoPermanentCountrySearch}
                          notFoundContent={
                            geoPermanentCountrySearch.trim() ? (
                              <div className="not-found-container">
                                <div className="not-found-text">No country found</div>
                                <Button
                                  type="primary"
                                  size="small"
                                  icon={<PlusOutlined />}
                                  onClick={() => {
                                    setAddressTypeForCountry('permanent');
                                    setCountrySearchForModal(geoPermanentCountrySearch);
                                    setIsAddCountryModalOpen(true);
                                  }}
                                >
                                  Add "{geoPermanentCountrySearch}"
                                </Button>
                              </div>
                            ) : null
                          }
                        >
                          {geoCountries.map((country) => (
                            <Option key={country.id} value={country.id}>
                              {country.name}
                            </Option>
                          ))}
                        </Select>
                      </Form.Item>
                    </Col>
                    <Col span={6}>
                      <Form.Item
                        name="permanentState"
                        label="State"
                        required
                        rules={[{
                          validator: (_, value) => {
                            if (form.getFieldValue('permanentSameAsCurrent') || value) return Promise.resolve();
                            return Promise.reject(new Error("Please select a permanent state"));
                          }
                        }]}
                      >
                        <Select optionFilterProp="children"
                          showSearch
                          placeholder={permanentCountryId ? "Select or search state" : "Select Country first"}
                          onChange={handlePermanentStateChange}
                          disabled={!permanentCountryId}
                          loading={permanentLoadingStates}
                          filterOption={(input, option) =>
                            (option?.children as unknown as string)?.toLowerCase().includes(input.toLowerCase())
                          }
                          notFoundContent={
                            permanentLoadingStates ? (
                              <div className="not-found-container">
                                <Spin size="small" /> Loading states...
                              </div>
                            ) : (
                              <div className="not-found-container">No states available</div>
                            )
                          }
                        >
                          {filteredPermanentStates.map((state) => (
                            <Option key={state.id} value={state.id}>
                              {state.name}
                            </Option>
                          ))}
                        </Select>
                      </Form.Item>
                    </Col>
                    <Col span={6}>
                      <Form.Item name="permanentDistrict" label="District">
                        <Select optionFilterProp="children"
                          showSearch
                          onSearch={(val) => setGeoDistrictSearch(val)}
                          placeholder={permanentStateId ? "Select or search district" : "Select State first"}
                          loading={permanentLoadingDistricts}
                          disabled={!permanentStateId}
                          filterOption={(input, option) =>
                            (option?.children as unknown as string)?.toLowerCase().includes(input.toLowerCase())
                          }
                          dropdownRender={(menu) => (
                            <>
                              {menu}
                              {!permanentLoadingDistricts &&
                                geoDistrictSearch.trim() &&
                                filteredPermanentDistricts.filter(d => d.name.toLowerCase() === geoDistrictSearch.trim().toLowerCase()).length === 0 ? (
                                <>
                                  <Divider style={{ margin: '8px 0' }} />
                                  <div style={{ padding: '0 8px 4px' }}>
                                    <Button
                                      type="text"
                                      icon={<PlusOutlined />}
                                      onClick={() => {
                                        setAddressTypeForCountry('permanent');
                                        setSelectedStateIdForDistrict(Number(permanentStateId));
                                        setDistrictSearchForModal(geoDistrictSearch);
                                        setIsAddDistrictModalOpen(true);
                                      }}
                                      style={{ width: '100%', textAlign: 'left', color: '#1890ff' }}
                                    >
                                      Add "{geoDistrictSearch}"
                                    </Button>
                                  </div>
                                </>
                              ) : null}
                            </>
                          )}
                          notFoundContent={
                            permanentLoadingDistricts ? (
                              <div className="not-found-container">
                                <Spin size="small" /> Loading districts...
                              </div>
                            ) : geoDistrictSearch.trim() ? (
                              <div className="not-found-container">
                                <div className="not-found-text">No district found</div>
                                <Button
                                  type="primary"
                                  size="small"
                                  icon={<PlusOutlined />}
                                  onClick={() => {
                                    setAddressTypeForCountry('permanent');
                                    setSelectedStateIdForDistrict(Number(permanentStateId));
                                    setDistrictSearchForModal(geoDistrictSearch);
                                    setIsAddDistrictModalOpen(true);
                                  }}
                                >
                                  Add "{geoDistrictSearch}"
                                </Button>
                              </div>
                            ) : (
                              <div className="not-found-container">No districts available</div>
                            )
                          }
                        >
                          {filteredPermanentDistricts.map((dist) => (
                            <Option key={dist.id} value={dist.id}>
                              {dist.name}
                            </Option>
                          ))}
                        </Select>
                      </Form.Item>
                    </Col>
                    <Col span={6}>
                      <Form.Item
                        name="permanentTownPostal"
                        label="Pincode"
                        rules={[
                          {
                            validator: (_, value) => {
                              if (!value) return Promise.resolve();
                              return /^[0-9]{6}$/.test(value)
                                ? Promise.resolve()
                                : Promise.reject(new Error("Pincode must be exactly 6 digits"));
                            }
                          }
                        ]}
                      >
                        <Input placeholder="e.g., 400001" maxLength={6} />
                      </Form.Item>
                    </Col>
                  </Row>
                </Col>
              )}
            </Form.Item>
          </Row>
        );

      case 5: // ID Proof (Multiple records)
        return (
          <Form.List name="idProof">
            {(fields, { add, remove }) => (
              <>
                {fields.map(({ key, name, ...restField }) => (
                  <div key={key} className="premium-list-item">
                    <Button
                      type="text"
                      danger
                      className="item-delete-btn"
                      icon={<DeleteOutlined />}
                      onClick={() => remove(name)}
                    />
                    <Row gutter={16}>
                      <Col span={12}>
                        <Form.Item {...restField} name={[name, 'kycType']} label="KYC Type" rules={[{ required: true }]}>
                          <Select optionFilterProp="children"
                            placeholder="Select KYC type"
                            showSearch
                            allowClear
                            loading={apiLoading || searchLoading}

                            onSearch={handleKycSearch}
                            notFoundContent={
                              searchLoading ? <Spin size="small" /> : (
                                <div className="not-found-container">
                                  <div className="not-found-text">No KYC type found</div>
                                  <Button
                                    type="primary"
                                    size="small"
                                    icon={<PlusOutlined />}
                                    onClick={() => {
                                      setNewLookupValue(kycSearch);
                                      setActiveLookupCategory("KYC_TYPE");
                                      setActiveListIndex(name);
                                      setIsAddLookupModalOpen(true);
                                    }}
                                  >
                                    Add "{kycSearch}"
                                  </Button>
                                </div>
                              )
                            }
                          >
                            {filteredKycOptions.map((kycType: any) => (
                              <Option key={kycType.id} value={kycType.id}>
                                {kycType.name}
                              </Option>
                            ))}
                          </Select>
                        </Form.Item>
                      </Col>
                      <Col span={12}>
                        <Form.Item {...restField} name={[name, 'nameOnKYC']} label="Name on KYC" rules={[{ required: true }]} normalize={toProperCase}>
                          <Input placeholder="Name as per document" />
                        </Form.Item>
                      </Col>
                      <Col span={12}>
                        <Form.Item {...restField} name={[name, 'kycNo']} label="KYC Number" rules={[{ required: true }]}>
                          <Input placeholder="Document number" />
                        </Form.Item>
                      </Col>
                      <Col span={12}>
                        <Form.Item
                          noStyle
                          shouldUpdate={(prevValues, currentValues) =>
                            prevValues.idProof?.[name]?.kycType !== currentValues.idProof?.[name]?.kycType
                          }
                        >
                          {({ getFieldValue }) => {
                            const kycTypeId = getFieldValue(['idProof', name, 'kycType']);
                            const kycTypeObj = kycOptions.find((k: any) => k.id === kycTypeId);
                            const kycTypeName = kycTypeObj?.name?.toLowerCase() || '';
                            const requiresExpiry = kycTypeName.includes('passport') || kycTypeName.includes('driving');

                            return requiresExpiry ? (
                              <Form.Item {...restField} name={[name, 'expiryDate']} label="Expiry Date">
                                <DatePicker className="date-picker-full" placeholder="Select expiry date" />
                              </Form.Item>
                            ) : null;
                          }}
                        </Form.Item>
                      </Col>

                      {/* Document Photo Uploads */}
                      <Col span={12}>
                        <Form.Item {...restField} name={[name, 'documentPhoto']} label="Front Side (Optional)">
                          <Upload
                            name="documentPhoto"
                            listType="picture-card"
                            maxCount={1}
                            accept={IMAGE_PDF_ACCEPT}
                            beforeUpload={(file) => handleIdProofPhotoUpload(file, name, 'front')}
                            onChange={(info) => handleIdProofPhotoChange(info, name, 'front')}
                            onRemove={() => handleIdProofPhotoRemove(name, 'front')}
                            showUploadList={false}
                          >
                            {!idProofPhotos[name]?.front ? (
                              <div>
                                <PlusOutlined />
                                <div className="upload-label-text">Front</div>
                                <div style={{ fontSize: '10px', color: '#888', marginTop: 4 }}>JPG, PNG, WEBP, PDF</div>
                              </div>
                            ) : (
                              <div className="id-proof-photo-container">
                                {idProofPhotos[name]?.front?.file?.type === 'application/pdf' ? (
                                  <div style={{ textAlign: 'center', color: '#ff4d4f' }}>
                                    <FilePdfOutlined style={{ fontSize: '32px' }} />
                                    <div style={{ fontSize: '11px', marginTop: '4px', color: '#595959', maxWidth: '80px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                      {idProofPhotos[name]?.front?.file?.name}
                                    </div>
                                  </div>
                                ) : (
                                  <img
                                    src={idProofPhotos[name]?.front?.preview}
                                    alt="Front Side"
                                    className="id-proof-photo-preview"
                                  />
                                )}
                                <Button
                                  type="text"
                                  danger
                                  icon={<MinusCircleOutlined />}
                                  onClick={() => handleIdProofPhotoRemove(name, 'front')}
                                  className="id-proof-photo-remove-button"
                                />
                                <ViewFileButton
                                  file={idProofPhotos[name]?.front?.file}
                                  src={idProofPhotos[name]?.front?.preview}
                                  name={idProofPhotos[name]?.front?.file?.name}
                                  style={{ position: 'absolute', bottom: 4, right: 4, background: 'rgba(255,255,255,0.8)', borderRadius: '50%' }}
                                />
                              </div>
                            )}
                          </Upload>
                        </Form.Item>
                      </Col>

                      <Col span={12}>
                        <Form.Item {...restField} name={[name, 'documentPhotoBack']} label="Back Side (Optional)">
                          <Upload
                            name="documentPhotoBack"
                            listType="picture-card"
                            maxCount={1}
                            accept={IMAGE_PDF_ACCEPT}
                            beforeUpload={(file) => handleIdProofPhotoUpload(file, name, 'back')}
                            onChange={(info) => handleIdProofPhotoChange(info, name, 'back')}
                            onRemove={() => handleIdProofPhotoRemove(name, 'back')}
                            showUploadList={false}
                          >
                            {!idProofPhotos[name]?.back ? (
                              <div>
                                <PlusOutlined />
                                <div className="upload-label-text">Back</div>
                                <div style={{ fontSize: '10px', color: '#888', marginTop: 4 }}>JPG, PNG, WEBP, PDF</div>
                              </div>
                            ) : (
                              <div className="id-proof-photo-container">
                                {idProofPhotos[name]?.back?.file?.type === 'application/pdf' ? (
                                  <div style={{ textAlign: 'center', color: '#ff4d4f' }}>
                                    <FilePdfOutlined style={{ fontSize: '32px' }} />
                                    <div style={{ fontSize: '11px', marginTop: '4px', color: '#595959', maxWidth: '80px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                      {idProofPhotos[name]?.back?.file?.name}
                                    </div>
                                  </div>
                                ) : (
                                  <img
                                    src={idProofPhotos[name]?.back?.preview}
                                    alt="Back Side"
                                    className="id-proof-photo-preview"
                                  />
                                )}
                                <Button
                                  type="text"
                                  danger
                                  icon={<MinusCircleOutlined />}
                                  onClick={() => handleIdProofPhotoRemove(name, 'back')}
                                  className="id-proof-photo-remove-button"
                                />
                                <ViewFileButton
                                  file={idProofPhotos[name]?.back?.file}
                                  src={idProofPhotos[name]?.back?.preview}
                                  name={idProofPhotos[name]?.back?.file?.name}
                                  style={{ position: 'absolute', bottom: 4, right: 4, background: 'rgba(255,255,255,0.8)', borderRadius: '50%' }}
                                />
                              </div>
                            )}
                          </Upload>
                        </Form.Item>
                      </Col>

                    </Row>
                  </div>
                ))}
                <Form.Item>
                  <Button type="dashed" onClick={() => add()} block icon={<PlusOutlined />}>
                    Add ID Proof
                  </Button>
                </Form.Item>
              </>
            )}
          </Form.List>
        );

      case 4: // Bank Account (Multiple records)
        return (
          <Form.List name="bankAccount">
            {(fields, { add, remove }) => (
              <>
                {fields.map(({ key, name, ...restField }) => (
                  <div key={key} className="premium-list-item">
                    <Button
                      type="text"
                      danger
                      className="item-delete-btn"
                      icon={<DeleteOutlined />}
                      onClick={() => remove(name)}
                    />
                    <Row gutter={16}>
                      <Col span={12}>
                        <Form.Item {...restField} name={[name, 'bankName']} label="Bank Name" rules={[{ required: true, message: 'Please select a bank' }]}>
                          <Select showSearch optionFilterProp="children"
                            placeholder="Select bank"
                            onChange={(value) => handleBankNameSelect(value as string, name)}
                            onSearch={setBankSearch}
                            loading={apiLoading}
                            allowClear
                            notFoundContent={
                              bankSearch.trim() ? (
                                <div className="not-found-container">
                                  <div className="not-found-text">No bank found</div>
                                  <Button
                                    type="primary"
                                    size="small"
                                    icon={<PlusOutlined />}
                                    onClick={() => {
                                      setActiveFieldIndexForBank(name);
                                      setBankSearchForModal(bankSearch); // Capture the search value for modal
                                      setIsAddBankModalOpen(true);
                                    }}
                                  >
                                    Add "{bankSearch}"
                                  </Button>
                                </div>
                              ) : (
                                <div className="not-found-container">No bank found</div>
                              )
                            }
                          >
                            {uniqueBankNames.map((bankName) => (
                              <Option key={bankName} value={bankName}>
                                {bankName}
                              </Option>
                            ))}
                          </Select>
                        </Form.Item>
                      </Col>
                      <Col span={12}>
                        <Form.Item {...restField} name={[name, 'bankRegistryId']} label="IFSC Code / Branch" rules={[{ required: true, message: 'Please select branch' }]}>
                          <Select showSearch
                            optionFilterProp="label"
                            filterOption={(input, option) =>
                              String(option?.label ?? '').toLowerCase().includes(input.trim().toLowerCase())
                            }
                            placeholder="Select IFSC / Branch"
                            onChange={(value) => handleBranchSelect(value as number, name)}
                            onSearch={(term) => handleBranchSearch(term, name)}
                            loading={apiLoading}
                            allowClear
                            disabled={!selectedBankByField[name]}
                            notFoundContent={
                              !selectedBankByField[name] ? (
                                <div className="not-found-container">Please select a bank first</div>
                              ) : branchSearch.trim() ? (
                                <div className="not-found-container">
                                  <div className="not-found-text">No branch found</div>
                                  <Button
                                    type="primary"
                                    size="small"
                                    icon={<PlusOutlined />}
                                    onClick={() => {
                                      setActiveFieldIndexForBank(name);
                                      setBranchSearchForModal(branchSearch); // Capture the search value for modal
                                      setIsAddBranchModalOpen(true);
                                    }}
                                  >
                                    Add "{branchSearch}"
                                  </Button>
                                </div>
                              ) : (
                                <div className="not-found-container">No branch found</div>
                              )
                            }
                          >
                            {(branchesByBank[selectedBankByField[name]] || []).map((bank) => (
                              <Option key={bank.id} value={bank.id} label={`(${bank.ifscCode}) ${bank.branchName}`}>
                                ({bank.ifscCode}) {bank.branchName}
                              </Option>
                            ))}
                          </Select>
                        </Form.Item>
                      </Col>
                      {/* Hidden fields to store branch name and IFSC code */}
                      <Form.Item {...restField} name={[name, 'branchName']} hidden>
                        <Input />
                      </Form.Item>
                      <Form.Item {...restField} name={[name, 'ifscCode']} hidden>
                        <Input />
                      </Form.Item>
                      <Form.Item {...restField} name={[name, 'bankId']} hidden>
                        <Input />
                      </Form.Item>
                      <Col span={12}>
                        <Form.Item {...restField} name={[name, 'nameInBank']} label="Name of the Account Holder" rules={[{ required: true }]} normalize={toProperCase}>
                          <Input placeholder="Name as per bank account" />
                        </Form.Item>
                      </Col>
                      <Col span={12}>
                        <Form.Item label="Passbook / Cheque Image">
                          <Upload
                            name="passbookPhoto"
                            showUploadList={false}
                            beforeUpload={(file) => handlePassbookPhotoUpload(file, name)}
                            accept={IMAGE_PDF_ACCEPT}
                            disabled={photoUploading}
                          >
                            <div
                              style={{ 
                                width: '100%', 
                                minHeight: '38px', 
                                border: '1px dashed #d9d9d9', 
                                borderRadius: '6px', 
                                padding: '4px 11px', 
                                display: 'flex', 
                                alignItems: 'center', 
                                cursor: 'pointer',
                                background: '#fafafa',
                                transition: 'border-color 0.3s'
                              }}
                              onMouseOver={(e) => e.currentTarget.style.borderColor = '#1890ff'}
                              onMouseOut={(e) => e.currentTarget.style.borderColor = '#d9d9d9'}
                            >
                              {!passbookPhotos[name] ? (
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#1890ff', width: '100%', justifyContent: 'center' }}>
                                  <PlusOutlined />
                                  <span>Upload Image</span>
                                </div>
                              ) : (
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                                  <div style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: '13px' }}>
                                    {passbookPhotos[name]?.file?.name || 'Uploaded Passbook'}
                                  </div>
                                  {passbookPhotos[name]?.preview && (
                                    <img
                                      src={passbookPhotos[name]?.preview}
                                      alt="Passbook"
                                      style={{ width: '24px', height: '24px', objectFit: 'contain', marginLeft: '8px', borderRadius: '4px' }}
                                    />
                                  )}
                                  <ViewFileButton
                                    file={passbookPhotos[name]?.file}
                                    src={passbookPhotos[name]?.preview}
                                    name={passbookPhotos[name]?.file?.name || 'Passbook'}
                                  />
                                </div>
                              )}
                            </div>
                          </Upload>
                          {passbookPhotos[name] && (
                            <Button
                              type="primary"
                              danger
                              shape="circle"
                              icon={<DeleteOutlined />}
                              size="small"
                              className="compact-photo-remove-btn"
                              style={{ position: 'absolute', top: '-10px', right: '-10px' }}
                              onClick={(e) => {
                                e.stopPropagation();
                                handlePassbookPhotoRemove(name);
                              }}
                            />
                          )}
                        </Form.Item>
                      </Col>
                      <Col span={12}>
                        <Form.Item
                          {...restField}
                          name={[name, 'acNo']}
                          label="Account Number"
                          rules={[
                            { required: true, message: "Account number is required" },
                            { pattern: /^[0-9]{9,18}$/, message: "Account number must be 9-18 digits" }
                          ]}
                        >
                          <Input placeholder="Enter account number" maxLength={18} />
                        </Form.Item>
                      </Col>
                      <Col span={12}>
                        <Form.Item {...restField} name={[name, 'status']} label="Status" rules={[{ required: true }]}>
                          <Select placeholder="Select status" showSearch optionFilterProp="children">
                            <Option value="Operative">Operative</Option>
                            <Option value="In-operative">In-operative</Option>
                          </Select>
                        </Form.Item>
                      </Col>
                      <Col span={12}>
                        <Form.Item
                          {...restField}
                          name={[name, 'isPrimary']}
                          label="Primary Account"
                          valuePropName="checked"
                        >
                          <Switch
                            onChange={(checked) => {
                              const previousValue = !checked;
                              form.setFieldValue(['bankAccount', name, 'isPrimary'], previousValue);
                              const accounts = form.getFieldValue('bankAccount') || [];
                              const currentStatus = accounts[name]?.status;
                              if (checked && currentStatus === 'In-operative') {
                                toastService.warning('Only operative accounts can be set as primary account');
                                return;
                              }
                              Modal.confirm({
                                title: checked ? 'Set Primary Account' : 'Remove Primary Account',
                                content: checked
                                  ? 'Confirm set this account as primary account for all feature process'
                                  : 'Are you sure?',
                                okText: 'Confirm',
                                cancelText: 'Cancel',
                                onOk: () => {
                                  if (checked) {
                                    accounts.forEach((_: any, idx: number) => {
                                      form.setFieldValue(['bankAccount', idx, 'isPrimary'], false);
                                    });
                                  }
                                  form.setFieldValue(['bankAccount', name, 'isPrimary'], checked);
                                }
                              });
                            }}
                          />
                        </Form.Item>
                      </Col>
                    </Row>
                  </div>
                ))}
                <Form.Item>
                  <Button type="dashed" onClick={() => add()} block icon={<PlusOutlined />}>
                    Add Bank Account
                  </Button>
                </Form.Item>
              </>
            )}
          </Form.List>
        );

      case 6: // Fitness
        return (
          <Row gutter={rowGutter}>
            <Col xs={24} md={8}>
              <Form.Item name="bloodGroup" label="Blood Group">
                <Select optionFilterProp="children"
                  placeholder="Select blood group"
                  loading={apiLoading}
                  allowClear
                  showSearch

                  onSearch={handleBloodGroupSearch}
                  notFoundContent={
                    searchLoading ? <Spin size="small" /> : (
                      <div className="not-found-container">
                        <div className="not-found-text">No blood group found</div>
                        <Button
                          type="primary"
                          size="small"
                          icon={<PlusOutlined />}
                          onClick={() => {
                            setNewLookupValue(bloodGroupSearch);
                            setActiveLookupCategory("BLOOD");
                            setIsAddLookupModalOpen(true);
                          }}
                        >
                          Add "{bloodGroupSearch}"
                        </Button>
                      </div>
                    )
                  }
                >
                  {safeBloodGroups.map((g: any) => (
                    <Option key={g.id} value={g.id}>
                      {g.name}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            <Col xs={24} md={8}>
              <Form.Item name="height" label="Height (cm)">
                <InputNumber
                  className="fitness-input-number"
                  placeholder="Height in cm"
                  min={0}
                  onKeyPress={(e) => {
                    if (!/[0-9.]/.test(e.key)) {
                      e.preventDefault();
                    }
                  }}
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={8}>
              <Form.Item name="weight" label="Weight (kg)">
                <InputNumber
                  className="fitness-input-number"
                  placeholder="Weight in kg"
                  min={0}
                  onKeyPress={(e) => {
                    if (!/[0-9.]/.test(e.key)) {
                      e.preventDefault();
                    }
                  }}
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="identificationMark1" label="Identification Mark 1" normalize={toProperCase}>
                <Input placeholder="e.g., Mole on left cheek" />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="identificationMark2" label="Identification Mark 2" normalize={toProperCase}>
                <Input placeholder="e.g., Scar on right arm" />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="physicalChallenge" label="Physical Challenge" valuePropName="checked">
                <Switch onChange={(checked) => {
                  if (!checked) {
                    form.setFieldValue('handicapCategory', undefined);
                  }
                }} />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="handicapCategory" label="Handicap Category">
                <Select
                  placeholder="Select if applicable"
                  disabled={!isPhysicalChallenge}
                  allowClear
                  loading={apiLoading}
                  showSearch
                  optionFilterProp="children"
                  notFoundContent={
                    <div className="not-found-container">
                      <Button
                        type="primary"
                        size="small"
                        icon={<PlusOutlined />}
                        onClick={() => {
                          setNewLookupValue("");
                          setActiveLookupCategory("HANDICAP");
                          setIsAddLookupModalOpen(true);
                        }}
                      >
                        Add New
                      </Button>
                    </div>
                  }
                >
                  {handicapOptions.map((h: any) => (
                    <Option key={h.id} value={h.id}>
                      {h.name}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
          </Row>
        );

      case 9: // Family Data (Multiple records)
        return (
          <>
            {/* Family Photo Upload */}
            <div className="premium-list-item" style={{ marginBottom: '24px', padding: '16px' }}>
              <Title level={5} style={{ marginTop: 0, marginBottom: '16px' }}>Family Photo (Single photo for entire family)</Title>
              <div className="compact-photo-upload" style={{ width: '150px', height: '150px', margin: '0' }}>
                <Upload
                  name="familyPhoto"
                  showUploadList={false}
                  beforeUpload={handleFamilyPhotoUpload}
                  accept={IMAGE_ACCEPT}
                  disabled={photoUploading}
                >
                  <div
                    className="compact-upload-placeholder upload-placeholder-clickable"
                    style={{ width: '150px', height: '150px' }}
                  >
                    {!familyPhoto ? (
                      <div className="compact-upload-content">
                        <UserOutlined className="compact-upload-icon" />
                        <div className="compact-upload-text">Upload</div>
                      </div>
                    ) : (
                      <img
                        src={familyPhotoPreview}
                        alt="Family"
                        className="compact-upload-image"
                        style={{ width: '150px', height: '150px', objectFit: 'cover' }}
                      />
                    )}
                  </div>
                </Upload>
                {familyPhoto && (
                  <Button
                    type="primary"
                    danger
                    shape="circle"
                    icon={<DeleteOutlined />}
                    size="small"
                    htmlType="button"
                    className="compact-photo-remove-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleFamilyPhotoRemove();
                    }}
                  />
                )}
              </div>
            </div>

            <Form.List name="familyData">
              {(fields, { add, remove }) => (
                <>
                  {fields.map(({ key, name, ...restField }) => (
                    <div key={key} className="premium-list-item">
                      <Button
                        type="text"
                        danger
                        className="item-delete-btn"
                        icon={<DeleteOutlined />}
                        onClick={() => remove(name)}
                      />
                      <Row gutter={16}>
                        <Col span={12}>
                          <Form.Item {...restField} name={[name, 'relationName']} label="Family Member Name" rules={[{ required: true }]} normalize={toProperCase}>
                            <Input placeholder="Enter family member name" />
                          </Form.Item>
                        </Col>
                        <Col span={12}>
                          <Form.Item {...restField} name={[name, 'relationType']} label="Relationship Type" rules={[{ required: true }]}>
                            <Select optionFilterProp="children"
                              placeholder="Select relationship"
                              loading={apiLoading || searchLoading}
                              showSearch

                              onSearch={handleRelationSearch}
                              notFoundContent={
                                searchLoading ? <Spin size="small" /> : (
                                  <div className="not-found-container">
                                    <div className="not-found-text">No relationship found</div>
                                    <Button
                                      type="primary"
                                      size="small"
                                      icon={<PlusOutlined />}
                                      onClick={() => {
                                        setNewLookupValue(relationSearch);
                                        setActiveLookupCategory("FAMILY_RELATION");
                                        setActiveListIndex(name);
                                        setIsAddLookupModalOpen(true);
                                      }}
                                    >
                                      Add "{relationSearch}"
                                    </Button>
                                  </div>
                                )
                              }
                              allowClear
                            >
                              {filteredRelations
                                .filter((relation: any) => relation.id != null && relation.name)
                                .map((relation: any) => (
                                  <Option key={relation.id} value={relation.id}>
                                    {relation.name}
                                  </Option>
                                ))}
                            </Select>
                          </Form.Item>
                        </Col>
                        <Col span={12}>
                          <Form.Item
                            {...restField}
                            name={[name, 'dateOfBirth']}
                            label="Date of Birth"
                            rules={[
                              {
                                validator: (_: any, value: any) => {
                                  if (!value) return Promise.resolve();
                                  if (value.isAfter(dayjs())) {
                                    return Promise.reject(new Error("Please enter a valid age"));
                                  }
                                  const age = dayjs().diff(value, "year");
                                  if (age < 18) {
                                    return Promise.reject(new Error("Family member must be above 18 years of age"));
                                  }
                                  return Promise.resolve();
                                },
                              },
                            ]}
                          >
                            <DatePicker
                              className="date-picker-full"
                              format="DD/MM/YYYY"
                              placeholder="DD/MM/YYYY"
                              disabledDate={(current) =>
                                current && current > dayjs().subtract(18, "year").endOf("day")
                              }
                            />
                          </Form.Item>
                        </Col>
                        <Col span={12}>
                          <Form.Item {...restField} name={[name, 'mobileNo']} label="Mobile No">
                            <Input
                              placeholder="Enter mobile number"
                              maxLength={10}
                              onKeyPress={(e) => {
                                if (!/[0-9]/.test(e.key)) {
                                  e.preventDefault();
                                }
                              }}
                            />
                          </Form.Item>
                        </Col>
                        <Col span={12}>
                          <Form.Item {...restField} name={[name, 'occupation']} label="Occupation">
                            <Input placeholder="Enter occupation" />
                          </Form.Item>
                        </Col>
                        <Col span={12}>
                          <Form.Item {...restField} name={[name, 'uhIdNo']} label="UH ID No">
                            <Input placeholder="Enter UH ID Number" />
                          </Form.Item>
                        </Col>
                        <Col span={12}>
                          <Form.Item {...restField} name={[name, 'heirshipStatus']} label="Heir Status" valuePropName="checked">
                            <Switch />
                          </Form.Item>
                        </Col>
                        <Col span={12}>
                          <Form.Item {...restField} name={[name, 'heirshipPercent']} label="Heirship %">
                            <InputNumber className="input-number-full" placeholder="e.g., 25" min={0} max={100} />
                          </Form.Item>
                        </Col>
                      </Row>
                    </div>
                  ))}
                  <Form.Item>
                    <Button type="dashed" onClick={() => add()} block icon={<PlusOutlined />}>
                      Add Family Member
                    </Button>
                  </Form.Item>
                </>
              )}
            </Form.List>

          </>
        );

      case 10: // Extra case if needed (but we are moving it to Case 0)
        return null;

      default:
        return null;
    }
  };

  return (
    <div className="add-employee-viewport">

      {/* ── Header Zone 1: Breadcrumb + Title ────────── */}
      <div className="add-employee-header">
        <Flex align="center" gap="large">
          <span
            onClick={() => setIsCancelModalOpen(true)}
            style={{ cursor: "pointer", color: "black", display: "flex", alignItems: "center", gap: "8px", fontSize: "16px", fontWeight: 500 }}
          >
            <ArrowLeftOutlined /> Back
          </span>
          <div>
            <Title level={isMobile ? 4 : 3} className="header-title-inline" style={{ margin: 0 }}>
              Add Employee
              <span className={isMobile ? "header-step-label header-step-label--mobile" : "header-step-label header-step-label--desktop"}>
                • {stepMeta[current].title} ({current + 1}/{stepMeta.length})
              </span>
            </Title>
            <Breadcrumb
              style={{ marginTop: 4 }}
              items={[
                { title: <span onClick={() => navigate('/')} className="breadcrumb-link"><HomeOutlined /> </span> },
                { title: <span onClick={() => navigate('/employee')} className="breadcrumb-link">Employee</span> },
                { title: 'Add Employee' },
              ]}
            />
          </div>
        </Flex>
      </div>

      {/* ── Scrollable Form Body ─────────────────────── */}
      <div className="add-employee-body" ref={formScrollRef}>
        {/* ── Header Zone 2: Step Icons Navigation (Scrolls with page) ── */}
        <div className="add-employee-stepper-header">
          <div className="add-employee-stepper">
            <Steps
              current={current - group.start}
              size="small"
              labelPlacement="horizontal"
              items={visibleSteps.map((s, index) => {
                const actualStepIndex = group.start + index;
                const isClickable = actualStepIndex !== current;
                const isCompleted = isStepCompleted(actualStepIndex);

                let stepStatus: 'finish' | 'process' | 'wait' = 'wait';
                if (actualStepIndex === current) {
                  stepStatus = 'process';
                } else if (isCompleted || actualStepIndex < current) {
                  stepStatus = 'finish';
                }

                return {
                  title: (
                    <div
                      className={`step-title ${stepStatus} ${isClickable ? 'step-clickable' : 'step-default'}`}
                      onClick={() => isClickable && navigateToStep(actualStepIndex)}
                      title={isClickable ? `Click to go to ${s.title}` : s.title}
                    >
                      {s.title}
                    </div>
                  ),
                  icon: (
                    <div
                      className={`step-icon-container ${stepStatus} ${isClickable ? 'step-clickable' : 'step-default'}`}
                      onClick={() => isClickable && navigateToStep(actualStepIndex)}
                      title={isClickable ? `Click to go to ${s.title}` : s.title}
                    >
                      {stepStatus === 'finish' ? <CheckOutlined /> : s.icon}
                    </div>
                  ),
                  status: stepStatus,
                  className: isClickable ? 'clickable-step' : ''
                };
              })}
              className="premium-steps"
            />
          </div>
        </div>

        <div className="add-employee-form-card">
          <Form
            form={form}
            layout="vertical"
            className="employee-form"
            initialValues={{
              education: [],
              experience: [],
              idProof: [],
              bankAccount: [],
              familyData: [],
              physicalChallenge: false,
              bloodGroup: undefined,
              height: undefined,
              weight: undefined,
              identificationMark1: undefined,
              identificationMark2: undefined,
              benefitDetail: {
                isPf: false,
                isEsi: false,
              },
              permanentSameAsCurrent: false,
              isUser: false,
              roleIds: []
            }}
          >
            {renderStepContent()}
          </Form>
        </div>
      </div>

      {/* ── Fixed Footer Action Bar ──────────────────── */}
      <div className="add-employee-footer">
        <Flex justify="flex-end" gap={12} wrap="wrap">
          <Button onClick={() => setIsCancelModalOpen(true)}>Cancel</Button>
          {current > 0 && (
            <Button onClick={prev}>Previous</Button>
          )}
          {current < stepMeta.length - 1 ? (
            <>
              <Button
                onClick={() => handleSave(true)}
                loading={saving}
                disabled={!allFormValues?.empNo || !allFormValues?.firstName}
              >
                Save as Draft
              </Button>
              <Button type="primary" onClick={next} loading={navigating}>
                Next
              </Button>
            </>
          ) : (
            <>

              <Button
                type="primary"
                onClick={async () => {
                  form.setFieldValue('status', '3');
                  await handleSave(false);
                }}
                loading={saving}
              >
                Save & Approve
              </Button>
            </>
          )}
        </Flex>
      </div>

      {/* Reusable Reporting Manager Modal */}
      <AddEditReportingTo
        isOpen={managerPickerModalOpen}
        selectedManagers={form.getFieldValue("reportsNos") || []}
        initialLabelMap={managerLabelMap}
        onApply={(managers: string[], labelMap?: Record<string, string>) => {
          form.setFieldValue("reportsNos", managers);
          if (labelMap) {
            setManagerLabelMap(prev => ({ ...prev, ...labelMap }));
          }
          setManagerPickerModalOpen(false);
        }}
        onCancel={() => setManagerPickerModalOpen(false)}
      />

      {/* Photo Capture Modal - Take Photo or Upload */}
      <PhotoCaptureModal
        isOpen={isPhotoCaptureModalOpen}
        onPhotoCapture={handleEmployeePhotoUpload}
        onCancel={() => setIsPhotoCaptureModalOpen(false)}
      />

      {/* Generic Add Lookup Modal */}
      <Modal
        title={`Add New ${activeLookupCategory ? getCategoryDisplayName(activeLookupCategory) : 'Record'}`}
        open={isAddLookupModalOpen}
        onOk={handleAddNewLookup}
        onCancel={() => setIsAddLookupModalOpen(false)}
        confirmLoading={addLookupLoading}
        okText="Add"
        cancelText="Cancel"
        zIndex={1002}
      >
        <Form layout="vertical">
          <Form.Item label="Name" required>
            <Input
              placeholder="Enter name"
              value={newLookupValue}
              onChange={(e) => setNewLookupValue(e.target.value)}
              onPressEnter={handleAddNewLookup}
            />
          </Form.Item>
        </Form>
      </Modal>

      {/* Add Bank Modal */}
      <Modal
        title="Add New Bank"
        open={isAddBankModalOpen}
        onOk={handleAddBank}
        onCancel={() => {
          setIsAddBankModalOpen(false);
          setBankSearchForModal("");
          setBankSearch("");
          setActiveFieldIndexForBank(null);
        }}
        confirmLoading={addBankLoading}
        okText="Add Bank"
        cancelText="Cancel"
        zIndex={1003}
        afterOpenChange={(open) => {
          // Auto-focus input when modal opens
          if (open) {
            setTimeout(() => {
              const input = document.querySelector('.add-bank-modal-input input');
              if (input instanceof HTMLInputElement) {
                input.focus();
                input.select();
              }
            }, 0);
          }
        }}
      >
        <Form layout="vertical">
          <Form.Item label="Bank Name" required>
            <Input
              className="add-bank-modal-input"
              placeholder="Enter bank name"
              value={bankSearchForModal}
              onChange={(e) => setBankSearchForModal(e.target.value)}
              onPressEnter={handleAddBank}
              autoFocus
            />
          </Form.Item>
        </Form>
      </Modal>

      {/* Add Branch Modal */}
      <Modal
        title="Add New Branch"
        open={isAddBranchModalOpen}
        onOk={handleAddBranch}
        onCancel={() => {
          setIsAddBranchModalOpen(false);
          setBranchSearchForModal("");
          setBranchSearch("");
          setBranchIFSC("");
          setActiveFieldIndexForBank(null);
        }}
        confirmLoading={addBranchLoading}
        okText="Add Branch"
        cancelText="Cancel"
        zIndex={1003}
        afterOpenChange={(open) => {
          // Auto-focus branch name input when modal opens
          if (open) {
            setTimeout(() => {
              const input = document.querySelector('.add-branch-modal-input input');
              if (input instanceof HTMLInputElement) {
                input.focus();
                input.select();
              }
            }, 0);
          }
        }}
      >
        <Form layout="vertical">
          <Form.Item label="Bank Name" required>
            <Input
              value={
                activeFieldIndexForBank !== null
                  ? selectedBankByField[activeFieldIndexForBank] || ""
                  : ""
              }
              disabled
              placeholder="Bank name (auto-filled)"
            />
          </Form.Item>
          <Form.Item label="Branch Name" required>
            <Input
              className="add-branch-modal-input"
              placeholder="Enter branch name"
              value={branchSearchForModal}
              onChange={(e) => setBranchSearchForModal(e.target.value)}
              onPressEnter={handleAddBranch}
              autoFocus
            />
          </Form.Item>
          <Form.Item label="IFSC Code" required>
            <Input
              placeholder="Enter IFSC code"
              value={branchIFSC}
              onChange={(e) => setBranchIFSC(e.target.value)}
              onPressEnter={handleAddBranch}
            />
          </Form.Item>
        </Form>
      </Modal>

      {/* Add Country Modal */}
      <Modal
        title="Add New Country"
        open={isAddCountryModalOpen}
        onOk={handleAddCountry}
        onCancel={() => {
          setIsAddCountryModalOpen(false);
          setCountrySearchForModal("");
          setAddressTypeForCountry('current');
        }}
        confirmLoading={addCountryLoading}
        okText="Add Country"
        cancelText="Cancel"
        zIndex={1003}
        afterOpenChange={(open) => {
          if (open) {
            setTimeout(() => {
              const input = document.querySelector('.add-country-modal-input input');
              if (input instanceof HTMLInputElement) {
                input.focus();
                input.select();
              }
            }, 0);
          }
        }}
      >
        <Form layout="vertical">
          <Form.Item label="Country Name" required>
            <Input
              className="add-country-modal-input"
              placeholder="Enter country name"
              value={countrySearchForModal}
              onChange={(e) => setCountrySearchForModal(e.target.value)}
              onPressEnter={handleAddCountry}
              autoFocus
            />
          </Form.Item>
        </Form>
      </Modal>

      {/* Add State Modal */}
      <Modal
        title="Add New State"
        open={isAddStateModalOpen}
        onOk={handleAddState}
        onCancel={() => {
          setIsAddStateModalOpen(false);
          setStateSearchForModal("");
          setSelectedCountryIdForState(null);
        }}
        confirmLoading={addStateLoading}
        okText="Add State"
        cancelText="Cancel"
        zIndex={1003}
        afterOpenChange={(open) => {
          if (open) {
            setTimeout(() => {
              const input = document.querySelector('.add-state-modal-input input');
              if (input instanceof HTMLInputElement) {
                input.focus();
                input.select();
              }
            }, 0);
          }
        }}
      >
        <Form layout="vertical">
          <Form.Item label="State Name" required>
            <Input
              className="add-state-modal-input"
              placeholder="Enter state name"
              value={stateSearchForModal}
              onChange={(e) => setStateSearchForModal(e.target.value)}
              onPressEnter={handleAddState}
              autoFocus
            />
          </Form.Item>
        </Form>
      </Modal>

      {/* Add District Modal */}
      <Modal
        title="Add New District"
        open={isAddDistrictModalOpen}
        onOk={handleAddDistrict}
        onCancel={() => {
          setIsAddDistrictModalOpen(false);
          setDistrictSearchForModal("");
          setSelectedStateIdForDistrict(null);
        }}
        confirmLoading={addDistrictLoading}
        okText="Add District"
        cancelText="Cancel"
        zIndex={1003}
        afterOpenChange={(open) => {
          if (open) {
            setTimeout(() => {
              const input = document.querySelector('.add-district-modal-input input');
              if (input instanceof HTMLInputElement) {
                input.focus();
                input.select();
              }
            }, 0);
          }
        }}
      >
        <Form layout="vertical">
          <Form.Item label="District Name" required>
            <Input
              className="add-district-modal-input"
              placeholder="Enter district name"
              value={districtSearchForModal}
              onChange={(e) => setDistrictSearchForModal(e.target.value)}
              onPressEnter={handleAddDistrict}
              autoFocus
            />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="Add New Recommendation"
        open={isAddRecommendationModalOpen}
        onOk={handleAddRecommendation}
        onCancel={() => {
          setIsAddRecommendationModalOpen(false);
          recommendationForm.resetFields();
        }}
        confirmLoading={addRecommendationLoading}
        okText="Add Recommendation"
      >
        <Form form={recommendationForm} layout="vertical">
          <Form.Item
            name="name"
            label="Name"
            rules={[{ required: true, message: "Please enter a name" }, { max: 200, message: "Name must not exceed 200 characters" }]}
          >
            <Input placeholder="Enter recommendation name" />
          </Form.Item>
          <Form.Item
            name="phoneNumber"
            label="Phone Number"
            rules={[
              { required: true, message: "Please enter a phone number" },
              { max: 50, message: "Phone number must not exceed 50 characters" },
              { pattern: /^[0-9]+$/, message: "Phone number must contain only digits" }
            ]}
          >
            <Input placeholder="Enter phone number" />
          </Form.Item>
        </Form>
      </Modal>

      <WarningDialog
        open={isCancelModalOpen}
        title="Confirm Cancel"
        content="Are you sure you want to cancel?"
        cancelButtonLabel="Cancel"
        proceedButtonLabel="Confirm"
        onCancel={() => setIsCancelModalOpen(false)}
        onProceed={handleConfirmCancel}
      />

      <WarningDialog
        open={blocker.state === "blocked"}
        title="Unsaved Changes"
        content="You have unsaved changes. Are you sure you want to leave this page? Your progress will be lost."
        onCancel={() => blocker.reset?.()}
        onProceed={() => blocker.proceed?.()}
        cancelButtonLabel="Cancel"
        proceedButtonLabel="Leave"
      />
    </div>
  );
};

export default AddEmployeeModal;

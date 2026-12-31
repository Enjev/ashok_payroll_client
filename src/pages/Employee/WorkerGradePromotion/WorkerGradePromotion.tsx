import React, { useEffect, useState, useMemo } from 'react';
import {
  Button,
  Card,
  Col,
  Flex,
  Input,
  Row,
  Table,
  Tag,
  Typography,
  Modal,
  Form,
  Select,
  DatePicker,
  Breadcrumb,
  Statistic,
  Grid,
  Drawer,
  Spin,
  Tooltip,
  Steps,
  Progress,
  Divider,
  Alert,
  Popconfirm,
} from 'antd';
import {
  SearchOutlined,
  ReloadOutlined,
  PlusOutlined,
  EyeOutlined,
  HomeOutlined,
  ArrowLeftOutlined,
  UserOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  CloseCircleOutlined,
  TrophyOutlined,
  ThunderboltOutlined,
  LineChartOutlined,
  SafetyCertificateOutlined,
  CheckOutlined,
  CloseOutlined,
  RiseOutlined,
  HistoryOutlined,
  EditOutlined
} from '@ant-design/icons';
import { superAdmin } from '../../../services/api.services';
import dayjs from 'dayjs';
import { Link, useNavigate } from 'react-router-dom';
import toastService from '../../../utils/toastService';
import { usePermissions } from '../../../hooks/usePermission';
import { MdRevision, MdRevisionFields, initialRevision, revisedWage, revisionError, revisionPayload } from './mdRevision';
import './WorkerGradePromotion.css';
import { fetchAllPages } from '../../../utils/fetchAllPages';
import PagedSelect from '../../../components/PagedSelect';

const { Title, Text, Paragraph } = Typography;
const { useBreakpoint } = Grid;
const { TextArea } = Input;
const { Step } = Steps;

interface PromotionRecord {
  id: number;
  empNo: string;
  empName: string;
  dateOfJoining: string;
  tenureText: string;
  departmentName: string;
  divisionName: string;
  branchName: string;
  requestDate: string;

  // Current
  currentGradeId: number;
  currentGradeName: string;
  currentSkill: string;
  currentBaseSalary: number;
  currentIncrement: number;
  currentTotalSalary: number;
  currentAdditionalGradeIds?: number[];
  currentAdditionalGradeNames?: string[];

  // Proposed
  proposedGradeId: number;
  proposedGradeName: string;
  proposedSkill: string;
  proposedBaseSalary: number;
  proposedIncrement: number;
  proposedTotalSalary: number;
  additionalProposedGradeIds?: number[];
  additionalProposedGradeNames?: string[];

  // 90-Day Evidence Snapshot
  attendance90dPct: number;
  totalLoggedShifts: number;
  expectedShifts: number;
  avgEfficiency90d: number;
  worthinessPct: number;
  notRecommendedPct: number;
  recommendationStatus: string;

  // Workflow
  status: string;
  currentLevel: number; // 1 = Supervisor, 2 = Manager, 3 = GM, 4 = MD

  // Rejection Details
  rejectionReason?: string;
  rejectedBy?: string;
  rejectedAt?: string;
  // Level that rejected (1-4). Recorded by the server; never infer it from the
  // ...ActionAt timestamps — a rejecting level does not stamp its own timestamp.
  rejectedAtLevel?: number;

  // 4-Level Timeline
  supervisorEmpNo?: string;
  supervisorName?: string;
  supervisorNotes?: string;
  supervisorActionAt?: string;

  managerEmpNo?: string;
  managerName?: string;
  managerNotes?: string;
  managerActionAt?: string;

  gmEmpNo?: string;
  gmName?: string;
  gmNotes?: string;
  gmActionAt?: string;

  mdEmpNo?: string;
  mdName?: string;
  mdNotes?: string;
  mdActionAt?: string;
}

const WorkerGradePromotion: React.FC = () => {
  const navigate = useNavigate();
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  const { hasPermission, hasAnyPermission } = usePermissions();

  // State
  const [promotions, setPromotions] = useState<PromotionRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [pagination, setPagination] = useState({ current: 1, pageSize: 10, total: 0 });

  // Summary Metrics
  const [summary, setSummary] = useState({
    totalRequests: 0,
    pendingApprovals: 0,
    approved: 0,
    rejected: 0
  });

  // Filters
  const [searchText, setSearchText] = useState('');
  const [selectedBranch, setSelectedBranch] = useState<number | null>(null);
  const [selectedGrade, setSelectedGrade] = useState<number | null>(null);
  const [selectedDept, setSelectedDept] = useState<number | null>(null);
  const [selectedDiv, setSelectedDiv] = useState<number | null>(null);
  const [selectedDesignation, setSelectedDesignation] = useState<number | null>(null);
  const [selectedSalaryCategory, setSelectedSalaryCategory] = useState<number | null>(null);
  const [selectedGender, setSelectedGender] = useState<string | null>(null);
  const [selectedAccommodation, setSelectedAccommodation] = useState<number | null>(null);
  // Lookups
  const [branches, setBranches] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [divisions, setDivisions] = useState<any[]>([]);
  const [designations, setDesignations] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [genders, setGenders] = useState<{ id: any; name: string }[]>([]);
  const [accommodations, setAccommodations] = useState<{ id: any; name: string }[]>([]);
  const [workGrades, setWorkGrades] = useState<any[]>([]);
  const [workerEmployees, setWorkerEmployees] = useState<any[]>([]);

  // Create Promotion Drawer
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [createForm] = Form.useForm();
  const [submittingCreate, setSubmittingCreate] = useState(false);
  const [analytics, setAnalytics] = useState<any>(null);
  const [loadingAnalytics, setLoadingAnalytics] = useState(false);

  // Detail / Review Drawer
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [selectedPromotion, setSelectedPromotion] = useState<PromotionRecord | null>(null);
  const [actionNotes, setActionNotes] = useState('');
  const [isRejectModalOpen, setIsRejectModalOpen] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [processingAction, setProcessingAction] = useState(false);

  // Pure Permission Checks. Every stage of the four-tier chain owns its permission, so a
  // reviewer only ever sees the sign-off button of the stage they may act at:
  //   L1 Supervisor -> WORKER_PROMOTION:APPROVE
  //   L2 HOD        -> WORKER_PROMOTION:APPROVE_HOD
  //   L3 GM         -> WORKER_PROMOTION:APPROVE_GM
  //   L4 MD         -> WORKER_PROMOTION:APPROVE_MD
  // REVIEW / VIEW_ALL open the dossier for reading only — they no longer confer sign-off.
  const canReview = hasPermission('WORKER_PROMOTION:REVIEW');
  const canViewAll = hasPermission('WORKER_PROMOTION:VIEW_ALL');
  const canSignOffL1 = hasPermission('WORKER_PROMOTION:APPROVE');
  const canSignOffL2 = hasPermission('WORKER_PROMOTION:APPROVE_HOD');
  const canSignOffL3 = hasPermission('WORKER_PROMOTION:APPROVE_GM');
  const canSignOffL4 = hasPermission('WORKER_PROMOTION:APPROVE_MD');
  const canSignOffAny = canSignOffL1 || canSignOffL2 || canSignOffL3 || canSignOffL4;

  // The Action column stays for anyone who may read the dossier or sign at some stage; the
  // per-stage button inside it follows canSignOffAtLevel below, and the server re-checks the
  // same permission for the level the record actually stands at.
  const showActionColumn = canReview || canViewAll || canSignOffAny;
  const canSignOffAtLevel = (level: number) =>
    level === 1 ? canSignOffL1 : level === 2 ? canSignOffL2 : level === 3 ? canSignOffL3 : canSignOffL4;

  // Sign-off Modal State
  const [isSignoffModalOpen, setIsSignoffModalOpen] = useState(false);
  const [signoffRecord, setSignoffRecord] = useState<PromotionRecord | null>(null);
  const [signoffRole, setSignoffRole] = useState<'SUPERVISOR' | 'DM' | 'GM' | 'MD' | null>(null);
  const [signoffNotes, setSignoffNotes] = useState('');
  const [signoffRejectReason, setSignoffRejectReason] = useState('');
  const [isRejectMode, setIsRejectMode] = useState(false);
  const [mdRevision, setMdRevision] = useState<MdRevision>({ increment: null });

  // Optimistic overrides — persists across fetchPromotions refetches until the
  // backend list response confirms the new status.
  const [optimisticOverrides, setOptimisticOverrides] = useState<Map<number, Partial<PromotionRecord>>>(new Map());

  // Form WatchersDM Signed
  const watchedEmpNo = Form.useWatch('empNo', createForm);
  const watchedSkill = Form.useWatch('proposedSkill', createForm);
  const watchedGradeId = Form.useWatch('proposedGradeId', createForm);
  const watchedIncrement = Form.useWatch('incrementSalary', createForm);

  const isMultiskill = watchedSkill === 'Multiskill';

  // Departments filtered by selected division
  const filteredDepartments = useMemo(() => {
    if (!selectedDiv) return departments;
    return departments.filter((d) => !d.parentId || d.parentId === selectedDiv);
  }, [departments, selectedDiv]);

  // Merge raw API data with optimistic overrides so the table always shows the
  // correct sign-off state even while fetchPromotions is in-flight or returns
  // stale field values (e.g. managerActionAt missing from list endpoint).
  const mergedPromotions = useMemo(() => {
    if (optimisticOverrides.size === 0) return promotions;
    return promotions.map((p) => {
      const override = optimisticOverrides.get(p.id);
      return override ? { ...p, ...override } : p;
    });
  }, [promotions, optimisticOverrides]);

  // Extract Helper
  const extractApiData = (res: any) => {
    if (!res) return [];
    if (Array.isArray(res)) return res;
    if (res.data !== undefined && Array.isArray(res.data)) return res.data;
    if (res.data !== undefined && res.data.content !== undefined && Array.isArray(res.data.content)) return res.data.content;
    return res;
  };

  // Fetch Lookups
  const fetchLookups = async () => {
    try {
      const [branchRes, deptRes, divRes, gradeRes, desigRes, catRes, genderRes, accomRes] = await Promise.allSettled([
        superAdmin.getActiveBranches(),
        superAdmin.getCommonLookups('DEPT'),
        superAdmin.getDivisions(),
        // The full list needs the payroll settings permission, which an approver may not hold.
        fetchAllPages((p, s) => superAdmin.searchWorkGrade('', p, s)).catch(() => superAdmin.getActiveWorkGrades()),
        superAdmin.getCommonLookups('DESG'),
        superAdmin.getAllCategories(),
        superAdmin.getCommonLookups('GENDER'),
        superAdmin.getCommonLookups('ACCOMMODATION'),
      ]);

      if (branchRes.status === 'fulfilled') {
        setBranches(extractApiData(branchRes.value).map((b: any) => ({ id: b.branchId || b.id, name: b.branchName || b.name })));
      }
      if (deptRes.status === 'fulfilled') {
        setDepartments(extractApiData(deptRes.value).map((d: any) => ({
          id: d.lookupId || d.id,
          name: d.lookupValue || d.name,
          parentId: d.parentId || d.parentLookupId || d.divId || d.divisionId || d.parentLookup?.lookupId,
        })));
      }
      if (divRes.status === 'fulfilled') {
        setDivisions(extractApiData(divRes.value).map((d: any) => ({ id: d.lookupId || d.id, name: d.lookupValue || d.name })));
      }
      if (gradeRes.status === 'fulfilled') {
        setWorkGrades(extractApiData(gradeRes.value));
      }
      if (desigRes.status === 'fulfilled') {
        setDesignations(extractApiData(desigRes.value).map((d: any) => ({ id: d.lookupId || d.id, name: d.lookupValue || d.name })));
      }
      if (catRes.status === 'fulfilled') {
        const rawCats = extractApiData(catRes.value);
        setCategories(rawCats.map((c: any) => ({ id: c.id, name: c.categoryName || c.name })));
      }
      if (genderRes.status === 'fulfilled') {
        const rawGenders = extractApiData(genderRes.value);
        const mapped = Array.isArray(rawGenders) ? rawGenders.map((g: any) => ({
          id: g.lookupValue || g.id || g.name,
          name: g.lookupValue || g.name
        })).filter((g: any) => g.name) : [];
        setGenders(mapped.length > 0 ? mapped : [
          { id: 'Male', name: 'Male' },
          { id: 'Female', name: 'Female' },
          { id: 'Other', name: 'Other' },
        ]);
      }
      if (accomRes.status === 'fulfilled') {
        const rawAccom = extractApiData(accomRes.value);
        setAccommodations(Array.isArray(rawAccom) ? rawAccom.map((a: any) => ({
          id: a.lookupId || a.id,
          name: a.lookupValue || a.name
        })).filter((a: any) => a.id != null && a.name) : []);
      }
    } catch (err) {
      console.error('Failed to load lookups:', err);
    }
  };

  // Fetch Summary Counts
  const fetchSummary = async () => {
    try {
      const res = await superAdmin.getWorkerPromotionSummary();
      if (res && res.data) {
        setSummary(res.data);
      }
    } catch (err) {
      console.error('Failed to load summary counts:', err);
    }
  };

  // Fetch Promotion List
  const fetchPromotions = async (
    page = pagination.current,
    size = pagination.pageSize
  ) => {
    setLoading(true);
    try {
      const filters = {
        branchId: selectedBranch,
        departmentId: selectedDept,
        divisionId: selectedDiv,
        workGradeId: selectedGrade,
        designationId: selectedDesignation,
        salaryCategoryId: selectedSalaryCategory,
        gender: selectedGender,
        accommodationId: selectedAccommodation,
      };
      const res = await superAdmin.searchWorkerPromotions(searchText, 'PENDING', page - 1, size, filters);
      if (res && res.data) {
        const freshContent: PromotionRecord[] = res.data.content || [];
        setPromotions(freshContent);
        setPagination({
          current: (res.data.page ?? 0) + 1,
          pageSize: res.data.size ?? size,
          total: res.data.totalElements ?? 0
        });
        // Clear overrides for records where the API has now caught up
        // (i.e., backend status matches or exceeds what we optimistically set)
        setOptimisticOverrides((prev) => {
          if (prev.size === 0) return prev;
          const next = new Map(prev);
          freshContent.forEach((record) => {
            const override = next.get(record.id);
            if (!override) return;
            const apiStatus = record.status;
            const overrideStatus = override.status;
            // If the API is now returning the updated status (or higher), clear the override
            const statusOrder = ['PENDING_DM', 'PENDING_GM', 'PENDING_MD', 'APPROVED', 'REJECTED'];
            const apiIdx = statusOrder.indexOf(apiStatus);
            const overrideIdx = statusOrder.indexOf(overrideStatus as string);
            if (apiIdx >= overrideIdx) {
              next.delete(record.id);
            }
          });
          return next;
        });
      }
    } catch (err: any) {
      console.error('Failed to fetch promotions:', err);
      toastService.error(typeof err === 'string' ? err : 'Failed to fetch worker promotions');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLookups();
    fetchSummary();
    fetchPromotions(1, 10);
  }, []);

  const handleSearch = () => {
    fetchPromotions(1, pagination.pageSize);
  };

  const handleReset = () => {
    setSearchText('');
    setSelectedBranch(null);
    setSelectedGrade(null);
    setSelectedDept(null);
    setSelectedDiv(null);
    setSelectedDesignation(null);
    setSelectedSalaryCategory(null);
    setSelectedGender(null);
    setSelectedAccommodation(null);
    fetchPromotions(1, pagination.pageSize);
  };

  // Trigger Analytics when Candidate Selected
  const handleWorkerSelected = async (empNo: string) => {
    if (!empNo) {
      setAnalytics(null);
      return;
    }
    setLoadingAnalytics(true);
    try {
      const res = await superAdmin.getWorkerPromotionAnalytics(empNo);
      if (res && res.data) {
        setAnalytics(res.data);
        // Pre-populate candidate values into form
        createForm.setFieldsValue({
          proposedSkill: res.data.candidate?.currentSkill || 'Skilled',
          proposedGradeId: undefined,
          additionalWorkGradeIds: [],
          incrementSalary: 0
        });
      }
    } catch (err: any) {
      console.error('Failed to fetch analytics:', err);
      toastService.error('Failed to load 90-day analytics for worker ' + empNo);
      setAnalytics(null);
    } finally {
      setLoadingAnalytics(false);
    }
  };

  // Submit New Promotion Request
  const handleCreateSubmit = async () => {
    try {
      const values = await createForm.validateFields();
      setSubmittingCreate(true);

      const payload = {
        empNo: values.empNo,
        proposedGradeId: values.proposedGradeId,
        proposedSkill: values.proposedSkill,
        additionalWorkGradeIds: values.additionalWorkGradeIds || [],
        incrementSalary: values.incrementSalary ? Number(values.incrementSalary) : 0,
        supervisorNotes: values.supervisorNotes || ''
      };

      await superAdmin.createWorkerPromotion(payload);
      toastService.success('Worker grade promotion request submitted successfully!');
      setIsCreateOpen(false);
      createForm.resetFields();
      setAnalytics(null);
      fetchSummary();
      fetchPromotions(1, pagination.pageSize);
    } catch (err: any) {
      console.error('Failed to create promotion:', err);
      toastService.error(typeof err === 'string' ? err : 'Failed to create promotion request');
    } finally {
      setSubmittingCreate(false);
    }
  };

  // Process Approval / Rejection
  const handleAction = async (action: 'APPROVE' | 'REJECT', recordOverride?: PromotionRecord) => {
    const targetRecord = recordOverride || selectedPromotion;
    if (!targetRecord) return;
    if (action === 'REJECT' && !rejectionReason.trim()) {
      toastService.warning('Please enter a rejection reason.');
      return;
    }

    setProcessingAction(true);
    try {
      const payload = {
        action,
        notes: actionNotes,
        rejectionReason: action === 'REJECT' ? rejectionReason : undefined
      };

      await superAdmin.processWorkerPromotionAction(targetRecord.id, payload);
      toastService.success(`Promotion request ${action === 'APPROVE' ? 'approved' : 'rejected'} successfully!`);
      setIsRejectModalOpen(false);
      setIsDetailOpen(false);
      setActionNotes('');
      setRejectionReason('');
      fetchSummary();
      fetchPromotions(pagination.current, pagination.pageSize);
    } catch (err: any) {
      console.error('Action error:', err);
      toastService.error(typeof err === 'string' ? err : 'Failed to process promotion action');
    } finally {
      setProcessingAction(false);
    }
  };

  // Open Sign-off Modal
  //
  // The role is derived from the record's own level, never from which column was clicked. The
  // caller used to be able to pass a role, so signing off from the GM column on a request that
  // was still at L1 opened a "GM" modal while the server recorded the supervisor.
  const openSignoffModal = (record: PromotionRecord) => {
    const level = record.currentLevel ?? 1;
    setSignoffRecord(record);
    setSignoffRole(level === 4 ? 'MD' : level === 3 ? 'GM' : level === 2 ? 'DM' : 'SUPERVISOR');
    setSignoffNotes('');
    setSignoffRejectReason('');
    setIsRejectMode(false);
    setMdRevision(initialRevision(record));
    setIsSignoffModalOpen(true);
  };

  const handleSignoffAction = async (action: 'APPROVE' | 'REJECT') => {
    if (!signoffRecord) return;
    if (action === 'REJECT' && !signoffRejectReason.trim()) {
      toastService.warning('Please enter a rejection reason.');
      return;
    }

    const canRevise = action === 'APPROVE' && signoffRecord.currentLevel === 4;
    const problem = canRevise ? revisionError(signoffRecord, mdRevision) : null;
    if (problem) {
      toastService.warning(problem);
      return;
    }
    const revision = canRevise ? revisionPayload(signoffRecord, mdRevision) : {};

    // Capture all needed values BEFORE clearing state
    const recordId = signoffRecord.id;
    const capturedNotes = signoffNotes;
    const capturedRejectReason = signoffRejectReason;
    // The record's level drives everything: which field the note lands in, what the row
    // becomes, and what we assert to the server.
    const capturedLevel = signoffRecord.currentLevel ?? 1;
    const isFinalApproval = capturedLevel === 4;

    // INSTANT optimistic override applied BEFORE the API await.
    // The UI updates immediately when user clicks - zero delay.
    // If the API fails, we revert the override below.
    // Local time without a zone suffix, the same shape the server returns, so it is not shown 5.5 h off
    const now = dayjs().format('YYYY-MM-DDTHH:mm:ss');
    let patch: Partial<PromotionRecord> = {};
    if (action === 'APPROVE') {
      if (capturedLevel === 1) {
        patch = { status: 'PENDING_MANAGER', currentLevel: 2, supervisorActionAt: now, supervisorNotes: capturedNotes || undefined };
      } else if (capturedLevel === 2) {
        patch = { status: 'PENDING_GM', currentLevel: 3, managerActionAt: now, managerNotes: capturedNotes || undefined };
      } else if (capturedLevel === 3) {
        patch = { status: 'PENDING_MD', currentLevel: 4, gmActionAt: now, gmNotes: capturedNotes || undefined };
      } else {
        patch = { status: 'APPROVED', mdActionAt: now, mdNotes: capturedNotes || undefined };
        if (Object.keys(revision).length > 0) {
          const wage = revisedWage(signoffRecord, mdRevision, workGrades);
          const grade = workGrades.find((g: any) => (g.workGradeId || g.id) === mdRevision.gradeId);
          patch.proposedGradeId = mdRevision.gradeId;
          patch.proposedGradeName = grade?.grade || grade?.gradeName || signoffRecord.proposedGradeName;
          patch.proposedBaseSalary = wage.base;
          patch.proposedIncrement = wage.increment;
          patch.proposedTotalSalary = wage.total;
        }
      }
    } else {
      patch = { status: 'REJECTED' };
    }
    setOptimisticOverrides((prev) => new Map(prev).set(recordId, patch));

    // Close modal instantly - user sees the result with zero wait
    setIsSignoffModalOpen(false);
    setSignoffRecord(null);
    setSignoffNotes('');
    setSignoffRejectReason('');
    setIsRejectMode(false);

    // Fire the API call in the background
    setProcessingAction(true);
    try {
      await superAdmin.processWorkerPromotionAction(recordId, {
        action,
        notes: capturedNotes,
        rejectionReason: action === 'REJECT' ? capturedRejectReason : undefined,
        // Asserted so the server refuses the action outright if this screen is stale and the
        // request has moved on, rather than filing the note under the wrong level.
        level: capturedLevel,
        ...revision,
      });
      toastService.success(
        `Promotion request ${
          action === 'APPROVE'
            ? isFinalApproval ? 'approved' : 'signed off & endorsed'
            : 'rejected'
        } successfully!`
      );
      fetchSummary();
      fetchPromotions(pagination.current, pagination.pageSize);
    } catch (err: any) {
      console.error('Sign-off error:', err);
      toastService.error(typeof err === 'string' ? err : 'Failed to process promotion action');
      // Revert override so table goes back to its pre-signoff state
      setOptimisticOverrides((prev) => {
        const next = new Map(prev);
        next.delete(recordId);
        return next;
      });
    } finally {
      setProcessingAction(false);
    }
  };

  // Calculate Proposed Total Salary dynamically for the form
  const computedProposedSalary = useMemo(() => {
    if (!watchedGradeId) return 0;
    const gradeObj = workGrades.find(
      (g: any) => (g.workGradeId || g.id) === watchedGradeId
    );
    const baseWage = gradeObj ? (gradeObj.salary || gradeObj.dailyWage || 0) : 0;
    const inc = watchedIncrement ? parseFloat(watchedIncrement) || 0 : 0;
    return isMultiskill ? baseWage + inc : baseWage;
  }, [watchedGradeId, watchedIncrement, isMultiskill, workGrades]);

  // Level Badge Helper
  const renderLevelBadge = (level: number, status: string) => {
    let effectiveLevel = level;
    if (status === 'PENDING_MANAGER') effectiveLevel = 2;
    else if (status === 'PENDING_GM') effectiveLevel = 3;
    else if (status === 'PENDING_MD') effectiveLevel = 4;

    if (status === 'APPROVED') {
      return <Tag color="success" icon={<CheckCircleOutlined />}>MD Approved</Tag>;
    }
    if (status === 'REJECTED') {
      return <Tag color="error" icon={<CloseCircleOutlined />}>Rejected</Tag>;
    }
    switch (effectiveLevel) {
      case 1:
        return <Tag color="orange" icon={<ClockCircleOutlined />}>L1: Supervisor Review</Tag>;
      case 2:
        return <Tag color="blue" icon={<ClockCircleOutlined />}>L2: HOD Review</Tag>;
      case 3:
        return <Tag color="purple" icon={<ClockCircleOutlined />}>L3: GM Review</Tag>;
      case 4:
        return <Tag color="gold" icon={<ClockCircleOutlined />}>L4: MD Approval</Tag>;
      default:
        return <Tag color="default">Level {level}</Tag>;
    }
  };

  // ── The four approval levels ─────────────────────────────────────────────────
  // `action` is the label on the single Sign-off button. It names the role being asked to sign
  // so the reviewer can tell at a glance that the button is theirs, now that the button no
  // longer sits under a column headed with that role's name.
  const LEVEL_META: Record<number, { label: string; full: string; action: string; pendingStatus: string; colour: string }> = {
    1: { label: 'Supervisor', full: 'Supervisor',             action: 'Supervisor Sign-off', pendingStatus: 'PENDING_SUPERVISOR', colour: '#0d9488' },
    2: { label: 'HOD',        full: 'Head of the Department', action: 'HOD Sign-off',        pendingStatus: 'PENDING_MANAGER',    colour: '#2563eb' },
    3: { label: 'GM',         full: 'General Manager',        action: 'GM Sign-off',         pendingStatus: 'PENDING_GM',         colour: '#7c3aed' },
    4: { label: 'MD',         full: 'Managing Director',      action: 'MD Approve',          pendingStatus: 'PENDING_MD',         colour: '#16a34a' },
  };

  const levelSignoff = (level: number, record: PromotionRecord) => {
    switch (level) {
      case 1: return { by: record.supervisorName || record.supervisorEmpNo, at: record.supervisorActionAt, notes: record.supervisorNotes };
      case 2: return { by: record.managerName    || record.managerEmpNo,    at: record.managerActionAt,    notes: record.managerNotes };
      case 3: return { by: record.gmName         || record.gmEmpNo,         at: record.gmActionAt,         notes: record.gmNotes };
      default: return { by: record.mdName        || record.mdEmpNo,         at: record.mdActionAt,         notes: record.mdNotes };
    }
  };

  // ── The one Action cell ──────────────────────────────────────────────────────
  // Offers the Sign-off button for the level the record is standing on and nothing else, so a
  // reviewer can never fire an action at a level the request has not reached. The level itself
  // is never passed anywhere: openSignoffModal reads record.currentLevel, and the server
  // re-validates it, so the button cannot misfile a note under the wrong role.
  //
  // Everything the three removed review columns used to show — who signed, when, and their
  // notes — lives on the dossier behind the Review button, and the Workflow Stage column says
  // which level is being waited on.
  const renderActionCell = (record: PromotionRecord) => {
    const currentLevel = record.currentLevel ?? 1;
    const meta = LEVEL_META[currentLevel];
    const isStandingHere = !!meta && record.status === meta.pendingStatus;

    return (
      <Flex gap={8} justify="center" align="center" wrap="wrap">
        {isStandingHere && canSignOffAtLevel(currentLevel) && (
          <Tooltip title={`${meta.full} (L${currentLevel}) sign-off`}>
            <Button
              type="primary"
              size="small"
              style={{
                background: meta.colour,
                borderColor: meta.colour,
                borderRadius: '6px',
                padding: '4px 16px',
                fontWeight: 600,
              }}
              icon={<SafetyCertificateOutlined />}
              onClick={() => openSignoffModal(record)}
            >
              {meta.action}
            </Button>
          </Tooltip>
        )}

        <Tooltip title="View 90-Day Dossier & Timeline — who signed off, when, and their notes">
          <Button
            type="primary"
            size="small"
            style={{
              background: '#0ea5e9',
              borderColor: '#0ea5e9',
              borderRadius: '6px',
              padding: '4px 16px',
              fontWeight: 600,
              boxShadow: '0 2px 4px rgba(14, 165, 233, 0.2)'
            }}
            icon={<EyeOutlined />}
            onClick={() => navigate(`/employee/worker-promotion/dossier/${record.id}`)}
          >
            Review
          </Button>
        </Tooltip>

        {/* A finished request has nothing left to sign — show its outcome instead. */}
        {record.status === 'APPROVED' && (
          <Tag color="success" icon={<CheckCircleOutlined />} style={{ margin: 0 }}>Approved</Tag>
        )}
        {record.status === 'REJECTED' && (
          <Tag color="error" icon={<CloseCircleOutlined />} style={{ margin: 0 }}>Rejected</Tag>
        )}
      </Flex>
    );
  };

  // Worthiness Score Pill
  const renderWorthinessPill = (score: number) => {
    let badgeClass = 'worthiness-high';
    if (score < 50) badgeClass = 'worthiness-danger';
    else if (score < 65) badgeClass = 'worthiness-low';
    else if (score < 80) badgeClass = 'worthiness-medium';

    return (
      <span className={`worthiness-badge ${badgeClass}`}>
        <RiseOutlined /> {score.toFixed(1)}% Fit
      </span>
    );
  };

  // Columns for Promotion Table
  const columns = [
    {
      title: 'Emp ID',
      key: 'empNo',
      dataIndex: 'empNo',
      render: (text: string, record: PromotionRecord) => {
        if (canReview || canViewAll || canSignOffAny) {
          return (
            <Tooltip title="View 90-Day Dossier">
              <a
                onClick={() => navigate(`/employee/worker-promotion/dossier/${record.id}`)}
                style={{ fontWeight: 600 }}
              >
                <Text code>{text}</Text>
              </a>
            </Tooltip>
          );
        }
        return <Text code>{text}</Text>;
      }
    },
    {
      title: 'Emp Name',
      key: 'empName',
      dataIndex: 'empName',
      render: (text: string, record: PromotionRecord) => {
        if (canReview || canViewAll || canSignOffAny) {
          return (
            <Tooltip title="View 90-Day Dossier">
              <a
                onClick={() => navigate(`/employee/worker-promotion/dossier/${record.id}`)}
                style={{ fontWeight: 600, color: '#1e293b' }}
              >
                {text}
              </a>
            </Tooltip>
          );
        }
        return <span style={{ fontWeight: 600, color: '#1e293b' }}>{text}</span>;
      }
    },
    {
      title: 'Department',
      key: 'department',
      dataIndex: 'departmentName',
      render: (text: string) => <span style={{ color: '#64748b' }}>{text || 'Worker'}</span>
    },
    {
      title: 'Current Grade & Wage',
      key: 'current',
      render: (_: any, record: PromotionRecord) => (
        <div>
          <Tag color="cyan">{record.currentGradeName || 'Unassigned'}</Tag>
          {record.currentAdditionalGradeNames?.map((g: string, i: number) => (
            <Tag key={i} color="cyan">{g}</Tag>
          ))}
          <div style={{ fontSize: 12, marginTop: 4 }}>
            Skill: <strong>{record.currentSkill || 'N/A'}</strong>
            {record.currentAdditionalGradeNames && record.currentAdditionalGradeNames.length > 0 && (
              <span style={{ color: '#0891b2', marginLeft: 4 }}>
                (+{record.currentAdditionalGradeNames.length} grades)
              </span>
            )}
          </div>
          <div style={{ fontSize: 12, color: '#475569', fontWeight: 600 }}>
            ₹{record.currentTotalSalary ? record.currentTotalSalary.toLocaleString() : '0'}/day
          </div>
        </div>
      )
    },
    {
      title: 'Proposed Grade & Wage',
      key: 'proposed',
      render: (_: any, record: PromotionRecord) => (
        <div>
          <Tag color="blue">{record.proposedGradeName}</Tag>
          {record.additionalProposedGradeNames?.map((g: string, i: number) => (
            <Tag key={i} color="blue">{g}</Tag>
          ))}
          <div style={{ fontSize: 12, marginTop: 4 }}>
            Skill: <strong>{record.proposedSkill}</strong>
            {record.additionalProposedGradeNames && record.additionalProposedGradeNames.length > 0 && (
              <span style={{ color: '#6366f1', marginLeft: 4 }}>
                (+{record.additionalProposedGradeNames.length} grades)
              </span>
            )}
          </div>
          <div style={{ fontSize: 12, color: '#15803d', fontWeight: 600 }}>
            ₹{record.proposedTotalSalary ? record.proposedTotalSalary.toLocaleString() : '0'}/day
            {record.proposedIncrement > 0 && (
              <span style={{ fontSize: 11, color: '#0369a1', marginLeft: 4 }}>
                (+₹{record.proposedIncrement})
              </span>
            )}
          </div>
        </div>
      )
    },

    {
      title: 'Workflow Stage',
      key: 'level',
      render: (_: any, record: PromotionRecord) => (
        <div>
          {renderLevelBadge(record.currentLevel, record.status)}
          <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 4 }}>
            Submitted: {record.requestDate ? dayjs(record.requestDate).format('DD MMM YYYY') : '-'}
          </div>
        </div>
      )
    },
    ...(showActionColumn
      ? [
          {
            title: 'Action',
            key: 'action',
            align: 'center' as const,
            render: (_: any, record: PromotionRecord) => renderActionCell(record)
          }
        ]
      : [])
  ];

  return (
    <div className="worker-promotion-container">
      {/* Top Header Row */}
      <Row className="header-row">
        <Col span={24}>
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
                  <Title level={3} style={{ margin: 0 }}>
                    Worker Grade Promotion
                  </Title>
                  <Breadcrumb
                    style={{ marginTop: 4 }}
                    items={[
                      { title: <Link to="/"><HomeOutlined /></Link> },
                      { title: 'Worker Grade Promotion' },
                    ]}
                  />
                </div>
              </Flex>
              <div>
                <Button
                  type="primary"
                  icon={<PlusOutlined />}
                  onClick={() => navigate('/employee/worker-promotion/initiate')}
                  size="small"
                >
                  Promote Worker
                </Button>
              </div>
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
                    Worker Grade Promotion
                  </Title>
                  <Breadcrumb
                    className="breadcrumb-nav"
                    items={[
                      { title: <Link to="/"><HomeOutlined /></Link> },
                      { title: 'Worker Grade Promotion' },
                    ]}
                  />
                </div>
              </Flex>
              <Flex gap="middle" align="center" wrap="wrap">
                <Button
                  type="primary"
                  icon={<PlusOutlined />}
                  onClick={() => navigate('/employee/worker-promotion/initiate')}
                >
                  Promote Worker
                </Button>
                <Button
                  icon={<HistoryOutlined />}
                  onClick={() => navigate('/employee/worker-promotion/audit-history')}
                >
                  Audit History
                </Button>
              </Flex>
            </Flex>
          )}
        </Col>
      </Row>

      {/* Metrics Section */}
      <Row gutter={[16, 16]} className="metrics-section">
        <Col xs={24} sm={8}>
          <Card variant="borderless" className="metric-card-total">
            <Statistic
              title={<span className="metric-title-total">Total Promotion Requests</span>}
              value={summary.totalRequests}
              prefix={<UserOutlined />}
              valueStyle={{ color: '#1d39c4', fontWeight: 600 }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card variant="borderless" className="metric-card-pending">
            <Statistic
              title={<span className="metric-title-pending">Pending Approvals</span>}
              value={summary.pendingApprovals}
              prefix={<ClockCircleOutlined />}
              valueStyle={{ color: '#fa541c', fontWeight: 600 }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card variant="borderless" className="metric-card-approved">
            <Statistic
              title={<span className="metric-title-approved">Approved Promotions</span>}
              value={summary.approved}
              prefix={<CheckCircleOutlined />}
              valueStyle={{ color: '#389e0d', fontWeight: 600 }}
            />
          </Card>
        </Col>
      </Row>

      {/* Horizontal Filter Bar */}
      <Card variant="borderless" className="filter-card">
        <div className="filter-container">
          <div className="filter-item-200">
            <div className="filter-label">Branch</div>
            <Select
              placeholder="All Branches"
              className="w-100"
              allowClear
              showSearch
              optionFilterProp="label"
              value={selectedBranch}
              onChange={(val) => setSelectedBranch(val ?? null)}
              options={branches.map((b) => ({ label: b.name, value: b.id }))}
            />
          </div>

          <div className="filter-item-200">
            <div className="filter-label">Division</div>
            <Select
              placeholder="Select Division"
              className="w-100"
              allowClear
              showSearch
              optionFilterProp="label"
              value={selectedDiv}
              onChange={(val) => {
                setSelectedDiv(val ?? null);
                setSelectedDept(null);
              }}
              options={divisions.map((d) => ({ label: d.name, value: d.id }))}
            />
          </div>

          <div className="filter-item-200">
            <div className="filter-label">Department</div>
            <Select
              placeholder="Select Department"
              className="w-100"
              allowClear
              showSearch
              optionFilterProp="label"
              value={selectedDept}
              onChange={(val) => setSelectedDept(val ?? null)}
              options={filteredDepartments.map((d) => ({ label: d.name, value: d.id }))}
            />
          </div>

          <div className="filter-item-200">
            <div className="filter-label">Designation</div>
            <Select
              placeholder="Select Designation"
              className="w-100"
              allowClear
              showSearch
              optionFilterProp="label"
              value={selectedDesignation}
              onChange={(val) => setSelectedDesignation(val ?? null)}
              options={designations.map((d) => ({ label: d.name, value: d.id }))}
            />
          </div>

          <div className="filter-item-200">
            <div className="filter-label">Grade</div>
            <PagedSelect
              placeholder="Select Grade"
              className="w-100"
              allowClear
              value={selectedGrade}
              onChange={(val: any) => setSelectedGrade(val ?? null)}
              fetchPage={async (search, page, size) => {
                const r = await superAdmin.searchWorkGrade(search, page, size);
                return { items: r?.data?.content ?? [], total: r?.data?.totalElements ?? 0 };
              }}
              mapOption={(g: any) => ({ label: g.grade || g.gradeName, value: g.workGradeId || g.id })}
              fetchById={async (id: number) => (await superAdmin.getWorkGradeById(id))?.data}
            />
          </div>

          <div className="filter-item-200">
            <div className="filter-label">Salary Category</div>
            <Select
              placeholder="Select Category"
              className="w-100"
              allowClear
              showSearch
              optionFilterProp="label"
              value={selectedSalaryCategory}
              onChange={(val) => setSelectedSalaryCategory(val ?? null)}
              options={categories.map((c) => ({ label: c.name, value: c.id }))}
            />
          </div>

          <div className="filter-item-200" style={{ width: 140 }}>
            <div className="filter-label">Gender</div>
            <Select
              placeholder="Select Gender"
              className="w-100"
              allowClear
              showSearch
              optionFilterProp="label"
              value={selectedGender}
              onChange={(val) => setSelectedGender(val ?? null)}
              options={genders.map((g) => ({ label: g.name, value: g.name }))}
            />
          </div>

          <div className="filter-item-200">
            <div className="filter-label">Accommodation</div>
            <Select
              placeholder="Select Accommodation"
              className="w-100"
              allowClear
              showSearch
              optionFilterProp="label"
              value={selectedAccommodation}
              onChange={(val) => setSelectedAccommodation(val ?? null)}
              options={accommodations.map((a) => ({ label: a.name, value: a.id }))}
            />
          </div>

          <div className="filter-item-200">
            <div className="filter-label">Search Employee</div>
            <Input
              placeholder="Search by Emp No or Name..."
              prefix={<SearchOutlined style={{ color: '#94a3b8' }} />}
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              onPressEnter={handleSearch}
              allowClear
              autoComplete="off"
              className="w-100 h-32"
            />
          </div>

          <div className="filter-actions">
            <Button
              type="primary"
              icon={<SearchOutlined />}
              onClick={handleSearch}
              loading={loading}
              className="h-32"
            >
              Apply
            </Button>
            <Button
              icon={<ReloadOutlined />}
              onClick={handleReset}
              className="h-32"
            >
              Reset
            </Button>
          </div>
        </div>
      </Card>

      {/* Main Table Card */}
      <Card variant="borderless" className="table-card">
        <Flex justify="space-between" align="center" style={{ marginBottom: 16 }}>
          <Title level={4} style={{ margin: 0, fontWeight: 600, color: '#0f172a' }}>
            Pending Approvals Queue ({summary.pendingApprovals})
          </Title>
        </Flex>
        <Table
          rowKey="id"
          columns={columns}
          dataSource={mergedPromotions}
          loading={loading}
          pagination={{
            current: pagination.current,
            pageSize: pagination.pageSize,
            total: pagination.total,
            showSizeChanger: true,
            onChange: (page, size) => fetchPromotions(page, size)
          }}
        />
      </Card>

      {/* CREATE PROMOTION DRAWER */}
      <Drawer
        title={
          <Flex align="center" gap="small">
            <RiseOutlined style={{ color: '#2563eb' }} />
            <span>Initiate Worker Grade Promotion</span>
          </Flex>
        }
        width={screens.lg ? 780 : '100%'}
        open={isCreateOpen}
        onClose={() => {
          setIsCreateOpen(false);
          setAnalytics(null);
          createForm.resetFields();
        }}
        footer={
          <Flex justify="flex-end" gap="small">
            <Button onClick={() => setIsCreateOpen(false)}>Cancel</Button>
            <Button
              type="primary"
              onClick={handleCreateSubmit}
              loading={submittingCreate}
              disabled={!analytics}
            >
              Submit for Approval
            </Button>
          </Flex>
        }
      >
        <Form form={createForm} layout="vertical">
          {/* Worker Select */}
          <Form.Item
            name="empNo"
            label="Select Worker Employee"
            rules={[{ required: true, message: 'Please select an employee' }]}
          >
            <Select
              showSearch
              placeholder="Search by Employee ID or Name..."
              optionFilterProp="children"
              onChange={handleWorkerSelected}
              filterOption={(input, option) =>
                ((option?.label as string) || '').toLowerCase().includes(input.toLowerCase())
              }
              options={workerEmployees.map((e: any) => ({
                value: e.empNo,
                label: `${e.empNo} - ${e.firstName || ''} ${e.lastName || ''} (${e.department || 'Worker'})`
              }))}
            />
          </Form.Item>

          {loadingAnalytics && (
            <div style={{ textAlign: 'center', padding: '30px 0' }}>
              <Spin tip="Loading 90-day attendance, machine logs & intelligent fit model..." />
            </div>
          )}

          {analytics && (
            <>
              {/* Candidate Snapshot Card */}
              <div className="dossier-candidate-card">
                <Row gutter={[16, 12]}>
                  <Col span={12}>
                    <Text type="secondary" style={{ fontSize: 12 }}>Employee Name</Text>
                    <div><Text strong style={{ fontSize: 15 }}>{analytics.empName || analytics.candidate?.empName || '-'}</Text></div>
                    <Text type="secondary" style={{ fontSize: 12 }}>Emp ID: <Text code>{analytics.empNo || analytics.candidate?.empNo || '-'}</Text></Text>
                  </Col>
                  <Col span={12}>
                    <Text type="secondary" style={{ fontSize: 12 }}>Date of Joining & Tenure</Text>
                    <div>
                      <Text strong>
                        {(analytics.dateOfJoining || analytics.candidate?.dateOfJoining)
                          ? dayjs(analytics.dateOfJoining || analytics.candidate?.dateOfJoining).format('DD MMM YYYY')
                          : 'N/A'}
                      </Text>
                    </div>
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      Tenure: {analytics.tenureText || (analytics.candidate?.tenureMonths !== undefined ? `${analytics.candidate.tenureMonths} mos (${analytics.candidate.tenureDays || 0} days)` : 'N/A')}
                    </Text>
                  </Col>
                    <Col span={12}>
                      <Text type="secondary" style={{ fontSize: 12 }}>Current Skill & Grade Metrics</Text>
                      {(() => {
                        const gradeName = analytics.currentGradeName || analytics.candidate?.currentGradeName;
                        const currentGradeObj = workGrades.find((g: any) => (g.grade || g.gradeName) === gradeName);
                        const currentCapacity = analytics.candidate?.workCapacityName || currentGradeObj?.workCapacityName || 'Standard';
                        const currentEfficiency = analytics.candidate?.efficiency ?? currentGradeObj?.efficiency ?? 80;
                        const additionalGradeNames: string[] = analytics.currentAdditionalGradeNames || [];
                        return (
                          <>
                            <Flex align="center" gap="small" style={{ marginTop: 4, flexWrap: 'wrap' }}>
                              <Tag color="blue" style={{ margin: 0 }}>{analytics.currentSkill || analytics.candidate?.currentSkill || 'Trainee'}</Tag>
                              <Tag color="cyan" style={{ margin: 0 }}>{analytics.currentGradeName || analytics.candidate?.currentGradeName || 'Unassigned'}</Tag>
                              <Divider type="vertical" style={{ margin: 0 }} />
                              <Text type="secondary" style={{ fontSize: 12 }}>
                                Capacity: <Text strong style={{ color: '#1e293b' }}>{currentCapacity}</Text>
                              </Text>
                              <Divider type="vertical" style={{ margin: 0 }} />
                              <Text type="secondary" style={{ fontSize: 12 }}>
                                Efficiency: <Text strong style={{ color: '#0284c7' }}>{currentEfficiency}%</Text>
                              </Text>
                            </Flex>
                            {additionalGradeNames.map((name: string) => {
                              const addGradeObj = workGrades.find((g: any) => (g.grade || g.gradeName) === name);
                              return (
                                <Flex key={name} align="center" gap="small" style={{ marginTop: 4, flexWrap: 'wrap' }}>
                                  <Tag color="cyan" style={{ margin: 0 }}>{name}</Tag>
                                  <Divider type="vertical" style={{ margin: 0 }} />
                                  <Text type="secondary" style={{ fontSize: 12 }}>
                                    Capacity: <Text strong style={{ color: '#1e293b' }}>{addGradeObj?.workCapacityName || 'Standard'}</Text>
                                  </Text>
                                  <Divider type="vertical" style={{ margin: 0 }} />
                                  <Text type="secondary" style={{ fontSize: 12 }}>
                                    Efficiency: <Text strong style={{ color: '#0284c7' }}>{addGradeObj?.efficiency ?? 80}%</Text>
                                  </Text>
                                </Flex>
                              );
                            })}
                          </>
                        );
                      })()}
                    </Col>
                  <Col span={12}>
                    <Text type="secondary" style={{ fontSize: 12 }}>Current Wage</Text>
                    <div>
                      <Text strong style={{ color: '#0f172a', fontSize: 15 }}>
                        ₹{Number(analytics.currentTotalSalary ?? analytics.currentBaseSalary ?? analytics.candidate?.currentDailyWage ?? 0).toLocaleString()}/day
                      </Text>
                    </div>
                  </Col>
                </Row>
              </div>

              <Divider style={{ margin: '16px 0' }} />

              {/* Proposed Promotion Section */}
              <Title level={5} style={{ marginBottom: 16 }}>
                <RiseOutlined style={{ color: '#16a34a', marginRight: 6 }} />
                Promotion Proposal
              </Title>

              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item
                    name="proposedSkill"
                    label="Proposed Skill Category"
                    rules={[{ required: true, message: 'Please select skill' }]}
                  >
                    <Select
                      placeholder="Select skill..."
                      options={[
                        { label: 'Trainee', value: 'Trainee' },
                        { label: 'Semiskilled', value: 'Semiskilled' },
                        { label: 'Skilled', value: 'Skilled' },
                        { label: 'Multiskill', value: 'Multiskill' }
                      ]}
                    />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item
                    name="proposedGradeId"
                    label="Proposed Primary Work Grade"
                    rules={[{ required: true, message: 'Please select proposed grade' }]}
                  >
                    <Select
                      placeholder="Select grade..."
                      showSearch
                      optionFilterProp="label"
                      options={workGrades.map((g: any) => ({
                        value: g.workGradeId || g.id,
                        label: `${g.grade || g.gradeName} - ₹${g.salary || g.dailyWage || 0}/day`
                      }))}
                    />
                  </Form.Item>
                </Col>
              </Row>

              {/* Multiskill Additional Grades & Increment */}
              {isMultiskill && (
                <Card
                  size="small"
                  style={{ background: '#f0fdf4', borderColor: '#86efac', marginBottom: 16 }}
                >
                  <Row gutter={16}>
                    <Col span={14}>
                      <Form.Item
                        name="additionalWorkGradeIds"
                        label="Additional Work Grades (Multiskill)"
                        rules={[{ required: true, message: 'Please select at least 1 additional grade' }]}
                      >
                        <Select
                          mode="multiple"
                          placeholder="Select additional grades..."
                          options={workGrades
                            .filter((g: any) => (g.workGradeId || g.id) !== watchedGradeId)
                            .map((g: any) => ({
                              value: g.workGradeId || g.id,
                              label: g.grade || g.gradeName
                            }))}
                        />
                      </Form.Item>
                    </Col>
                    <Col span={10}>
                      <Form.Item
                        name="incrementSalary"
                        label="Multiskill Increment Amount (₹/day)"
                        rules={[{ required: true, message: 'Please enter increment' }]}
                      >
                        <Input
                          type="number"
                          prefix="₹"
                          placeholder="e.g. 50"
                        />
                      </Form.Item>
                    </Col>
                  </Row>
                </Card>
              )}

              {/* Calculated Proposed Total Salary Display */}
              <div
                style={{
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: 8,
                  padding: '12px 16px',
                  marginBottom: 16
                }}
              >
                <Flex justify="space-between" align="center">
                  <div>
                    <Text type="secondary" style={{ fontSize: 12 }}>Proposed New Daily Wage</Text>
                    <div style={{ fontSize: 18, fontWeight: 700, color: '#15803d' }}>
                      ₹{computedProposedSalary.toLocaleString()} / day
                    </div>
                  </div>
                  {analytics.candidate?.currentDailyWage && (
                    <Tag color="green" style={{ fontSize: 13, padding: '4px 8px' }}>
                      +₹{(computedProposedSalary - analytics.candidate.currentDailyWage).toFixed(0)} increase
                    </Tag>
                  )}
                </Flex>
              </div>

              {/* Supervisor Recommendation Notes */}
              <Form.Item
                name="supervisorNotes"
                label="Supervisor Justification / Recommendation Notes"
                rules={[{ required: true, message: 'Please provide justification notes' }]}
              >
                <TextArea
                  rows={3}
                  placeholder="State the worker's key achievements, machine versatility, and justification for grade upward promotion..."
                />
              </Form.Item>
            </>
          )}
        </Form>
      </Drawer>

      {/* SIGN-OFF MODAL FOR DM, GM, AND MD */}
      <Modal
        title={
          <Flex align="center" gap="small">
            <SafetyCertificateOutlined
              style={{
                color: LEVEL_META[signoffRecord?.currentLevel ?? 1]?.colour ?? '#2563eb',
                fontSize: 18
              }}
            />
            <span style={{ fontSize: 16, fontWeight: 700 }}>
              {/* Title follows the record's own level, so it can never announce a level the
                  reviewer is not actually acting at. */}
              {(signoffRecord?.currentLevel ?? 1) === 4
                ? 'Managing Director (L4) Final Approval'
                : `${LEVEL_META[signoffRecord?.currentLevel ?? 1]?.full ?? 'Reviewer'} (L${signoffRecord?.currentLevel ?? 1}) Review`}
            </span>
          </Flex>
        }
        open={isSignoffModalOpen}
        onCancel={() => {
          setIsSignoffModalOpen(false);
          setSignoffRecord(null);
          setSignoffRole(null);
          setIsRejectMode(false);
        }}
        footer={null}
        width={580}
        destroyOnHidden
      >
        {signoffRecord && (
          <div style={{ marginTop: 14 }}>
            {/* Candidate Summary Box */}
            <div style={{ marginBottom: 16 }}>
              <div style={{ marginBottom: 12 }}>
                <Text type="secondary" style={{ fontSize: 11, textTransform: 'uppercase' }}>
                  Worker Candidate
                </Text>
                <div>
                  <Text strong style={{ fontSize: 14, color: '#0f172a' }}>
                    {signoffRecord.empName}
                  </Text>{' '}
                  <Text code>{signoffRecord.empNo}</Text>
                  <span style={{ fontSize: 12, color: '#64748b', marginLeft: 8 }}>
                    {signoffRecord.departmentName}
                  </span>
                </div>
              </div>
              
              {(() => {
                const currentGradeObj = workGrades.find(
                  (g: any) => (g.workGradeId || g.id) === signoffRecord.currentGradeId
                );
                const proposedGradeObj = workGrades.find(
                  (g: any) => (g.workGradeId || g.id) === signoffRecord.proposedGradeId
                );

                const currentCapacity = (signoffRecord as any).currentWorkCapacityName || currentGradeObj?.workCapacityName || 'Standard';
                const currentEfficiency = (signoffRecord as any).currentEfficiency ?? currentGradeObj?.efficiency ?? 80;

                const proposedCapacity = (signoffRecord as any).proposedWorkCapacityName || proposedGradeObj?.workCapacityName || 'Standard';
                const proposedEfficiency = (signoffRecord as any).proposedEfficiency ?? proposedGradeObj?.efficiency ?? 90;

                return (
                  <Row gutter={[12, 12]}>
                    <Col span={12}>
                      <div style={{ background: '#f8fafc', padding: 12, borderRadius: 8, border: '1px solid #e2e8f0' }}>
                        <Text type="secondary" style={{ fontSize: 10, textTransform: 'uppercase' }}>Current Skill & Grade Metrics</Text>
                        <Flex align="center" gap="small" style={{ marginTop: 6, marginBottom: 8, flexWrap: 'wrap' }}>
                          <Tag color="blue" style={{ margin: 0 }}>{signoffRecord.currentSkill || 'Trainee'}</Tag>
                          <Tag color="cyan" style={{ margin: 0 }}>{signoffRecord.currentGradeName || 'Unassigned'}</Tag>
                          <Divider type="vertical" style={{ margin: 0 }} />
                          <Text type="secondary" style={{ fontSize: 11 }}>
                            Cap: <Text strong style={{ color: '#1e293b' }}>{currentCapacity}</Text>
                          </Text>
                          <Divider type="vertical" style={{ margin: 0 }} />
                          <Text type="secondary" style={{ fontSize: 11 }}>
                            Eff: <Text strong style={{ color: '#0284c7' }}>{currentEfficiency}%</Text>
                          </Text>
                        </Flex>
                        {signoffRecord.currentAdditionalGradeNames?.map((name: string, idx: number) => {
                          const addGradeObj = workGrades.find(
                            (g: any) => (g.workGradeId || g.id) === signoffRecord.currentAdditionalGradeIds?.[idx]
                          ) || workGrades.find((g: any) => (g.grade || g.gradeName) === name);
                          return (
                            <Flex key={`${name}-${idx}`} align="center" gap="small" style={{ marginBottom: 8, flexWrap: 'wrap' }}>
                              <Tag color="cyan" style={{ margin: 0 }}>{name}</Tag>
                              <Divider type="vertical" style={{ margin: 0 }} />
                              <Text type="secondary" style={{ fontSize: 11 }}>
                                Cap: <Text strong style={{ color: '#1e293b' }}>{addGradeObj?.workCapacityName || 'Standard'}</Text>
                              </Text>
                              <Divider type="vertical" style={{ margin: 0 }} />
                              <Text type="secondary" style={{ fontSize: 11 }}>
                                Eff: <Text strong style={{ color: '#0284c7' }}>{addGradeObj?.efficiency ?? 80}%</Text>
                              </Text>
                            </Flex>
                          );
                        })}
                        <div style={{ fontWeight: 700, color: '#334155', fontSize: 14 }}>
                          ₹{signoffRecord.currentTotalSalary?.toLocaleString() || 0} / day
                        </div>
                      </div>
                    </Col>
                    <Col span={12}>
                      <div style={{ background: '#ecfdf5', padding: 12, borderRadius: 8, border: '1px solid #a7f3d0' }}>
                        <Text type="secondary" style={{ fontSize: 10, textTransform: 'uppercase', color: '#047857' }}>Proposed Skill & Grade Metrics</Text>
                        <Flex align="center" gap="small" style={{ marginTop: 6, marginBottom: 8, flexWrap: 'wrap' }}>
                          <Tag color="green" style={{ margin: 0 }}>{signoffRecord.proposedSkill}</Tag>
                        </Flex>
                        <Flex align="center" gap="small" style={{ marginBottom: 4, flexWrap: 'wrap' }}>
                          <Tag color="success" style={{ margin: 0 }}>{signoffRecord.proposedGradeName}</Tag>
                          <Divider type="vertical" style={{ margin: 0 }} />
                          <Text type="secondary" style={{ fontSize: 11 }}>
                            Cap: <Text strong style={{ color: '#1e293b' }}>{proposedCapacity}</Text>
                          </Text>
                          <Divider type="vertical" style={{ margin: 0 }} />
                          <Text type="secondary" style={{ fontSize: 11 }}>
                            Eff: <Text strong style={{ color: '#059669' }}>{proposedEfficiency}%</Text>
                          </Text>
                        </Flex>
                        {signoffRecord.additionalProposedGradeIds?.map((id: number, idx: number) => {
                          const gObj = workGrades.find((g: any) => (g.workGradeId || g.id) === id);
                          return (
                            <Flex key={idx} align="center" gap="small" style={{ marginBottom: 4, flexWrap: 'wrap' }}>
                              <Tag color="success" style={{ margin: 0 }}>{signoffRecord.additionalProposedGradeNames?.[idx]}</Tag>
                              <Divider type="vertical" style={{ margin: 0 }} />
                              <Text type="secondary" style={{ fontSize: 11 }}>
                                Cap: <Text strong style={{ color: '#1e293b' }}>{gObj?.workCapacityName || 'Standard'}</Text>
                              </Text>
                              <Divider type="vertical" style={{ margin: 0 }} />
                              <Text type="secondary" style={{ fontSize: 11 }}>
                                Eff: <Text strong style={{ color: '#059669' }}>{gObj?.efficiency ?? 90}%</Text>
                              </Text>
                            </Flex>
                          );
                        })}
                        <div style={{ fontWeight: 700, color: '#047857', fontSize: 14 }}>
                          ₹{signoffRecord.proposedTotalSalary?.toLocaleString() || 0} / day
                          {signoffRecord.proposedIncrement > 0 && (
                            <span style={{ fontSize: 11, fontWeight: 500, color: '#059669', marginLeft: 4 }}>
                              (+₹{signoffRecord.proposedIncrement})
                            </span>
                          )}
                        </div>
                      </div>
                    </Col>
                  </Row>
                );
              })()}
            </div>

            {/* 90-Day Attendance Stat Card */}
            <div style={{ marginBottom: 16 }}>
              <Text
                strong
                style={{
                  fontSize: 11,
                  color: '#475569',
                  textTransform: 'uppercase',
                  letterSpacing: 0.5,
                  display: 'block',
                  marginBottom: 8
                }}
              >
                90-Day Attendance Record
              </Text>
              <Row gutter={[12, 12]}>
                <Col span={24}>
                  <div
                    className="stat-pill"
                    style={{
                      padding: '14px 16px',
                      borderRadius: 8,
                      background: '#eff6ff',
                      border: '1px solid #bfdbfe',
                      textAlign: 'center'
                    }}
                  >
                    <div
                      className="stat-pill-value"
                      style={{ color: '#2563eb', fontSize: 24, fontWeight: 700 }}
                    >
                      {signoffRecord.attendance90dPct
                        ? signoffRecord.attendance90dPct.toFixed(1)
                        : '0.0'}%
                    </div>
                    <div
                      className="stat-pill-label"
                      style={{ color: '#1e40af', fontWeight: 600, fontSize: 13, marginTop: 2 }}
                    >
                      90-Day Attendance
                    </div>
                    <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>
                      {signoffRecord.totalLoggedShifts || 0} /{' '}
                      {signoffRecord.expectedShifts || 75} shifts
                    </div>
                  </div>
                </Col>
              </Row>
            </div>

            {/* Every level already decided, in order.
                This used to be three hand-written conditions that between them hid earlier
                remarks from later reviewers — the supervisor's justification never reached the
                GM or the MD, which is the "missing data" in the review screen. Driving it off
                the level list means each reviewer sees every note recorded before them. */}
            {[1, 2, 3].filter((lvl) => lvl < (signoffRecord.currentLevel ?? 1)).map((lvl) => {
              const prior = levelSignoff(lvl, signoffRecord);
              if (!prior.notes) return null;
              const palette: Record<number, { bg: string; border: string }> = {
                1: { bg: '#fefce8', border: '#fef08a' },
                2: { bg: '#f0fdf4', border: '#bbf7d0' },
                3: { bg: '#f5f3ff', border: '#ddd6fe' },
              };
              return (
                <div
                  key={lvl}
                  style={{
                    background: palette[lvl].bg,
                    border: `1px solid ${palette[lvl].border}`,
                    borderRadius: 6,
                    padding: '8px 12px',
                    fontSize: 12,
                    marginBottom: 10
                  }}
                >
                  <strong>
                    {LEVEL_META[lvl].full} (L{lvl}){prior.by ? ` — ${prior.by}` : ''}:
                  </strong>{' '}
                  {prior.notes}
                </div>
              );
            })}

            {signoffRecord.currentLevel === 4 && !isRejectMode && (
              <MdRevisionFields
                promotion={signoffRecord}
                workGrades={workGrades}
                value={mdRevision}
                onChange={setMdRevision}
              />
            )}

            {/* Sign-off Comments / Notes */}
            <div style={{ marginBottom: 14 }}>
              <label
                style={{
                  display: 'block',
                  marginBottom: 6,
                  fontWeight: 600,
                  fontSize: 13,
                  color: '#334155'
                }}
              >
                {signoffRecord.currentLevel === 4
                  ? 'Final Approval Notes'
                  : 'Reviewer Comments / Sign-off Notes'}:
              </label>
              <TextArea
                rows={3}
                placeholder={
                  signoffRecord.currentLevel === 4
                    ? 'Enter final approval remarks / endorsement notes...'
                    : 'Enter review comments / sign-off notes...'
                }
                value={signoffNotes}
                onChange={(e) => setSignoffNotes(e.target.value)}
              />
            </div>

            {/* Rejection Reason Input if user toggles Reject */}
            {isRejectMode && (
              <div
                style={{
                  marginBottom: 14,
                  padding: 12,
                  background: '#fef2f2',
                  border: '1px solid #fecaca',
                  borderRadius: 8
                }}
              >
                <Text type="danger" strong style={{ display: 'block', marginBottom: 6 }}>
                  Reason for Rejection (Required):
                </Text>
                <TextArea
                  rows={2}
                  placeholder="State the reason for rejecting this promotion request..."
                  value={signoffRejectReason}
                  onChange={(e) => setSignoffRejectReason(e.target.value)}
                />
              </div>
            )}

            {/* Modal Actions */}
            <Flex justify="space-between" align="center" style={{ marginTop: 18 }}>
              {!isRejectMode ? (
                <Button
                  danger
                  icon={<CloseOutlined />}
                  onClick={() => setIsRejectMode(true)}
                >
                  Reject
                </Button>
              ) : (
                <Flex gap="small">
                  <Button
                    danger
                    type="primary"
                    loading={processingAction}
                    onClick={() => handleSignoffAction('REJECT')}
                  >
                    Confirm Rejection
                  </Button>
                  <Button onClick={() => setIsRejectMode(false)}>
                    Cancel Reject
                  </Button>
                </Flex>
              )}

              <Flex gap="small">
                <Button
                  onClick={() => {
                    setIsSignoffModalOpen(false);
                    setSignoffRecord(null);
                    setIsRejectMode(false);
                  }}
                >
                  Cancel
                </Button>
                <Button
                  type="primary"
                  icon={<CheckOutlined />}
                  loading={processingAction}
                  style={{ background: '#16a34a', borderColor: '#16a34a' }}
                  onClick={() => handleSignoffAction('APPROVE')}
                >
                  {signoffRecord.currentLevel === 4 ? 'Approve Promotion' : 'Sign-off & Endorse'}
                </Button>
              </Flex>
            </Flex>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default WorkerGradePromotion;

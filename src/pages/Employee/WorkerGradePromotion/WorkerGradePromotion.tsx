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
  Tabs,
  Statistic,
  Grid,
  Drawer,
  Spin,
  Tooltip,
  Steps,
  Progress,
  Divider,
  Alert,
  Popconfirm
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
  RiseOutlined
} from '@ant-design/icons';
import { superAdmin } from '../../../services/api.services';
import dayjs from 'dayjs';
import { useNavigate } from 'react-router-dom';
import toastService from '../../../utils/toastService';
import { usePermissions } from '../../../hooks/usePermission';
import './WorkerGradePromotion.css';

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
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  currentLevel: number; // 1 = Supervisor, 2 = Manager, 3 = GM, 4 = MD

  // Rejection Details
  rejectionReason?: string;
  rejectedBy?: string;
  rejectedAt?: string;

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
  const [activeTab, setActiveTab] = useState<'PENDING' | 'APPROVED' | 'REJECTED'>('PENDING');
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
  // Lookups
  const [branches, setBranches] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [divisions, setDivisions] = useState<any[]>([]);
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

  // Form Watchers
  const watchedEmpNo = Form.useWatch('empNo', createForm);
  const watchedSkill = Form.useWatch('proposedSkill', createForm);
  const watchedGradeId = Form.useWatch('proposedGradeId', createForm);
  const watchedIncrement = Form.useWatch('incrementSalary', createForm);

  const isMultiskill = watchedSkill === 'Multiskill';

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
      // Find worker category
      const catRes = await superAdmin.getAllCategories();
      const rawCats = extractApiData(catRes);
      const workerCat = rawCats.find((c: any) =>
        (c.categoryName || c.name || '').trim().toLowerCase() === 'worker'
      );
      const workerCatId = workerCat?.id ?? workerCat?.lookupId ?? 2;

      const [branchRes, deptRes, divRes, gradeRes, empRes] = await Promise.allSettled([
        superAdmin.getActiveBranches(),
        superAdmin.getCommonLookups('DEPT'),
        superAdmin.getDivisions(),
        superAdmin.searchWorkGrade('', 0, 1000),
        superAdmin.getAllEmployees({ gridProperties: { pageNumber: 1, pageSize: 2000 }, categoryId: workerCatId })
      ]);

      if (branchRes.status === 'fulfilled') {
        setBranches(extractApiData(branchRes.value).map((b: any) => ({ id: b.branchId || b.id, name: b.branchName || b.name })));
      }
      if (deptRes.status === 'fulfilled') {
        setDepartments(extractApiData(deptRes.value).map((d: any) => ({ id: d.lookupId || d.id, name: d.lookupValue || d.name })));
      }
      if (divRes.status === 'fulfilled') {
        setDivisions(extractApiData(divRes.value).map((d: any) => ({ id: d.lookupId || d.id, name: d.lookupValue || d.name })));
      }
      if (gradeRes.status === 'fulfilled') {
        setWorkGrades(extractApiData(gradeRes.value));
      }
      if (empRes.status === 'fulfilled' && empRes.value) {
        const list = empRes.value.content ?? empRes.value.data?.content ?? [];
        setWorkerEmployees(list);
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
    tabStatus = activeTab,
    page = pagination.current,
    size = pagination.pageSize
  ) => {
    setLoading(true);
    try {
      const filters = {
        branchId: selectedBranch,
        departmentId: selectedDept,
        divisionId: selectedDiv,
      };
      const res = await superAdmin.searchWorkerPromotions(searchText, tabStatus, page - 1, size, filters);
      if (res && res.data) {
        setPromotions(res.data.content || []);
        setPagination({
          current: (res.data.page ?? 0) + 1,
          pageSize: res.data.size ?? size,
          total: res.data.totalElements ?? 0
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
    fetchPromotions('PENDING', 1, 10);
  }, []);

  const handleTabChange = (key: string) => {
    const newTab = key as 'PENDING' | 'APPROVED' | 'REJECTED';
    setActiveTab(newTab);
    fetchPromotions(newTab, 1, pagination.pageSize);
  };

  const handleSearch = () => {
    fetchPromotions(activeTab, 1, pagination.pageSize);
  };

  const handleReset = () => {
    setSearchText('');
    setSelectedBranch(null);
    setSelectedGrade(null);
    setSelectedDept(null);
    setSelectedDiv(null);
    fetchPromotions(activeTab, 1, pagination.pageSize);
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
      fetchPromotions(activeTab, 1, pagination.pageSize);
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
      fetchPromotions(activeTab, pagination.current, pagination.pageSize);
    } catch (err: any) {
      console.error('Action error:', err);
      toastService.error(typeof err === 'string' ? err : 'Failed to process promotion action');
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
    if (status === 'APPROVED') {
      return <Tag color="success" icon={<CheckCircleOutlined />}>MD Approved</Tag>;
    }
    if (status === 'REJECTED') {
      return <Tag color="error" icon={<CloseCircleOutlined />}>Rejected</Tag>;
    }
    switch (level) {
      case 1:
        return <Tag color="orange" icon={<ClockCircleOutlined />}>L1: Supervisor Review</Tag>;
      case 2:
        return <Tag color="blue" icon={<ClockCircleOutlined />}>L2: Manager Review</Tag>;
      case 3:
        return <Tag color="purple" icon={<ClockCircleOutlined />}>L3: GM Review</Tag>;
      case 4:
        return <Tag color="gold" icon={<ClockCircleOutlined />}>L4: MD Approval</Tag>;
      default:
        return <Tag color="default">Level {level}</Tag>;
    }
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
      render: (text: string) => <Text code>{text}</Text>
    },
    {
      title: 'Emp Name',
      key: 'empName',
      dataIndex: 'empName',
      render: (text: string) => <Text strong style={{ color: '#1e293b' }}>{text}</Text>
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
          <div style={{ fontSize: 12, marginTop: 4 }}>
            Skill: <strong>{record.currentSkill || 'N/A'}</strong>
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
      title: '90-Day Fit Score',
      key: 'fit',
      align: 'center' as const,
      render: (_: any, record: PromotionRecord) => (
        <Flex vertical align="center" gap={2}>
          {renderWorthinessPill(record.worthinessPct || 0)}
          <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
            Att: <strong>{record.attendance90dPct?.toFixed(0)}%</strong> ({record.totalLoggedShifts}/{record.expectedShifts || 75})
          </div>
          <div style={{ fontSize: 11, color: '#64748b' }}>
            Eff: <strong>{record.avgEfficiency90d?.toFixed(0)}%</strong>
          </div>
        </Flex>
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
    {
      title: 'Action',
      key: 'action',
      align: 'center' as const,
      render: (_: any, record: PromotionRecord) => (
        <Flex gap={8} justify="center">
          <Tooltip title="View 90-Day Dossier & Timeline">
            <Button
              type="primary"
              size="small"
              icon={<EyeOutlined />}
              onClick={() => {
                setSelectedPromotion(record);
                setIsDetailOpen(true);
              }}
            >
              Review
            </Button>
          </Tooltip>
          {record.status === 'PENDING' && (
            <Tooltip title="Quick Approve">
              <Popconfirm
                title="Approve Promotion?"
                description={`Are you sure you want to approve promotion for ${record.empName}?`}
                onConfirm={() => {
                  handleAction('APPROVE', record);
                }}
                okText="Yes, Approve"
                cancelText="Cancel"
              >
                <Button
                  size="small"
                  type="text"
                  icon={<CheckOutlined style={{ color: '#16a34a' }} />}
                />
              </Popconfirm>
            </Tooltip>
          )}
        </Flex>
      )
    }
  ];

  return (
    <div className="worker-promotion-container">
      {/* Top Header Row */}
      <Row className="header-row">
        <Col span={24}>
          <Flex justify="space-between" align="center" wrap="wrap" gap="middle">
            <Flex align="center" gap="large">
              <span onClick={() => navigate(-1)} className="shift-back-link-desktop">
                <ArrowLeftOutlined /> Back
              </span>
              <div>
                <Title level={2} style={{ margin: 0, fontWeight: 700, color: '#0f172a' }}>
                  Worker Grade Promotion
                </Title>
                <Breadcrumb
                  className="breadcrumb-nav"
                  items={[
                    { title: <a onClick={() => navigate('/')}><HomeOutlined /></a> },
                    { title: <a onClick={() => navigate('/employee')}>Employees</a> },
                    { title: 'Worker Grade Promotion' }
                  ]}
                />
              </div>
            </Flex>
            <Flex gap="middle" align="center">
              <Button
                type="primary"
                icon={<PlusOutlined />}
                className="promote-action-btn"
                onClick={() => {
                  createForm.resetFields();
                  setAnalytics(null);
                  setIsCreateOpen(true);
                }}
              >
                + Promote Worker
              </Button>
            </Flex>
          </Flex>
        </Col>
      </Row>

      {/* 3 Top KPI Cards */}
      <Row gutter={[16, 16]} className="metrics-section">
        <Col xs={24} sm={8}>
          <Card bordered={false} className="kpi-card metric-card-total">
            <Statistic
              title={<span className="metric-title-total">Total Promotion Requests</span>}
              value={summary.totalRequests}
              prefix={<UserOutlined style={{ color: '#4338ca' }} />}
              valueStyle={{ color: '#312e81', fontWeight: 700 }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card bordered={false} className="kpi-card metric-card-pending">
            <Statistic
              title={<span className="metric-title-pending">Pending Approvals</span>}
              value={summary.pendingApprovals}
              prefix={<ClockCircleOutlined style={{ color: '#b45309' }} />}
              valueStyle={{ color: '#78350f', fontWeight: 700 }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card bordered={false} className="kpi-card metric-card-approved">
            <Statistic
              title={<span className="metric-title-approved">Approved Promotions</span>}
              value={summary.approved}
              prefix={<CheckCircleOutlined style={{ color: '#047857' }} />}
              valueStyle={{ color: '#064e3b', fontWeight: 700 }}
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
            <div className="filter-label">Department</div>
            <Select
              placeholder="All Departments"
              className="w-100"
              allowClear
              showSearch
              optionFilterProp="label"
              value={selectedDept}
              onChange={(val) => setSelectedDept(val ?? null)}
              options={departments.map((d) => ({ label: d.name, value: d.id }))}
            />
          </div>

          <div className="filter-item-200">
            <div className="filter-label">Division</div>
            <Select
              placeholder="All Divisions"
              className="w-100"
              allowClear
              showSearch
              optionFilterProp="label"
              value={selectedDiv}
              onChange={(val) => setSelectedDiv(val ?? null)}
              options={divisions.map((d) => ({ label: d.name, value: d.id }))}
            />
          </div>


          <div className="filter-item-flex">
            <div className="filter-label">Search</div>
            <Input
              placeholder="Search by Emp No or Name..."
              prefix={<SearchOutlined style={{ color: '#94a3b8' }} />}
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              onPressEnter={handleSearch}
              allowClear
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

      {/* Main Tabs and Table */}
      <Card variant="borderless" className="table-card">
        <Tabs
          activeKey={activeTab}
          onChange={handleTabChange}
          items={[
            {
              key: 'PENDING',
              label: `Pending Approvals (${summary.pendingApprovals})`,
              children: (
                <Table
                  rowKey="id"
                  columns={columns}
                  dataSource={promotions}
                  loading={loading}
                  pagination={{
                    current: pagination.current,
                    pageSize: pagination.pageSize,
                    total: pagination.total,
                    showSizeChanger: true,
                    onChange: (page, size) => fetchPromotions(activeTab, page, size)
                  }}
                />
              )
            },
            {
              key: 'APPROVED',
              label: `Approved (${summary.approved})`,
              children: (
                <Table
                  rowKey="id"
                  columns={columns}
                  dataSource={promotions}
                  loading={loading}
                  pagination={{
                    current: pagination.current,
                    pageSize: pagination.pageSize,
                    total: pagination.total,
                    showSizeChanger: true,
                    onChange: (page, size) => fetchPromotions(activeTab, page, size)
                  }}
                />
              )
            },
            {
              key: 'REJECTED',
              label: `Rejected (${summary.rejected})`,
              children: (
                <Table
                  rowKey="id"
                  columns={columns}
                  dataSource={promotions}
                  loading={loading}
                  pagination={{
                    current: pagination.current,
                    pageSize: pagination.pageSize,
                    total: pagination.total,
                    showSizeChanger: true,
                    onChange: (page, size) => fetchPromotions(activeTab, page, size)
                  }}
                />
              )
            }
          ]}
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
                    <div><Text strong style={{ fontSize: 15 }}>{analytics.candidate?.empName}</Text></div>
                    <Text type="secondary" style={{ fontSize: 12 }}>Emp ID: <Text code>{analytics.candidate?.empNo}</Text></Text>
                  </Col>
                  <Col span={12}>
                    <Text type="secondary" style={{ fontSize: 12 }}>Date of Joining & Tenure</Text>
                    <div>
                      <Text strong>
                        {analytics.candidate?.dateOfJoining ? dayjs(analytics.candidate.dateOfJoining).format('DD MMM YYYY') : 'N/A'}
                      </Text>
                    </div>
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      Tenure: {analytics.candidate?.tenureMonths} mos ({analytics.candidate?.tenureDays} days)
                    </Text>
                  </Col>
                  <Col span={12}>
                    <Text type="secondary" style={{ fontSize: 12 }}>Current Grade & Skill</Text>
                    <div>
                      <Tag color="cyan">{analytics.candidate?.currentGradeName || 'Unassigned'}</Tag>
                      <Tag color="blue">{analytics.candidate?.currentSkill || 'Trainee'}</Tag>
                    </div>
                  </Col>
                  <Col span={12}>
                    <Text type="secondary" style={{ fontSize: 12 }}>Current Wage</Text>
                    <div>
                      <Text strong style={{ color: '#0f172a', fontSize: 15 }}>
                        ₹{analytics.candidate?.currentDailyWage ? analytics.candidate.currentDailyWage.toLocaleString() : '0'}/day
                      </Text>
                    </div>
                  </Col>
                </Row>
              </div>

              {/* 90-Day Evidence & Fit Score */}
              <Title level={5} style={{ marginTop: 16, marginBottom: 12 }}>
                <ThunderboltOutlined style={{ color: '#2563eb', marginRight: 6 }} />
                90-Day Evidence Dossier & Intelligent Fit Model
              </Title>

              <Row gutter={[12, 12]} style={{ marginBottom: 16 }}>
                <Col span={6}>
                  <div className="stat-pill">
                    <div className="stat-pill-value" style={{ color: '#2563eb' }}>
                      {analytics.attendance?.attendancePercentage?.toFixed(1)}%
                    </div>
                    <div className="stat-pill-label">90-Day Attendance</div>
                    <div style={{ fontSize: 10, color: '#94a3b8', marginTop: 2 }}>
                      {analytics.attendance?.totalLoggedDays} / {analytics.attendance?.totalExpectedWorkingDays} shifts
                    </div>
                  </div>
                </Col>
                <Col span={6}>
                  <div className="stat-pill">
                    <div className="stat-pill-value" style={{ color: '#059669' }}>
                      {analytics.performance?.averageEfficiency?.toFixed(1)}%
                    </div>
                    <div className="stat-pill-label">Avg Efficiency</div>
                    <div style={{ fontSize: 10, color: '#94a3b8', marginTop: 2 }}>
                      {analytics.performance?.distinctMachinesOperated} machines operated
                    </div>
                  </div>
                </Col>
                <Col span={6}>
                  <div className="stat-pill">
                    <div className="stat-pill-value" style={{ color: '#d97706' }}>
                      {analytics.meritsDemerits?.meritCount} / {analytics.meritsDemerits?.demeritCount}
                    </div>
                    <div className="stat-pill-label">Merits / Demerits</div>
                    <div style={{ fontSize: 10, color: '#94a3b8', marginTop: 2 }}>
                      Performance logs
                    </div>
                  </div>
                </Col>
                <Col span={6}>
                  <div className="stat-pill" style={{ background: '#f8fafc', borderColor: '#cbd5e1' }}>
                    <div className="stat-pill-value" style={{ color: analytics.fitModel?.worthinessScorePercentage >= 70 ? '#15803d' : '#b45309' }}>
                      {analytics.fitModel?.worthinessScorePercentage?.toFixed(1)}%
                    </div>
                    <div className="stat-pill-label">Worthiness Score</div>
                    <div style={{ fontSize: 10, color: '#dc2626', marginTop: 2 }}>
                      Not Rec: {analytics.fitModel?.notRecommendedPercentage?.toFixed(1)}%
                    </div>
                  </div>
                </Col>
              </Row>

              {/* Fit Verdict Banner */}
              <Alert
                message={`Recommendation: ${analytics.fitModel?.fitVerdict}`}
                description={analytics.fitModel?.fitVerdictDescription}
                type={analytics.fitModel?.eligibleForPromotion ? 'success' : 'warning'}
                showIcon
                style={{ marginBottom: 16 }}
              />

              {/* 90-Day Machine & Merits Tabs */}
              <Tabs
                size="small"
                style={{ marginBottom: 20 }}
                items={[
                  {
                    key: 'machines',
                    label: `Daily Machine Logs (${analytics.performance?.dailyMachineLogs?.length || 0})`,
                    children: (
                      <Table
                        size="small"
                        rowKey={(r: any) => `${r.logDate}-${r.machineCode}`}
                        dataSource={analytics.performance?.dailyMachineLogs || []}
                        pagination={{ pageSize: 5 }}
                        columns={[
                          { title: 'Date', dataIndex: 'logDate', key: 'logDate' },
                          { title: 'Shift', dataIndex: 'shiftName', key: 'shiftName' },
                          { title: 'Machine', dataIndex: 'machineName', key: 'machineName' },
                          { title: 'Target', dataIndex: 'targetQuantity', key: 'targetQuantity' },
                          { title: 'Actual', dataIndex: 'actualQuantity', key: 'actualQuantity' },
                          {
                            title: 'Eff %',
                            dataIndex: 'efficiencyPercentage',
                            key: 'efficiencyPercentage',
                            render: (v: number) => (
                              <Tag color={v >= 90 ? 'green' : v >= 75 ? 'blue' : 'orange'}>
                                {v?.toFixed(0)}%
                              </Tag>
                            )
                          }
                        ]}
                      />
                    )
                  },
                  {
                    key: 'merits',
                    label: `Merits & Demerits (${analytics.meritsDemerits?.logs?.length || 0})`,
                    children: (
                      <Table
                        size="small"
                        rowKey="id"
                        dataSource={analytics.meritsDemerits?.logs || []}
                        pagination={{ pageSize: 5 }}
                        columns={[
                          { title: 'Date', dataIndex: 'logDate', key: 'logDate' },
                          {
                            title: 'Type',
                            dataIndex: 'logType',
                            key: 'logType',
                            render: (t: string) => (
                              <Tag color={t === 'MERIT' ? 'success' : 'error'}>{t}</Tag>
                            )
                          },
                          { title: 'Category', dataIndex: 'categoryName', key: 'categoryName' },
                          { title: 'Description', dataIndex: 'description', key: 'description' },
                          { title: 'Logged By', dataIndex: 'loggedByEmpName', key: 'loggedByEmpName' }
                        ]}
                      />
                    )
                  }
                ]}
              />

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

      {/* VIEW / REVIEW PROMOTION DOSSIER DRAWER */}
      <Drawer
        title={
          <Flex justify="space-between" align="center" style={{ width: '100%', paddingRight: 24 }}>
            <span>Worker Promotion Dossier #{selectedPromotion?.id}</span>
            {selectedPromotion && renderLevelBadge(selectedPromotion.currentLevel, selectedPromotion.status)}
          </Flex>
        }
        width={screens.lg ? 840 : '100%'}
        open={isDetailOpen}
        onClose={() => {
          setIsDetailOpen(false);
          setSelectedPromotion(null);
          setActionNotes('');
        }}
        footer={
          selectedPromotion && selectedPromotion.status === 'PENDING' ? (
            <Flex justify="space-between" align="center">
              <Button
                danger
                icon={<CloseOutlined />}
                onClick={() => setIsRejectModalOpen(true)}
              >
                Reject Promotion
              </Button>
              <Flex gap="small">
                <Button onClick={() => setIsDetailOpen(false)}>Close</Button>
                <Button
                  type="primary"
                  icon={<CheckOutlined />}
                  loading={processingAction}
                  style={{ background: '#16a34a' }}
                  onClick={() => handleAction('APPROVE')}
                >
                  Approve Promotion
                </Button>
              </Flex>
            </Flex>
          ) : (
            <Flex justify="flex-end">
              <Button onClick={() => setIsDetailOpen(false)}>Close</Button>
            </Flex>
          )
        }
      >
        {selectedPromotion && (
          <div>
            {/* Candidate & Promotion Comparison Card */}
            <div className="dossier-candidate-card">
              <Row gutter={[16, 12]}>
                <Col span={12}>
                  <Text type="secondary" style={{ fontSize: 12 }}>Employee Name & ID</Text>
                  <div><Text strong style={{ fontSize: 16 }}>{selectedPromotion.empName}</Text></div>
                  <Text code>{selectedPromotion.empNo}</Text> • {selectedPromotion.departmentName}
                </Col>
                <Col span={12}>
                  <Text type="secondary" style={{ fontSize: 12 }}>Branch & Joining</Text>
                  <div><Text strong>{selectedPromotion.branchName || 'Main Plant'}</Text></div>
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    DOJ: {selectedPromotion.dateOfJoining ? dayjs(selectedPromotion.dateOfJoining).format('DD MMM YYYY') : 'N/A'}
                  </Text>
                </Col>
              </Row>

              <Divider style={{ margin: '12px 0' }} />

              <Row gutter={[16, 12]}>
                <Col span={12}>
                  <div style={{ background: '#ffffff', padding: 12, borderRadius: 8, border: '1px solid #e2e8f0' }}>
                    <Text type="secondary" style={{ fontSize: 11, textTransform: 'uppercase' }}>Current Grade & Skill</Text>
                    <div style={{ marginTop: 4 }}>
                      <Tag color="cyan">{selectedPromotion.currentGradeName || 'Unassigned'}</Tag>
                      <Tag color="blue">{selectedPromotion.currentSkill || 'Trainee'}</Tag>
                    </div>
                    <div style={{ marginTop: 6, fontWeight: 700, color: '#334155' }}>
                      ₹{selectedPromotion.currentTotalSalary?.toLocaleString() || 0} / day
                    </div>
                  </div>
                </Col>
                <Col span={12}>
                  <div style={{ background: '#ecfdf5', padding: 12, borderRadius: 8, border: '1px solid #a7f3d0' }}>
                    <Text type="secondary" style={{ fontSize: 11, textTransform: 'uppercase', color: '#047857' }}>Proposed Grade & Skill</Text>
                    <div style={{ marginTop: 4 }}>
                      <Tag color="success">{selectedPromotion.proposedGradeName}</Tag>
                      <Tag color="green">{selectedPromotion.proposedSkill}</Tag>
                    </div>
                    <div style={{ marginTop: 6, fontWeight: 700, color: '#047857' }}>
                      ₹{selectedPromotion.proposedTotalSalary?.toLocaleString() || 0} / day
                      {selectedPromotion.proposedIncrement > 0 && (
                        <span style={{ fontSize: 12, fontWeight: 500, color: '#059669', marginLeft: 6 }}>
                          (+₹{selectedPromotion.proposedIncrement} inc)
                        </span>
                      )}
                    </div>
                  </div>
                </Col>
              </Row>
            </div>

            {/* 4-Tier Approval Hierarchy Stepper */}
            <Title level={5} style={{ marginBottom: 14 }}>
              <SafetyCertificateOutlined style={{ color: '#2563eb', marginRight: 6 }} />
              4-Tier Review & Approval Pipeline
            </Title>

            <Steps
              current={
                selectedPromotion.status === 'APPROVED'
                  ? 4
                  : selectedPromotion.status === 'REJECTED'
                  ? selectedPromotion.currentLevel - 1
                  : selectedPromotion.currentLevel - 1
              }
              status={
                selectedPromotion.status === 'REJECTED'
                  ? 'error'
                  : selectedPromotion.status === 'APPROVED'
                  ? 'finish'
                  : 'process'
              }
              style={{ marginBottom: 20 }}
            >
              <Step
                title="L1: Supervisor"
                description={
                  <div>
                    <div>{selectedPromotion.supervisorName || selectedPromotion.supervisorEmpNo || 'Reporting Mgr 1'}</div>
                    {selectedPromotion.supervisorActionAt && (
                      <div style={{ fontSize: 11, color: '#64748b' }}>
                        {dayjs(selectedPromotion.supervisorActionAt).format('DD MMM, HH:mm')}
                      </div>
                    )}
                  </div>
                }
              />
              <Step
                title="L2: Manager"
                description={
                  <div>
                    <div>{selectedPromotion.managerName || selectedPromotion.managerEmpNo || 'Dept Manager'}</div>
                    {selectedPromotion.managerActionAt && (
                      <div style={{ fontSize: 11, color: '#64748b' }}>
                        {dayjs(selectedPromotion.managerActionAt).format('DD MMM, HH:mm')}
                      </div>
                    )}
                  </div>
                }
              />
              <Step
                title="L3: GM"
                description={
                  <div>
                    <div>{selectedPromotion.gmName || selectedPromotion.gmEmpNo || 'General Manager'}</div>
                    {selectedPromotion.gmActionAt && (
                      <div style={{ fontSize: 11, color: '#64748b' }}>
                        {dayjs(selectedPromotion.gmActionAt).format('DD MMM, HH:mm')}
                      </div>
                    )}
                  </div>
                }
              />
              <Step
                title="L4: MD"
                description={
                  <div>
                    <div>{selectedPromotion.mdName || selectedPromotion.mdEmpNo || 'Managing Director'}</div>
                    {selectedPromotion.mdActionAt && (
                      <div style={{ fontSize: 11, color: '#64748b' }}>
                        {dayjs(selectedPromotion.mdActionAt).format('DD MMM, HH:mm')}
                      </div>
                    )}
                  </div>
                }
              />
            </Steps>

            {/* Notes Log for each level */}
            <div style={{ marginBottom: 20 }}>
              {selectedPromotion.supervisorNotes && (
                <div className="timeline-note-box">
                  <strong>Supervisor Justification:</strong> {selectedPromotion.supervisorNotes}
                </div>
              )}
              {selectedPromotion.managerNotes && (
                <div className="timeline-note-box">
                  <strong>Manager Comments:</strong> {selectedPromotion.managerNotes}
                </div>
              )}
              {selectedPromotion.gmNotes && (
                <div className="timeline-note-box">
                  <strong>GM Comments:</strong> {selectedPromotion.gmNotes}
                </div>
              )}
              {selectedPromotion.mdNotes && (
                <div className="timeline-note-box">
                  <strong>MD Comments:</strong> {selectedPromotion.mdNotes}
                </div>
              )}
              {selectedPromotion.rejectionReason && (
                <Alert
                  type="error"
                  message={`Rejected by ${selectedPromotion.rejectedBy || 'Reviewer'}`}
                  description={selectedPromotion.rejectionReason}
                  style={{ marginTop: 12 }}
                />
              )}
            </div>

            {/* 90-Day Evidence Metrics */}
            <Title level={5} style={{ marginBottom: 12 }}>
              <LineChartOutlined style={{ color: '#2563eb', marginRight: 6 }} />
              90-Day Evidence Snapshot
            </Title>

            <Row gutter={[12, 12]} style={{ marginBottom: 20 }}>
              <Col span={6}>
                <div className="stat-pill">
                  <div className="stat-pill-value" style={{ color: '#2563eb' }}>
                    {selectedPromotion.attendance90dPct?.toFixed(1)}%
                  </div>
                  <div className="stat-pill-label">90-Day Attendance</div>
                  <div style={{ fontSize: 10, color: '#94a3b8' }}>
                    {selectedPromotion.totalLoggedShifts}/{selectedPromotion.expectedShifts || 75} shifts
                  </div>
                </div>
              </Col>
              <Col span={6}>
                <div className="stat-pill">
                  <div className="stat-pill-value" style={{ color: '#059669' }}>
                    {selectedPromotion.avgEfficiency90d?.toFixed(1)}%
                  </div>
                  <div className="stat-pill-label">Efficiency Target</div>
                </div>
              </Col>
              <Col span={6}>
                <div className="stat-pill">
                  <div className="stat-pill-value" style={{ color: '#16a34a' }}>
                    {selectedPromotion.worthinessPct?.toFixed(1)}%
                  </div>
                  <div className="stat-pill-label">Worthiness Score</div>
                </div>
              </Col>
              <Col span={6}>
                <div className="stat-pill">
                  <div className="stat-pill-value" style={{ color: '#dc2626' }}>
                    {selectedPromotion.notRecommendedPct?.toFixed(1)}%
                  </div>
                  <div className="stat-pill-label">Not Recommended</div>
                </div>
              </Col>
            </Row>

            {/* Review Action Input if Pending */}
            {selectedPromotion.status === 'PENDING' && (
              <div style={{ background: '#f8fafc', padding: 16, borderRadius: 10, border: '1px solid #e2e8f0' }}>
                <Title level={5} style={{ margin: '0 0 8px 0' }}>Reviewer Comments / Sign-off Notes</Title>
                <TextArea
                  rows={2}
                  placeholder="Enter endorsement notes for this review stage..."
                  value={actionNotes}
                  onChange={(e) => setActionNotes(e.target.value)}
                />
              </div>
            )}
          </div>
        )}
      </Drawer>

      {/* REJECT MODAL */}
      <Modal
        title="Reject Worker Grade Promotion"
        open={isRejectModalOpen}
        onCancel={() => {
          setIsRejectModalOpen(false);
          setRejectionReason('');
        }}
        onOk={() => handleAction('REJECT')}
        okText="Confirm Rejection"
        okButtonProps={{ danger: true, loading: processingAction }}
      >
        <Paragraph type="secondary">
          Please provide a detailed reason for rejecting this promotion request. This will terminate the request and notify the supervisor.
        </Paragraph>
        <TextArea
          rows={4}
          placeholder="Reason for rejection (e.g., Insufficient attendance consistency, high demerits, requires further training)..."
          value={rejectionReason}
          onChange={(e) => setRejectionReason(e.target.value)}
        />
      </Modal>
    </div>
  );
};

export default WorkerGradePromotion;

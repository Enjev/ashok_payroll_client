import React, { useState, useEffect, useMemo } from 'react';
import {
  Form,
  Select,
  Spin,
  Row,
  Col,
  Typography,
  Tag,
  Divider,
  Card,
  Input,
  Button,
  Alert,
  Tabs,
  Table,
  Flex,
  Breadcrumb,
  message,
  Grid
} from 'antd';
import {
  ThunderboltOutlined,
  RiseOutlined,
  HomeOutlined,
  ArrowLeftOutlined,
  SearchOutlined,
  ReloadOutlined
} from '@ant-design/icons';
import { Link, useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';
import { superAdmin } from '../../../services/api.services';
import './WorkerGradePromotion.css';

const { Text, Title } = Typography;
const { TextArea } = Input;
const { useBreakpoint } = Grid;

const InitiateWorkerPromotion: React.FC = () => {
  const navigate = useNavigate();
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  const [form] = Form.useForm();

  // State
  const [workerEmployees, setWorkerEmployees] = useState<any[]>([]);
  const [workGrades, setWorkGrades] = useState<any[]>([]);
  const [analytics, setAnalytics] = useState<any>(null);
  const [loadingAnalytics, setLoadingAnalytics] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Filters State
  const [filterBranchId, setFilterBranchId] = useState<number | null>(null);
  const [filterDivisionId, setFilterDivisionId] = useState<number | null>(null);
  const [filterDepartmentId, setFilterDepartmentId] = useState<number | null>(null);
  const [filterDesignationId, setFilterDesignationId] = useState<number | null>(null);
  const [filterSalaryCategoryId, setFilterSalaryCategoryId] = useState<number | null>(null);
  const [filterSearchQuery, setFilterSearchQuery] = useState('');

  const [workerCatId, setWorkerCatId] = useState<number | null>(null);

  // Lookups State
  const [branches, setBranches] = useState<any[]>([]);
  const [divisions, setDivisions] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [designations, setDesignations] = useState<any[]>([]);
  const [salaryCategories, setSalaryCategories] = useState<any[]>([]);
  const [loadingEmployees, setLoadingEmployees] = useState(false);

  // Form Watchers
  const watchedGradeId = Form.useWatch('proposedGradeId', form);
  const watchedSkill = Form.useWatch('proposedSkill', form);
  const watchedIncrement = Form.useWatch('incrementSalary', form);

  const isMultiskill = watchedSkill === 'Multiskill';

  // Departments filtered by selected division
  const filteredDepartments = useMemo(() => {
    if (!filterDivisionId) return departments;
    return departments.filter((d: any) => !d.parentId || d.parentId === filterDivisionId);
  }, [departments, filterDivisionId]);

  useEffect(() => {
    fetchLookups();
  }, []);

  const extractApiData = (res: any) => {
    if (!res) return [];
    if (Array.isArray(res)) return res;
    if (res.data !== undefined && Array.isArray(res.data)) return res.data;
    if (res.data !== undefined && res.data.content !== undefined && Array.isArray(res.data.content)) return res.data.content;
    return res;
  };

  const fetchLookups = async () => {
    try {
      const [
        catRes,
        gradeRes,
        branchRes,
        deptRes,
        desigRes,
        divRes,
        salaryCatRes
      ] = await Promise.allSettled([
        superAdmin.getAllCategories(),
        superAdmin.searchWorkGrade('', 0, 1000),
        superAdmin.getActiveBranches(),
        superAdmin.getCommonLookups('DEPT'),
        superAdmin.getCommonLookups('DESG'),
        superAdmin.getDivisions(),
        superAdmin.getAllCategories()
      ]);

      let catId = 2; // default worker category id
      if (catRes.status === 'fulfilled') {
        const rawCats = extractApiData(catRes.value);
        const workerCat = rawCats.find((c: any) =>
          (c.categoryName || c.name || '').trim().toLowerCase() === 'worker'
        );
        catId = workerCat?.id ?? workerCat?.lookupId ?? 2;
        setWorkerCatId(catId);
      }

      if (gradeRes.status === 'fulfilled') {
        setWorkGrades(extractApiData(gradeRes.value));
      }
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
      if (desigRes.status === 'fulfilled') {
        setDesignations(extractApiData(desigRes.value).map((d: any) => ({ id: d.lookupId || d.id, name: d.lookupValue || d.name })));
      }
      if (divRes.status === 'fulfilled') {
        setDivisions(extractApiData(divRes.value).map((d: any) => ({ id: d.lookupId || d.id, name: d.lookupValue || d.name })));
      }
      if (salaryCatRes.status === 'fulfilled') {
        setSalaryCategories(extractApiData(salaryCatRes.value).map((c: any) => ({ id: c.categoryId || c.id, name: c.categoryName || c.name })));
      }

      // Initial Fetch of Employees
      fetchEmployees(catId);
    } catch (err) {
      console.error('Failed to load lookups:', err);
    }
  };

  const fetchEmployees = async (catId?: number) => {
    setLoadingEmployees(true);
    try {
      const payload: any = {
        gridProperties: { pageNumber: 1, pageSize: 2000 },
        categoryId: catId || workerCatId,
        branchId: filterBranchId,
        divisionId: filterDivisionId,
        departmentId: filterDepartmentId,
        designationId: filterDesignationId,
        salaryCategoryId: filterSalaryCategoryId,
      };
      if (filterSearchQuery.trim()) {
        payload.search = filterSearchQuery.trim();
      }

      const empRes = await superAdmin.getAllEmployees(payload);
      const list = empRes.content ?? empRes.data?.content ?? [];
      setWorkerEmployees(list);
    } catch (err) {
      console.error('Failed to fetch employees:', err);
      message.error('Failed to load employee list');
    } finally {
      setLoadingEmployees(false);
    }
  };

  const handleResetFilters = async () => {
    setFilterBranchId(null);
    setFilterDivisionId(null);
    setFilterDepartmentId(null);
    setFilterDesignationId(null);
    setFilterSalaryCategoryId(null);
    setFilterSearchQuery('');
    setAnalytics(null);
    form.resetFields();

    setLoadingEmployees(true);
    try {
      const payload: any = {
        gridProperties: { pageNumber: 1, pageSize: 2000 },
        categoryId: workerCatId
      };
      const empRes = await superAdmin.getAllEmployees(payload);
      setWorkerEmployees(empRes.content ?? empRes.data?.content ?? []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingEmployees(false);
    }
  };

  const handleWorkerSelected = async (empNo: string) => {
    setAnalytics(null);
    if (!empNo) {
      form.setFieldsValue({ empNo: undefined });
      return;
    }
    form.setFieldsValue({ empNo });

    setLoadingAnalytics(true);
    try {
      const res = await superAdmin.getWorkerPromotionAnalytics(empNo);
      if (res && res.data) {
        setAnalytics(res.data);
      }
    } catch (err) {
      console.error(err);
      message.error("Failed to load worker's 90-day analytics.");
    } finally {
      setLoadingAnalytics(false);
    }
  };

  const computedProposedSalary = useMemo(() => {
    if (!analytics || !watchedGradeId) return 0;
    const grade = workGrades.find((g: any) => (g.workGradeId || g.id) === watchedGradeId);
    let base = grade ? (grade.salary || grade.dailyWage || 0) : 0;
    if (isMultiskill && watchedIncrement) {
      base += Number(watchedIncrement);
    }
    return base;
  }, [analytics, watchedGradeId, isMultiskill, watchedIncrement, workGrades]);

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      setSubmitting(true);

      const requestPayload = {
        empNo: values.empNo,
        proposedGradeId: values.proposedGradeId,
        proposedSkill: values.proposedSkill,
        additionalWorkGradeIds: isMultiskill ? values.additionalWorkGradeIds : [],
        incrementSalary: isMultiskill ? Number(values.incrementSalary) : 0,
        supervisorNotes: values.supervisorNotes
      };

      await superAdmin.createWorkerPromotion(requestPayload);
      message.success('Promotion request submitted successfully!');
      navigate(-1);
    } catch (err: any) {
      if (err.errorFields) return; // Validation failed
      console.error(err);
      message.error(err.response?.data?.message || 'Failed to submit promotion request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="worker-promotion-container">
      {/* Top Header Row */}
      <Row className="header-row">
        <Col span={24}>
          {isMobile ? (
            <Flex vertical gap="middle">
              <Flex justify="space-between" align="center">
                <span
                  onClick={() => navigate(-1)}
                  className="shift-back-link"
                >
                  <ArrowLeftOutlined /> Back
                </span>
              </Flex>
              <div>
                <Title level={3} style={{ margin: 0 }}>
                  Initiate Grade Promotion
                </Title>
                <Breadcrumb
                  style={{ marginTop: 4 }}
                  items={[
                    { title: <Link to="/"><HomeOutlined /></Link> },
                    { title: <Link to="/employee">Employees</Link> },
                    { title: <Link to="/employee/worker-promotion">Worker Promotion</Link> },
                    { title: 'Initiate Promotion' }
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
                    Initiate Grade Promotion
                  </Title>
                  <Breadcrumb
                    className="breadcrumb-nav"
                    items={[
                      { title: <Link to="/"><HomeOutlined /></Link> },
                      { title: <Link to="/employee">Employees</Link> },
                      { title: <Link to="/employee/worker-promotion">Worker Promotion</Link> },
                      { title: 'Initiate Promotion' }
                    ]}
                  />
                </div>
              </Flex>
            </Flex>
          )}
        </Col>
      </Row>

      <Form form={form} layout="vertical">
        {/* Horizontal Filter Bar with Integrated Worker Select */}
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
                value={filterBranchId}
                onChange={setFilterBranchId}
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
                value={filterDivisionId}
                onChange={(val) => {
                  setFilterDivisionId(val);
                  setFilterDepartmentId(null);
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
                value={filterDepartmentId}
                onChange={setFilterDepartmentId}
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
                value={filterDesignationId}
                onChange={setFilterDesignationId}
                options={designations.map((d) => ({ label: d.name, value: d.id }))}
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
                value={filterSalaryCategoryId}
                onChange={setFilterSalaryCategoryId}
                options={salaryCategories.map((c) => ({ label: c.name, value: c.id }))}
              />
            </div>

            <div className="filter-item-flex">
              <div className="filter-label">
                Select Worker Employee ({workerEmployees.length} Available)
              </div>
              <Form.Item
                name="empNo"
                noStyle
                rules={[{ required: true, message: 'Please select a worker employee' }]}
              >
                <Select
                  showSearch
                  placeholder="Select or search worker by ID or Name..."
                  className="w-100"
                  optionFilterProp="label"
                  onChange={handleWorkerSelected}
                  loading={loadingEmployees}
                  allowClear
                  options={workerEmployees.map((e: any) => ({
                    value: e.empNo,
                    label: `${e.empNo} - ${e.firstName || ''} ${e.lastName || ''} (${e.department || 'Worker'})`
                  }))}
                />
              </Form.Item>
            </div>

            <div className="filter-actions">
              <Button
                type="primary"
                icon={<SearchOutlined />}
                onClick={() => fetchEmployees()}
                loading={loadingEmployees}
                className="h-32"
              >
                Apply
              </Button>
              <Button
                icon={<ReloadOutlined />}
                onClick={handleResetFilters}
                className="h-32"
              >
                Reset
              </Button>
            </div>
          </div>
        </Card>

        {/* Main Form Section */}
        <Card variant="borderless" className="table-card">
          {loadingAnalytics && (
            <div style={{ textAlign: 'center', padding: '30px 0' }}>
              <Spin tip="Loading 90-day attendance, machine logs & intelligent fit model..." />
            </div>
          )}

          {!analytics && !loadingAnalytics && (
            <div style={{ textAlign: 'center', padding: '40px 0', color: '#64748b' }}>
              <Text type="secondary">
                Please select a worker employee from the filter bar above to view their 90-day dossier and initiate promotion proposal.
              </Text>
            </div>
          )}

          {analytics && (
            <>
              {/* Candidate Snapshot Card */}
              <div className="dossier-candidate-card" style={{ marginBottom: 24 }}>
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

              <Flex justify="flex-end" gap="small" style={{ marginTop: 24 }}>
                <Button onClick={() => navigate(-1)}>Cancel</Button>
                <Button
                  type="primary"
                  onClick={handleSubmit}
                  loading={submitting}
                  disabled={!analytics}
                >
                  Submit for Approval
                </Button>
              </Flex>
            </>
          )}
        </Card>
      </Form>
    </div>
  );
};

export default InitiateWorkerPromotion;

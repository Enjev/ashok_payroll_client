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
  Table,
  Flex,
  Breadcrumb,
  Grid
} from 'antd';
import {
  RiseOutlined,
  HomeOutlined,
  ArrowLeftOutlined,
  SearchOutlined,
  ReloadOutlined,
  UserOutlined,
  CheckOutlined
} from '@ant-design/icons';
import { Link, useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';
import { superAdmin } from '../../../services/api.services';
import toastService from '../../../utils/toastService';
import './WorkerGradePromotion.css';
import { fetchAllPages } from '../../../utils/fetchAllPages';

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
  const [loadingEmployees, setLoadingEmployees] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [selectedEmpNo, setSelectedEmpNo] = useState<string>('');
  const [selectedWorkerRecord, setSelectedWorkerRecord] = useState<any>(null);
  const [employeePagination, setEmployeePagination] = useState({ current: 1, pageSize: 5, total: 0 });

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
        fetchAllPages((p, s) => superAdmin.searchWorkGrade('', p, s)),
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

      // Note: Employees are NOT loaded on initial load to avoid heavy 2000-record fetches.
      // Workers will be fetched when searched via the search bar and filters.
    } catch (err) {
      console.error('Failed to load lookups:', err);
    }
  };

  const fetchEmployees = async (page: number = 1, size: number = 5) => {
    setLoadingEmployees(true);
    setHasSearched(true);
    try {
      const payload: any = {
        gridProperties: { pageNumber: page, pageSize: size },
        categoryId: workerCatId,
        status: 'ACTIVE',
        ...(filterBranchId && { branchId: filterBranchId }),
        ...(filterDivisionId && { divisionId: filterDivisionId }),
        ...(filterDepartmentId && { departmentId: filterDepartmentId }),
        ...(filterDesignationId && { designationId: filterDesignationId }),
        ...(filterSalaryCategoryId && { salaryCategoryId: filterSalaryCategoryId }),
      };
      if (filterSearchQuery && filterSearchQuery.trim()) {
        payload.search = { searchTerm: filterSearchQuery.trim() };
      }

      const empRes = await superAdmin.getAllEmployees(payload);
      const list = empRes.content ?? empRes.data?.content ?? [];
      const total = empRes.totalElements ?? empRes.data?.totalElements ?? list.length;
      setWorkerEmployees(list);
      setEmployeePagination({ current: page, pageSize: size, total });
    } catch (err) {
      console.error('Failed to fetch employees:', err);
      toastService.error('Failed to load employee list');
      setWorkerEmployees([]);
    } finally {
      setLoadingEmployees(false);
    }
  };

  const handleResetFilters = () => {
    setFilterBranchId(null);
    setFilterDivisionId(null);
    setFilterDepartmentId(null);
    setFilterDesignationId(null);
    setFilterSalaryCategoryId(null);
    setFilterSearchQuery('');
    setWorkerEmployees([]);
    setHasSearched(false);
    setSelectedEmpNo('');
    setSelectedWorkerRecord(null);
    setAnalytics(null);
    form.resetFields();
  };

  const handleWorkerSelected = async (empNo: string, record?: any) => {
    if (!empNo) {
      form.setFieldsValue({ empNo: undefined });
      setSelectedEmpNo('');
      setSelectedWorkerRecord(null);
      setAnalytics(null);
      return;
    }
    form.setFieldsValue({ empNo });
    setSelectedEmpNo(empNo);
    const workerRec = record || workerEmployees.find((e: any) => e.empNo === empNo);
    if (workerRec) {
      setSelectedWorkerRecord(workerRec);
    }

    setLoadingAnalytics(true);
    try {
      const res = await superAdmin.getWorkerPromotionAnalytics(empNo);
      if (res && res.data) {
        const data = res.data;
        setAnalytics(data);
        form.setFieldsValue({
          proposedSkill: data.currentSkill || data.candidate?.currentSkill || 'Skilled',
          proposedGradeId: undefined,
          additionalWorkGradeIds: [],
          incrementSalary: 0
        });
      }
    } catch (err) {
      console.error(err);
      toastService.error("Failed to load worker's 90-day analytics.");
      setAnalytics(null);
    } finally {
      setLoadingAnalytics(false);
    }
  };

  const computedProposedSalary = useMemo(() => {
    if (!watchedGradeId) return 0;
    const grade = workGrades.find((g: any) => (g.workGradeId || g.id) === watchedGradeId);
    let base = grade ? (grade.salary || grade.dailyWage || 0) : 0;
    if (isMultiskill && watchedIncrement) {
      base += Number(watchedIncrement);
    }
    return base;
  }, [watchedGradeId, isMultiskill, watchedIncrement, workGrades]);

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
      toastService.success('Promotion request submitted successfully!');
      navigate(-1);
    } catch (err: any) {
      if (err.errorFields) return; // Validation failed
      console.error(err);
      const errorMsg = typeof err === 'string' ? err : err?.response?.data?.message || err?.message || 'Failed to submit promotion request.';
      toastService.error(errorMsg);
    } finally {
      setSubmitting(false);
    }
  };

  const employeeColumns = [
    {
      title: 'Emp ID',
      dataIndex: 'empNo',
      key: 'empNo',
      width: 110,
      render: (text: string) => <Text strong style={{ color: '#2563eb' }}>{text}</Text>
    },
    {
      title: 'Emp Name',
      key: 'name',
      render: (_: any, r: any) => {
        const fullName = r.empName || [r.firstName, r.lastName].filter(Boolean).join(' ') || '-';
        return (
          <Flex align="center" gap="small">
            <UserOutlined style={{ color: '#64748b' }} />
            <Text strong>{fullName}</Text>
          </Flex>
        );
      }
    },
    {
      title: 'Division',
      key: 'division',
      render: (_: any, r: any) => {
        const directDiv = typeof r.division === 'object' ? r.division?.lookupValue : (r.divisionName || r.division);
        if (directDiv) return directDiv;

        // If department lookup is known, check if it maps to a parent division
        const deptVal = typeof r.department === 'object' ? (r.department?.lookupValue || r.department?.name) : r.department;
        if (deptVal) {
          const matchedDept = departments.find(d =>
            String(d.name).trim().toLowerCase() === String(deptVal).trim().toLowerCase()
          );
          if (matchedDept && matchedDept.parentId) {
            const matchedDiv = divisions.find(dv => String(dv.id) === String(matchedDept.parentId));
            if (matchedDiv) return matchedDiv.name;
          }
        }
        return '-';
      }
    },
    {
      title: 'Department',
      dataIndex: 'department',
      key: 'department',
      render: (v: any) => {
        const dept = typeof v === 'object' ? (v?.lookupValue || v?.name) : v;
        return dept || '-';
      }
    },
    {
      title: 'Designation',
      dataIndex: 'designation',
      key: 'designation',
      render: (v: any) => {
        const desig = typeof v === 'object' ? (v?.lookupValue || v?.name) : v;
        return <Tag color="cyan">{desig || 'Worker'}</Tag>;
      }
    },
    {
      title: 'Action',
      key: 'action',
      width: 150,
      align: 'center' as const,
      render: (_: any, r: any) => {
        const isSelected = selectedEmpNo === r.empNo;
        return (
          <Button
            type={isSelected ? 'primary' : 'default'}
            size="small"
            icon={isSelected ? <CheckOutlined /> : <RiseOutlined />}
            onClick={() => handleWorkerSelected(r.empNo, r)}
            style={isSelected ? { backgroundColor: '#16a34a', borderColor: '#16a34a' } : {}}
          >
            {isSelected ? 'Selected' : 'Select Worker'}
          </Button>
        );
      }
    }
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
                    Initiate Grade Promotion
                  </Title>
                  <Breadcrumb
                    style={{ marginTop: 4 }}
                    items={[
                      { title: <Link to="/"><HomeOutlined /></Link> },
                      { title: <Link to="/employee/worker-promotion">Worker Promotion</Link> },
                      { title: 'Initiate Promotion' }
                    ]}
                  />
                </div>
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
                    Initiate Grade Promotion
                  </Title>
                  <Breadcrumb
                    className="breadcrumb-nav"
                    items={[
                      { title: <Link to="/"><HomeOutlined /></Link> },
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
        {/* Hidden Form Item to register empNo with Form validation */}
        <Form.Item name="empNo" hidden rules={[{ required: true, message: 'Please select a worker from the grid below' }]}>
          <Input />
        </Form.Item>

        {/* Horizontal Filter Bar with Normal Search Input */}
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

            <div className="filter-item-200">
              <div className="filter-label">Search Employee</div>
              <Input
                placeholder="Search by Emp No or Name..."
                prefix={<SearchOutlined style={{ color: '#94a3b8' }} />}
                value={filterSearchQuery}
                onChange={(e) => setFilterSearchQuery(e.target.value)}
                onPressEnter={() => fetchEmployees(1, employeePagination.pageSize)}
                allowClear
                autoComplete="off"
                className="w-100 h-32"
              />
            </div>

            <div className="filter-actions">
              <Button
                type="primary"
                icon={<SearchOutlined />}
                onClick={() => fetchEmployees(1, employeePagination.pageSize)}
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

        {/* WORKER SEARCH RESULTS GRID VIEW */}
        {!hasSearched && (
          <Card
            variant="borderless"
            style={{
              marginBottom: 24,
              textAlign: 'center',
              padding: '36px 16px',
              background: '#f8fafc',
              borderRadius: 10,
              border: '1px dashed #cbd5e1'
            }}
          >
            <UserOutlined style={{ fontSize: 36, color: '#94a3b8', marginBottom: 12 }} />
            <Title level={5} style={{ color: '#334155', margin: 0 }}>
              Search Workers for Grade Promotion
            </Title>
            <Text type="secondary" style={{ fontSize: 13, display: 'block', marginTop: 4 }}>
              Enter an Employee ID or Name above and click <b>Apply</b> to display eligible workers in the grid view.
            </Text>
          </Card>
        )}

        {/* The picker collapses once a worker is chosen.
            It used to stay open above the selected worker's form, so the page kept offering a
            choice that had already been made and pushed the form the user actually needed below
            the fold. "Change Worker" clears the selection, which brings this back. */}
        {hasSearched && !selectedEmpNo && (
          <Card variant="borderless" className="table-card" style={{ marginBottom: 24 }}>
            <Flex justify="space-between" align="center" style={{ marginBottom: 12 }}>
              <Title level={5} style={{ margin: 0, fontWeight: 600, color: '#0f172a' }}>
                Eligible Workers ({employeePagination.total})
              </Title>
            </Flex>
            <Table
              size="small"
              rowKey="empNo"
              columns={employeeColumns}
              dataSource={workerEmployees}
              loading={loadingEmployees}
              pagination={{
                current: employeePagination.current,
                pageSize: employeePagination.pageSize,
                total: employeePagination.total,
                showSizeChanger: true,
                pageSizeOptions: ['5', '10', '20'],
                onChange: (page, size) => fetchEmployees(page, size)
              }}
              rowClassName={(record) => (record.empNo === selectedEmpNo ? 'selected-worker-row' : '')}
            />
          </Card>
        )}

        {/* Main Form Section */}
        {selectedEmpNo && (
          <Card variant="borderless" className="table-card">
            <Alert
              type="info"
              showIcon
              message={
                <Flex justify="space-between" align="center" wrap="wrap" gap="small">
                  <span>
                    <b>Selected Worker for Promotion:</b> {analytics?.empName || selectedWorkerRecord?.empName || ([selectedWorkerRecord?.firstName, selectedWorkerRecord?.lastName].filter(Boolean).join(' ')) || selectedEmpNo} (<Text code>{selectedEmpNo}</Text>)
                  </span>
                  <Button
                    size="small"
                    onClick={() => {
                      setSelectedEmpNo('');
                      setSelectedWorkerRecord(null);
                      setAnalytics(null);
                      form.setFieldsValue({ empNo: undefined });
                    }}
                  >
                    Change Worker
                  </Button>
                </Flex>
              }
              style={{ marginBottom: 16 }}
            />

            {loadingAnalytics && (
              <div style={{ textAlign: 'center', padding: '30px 0' }}>
                <Spin tip="Loading 90-day attendance, machine logs & intelligent fit model..." />
              </div>
            )}

            {!analytics && !loadingAnalytics && (
              <div style={{ textAlign: 'center', padding: '40px 0', color: '#64748b' }}>
                <Text type="secondary">
                  Loading worker analytics...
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
                      <div>
                        <Text strong style={{ fontSize: 15 }}>
                          {analytics?.empName || analytics?.candidate?.empName || selectedWorkerRecord?.empName || ([selectedWorkerRecord?.firstName, selectedWorkerRecord?.lastName].filter(Boolean).join(' ')) || '-'}
                        </Text>
                      </div>
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        Emp ID: <Text code>{analytics?.empNo || analytics?.candidate?.empNo || selectedWorkerRecord?.empNo || selectedEmpNo}</Text>
                      </Text>
                    </Col>
                    <Col span={12}>
                      <Text type="secondary" style={{ fontSize: 12 }}>Date of Joining & Tenure</Text>
                      <div>
                        <Text strong>
                          {(analytics?.dateOfJoining || analytics?.candidate?.dateOfJoining || selectedWorkerRecord?.dateOfJoining)
                            ? dayjs(analytics?.dateOfJoining || analytics?.candidate?.dateOfJoining || selectedWorkerRecord?.dateOfJoining).format('DD MMM YYYY')
                            : 'N/A'}
                        </Text>
                      </div>
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        Tenure: {analytics?.tenureText || (analytics?.candidate?.tenureMonths !== undefined ? `${analytics.candidate.tenureMonths} mos (${analytics.candidate.tenureDays || 0} days)` : 'N/A')}
                      </Text>
                    </Col>
                    <Col span={12}>
                      <Text type="secondary" style={{ fontSize: 12 }}>Current Skill & Grade Metrics</Text>
                      {(() => {
                        const gradeName = analytics?.currentGradeName || analytics?.candidate?.currentGradeName || selectedWorkerRecord?.gradeAssigned;
                        const currentGradeObj = workGrades.find((g: any) => (g.grade || g.gradeName) === gradeName);
                        const currentCapacity = analytics?.candidate?.workCapacityName || currentGradeObj?.workCapacityName || 'Standard';
                        const currentEfficiency = analytics?.candidate?.efficiency ?? currentGradeObj?.efficiency ?? 80;
                        const additionalGradeNames: string[] = analytics?.currentAdditionalGradeNames || [];
                        return (
                          <>
                            <Flex align="center" gap="small" style={{ marginTop: 4, flexWrap: 'wrap' }}>
                              <Tag color="blue" style={{ margin: 0 }}>{analytics?.currentSkill || analytics?.candidate?.currentSkill || 'Trainee'}</Tag>
                              <Tag color="cyan" style={{ margin: 0 }}>{gradeName || 'Unassigned'}</Tag>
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
                          ₹{Number(analytics?.currentTotalSalary ?? analytics?.currentBaseSalary ?? analytics?.candidate?.currentDailyWage ?? selectedWorkerRecord?.gradeSalary ?? 0).toLocaleString()}/day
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
                  {(() => {
                    const currentDailyWage = Number(analytics?.currentTotalSalary ?? analytics?.currentBaseSalary ?? analytics?.candidate?.currentDailyWage ?? selectedWorkerRecord?.gradeSalary ?? 0);
                    return currentDailyWage > 0 && computedProposedSalary > currentDailyWage ? (
                      <Tag color="green" style={{ fontSize: 13, padding: '4px 8px' }}>
                        +₹{(computedProposedSalary - currentDailyWage).toFixed(0)} increase
                      </Tag>
                    ) : null;
                  })()}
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
      )}
      </Form>
    </div>
  );
};

export default InitiateWorkerPromotion;

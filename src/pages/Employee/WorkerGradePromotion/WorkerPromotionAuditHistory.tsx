import React, { useState, useEffect, useMemo } from 'react';
import {
  Card,
  Table,
  Tag,
  Typography,
  Breadcrumb,
  Input,
  Flex,
  Button,
  Row,
  Col,
  Select,
  Tooltip,
  Grid
} from 'antd';
import {
  SearchOutlined,
  ArrowLeftOutlined,
  HomeOutlined,
  ReloadOutlined,
  EyeOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  CloseCircleOutlined
} from '@ant-design/icons';
import { Link, useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';
import { superAdmin } from '../../../services/api.services';
import toastService from '../../../utils/toastService';
import './WorkerGradePromotion.css';

const { Title, Text } = Typography;
const { useBreakpoint } = Grid;

const WorkerPromotionAuditHistory: React.FC = () => {
  const navigate = useNavigate();
  const screens = useBreakpoint();
  const isMobile = !screens.md;

  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [pagination, setPagination] = useState({ current: 1, pageSize: 10, total: 0 });

  // Filters
  const [searchText, setSearchText] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<string>('');
  const [selectedBranch, setSelectedBranch] = useState<number | null>(null);
  const [selectedDiv, setSelectedDiv] = useState<number | null>(null);
  const [selectedDept, setSelectedDept] = useState<number | null>(null);

  // Lookups
  const [branches, setBranches] = useState<any[]>([]);
  const [divisions, setDivisions] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);

  const filteredDepartments = useMemo(() => {
    if (!selectedDiv) return departments;
    return departments.filter((d: any) => !d.parentId || d.parentId === selectedDiv);
  }, [departments, selectedDiv]);

  const extractApiData = (res: any) => {
    if (!res) return [];
    if (Array.isArray(res)) return res;
    if (res.data !== undefined && Array.isArray(res.data)) return res.data;
    if (res.data !== undefined && res.data.content !== undefined && Array.isArray(res.data.content)) return res.data.content;
    return res;
  };

  const fetchLookups = async () => {
    try {
      const [branchRes, deptRes, divRes] = await Promise.allSettled([
        superAdmin.getActiveBranches(),
        superAdmin.getCommonLookups('DEPT'),
        superAdmin.getDivisions()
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
    } catch (err) {
      console.error('Failed to load audit history lookups:', err);
    }
  };

  const fetchHistory = async (
    page = pagination.current,
    pageSize = pagination.pageSize,
    search = searchText,
    status = selectedStatus,
    branchId = selectedBranch,
    divId = selectedDiv,
    deptId = selectedDept
  ) => {
    setLoading(true);
    try {
      const filters = {
        branchId,
        divisionId: divId,
        departmentId: deptId
      };
      const res = await superAdmin.searchWorkerPromotions(search, status, page - 1, pageSize, filters);
      if (res && res.data) {
        setData(res.data.content || []);
        setPagination({
          current: (res.data.page ?? 0) + 1,
          pageSize: res.data.size ?? pageSize,
          total: res.data.totalElements || 0
        });
      }
    } catch (err: any) {
      toastService.error(typeof err === 'string' ? err : 'Failed to load audit history.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLookups();
    fetchHistory(1, 10, '', '', null, null, null);
  }, []);

  const handleSearch = () => {
    fetchHistory(1, pagination.pageSize);
  };

  const handleReset = () => {
    setSearchText('');
    setSelectedStatus('');
    setSelectedBranch(null);
    setSelectedDiv(null);
    setSelectedDept(null);
    fetchHistory(1, pagination.pageSize, '', '', null, null, null);
  };

  const handleTableChange = (pag: any) => {
    fetchHistory(pag.current, pag.pageSize);
  };

  const columns = [
    {
      title: 'Emp ID',
      key: 'empNo',
      dataIndex: 'empNo',
      render: (text: string) => <Text code>{text}</Text>
    },
    {
      title: 'Employee Name',
      key: 'empName',
      dataIndex: 'empName',
      render: (text: string) => <Text strong style={{ color: '#1e293b' }}>{text}</Text>
    },
    {
      title: 'Department',
      key: 'departmentName',
      dataIndex: 'departmentName',
      render: (text: string) => <span style={{ color: '#64748b' }}>{text || 'Worker'}</span>
    },
    {
      title: 'Grade Progression',
      key: 'gradeChange',
      render: (_: any, record: any) => (
        <Flex align="center" gap="small">
          <Tag color="cyan">{record.currentGradeName || 'Unassigned'}</Tag>
          <span style={{ color: '#94a3b8' }}>→</span>
          <Tag color="blue">{record.proposedGradeName || '-'}</Tag>
        </Flex>
      )
    },
    {
      title: 'Request Date',
      dataIndex: 'requestDate',
      key: 'requestDate',
      render: (text: string) => (text ? dayjs(text).format('DD MMM YYYY') : '-')
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => {
        if (status === 'APPROVED') {
          return <Tag color="success" icon={<CheckCircleOutlined />}>APPROVED</Tag>;
        }
        if (status === 'REJECTED') {
          return <Tag color="error" icon={<CloseCircleOutlined />}>REJECTED</Tag>;
        }
        return <Tag color="orange" icon={<ClockCircleOutlined />}>PENDING</Tag>;
      }
    },
    {
      title: 'Workflow Detail / Reason',
      key: 'actionedBy',
      render: (_: any, record: any) => {
        if (record.status === 'REJECTED') {
          return (
            <div>
              <div style={{ fontSize: 12, color: '#dc2626', fontWeight: 500 }}>
                Rejected by: {record.rejectedBy || 'Approver'}
              </div>
              {record.rejectionReason && (
                <div style={{ fontSize: 11, color: '#b91c1c', marginTop: 2 }}>
                  "{record.rejectionReason}"
                </div>
              )}
            </div>
          );
        }
        if (record.status === 'APPROVED') {
          return <Text type="success" style={{ fontSize: 12, fontWeight: 500 }}>Approved by MD</Text>;
        }
        return <Text type="secondary" style={{ fontSize: 12 }}>Level {record.currentLevel} Pending Review</Text>;
      }
    },
    {
      title: 'Action',
      key: 'action',
      align: 'center' as const,
      render: (_: any, record: any) => (
        <Tooltip title="View 90-Day Dossier & Timeline">
          <Button
            type="text"
            size="small"
            icon={<EyeOutlined style={{ color: '#2563eb', fontSize: 16 }} />}
            onClick={() => navigate(`/employee/worker-promotion/dossier/${record.id}`)}
          />
        </Tooltip>
      )
    }
  ];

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
                  Promotion Audit History
                </Title>
                <Breadcrumb
                  style={{ marginTop: 4 }}
                  items={[
                    { title: <Link to="/"><HomeOutlined /></Link> },
                    { title: <Link to="/employee">Employees</Link> },
                    { title: <Link to="/employee/worker-promotion">Worker Promotion</Link> },
                    { title: 'Audit History' }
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
                    Promotion Audit History
                  </Title>
                  <Breadcrumb
                    className="breadcrumb-nav"
                    items={[
                      { title: <Link to="/"><HomeOutlined /></Link> },
                      { title: <Link to="/employee">Employees</Link> },
                      { title: <Link to="/employee/worker-promotion">Worker Promotion</Link> },
                      { title: 'Audit History' }
                    ]}
                  />
                </div>
              </Flex>
            </Flex>
          )}
        </Col>
      </Row>

      {/* Filter Bar */}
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
            <div className="filter-label">Status</div>
            <Select
              placeholder="All Status"
              className="w-100"
              allowClear
              value={selectedStatus || undefined}
              onChange={(val) => setSelectedStatus(val || '')}
              options={[
                { label: 'All Status', value: '' },
                { label: 'Pending', value: 'PENDING' },
                { label: 'Approved', value: 'APPROVED' },
                { label: 'Rejected', value: 'REJECTED' }
              ]}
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

      {/* Audit History Table Card */}
      <Card variant="borderless" className="table-card">
        <Table
          rowKey="id"
          columns={columns}
          dataSource={data}
          loading={loading}
          pagination={{
            current: pagination.current,
            pageSize: pagination.pageSize,
            total: pagination.total,
            showSizeChanger: true,
            onChange: (page, size) => fetchHistory(page, size)
          }}
          onChange={handleTableChange}
          scroll={{ x: 1000 }}
        />
      </Card>
    </div>
  );
};

export default WorkerPromotionAuditHistory;

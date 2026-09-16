import React, { useState, useEffect } from 'react';
import { Card, Table, Tag, Typography, Breadcrumb, Input, Flex, Button } from 'antd';
import { SearchOutlined, ArrowLeftOutlined, HistoryOutlined } from '@ant-design/icons';
import { Link, useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';
import { superAdmin } from '../../../services/api.services';
import toastService from '../../../utils/toastService';

const { Title, Text } = Typography;

const WorkerPromotionAuditHistory: React.FC = () => {
  const navigate = useNavigate();
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [pagination, setPagination] = useState({ current: 1, pageSize: 10, total: 0 });

  const fetchHistory = async (page = 1, pageSize = 10, searchText = search) => {
    setLoading(true);
    try {
      const res = await superAdmin.searchWorkerPromotions(searchText, "", page - 1, pageSize);
      if (res && res.data) {
        setData(res.data.content || []);
        setPagination({
          current: page,
          pageSize: pageSize,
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
    fetchHistory(pagination.current, pagination.pageSize, search);
  }, []);

  const handleTableChange = (pag: any) => {
    fetchHistory(pag.current, pag.pageSize, search);
  };

  const handleSearch = (value: string) => {
    setSearch(value);
    fetchHistory(1, pagination.pageSize, value);
  };

  const columns = [
    {
      title: 'Request Date',
      dataIndex: 'requestDate',
      key: 'requestDate',
      render: (text: string) => text ? dayjs(text).format('DD MMM YYYY') : '-',
    },
    {
      title: 'Employee',
      key: 'employee',
      render: (_: any, record: any) => (
        <div>
          <div style={{ fontWeight: 500, color: '#0f172a' }}>{record.empName}</div>
          <div style={{ fontSize: 12, color: '#64748b' }}>ID: {record.empNo}</div>
        </div>
      ),
    },
    {
      title: 'Grade Change',
      key: 'gradeChange',
      render: (_: any, record: any) => (
        <Flex align="center" gap="small">
          <Tag>{record.currentGradeName || '-'}</Tag>
          <span style={{ color: '#94a3b8' }}>→</span>
          <Tag color="blue">{record.proposedGradeName || '-'}</Tag>
        </Flex>
      ),
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => {
        let color = 'default';
        if (status === 'APPROVED') color = 'success';
        if (status === 'REJECTED') color = 'error';
        if (status === 'PENDING') color = 'processing';
        return <Tag color={color}>{status || 'UNKNOWN'}</Tag>;
      },
    },
    {
      title: 'Actioned By',
      key: 'actionedBy',
      render: (_: any, record: any) => {
        if (record.status === 'REJECTED') {
           return <span><Text type="danger">Rejected by:</Text> {record.rejectedBy || '-'}</span>;
        }
        if (record.status === 'APPROVED') {
           return <span><Text type="success">Approved by MD</Text></span>;
        }
        return <Text type="secondary">Level {record.currentLevel} Pending</Text>;
      }
    },
    {
      title: 'Notes',
      key: 'notes',
      render: (_: any, record: any) => {
        if (record.status === 'REJECTED' && record.rejectionReason) {
           return <Text type="danger" style={{ fontSize: 12 }}>{record.rejectionReason}</Text>;
        }
        return '-';
      }
    },
    {
      title: 'Action',
      key: 'action',
      render: (_: any, record: any) => (
        <Link to={`/employee/worker-promotion/dossier/${record.id}`}>
          View Dossier
        </Link>
      )
    }
  ];

  return (
    <div style={{ padding: '24px', backgroundColor: '#f8fafc', minHeight: '100vh' }}>
      <Breadcrumb style={{ marginBottom: '16px' }}>
        <Breadcrumb.Item>
          <Link to="/employee/worker-promotion">Worker Grade Promotion</Link>
        </Breadcrumb.Item>
        <Breadcrumb.Item>Audit History</Breadcrumb.Item>
      </Breadcrumb>

      <Flex justify="space-between" align="center" style={{ marginBottom: 24 }}>
        <div>
          <Title level={3} style={{ margin: 0 }}>
            <HistoryOutlined style={{ marginRight: 8, color: '#3b82f6' }} />
            Promotion Audit History
          </Title>
          <Text type="secondary">View the history of all worker grade promotion requests.</Text>
        </div>
        <Button 
          icon={<ArrowLeftOutlined />} 
          onClick={() => navigate('/employee/worker-promotion')}
        >
          Back to Promotions
        </Button>
      </Flex>

      <Card bordered={false} style={{ borderRadius: 12, boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
        <Flex justify="flex-end" style={{ marginBottom: 16 }}>
          <Input.Search
            placeholder="Search by Emp Name or ID"
            allowClear
            onSearch={handleSearch}
            style={{ width: 300 }}
            enterButton={<Button type="primary" icon={<SearchOutlined />}>Search</Button>}
          />
        </Flex>

        <Table
          columns={columns}
          dataSource={data}
          rowKey="id"
          pagination={pagination}
          loading={loading}
          onChange={handleTableChange}
          scroll={{ x: 1000 }}
        />
      </Card>
    </div>
  );
};

export default WorkerPromotionAuditHistory;

import React, { useState, useEffect } from 'react';
import { Card, Table, Button, Input, Tag, Space, Tooltip, Pagination, Row, Col, Typography, Breadcrumb, Image, Flex } from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, HomeOutlined, SearchOutlined, ReloadOutlined, ArrowLeftOutlined } from '@ant-design/icons';
import { performanceLogService, fileUploadService } from '../../../services/api.services';
import toastService from '../../../utils/toastService';
import AddLogModal from './AddLogModal';
import { useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';
import './LogPerformance.css';

const { Title } = Typography;

const LogPerformance: React.FC = () => {
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalElements, setTotalElements] = useState(0);
  
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [editData, setEditData] = useState<any>(null);

  const navigate = useNavigate();

  useEffect(() => {
    fetchLogs(page, pageSize, searchText);
  }, [page, pageSize]);

  const fetchLogs = async (currentPage: number, size: number, search: string = '') => {
    try {
      setLoading(true);
      const res = await performanceLogService.getLogs({
        page: currentPage - 1,
        size,
        search,
      });
      if (res?.data) {
        setLogs(res.data.content);
        setTotalElements(res.data.totalElements);
      }
    } catch (error: any) {
      toastService.error(error.toString() || 'Failed to fetch logs');
      setLogs([]);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = () => {
    setPage(1);
    fetchLogs(1, pageSize, searchText);
  };

  const handleReset = () => {
    setSearchText('');
    setPage(1);
    fetchLogs(1, pageSize, '');
  };

  const handleDelete = async (id: number) => {
    try {
      setLoading(true);
      await performanceLogService.deleteLog(id);
      toastService.success('Log deleted successfully');
      fetchLogs(page, pageSize, searchText);
    } catch (error: any) {
      toastService.error(error.toString() || 'Failed to delete log');
      setLoading(false);
    }
  };

  const columns = [
    {
      title: 'DATE',
      dataIndex: 'logDate',
      key: 'logDate',
      render: (text: string) => text ? dayjs(text).format('DD MMM YYYY') : '-',
    },
    {
      title: 'EMPLOYEE',
      key: 'employee',
      render: (record: any) => (
        <span>
          {record.empNo} - {record.empName}
        </span>
      ),
    },
    {
      title: 'TYPE',
      dataIndex: 'logType',
      key: 'logType',
      render: (type: string) => {
        let color = type === 'MERIT' ? 'success' : 'error';
        return <Tag color={color}>{type}</Tag>;
      },
    },
    {
      title: 'ACTION',
      key: 'action',
      render: (record: any) => (
        <Space size="middle">
          <Tooltip title="Edit">
            <Button
              type="text"
              icon={<EditOutlined style={{ color: '#1890ff' }} />}
              onClick={() => {
                setEditData(record);
                setIsModalVisible(true);
              }}
            />
          </Tooltip>
          <Tooltip title="Delete">
            <Button
              type="text"
              danger
              icon={<DeleteOutlined />}
              onClick={() => {
                if(window.confirm('Are you sure you want to delete this log?')) {
                  handleDelete(record.id);
                }
              }}
            />
          </Tooltip>
        </Space>
      ),
    },
  ];

  return (
    <div style={{ padding: 24, backgroundColor: '#f4f5fa', minHeight: '100vh' }}>
      <Row gutter={[16, 16]} align="middle" style={{ marginBottom: 24 }}>
        <Col span={24}>
          <Flex justify="space-between" align="center" wrap="wrap" gap="middle">
            <Flex align="center" gap="large">
              <span
                onClick={() => navigate("/employee")}
                style={{ cursor: "pointer", color: "black", display: "flex", alignItems: "center", gap: "8px", fontSize: "16px", fontWeight: 500 }}
              >
                <ArrowLeftOutlined /> Back
              </span>
              <div>
                <Title level={2} style={{ margin: 0 }}>
                  Log Performance
                </Title>
                <Breadcrumb
                  style={{ marginTop: '4px' }}
                  items={[
                    { title: <a onClick={() => navigate('/')}><HomeOutlined /></a> },
                    { title: <a onClick={() => navigate('/employee')}>Employee</a> },
                    { title: 'Log Performance' },
                  ]}
                />
              </div>
            </Flex>
            <Flex gap="middle" align="center">
              <Button
                type="primary"
                icon={<PlusOutlined />}
                onClick={() => {
                  setEditData(null);
                  setIsModalVisible(true);
                }}
              >
                Add Log
              </Button>
            </Flex>
          </Flex>
        </Col>
      </Row>

      <Card bordered={false} className="table-card">
        <Flex gap="small" style={{ marginBottom: 16 }}>
          <Input
            placeholder="Search by Employee ID or Name"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            onPressEnter={handleSearch}
            allowClear
            style={{ height: '32px', width: '300px' }}
            prefix={<SearchOutlined />}
          />
          <Button
            type="primary"
            onClick={handleSearch}
            style={{ height: '32px' }}
          >
            Apply
          </Button>
          <Button icon={<ReloadOutlined />} onClick={handleReset} style={{ height: '32px' }}>
            Reset
          </Button>
        </Flex>

        <Table
          columns={columns}
          dataSource={logs}
          rowKey="id"
          pagination={{
            current: page,
            pageSize: pageSize,
            total: totalElements,
            showSizeChanger: true,
            pageSizeOptions: ['10', '20', '50', '100'],
            showTotal: (total, range) => `${range[0]}-${range[1]} of ${total} employees`,
            onChange: (p, s) => {
              setPage(p);
              setPageSize(s);
            }
          }}
          loading={loading}
          bordered={false}
          size="middle"
        />
      </Card>

      <AddLogModal
        visible={isModalVisible}
        onCancel={() => setIsModalVisible(false)}
        editData={editData}
        onSuccess={() => {
          setIsModalVisible(false);
          fetchLogs(page, pageSize, searchText);
        }}
      />
    </div>
  );
};

export default LogPerformance;

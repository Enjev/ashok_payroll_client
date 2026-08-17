import React, { useState, useEffect } from 'react';
import { Card, Col, Row, Typography, DatePicker, Select, Button, Table, Flex, Statistic, Breadcrumb } from 'antd';
import { Pie, Column } from '@ant-design/plots';
import { HomeOutlined, ArrowLeftOutlined, SearchOutlined, CheckCircleOutlined, CloseCircleOutlined, InfoCircleOutlined, UserOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';
import { superAdmin } from '../../../services/api.services';
import './PerformanceDashboard.css';

const { Title } = Typography;
const { RangePicker } = DatePicker;
const { Option } = Select;

// Interface based on MachineAssignmentData
interface PerformanceData {
  id: string;
  division: string;
  department: string;
  empNo: string;
  empName: string;
  shiftName: string;
  machineNo: string;
  workHours: string;
  efficiencyText: string;
  performance: string;
}

const PerformanceDashboard: React.FC = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<PerformanceData[]>([]);
  const [dateRange, setDateRange] = useState<[dayjs.Dayjs, dayjs.Dayjs]>([dayjs().subtract(7, 'days'), dayjs()]);
  const [selectedDept, setSelectedDept] = useState<string | null>(null);

  useEffect(() => {
    fetchData();
  }, [dateRange]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const startDateStr = dateRange[0].format('YYYY-MM-DD');
      const endDateStr = dateRange[1].format('YYYY-MM-DD');
      const response = await superAdmin.getCompletedAssignmentsForMachineByRange(startDateStr, endDateStr);
      setData(response || []);
    } catch (error) {
      console.error("Error fetching performance data", error);
    } finally {
      setLoading(false);
    }
  };

  const filteredData = selectedDept ? data.filter(d => d.department === selectedDept) : data;

  const totalEmployees = filteredData.length;
  const betterCount = filteredData.filter(d => d.performance === 'Better').length;
  const goodCount = filteredData.filter(d => d.performance === 'Good').length;
  const badCount = filteredData.filter(d => d.performance === 'Bad').length;

  const pieData = [
    { type: 'Better', value: betterCount },
    { type: 'Good', value: goodCount },
    { type: 'Bad', value: badCount },
  ];

  const pieConfig = {
    data: pieData,
    angleField: 'value',
    colorField: 'type',
    radius: 0.8,
    innerRadius: 0.5,
    label: {
      type: 'inner',
      offset: '-50%',
      content: '{value}',
      style: {
        textAlign: 'center',
        fontSize: 14,
      },
    },
    interactions: [{ type: 'element-active' }],
    color: ['#52c41a', '#1890ff', '#f5222d'],
  };

  // Group data for column chart by department and performance
  const columnData = filteredData.reduce((acc: any[], curr) => {
    const existing = acc.find(item => item.department === curr.department && item.performance === curr.performance);
    if (existing) {
      existing.count += 1;
    } else {
      acc.push({
        department: curr.department,
        performance: curr.performance,
        count: 1
      });
    }
    return acc;
  }, []);

  const columnConfig = {
    data: columnData,
    xField: 'department',
    yField: 'count',
    seriesField: 'performance',
    isGroup: true,
    color: ['#52c41a', '#1890ff', '#f5222d'],
  };

  const columns = [
    { title: 'Emp ID', dataIndex: 'empNo', key: 'empNo' },
    { title: 'Name', dataIndex: 'empName', key: 'empName' },
    { title: 'Department', dataIndex: 'department', key: 'department' },
    { title: 'Machine', dataIndex: 'machineNo', key: 'machineNo' },
    { title: 'Work Hours', dataIndex: 'workHours', key: 'workHours' },
    { title: 'Efficiency', dataIndex: 'efficiencyText', key: 'efficiencyText' },
    { 
      title: 'Performance', 
      dataIndex: 'performance', 
      key: 'performance',
      render: (val: string) => {
        let color = val === 'Better' ? 'success' : (val === 'Good' ? 'processing' : 'error');
        return <Typography.Text type={color as any} strong>{val}</Typography.Text>;
      }
    }
  ];

  return (
    <div className="performance-dashboard-container">
      <Row className="header-row">
        <Col span={24}>
          <Flex justify="space-between" align="center" wrap="wrap" gap="middle">
            <Flex align="center" gap="large">
              <div>
                <Title level={2} className="header-title">
                  <ArrowLeftOutlined className="back-icon" onClick={() => navigate(-1)} />
                  Performance Dashboard
                </Title>
                <Breadcrumb
                  className="breadcrumb-nav"
                  items={[
                    { title: <a onClick={() => navigate("/")}><HomeOutlined /></a> },
                    { title: "Dashboard" },
                    { title: "Performance" },
                  ]}
                />
              </div>
            </Flex>
          </Flex>
        </Col>
      </Row>

      <Card variant="borderless" className="filter-card">
        <Flex gap="middle" align="center" wrap="wrap">
          <div>
            <Typography.Text strong>Date Range: </Typography.Text>
            <RangePicker 
              value={dateRange} 
              onChange={(dates) => {
                if (dates && dates[0] && dates[1]) setDateRange([dates[0], dates[1]]);
              }} 
            />
          </div>
          <Button type="primary" icon={<SearchOutlined />} onClick={fetchData} loading={loading}>
            Refresh
          </Button>
        </Flex>
      </Card>

      <Row gutter={[16, 16]} style={{ marginBottom: '24px' }}>
        <Col xs={24} sm={12} md={6}>
          <Card bordered={false} className="metric-card-total">
            <Statistic 
              title="Total Logged Employees" 
              value={totalEmployees} 
              prefix={<UserOutlined />} 
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card bordered={false} className="metric-card-excellent">
            <Statistic 
              title="Better Performance" 
              value={betterCount} 
              prefix={<CheckCircleOutlined />} 
              valueStyle={{ color: '#389e0d' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card bordered={false} className="metric-card-good">
            <Statistic 
              title="Good Performance" 
              value={goodCount} 
              prefix={<InfoCircleOutlined />} 
              valueStyle={{ color: '#0958d9' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card bordered={false} className="metric-card-bad">
            <Statistic 
              title="Bad Performance" 
              value={badCount} 
              prefix={<CloseCircleOutlined />} 
              valueStyle={{ color: '#cf1322' }}
            />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginBottom: '24px' }}>
        <Col xs={24} md={10}>
          <Card title="Performance Breakdown" className="chart-card">
            {totalEmployees > 0 ? <Pie {...pieConfig} /> : <div style={{ textAlign: 'center', padding: '50px' }}>No Data Available</div>}
          </Card>
        </Col>
        <Col xs={24} md={14}>
          <Card title="Performance by Department" className="chart-card">
            {totalEmployees > 0 ? <Column {...columnConfig} /> : <div style={{ textAlign: 'center', padding: '50px' }}>No Data Available</div>}
          </Card>
        </Col>
      </Row>

      <Card title="Individual Employee Performance" className="employee-table-card">
        <Table
          columns={columns}
          dataSource={filteredData}
          rowKey="id"
          loading={loading}
          pagination={{ pageSize: 10 }}
          scroll={{ x: 'max-content' }}
        />
      </Card>
    </div>
  );
};

export default PerformanceDashboard;

import React from 'react';
import { Row, Col, Card, Typography, Breadcrumb, Flex } from 'antd';
import { useNavigate } from 'react-router-dom';
import {
    ClockCircleOutlined,
    CalendarOutlined,
    FileDoneOutlined,
    BarChartOutlined,
    HomeOutlined,
    LineChartOutlined,
    DashboardOutlined,
    FileTextOutlined
} from '@ant-design/icons';
import './Reports.css';
import { usePageTitle } from '../../hooks/usePageTitle';
import { usePermissions } from '../../hooks/usePermission';

const { Title, Text } = Typography;

const ReportsOverview: React.FC = () => {
    usePageTitle('Reports Overview');
    const navigate = useNavigate();
    const { hasPermission, hasAnyPermission } = usePermissions();

    const reportModules = [
        {
            title: 'Attendance Reports',
            description: 'View and export daily, weekly, and monthly attendance records for all employees.',
            icon: <FileDoneOutlined />,
            color: '#1890ff',
            bgColor: '#e6f7ff',
            path: '/attendance/register',
            permission: 'ATTENDANCE:VIEW_ALL'
        },
        // {
        //     title: 'Attendance Monthly Report',
        //     description: 'Exportable muster roll and monthly attendance register with first-in and last-out punches.',
        //     icon: <FileTextOutlined />,
        //     color: '#08979c',
        //     bgColor: '#e6fffb',
        //     path: '/attendance/register-report',
        //     permission: ['ATTENDANCE:VIEW_ALL', 'EMPLOYEE:VIEW_ALL', 'PROCESS_PAYROLL']
        // },
        {
            title: 'Overtime Reports',
            description: 'Analyze overtime hours and generate comprehensive overtime summaries.',
            icon: <ClockCircleOutlined />,
            color: '#fa8c16',
            bgColor: '#fff7e6',
            path: '/overtime/report',
            permission: 'OVERTIME:VIEW_ALL'
        },
        {
            title: 'Leave Reports',
            description: 'Track employee leave balances, histories, and absence trends.',
            icon: <CalendarOutlined />,
            color: '#52c41a',
            bgColor: '#f6ffed',
            path: '/leave/report',
            permission: 'LEAVE:VIEW_ALL'
        },
        {
            title: 'Permission & On-Duty Reports',
            description: 'Monitor brief absences, permissions, and on-duty tasks.',
            icon: <BarChartOutlined />,
            color: '#722ed1',
            bgColor: '#f9f0ff',
            path: '/permission/report',
            permission: 'ON_DUTY:VIEW_ALL'
        },
        {
            title: 'Work Performance',
            description: 'Monitor employee machine efficiency, grade distributions, and performance metrics.',
            icon: <DashboardOutlined />,
            color: '#13c2c2',
            bgColor: '#e6fffb',
            path: '/performance-dashboard',
            permission: 'DASHBOARD:VIEW_ALL'
        },
        {
            title: 'Work Validation',
            description: 'Cross-check attendance against machine assignment to validate actual work.',
            icon: <FileTextOutlined />,
            color: '#2f54eb',
            bgColor: '#f0f5ff',
            path: '/reports/work-validation',
            permission: ['ATTENDANCE:VIEW_ALL', 'DASHBOARD:VIEW_ALL']
        },
        {
            title: 'Custom Reports',
            description: 'Generate, view, and export custom HR overviews and analytics.',
            icon: <LineChartOutlined />,
            color: '#eb2f96',
            bgColor: '#fff0f6',
            path: '/hr-overview',
            permission: 'HR_OVERVIEW:VIEW_ALL'
        }
    ];

    const availableReports = reportModules.filter(r => 
        Array.isArray(r.permission) 
            ? hasAnyPermission(r.permission) 
            : hasPermission(r.permission as any)
    );

    return (
        <div className="reports-overview-container">
            <div style={{ marginBottom: 50 }}>
                <Title level={2} style={{ margin: 0 }}>Reports Overview</Title>
                <Breadcrumb
                    style={{ marginTop: 8 }}
                    items={[
                        { title: <HomeOutlined />, onClick: () => navigate('/') },
                        { title: 'Reports' },
                    ]}
                />
            </div>

            <Row gutter={[24, 24]}>
                {availableReports.map((report, index) => (
                    <Col xs={24} sm={12} lg={8} xl={6} key={index}>
                        <Card
                            className="report-card"
                            onClick={() => navigate(report.path)}
                            styles={{ body: { padding: 24 } }}
                        >
                            <div
                                className="report-icon-container"
                                style={{ backgroundColor: report.bgColor, color: report.color }}
                            >
                                {report.icon}
                            </div>
                            <Title level={4} style={{ marginBottom: 8 }}>{report.title}</Title>
                            <Text type="secondary">{report.description}</Text>
                        </Card>
                    </Col>
                ))}
            </Row>

            {availableReports.length === 0 && (
                <div style={{ textAlign: 'center', padding: '40px 0' }}>
                    <Text type="secondary">You do not have permission to view any reports.</Text>
                </div>
            )}
        </div>
    );
};

export default ReportsOverview;

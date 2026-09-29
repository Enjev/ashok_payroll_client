import React from 'react';
import { Row, Col, Card, Typography, Breadcrumb, Flex, Grid } from 'antd';
import { useNavigate } from 'react-router-dom';
import {
    ArrowLeftOutlined,
    ClockCircleOutlined,
    CalendarOutlined,
    FileDoneOutlined,
    BarChartOutlined,
    HomeOutlined,
    LineChartOutlined,
    DashboardOutlined,
    FileTextOutlined,
    ScanOutlined,
    WarningOutlined,
    AuditOutlined,
    DollarOutlined
} from '@ant-design/icons';
import './Reports.css';
import { usePageTitle } from '../../hooks/usePageTitle';
import { usePermissions } from '../../hooks/usePermission';

const { Title, Text } = Typography;
const { useBreakpoint } = Grid;

const ReportsOverview: React.FC = () => {
    usePageTitle('Reports Overview');
    const navigate = useNavigate();
    const screens = useBreakpoint();
    const isMobile = !screens.md;
    const { hasPermission, hasAnyPermission } = usePermissions();

    const reportModules = [
        {
            title: 'Attendance Reports',
            description: 'View and export daily, weekly, and monthly attendance records for all employees.',
            icon: <FileDoneOutlined />,
            color: '#1890ff',
            bgColor: '#e6f7ff',
            path: '/attendance/register',
            permission: ["ATTENDANCE_REGISTER:VIEW_ALL", "ATTENDANCE:ADMIN", "ATTENDANCE:VIEW_ALL"]
        },
        {
            title: 'Overtime Reports',
            description: 'Analyze overtime hours and generate comprehensive overtime summaries.',
            icon: <ClockCircleOutlined />,
            color: '#fa8c16',
            bgColor: '#fff7e6',
            path: '/overtime/report',
            permission: ["OVERTIME_REPORT:VIEW_ALL", "OVERTIME:VIEW_ALL"]
        },
        {
            title: 'Leave Reports',
            description: 'Track employee leave balances, histories, and absence trends.',
            icon: <CalendarOutlined />,
            color: '#52c41a',
            bgColor: '#f6ffed',
            path: '/leave/report',
            permission: ["LEAVE_REPORT:VIEW_ALL", "LEAVE:VIEW_ALL"]
        },
        {
            title: 'Permission & On-Duty Reports',
            description: 'Monitor brief absences, permissions, and on-duty tasks.',
            icon: <BarChartOutlined />,
            color: '#722ed1',
            bgColor: '#f9f0ff',
            path: '/permission/report',
            permission: ["ON_DUTY:VIEW_ALL"]
        },
        {
            title: 'Work Performance',
            description: 'Monitor employee machine efficiency, grade distributions, and performance metrics.',
            icon: <DashboardOutlined />,
            color: '#13c2c2',
            bgColor: '#e6fffb',
            path: '/performance-dashboard',
            permission: ["PERFORMANCE_DASHBOARD:VIEW_ALL", 'WORKER:VIEW_ALL']
        },
        {
            title: 'Work Validation',
            description: 'Cross-check attendance against machine assignment to validate actual work.',
            icon: <FileTextOutlined />,
            color: '#2f54eb',
            bgColor: '#f0f5ff',
            path: '/reports/work-validation',
            permission: ["REPORT_WORK_VALIDATION:VIEW_ALL", "REPORT_WORK_VALIDATION:EXPORT", "ATTENDANCE:VIEW_ALL", 'WORKER:VIEW_ALL']
        },
        {
            title: 'Custom Reports',
            description: 'Generate, view, and export custom HR overviews and analytics.',
            icon: <LineChartOutlined />,
            color: '#eb2f96',
            bgColor: '#fff0f6',
            path: '/hr-overview',
            permission: ["HR_OVERVIEW:VIEW_ALL"]
        },
        {
            title: 'Biometric Report',
            description: 'View and export raw biometric punch records with device and punch details.',
            icon: <ScanOutlined />,
            color: '#08979c',
            bgColor: '#e6fffb',
            path: '/reports/automatic-report',
            permission: ["REPORT_AUTOMATIC:VIEW_ALL", "ATTENDANCE:VIEW_ALL", "HR_OVERVIEW:VIEW_ALL"]
        },
        {
            title: 'Attendance & Exception Report',
            description: 'Track uninformed continuous absences, late punch-ins, and attendance exceptions over a period.',
            icon: <WarningOutlined />,
            color: '#cf1322',
            bgColor: '#fff1f0',
            path: '/reports/absenteeism-report',
            permission: ["REPORT_ABSENTEEISM:VIEW_ALL", "ATTENDANCE:VIEW_ALL", "HR_OVERVIEW:VIEW_ALL"]
        },
        {
            title: 'Manual Attendance Report',
            description: 'View and export manual attendance records and punch details with shift and status.',
            icon: <AuditOutlined />,
            color: '#722ed1',
            bgColor: '#f9f0ff',
            path: '/reports/manual-attendance-report',
            permission: ["REPORT_MANUAL_ATTENDANCE:VIEW_ALL", "ATTENDANCE:VIEW_ALL"]
        },
        {
            title: 'Current Salary Detail Report',
            description: 'View and export employee salary structures, increments, master allowances, and totals.',
            icon: <DollarOutlined />,
            color: '#10b981',
            bgColor: '#ecfdf5',
            path: '/reports/current-salary-detail-report',
            permission: ["REPORT_CURRENT_SALARY:VIEW_ALL", "SALARY:VIEW_ALL", "ATTENDANCE:VIEW_ALL"]
        },
        {
            title: 'Allowance & Deduction Periodical Report',
            description: 'View and export periodical incentive and deduction reports with master configurations and variable breakdowns.',
            icon: <FileTextOutlined />,
            color: '#fa8c16',
            bgColor: '#fff7e6',
            path: '/reports/allowance-deduction-report',
            permission: ["REPORT_ALLOWANCE_DEDUCTION:VIEW_ALL", "SALARY:VIEW_ALL", "ALLOWANCE_DEDUCTION:VIEW_ALL", "ATTENDANCE:VIEW_ALL"]
        }
    ];

    const availableReports = reportModules.filter(r =>
        Array.isArray(r.permission)
            ? hasAnyPermission(r.permission)
            : hasPermission(r.permission as any)
    );

    return (
        <div className="reports-overview-container">
            <Row gutter={[16, 16]} align="middle" style={{ marginBottom: 24 }}>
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
                                    <Title level={3} style={{ margin: 0 }}>Reports Overview</Title>
                                    <Breadcrumb
                                        style={{ marginTop: 4 }}
                                        items={[
                                            { title: <HomeOutlined />, onClick: () => navigate('/') },
                                            { title: 'Reports' },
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
                                    <Title level={2} style={{ margin: 0 }}>Reports Overview</Title>
                                    <Breadcrumb
                                        style={{ marginTop: 4 }}
                                        items={[
                                            { title: <HomeOutlined />, onClick: () => navigate('/') },
                                            { title: 'Reports' },
                                        ]}
                                    />
                                </div>
                            </Flex>
                        </Flex>
                    )}
                </Col>
            </Row>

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

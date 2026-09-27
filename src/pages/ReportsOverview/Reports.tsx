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
import { ENTITY, OP, perm } from '../../constants/permissions';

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
            permission: [perm(ENTITY.ATTENDANCE_REGISTER, OP.VIEW_ALL), perm(ENTITY.ATTENDANCE, OP.ADMIN), perm(ENTITY.ATTENDANCE, OP.VIEW_ALL)]
        },
        {
            title: 'Overtime Reports',
            description: 'Analyze overtime hours and generate comprehensive overtime summaries.',
            icon: <ClockCircleOutlined />,
            color: '#fa8c16',
            bgColor: '#fff7e6',
            path: '/overtime/report',
            permission: [perm(ENTITY.OVERTIME_REPORT, OP.VIEW_ALL), perm(ENTITY.OVERTIME, OP.VIEW_ALL)]
        },
        {
            title: 'Leave Reports',
            description: 'Track employee leave balances, histories, and absence trends.',
            icon: <CalendarOutlined />,
            color: '#52c41a',
            bgColor: '#f6ffed',
            path: '/leave/report',
            permission: [perm(ENTITY.LEAVE_REPORT, OP.VIEW_ALL), perm(ENTITY.LEAVE, OP.VIEW_ALL)]
        },
        {
            title: 'Permission & On-Duty Reports',
            description: 'Monitor brief absences, permissions, and on-duty tasks.',
            icon: <BarChartOutlined />,
            color: '#722ed1',
            bgColor: '#f9f0ff',
            path: '/permission/report',
            permission: [perm(ENTITY.ON_DUTY, OP.VIEW_ALL)]
        },
        {
            title: 'Work Performance',
            description: 'Monitor employee machine efficiency, grade distributions, and performance metrics.',
            icon: <DashboardOutlined />,
            color: '#13c2c2',
            bgColor: '#e6fffb',
            path: '/performance-dashboard',
            permission: [perm(ENTITY.PERFORMANCE_DASHBOARD, OP.VIEW_ALL), 'WORKER:VIEW_ALL']
        },
        {
            title: 'Work Validation',
            description: 'Cross-check attendance against machine assignment to validate actual work.',
            icon: <FileTextOutlined />,
            color: '#2f54eb',
            bgColor: '#f0f5ff',
            path: '/reports/work-validation',
            permission: [perm(ENTITY.REPORT_WORK_VALIDATION, OP.VIEW_ALL), perm(ENTITY.REPORT_WORK_VALIDATION, OP.EXPORT), perm(ENTITY.ATTENDANCE, OP.VIEW_ALL), 'WORKER:VIEW_ALL']
        },
        {
            title: 'Custom Reports',
            description: 'Generate, view, and export custom HR overviews and analytics.',
            icon: <LineChartOutlined />,
            color: '#eb2f96',
            bgColor: '#fff0f6',
            path: '/hr-overview',
            permission: [perm(ENTITY.HR_OVERVIEW, OP.VIEW_ALL)]
        },
        {
            title: 'Biometric Report',
            description: 'View and export raw biometric punch records with device and punch details.',
            icon: <ScanOutlined />,
            color: '#08979c',
            bgColor: '#e6fffb',
            path: '/reports/automatic-report',
            permission: [perm(ENTITY.REPORT_AUTOMATIC, OP.VIEW_ALL), perm(ENTITY.ATTENDANCE, OP.VIEW_ALL), perm(ENTITY.HR_OVERVIEW, OP.VIEW_ALL)]
        },
        {
            title: 'Attendance & Exception Report',
            description: 'Track uninformed continuous absences, late punch-ins, and attendance exceptions over a period.',
            icon: <WarningOutlined />,
            color: '#cf1322',
            bgColor: '#fff1f0',
            path: '/reports/absenteeism-report',
            permission: [perm(ENTITY.REPORT_ABSENTEEISM, OP.VIEW_ALL), perm(ENTITY.ATTENDANCE, OP.VIEW_ALL), perm(ENTITY.HR_OVERVIEW, OP.VIEW_ALL)]
        },
        {
            title: 'Manual Attendance Report',
            description: 'View and export manual attendance records and punch details with shift and status.',
            icon: <AuditOutlined />,
            color: '#722ed1',
            bgColor: '#f9f0ff',
            path: '/reports/manual-attendance-report',
            permission: [perm(ENTITY.REPORT_MANUAL_ATTENDANCE, OP.VIEW_ALL), perm(ENTITY.ATTENDANCE, OP.VIEW_ALL)]
        },
        {
            title: 'Current Salary Detail Report',
            description: 'View and export employee salary structures, increments, master allowances, and totals.',
            icon: <DollarOutlined />,
            color: '#10b981',
            bgColor: '#ecfdf5',
            path: '/reports/current-salary-detail-report',
            permission: [perm(ENTITY.REPORT_CURRENT_SALARY, OP.VIEW_ALL), perm(ENTITY.SALARY, OP.VIEW_ALL), perm(ENTITY.ATTENDANCE, OP.VIEW_ALL)]
        },
        {
            title: 'Allowance & Deduction Periodical Report',
            description: 'View and export periodical incentive and deduction reports with master configurations and variable breakdowns.',
            icon: <FileTextOutlined />,
            color: '#fa8c16',
            bgColor: '#fff7e6',
            path: '/reports/allowance-deduction-report',
            permission: [perm(ENTITY.REPORT_ALLOWANCE_DEDUCTION, OP.VIEW_ALL), perm(ENTITY.SALARY, OP.VIEW_ALL), perm(ENTITY.ALLOWANCE_DEDUCTION, OP.VIEW_ALL), perm(ENTITY.ATTENDANCE, OP.VIEW_ALL)]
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

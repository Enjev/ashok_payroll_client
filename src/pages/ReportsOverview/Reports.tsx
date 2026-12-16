import React from 'react';
import { Row, Col, Card, Typography, Breadcrumb, Flex, Grid } from 'antd';
import { useNavigate } from 'react-router-dom';
import {
    ArrowLeftOutlined,
    ClockCircleOutlined,
    CalendarOutlined,
    FileDoneOutlined,
    PrinterOutlined,
    BarChartOutlined,
    HomeOutlined,
    LineChartOutlined,
    DashboardOutlined,
    FileTextOutlined,
    ScanOutlined,
    WarningOutlined,
    AuditOutlined,
    DollarOutlined,
    CarOutlined
} from '@ant-design/icons';
import './Reports.css';
import { usePageTitle } from '../../hooks/usePageTitle';
import { usePermissions } from '../../hooks/usePermission';
import { accessForPath, satisfiesAccess } from '../../constants/pageAccess';

const { Title, Text } = Typography;
const { useBreakpoint } = Grid;

type SectionKey = 'salary' | 'attendance' | 'leave' | 'work' | 'analytics';

/** The sections, in the order they appear on the page. A section with no visible report is hidden. */
const SECTIONS: { key: SectionKey; title: string; description: string }[] = [
    { key: 'salary', title: 'Salary & Payroll', description: 'Monthly pay, wage bill, salary structures, incentives and deductions.' },
    { key: 'attendance', title: 'Attendance', description: 'Daily records, biometric punches, manual entries and exceptions.' },
    { key: 'leave', title: 'Leave, Permission & Overtime', description: 'Leave balances, permissions, on-duty and overtime hours.' },
    { key: 'work', title: 'Work & Performance', description: 'Machine assignment, task work, performance and grades.' },
    { key: 'analytics', title: 'HR Analytics', description: 'Custom overviews across the workforce.' },
];

const ReportsOverview: React.FC = () => {
    usePageTitle('Reports Overview');
    const navigate = useNavigate();
    const screens = useBreakpoint();
    const isMobile = !screens.md;
    const { hasPermission } = usePermissions();

    const reportModules: {
        section: SectionKey;
        title: string;
        description: string;
        icon: React.ReactNode;
        color: string;
        bgColor: string;
        path: string;
    }[] = [
        // ── Salary & Payroll ──────────────────────────────────────────────────────────────────
        {
            section: 'salary',
            title: 'Salary Report',
            description: 'View and export the monthly salary report for every employee: days, salary components, incentives, deductions, PF, ESI and net pay.',
            icon: <DollarOutlined />,
            color: '#13c2c2',
            bgColor: '#e6fffb',
            path: '/reports/salary-report',
        },
        {
            section: 'salary',
            title: 'Payroll Documents',
            description: 'Download the monthly bank NEFT and transfer statements, cash payment list, ESI and PF upload files, and the PF & ESI abstract.',
            icon: <FileDoneOutlined />,
            color: '#2f54eb',
            bgColor: '#f0f5ff',
            path: '/reports/payroll-documents',
        },
        {
            section: 'salary',
            title: 'Payslip Print',
            description: 'Download the whole month\'s wage slips as one PDF, grouped by division, salary category or accommodation, two per A4 sheet with a cut line.',
            icon: <PrinterOutlined />,
            color: '#eb2f96',
            bgColor: '#fff0f6',
            path: '/reports/payslip-print',
        },
        {
            section: 'salary',
            title: 'Salary Abstract',
            description: 'View and export the monthly wage bill grouped by division, designation, or category, with incentives, deductions, employer PF/ESI and cost to company.',
            icon: <BarChartOutlined />,
            color: '#2f54eb',
            bgColor: '#f0f5ff',
            path: '/salary/abstract',
        },
        {
            section: 'salary',
            title: 'Current Salary Detail Report',
            description: 'View and export employee salary structures, increments, master allowances, and totals.',
            icon: <DollarOutlined />,
            color: '#10b981',
            bgColor: '#ecfdf5',
            path: '/reports/current-salary-detail-report',
        },
        {
            section: 'salary',
            title: 'Allowance & Deduction Periodical Report',
            description: 'View and export periodical incentive and deduction reports with master configurations and variable breakdowns.',
            icon: <FileTextOutlined />,
            color: '#fa8c16',
            bgColor: '#fff7e6',
            path: '/reports/allowance-deduction-report',
        },
        {
            section: 'salary',
            title: 'Bus Travel Report',
            description: 'View who travelled on the bus, from which date to which date, including stops and rejoins.',
            icon: <CarOutlined />,
            color: '#13c2c2',
            bgColor: '#e6fffb',
            path: '/reports/bus-travel-report',
        },
        // ── Attendance ────────────────────────────────────────────────────────────────────────
        {
            section: 'attendance',
            title: 'Attendance Reports',
            description: 'View and export daily, weekly, and monthly attendance records for all employees.',
            icon: <FileDoneOutlined />,
            color: '#1890ff',
            bgColor: '#e6f7ff',
            path: '/attendance/register',
        },
        {
            section: 'attendance',
            title: 'Biometric Report',
            description: 'View and export raw biometric punch records with device and punch details.',
            icon: <ScanOutlined />,
            color: '#08979c',
            bgColor: '#e6fffb',
            path: '/reports/automatic-report',
        },
        {
            section: 'attendance',
            title: 'Manual Attendance Report',
            description: 'View and export manual attendance records and punch details with shift and status.',
            icon: <AuditOutlined />,
            color: '#722ed1',
            bgColor: '#f9f0ff',
            path: '/reports/manual-attendance-report',
        },
        {
            section: 'attendance',
            title: 'Attendance & Exception Report',
            description: 'Track uninformed continuous absences, late punch-ins, and attendance exceptions over a period.',
            icon: <WarningOutlined />,
            color: '#cf1322',
            bgColor: '#fff1f0',
            path: '/reports/absenteeism-report',
        },
        {
            section: 'attendance',
            title: 'Week Off Report',
            description: 'See how many active employees are assigned each week off day, and who they are.',
            icon: <CalendarOutlined />,
            color: '#08979c',
            bgColor: '#e6fffb',
            path: '/reports/week-off-report',
        },
        // ── Leave, Permission & Overtime ──────────────────────────────────────────────────────
        {
            section: 'leave',
            title: 'Leave Reports',
            description: 'Track employee leave balances, histories, and absence trends.',
            icon: <CalendarOutlined />,
            color: '#52c41a',
            bgColor: '#f6ffed',
            path: '/leave/report',
        },
        {
            section: 'leave',
            title: 'Permission & On-Duty Reports',
            description: 'Monitor brief absences, permissions, and on-duty tasks.',
            icon: <BarChartOutlined />,
            color: '#722ed1',
            bgColor: '#f9f0ff',
            path: '/permission/report',
        },
        {
            section: 'leave',
            title: 'Overtime Reports',
            description: 'Analyze overtime hours and generate comprehensive overtime summaries.',
            icon: <ClockCircleOutlined />,
            color: '#fa8c16',
            bgColor: '#fff7e6',
            path: '/overtime/report',
        },
        // ── Work & Performance ────────────────────────────────────────────────────────────────
        {
            section: 'work',
            title: 'Work Performance',
            description: 'Monitor employee machine efficiency, grade distributions, and performance metrics.',
            icon: <DashboardOutlined />,
            color: '#13c2c2',
            bgColor: '#e6fffb',
            path: '/reports/work-performance',
        },
        {
            section: 'work',
            title: 'Work Validation',
            description: 'Cross-check attendance against machine assignment to validate actual work.',
            icon: <FileTextOutlined />,
            color: '#2f54eb',
            bgColor: '#f0f5ff',
            path: '/reports/work-validation',
        },
        {
            section: 'work',
            title: 'Task Work Report',
            description: 'Cleaning, gardening and maintenance teams: tasks, hours, individual ratings and efficiency.',
            icon: <DashboardOutlined />,
            color: '#fa8c16',
            bgColor: '#fff7e6',
            path: '/reports/task-work',
        },
        {
            section: 'work',
            title: 'Work Grade Report',
            description: 'View and export the company\'s grade report.',
            icon: <AuditOutlined />,
            color: '#1890ff',
            bgColor: '#e6f7ff',
            path: '/reports/work-grade-report',
        },
        // ── HR Analytics ──────────────────────────────────────────────────────────────────────
        {
            section: 'analytics',
            title: 'Custom Reports',
            description: 'Generate, view, and export custom HR overviews and analytics.',
            icon: <LineChartOutlined />,
            color: '#eb2f96',
            bgColor: '#fff0f6',
            path: '/hr-overview',
        },
    ];

    // Each card opens only for a session the page's own route guard would let in.
    const availableReports = reportModules.filter(r =>
        satisfiesAccess(accessForPath(r.path), hasPermission)
    );

    const visibleSections = SECTIONS
        .map(section => ({ ...section, reports: availableReports.filter(r => r.section === section.key) }))
        .filter(section => section.reports.length > 0);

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

            {visibleSections.map(section => (
                <section key={section.key} style={{ marginBottom: 32 }}>
                    <div style={{ marginBottom: 16, paddingBottom: 8, borderBottom: '1px solid #f0f0f0' }}>
                        <Title level={4} style={{ margin: 0 }}>{section.title}</Title>
                        <Text type="secondary">{section.description}</Text>
                    </div>
                    <Row gutter={[24, 24]}>
                        {section.reports.map(report => (
                            <Col xs={24} sm={12} lg={8} xl={6} key={report.path}>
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
                </section>
            ))}

            {availableReports.length === 0 && (
                <div style={{ textAlign: 'center', padding: '40px 0' }}>
                    <Text type="secondary">You do not have permission to view any reports.</Text>
                </div>
            )}
        </div>
    );
};

export default ReportsOverview;

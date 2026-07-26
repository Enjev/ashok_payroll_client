import React, { useState } from 'react';
import { Modal, Switch, Table, Tag, Descriptions, Typography, Row, Col, Card, Calendar, Badge, Space, Alert } from 'antd';
import { CheckCircleOutlined, ClockCircleOutlined, CloseCircleOutlined, CalendarOutlined, TableOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import type { Dayjs } from "dayjs";
import dayjs from "dayjs";

const { Text, Title } = Typography;

interface EmployeeAttendanceDetailsModalProps {
    visible: boolean;
    onClose: () => void;
    employee: any; // Using any for mock data convenience
    viewMode: string;
}

const EmployeeAttendanceDetailsModal: React.FC<EmployeeAttendanceDetailsModalProps> = ({ visible, onClose, employee, viewMode }) => {
    if (!employee) return null;

    const [showCalendar, setShowCalendar] = useState(true);

    // Mock Logs Data
    const logsData = Array.from({ length: 5 }).map((_, i) => ({
        key: i,
        date: `2026-01-${20 + i}`,
        inTime: "09:00 AM",
        outTime: "06:00 PM",
        hours: "9h",
        status: i === 2 ? "Late" : "Present",
        overtime: i === 4 ? "2h" : "-",
    }));

    const logsColumns: ColumnsType<any> = [
        { title: "Date", dataIndex: "date", key: "date" },
        { title: "In Time", dataIndex: "inTime", key: "inTime" },
        { title: "Out Time", dataIndex: "outTime", key: "outTime" },
        { title: "Work Hours", dataIndex: "hours", key: "hours" },
        {
            title: "Status", dataIndex: "status", key: "status",
            render: (status) => (
                <Tag color={status === "Late" ? "warning" : "success"}>{status}</Tag>
            )
        },
        {
            title: "Overtime", dataIndex: "overtime", key: "overtime",
            render: (val) => val !== "-" ? <Tag color="purple">{val}</Tag> : "-"
        },
    ];



    const dateCellRender = (value: Dayjs) => {
        const dateStr = value.format('YYYY-MM-DD');
        const day = value.day();

        // Sunday is holiday
        if (day === 0) return <Badge status="default" text="Holiday" />;

        // Mock logic for display
        if (value.date() % 10 === 0) return <Badge status="error" text="Absent" />;
        if (value.date() % 7 === 0) return <Badge status="warning" text="Late" />;

        // Don't show for future dates
        if (value.isAfter(dayjs())) return null;

        return (
            <div style={{ fontSize: '10px' }}>
                <Badge status="success" text="09:00 - 18:00" />
            </div>
        );
    };

    return (
        <Modal
            open={visible}
            onCancel={onClose}
            width={800}
            title={
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                    <Title level={4} style={{ margin: 0 }}>{employee.empName}</Title>
                    <Text type="secondary" style={{ fontSize: 13 }}>{employee.empNo || employee.empId} | General Shift</Text>
                </div>
            }
            footer={null}
        >
            {/* Overview Cards inside Modal */}
            <Row gutter={[12, 12]} style={{ marginBottom: 16, marginTop: 16 }}>
                <Col span={6}>
                    <Card size="small" style={{ textAlign: 'center', background: '#f6ffed', borderColor: '#b7eb8f' }}>
                        <div style={{ fontSize: 12, color: '#52c41a' }}>Present</div>
                        <div style={{ fontSize: 18, fontWeight: 'bold' }}>22</div>
                    </Card>
                </Col>
                <Col span={6}>
                    <Card size="small" style={{ textAlign: 'center', background: '#fff1f0', borderColor: '#ffa39e' }}>
                        <div style={{ fontSize: 12, color: '#f5222d' }}>Absent/Leaves</div>
                        <div style={{ fontSize: 18, fontWeight: 'bold' }}>4</div>
                    </Card>
                </Col>
                <Col span={6}>
                    <Card size="small" style={{ textAlign: 'center', background: '#fffbe6', borderColor: '#ffe58f' }}>
                        <div style={{ fontSize: 12, color: '#faad14' }}>Late Marks</div>
                        <div style={{ fontSize: 18, fontWeight: 'bold' }}>2</div>
                    </Card>
                </Col>
                <Col span={6}>
                    <Card size="small" style={{ textAlign: 'center', background: '#f9f0ff', borderColor: '#d3adf7' }}>
                        <div style={{ fontSize: 12, color: '#722ed1' }}>Overtime</div>
                        <div style={{ fontSize: 18, fontWeight: 'bold' }}>2h 30m</div>
                    </Card>
                </Col>
            </Row>

            <div style={{ marginBottom: 16, display: 'flex', alignItems: 'center', gap: 12 }}>
                <CalendarOutlined style={{ fontSize: 16, color: showCalendar ? '#1890ff' : '#8c8c8c' }} />
                <Text strong style={{ color: showCalendar ? '#1890ff' : '#8c8c8c' }}>Calendar View</Text>
                <Switch 
                    checked={!showCalendar} 
                    onChange={(checked) => setShowCalendar(!checked)}
                />
                <Text strong style={{ color: !showCalendar ? '#1890ff' : '#8c8c8c' }}>Attendance Logs</Text>
                <TableOutlined style={{ fontSize: 16, color: !showCalendar ? '#1890ff' : '#8c8c8c' }} />
            </div>

            {showCalendar ? (
                <div style={{ border: '1px solid #f0f0f0', borderRadius: 8, padding: 8 }}>
                    <Calendar 
                        fullscreen={false} 
                        cellRender={(current, info) => {
                            if (info.type === 'date') return dateCellRender(current);
                            return info.originNode;
                        }} 
                    />
                    <div style={{ marginTop: 12, display: 'flex', gap: 16, justifyContent: 'center' }}>
                        <Badge status="success" text="Present" />
                        <Badge status="error" text="Absent" />
                        <Badge status="warning" text="Late" />
                        <Badge status="default" text="Weekly Off" />
                    </div>
                </div>
            ) : (
                <div>
                    <Alert
                        message="Listing of all punch records for the selected period."
                        type="info"
                        showIcon
                        style={{ marginBottom: 12 }}
                    />
                    <Table dataSource={logsData} columns={logsColumns} pagination={{ pageSize: 5 }} size="small" />
                </div>
            )}
        </Modal>
    );
};

export default EmployeeAttendanceDetailsModal;

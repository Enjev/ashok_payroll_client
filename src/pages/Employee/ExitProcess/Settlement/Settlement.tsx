import React, { useEffect, useState } from 'react';
import { Card, Row, Col, Typography, Divider, Form, InputNumber, Button, Spin, Input, Modal, Space, Tag, Tooltip, Grid, Breadcrumb, Flex } from 'antd';
import { ArrowLeftOutlined, CheckCircleOutlined, InfoCircleOutlined, DollarOutlined, FileTextOutlined, HomeOutlined } from '@ant-design/icons';
import { useParams, useNavigate } from 'react-router-dom';
import { api } from '../../../../services/api.client';
import toastService from '../../../../utils/toastService';
import { usePermissions } from '../../../../hooks/usePermission';
import './Settlement.css';
import '../../../Shift/Shift.css';

const { Title, Text } = Typography;
const { TextArea } = Input;
const { useBreakpoint } = Grid;

interface SettlementPreview {
    empNo: string;
    employeeName: string;
    lastWorkingDay: string;
    dateOfJoining: string;
    tenureYears: number;
    tenureMonths: number;
    finalMonthSalary: number;
    leaveEncashmentAmount: number;
    leaveBalance: number;
    gratuityAmount: number;
    noticePeriodPayout: number;
    otherEarnings: number;
    noticePeriodRecovery: number;
    assetRecovery: number;
    otherDeductions: number;
    netSettlementAmount: number;
    calculationNotes: string;
    // Persisted settlement metadata
    settlementId?: number;
    status?: string;
    noticePeriodRequiredDays?: number;
    noticePeriodServedDays?: number;
    remarks?: string;
}

export const Settlement: React.FC = () => {
    const { employeeId, exitId } = useParams<{ employeeId: string, exitId: string }>();
    const navigate = useNavigate();
    const screens = useBreakpoint();
    const isMobile = !screens.md;
    const [form] = Form.useForm();
    const { hasPermission } = usePermissions();
    
    const [loading, setLoading] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [approving, setApproving] = useState(false);
    const [preview, setPreview] = useState<SettlementPreview | null>(null);
    const [netAmount, setNetAmount] = useState<number>(0);

    const isApprovedOrPaid = preview?.status === 'APPROVED' || preview?.status === 'PAID';
    const canApprove = preview?.status === 'PENDING_APPROVAL' && hasPermission('EMPLOYEE:APPROVE');
    const canSave = !isApprovedOrPaid && (hasPermission('EMPLOYEE:UPDATE') || hasPermission('EMPLOYEE:CREATE'));

    const fetchPreview = async () => {
        if (!employeeId || !exitId) return;
        setLoading(true);
        try {
            const res = await api.get(`employees/${employeeId}/exit-process/${exitId}/settlement/preview`);
            const data = res.data;
            
            if (data.status === 'success' || data.success) {
                const p = data.data || data.result;
                setPreview(p);
                setNetAmount(p.netSettlementAmount);
                form.setFieldsValue({
                    noticePeriodRequiredDays: p.noticePeriodRequiredDays ?? 0,
                    noticePeriodServedDays: p.noticePeriodServedDays ?? 0,
                    noticePeriodPayout: p.noticePeriodPayout ?? 0,
                    noticePeriodRecovery: p.noticePeriodRecovery ?? 0,
                    assetRecovery: p.assetRecovery ?? 0,
                    otherEarnings: p.otherEarnings ?? 0,
                    otherDeductions: p.otherDeductions ?? 0,
                    remarks: p.remarks ?? ''
                });
            } else {
                toastService.error(data.message || 'Failed to fetch preview');
            }
        } catch (error: any) {
            toastService.error(error?.response?.data?.message || 'Error fetching settlement preview');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchPreview();
    }, [employeeId, exitId]);

    const handleValuesChange = (_: any, allValues: any) => {
        if (!preview) return;
        
        const earnings = (preview.finalMonthSalary || 0) + 
                         (preview.leaveEncashmentAmount || 0) + 
                         (preview.gratuityAmount || 0) + 
                         (allValues.noticePeriodPayout || 0) + 
                         (allValues.otherEarnings || 0);
                         
        const deductions = (allValues.noticePeriodRecovery || 0) + 
                           (allValues.assetRecovery || 0) + 
                           (allValues.otherDeductions || 0);
                           
        setNetAmount(earnings - deductions);
    };

    const handleSave = async (values: any) => {
        setSubmitting(true);
        try {
            const res = await api.post(`employees/${employeeId}/exit-process/${exitId}/settlement`, values);
            const data = res.data;
            if (data.status === 'success' || data.success) {
                toastService.success('Settlement saved successfully');
                await fetchPreview();
            } else {
                toastService.error(data.message || 'Failed to save settlement');
            }
        } catch (error: any) {
            toastService.error(error?.response?.data?.message || 'Error saving settlement');
        } finally {
            setSubmitting(false);
        }
    };

    const handleApprove = async () => {
        Modal.confirm({
            title: 'Approve Full & Final Settlement?',
            content: 'Are you sure you want to approve this settlement? This action cannot be undone.',
            onOk: async () => {
                setApproving(true);
                try {
                    const res = await api.put(`employees/${employeeId}/exit-process/${exitId}/settlement/approve`);
                    const data = res.data;
                    if (data.status === 'success' || data.success) {
                        toastService.success('Settlement approved successfully');
                        navigate(-1);
                    } else {
                        toastService.error(data.message || 'Failed to approve settlement');
                    }
                } catch (error: any) {
                    toastService.error(error?.response?.data?.message || 'Error approving settlement');
                } finally {
                    setApproving(false);
                }
            }
        });
    };

    const getStatusTagColor = (status?: string) => {
        switch (status) {
            case 'APPROVED': return 'green';
            case 'PAID': return 'blue';
            case 'PENDING_APPROVAL': return 'orange';
            default: return 'default';
        }
    };

    if (loading) {
        return <div style={{ textAlign: 'center', marginTop: 100 }}><Spin size="large" tip="Calculating settlement..." /></div>;
    }

    if (!preview) {
        return <div>Could not load settlement preview.</div>;
    }

    return (
        <div className={`settlement-container ${isMobile ? "shift-page-container-mobile" : "shift-page-container"}`}>
            <Row gutter={[16, 16]} align="middle" className="shift-header-row">
                <Col xs={24}>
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
                                    <Title level={3} className="shift-title">Full & Final Settlement</Title>
                                    <Text type="secondary" style={{ display: "block", marginTop: 2 }}>{preview.employeeName} ({preview.empNo})</Text>
                                    <Breadcrumb
                                        className="shift-breadcrumb-pointer"
                                        items={[
                                            { title: <HomeOutlined />, onClick: () => navigate('/') },
                                            { title: 'Exit Process', onClick: () => navigate(-1) },
                                            { title: 'Settlement' },
                                        ]}
                                    />
                                </div>
                            </Flex>
                            <Tag color={getStatusTagColor(preview.status)} style={{ fontSize: 13, padding: '4px 10px', width: 'fit-content' }}>
                                {preview.status || 'DRAFT'}
                            </Tag>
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
                                    <Title level={2} className="shift-title">Full & Final Settlement: {preview.employeeName} ({preview.empNo})</Title>
                                    <Breadcrumb
                                        className="shift-breadcrumb-pointer"
                                        items={[
                                            { title: <HomeOutlined />, onClick: () => navigate('/') },
                                            { title: 'Exit Process', onClick: () => navigate(-1) },
                                            { title: 'Settlement' },
                                        ]}
                                    />
                                </div>
                            </Flex>
                            <Tag color={getStatusTagColor(preview.status)} style={{ fontSize: 13, padding: '4px 10px' }}>
                                {preview.status || 'DRAFT'}
                            </Tag>
                        </Flex>
                    )}
                </Col>
            </Row>

            <Row gutter={24}>
                <Col xs={24} lg={16}>
                    <Card title={<><DollarOutlined /> Earnings & Deductions</>} className="mb-4">
                        <Form form={form} layout="vertical" disabled={isApprovedOrPaid} onFinish={handleSave} onValuesChange={handleValuesChange}>
                            <Row gutter={16}>
                                <Col span={12}>
                                    <div className="summary-box earning-box">
                                        <Text type="secondary">Final Month Salary (Prorated)</Text>
                                        <Title level={4}>₹{preview.finalMonthSalary?.toFixed(2)}</Title>
                                    </div>
                                </Col>
                                <Col span={12}>
                                    <div className="summary-box earning-box">
                                        <Text type="secondary">Leave Encashment ({preview.leaveBalance} days)</Text>
                                        <Title level={4}>₹{preview.leaveEncashmentAmount?.toFixed(2)}</Title>
                                    </div>
                                </Col>
                            </Row>
                            <Row gutter={16} className="mt-3">
                                <Col span={12}>
                                    <div className="summary-box earning-box">
                                        <Text type="secondary">Gratuity (Tenure: {preview.tenureYears} yrs)</Text>
                                        <Title level={4}>₹{preview.gratuityAmount?.toFixed(2)}</Title>
                                    </div>
                                </Col>
                                <Col span={12}>
                                    <Form.Item label="Other Earnings" name="otherEarnings">
                                        <InputNumber style={{ width: '100%' }} min={0} prefix="₹" />
                                    </Form.Item>
                                </Col>
                            </Row>

                            <Divider orientation="left">Notice Period & Assets</Divider>
                            <Row gutter={16}>
                                <Col span={12}>
                                    <Form.Item label="Notice Period Required (Days)" name="noticePeriodRequiredDays" rules={[{ required: true, message: 'Notice period required days must be provided' }]}>
                                        <InputNumber style={{ width: '100%' }} min={0} />
                                    </Form.Item>
                                </Col>
                                <Col span={12}>
                                    <Form.Item label="Notice Period Served (Days)" name="noticePeriodServedDays" rules={[{ required: true, message: 'Notice period served days must be provided' }]}>
                                        <InputNumber style={{ width: '100%' }} min={0} />
                                    </Form.Item>
                                </Col>
                            </Row>
                            <Row gutter={16}>
                                <Col span={12}>
                                    <Form.Item label="Notice Period Recovery (If Shortfall)" name="noticePeriodRecovery">
                                        <InputNumber style={{ width: '100%' }} min={0} prefix="₹" />
                                    </Form.Item>
                                </Col>
                                <Col span={12}>
                                    <Form.Item label="Asset Recovery (Damages / Not Returned)" name="assetRecovery">
                                        <InputNumber style={{ width: '100%' }} min={0} prefix="₹" />
                                    </Form.Item>
                                </Col>
                            </Row>

                            <Divider orientation="left">Other Deductions</Divider>
                            <Row gutter={16}>
                                <Col span={12}>
                                    <Form.Item label="Other Deductions" name="otherDeductions">
                                        <InputNumber style={{ width: '100%' }} min={0} prefix="₹" />
                                    </Form.Item>
                                </Col>
                                <Col span={12}>
                                    <Form.Item label="Remarks / Settlement Notes" name="remarks">
                                        <TextArea rows={2} placeholder="Add any notes regarding recoveries or special payments" />
                                    </Form.Item>
                                </Col>
                            </Row>

                            {canSave && (
                                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 24 }}>
                                    <Button onClick={() => form.resetFields()}>Reset Defaults</Button>
                                    <Button type="primary" htmlType="submit" loading={submitting}>Save Settlement Draft</Button>
                                </div>
                            )}
                        </Form>
                    </Card>
                </Col>

                <Col xs={24} lg={8}>
                    <Card title="Settlement Summary" className="net-payable-card" style={{ backgroundColor: '#f0f2f5' }}>
                        <div style={{ textAlign: 'center', marginBottom: 24 }}>
                            <Text type="secondary" style={{ fontSize: 16 }}>Net Payable Amount</Text>
                            <Title level={1} style={{ color: netAmount >= 0 ? '#52c41a' : '#f5222d', margin: '8px 0' }}>
                                ₹{netAmount?.toFixed(2)}
                            </Title>
                            {netAmount < 0 && <Tag color="error">Recovery from Employee</Tag>}
                        </div>
                        <Divider />
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                            {hasPermission('EMPLOYEE:APPROVE') && (
                                <Tooltip title={
                                    preview.status !== 'PENDING_APPROVAL'
                                        ? (isApprovedOrPaid ? `Settlement is already ${preview.status?.toLowerCase()}` : "Save draft first to submit for approval")
                                        : undefined
                                }>
                                    <span>
                                        <Button
                                            type="primary"
                                            size="large"
                                            icon={<CheckCircleOutlined />}
                                            onClick={handleApprove}
                                            loading={approving}
                                            disabled={!canApprove}
                                            style={{ backgroundColor: canApprove ? '#52c41a' : undefined }}
                                            block
                                        >
                                            {preview.status === 'APPROVED' ? 'Settlement Approved' : 'Approve & Finalize Settlement'}
                                        </Button>
                                    </span>
                                </Tooltip>
                            )}
                            
                            <Card size="small" title={<><InfoCircleOutlined /> Engine Log</>} style={{ marginTop: 16, backgroundColor: '#fafafa' }}>
                                <pre style={{ whiteSpace: 'pre-wrap', fontSize: 11, margin: 0, color: '#595959' }}>
                                    {preview.calculationNotes}
                                </pre>
                            </Card>
                        </div>
                    </Card>
                </Col>
            </Row>
        </div>
    );
};

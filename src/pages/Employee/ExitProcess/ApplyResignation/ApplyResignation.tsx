import { previewUploadFile } from "../../../../utils/previewUploadFile";
import React, { useState, useEffect } from 'react';
import { Form, Input, Button, DatePicker, Select, Card, Typography, Row, Col, Avatar, Divider, Checkbox, Upload, Spin, Steps, Tag, Timeline, Modal, Table, Tooltip, Space, Grid, Breadcrumb, Flex } from 'antd';
import { ArrowLeftOutlined, CheckCircleOutlined, UserOutlined, UploadOutlined, ClockCircleOutlined, CheckOutlined, CloseOutlined, StopOutlined, FileTextOutlined, EyeOutlined, ReloadOutlined, SearchOutlined, HomeOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import './ApplyResignation.css';
import '../../../Shift/Shift.css';
import { superAdmin, leaveService, fileUploadService } from '../../../../services/api.services';
import dayjs from 'dayjs';
import toastService from '../../../../utils/toastService';

const { Title, Text } = Typography;
const { Option } = Select;
const { TextArea } = Input;
const { useBreakpoint } = Grid;

interface EmployeeData {
  empNo: string;
  firstName: string;
  lastName?: string;
  personalEmailAddress?: string;
  designation: string;
  department: string;
  dateOfJoining: string;
  photoSrc?: string;
}

interface ResignationData {
  id: number;
  empNo: string;
  employeeName: string;
  designation: string;
  department: string;
  lastWorkingDay: string;
  reasonForExit: string;
  otherReason?: string;
  personalEmailAddress: string;
  notes?: string;
  status: string;
  approverEmpNo?: string;
  approverRemarks?: string;
  approvalDate?: string;
  createdAt: string;
  updatedAt: string;
}

const ApplyResignation: React.FC = () => {
    const [form] = Form.useForm();
    const reasonForExit = Form.useWatch('reasonForExit', form);
    const [loading, setLoading] = useState(false);
    const [empLoading, setEmpLoading] = useState(true);
    const [employeeData, setEmployeeData] = useState<EmployeeData | null>(null);
    const [resignationData, setResignationData] = useState<ResignationData | null>(null);
    const [resignationHistory, setResignationHistory] = useState<ResignationData[]>([]);
    const [detailsModalVisible, setDetailsModalVisible] = useState(false);
    const [isReapplying, setIsReapplying] = useState(false);
    const [managers, setManagers] = useState<any[]>([]);
    const [approverLoading, setApproverLoading] = useState(false);
    const [resignationLetter, setResignationLetter] = useState<any>(null);
    const [reportingManagerId, setReportingManagerId] = useState<string | null>(null);
    const [withdrawalLoading, setWithdrawalLoading] = useState(false);
    const navigate = useNavigate();
    const screens = useBreakpoint();
    const isMobile = !screens.md;

    // Fetch approver info similar to ApplyOvertime
    const fetchApproverInfo = async (empNo: string) => {
        try {
            setApproverLoading(true);
            const resp = await leaveService.getApproverInfo(empNo);

            // Handle both response directly and fallback from other services
            let approverData = null;
            if ((resp?.status === 'success' || resp?.success) && resp?.data) {
                approverData = resp.data;
            }

            if (approverData && approverData.approverFound) {
                if (approverData.approvers && approverData.approvers.length > 0) {
                    setManagers(
                        approverData.approvers.map((app: any) => ({
                            empNo: app.empNo,
                            firstName: app.name || app.firstName,
                            lastName: app.lastName || '',
                        }))
                    );
                } else if (approverData.approverEmpNo) {
                    setManagers([
                        {
                            empNo: approverData.approverEmpNo,
                            firstName: approverData.approverName || approverData.approverEmpNo,
                            lastName: '',
                        },
                    ]);
                }

                if (approverData.approverEmpNo) {
                    setReportingManagerId(approverData.approverEmpNo);
                    form.setFieldValue('reportingManager', approverData.approverEmpNo);
                }
            }
        } catch (e: any) {
            console.warn('Unable to fetch approver:', e);
            // Fallback: just use the reporting manager from job details
        } finally {
            setApproverLoading(false);
        }
    };

    // Get empNo from storage
    const getEmpNo = (): string | null => {
        let empNo = localStorage.getItem('empNo');
        if (!empNo) {
            const userData = localStorage.getItem('user');
            if (userData) {
                try {
                    const userObj = JSON.parse(userData);
                    empNo = userObj?.empNo;
                } catch (e) {
                    console.error('Failed to parse user data:', e);
                }
            }
        }
        return empNo;
    };

    useEffect(() => {
        const fetchEmployeeData = async () => {
            try {
                setEmpLoading(true);
                const empNo = getEmpNo();

                if (!empNo) {
                    toastService.error('Employee ID not found. Please log in again.');
                    return;
                }

                console.log('Fetching employee data for:', empNo);
                
                // Fetch employee details
                const response = await superAdmin.getEmployeeById(empNo);
                const payload = response?.data || response?.result || response;
                const employee = payload?.employee || payload || {};
                const job = payload?.employeeJob || payload?.jobDetail || {};

                setEmployeeData({
                    empNo: employee?.employeeNo || empNo,
                    firstName: employee?.firstName || '-',
                    lastName: employee?.lastName,
                    personalEmailAddress: employee?.emailId || '',
                    designation: job?.designation || '-',
                    department: job?.department || '-',
                    dateOfJoining: job?.dateOfJoining ? dayjs(job.dateOfJoining).format('DD/MM/YYYY') : '-',
                });

                // Prefill personal email if available
                if (employee?.emailId) {
                    form.setFieldValue('personalEmailAddress', employee.emailId);
                }

                // Fetch approver/reporting manager info
                await fetchApproverInfo(empNo);

                // Fetch resignation history
                console.log('Fetching resignation history for:', empNo);
                try {
                    const resignationResponse = await superAdmin.getResignationHistory(empNo);
                    const resignations = resignationResponse?.data || resignationResponse?.result || [];
                    
                    if (Array.isArray(resignations) && resignations.length > 0) {
                        // Store all history
                        setResignationHistory(resignations);
                        // Show the most recent resignation
                        setResignationData(resignations[0]);
                    }
                } catch (error) {
                    console.warn('No resignation found or error fetching:', error);
                    // No resignation is fine, continue
                }
            } catch (error: any) {
                console.error('Error fetching employee data:', error);
                const errorMsg = error?.message || error?.error || 'Failed to load employee details';
                toastService.error(errorMsg);
            } finally {
                setEmpLoading(false);
            }
        };

        fetchEmployeeData();
    }, [form]);

    const onFinish = async (values: any) => {
        try {
            setLoading(true);
            
            if (!employeeData) {
                toastService.error('Employee data not loaded');
                return;
            }

            // Format the data for API
            const exitData = {
                lastWorkingDay: values.lastWorkingDay.format('YYYY-MM-DD'),
                reasonForExit: values.reasonForExit,
                otherReason: values.otherReason || null,
                personalEmailAddress: values.personalEmailAddress?.trim() || null,
                reportingManager: values.reportingManager || null,
                notes: values.notes || null,
            };

            // Extract the actual File object from either component state or form values
            const rawFile = resignationLetter || values.resignationLetter;
            let fileToUpload: File | null = null;
            if (rawFile instanceof File) {
                fileToUpload = rawFile;
            } else if (rawFile?.originFileObj instanceof File) {
                fileToUpload = rawFile.originFileObj;
            } else if (Array.isArray(rawFile) && rawFile.length > 0) {
                const first = rawFile[0];
                fileToUpload = first instanceof File ? first : (first?.originFileObj instanceof File ? first.originFileObj : null);
            } else if (rawFile?.fileList?.[0]) {
                const first = rawFile.fileList[0];
                fileToUpload = first instanceof File ? first : (first?.originFileObj instanceof File ? first.originFileObj : null);
            }

            let uploadedFileUrl = null;
            if (fileToUpload) {
                const uploadResp = await fileUploadService.uploadFile(fileToUpload, 'resignation');
                uploadedFileUrl = uploadResp?.data?.key || uploadResp?.data?.url || (typeof uploadResp?.data === 'string' ? uploadResp.data : null) || uploadResp?.result || null;
            }

            const payload = {
                ...exitData,
                resignationLetter: uploadedFileUrl
            };

            await superAdmin.initiateExitProcess(employeeData.empNo, payload);

            toastService.success('Resignation submitted successfully. Awaiting manager approval.');
            form.resetFields();
            setResignationLetter(null);
            setIsReapplying(false);
            
            // Refresh resignation history
            try {
                const resignationResponse = await superAdmin.getResignationHistory(employeeData.empNo);
                const resignations = resignationResponse?.data || resignationResponse?.result || [];
                if (Array.isArray(resignations) && resignations.length > 0) {
                    setResignationHistory(resignations);
                    setResignationData(resignations[0]);
                }
            } catch (err) {
                console.warn('Failed to refresh resignation history:', err);
            }
        } catch (error: any) {
            console.error('Error submitting resignation:', error);
            toastService.error(error?.message || error?.error || 'Failed to submit resignation');
        } finally {
            setLoading(false);
        }
    };

    const handleWithdrawResignation = async () => {
        try {
            setWithdrawalLoading(true);
            
            if (!resignationData) {
                toastService.error('Resignation data not found');
                return;
            }

            // Call withdrawal API
            await superAdmin.withdrawResignation(resignationData.id, {
                withdrawalReason: 'Employee requested withdrawal',
                empNo: employeeData?.empNo
            });

            toastService.success('Resignation withdrawn successfully');

            // Refresh resignation history after withdrawal
            try {
                const empNo = employeeData?.empNo || getEmpNo();
                if (empNo) {
                    const resignationResponse = await superAdmin.getResignationHistory(empNo);
                    const resignations = resignationResponse?.data || resignationResponse?.result || [];
                    
                    if (Array.isArray(resignations) && resignations.length > 0) {
                        setResignationHistory(resignations);
                        setResignationData(resignations[0]);
                    } else {
                        // No active resignations left
                        setResignationData(null);
                        setResignationHistory([]);
                    }
                }
            } catch (err) {
                console.warn('Failed to refresh resignation history:', err);
                // Still consider it successful even if refresh fails
                setResignationData(null);
            }
        } catch (error: any) {
            console.error('Error withdrawing resignation:', error);
            const errorMsg = error?.message || error?.error || 'Failed to withdraw resignation';
            toastService.error(errorMsg);
        } finally {
            setWithdrawalLoading(false);
        }
    };

    // Get status color and icon
    const getStatusConfig = (status: string) => {
        switch (status) {
            case 'PENDING_APPROVAL':
                return { color: 'orange', icon: <ClockCircleOutlined />, label: 'Pending Approval' };
            case 'APPROVED':
                return { color: 'green', icon: <CheckCircleOutlined />, label: 'Approved' };
            case 'REJECTED':
                return { color: 'red', icon: <CloseOutlined />, label: 'Rejected' };
            // WITHDRAWN was missing — caused the status card to never render
            // for this state, so the empty form appeared without the user clicking Re-apply.
            case 'WITHDRAWN':
                return { color: 'default', icon: <StopOutlined />, label: 'Withdrawn' };
            default:
                return { color: 'blue', icon: <FileTextOutlined />, label: status };
        }
    };

    // Get progress step
    const getProgressStep = (status: string): number => {
        switch (status) {
            case 'PENDING_APPROVAL':
                return 1;
            case 'APPROVED':
                return 2;
            case 'REJECTED':
                return 2;
            case 'WITHDRAWN':
                return 0;  // Reset — back to start
            default:
                return 0;
        }
    };

    if (empLoading) {
        return (
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
                <Spin tip="Loading employee details..." />
            </div>
        );
    }

    // Show the status card whenever a resignation record exists AND the user
    // has NOT explicitly clicked "Re-apply". Covers PENDING, APPROVED, REJECTED, and
    // WITHDRAWN. The form only renders when there is no record OR isReapplying is true.
    const hasActiveResignation = !!resignationData && !isReapplying;
    const statusConfig = resignationData ? getStatusConfig(resignationData.status) : null;
    const isApproved = resignationData?.status === 'APPROVED';
    const isRejected = resignationData?.status === 'REJECTED';
    const isWithdrawn = resignationData?.status === 'WITHDRAWN';
    const isPending = resignationData?.status === 'PENDING_APPROVAL';

    const pageTitle = hasActiveResignation
        ? 'Resignation Status'
        : isReapplying
            ? 'Re-apply for Resignation'
            : 'Apply Resignation';

    return (
        <div className={`exit-process-container ${isMobile ? "shift-page-container-mobile" : "shift-page-container"}`}>
            {/* Header */}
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
                                    <Title level={3} className="shift-title">{pageTitle}</Title>
                                    <Breadcrumb
                                        className="shift-breadcrumb-pointer"
                                        items={[
                                            { title: <HomeOutlined />, onClick: () => navigate('/') },
                                            { title: 'Exit Process', onClick: () => navigate(-1) },
                                            { title: pageTitle },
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
                                    <Title level={2} className="shift-title">{pageTitle}</Title>
                                    <Breadcrumb
                                        className="shift-breadcrumb-pointer"
                                        items={[
                                            { title: <HomeOutlined />, onClick: () => navigate('/') },
                                            { title: 'Exit Process', onClick: () => navigate(-1) },
                                            { title: pageTitle },
                                        ]}
                                    />
                                </div>
                            </Flex>
                        </Flex>
                    )}
                </Col>
            </Row>

            <Row gutter={[24, 24]} className="exit-process-content">
                {/* Left Column - Content toggles between Status View and Form */}
                <Col xs={24} lg={14} xl={16}>
                    {hasActiveResignation && statusConfig ? (
                        // STATUS VIEW
                            <Card className="exit-form-card" variant="borderless" styles={{ body: { padding: '24px' } }}>
                                {/* Status Header */}
                                <div style={{ textAlign: 'center', marginBottom: '32px' }}>
                                    <div style={{ fontSize: '48px', color: statusConfig.color, marginBottom: '12px' }}>
                                        {statusConfig.icon}
                                    </div>
                                    <Title level={3} style={{ margin: 0, marginBottom: '4px' }}>
                                        {statusConfig.label}
                                    </Title>
                                    <Text type="secondary">
                                        Application submitted on {dayjs(resignationData.createdAt).format('DD MMM YYYY')}
                                    </Text>
                                </div>

                                {/* Progress Timeline */}
                                <div style={{ marginBottom: '32px' }}>
                                    <Title level={5}>Approval Progress</Title>
                                    <Steps
                                        current={getProgressStep(resignationData.status)}
                                        status={isRejected ? 'error' : isApproved ? 'finish' : 'process'}
                                        items={[
                                            {
                                                title: 'Submitted',
                                                description: 'You have submitted your resignation',
                                            },
                                            {
                                                title: 'Under Review',
                                                description: 'Manager is reviewing your resignation',
                                            },
                                            {
                                                title: 'Decision',
                                                description: isApproved ? 'Resignation Approved' : isRejected ? 'Resignation Rejected' : '',
                                            },
                                        ]}
                                    />
                                </div>

                                <Divider />

                                {/* Approver Details */}
                                {(isApproved || isRejected) && (
                                    <>
                                        <Divider />
                                        <div>
                                            <Title level={5}>
                                                {isApproved ? 'Approval' : 'Rejection'} Details
                                            </Title>
                                            <Row gutter={16}>
                                                <Col xs={24} md={12}>
                                                    <div className="detail-box">
                                                        <Text type="secondary">Approved By</Text>
                                                        <div style={{ fontSize: '16px', fontWeight: 600 }}>
                                                            {resignationData.approverEmpNo || '-'}
                                                        </div>
                                                    </div>
                                                </Col>
                                                <Col xs={24} md={12}>
                                                    <div className="detail-box">
                                                        <Text type="secondary">{isApproved ? 'Approval' : 'Rejection'} Date</Text>
                                                        <div style={{ fontSize: '16px', fontWeight: 600 }}>
                                                            {resignationData.approvalDate 
                                                                ? dayjs(resignationData.approvalDate).format('DD MMM YYYY')
                                                                : dayjs(resignationData.updatedAt).format('DD MMM YYYY')
                                                            }
                                                        </div>
                                                    </div>
                                                </Col>
                                                {resignationData.approverRemarks && (
                                                    <Col xs={24}>
                                                        <div className="detail-box">
                                                            <Text type="secondary">
                                                                {isApproved ? 'Approval' : 'Rejection'} Comments
                                                            </Text>
                                                            <div style={{ fontSize: '14px', marginTop: '8px' }}>
                                                                {resignationData.approverRemarks}
                                                            </div>
                                                        </div>
                                                    </Col>
                                                )}
                                            </Row>
                                        </div>
                                    </>
                                )}

                                {/* Action Buttons */}
                                <div style={{ marginTop: '32px', display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                                {(isRejected || isWithdrawn) && (
                                        <Button
                                            type="primary"
                                            onClick={() => {
                                                setIsReapplying(true);
                                                form.resetFields();
                                            }}
                                        >
                                            Re-apply
                                        </Button>
                                    )}
                                    {isPending && (
                                        <Button
                                            type="primary"
                                            danger
                                            loading={withdrawalLoading}
                                            onClick={() => {
                                                Modal.confirm({
                                                    title: 'Withdraw Resignation',
                                                    content: 'Are you sure you want to withdraw your resignation application? This action cannot be undone.',
                                                    okText: 'Yes, Withdraw',
                                                    okType: 'danger',
                                                    cancelText: 'No, Cancel',
                                                    onOk() {
                                                        return handleWithdrawResignation();
                                                    },
                                                });
                                            }}
                                        >
                                            Withdraw Application
                                        </Button>
                                    )}
                                </div>
                            </Card>
                        ) : (
                            // RE-APPLY FORM
                            <Card className="exit-form-card" variant="borderless" styles={{ body: { padding: '24px' } }}>
                                <div className="section-title">
                                    <CheckCircleOutlined style={{ color: '#52c41a', marginRight: '8px', fontSize: '18px' }} />
                                    <span>Exit Details</span>
                                </div>
                                <Divider style={{ marginTop: '12px', marginBottom: '24px' }} />

                                <Form
                                    form={form}
                                    layout="vertical"
                                    onFinish={onFinish}
                                    initialValues={{
                                        personalEmailAddress: employeeData?.personalEmailAddress || '',
                                        awareNoticePeriod: false
                                    }}
                                    requiredMark={true}
                                >
                                    <Row gutter={16}>
                                        <Col xs={24} md={12}>
                                            <Form.Item
                                                name="lastWorkingDay"
                                                label={<span className="custom-label">Expected Last Working Day</span>}
                                                rules={[{ required: true, message: 'Please select expected last working day' }]}
                                            >
                                                <DatePicker style={{ width: '100%' }} placeholder="Select last working day" />
                                            </Form.Item>
                                        </Col>
                                        <Col xs={24} md={12}>
                                            <Form.Item
                                                name="reasonForExit"
                                                label={<span className="custom-label">Reason for Exit</span>}
                                                rules={[{ required: true, message: 'Please select reason for exit' }]}
                                            >
                                                <Select placeholder="Select reason for exit">
                                                    <Option value="better_opportunity">Better Opportunity</Option>
                                                    <Option value="health_issues">Health Issues</Option>
                                                    <Option value="personal_reasons">Personal Reasons</Option>
                                                    <Option value="relocation">Relocation</Option>
                                                    <Option value="higher_education">Higher Education</Option>
                                                    <Option value="other">Other</Option>
                                                </Select>
                                            </Form.Item>
                                        </Col>

                                        {reasonForExit === 'other' && (
                                            <Col xs={24} md={12}>
                                                <Form.Item
                                                    name="otherReason"
                                                    label={<span className="custom-label">Please Specify Reason</span>}
                                                    rules={[{ required: true, message: 'Please specify your reason' }, { max: 255, message: 'Reason must not exceed 255 characters' }]}
                                                >
                                                    <Input placeholder="Type your reason here" maxLength={255} />
                                                </Form.Item>
                                            </Col>
                                        )}

                                        <Col xs={24} md={12}>
                                            <Form.Item
                                                name="personalEmailAddress"
                                                label={<span className="custom-label">Personal Email Address <span style={{ color: '#8c8c8c', fontWeight: 400 }}>(Optional)</span></span>}
                                                rules={[
                                                    { type: 'email', message: 'Please enter a valid email' },
                                                ]}
                                            >
                                                <Input placeholder="Enter your personal email (optional)" type="email" />
                                            </Form.Item>
                                        </Col>

                                        <Col xs={24} md={12}>
                                            <Form.Item
                                                name="reportingManager"
                                                label={<span className="custom-label">Reporting To (Manager)</span>}
                                                tooltip="Your resignation will be sent to this manager for approval. Pre-filled with your reporting manager."
                                                rules={[{ required: true, message: 'Please select your reporting manager' }]}
                                            >
                                                <Select
                                                    showSearch
                                                    placeholder="Select reporting manager"
                                                    allowClear
                                                    suffixIcon={<SearchOutlined />}
                                                    loading={approverLoading}
                                                    filterOption={(input, option) => {
                                                        const childrenStr = Array.isArray(option?.children)
                                                            ? option?.children.join('')
                                                            : (option?.children ?? '').toString();
                                                        return (childrenStr || '').toLowerCase().includes((input || '').toLowerCase());
                                                    }}
                                                >
                                                    {managers.map((emp) => (
                                                        <Select.Option key={emp.empNo} value={emp.empNo}>
                                                            {emp.firstName} {emp.lastName || ''} ({emp.empNo})
                                                        </Select.Option>
                                                    ))}
                                                </Select>
                                            </Form.Item>
                                        </Col>

                                        <Col xs={24}>
                                            <Form.Item
                                                name="notes"
                                                label={<span className="custom-label">Additional Notes</span>}
                                            >
                                                <TextArea placeholder="Any additional information..." rows={3} />
                                            </Form.Item>
                                        </Col>

                                        <Col xs={24} md={12}>
                                            <Form.Item
                                                name="resignationLetter"
                                                label={<span className="custom-label">Resignation Letter (Optional)</span>}
                                                valuePropName="fileList"
                                                getValueFromEvent={(e) => Array.isArray(e) ? e : e?.fileList}
                                            >
                                                <Upload
                                                    onPreview={previewUploadFile}
                                                    beforeUpload={(file) => {
                                                        setResignationLetter(file);
                                                        return false;
                                                    }}
                                                    onRemove={() => setResignationLetter(null)}
                                                    maxCount={1}
                                                    accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                                                    onChange={({ file, fileList }) => {
                                                        if (!fileList || fileList.length === 0) {
                                                            setResignationLetter(null);
                                                        } else {
                                                            const actual = file?.originFileObj || fileList[0]?.originFileObj || file;
                                                            if (actual instanceof File) {
                                                                setResignationLetter(actual);
                                                            }
                                                        }
                                                    }}
                                                >
                                                    <Button icon={<UploadOutlined />}>Upload Letter</Button>
                                                </Upload>
                                            </Form.Item>
                                        </Col>

                                        <Col xs={24} md={12}>
                                            <Form.Item
                                                name="awareNoticePeriod"
                                                valuePropName="checked"
                                                style={{ marginBottom: '16px', marginTop: '32px' }}
                                            >
                                                <Checkbox>Are you aware of the notice period?</Checkbox>
                                            </Form.Item>
                                        </Col>
                                    </Row>

                                    <div className="form-actions-right">
                                        {resignationData && (
                                            <Button type="default" onClick={() => {
                                                setIsReapplying(false);
                                                form.resetFields();
                                            }}>
                                                Cancel
                                            </Button>
                                        )}
                                        <Button type="primary" htmlType="submit" loading={loading}>
                                            {resignationData ? 'Re-apply' : 'Submit Application'}
                                        </Button>
                                    </div>
                                </Form>
                            </Card>
                        )}
                    </Col>

                    {/* Right Employee Details Column */}
                    <Col xs={24} lg={10} xl={8}>
                        <Card className="employee-details-card" variant="borderless" styles={{ body: { padding: '24px' } }}>
                            <div className="section-title">
                                <span>Your Details</span>
                            </div>
                            <Divider style={{ marginTop: '12px', marginBottom: '24px' }} />

                            <div className="employee-profile-box">
                                <Avatar size={72} icon={<UserOutlined />} className="emp-avatar" />

                                <div className="emp-info-table">
                                    <div className="info-row">
                                        <Text type="secondary" className="info-label">Emp. ID</Text>
                                        <Text className="info-value">{employeeData?.empNo || '-'}</Text>
                                    </div>
                                    <div className="info-row">
                                        <Text type="secondary" className="info-label">Emp. Name</Text>
                                        <Text className="info-value">{employeeData?.firstName} {employeeData?.lastName}</Text>
                                    </div>
                                    <div className="info-row">
                                        <Text type="secondary" className="info-label">Designation</Text>
                                        <Text className="info-value">{employeeData?.designation}</Text>
                                    </div>
                                    <div className="info-row">
                                        <Text type="secondary" className="info-label">Department</Text>
                                        <Text className="info-value">{employeeData?.department}</Text>
                                    </div>
                                    <div className="info-row">
                                        <Text type="secondary" className="info-label">Date of Joining</Text>
                                        <Text className="info-value">{employeeData?.dateOfJoining}</Text>
                                    </div>
                                </div>
                            </div>
                        </Card>

                        {/* Resignation History Table */}
                        <Card className="employee-details-card" variant="borderless" styles={{ body: { padding: '24px' } }} style={{ marginTop: '16px' }}>
                            <div className="section-title">
                                <span>Resignation History</span>
                            </div>
                            <Divider style={{ marginTop: '12px', marginBottom: '16px' }} />

                            <Table
                                dataSource={resignationHistory.map((item) => ({
                                    ...item,
                                    key: item.id,
                                }))}
                                pagination={{ pageSize: 5, size: 'small', hideOnSinglePage: true }}
                                size="small"
                                locale={{ emptyText: 'No resignation history found' }}
                                columns={[
                                    {
                                        title: 'Applied On',
                                        dataIndex: 'createdAt',
                                        key: 'appliedOn',
                                        render: (date: string) => dayjs(date).format('DD MMM YYYY'),
                                        width: 110,
                                    },
                                    {
                                        title: 'Last Working Day',
                                        dataIndex: 'lastWorkingDay',
                                        key: 'lastWorkingDay',
                                        render: (text: string) => dayjs(text).format('DD MMM YYYY'),
                                        width: 130,
                                    },
                                    {
                                        title: 'Reason',
                                        dataIndex: 'reasonForExit',
                                        key: 'reason',
                                        render: (text: string) => (
                                            <Tooltip title={text.replace(/_/g, ' ')}>
                                                <span style={{ textTransform: 'capitalize' }}>
                                                    {text.replace(/_/g, ' ')}
                                                </span>
                                            </Tooltip>
                                        ),
                                        ellipsis: true,
                                    },
                                    {
                                        title: 'Status',
                                        dataIndex: 'status',
                                        key: 'status',
                                        render: (status: string) => {
                                            const config = getStatusConfig(status);
                                            return <Tag color={config.color}>{config.label}</Tag>;
                                        },
                                        width: 120,
                                    },
                                    {
                                        title: '',
                                        key: 'action',
                                        render: (_: any, record: any) => (
                                            <Tooltip title="View Details">
                                                <Button
                                                    type="text"
                                                    size="small"
                                                    icon={<EyeOutlined />}
                                                    onClick={() => {
                                                        Modal.info({
                                                            title: `Resignation — ${dayjs(record.createdAt).format('DD MMM YYYY')}`,
                                                            width: 520,
                                                            content: (
                                                                <div style={{ marginTop: '12px' }}>
                                                                    <p><strong>Applied On:</strong> {dayjs(record.createdAt).format('DD MMM YYYY')}</p>
                                                                    <p><strong>Last Working Day:</strong> {dayjs(record.lastWorkingDay).format('DD MMM YYYY')}</p>
                                                                    <p><strong>Reason for Exit:</strong> <span style={{ textTransform: 'capitalize' }}>{record.reasonForExit.replace(/_/g, ' ')}</span></p>
                                                                    {record.otherReason && <p><strong>Additional Details:</strong> {record.otherReason}</p>}
                                                                    <p><strong>Personal Email:</strong> {record.personalEmailAddress}</p>
                                                                    <p><strong>Status:</strong> <Tag color={getStatusConfig(record.status).color}>{getStatusConfig(record.status).label}</Tag></p>
                                                                    {(record.status === 'APPROVED' || record.status === 'REJECTED') && (
                                                                        <>
                                                                            <p><strong>Decision Date:</strong> {dayjs(record.approvalDate || record.updatedAt).format('DD MMM YYYY')}</p>
                                                                            {record.approverRemarks && <p><strong>Comments:</strong> {record.approverRemarks}</p>}
                                                                        </>
                                                                    )}
                                                                </div>
                                                            ),
                                                            okText: 'Close',
                                                        });
                                                    }}
                                                />
                                            </Tooltip>
                                        ),
                                        width: 48,
                                    },
                                ]}
                                scroll={{ x: 400 }}
                                style={{ fontSize: '12px' }}
                            />
                        </Card>
                    </Col>
                </Row>
            </div>
        );
};

export default ApplyResignation;



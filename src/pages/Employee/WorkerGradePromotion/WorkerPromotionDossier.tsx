import React, { useState, useEffect } from 'react';
import { Card, Col, Row, Typography, Tag, Divider, Steps, Alert, Button, Flex, Modal, Input, Breadcrumb, Spin, Tabs, Table } from 'antd';
import { SafetyCertificateOutlined, LineChartOutlined, CloseOutlined, CheckOutlined, HomeOutlined, ArrowLeftOutlined } from '@ant-design/icons';
import { useNavigate, useParams } from 'react-router-dom';
import dayjs from 'dayjs';
import { superAdmin } from '../../../services/api.services';
import toastService from '../../../utils/toastService';
import './WorkerGradePromotion.css';

const { Text, Title, Paragraph } = Typography;
const { Step } = Steps;
const { TextArea } = Input;

const WorkerPromotionDossier: React.FC = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();

  const [promotion, setPromotion] = useState<any>(null);
  const [analytics, setAnalytics] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [workGrades, setWorkGrades] = useState<any[]>([]);
  
  const [isRejectModalOpen, setIsRejectModalOpen] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [actionNotes, setActionNotes] = useState('');
  const [processingAction, setProcessingAction] = useState(false);

  useEffect(() => {
    if (id) {
      fetchPromotionDetails();
    }
  }, [id]);

  const fetchPromotionDetails = async () => {
    setLoading(true);
    try {
      const [res, gradeRes] = await Promise.allSettled([
        superAdmin.getWorkerPromotionById(Number(id)),
        superAdmin.searchWorkGrade('', 0, 1000)
      ]);

      if (gradeRes.status === 'fulfilled' && gradeRes.value) {
        const gList = gradeRes.value.data?.content || gradeRes.value.data || [];
        setWorkGrades(Array.isArray(gList) ? gList : []);
      }

      if (res.status === 'fulfilled' && res.value && res.value.data) {
        setPromotion(res.value.data);
        
        // Fetch detailed analytics using the empNo from the promotion
        try {
          const analyticsRes = await superAdmin.getWorkerPromotionAnalytics(res.value.data.empNo);
          if (analyticsRes && analyticsRes.data) {
            setAnalytics(analyticsRes.data);
          }
        } catch (analyticsErr) {
          toastService.error('Failed to load detailed analytics');
        }
      }
    } catch (err: any) {
      toastService.error(typeof err === 'string' ? err : 'Failed to load promotion dossier.');
    } finally {
      setLoading(false);
    }
  };

  const renderLevelBadge = (level: number, status: string) => {
    if (status === 'REJECTED') return <Tag color="error">Rejected at L{level}</Tag>;
    if (status === 'APPROVED') return <Tag color="success">Approved (L4)</Tag>;
    
    switch (level) {
      case 1: return <Tag color="warning" icon={<span style={{ marginRight: 4 }}>🕒</span>}>L1: Supervisor Review</Tag>;
      case 2: return <Tag color="processing" icon={<span style={{ marginRight: 4 }}>🕒</span>}>L2: Manager Review</Tag>;
      case 3: return <Tag color="purple" icon={<span style={{ marginRight: 4 }}>🕒</span>}>L3: GM Review</Tag>;
      case 4: return <Tag color="magenta" icon={<span style={{ marginRight: 4 }}>🕒</span>}>L4: MD Approval</Tag>;
      default: return <Tag>Unknown</Tag>;
    }
  };

  const handleAction = async (action: 'APPROVE' | 'REJECT') => {
    if (!promotion) return;
    if (action === 'REJECT' && !rejectionReason.trim()) {
      toastService.warning('Please enter a rejection reason.');
      return;
    }

    setProcessingAction(true);
    try {
      const payload = {
        action,
        notes: actionNotes,
        rejectionReason: action === 'REJECT' ? rejectionReason : undefined
      };

      await superAdmin.processWorkerPromotionAction(promotion.id, payload);
      toastService.success(`Promotion successfully ${action.toLowerCase()}d!`);
      
      if (action === 'REJECT') {
        setIsRejectModalOpen(false);
      }
      navigate(-1);
    } catch (err: any) {
      toastService.error(err.response?.data?.message || `Failed to ${action.toLowerCase()} promotion.`);
    } finally {
      setProcessingAction(false);
    }
  };

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '100px 0' }}>
        <Spin size="large" tip="Loading Dossier..." />
      </div>
    );
  }

  if (!promotion) {
    return (
      <div style={{ padding: 24 }}>
        <Alert type="error" message="Promotion not found" description="The requested promotion dossier could not be found." />
      </div>
    );
  }

  return (
    <div className="worker-promotion-container">
      {/* Header */}
      <Row className="header-row" style={{ marginBottom: 24 }}>
        <Col span={24}>
          <Flex align="center" gap="large">
            <span onClick={() => navigate(-1)} className="shift-back-link-desktop">
              <ArrowLeftOutlined /> Back
            </span>
            <div>
              <Title level={3} style={{ margin: 0, fontWeight: 700, color: '#0f172a' }}>
                Worker Promotion Dossier #{promotion.id}
              </Title>
              <Breadcrumb
                className="breadcrumb-nav"
                items={[
                  { title: <a onClick={() => navigate('/')}><HomeOutlined /></a> },
                  { title: <a onClick={() => navigate('/employee')}>Employees</a> },
                  { title: <a onClick={() => navigate('/employee/worker-promotion')}>Worker Promotion</a> },
                  { title: 'Dossier' }
                ]}
              />
            </div>
            <div style={{ marginLeft: 'auto' }}>
              {renderLevelBadge(promotion.currentLevel, promotion.status)}
            </div>
          </Flex>
        </Col>
      </Row>

      <Card>
        {/* Candidate & Promotion Comparison Card */}
        <div className="dossier-candidate-card" style={{ padding: 20 }}>
          <Row gutter={[16, 12]}>
            <Col span={8}>
              <Text type="secondary" style={{ fontSize: 12 }}>Employee Name & ID</Text>
              <div><Text strong style={{ fontSize: 16 }}>{promotion.empName}</Text></div>
              <Text type="secondary" style={{ fontSize: 12 }}>ID: </Text><Text code>{promotion.empNo}</Text>
            </Col>
            <Col span={8}>
              <Text type="secondary" style={{ fontSize: 12 }}>Department & Branch</Text>
              <div><Text strong>{promotion.departmentName}</Text></div>
              <Text type="secondary" style={{ fontSize: 12 }}>{promotion.branchName || 'Main Plant'}</Text>
            </Col>
            <Col span={8}>
              <Text type="secondary" style={{ fontSize: 12 }}>Date of Joining</Text>
              <div><Text strong>{promotion.dateOfJoining ? dayjs(promotion.dateOfJoining).format('DD MMM YYYY') : 'N/A'}</Text></div>
              <Text type="secondary" style={{ fontSize: 12 }}>Tenure: {promotion.tenureText}</Text>
            </Col>
          </Row>

          <Divider style={{ margin: '16px 0' }} />

          {(() => {
            const currentGradeObj = workGrades.find(
              (g: any) => (g.workGradeId || g.id) === promotion.currentGradeId
            );
            const proposedGradeObj = workGrades.find(
              (g: any) => (g.workGradeId || g.id) === promotion.proposedGradeId
            );

            const currentCapacity = promotion.currentWorkCapacityName || currentGradeObj?.workCapacityName || 'Standard';
            const currentEfficiency = promotion.currentEfficiency ?? currentGradeObj?.efficiency ?? 80;

            const currentAdditionalIds: number[] = promotion.currentAdditionalGradeIds || [];
            const currentAdditionalNames: string[] =
              promotion.currentAdditionalGradeNames || analytics?.currentAdditionalGradeNames || [];

            const proposedCapacity = promotion.proposedWorkCapacityName || proposedGradeObj?.workCapacityName || 'Standard';
            const proposedEfficiency = promotion.proposedEfficiency ?? proposedGradeObj?.efficiency ?? 90;

            return (
              <Row gutter={[16, 12]}>
                <Col span={12}>
                  <div style={{ background: '#ffffff', padding: 16, borderRadius: 8, border: '1px solid #e2e8f0' }}>
                    <Text type="secondary" style={{ fontSize: 11, textTransform: 'uppercase' }}>Current Grade & Skill</Text>
                    <div style={{ marginTop: 8 }}>
                      <Tag color="cyan">{promotion.currentGradeName || 'Unassigned'}</Tag>
                      <Tag color="blue">{promotion.currentSkill || 'Trainee'}</Tag>
                    </div>
                    <div style={{ marginTop: 10, fontWeight: 700, color: '#334155', fontSize: 16 }}>
                      ₹{promotion.currentTotalSalary?.toLocaleString() || 0} / day
                    </div>
                    <Divider style={{ margin: '12px 0 8px 0' }} />
                    <Row gutter={12}>
                      <Col span={12}>
                        <Text type="secondary" style={{ fontSize: 11, display: 'block' }}>Capacity</Text>
                        <Text strong style={{ fontSize: 13, color: '#1e293b' }}>{currentCapacity}</Text>
                      </Col>
                      <Col span={12}>
                        <Text type="secondary" style={{ fontSize: 11, display: 'block' }}>Efficiency Benchmark</Text>
                        <Text strong style={{ fontSize: 13, color: '#0284c7' }}>{currentEfficiency}%</Text>
                      </Col>
                    </Row>
                    {currentAdditionalNames.map((name: string, idx: number) => {
                      const addGradeObj = workGrades.find(
                        (g: any) => (g.workGradeId || g.id) === currentAdditionalIds[idx]
                      ) || workGrades.find((g: any) => (g.grade || g.gradeName) === name);
                      return (
                        <Row gutter={12} align="middle" key={`${name}-${idx}`} style={{ marginTop: 8 }}>
                          <Col span={12}>
                            <Tag color="cyan" style={{ margin: 0 }}>{name}</Tag>
                          </Col>
                          <Col span={6}>
                            <Text strong style={{ fontSize: 12, color: '#1e293b' }}>{addGradeObj?.workCapacityName || 'Standard'}</Text>
                          </Col>
                          <Col span={6}>
                            <Text strong style={{ fontSize: 12, color: '#0284c7' }}>{addGradeObj?.efficiency ?? 80}%</Text>
                          </Col>
                        </Row>
                      );
                    })}
                  </div>
                </Col>
                <Col span={12}>
                  <div style={{ background: '#ecfdf5', padding: 16, borderRadius: 8, border: '1px solid #a7f3d0' }}>
                    <Text type="secondary" style={{ fontSize: 11, textTransform: 'uppercase', color: '#047857' }}>Proposed Grade & Skill</Text>
                    <div style={{ marginTop: 8 }}>
                      <Text type="secondary" style={{ fontSize: 11, marginRight: 8, color: '#047857' }}>Skill:</Text>
                      <Tag color="green" style={{ margin: 0 }}>{promotion.proposedSkill}</Tag>
                    </div>
                    <div style={{ marginTop: 10, fontWeight: 700, color: '#047857', fontSize: 16 }}>
                      ₹{promotion.proposedTotalSalary?.toLocaleString() || 0} / day
                      {promotion.proposedIncrement > 0 && (
                        <span style={{ fontSize: 12, fontWeight: 500, color: '#059669', marginLeft: 6 }}>
                          (+₹{promotion.proposedIncrement} inc)
                        </span>
                      )}
                    </div>
                    <Divider style={{ margin: '12px 0 8px 0', borderColor: '#a7f3d0' }} />
                    
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <Row gutter={12} align="middle">
                        <Col span={8}>
                          <Text type="secondary" style={{ fontSize: 10, display: 'block', color: '#047857', marginBottom: 2 }}>Grade</Text>
                          <Tag color="success" style={{ margin: 0, width: '100%', textAlign: 'center' }}>{promotion.proposedGradeName}</Tag>
                        </Col>
                        <Col span={8}>
                          <Text type="secondary" style={{ fontSize: 10, display: 'block', color: '#047857', marginBottom: 2 }}>Capacity</Text>
                          <Text strong style={{ fontSize: 13, color: '#065f46' }}>{proposedCapacity}</Text>
                        </Col>
                        <Col span={8}>
                          <Text type="secondary" style={{ fontSize: 10, display: 'block', color: '#047857', marginBottom: 2 }}>Efficiency</Text>
                          <Text strong style={{ fontSize: 13, color: '#059669' }}>{proposedEfficiency}%</Text>
                        </Col>
                      </Row>

                      {promotion.additionalProposedGradeIds?.map((id: number, idx: number) => {
                        const gObj = workGrades.find((g: any) => (g.workGradeId || g.id) === id);
                        const cap = gObj?.workCapacityName || 'Standard';
                        const eff = gObj?.efficiency ?? 90;
                        const gName = promotion.additionalProposedGradeNames?.[idx] || '';
                        return (
                          <Row gutter={12} align="middle" key={idx}>
                            <Col span={8}>
                              <Tag color="success" style={{ margin: 0, width: '100%', textAlign: 'center' }}>{gName}</Tag>
                            </Col>
                            <Col span={8}>
                              <Text strong style={{ fontSize: 13, color: '#065f46' }}>{cap}</Text>
                            </Col>
                            <Col span={8}>
                              <Text strong style={{ fontSize: 13, color: '#059669' }}>{eff}%</Text>
                            </Col>
                          </Row>
                        );
                      })}
                    </div>
                  </div>
                </Col>
              </Row>
            );
          })()}
        </div>

        {/* 4-Tier Approval Hierarchy Stepper */}
        <Title level={5} style={{ marginTop: 30, marginBottom: 16 }}>
          <SafetyCertificateOutlined style={{ color: '#2563eb', marginRight: 6 }} />
          4-Tier Review & Approval Pipeline
        </Title>

        <Steps
          current={
            promotion.status === 'APPROVED' ? 4
            : promotion.status === 'REJECTED' ? (
                promotion.mdActionAt ? 3
                : promotion.gmActionAt ? 2
                : promotion.managerActionAt ? 1
                : 0
              )
            : promotion.status === 'PENDING_MD' ? 3
            : promotion.status === 'PENDING_GM' ? 2
            : promotion.status === 'PENDING_MANAGER' ? 1
            : Math.max(0, promotion.currentLevel - 1)
          }
          status={
            promotion.status === 'REJECTED'
              ? 'error'
              : promotion.status === 'APPROVED'
              ? 'finish'
              : 'process'
          }
          style={{ marginBottom: 24 }}
        >
          <Step
            title="L1: Supervisor"
            description={
              <div>
                <div>{promotion.supervisorName || promotion.supervisorEmpNo || 'Reporting Mgr 1'}</div>
                {promotion.supervisorActionAt && (
                  <div style={{ fontSize: 11, color: '#64748b' }}>
                    {dayjs(promotion.supervisorActionAt).format('DD MMM, hh:mm A')}
                  </div>
                )}
                {promotion.supervisorNotes && (
                  <div style={{ marginTop: 6, fontSize: 12, color: '#334155', background: '#f8fafc', padding: '6px 8px', borderRadius: 4, border: '1px solid #e2e8f0' }}>
                    <strong>Note:</strong> {promotion.supervisorNotes}
                  </div>
                )}
              </div>
            }
          />
          <Step
            title="L2: Manager"
            description={
              <div>
                <div>{promotion.managerName || promotion.managerEmpNo || 'Dept Manager'}</div>
                {promotion.managerActionAt && (
                  <div style={{ fontSize: 11, color: '#64748b' }}>
                    {dayjs(promotion.managerActionAt).format('DD MMM, hh:mm A')}
                  </div>
                )}
                {promotion.managerNotes && (
                  <div style={{ marginTop: 6, fontSize: 12, color: '#334155', background: '#f8fafc', padding: '6px 8px', borderRadius: 4, border: '1px solid #e2e8f0' }}>
                    <strong>Note:</strong> {promotion.managerNotes}
                  </div>
                )}
              </div>
            }
          />
          <Step
            title="L3: GM"
            description={
              <div>
                <div>{promotion.gmName || promotion.gmEmpNo || 'General Manager'}</div>
                {promotion.gmActionAt && (
                  <div style={{ fontSize: 11, color: '#64748b' }}>
                    {dayjs(promotion.gmActionAt).format('DD MMM, hh:mm A')}
                  </div>
                )}
                {promotion.gmNotes && (
                  <div style={{ marginTop: 6, fontSize: 12, color: '#334155', background: '#f8fafc', padding: '6px 8px', borderRadius: 4, border: '1px solid #e2e8f0' }}>
                    <strong>Note:</strong> {promotion.gmNotes}
                  </div>
                )}
              </div>
            }
          />
          <Step
            title="L4: MD"
            description={
              <div>
                <div>{promotion.mdName || promotion.mdEmpNo || 'Managing Director'}</div>
                {promotion.mdActionAt && (
                  <div style={{ fontSize: 11, color: '#64748b' }}>
                    {dayjs(promotion.mdActionAt).format('DD MMM, hh:mm A')}
                  </div>
                )}
              </div>
            }
          />
        </Steps>

        {/* Notes Log for each level */}
        <div style={{ marginBottom: 24 }}>
          {promotion.supervisorNotes && (
            <div className="timeline-note-box">
              <strong>Supervisor Justification:</strong> {promotion.supervisorNotes}
            </div>
          )}
          {promotion.managerNotes && (
            <div className="timeline-note-box">
              <strong>Manager Comments:</strong> {promotion.managerNotes}
            </div>
          )}
          {promotion.gmNotes && (
            <div className="timeline-note-box">
              <strong>GM Comments:</strong> {promotion.gmNotes}
            </div>
          )}
          {promotion.mdNotes && (
            <div className="timeline-note-box">
              <strong>MD Comments:</strong> {promotion.mdNotes}
            </div>
          )}
          {promotion.rejectionReason && (
            <Alert
              type="error"
              message={`Rejected by ${promotion.rejectedBy || 'Reviewer'}`}
              description={promotion.rejectionReason}
              style={{ marginTop: 12 }}
            />
          )}
        </div>

        {/* 90-Day Evidence Metrics */}
        <Title level={5} style={{ marginBottom: 16 }}>
          <LineChartOutlined style={{ color: '#2563eb', marginRight: 6 }} />
          90-Day Evidence Snapshot
        </Title>

        <Row gutter={[16, 16]} style={{ marginBottom: 30 }}>
          <Col xs={12} md={6}>
            <div className="stat-pill" style={{ padding: 20 }}>
              <div className="stat-pill-value" style={{ color: '#2563eb', fontSize: 24 }}>
                {promotion.attendance90dPct?.toFixed(1)}%
              </div>
              <div className="stat-pill-label">90-Day Attendance</div>
              <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 4 }}>
                {promotion.totalLoggedShifts}/{promotion.expectedShifts || 75} shifts
              </div>
            </div>
          </Col>
          <Col xs={12} md={6}>
            <div className="stat-pill" style={{ padding: 20 }}>
              <div className="stat-pill-value" style={{ color: '#059669', fontSize: 24 }}>
                {promotion.avgEfficiency90d?.toFixed(1)}%
              </div>
              <div className="stat-pill-label">Efficiency</div>
            </div>
          </Col>
          <Col xs={12} md={6}>
            <div className="stat-pill" style={{ padding: 20 }}>
              <div className="stat-pill-value" style={{ color: '#16a34a', fontSize: 24 }}>
                {promotion.worthinessPct?.toFixed(1)}%
              </div>
              <div className="stat-pill-label">Worthiness Score</div>
            </div>
          </Col>
          <Col xs={12} md={6}>
            <div className="stat-pill" style={{ padding: 20 }}>
              <div className="stat-pill-value" style={{ color: '#dc2626', fontSize: 24 }}>
                {promotion.notRecommendedPct?.toFixed(1)}%
              </div>
              <div className="stat-pill-label">Not Recommended</div>
            </div>
          </Col>
        </Row>

        {/* 90-Day Machine & Merits Tabs (Detailed Analytics) */}
        {analytics && (
          <Tabs
            size="small"
            style={{ marginBottom: 24 }}
            items={[
              {
                key: 'machines',
                label: `Daily Machine Logs (${analytics.machineWorkHistory?.length || 0})`,
                children: (
                  <Table
                    size="small"
                    rowKey={(r: any) => `${r.date}-${r.machineNames}`}
                    dataSource={analytics.machineWorkHistory || []}
                    pagination={{ pageSize: 5 }}
                    columns={[
                      { title: 'Date', dataIndex: 'date', key: 'date' },
                      { title: 'Shift', dataIndex: 'shiftName', key: 'shiftName' },
                      { 
                        title: 'Assigned Grade', 
                        dataIndex: 'assignedGrade', 
                        key: 'assignedGrade',
                        render: (v: string) => <Tag color="cyan">{v}</Tag>
                      },
                      { title: 'Machine(s)', dataIndex: 'machineNames', key: 'machineNames' },
                      { 
                        title: 'Capacity (Exp / Act)', 
                        key: 'capacity',
                        render: (_, record: any) => (
                           <span>
                             {record.expectedMachineCount || 0} / <strong>{record.actualMachineCount || 0}</strong>
                           </span>
                        )
                      },
                      { 
                        title: 'Status', 
                        dataIndex: 'machineCompareStatus', 
                        key: 'machineCompareStatus',
                        render: (v: string) => {
                          const color = v === 'High' ? 'success' : v === 'Low' ? 'error' : 'default';
                          return <Tag color={color}>{v}</Tag>;
                        }
                      },
                      { 
                        title: 'Performance', 
                        dataIndex: 'performance', 
                        key: 'performance',
                        render: (v: string) => {
                           if (!v || v === '-') return '-';
                           const isGood = v.toLowerCase().includes('good') || v.toLowerCase().includes('excellent') || v.toLowerCase().includes('high');
                           const isBad = v.toLowerCase().includes('poor') || v.toLowerCase().includes('bad') || v.toLowerCase().includes('low');
                           const color = isGood ? 'success' : isBad ? 'error' : 'processing';
                           return <Tag color={color}>{v}</Tag>;
                        }
                      },
                      { title: 'Efficiency', dataIndex: 'efficiencyText', key: 'efficiencyText' },
                      { 
                        title: 'Attendance', 
                        dataIndex: 'attendanceStatus', 
                        key: 'attendanceStatus',
                        render: (v: string) => (
                           <Tag color={v === 'PRESENT' ? 'success' : v === 'HALF_DAY' ? 'warning' : 'default'}>{v}</Tag>
                        )
                      }
                    ]}
                  />
                )
              },
              {
                key: 'merits',
                label: `Merits (${analytics.merits?.length || 0})`,
                children: (
                  <Table
                    size="small"
                    rowKey="id"
                    dataSource={analytics.merits || []}
                    pagination={{ pageSize: 5 }}
                    columns={[
                      { title: 'Date', dataIndex: 'logDate', key: 'logDate' },
                      { title: 'Title', dataIndex: 'title', key: 'title' },
                      { title: 'Description', dataIndex: 'description', key: 'description' },
                      {
                        title: 'Logged By',
                        key: 'loggedBy',
                        render: (_: any, row: any) => row.managerName || row.managerEmpNo || '-'
                      }
                    ]}
                  />
                )
              },
              {
                key: 'demerits',
                label: `Demerits (${analytics.demerits?.length || 0})`,
                children: (
                  <Table
                    size="small"
                    rowKey="id"
                    dataSource={analytics.demerits || []}
                    pagination={{ pageSize: 5 }}
                    columns={[
                      { title: 'Date', dataIndex: 'logDate', key: 'logDate' },
                      { title: 'Title', dataIndex: 'title', key: 'title' },
                      { title: 'Description', dataIndex: 'description', key: 'description' },
                      {
                        title: 'Logged By',
                        key: 'loggedBy',
                        render: (_: any, row: any) => row.managerName || row.managerEmpNo || '-'
                      }
                    ]}
                  />
                )
              }
            ]}
          />
        )}

        {/* Review Action Input if Pending */}
        {promotion.status.startsWith('PENDING') && (
          <div style={{ background: '#f8fafc', padding: 20, borderRadius: 10, border: '1px solid #e2e8f0', marginBottom: 24 }}>
            <Title level={5} style={{ margin: '0 0 12px 0' }}>Reviewer Comments / Sign-off Notes</Title>
            <TextArea
              rows={3}
              placeholder="Enter endorsement notes for this review stage..."
              value={actionNotes}
              onChange={(e) => setActionNotes(e.target.value)}
            />
            <Flex justify="flex-end" gap="middle" style={{ marginTop: 16 }}>
              <Button
                danger
                icon={<CloseOutlined />}
                onClick={() => setIsRejectModalOpen(true)}
              >
                Reject Promotion
              </Button>
              <Button
                type="primary"
                icon={<CheckOutlined />}
                loading={processingAction}
                style={{ background: '#16a34a' }}
                onClick={() => handleAction('APPROVE')}
              >
                Approve Promotion
              </Button>
            </Flex>
          </div>
        )}
      </Card>

      {/* REJECT MODAL */}
      <Modal
        title="Reject Worker Grade Promotion"
        open={isRejectModalOpen}
        onCancel={() => {
          setIsRejectModalOpen(false);
          setRejectionReason('');
        }}
        onOk={() => handleAction('REJECT')}
        okText="Confirm Rejection"
        okButtonProps={{ danger: true, loading: processingAction }}
      >
        <Paragraph type="secondary">
          Please provide a detailed reason for rejecting this promotion request. This will terminate the request and notify the supervisor.
        </Paragraph>
        <TextArea
          rows={4}
          placeholder="Reason for rejection (e.g., Insufficient attendance consistency, high demerits, requires further training)..."
          value={rejectionReason}
          onChange={(e) => setRejectionReason(e.target.value)}
        />
      </Modal>
    </div>
  );
};

export default WorkerPromotionDossier;

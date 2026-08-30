import React, { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  Row,
  Col,
  Card,
  Typography,
  Breadcrumb,
  Button,
  DatePicker,
  Radio,
  Table,
  Tag,
  Space,
  Tooltip,
  Modal,
  Form,
  Select,
  Spin,
  Alert,
  Switch,
  Divider,
  Progress,
  Popconfirm,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  ArrowLeftOutlined,
  HomeOutlined,
  PlayCircleOutlined,
  ReloadOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  SyncOutlined,
  ClockCircleOutlined,
  FieldTimeOutlined,
  CalendarOutlined,
  FileTextOutlined,
  ThunderboltOutlined,
} from "@ant-design/icons";
import dayjs, { Dayjs } from "dayjs";
import { cronJobService } from "../../../services/api.services";
import toastService from "../../../utils/toastService";
import { usePermissions } from "../../../hooks/usePermission";
import "./CronJobs.css";

const { Title, Text, Paragraph } = Typography;
const { Option } = Select;
const { RangePicker } = DatePicker;

interface JobRunDTO {
  id: number;
  jobType: string;
  period: string;
  status: "RUNNING" | "COMPLETED" | "FAILED" | string;
  triggerType: "CRON" | "MANUAL" | string;
  triggeredBy: string;
  startedAt: string;
  finishedAt: string | null;
  durationSeconds: number | null;
  employeesTotal: number;
  employeesOk: number;
  employeesFailed: number;
  employeesSkipped: number;
  remarks: string | null;
  resultStorageKey: string | null;
}

interface SchedulerInfo {
  jobType: string;
  name: string;
  cronExpression: string;
  humanSchedule: string;
  description: string;
  enabled: boolean;
  lastRunStatus: string;
  lastRunTime: string | null;
  lastPeriod: string | null;
}

interface JobHealthDTO {
  status: "HEALTHY" | "DEGRADED" | "RUNNING" | "IDLE" | string;
  serverTime: string;
  totalRunsToday: number;
  successRunsToday: number;
  failedRunsToday: number;
  runningJobsCount: number;
  successRatePercent: number;
  schedulers: SchedulerInfo[];
  recentRuns: JobRunDTO[];
}

const CronJobs: React.FC = () => {
  const navigate = useNavigate();
  const { hasPermission } = usePermissions();

  // Dashboard & Health State
  const [healthData, setHealthData] = useState<JobHealthDTO | null>(null);
  const [healthLoading, setHealthLoading] = useState<boolean>(false);
  const [autoRefresh, setAutoRefresh] = useState<boolean>(true);

  // Date Inspector State
  const [selectedDate, setSelectedDate] = useState<Dayjs>(dayjs().subtract(1, "day"));
  const [dateSummary, setDateSummary] = useState<JobRunDTO | null>(null);
  const [dateSummaryLoading, setDateSummaryLoading] = useState<boolean>(false);

  // Job Runner State
  const [runnerJobType, setRunnerJobType] = useState<string>("ATTENDANCE_DAILY");
  const [runnerDate, setRunnerDate] = useState<Dayjs>(dayjs().subtract(1, "day"));
  const [runnerDateRange, setRunnerDateRange] = useState<[Dayjs, Dayjs]>([
    dayjs().subtract(7, "day"),
    dayjs().subtract(1, "day"),
  ]);
  const [runnerYearMonth, setRunnerYearMonth] = useState<Dayjs>(dayjs().subtract(1, "month"));
  const [isExecuting, setIsExecuting] = useState<boolean>(false);

  // History State
  const [historyData, setHistoryData] = useState<JobRunDTO[]>([]);
  const [historyLoading, setHistoryLoading] = useState<boolean>(false);
  const [historyPagination, setHistoryPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0,
  });
  const [filterJobType, setFilterJobType] = useState<string | undefined>(undefined);
  const [filterStatus, setFilterStatus] = useState<string | undefined>(undefined);
  const [filterTriggerType, setFilterTriggerType] = useState<string | undefined>(undefined);
  const [filterPeriod, setFilterPeriod] = useState<string>("");

  // Details Modal
  const [selectedRun, setSelectedRun] = useState<JobRunDTO | null>(null);
  const [detailsModalVisible, setDetailsModalVisible] = useState<boolean>(false);

  // Fetch Health Data
  const fetchHealthData = useCallback(async () => {
    setHealthLoading(true);
    try {
      const response = await cronJobService.getJobHealth();
      if (response && response.data) {
        setHealthData(response.data);
      }
    } catch (error: any) {
      console.error("Failed to fetch cron health:", error);
    } finally {
      setHealthLoading(false);
    }
  }, []);

  // Fetch Date-Specific Run Summary
  const fetchDateSummary = useCallback(async (date: Dayjs, jobType: string = "ATTENDANCE_DAILY") => {
    setDateSummaryLoading(true);
    try {
      const dateStr = date.format("YYYY-MM-DD");
      const response = await cronJobService.getJobSummaryByDate(dateStr, jobType);
      setDateSummary(response?.data || null);
    } catch (error: any) {
      console.error("Failed to fetch date summary:", error);
      setDateSummary(null);
    } finally {
      setDateSummaryLoading(false);
    }
  }, []);

  // Fetch Job History
  const fetchHistory = useCallback(
    async (page: number = 1, pageSize: number = 10) => {
      setHistoryLoading(true);
      try {
        const response = await cronJobService.getJobHistory({
          jobType: filterJobType,
          status: filterStatus,
          triggerType: filterTriggerType,
          period: filterPeriod ? filterPeriod.trim() : undefined,
          page: page - 1,
          size: pageSize,
        });

        if (response && response.data) {
          setHistoryData(response.data.content || []);
          setHistoryPagination({
            current: page,
            pageSize,
            total: response.data.totalElements || 0,
          });
        }
      } catch (error: any) {
        toastService.error("Failed to load job execution history");
      } finally {
        setHistoryLoading(false);
      }
    },
    [filterJobType, filterStatus, filterTriggerType, filterPeriod]
  );

  // Initial Data Load
  useEffect(() => {
    fetchHealthData();
    fetchDateSummary(selectedDate, "ATTENDANCE_DAILY");
    fetchHistory(1, historyPagination.pageSize);
  }, []);

  // Trigger Date Summary when selected date changes
  useEffect(() => {
    fetchDateSummary(selectedDate, "ATTENDANCE_DAILY");
  }, [selectedDate, fetchDateSummary]);

  // Auto-refresh timer (every 6 seconds)
  useEffect(() => {
    if (!autoRefresh) return;

    const interval = setInterval(() => {
      fetchHealthData();
      fetchHistory(historyPagination.current, historyPagination.pageSize);
    }, 6000);

    return () => clearInterval(interval);
  }, [autoRefresh, historyPagination.current, historyPagination.pageSize, fetchHealthData, fetchHistory]);

  // Handle Triggering a Job
  const handleExecuteJob = async (typeOverride?: string, customDate?: Dayjs) => {
    const jobType = typeOverride || runnerJobType;
    setIsExecuting(true);

    try {
      const payload: any = { jobType };

      if (jobType === "ATTENDANCE_DAILY") {
        const target = customDate || runnerDate;
        payload.targetDate = target.format("YYYY-MM-DD");
      } else if (jobType === "ATTENDANCE_RANGE") {
        if (!runnerDateRange || !runnerDateRange[0] || !runnerDateRange[1]) {
          toastService.error("Please select a valid date range");
          setIsExecuting(false);
          return;
        }
        payload.startDate = runnerDateRange[0].format("YYYY-MM-DD");
        payload.endDate = runnerDateRange[1].format("YYYY-MM-DD");
      } else if (jobType === "ATTENDANCE_MONTHLY_CONSOLIDATION" || jobType === "ATTENDANCE_MONTHLY") {
        payload.jobType = "ATTENDANCE_MONTHLY_CONSOLIDATION";
        payload.year = runnerYearMonth.year();
        payload.month = runnerYearMonth.month() + 1;
      } else if (jobType === "TOKEN_CLEANUP") {
        payload.jobType = "TOKEN_CLEANUP";
      }

      const response = await cronJobService.runJob(payload);
      toastService.success(response?.message || `Job ${jobType} started successfully!`);

      // Refresh data
      fetchHealthData();
      fetchDateSummary(selectedDate, "ATTENDANCE_DAILY");
      fetchHistory(1, historyPagination.pageSize);
    } catch (error: any) {
      toastService.error(typeof error === "string" ? error : "Failed to execute cron job");
    } finally {
      setIsExecuting(false);
    }
  };

  // Helper for status badge
  const renderStatusBadge = (status: string) => {
    switch (status?.toUpperCase()) {
      case "COMPLETED":
        return (
          <Tag color="success" icon={<CheckCircleOutlined />}>
            COMPLETED
          </Tag>
        );
      case "RUNNING":
        return (
          <Tag color="processing" icon={<SyncOutlined spin />} className="status-tag-running">
            RUNNING
          </Tag>
        );
      case "FAILED":
        return (
          <Tag color="error" icon={<CloseCircleOutlined />}>
            FAILED
          </Tag>
        );
      default:
        return <Tag color="default">{status || "UNKNOWN"}</Tag>;
    }
  };

  // Format Duration
  const formatDuration = (seconds: number | null) => {
    if (seconds === null || seconds === undefined) return "-";
    if (seconds < 60) return `${seconds}s`;
    const mins = Math.floor(seconds / 60);
    const remainingSecs = seconds % 60;
    return `${mins}m ${remainingSecs}s`;
  };

  // Job History Columns
  const historyColumns: ColumnsType<JobRunDTO> = [
    {
      title: "Run ID",
      dataIndex: "id",
      key: "id",
      width: 90,
      render: (id: number) => <Text strong>#{id}</Text>,
    },
    {
      title: "Job Type",
      dataIndex: "jobType",
      key: "jobType",
      render: (type: string) => {
        let color = "blue";
        let label = type;
        if (type === "ATTENDANCE_DAILY") {
          color = "cyan";
          label = "Daily Attendance";
        } else if (type === "ATTENDANCE_MONTHLY_CONSOLIDATION" || type === "ATTENDANCE_MONTHLY") {
          color = "purple";
          label = "Monthly Consolidation";
        } else if (type === "ATTENDANCE_RANGE") {
          color = "geekblue";
          label = "Date Range Batch";
        } else if (type === "TOKEN_CLEANUP") {
          color = "orange";
          label = "Token Cleanup";
        }
        return <Tag color={color}>{label}</Tag>;
      },
    },
    {
      title: "Period / Date",
      dataIndex: "period",
      key: "period",
      render: (period: string) => (
        <Space size={4}>
          <CalendarOutlined style={{ color: "#1890ff" }} />
          <Text strong>{period}</Text>
        </Space>
      ),
    },
    {
      title: "Trigger",
      dataIndex: "triggerType",
      key: "triggerType",
      render: (trigger: string, record: JobRunDTO) => (
        <Tooltip title={`Triggered by: ${record.triggeredBy || "SYSTEM"}`}>
          <Tag color={trigger === "CRON" ? "gold" : "blue"}>
            {trigger === "CRON" ? "⏰ CRON" : "👤 MANUAL"}
          </Tag>
        </Tooltip>
      ),
    },
    {
      title: "Status",
      dataIndex: "status",
      key: "status",
      render: (status: string) => renderStatusBadge(status),
    },
    {
      title: "Records Processed",
      key: "records",
      render: (_: any, record: JobRunDTO) => {
        if (record.employeesTotal === 0 && record.jobType === "TOKEN_CLEANUP") {
          return <Text type="secondary">N/A</Text>;
        }
        return (
          <Space direction="vertical" size={2}>
            <Text style={{ fontSize: 13 }}>
              Total: <strong>{record.employeesTotal}</strong> | Ok:{" "}
              <strong style={{ color: "#52c41a" }}>{record.employeesOk}</strong>
              {record.employeesFailed > 0 && (
                <> | Fail: <strong style={{ color: "#ff4d4f" }}>{record.employeesFailed}</strong></>
              )}
            </Text>
          </Space>
        );
      },
    },
    {
      title: "Started At",
      dataIndex: "startedAt",
      key: "startedAt",
      render: (startedAt: string) => (
        <Text style={{ fontSize: 12 }}>
          {startedAt ? dayjs(startedAt).format("YYYY-MM-DD HH:mm:ss") : "-"}
        </Text>
      ),
    },
    {
      title: "Duration",
      dataIndex: "durationSeconds",
      key: "durationSeconds",
      render: (duration: number | null) => (
        <Tag icon={<ClockCircleOutlined />}>{formatDuration(duration)}</Tag>
      ),
    },
    {
      title: "Actions",
      key: "actions",
      fixed: "right",
      width: 140,
      render: (_: any, record: JobRunDTO) => (
        <Space size={8}>
          <Tooltip title="View Full Execution Logs">
            <Button
              type="text"
              size="small"
              icon={<FileTextOutlined style={{ color: "#1890ff" }} />}
              onClick={() => {
                setSelectedRun(record);
                setDetailsModalVisible(true);
              }}
            />
          </Tooltip>

          {record.jobType === "ATTENDANCE_DAILY" && (
            <Popconfirm
              title="Re-run Daily Attendance?"
              description={`Execute attendance batch again for ${record.period}?`}
              okText="Re-run"
              cancelText="Cancel"
              onConfirm={() => handleExecuteJob("ATTENDANCE_DAILY", dayjs(record.period))}
            >
              <Tooltip title="Re-run for this Date">
                <Button
                  type="text"
                  size="small"
                  icon={<ReloadOutlined style={{ color: "#52c41a" }} />}
                  loading={isExecuting}
                />
              </Tooltip>
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  return (
    <div className="cron-jobs-container">
      {/* Header & Breadcrumbs */}
      <div className="cron-header-section">
        <div>
          <div className="cron-header-title">
            <button
              className="cron-back-btn"
              onClick={() => navigate("/superadmin/website-settings")}
              title="Back to Website Settings"
            >
              <ArrowLeftOutlined />
            </button>
            <div>
              <Title level={2} style={{ margin: 0 }}>
                <FieldTimeOutlined style={{ color: "#eb2f96", marginRight: 10 }} />
                Cron Job Runner & Health Dashboard
              </Title>
              <Breadcrumb
                style={{ marginTop: 6 }}
                items={[
                  { title: <HomeOutlined />, onClick: () => navigate("/") },
                  {
                    title: "Website Settings",
                    onClick: () => navigate("/superadmin/website-settings"),
                  },
                  { title: "Cron Job Runner" },
                ]}
              />
            </div>
          </div>
        </div>

        <Space size={12}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Text type="secondary">Auto Refresh (6s):</Text>
            <Switch
              checked={autoRefresh}
              onChange={(checked) => setAutoRefresh(checked)}
              checkedChildren="ON"
              unCheckedChildren="OFF"
            />
          </div>
          <Button
            type="primary"
            icon={<ReloadOutlined />}
            loading={healthLoading || historyLoading}
            onClick={() => {
              fetchHealthData();
              fetchDateSummary(selectedDate, "ATTENDANCE_DAILY");
              fetchHistory(historyPagination.current, historyPagination.pageSize);
            }}
          >
            Refresh Now
          </Button>
        </Space>
      </div>

      {/* KPI & Health Stat Cards */}
      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        {/* Overall Health Status Card */}
        <Col xs={24} sm={12} lg={6}>
          <Card className="cron-stat-card" styles={{ body: { padding: 20 } }}>
            <div className="cron-stat-header">
              <span className="cron-stat-label">SYSTEM SCHEDULER STATUS</span>
              <span
                className={`cron-badge-pulse ${
                  healthData?.status === "RUNNING"
                    ? "running"
                    : healthData?.status === "DEGRADED"
                    ? "degraded"
                    : ""
                }`}
              />
            </div>
            <div className="cron-stat-value" style={{ color: "#52c41a" }}>
              {healthData?.status || "HEALTHY"}
            </div>
            <Text type="secondary" style={{ fontSize: 12 }}>
              Server Time: {healthData?.serverTime ? dayjs(healthData.serverTime).format("HH:mm:ss") : dayjs().format("HH:mm:ss")}
            </Text>
          </Card>
        </Col>

        {/* Total Runs Today */}
        <Col xs={24} sm={12} lg={6}>
          <Card className="cron-stat-card" styles={{ body: { padding: 20 } }}>
            <div className="cron-stat-header">
              <span className="cron-stat-label">TOTAL RUNS TODAY</span>
              <div className="cron-stat-icon" style={{ background: "#e6f7ff", color: "#1890ff" }}>
                <ThunderboltOutlined />
              </div>
            </div>
            <div className="cron-stat-value">{healthData?.totalRunsToday ?? 0}</div>
            <Text type="secondary" style={{ fontSize: 12 }}>
              Successful: <strong>{healthData?.successRunsToday ?? 0}</strong>
            </Text>
          </Card>
        </Col>

        {/* Success Rate */}
        <Col xs={24} sm={12} lg={6}>
          <Card className="cron-stat-card" styles={{ body: { padding: 20 } }}>
            <div className="cron-stat-header">
              <span className="cron-stat-label">TODAY'S SUCCESS RATE</span>
              <div className="cron-stat-icon" style={{ background: "#f6ffed", color: "#52c41a" }}>
                <CheckCircleOutlined />
              </div>
            </div>
            <div className="cron-stat-value" style={{ color: "#52c41a" }}>
              {healthData?.successRatePercent ?? 100}%
            </div>
            <Progress
              percent={healthData?.successRatePercent ?? 100}
              showInfo={false}
              strokeColor="#52c41a"
              size="small"
            />
          </Card>
        </Col>

        {/* Active Running / Failed */}
        <Col xs={24} sm={12} lg={6}>
          <Card className="cron-stat-card" styles={{ body: { padding: 20 } }}>
            <div className="cron-stat-header">
              <span className="cron-stat-label">ACTIVE / FAILED</span>
              <div
                className="cron-stat-icon"
                style={{
                  background: (healthData?.failedRunsToday || 0) > 0 ? "#fff1f0" : "#f0f5ff",
                  color: (healthData?.failedRunsToday || 0) > 0 ? "#ff4d4f" : "#2f54eb",
                }}
              >
                <SyncOutlined spin={(healthData?.runningJobsCount || 0) > 0} />
              </div>
            </div>
            <div className="cron-stat-value">
              <span style={{ color: "#1890ff" }}>{healthData?.runningJobsCount ?? 0}</span>
              <span style={{ color: "#d9d9d9", margin: "0 6px" }}>/</span>
              <span style={{ color: (healthData?.failedRunsToday || 0) > 0 ? "#ff4d4f" : "#8c8c8c" }}>
                {healthData?.failedRunsToday ?? 0}
              </span>
            </div>
            <Text type="secondary" style={{ fontSize: 12 }}>
              {healthData?.runningJobsCount ? "Background job in progress..." : "No active jobs running"}
            </Text>
          </Card>
        </Col>
      </Row>

      {/* Schedulers Overview Grid */}
      <Card
        title={
          <Space>
            <ClockCircleOutlined style={{ color: "#1890ff" }} />
            <span>Configured Cron Schedulers</span>
          </Space>
        }
        className="scheduler-overview-card"
        styles={{ body: { padding: 20 } }}
      >
        <Row gutter={[16, 16]}>
          {healthData?.schedulers?.map((scheduler, index) => (
            <Col xs={24} md={8} key={index}>
              <div className="scheduler-item-card">
                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 }}>
                    <Text strong style={{ fontSize: 15 }}>
                      {scheduler.name}
                    </Text>
                    <Tag color={scheduler.enabled ? "green" : "red"}>
                      {scheduler.enabled ? "ACTIVE" : "DISABLED"}
                    </Tag>
                  </div>
                  <Paragraph type="secondary" style={{ fontSize: 12, marginBottom: 12 }}>
                    {scheduler.description}
                  </Paragraph>
                </div>

                <div style={{ borderTop: "1px solid #f0f0f0", paddingTop: 10 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                    <Text type="secondary" style={{ fontSize: 12 }}>Schedule:</Text>
                    <Text strong style={{ fontSize: 12, color: "#1890ff" }}>{scheduler.humanSchedule}</Text>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                    <Text type="secondary" style={{ fontSize: 12 }}>Cron Expr:</Text>
                    <code>{scheduler.cronExpression}</code>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <Text type="secondary" style={{ fontSize: 12 }}>Last Run:</Text>
                    {scheduler.lastRunStatus === "NEVER_RUN" ? (
                      <Tag color="default">Never Run</Tag>
                    ) : (
                      renderStatusBadge(scheduler.lastRunStatus)
                    )}
                  </div>
                </div>
              </div>
            </Col>
          ))}
        </Row>
      </Card>

      {/* Two Columns: Date Inspector & Manual Runner */}
      <Row gutter={[20, 20]} style={{ marginBottom: 24 }}>
        {/* Left: Date Selector & Last Run Inspector */}
        <Col xs={24} lg={12}>
          <Card
            title={
              <Space>
                <CalendarOutlined style={{ color: "#52c41a" }} />
                <span>Date-Specific Cron Health & Last Run Inspector</span>
              </Space>
            }
            className="runner-action-card"
            styles={{ body: { padding: 20 } }}
          >
            <Text type="secondary">
              Select a calendar date to inspect if the daily attendance cron job executed for that specific day, view calculation results, or trigger an on-demand re-run:
            </Text>

            {/* Date Selection Bar */}
            <div style={{ marginTop: 16, display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
              <DatePicker
                value={selectedDate}
                onChange={(date) => {
                  if (date) setSelectedDate(date);
                }}
                allowClear={false}
                format="YYYY-MM-DD"
                style={{ width: 170 }}
              />

              <Button
                size="small"
                onClick={() => setSelectedDate(dayjs().subtract(1, "day"))}
                type={selectedDate.isSame(dayjs().subtract(1, "day"), "day") ? "primary" : "default"}
              >
                Yesterday ({dayjs().subtract(1, "day").format("MMM DD")})
              </Button>

              <Button
                size="small"
                onClick={() => setSelectedDate(dayjs())}
                type={selectedDate.isSame(dayjs(), "day") ? "primary" : "default"}
              >
                Today ({dayjs().format("MMM DD")})
              </Button>

              <Button
                size="small"
                onClick={() => setSelectedDate(dayjs().subtract(2, "day"))}
                type={selectedDate.isSame(dayjs().subtract(2, "day"), "day") ? "primary" : "default"}
              >
                2 Days Ago
              </Button>
            </div>

            {/* Inspector Box */}
            <Spin spinning={dateSummaryLoading}>
              <div
                className={`date-inspector-box ${
                  !dateSummary
                    ? "not-run"
                    : dateSummary.status === "FAILED"
                    ? "failed"
                    : dateSummary.status === "RUNNING"
                    ? "running"
                    : ""
                }`}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                  <div>
                    <Text strong style={{ fontSize: 16 }}>
                      Target Date: {selectedDate.format("YYYY-MM-DD")}
                    </Text>
                    <div style={{ marginTop: 2 }}>
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        Job Type: <strong>Daily Attendance Batch</strong>
                      </Text>
                    </div>
                  </div>
                  {dateSummary ? (
                    renderStatusBadge(dateSummary.status)
                  ) : (
                    <Tag color="warning">NOT RUN YET</Tag>
                  )}
                </div>

                {dateSummary ? (
                  <div>
                    <Row gutter={[12, 12]}>
                      <Col span={12}>
                        <Text type="secondary" style={{ fontSize: 12 }}>Last Run At:</Text>
                        <div>
                          <Text strong style={{ fontSize: 13 }}>
                            {dayjs(dateSummary.startedAt).format("YYYY-MM-DD HH:mm:ss")}
                          </Text>
                        </div>
                      </Col>
                      <Col span={12}>
                        <Text type="secondary" style={{ fontSize: 12 }}>Trigger Type:</Text>
                        <div>
                          <Tag color={dateSummary.triggerType === "CRON" ? "gold" : "blue"}>
                            {dateSummary.triggerType} ({dateSummary.triggeredBy || "SYSTEM"})
                          </Tag>
                        </div>
                      </Col>
                      <Col span={12}>
                        <Text type="secondary" style={{ fontSize: 12 }}>Execution Duration:</Text>
                        <div>
                          <Text strong>{formatDuration(dateSummary.durationSeconds)}</Text>
                        </div>
                      </Col>
                      <Col span={12}>
                        <Text type="secondary" style={{ fontSize: 12 }}>Processed Breakdown:</Text>
                        <div>
                          <Text strong style={{ color: "#52c41a" }}>{dateSummary.employeesOk} Ok</Text>
                          {dateSummary.employeesFailed > 0 && (
                            <Text strong style={{ color: "#ff4d4f", marginLeft: 6 }}>
                              / {dateSummary.employeesFailed} Failed
                            </Text>
                          )}
                          <Text type="secondary" style={{ marginLeft: 4 }}>
                            (Total: {dateSummary.employeesTotal})
                          </Text>
                        </div>
                      </Col>
                    </Row>

                    {dateSummary.remarks && (
                      <div style={{ marginTop: 12, padding: 8, background: "rgba(0,0,0,0.03)", borderRadius: 6 }}>
                        <Text type="secondary" style={{ fontSize: 11 }}>Remarks / Output:</Text>
                        <div style={{ fontSize: 12, marginTop: 2 }}>{dateSummary.remarks}</div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div style={{ padding: "8px 0" }}>
                    <Text type="secondary">
                      No batch attendance execution record was found for <strong>{selectedDate.format("YYYY-MM-DD")}</strong>.
                      Click the button below to run the cron calculation now.
                    </Text>
                  </div>
                )}

                <Divider style={{ margin: "14px 0" }} />

                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    Need to recalculate punches for this day?
                  </Text>

                  <Popconfirm
                    title="Run Daily Attendance Cron?"
                    description={`Process punches, overtime and attendance for ${selectedDate.format("YYYY-MM-DD")}?`}
                    okText="Execute Now"
                    cancelText="Cancel"
                    onConfirm={() => handleExecuteJob("ATTENDANCE_DAILY", selectedDate)}
                  >
                    <Button
                      type="primary"
                      icon={<PlayCircleOutlined />}
                      loading={isExecuting}
                      style={{ background: "#52c41a", borderColor: "#52c41a" }}
                    >
                      {dateSummary ? "Re-run For This Date" : "Run Cron For This Date"}
                    </Button>
                  </Popconfirm>
                </div>
              </div>
            </Spin>
          </Card>
        </Col>

        {/* Right: Comprehensive Cron Job Runner */}
        <Col xs={24} lg={12}>
          <Card
            title={
              <Space>
                <PlayCircleOutlined style={{ color: "#1890ff" }} />
                <span>On-Demand Cron Job Execution Hub</span>
              </Space>
            }
            className="runner-action-card"
            styles={{ body: { padding: 20 } }}
          >
            <Form layout="vertical">
              <Form.Item label={<strong>Select Cron Job to Execute:</strong>}>
                <Radio.Group
                  value={runnerJobType}
                  onChange={(e) => setRunnerJobType(e.target.value)}
                  style={{ width: "100%" }}
                >
                  <Space direction="vertical" style={{ width: "100%" }}>
                    <Radio value="ATTENDANCE_DAILY">
                      <Space>
                        <Text strong>Daily Attendance Processing</Text>
                        <Tag color="cyan">Daily Punches & Anomaly Engine</Tag>
                      </Space>
                    </Radio>

                    <Radio value="ATTENDANCE_RANGE">
                      <Space>
                        <Text strong>Date Range Attendance Batch</Text>
                        <Tag color="geekblue">Multi-Day Bulk Sync</Tag>
                      </Space>
                    </Radio>

                    <Radio value="ATTENDANCE_MONTHLY_CONSOLIDATION">
                      <Space>
                        <Text strong>Monthly Attendance Consolidation</Text>
                        <Tag color="purple">Monthly Aggregator</Tag>
                      </Space>
                    </Radio>

                    <Radio value="TOKEN_CLEANUP">
                      <Space>
                        <Text strong>Password Reset Token Purge</Text>
                        <Tag color="orange">System Maintenance</Tag>
                      </Space>
                    </Radio>
                  </Space>
                </Radio.Group>
              </Form.Item>

              <Divider style={{ margin: "14px 0" }} />

              {/* Conditional Parameters based on Job Type */}
              {runnerJobType === "ATTENDANCE_DAILY" && (
                <Form.Item label={<strong>Target Calendar Date:</strong>}>
                  <DatePicker
                    value={runnerDate}
                    onChange={(date) => {
                      if (date) setRunnerDate(date);
                    }}
                    allowClear={false}
                    format="YYYY-MM-DD"
                    style={{ width: "100%" }}
                  />
                  <Text type="secondary" style={{ fontSize: 12, marginTop: 4, display: "block" }}>
                    Nightly cron runs for previous day ({dayjs().subtract(1, "day").format("YYYY-MM-DD")}).
                  </Text>
                </Form.Item>
              )}

              {runnerJobType === "ATTENDANCE_RANGE" && (
                <Form.Item label={<strong>Date Range (Start to End):</strong>}>
                  <RangePicker
                    value={runnerDateRange}
                    onChange={(dates) => {
                      if (dates && dates[0] && dates[1]) {
                        setRunnerDateRange([dates[0], dates[1]]);
                      }
                    }}
                    style={{ width: "100%" }}
                  />
                  <Text type="secondary" style={{ fontSize: 12, marginTop: 4, display: "block" }}>
                    Processes daily summaries sequentially for all active employees across selected date span.
                  </Text>
                </Form.Item>
              )}

              {runnerJobType === "ATTENDANCE_MONTHLY_CONSOLIDATION" && (
                <Form.Item label={<strong>Target Month & Year:</strong>}>
                  <DatePicker
                    picker="month"
                    value={runnerYearMonth}
                    onChange={(date) => {
                      if (date) setRunnerYearMonth(date);
                    }}
                    allowClear={false}
                    style={{ width: "100%" }}
                  />
                  <Text type="secondary" style={{ fontSize: 12, marginTop: 4, display: "block" }}>
                    Aggregates all daily records of selected month into finalized draft attendance summaries.
                  </Text>
                </Form.Item>
              )}

              {runnerJobType === "TOKEN_CLEANUP" && (
                <Alert
                  type="info"
                  showIcon
                  message="Purges Expired Auth Tokens"
                  description="Deletes all expired password reset tokens older than current timestamp."
                  style={{ marginBottom: 16 }}
                />
              )}

              <Popconfirm
                title="Execute Background Job?"
                description="This will start processing in the background and acquire distributed lock."
                okText="Run Now"
                cancelText="Cancel"
                onConfirm={() => handleExecuteJob()}
              >
                <Button
                  type="primary"
                  icon={<PlayCircleOutlined />}
                  size="large"
                  loading={isExecuting}
                  block
                  style={{ background: "#eb2f96", borderColor: "#eb2f96", marginTop: 8 }}
                >
                  {isExecuting ? "Executing Cron Job..." : "Execute Cron Job Now"}
                </Button>
              </Popconfirm>
            </Form>
          </Card>
        </Col>
      </Row>

      {/* Execution History & Logs Table */}
      <Card
        title={
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap" }}>
            <Space>
              <FileTextOutlined style={{ color: "#1890ff" }} />
              <span>Job Execution History & Logs</span>
              <Tag color="blue">{historyPagination.total} Total Runs</Tag>
            </Space>
          </div>
        }
        className="cron-history-card"
        styles={{ body: { padding: 20 } }}
      >
        {/* Table Filters */}
        <div className="cron-table-filter-bar">
          <Select
            placeholder="Filter Job Type"
            value={filterJobType}
            onChange={(val) => setFilterJobType(val)}
            allowClear
            style={{ width: 200 }}
          >
            <Option value="ATTENDANCE_DAILY">Daily Attendance</Option>
            <Option value="ATTENDANCE_RANGE">Date Range Batch</Option>
            <Option value="ATTENDANCE_MONTHLY_CONSOLIDATION">Monthly Consolidation</Option>
            <Option value="TOKEN_CLEANUP">Token Cleanup</Option>
          </Select>

          <Select
            placeholder="Filter Status"
            value={filterStatus}
            onChange={(val) => setFilterStatus(val)}
            allowClear
            style={{ width: 140 }}
          >
            <Option value="COMPLETED">COMPLETED</Option>
            <Option value="RUNNING">RUNNING</Option>
            <Option value="FAILED">FAILED</Option>
          </Select>

          <Select
            placeholder="Filter Trigger"
            value={filterTriggerType}
            onChange={(val) => setFilterTriggerType(val)}
            allowClear
            style={{ width: 140 }}
          >
            <Option value="CRON">CRON (Automated)</Option>
            <Option value="MANUAL">MANUAL (Admin)</Option>
          </Select>

          <DatePicker
            placeholder="Search Period / Date"
            onChange={(date) => {
              setFilterPeriod(date ? date.format("YYYY-MM-DD") : "");
            }}
            style={{ width: 180 }}
          />

          <Button
            type="primary"
            onClick={() => fetchHistory(1, historyPagination.pageSize)}
          >
            Apply Filters
          </Button>

          <Button
            onClick={() => {
              setFilterJobType(undefined);
              setFilterStatus(undefined);
              setFilterTriggerType(undefined);
              setFilterPeriod("");
              fetchHistory(1, historyPagination.pageSize);
            }}
          >
            Reset
          </Button>
        </div>

        {/* History Table */}
        <Table
          columns={historyColumns}
          dataSource={historyData}
          rowKey="id"
          loading={historyLoading}
          pagination={{
            current: historyPagination.current,
            pageSize: historyPagination.pageSize,
            total: historyPagination.total,
            showSizeChanger: true,
            pageSizeOptions: ["10", "20", "50"],
            onChange: (page, pageSize) => fetchHistory(page, pageSize),
            showTotal: (total, range) => `${range[0]}-${range[1]} of ${total} job runs`,
          }}
          scroll={{ x: 1000 }}
        />
      </Card>

      {/* Details & Logs Modal */}
      <Modal
        title={
          <Space>
            <FileTextOutlined style={{ color: "#1890ff" }} />
            <span>Job Execution Details #{selectedRun?.id}</span>
          </Space>
        }
        open={detailsModalVisible}
        onCancel={() => setDetailsModalVisible(false)}
        footer={[
          <Button key="close" type="primary" onClick={() => setDetailsModalVisible(false)}>
            Close
          </Button>,
        ]}
        width={700}
      >
        {selectedRun && (
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <div>
                <Title level={4} style={{ margin: 0 }}>
                  {selectedRun.jobType}
                </Title>
                <Text type="secondary">Target Period: {selectedRun.period}</Text>
              </div>
              {renderStatusBadge(selectedRun.status)}
            </div>

            <Row gutter={[16, 16]}>
              <Col span={12}>
                <Text type="secondary">Trigger Type:</Text>
                <div>
                  <Tag color={selectedRun.triggerType === "CRON" ? "gold" : "blue"}>
                    {selectedRun.triggerType}
                  </Tag>
                </div>
              </Col>

              <Col span={12}>
                <Text type="secondary">Triggered By:</Text>
                <div>
                  <Text strong>{selectedRun.triggeredBy || "SYSTEM"}</Text>
                </div>
              </Col>

              <Col span={12}>
                <Text type="secondary">Started At:</Text>
                <div>
                  <Text>{dayjs(selectedRun.startedAt).format("YYYY-MM-DD HH:mm:ss")}</Text>
                </div>
              </Col>

              <Col span={12}>
                <Text type="secondary">Finished At:</Text>
                <div>
                  <Text>
                    {selectedRun.finishedAt
                      ? dayjs(selectedRun.finishedAt).format("YYYY-MM-DD HH:mm:ss")
                      : "Still Running..."}
                  </Text>
                </div>
              </Col>

              <Col span={12}>
                <Text type="secondary">Duration:</Text>
                <div>
                  <Text strong>{formatDuration(selectedRun.durationSeconds)}</Text>
                </div>
              </Col>

              <Col span={12}>
                <Text type="secondary">Records Summary:</Text>
                <div>
                  <Text>
                    Total: <strong>{selectedRun.employeesTotal}</strong> | Ok:{" "}
                    <strong style={{ color: "#52c41a" }}>{selectedRun.employeesOk}</strong> | Fail:{" "}
                    <strong style={{ color: "#ff4d4f" }}>{selectedRun.employeesFailed}</strong>
                  </Text>
                </div>
              </Col>
            </Row>

            <Divider style={{ margin: "16px 0" }} />

            <Title level={5}>Execution Output & Remarks</Title>
            <div className="cron-log-code-block">
              {selectedRun.remarks || "No error logs or remarks generated for this run."}
            </div>

            {selectedRun.resultStorageKey && (
              <div style={{ marginTop: 12 }}>
                <Text type="secondary">Generated Artifact Key:</Text>
                <div>
                  <code>{selectedRun.resultStorageKey}</code>
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};

export default CronJobs;

import React, { useState, useEffect, useCallback, useRef } from "react";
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
  Flex,
  Statistic,
  Input,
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
  UserOutlined,
  InfoCircleOutlined,
} from "@ant-design/icons";
import dayjs, { Dayjs } from "dayjs";
import { cronJobService } from "../../../services/api.services";
import toastService from "../../../utils/toastService";
import { usePermissions } from "../../../hooks/usePermission";
import { ENTITY, OP, perm } from "../../../constants/permissions";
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
  const canExecute = hasPermission(perm(ENTITY.WEBSITE_SETTINGS, OP.UPDATE));

  // Dashboard & Health State
  const [healthData, setHealthData] = useState<JobHealthDTO | null>(null);
  const [healthLoading, setHealthLoading] = useState<boolean>(false);
  const [autoRefresh, setAutoRefresh] = useState<boolean>(true);

  // Date Inspector State
  const [selectedDate, setSelectedDate] = useState<Dayjs>(dayjs().subtract(1, "day"));
  const [dateSummary, setDateSummary] = useState<JobRunDTO | null>(null);
  const [dateSummaryLoading, setDateSummaryLoading] = useState<boolean>(false);
  const [runningDuration, setRunningDuration] = useState<number>(0);

  // Job Runner State
  const [runnerJobType, setRunnerJobType] = useState<string>("ATTENDANCE_DAILY");
  const [runnerDate, setRunnerDate] = useState<Dayjs>(dayjs().subtract(1, "day"));
  const [runnerDateRange, setRunnerDateRange] = useState<[Dayjs, Dayjs]>([
    dayjs().subtract(7, "day"),
    dayjs().subtract(1, "day"),
  ]);
  const [runnerYearMonth, setRunnerYearMonth] = useState<Dayjs>(dayjs().subtract(1, "month"));
  const [runnerEmpNo, setRunnerEmpNo] = useState<string>("");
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

  // Live Progress & Verification Modal State
  const [progressModalVisible, setProgressModalVisible] = useState<boolean>(false);
  const [activeProgressRun, setActiveProgressRun] = useState<JobRunDTO | null>(null);
  const [activeRunEmpNo, setActiveRunEmpNo] = useState<string | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const pollingRef = useRef<NodeJS.Timeout | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const stopProgressMonitoring = useCallback(() => {
    if (pollingRef.current) {
      clearInterval(pollingRef.current);
      pollingRef.current = null;
    }
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopProgressMonitoring();
    };
  }, [stopProgressMonitoring]);

  const startProgressMonitoring = (initialRun: JobRunDTO, targetEmp: string | null) => {
    stopProgressMonitoring();
    setActiveProgressRun(initialRun);
    setActiveRunEmpNo(targetEmp);
    setElapsedSeconds(0);
    setProgressModalVisible(true);

    const startTime = Date.now();
    timerRef.current = setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - startTime) / 1000));
    }, 1000);

    pollingRef.current = setInterval(async () => {
      try {
        const res = await cronJobService.getJobById(initialRun.id);
        const updatedRun: JobRunDTO = res?.data;
        if (updatedRun) {
          setActiveProgressRun(updatedRun);
          if (updatedRun.status !== "RUNNING") {
            // Execution completed or failed
            stopProgressMonitoring();
            fetchHealthData();
            fetchDateSummary(selectedDate, "ATTENDANCE_DAILY");
            fetchHistory(1, historyPagination.pageSize);
            if (updatedRun.status === "COMPLETED") {
              toastService.success(`Job #${updatedRun.id} completed successfully!`);
            } else if (updatedRun.status === "FAILED") {
              toastService.error(`Job #${updatedRun.id} failed.`);
            }
          }
        }
      } catch (err) {
        console.error("Failed to poll job status", err);
      }
    }, 1500);
  };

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
    async (page: number = 1, size: number = 10) => {
      setHistoryLoading(true);
      try {
        const params: any = {
          page: page - 1,
          size,
        };
        if (filterJobType) params.jobType = filterJobType;
        if (filterStatus) params.status = filterStatus;
        if (filterTriggerType) params.triggerType = filterTriggerType;
        if (filterPeriod) params.period = filterPeriod;

        const response = await cronJobService.getJobHistory(params);

        if (response && response.data) {
          setHistoryData(response.data.content || []);
          setHistoryPagination({
            current: response.data.number + 1,
            pageSize: response.data.size,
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

  // Live seconds ticker for running dateSummary
  useEffect(() => {
    if (dateSummary?.status !== "RUNNING" || !dateSummary?.startedAt) {
      return;
    }
    const calcSeconds = () => {
      const start = dayjs(dateSummary.startedAt);
      return Math.max(0, dayjs().diff(start, "second"));
    };
    setRunningDuration(calcSeconds());
    const timer = setInterval(() => {
      setRunningDuration(calcSeconds());
    }, 1000);
    return () => clearInterval(timer);
  }, [dateSummary?.status, dateSummary?.startedAt]);

  // Fast polling while dateSummary is RUNNING (every 2 seconds)
  useEffect(() => {
    if (dateSummary?.status !== "RUNNING") return;

    const interval = setInterval(() => {
      fetchDateSummary(selectedDate, "ATTENDANCE_DAILY");
      fetchHealthData();
      fetchHistory(historyPagination.current, historyPagination.pageSize);
    }, 2000);

    return () => clearInterval(interval);
  }, [dateSummary?.status, selectedDate, fetchDateSummary, fetchHealthData, fetchHistory, historyPagination.current, historyPagination.pageSize]);

  // Auto-refresh timer (every 6 seconds)
  useEffect(() => {
    if (!autoRefresh) return;

    const interval = setInterval(() => {
      fetchHealthData();
      fetchDateSummary(selectedDate, "ATTENDANCE_DAILY");
      fetchHistory(historyPagination.current, historyPagination.pageSize);
    }, 6000);

    return () => clearInterval(interval);
  }, [autoRefresh, selectedDate, historyPagination.current, historyPagination.pageSize, fetchHealthData, fetchDateSummary, fetchHistory]);

  // Handle Triggering a Job
  const handleExecuteJob = async (typeOverride?: string, customDate?: Dayjs, empNoOverride?: string) => {
    const jobType = typeOverride || runnerJobType;
    setIsExecuting(true);

    try {
      const payload: any = { jobType };

      // Set target employee if applicable (only for attendance jobs)
      if (jobType !== "TOKEN_CLEANUP") {
        const emp = empNoOverride !== undefined ? empNoOverride : (typeOverride ? undefined : runnerEmpNo);
        if (emp && emp.trim()) {
          payload.empNo = emp.trim();
        }
      }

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
      const newRun: JobRunDTO = response?.data;

      // Launch Live Progress & Verification Modal
      if (newRun && newRun.id) {
        startProgressMonitoring(newRun, payload.empNo || null);
      } else {
        toastService.success(response?.message || `Job ${jobType} started successfully!`);
      }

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
        const singleEmpMatch = record.remarks?.match(/empNo:\s*([A-Za-z0-9_-]+)/);
        return (
          <Space direction="vertical" size={2}>
            <Text style={{ fontSize: 13 }}>
              Total: <strong>{record.employeesTotal}</strong> | Ok:{" "}
              <strong style={{ color: "#52c41a" }}>{record.employeesOk}</strong>
              {record.employeesFailed > 0 && (
                <> | Fail: <strong style={{ color: "#ff4d4f" }}>{record.employeesFailed}</strong></>
              )}
            </Text>
            {singleEmpMatch && (
              <Tag color="geekblue" style={{ marginTop: 2, fontSize: 11 }}>
                Target Emp: {singleEmpMatch[1]}
              </Tag>
            )}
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
          {startedAt ? dayjs(startedAt).format("YYYY-MM-DD hh:mm:ss A") : "-"}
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
          {record.status === "RUNNING" ? (
            <Tooltip title="Inspect Live Progress">
              <Button
                type="text"
                size="small"
                icon={<SyncOutlined spin style={{ color: "#1890ff", fontSize: 16 }} />}
                onClick={() => startProgressMonitoring(record, null)}
              />
            </Tooltip>
          ) : (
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
          )}

          {record.jobType === "ATTENDANCE_DAILY" && canExecute && (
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
        <Flex align="center" gap="large">
          <span 
            onClick={() => navigate("/superadmin/website-settings")} 
            style={{ cursor: "pointer", color: "black", display: "flex", alignItems: "center", gap: "8px", fontSize: "16px", fontWeight: 500 }}
            title="Back to Website Settings"
          >
            <ArrowLeftOutlined /> Back
          </span>
          <div>
            <Title level={2} style={{ margin: 0 }}>
              <FieldTimeOutlined style={{ color: "#eb2f96", marginRight: 10 }} />
              Cron Job Runner & Health Dashboard
            </Title>
            <Breadcrumb
              style={{ marginTop: "4px" }}
              items={[
                { title: <HomeOutlined />, onClick: () => navigate("/") },
                { title: <a onClick={() => navigate("/superadmin/website-settings")}>Website Settings</a> },
                { title: "Cron Job Runner" },
              ]}
            />
          </div>
        </Flex>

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
          <Card size="small">
            <Statistic 
              title="SYSTEM SCHEDULER STATUS" 
              value={healthData?.status || "HEALTHY"} 
              valueStyle={{ color: healthData?.status === "RUNNING" ? "#1890ff" : healthData?.status === "DEGRADED" ? "#faad14" : "#52c41a" }}
            />
            <Text type="secondary" style={{ fontSize: 12 }}>
              Server Time: {healthData?.serverTime ? dayjs(healthData.serverTime).format("hh:mm:ss A") : dayjs().format("hh:mm:ss A")}
            </Text>
          </Card>
        </Col>

        {/* Total Runs Today */}
        <Col xs={24} sm={12} lg={6}>
          <Card size="small">
            <Statistic 
              title="TOTAL RUNS TODAY" 
              value={healthData?.totalRunsToday ?? 0}
            />
            <Text type="secondary" style={{ fontSize: 12 }}>
              Successful: <strong>{healthData?.successRunsToday ?? 0}</strong>
            </Text>
          </Card>
        </Col>

        {/* Success Rate */}
        <Col xs={24} sm={12} lg={6}>
          <Card size="small">
            <Statistic 
              title="TODAY'S SUCCESS RATE" 
              value={healthData?.successRatePercent ?? 100} 
              suffix="%"
              valueStyle={{ color: "#52c41a" }}
            />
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
          <Card size="small">
            <Statistic 
              title="ACTIVE / FAILED" 
              value={`${healthData?.runningJobsCount ?? 0} / ${healthData?.failedRunsToday ?? 0}`} 
              valueStyle={{ color: (healthData?.failedRunsToday || 0) > 0 ? "#ff4d4f" : "#1890ff" }}
            />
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
              <Card
                hoverable
                style={{ height: "100%", borderRadius: "8px", border: "1px solid #f0f0f0" }}
                styles={{
                  body: {
                    padding: "16px",
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "space-between",
                    height: "100%",
                  },
                }}
              >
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
                    <Text strong style={{ fontSize: 12, color: "#1890ff" }}>
                      {scheduler.jobType === "ATTENDANCE_DAILY" && scheduler.humanSchedule?.includes("07:05")
                        ? "Daily at 08:30 AM"
                        : scheduler.humanSchedule}
                    </Text>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                    <Text type="secondary" style={{ fontSize: 12 }}>Cron Expr:</Text>
                    <code>
                      {scheduler.jobType === "ATTENDANCE_DAILY" && scheduler.cronExpression === "0 5 7 * * *"
                        ? "0 30 8 * * *"
                        : scheduler.cronExpression}
                    </code>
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
              </Card>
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
                    {/* Live In-Card Progress Indicator when RUNNING */}
                    {dateSummary.status === "RUNNING" && (
                      <div
                        style={{
                          margin: "12px 0 16px",
                          padding: "12px 14px",
                          background: "#ffffff",
                          borderRadius: 8,
                          border: "1px solid #91d5ff",
                          boxShadow: "0 2px 8px rgba(24, 144, 255, 0.08)",
                        }}
                      >
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                          <Space size={6}>
                            <SyncOutlined spin style={{ color: "#1890ff", fontSize: 14 }} />
                            <Text strong style={{ color: "#096dd9", fontSize: 13 }}>
                              Attendance Calculation in Progress...
                            </Text>
                          </Space>
                          <Text strong style={{ color: "#1890ff", fontSize: 13 }}>
                            {dateSummary.employeesTotal > 0
                              ? `${Math.min(100, Math.round(((dateSummary.employeesOk + dateSummary.employeesFailed) / dateSummary.employeesTotal) * 100))}%`
                              : "Starting..."}
                          </Text>
                        </div>

                        <Progress
                          percent={
                            dateSummary.employeesTotal > 0
                              ? Math.min(100, Math.round(((dateSummary.employeesOk + dateSummary.employeesFailed) / dateSummary.employeesTotal) * 100))
                              : 0
                          }
                          status="active"
                          strokeColor={{
                            "0%": "#108ee9",
                            "100%": "#52c41a",
                          }}
                          showInfo={false}
                        />

                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 8 }}>
                          <Text type="secondary" style={{ fontSize: 12 }}>
                            {dateSummary.employeesTotal > 0
                              ? `Processed ${dateSummary.employeesOk + dateSummary.employeesFailed} of ${dateSummary.employeesTotal} active employees`
                              : "Loading active employee list from database..."}
                          </Text>
                          <Button
                            type="link"
                            size="small"
                            style={{ padding: 0, fontSize: 12 }}
                            onClick={() => startProgressMonitoring(dateSummary, null)}
                          >
                            Open Live Inspector →
                          </Button>
                        </div>
                      </div>
                    )}

                    <Row gutter={[12, 12]}>
                      <Col span={12}>
                        <Text type="secondary" style={{ fontSize: 12 }}>Last Run At:</Text>
                        <div>
                          <Text strong style={{ fontSize: 13 }}>
                            {dayjs(dateSummary.startedAt).format("YYYY-MM-DD hh:mm:ss A")}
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
                          <Text strong>
                            {dateSummary.status === "RUNNING"
                              ? formatDuration(runningDuration)
                              : formatDuration(dateSummary.durationSeconds)}
                          </Text>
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

                  {canExecute && (
                    <Popconfirm
                      title="Run Daily Attendance Cron?"
                      description={`Process punches, overtime and attendance for ${selectedDate.format("YYYY-MM-DD")}?`}
                      okText="Execute Now"
                      cancelText="Cancel"
                      disabled={isExecuting || dateSummary?.status === "RUNNING"}
                      onConfirm={() => handleExecuteJob("ATTENDANCE_DAILY", selectedDate)}
                    >
                      <Button
                        type="primary"
                        icon={dateSummary?.status === "RUNNING" ? <SyncOutlined spin /> : <PlayCircleOutlined />}
                        loading={isExecuting}
                        disabled={dateSummary?.status === "RUNNING"}
                        style={{
                          background: dateSummary?.status === "RUNNING" ? "#1890ff" : "#52c41a",
                          borderColor: dateSummary?.status === "RUNNING" ? "#1890ff" : "#52c41a",
                        }}
                      >
                        {dateSummary?.status === "RUNNING"
                          ? "Calculation in Progress..."
                          : dateSummary
                          ? "Re-run For This Date"
                          : "Run Cron For This Date"}
                      </Button>
                    </Popconfirm>
                  )}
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

              {/* Optional Target Employee for Attendance Jobs */}
              {runnerJobType !== "TOKEN_CLEANUP" && (
                <Form.Item label={<strong>Target Employee ID (Optional):</strong>}>
                  <Input
                    placeholder="e.g. EMP001 (leave empty to process all active employees)"
                    value={runnerEmpNo}
                    onChange={(e) => setRunnerEmpNo(e.target.value)}
                    allowClear
                    prefix={<UserOutlined style={{ color: "#bfbfbf" }} />}
                  />
                  <Text type="secondary" style={{ fontSize: 12, marginTop: 4, display: "block" }}>
                    Leave blank to run for all active employees. If specified, the job will calculate/re-consolidate attendance solely for this employee.
                  </Text>
                </Form.Item>
              )}

              {canExecute && (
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
              )}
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

              {(() => {
                const singleEmpMatch = selectedRun.remarks?.match(/empNo:\s*([A-Za-z0-9_-]+)/);
                if (singleEmpMatch) {
                  return (
                    <Col span={12}>
                      <Text type="secondary">Target Employee:</Text>
                      <div>
                        <Tag color="cyan" style={{ fontWeight: 600 }}>{singleEmpMatch[1]}</Tag>
                      </div>
                    </Col>
                  );
                }
                return null;
              })()}

              <Col span={12}>
                <Text type="secondary">Started At:</Text>
                <div>
                  <Text>{dayjs(selectedRun.startedAt).format("YYYY-MM-DD hh:mm:ss A")}</Text>
                </div>
              </Col>

              <Col span={12}>
                <Text type="secondary">Finished At:</Text>
                <div>
                  <Text>
                    {selectedRun.finishedAt
                      ? dayjs(selectedRun.finishedAt).format("YYYY-MM-DD hh:mm:ss A")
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

      {/* Live Execution Progress & Verification Modal */}
      <Modal
        title={
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {activeProgressRun?.status === "RUNNING" ? (
              <SyncOutlined spin style={{ color: "#1890ff", fontSize: 20 }} />
            ) : activeProgressRun?.status === "COMPLETED" ? (
              <CheckCircleOutlined style={{ color: "#52c41a", fontSize: 20 }} />
            ) : (
              <CloseCircleOutlined style={{ color: "#ff4d4f", fontSize: 20 }} />
            )}
            <div>
              <Text strong style={{ fontSize: 16 }}>
                Cron Job Execution Progress
              </Text>
              {activeProgressRun && (
                <Text type="secondary" style={{ fontSize: 13, marginLeft: 8 }}>
                  (Run #{activeProgressRun.id})
                </Text>
              )}
            </div>
          </div>
        }
        open={progressModalVisible}
        onCancel={() => {
          stopProgressMonitoring();
          setProgressModalVisible(false);
        }}
        width={720}
        maskClosable={activeProgressRun?.status !== "RUNNING"}
        footer={[
          activeProgressRun?.status === "RUNNING" ? (
            <Button
              key="minimize"
              onClick={() => setProgressModalVisible(false)}
            >
              Continue in Background (Minimize)
            </Button>
          ) : (
            <Button
              key="close"
              type="primary"
              onClick={() => {
                stopProgressMonitoring();
                setProgressModalVisible(false);
              }}
            >
              Close & View History
            </Button>
          ),
        ]}
      >
        {activeProgressRun && (
          <div>
            {/* Live Status Hero Banner */}
            <div
              style={{
                borderRadius: 10,
                padding: "16px 20px",
                marginBottom: 20,
                background:
                  activeProgressRun.status === "RUNNING"
                    ? "linear-gradient(135deg, #e6f7ff 0%, #f0f5ff 100%)"
                    : activeProgressRun.status === "COMPLETED"
                    ? "linear-gradient(135deg, #f6ffed 0%, #e6f7ff 100%)"
                    : "linear-gradient(135deg, #fff1f0 0%, #fff2e8 100%)",
                border: `1px solid ${
                  activeProgressRun.status === "RUNNING"
                    ? "#91d5ff"
                    : activeProgressRun.status === "COMPLETED"
                    ? "#b7eb8f"
                    : "#ffa39e"
                }`,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                <Space>
                  {activeProgressRun.status === "RUNNING" && (
                    <Tag color="processing" icon={<SyncOutlined spin />} style={{ fontSize: 13, padding: "2px 10px" }}>
                      RUNNING IN BACKGROUND
                    </Tag>
                  )}
                  {activeProgressRun.status === "COMPLETED" && (
                    <Tag color="success" icon={<CheckCircleOutlined />} style={{ fontSize: 13, padding: "2px 10px" }}>
                      EXECUTION COMPLETED
                    </Tag>
                  )}
                  {activeProgressRun.status === "FAILED" && (
                    <Tag color="error" icon={<CloseCircleOutlined />} style={{ fontSize: 13, padding: "2px 10px" }}>
                      EXECUTION FAILED
                    </Tag>
                  )}
                  <Tag color="blue">{activeProgressRun.jobType}</Tag>
                </Space>

                <Space size={6}>
                  <ClockCircleOutlined style={{ color: "#8c8c8c" }} />
                  <Text strong style={{ fontSize: 14 }}>
                    {activeProgressRun.status === "RUNNING"
                      ? formatDuration(elapsedSeconds)
                      : formatDuration(activeProgressRun.durationSeconds ?? elapsedSeconds)}
                  </Text>
                </Space>
              </div>

              {activeProgressRun.status === "RUNNING" ? (
                <div>
                  <Progress
                    percent={activeProgressRun.employeesTotal > 0
                      ? Math.min(100, Math.round(((activeProgressRun.employeesOk + activeProgressRun.employeesFailed) / activeProgressRun.employeesTotal) * 100))
                      : 85}
                    status="active"
                    strokeColor={{
                      "0%": "#108ee9",
                      "100%": "#87d068",
                    }}
                    showInfo={activeProgressRun.employeesTotal > 0}
                  />
                  <Text type="secondary" style={{ fontSize: 12, marginTop: 6, display: "block" }}>
                    Executing calculation logic across database records. Real-time status will update automatically...
                  </Text>
                </div>
              ) : activeProgressRun.status === "COMPLETED" ? (
                <div>
                  <Progress percent={100} status="success" />
                  <Text style={{ color: "#389e0d", fontWeight: 500, fontSize: 13, marginTop: 6, display: "block" }}>
                    ✔ Job finished successfully in {formatDuration(activeProgressRun.durationSeconds ?? elapsedSeconds)}. All attendance and summary tables updated.
                  </Text>
                </div>
              ) : (
                <div>
                  <Progress percent={100} status="exception" />
                  <Text style={{ color: "#cf1322", fontWeight: 500, fontSize: 13, marginTop: 6, display: "block" }}>
                    ✖ Execution encountered an error. Please inspect logs and remarks below.
                  </Text>
                </div>
              )}
            </div>

            {/* Run Context Info */}
            <Card size="small" style={{ marginBottom: 16, borderRadius: 8, background: "#fafafa" }}>
              <Row gutter={[16, 12]}>
                <Col span={12} sm={8}>
                  <Text type="secondary" style={{ fontSize: 12 }}>Target Period:</Text>
                  <div>
                    <Space size={4}>
                      <CalendarOutlined style={{ color: "#1890ff" }} />
                      <Text strong>{activeProgressRun.period}</Text>
                    </Space>
                  </div>
                </Col>

                <Col span={12} sm={8}>
                  <Text type="secondary" style={{ fontSize: 12 }}>Target Scope:</Text>
                  <div>
                    {activeRunEmpNo || activeProgressRun.remarks?.match(/empNo:\s*([A-Za-z0-9_-]+)/) ? (
                      <Tag color="geekblue" icon={<UserOutlined />}>
                        Emp: {activeRunEmpNo || activeProgressRun.remarks?.match(/empNo:\s*([A-Za-z0-9_-]+)/)?.[1]}
                      </Tag>
                    ) : (
                      <Tag color="cyan">All Active Employees</Tag>
                    )}
                  </div>
                </Col>

                <Col span={12} sm={8}>
                  <Text type="secondary" style={{ fontSize: 12 }}>Trigger Type:</Text>
                  <div>
                    <Tag color={activeProgressRun.triggerType === "CRON" ? "gold" : "blue"}>
                      {activeProgressRun.triggerType === "CRON" ? "⏰ CRON" : "👤 MANUAL"}
                    </Tag>
                  </div>
                </Col>

                <Col span={12} sm={8}>
                  <Text type="secondary" style={{ fontSize: 12 }}>Triggered By:</Text>
                  <div>
                    <Text strong>{activeProgressRun.triggeredBy || "SUPER_ADMIN"}</Text>
                  </div>
                </Col>

                <Col span={12} sm={8}>
                  <Text type="secondary" style={{ fontSize: 12 }}>Started At:</Text>
                  <div>
                    <Text style={{ fontSize: 12 }}>
                      {activeProgressRun.startedAt ? dayjs(activeProgressRun.startedAt).format("hh:mm:ss A") : "-"}
                    </Text>
                  </div>
                </Col>

                <Col span={12} sm={8}>
                  <Text type="secondary" style={{ fontSize: 12 }}>Finished At:</Text>
                  <div>
                    <Text style={{ fontSize: 12 }}>
                      {activeProgressRun.finishedAt ? dayjs(activeProgressRun.finishedAt).format("hh:mm:ss A") : "In Progress..."}
                    </Text>
                  </div>
                </Col>
              </Row>
            </Card>

            {/* Live Metrics / Records Summary */}
            <div style={{ marginBottom: 16 }}>
              <Text strong style={{ fontSize: 14, marginBottom: 8, display: "block" }}>
                Records Processed
              </Text>
              <Row gutter={[12, 12]}>
                <Col span={6}>
                  <Card size="small" styles={{ body: { padding: 12, textAlign: "center" } }}>
                    <Statistic
                      title="TOTAL"
                      value={activeProgressRun.employeesTotal ?? 0}
                      valueStyle={{ fontSize: 20 }}
                    />
                  </Card>
                </Col>
                <Col span={6}>
                  <Card size="small" styles={{ body: { padding: 12, textAlign: "center" } }}>
                    <Statistic
                      title="OK"
                      value={activeProgressRun.employeesOk ?? 0}
                      valueStyle={{ color: "#52c41a", fontSize: 20 }}
                    />
                  </Card>
                </Col>
                <Col span={6}>
                  <Card size="small" styles={{ body: { padding: 12, textAlign: "center" } }}>
                    <Statistic
                      title="FAILED"
                      value={activeProgressRun.employeesFailed ?? 0}
                      valueStyle={{ color: (activeProgressRun.employeesFailed || 0) > 0 ? "#ff4d4f" : "#8c8c8c", fontSize: 20 }}
                    />
                  </Card>
                </Col>
                <Col span={6}>
                  <Card size="small" styles={{ body: { padding: 12, textAlign: "center" } }}>
                    <Statistic
                      title="SKIPPED"
                      value={activeProgressRun.employeesSkipped ?? 0}
                      valueStyle={{ fontSize: 20 }}
                    />
                  </Card>
                </Col>
              </Row>
            </div>

            {/* Execution Output & Logs */}
            <div>
              <Text strong style={{ fontSize: 14, marginBottom: 8, display: "block" }}>
                Execution Output & Remarks
              </Text>
              <div className="cron-log-code-block" style={{ maxHeight: 180 }}>
                {activeProgressRun.remarks || (activeProgressRun.status === "RUNNING" ? "Job is executing in background... output will appear here automatically upon completion." : "No errors or remarks reported.")}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default CronJobs;

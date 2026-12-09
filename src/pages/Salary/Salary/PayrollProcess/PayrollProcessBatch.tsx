import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert, Breadcrumb, Button, Card, Col, Descriptions, Empty, Flex, Input, Modal, Popconfirm, Progress, Row, Select, Space,
  Spin, Steps, Table, Tabs, Tag, Tooltip, Typography,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  ArrowLeftOutlined, CalendarOutlined, CheckOutlined, ExportOutlined, EyeOutlined, FileDoneOutlined, SearchOutlined, HomeOutlined, PauseCircleOutlined, ReloadOutlined,
  RocketOutlined, SafetyCertificateOutlined, SyncOutlined,
} from "@ant-design/icons";
import { Link, useNavigate, useParams } from "react-router-dom";
import toastService from "../../../../utils/toastService";
import { usePermissions } from "../../../../hooks/usePermission";
import { useAuth } from "../../../../route/AppContext";
import {
  BatchEvent, BatchView, ClearRevertResult, FinalizeResult, MemberView, payrollProcessService, ReadinessEmployee, ReadinessIssue, ReadinessReport,
  StepReview, StepView,
} from "../../../../services/payrollProcess.service";
import { batchStatusTag, runStatusColor, stepIcon, stepStatusText } from "./processUi";

const { Title, Text, Paragraph } = Typography;
const POLL_MS = 4000;
type ReadinessTab = "blockers" | "offday" | "other";
const OFF_DAY_AREA = "Week off & holiday work";
const OFF_DAY_LABELS: Record<string, string> = { WORKED_WEEK_OFF: "Week off worked", WORKED_HOLIDAY: "Holiday worked" };

const PayrollProcessBatch: React.FC = () => {
  const { batchId } = useParams();
  const id = Number(batchId);
  const navigate = useNavigate();
  const { hasPermission } = usePermissions();
  const { user } = useAuth();
  const canAct = hasPermission("PAYROLL_RUN:CREATE");
  const canFinalize = hasPermission("MONTHLY_SUMMARY:UPDATE");

  const [batch, setBatch] = useState<BatchView | null>(null);
  const [members, setMembers] = useState<MemberView[]>([]);
  const [events, setEvents] = useState<BatchEvent[]>([]);
  const [memberSearch, setMemberSearch] = useState("");
  const [memberFilter, setMemberFilter] = useState<"ALL" | "NOT_FINAL" | "FINAL" | "HELD">("ALL");
  const [readiness, setReadiness] = useState<ReadinessReport | null>(null);
  const [readinessLoading, setReadinessLoading] = useState(false);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [finalizeResult, setFinalizeResult] = useState<FinalizeResult | null>(null);
  const [clearRevertResult, setClearRevertResult] = useState<ClearRevertResult | null>(null);
  const [holdTarget, setHoldTarget] = useState<ReadinessEmployee | MemberView | null>(null);
  const [holdReason, setHoldReason] = useState("");
  const [reasonModal, setReasonModal] = useState<null | { title: string; run: (reason: string) => Promise<any> }>(null);
  const [reasonText, setReasonText] = useState("");
  const [tab, setTab] = useState("steps");
  const [review, setReview] = useState<StepReview | null>(null);
  const [reviewLoading, setReviewLoading] = useState(false);
  const [readinessTab, setReadinessTab] = useState<ReadinessTab>("blockers");
  const [readinessSearch, setReadinessSearch] = useState("");
  const [readinessType, setReadinessType] = useState<string | undefined>(undefined);
  const [readinessPage, setReadinessPage] = useState(1);
  const [readinessPageSize, setReadinessPageSize] = useState(20);
  const selectedFollowsProgress = useRef(true);

  const loadBatch = useCallback(async (silent = false) => {
    try {
      const res = await payrollProcessService.getBatch(id);
      setBatch(res.data);
      if (selectedFollowsProgress.current) {
        const next = res.data.steps.find((s) => s.status !== "DONE" && s.status !== "NOT_APPLICABLE") || res.data.steps[res.data.steps.length - 1];
        setSelectedKey(next.key);
      }
    } catch (e: any) {
      if (!silent) toastService.error(String(e));
    }
  }, [id]);

  const loadRest = useCallback(async () => {
    const [m, ev] = await Promise.allSettled([payrollProcessService.getMembers(id), payrollProcessService.getEvents(id)]);
    if (m.status === "fulfilled") setMembers(m.value.data || []);
    if (ev.status === "fulfilled") setEvents(ev.value.data || []);
  }, [id]);

  const loadReadiness = useCallback(async () => {
    setReadinessLoading(true);
    try {
      setReadiness((await payrollProcessService.getReadiness(id)).data);
    } catch (e: any) {
      toastService.error(String(e));
    } finally {
      setReadinessLoading(false);
    }
  }, [id]);

  const refreshAll = useCallback(async (silent = false) => {
    await loadBatch(silent);
    loadRest();
  }, [loadBatch, loadRest]);

  useEffect(() => { refreshAll(); }, [refreshAll]);

  // Readiness is only worth fetching while it is the step in front of the user.
  useEffect(() => {
    if (selectedKey === "READINESS" && batch && batch.status === "OPEN") loadReadiness();
  }, [selectedKey, batch?.status]);

  // The manual steps show what is in them for this batch, right here, so nobody has to leave the page.
  const REVIEW_STEPS = ["ATTENDANCE_FINALIZE", "OVERTIME", "INCENTIVES", "ALLOWANCE_DEDUCTION", "LOANS_EL", "PREVIEW"];
  const loadReview = useCallback(async (key: string) => {
    setReviewLoading(true);
    try {
      setReview((await payrollProcessService.getStepReview(id, key)).data);
    } catch (e: any) {
      setReview(null);
      toastService.error(String(e));
    } finally {
      setReviewLoading(false);
    }
  }, [id]);
  useEffect(() => {
    setReview(null);
    if (selectedKey && REVIEW_STEPS.includes(selectedKey)) loadReview(selectedKey);
  }, [selectedKey, loadReview]);

  // Poll while something is happening in the background (sync, compute, publish).
  const running = !!batch && (batch.steps.some((s) => s.status === "IN_PROGRESS") ||
    ["DRAFT", "PUBLISHING"].includes(batch.run?.status || ""));
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => refreshAll(true), POLL_MS);
    return () => clearInterval(t);
  }, [running, refreshAll]);

  const act = async (label: string, fn: () => Promise<any>, ok?: string) => {
    setBusy(label);
    try {
      const res = await fn();
      toastService.success(ok || res?.message || "Done");
      await refreshAll(true);
      return res;
    } catch (e: any) {
      toastService.error(String(e));
      return null;
    } finally {
      setBusy(null);
    }
  };

  const step = useMemo(() => batch?.steps.find((s) => s.key === selectedKey) || null, [batch, selectedKey]);
  const frozen = !!batch && batch.status !== "OPEN";

  // Opens a working page with this batch's month already chosen, so nobody has to re-filter by hand.
  const openAfterConfirm = (path?: string | null) => {
    if (!path) return;
    const month = batch?.payMonth;
    const extra = path === "/salary/payment-distribution" ? `type=SALARY&period=${month}` : `month=${month}`;
    window.open(month ? `${path}?${extra}` : path, "_blank", "noopener");
  };

  // The bank, ESI and PF files for exactly this batch's run.
  const documentsButton = hasPermission("REPORT_PAYROLL_DOCS:VIEW_ALL") && batch?.run && (
    <Link to={`/reports/payroll-documents?month=${batch.payMonth}&runId=${batch.run.id}`}>
      <Button icon={<FileDoneOutlined />}>Bank, ESI &amp; PF files</Button>
    </Link>
  );

  // ── step bodies ──────────────────────────────────────────────────────────

  const progressBar = (s: StepView) => s.total > 0 && (
    <div style={{ marginBottom: 12 }}>
      <Progress percent={s.done >= s.total ? 100 : Math.min(99, Math.floor((s.done / s.total) * 100))} status={s.status === "DONE" ? "success" : "active"} />
      <Text type="secondary">{s.done} of {s.total} employee(s)</Text>
    </div>
  );

  // ── readiness: three separate lists, so a warning is never mistaken for a problem ──
  const renderReadiness = (s: StepView) => {
    const tabLabel = (text: string, n: number) => `${text} (${n})`;
    const typeOf = (i: ReadinessIssue) => (readinessTab === "offday" ? i.code : i.area);
    const rows = readinessGroups[readinessTab];
    const typeCounts = new Map<string, number>();
    rows.forEach((e) => e.issues.forEach((i) => typeCounts.set(typeOf(i), (typeCounts.get(typeOf(i)) || 0) + 1)));
    const q = readinessSearch.trim().toLowerCase();
    const shown = rows
      .filter((e) => !q || e.empNo.toLowerCase().includes(q) || (e.empName || "").toLowerCase().includes(q))
      .map((e) => (readinessType ? { ...e, issues: e.issues.filter((i) => typeOf(i) === readinessType) } : e))
      .filter((e) => e.issues.length > 0);

    const columns: ColumnsType<ReadinessEmployee> = [
      { title: "Employee", key: "emp", width: 260, render: (_: any, r) => <><b>{r.empNo}</b> <Text type="secondary">{r.empName}</Text></> },
      {
        title: readinessTab === "blockers" ? "Problems" : "Details", key: "issues",
        render: (_: any, r) => (
          <Space direction="vertical" size={2}>
            {r.issues.map((i, k) => (
              <Space key={k} size={6} wrap>
                <Tag color={i.severity === "BLOCKER" ? "red" : "gold"}>{OFF_DAY_LABELS[i.code] || i.area}</Tag>
                <span>{i.message}</span>
                {i.fixPath && readinessTab !== "offday" && <a href={i.fixPath} target="_blank" rel="noopener noreferrer">Fix <ExportOutlined /></a>}
              </Space>
            ))}
          </Space>
        ),
      },
      {
        title: "", key: "act", width: 250, align: "right" as const,
        render: (_: any, r) => (
          <Space size={8}>
            {readinessTab === "offday" && r.issues[0]?.fixPath && (
              <Button size="small" type="primary" ghost icon={<CalendarOutlined />}
                onClick={() => window.open(r.issues[0].fixPath!, "_blank", "noopener")}>View calendar</Button>
            )}
            {canAct && !frozen && (
              <Button size="small" icon={<PauseCircleOutlined />} onClick={() => { setHoldTarget(r); setHoldReason(""); }}>Hold back</Button>
            )}
          </Space>
        ),
      },
    ];

    const changeTab = (k: string) => { setReadinessTab(k as ReadinessTab); setReadinessSearch(""); setReadinessType(undefined); setReadinessPage(1); };
    const tabBody = (
      <>
        <Flex gap={8} wrap="wrap" style={{ marginBottom: 12 }}>
          <Input allowClear prefix={<SearchOutlined />} placeholder="Search employee no. or name" style={{ width: 260 }}
            value={readinessSearch} onChange={(e) => { setReadinessSearch(e.target.value); setReadinessPage(1); }} />
          <Select allowClear placeholder="All types" style={{ width: 260 }} value={readinessType}
            onChange={(v) => { setReadinessType(v); setReadinessPage(1); }}
            options={Array.from(typeCounts.entries()).map(([t, n]) => ({ value: t, label: `${OFF_DAY_LABELS[t] || t} (${n})` }))} />
          <Text type="secondary" style={{ alignSelf: "center" }}>{shown.length} of {rows.length} employee(s)</Text>
        </Flex>
        {rows.length === 0 ? (
          <Alert type="success" showIcon message={readinessTab === "blockers" ? "No problems. Nothing here stops this batch." : "Nothing to show."} />
        ) : (
          <Table<ReadinessEmployee> size="small" rowKey="empNo" columns={columns} dataSource={shown}
            pagination={{
              current: readinessPage, pageSize: readinessPageSize, showSizeChanger: true, pageSizeOptions: [10, 20, 50, 100],
              onChange: (p, size) => { setReadinessPage(p); setReadinessPageSize(size); },
            }} />
        )}
      </>
    );

    return (
      <>
        <Flex justify="space-between" align="center" style={{ marginBottom: 12 }}>
          <Text type="secondary">Everything that would stop this batch later, found now.</Text>
          <Button icon={<ReloadOutlined />} onClick={loadReadiness} loading={readinessLoading}>Re-check</Button>
        </Flex>
        {frozen ? (
          <Alert type="success" showIcon message="This batch has already passed the readiness check." />
        ) : readiness ? (
          <>
            {readiness.blockerCount === 0 ? (
              <Alert type="success" showIcon style={{ marginBottom: 12 }} message={`All ${readiness.memberCount} employee(s) are clear.`}
                description={readiness.warningCount ? "Warnings below are for your information. You can continue without changing anything." : undefined} />
            ) : (
              <Alert type="error" showIcon style={{ marginBottom: 12 }}
                message={`${readiness.blockedEmployees} of ${readiness.memberCount} employee(s) have problems that must be fixed or held back`}
                description={<Space wrap>{Object.entries(readiness.blockersByArea).map(([a, n]) => <Tag key={a} color="red">{a}: {n}</Tag>)}</Space>} />
            )}
            <Tabs activeKey={readinessTab} onChange={changeTab} items={[
              { key: "blockers", label: <span style={{ color: readinessGroups.blockers.length ? "#cf1322" : undefined }}>{tabLabel("Must fix", readinessGroups.blockers.length)}</span>, children: tabBody },
              { key: "offday", label: tabLabel("Week off & holiday work", readinessGroups.offday.length), children: tabBody },
              { key: "other", label: tabLabel("Other warnings", readinessGroups.other.length), children: tabBody },
            ]} />
          </>
        ) : <Spin />}
        {s.status === "DONE" && !frozen && <Alert style={{ marginTop: 12 }} type="success" showIcon message="Step 1 is complete. Continue with attendance sync." />}
      </>
    );
  };

  const renderSync = (s: StepView) => (
    <>
      {progressBar(s)}
      {s.message && <Alert type="warning" showIcon style={{ marginBottom: 12 }} message={s.message} />}
      <Button type="primary" icon={<SyncOutlined />} disabled={!canAct || s.status === "LOCKED" || s.status === "DONE" || frozen}
        loading={busy === "sync"} onClick={() => act("sync", () => payrollProcessService.syncAttendance(id))}>
        Sync attendance now
      </Button>
      <Paragraph type="secondary" style={{ marginTop: 12 }}>
        From now on the summary also refreshes by itself whenever someone edits attendance. This step makes sure nothing was missed.
      </Paragraph>
    </>
  );

  const renderReview = (s: StepView) => (
        <div style={{ marginBottom: 16 }}>
          <Flex justify="space-between" align="center" style={{ marginBottom: 8 }}>
            <Text type="secondary">{review ? review.summary : "Loading what is in this step..."}</Text>
            <Button size="small" icon={<ReloadOutlined />} loading={reviewLoading} onClick={() => loadReview(s.key)}>Refresh</Button>
          </Flex>
          {review && review.rows.length > 0 ? (
            <Table size="small" rowKey="empNo" pagination={{ pageSize: 10, hideOnSinglePage: true }} dataSource={review.rows}
              columns={[
                { title: "Employee", key: "e", render: (_: any, r: any) => <><b>{r.empNo}</b> <Text type="secondary">{r.empName}</Text></> },
                ...review.columns.map((c) => ({
                  title: c.title, dataIndex: c.key, key: c.key, align: c.money ? ("right" as const) : undefined,
                  render: (v: any) => v == null || v === "" ? "-" : c.money
                    ? Number(v).toLocaleString("en-IN", { maximumFractionDigits: 2 }) : String(v),
                })),
              ]} />
          ) : review ? (
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Nothing recorded for this batch this month" />
          ) : <Spin />}
          {review && (review.possiblyMissing?.length ?? 0) > 0 && (
            <Alert type="warning" showIcon style={{ marginTop: 12 }}
              message={`${review.possiblyMissing!.length} employee(s) had items last month that are not entered for this month`}
              description={(
                <>
                  <div style={{ marginBottom: 6 }}>If they should still get them, add them before confirming. Ignore any that truly stopped.</div>
                  <Table size="small" rowKey="empNo" pagination={{ pageSize: 5, hideOnSinglePage: true }} dataSource={review.possiblyMissing}
                    columns={[
                      { title: "Employee", key: "e", render: (_: any, r: any) => <><b>{r.empNo}</b> <Text type="secondary">{r.empName}</Text></> },
                      { title: "Had last month", dataIndex: "items", key: "items" },
                    ]} />
                </>
              )} />
          )}
        </div>
  );

  const renderFinalize = (s: StepView) => (
    <>
      {progressBar(s)}
      {s.message && <Alert type="warning" showIcon style={{ marginBottom: 12 }} message={s.message} />}
      {renderReview(s)}
      <Button type="primary" icon={<SafetyCertificateOutlined />}
        disabled={!canFinalize || s.status === "LOCKED" || s.status === "DONE" || frozen} loading={busy === "finalize"}
        onClick={() => Modal.confirm({
          title: "Finalize attendance for this batch?",
          content: "Finalized attendance cannot be edited. To change it later you must revert the summary first (and clear anything built on it).",
          okText: "Finalize", centered: true,
          onOk: async () => {
            const res = await act("finalize", () => payrollProcessService.finalizeAttendance(id));
            if (res?.data) setFinalizeResult(res.data);
          },
        })}>
        Finalize attendance
      </Button>
      {s.status !== "LOCKED" && (
        <Button danger style={{ marginLeft: 8 }} icon={<ReloadOutlined />}
          disabled={!canFinalize || frozen} loading={busy === "clearRevert"}
          onClick={() => Modal.confirm({
            title: "Clear and revert attendance for this batch?",
            content: (
              <>
                <p>This removes what was built on the finalized attendance, for every employee in this batch, then reverts the attendance to draft so it can be corrected:</p>
                <ul style={{ paddingLeft: 18 }}>
                  <li>Overtime pay calculated for the month</li>
                  <li>Allowance and deduction lines for the month</li>
                  <li>The month's EL grant (cancelled)</li>
                </ul>
                <p>You will have to enter and confirm these again after finalizing. A payroll run is never cleared: if an employee is in one, revert the run first.</p>
              </>
            ),
            okText: "Clear and revert", okButtonProps: { danger: true }, centered: true,
            onOk: async () => {
              const res = await act("clearRevert", () => payrollProcessService.clearAndRevertAttendance(id));
              if (res?.data) setClearRevertResult(res.data);
            },
          })}>
          Clear and revert
        </Button>
      )}
      {!canFinalize && <Paragraph type="secondary" style={{ marginTop: 8 }}>You need the monthly-summary update permission to finalize or revert.</Paragraph>}
      {clearRevertResult && (
        <Alert type={clearRevertResult.failed.length ? "warning" : "success"} showIcon style={{ marginTop: 12 }}
          message={`${clearRevertResult.reverted} employee(s) reverted. Cleared ${clearRevertResult.overtimeCleared} overtime, ${clearRevertResult.allowanceDeductionCleared} allowance/deduction line(s), ${clearRevertResult.elGrantsCancelled} EL grant(s).`}
          description={clearRevertResult.failed.length > 0 ? (
            <ul style={{ margin: 0, paddingLeft: 18 }}>{clearRevertResult.failed.map((f) => <li key={f.empNo}><b>{f.empNo}</b>: {f.reason}</li>)}</ul>
          ) : undefined} />
      )}
      {finalizeResult && finalizeResult.failed.length > 0 && (
        <Alert type="error" showIcon style={{ marginTop: 12 }}
          message={`${finalizeResult.failed.length} employee(s) could not be finalized`}
          description={<ul style={{ margin: 0, paddingLeft: 18 }}>{finalizeResult.failed.map((f) => <li key={f.empNo}><b>{f.empNo}</b>: {f.reason}</li>)}</ul>} />
      )}
    </>
  );

  const renderManual = (s: StepView) => (
    <>
      {s.message && <Alert type="info" showIcon style={{ marginBottom: 12 }} message={s.message} />}
      {s.status === "DONE" || s.status === "NOT_APPLICABLE" ? (
        <Alert type={s.status === "DONE" ? "success" : "info"} showIcon style={{ marginBottom: 12 }}
          message={`${s.status === "DONE" ? "Confirmed" : "Marked not applicable"} by ${s.completedBy || "-"}`}
          description={s.remark || undefined} />
      ) : null}
      {REVIEW_STEPS.includes(s.key) && renderReview(s)}
      <Space wrap>
        {s.openPath && <Button icon={<ExportOutlined />} onClick={() => openAfterConfirm(s.openPath)}>
          {REVIEW_STEPS.includes(s.key) ? "Add or change in " : "Open "}{s.title.toLowerCase()} page</Button>}
        {canAct && !frozen && s.status !== "LOCKED" && s.status !== "DONE" && s.status !== "NOT_APPLICABLE" && (
          <Popconfirm title={`Confirm "${s.title}" is complete for this batch?`} okText="Confirm"
            onConfirm={() => act(`m-${s.key}`, () => payrollProcessService.completeStep(id, s.key))}>
            <Button type="primary" icon={<CheckOutlined />} loading={busy === `m-${s.key}`}>Confirm done</Button>
          </Popconfirm>
        )}
        {canAct && !frozen && s.canMarkNotApplicable && s.status !== "LOCKED" && s.status !== "DONE" && s.status !== "NOT_APPLICABLE" && (
          <Popconfirm title="Nothing to do in this step for this batch?" okText="Not applicable"
            onConfirm={() => act(`na-${s.key}`, () => payrollProcessService.markNotApplicable(id, s.key))}>
            <Button>Not applicable</Button>
          </Popconfirm>
        )}
        {canAct && !frozen && (s.status === "DONE" || s.status === "NOT_APPLICABLE") && (
          <Button onClick={() => act(`re-${s.key}`, () => payrollProcessService.reopenStep(id, s.key))}>Reopen</Button>
        )}
      </Space>
      {!s.mandatory && <Paragraph type="secondary" style={{ marginTop: 12 }}>Optional: skip it only if it truly does not apply this month.</Paragraph>}
    </>
  );

  const askReason = (title: string, run: (reason: string) => Promise<any>) => { setReasonText(""); setReasonModal({ title, run }); };

  const renderRun = (s: StepView) => (
    <>
      {s.message && <Alert type="info" showIcon style={{ marginBottom: 12 }} message={s.message} />}
      {batch?.run && (
        <Descriptions size="small" bordered column={2} style={{ marginBottom: 12 }}>
          <Descriptions.Item label="Run">#{batch.run.id}</Descriptions.Item>
          <Descriptions.Item label="Status"><Tag color={runStatusColor(batch.run.status)}>{batch.run.status}</Tag></Descriptions.Item>
          <Descriptions.Item label="Created by">{batch.run.triggeredBy || "-"}</Descriptions.Item>
          <Descriptions.Item label="Approved by">{batch.run.approvedBy || "-"}</Descriptions.Item>
        </Descriptions>
      )}
      <Space wrap>
        {canAct && !frozen && s.status !== "LOCKED" && (
          <Popconfirm title="Create and compute the payroll run for exactly the employees in this batch?" okText="Run payroll"
            onConfirm={() => act("run", () => payrollProcessService.createRun(id))}>
            <Button type="primary" icon={<RocketOutlined />} loading={busy === "run"}>Create &amp; run payroll</Button>
          </Popconfirm>
        )}
        {canAct && batch?.run && ["DRAFT", "COMPUTED"].includes(batch.run.status) && (
          <Button danger onClick={() => askReason("Discard this payroll run?", (r) => payrollProcessService.discardRun(id, r))}>
            Discard run
          </Button>
        )}
      </Space>
      {frozen && <Paragraph type="secondary" style={{ marginTop: 12 }}>The batch's employees are frozen while the run exists. Discard the run to change them.</Paragraph>}
    </>
  );

  const renderApprove = (s: StepView) => {
    const sameUser = !!batch?.run?.triggeredBy && batch.run.triggeredBy === user?.empNo;
    return (
      <>
        {s.status === "DONE" && <Alert type="success" showIcon style={{ marginBottom: 12 }} message={s.message || "Approved"}
          description="Attendance for these employees is now locked for good." />}
        {s.status !== "DONE" && sameUser && (
          <Alert type="warning" showIcon style={{ marginBottom: 12 }}
            message="You ran this payroll, so someone else has to approve it." />
        )}
        <Space wrap>
          {canAct && s.status === "TODO" && !sameUser && (
            <Popconfirm title="Approve this payroll? Attendance will be locked from here." okText="Approve"
              onConfirm={() => act("approve", () => payrollProcessService.approve(id))}>
              <Button type="primary" icon={<CheckOutlined />} loading={busy === "approve"}>Approve payroll</Button>
            </Popconfirm>
          )}
          {canAct && batch?.run?.status === "APPROVED" && (
            <Button onClick={() => askReason("Withdraw the approval?", (r) => payrollProcessService.unapprove(id, r))}>Withdraw approval</Button>
          )}
          <Link to="/salary/payroll-runs"><Button icon={<ExportOutlined />}>Review run entries</Button></Link>
        </Space>
      </>
    );
  };

  const renderPublish = (s: StepView) => (
    <Space direction="vertical">
      {s.status === "IN_PROGRESS" && <Alert type="info" showIcon message="Publishing payslips..." />}
      {canAct && s.status === "TODO" && (
        <Popconfirm title="Generate and publish the payslips now?" okText="Publish"
          onConfirm={() => act("publish", () => payrollProcessService.publish(id))}>
          <Button type="primary" loading={busy === "publish"}>Publish payslips</Button>
        </Popconfirm>
      )}
      {s.status === "DONE" && <Alert type="success" showIcon message="Payslips published." />}
      {s.status === "DONE" && documentsButton}
    </Space>
  );

  const renderDistribute = (s: StepView) => (
    <>
      {progressBar(s)}
      {s.message && <Alert type="info" showIcon style={{ marginBottom: 12 }} message={s.message} />}
      <Space wrap>
        <Button icon={<ExportOutlined />} onClick={() => openAfterConfirm("/salary/payment-distribution")}>Open Payment Distribution</Button>
        {documentsButton}
        {canAct && s.status === "DONE" && batch?.status !== "CLOSED" && (
          <Popconfirm title="Close this batch? It is finished." okText="Close batch"
            onConfirm={() => act("close", () => payrollProcessService.close(id))}>
            <Button type="primary" icon={<CheckOutlined />} loading={busy === "close"}>Close batch</Button>
          </Popconfirm>
        )}
      </Space>
    </>
  );

  const renderStepBody = (s: StepView) => {
    if (s.status === "LOCKED") {
      return <Alert type="warning" showIcon message={s.lockedReason || "Finish the earlier steps first."} />;
    }
    switch (s.key) {
      case "READINESS": return renderReadiness(s);
      case "ATTENDANCE_SYNC": return renderSync(s);
      case "ATTENDANCE_FINALIZE": return renderFinalize(s);
      case "RUN_PAYROLL": return renderRun(s);
      case "APPROVE": return renderApprove(s);
      case "PUBLISH": return renderPublish(s);
      case "DISTRIBUTE": return renderDistribute(s);
      default: return renderManual(s);
    }
  };

  // ── members / activity ───────────────────────────────────────────────────

  const memberColumns: ColumnsType<MemberView> = [
    { title: "Employee", key: "e", render: (_: any, m) => <><b>{m.empNo}</b> <Text type="secondary">{m.empName}</Text></> },
    { title: "State", dataIndex: "state", render: (s: string) => s === "IN" ? <Tag color="blue">In batch</Tag> : <Tag>{s === "HELD" ? "Held back" : "Released"}</Tag> },
    {
      title: "Attendance", key: "a",
      render: (_: any, m) => m.state !== "IN" ? "-" : (
        <Space size={4}>
          <Tag color={m.attendanceStatus === "FINALIZED" ? "green" : m.attendanceStatus ? "gold" : "default"}>{m.attendanceStatus || "Not synced"}</Tag>
          {m.attendanceStale && m.attendanceStatus !== "FINALIZED" && <Tooltip title="Daily attendance changed after this summary was computed"><Tag color="orange">Stale</Tag></Tooltip>}
        </Space>
      ),
    },
    ...(members.some((m) => m.state !== "IN") ? [{
      title: "Reason held", dataIndex: "holdReason", ellipsis: true,
      render: (r: string, m: MemberView) => r ? `${r} (${m.heldBy || ""})` : "",
    }] : []),
    {
      title: "Actions", key: "act", width: 230, align: "right" as const, fixed: "right" as const,
      render: (_: any, m) => m.state !== "IN" ? null : (
        <Space size={8}>
          <Link to={`/salary/employee-month?emp=${m.empNo}&month=${batch?.payMonth}`}>
            <Button size="small" icon={<EyeOutlined />}>View month</Button>
          </Link>
          {canAct && !frozen && (
            <Button size="small" danger icon={<PauseCircleOutlined />} onClick={() => { setHoldTarget(m); setHoldReason(""); }}>Hold back</Button>
          )}
        </Space>
      ),
    },
  ];

  // Kept stable between renders so the tables do not reset their page while the batch refreshes.
  const readinessGroups = useMemo(() => {
    const pick = (pred: (i: ReadinessIssue) => boolean) => (readiness?.employees || [])
      .map((e) => ({ ...e, issues: e.issues.filter(pred) })).filter((e) => e.issues.length > 0);
    return {
      blockers: pick((i) => i.severity === "BLOCKER"),
      offday: pick((i) => i.severity === "WARNING" && i.area === OFF_DAY_AREA),
      other: pick((i) => i.severity === "WARNING" && i.area !== OFF_DAY_AREA),
    };
  }, [readiness]);

  const visibleMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    return members.filter((m) =>
      (!q || m.empNo.toLowerCase().includes(q) || (m.empName || "").toLowerCase().includes(q)) &&
      (memberFilter === "ALL" ||
        (memberFilter === "NOT_FINAL" ? m.state === "IN" && m.attendanceStatus !== "FINALIZED"
          : memberFilter === "HELD" ? m.state !== "IN" : m.state === "IN" && m.attendanceStatus === "FINALIZED")));
  }, [members, memberSearch, memberFilter]);

  if (!batch) return <div style={{ padding: 48, textAlign: "center" }}><Spin size="large" /></div>;

  const stepItems = batch.steps.map((s) => ({
    title: <span>{s.title}{!s.mandatory && <Text type="secondary" style={{ fontSize: 12 }}> (optional)</Text>}</span>,
    description: <Text type="secondary" style={{ fontSize: 12 }}>
      {stepStatusText[s.status]}{s.total > 0 && s.status === "IN_PROGRESS" ? ` - ${s.done}/${s.total}` : ""}
    </Text>,
    icon: stepIcon(s.status),
    status: (s.status === "DONE" || s.status === "NOT_APPLICABLE" ? "finish" : s.key === selectedKey ? "process" : "wait") as "finish" | "process" | "wait",
  }));

  return (
    <div style={{ padding: 16 }}>
      <Breadcrumb style={{ marginBottom: 12 }}
        items={[{ title: <Link to="/"><HomeOutlined /></Link> }, { title: "Salary" },
          { title: <Link to="/salary/process">Payroll Process</Link> }, { title: batch.name }]} />
      <Flex justify="space-between" align="start" wrap="wrap" gap={12} style={{ marginBottom: 16 }}>
        <div>
          <Space align="center">
            <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigate("/salary/process")} />
            <Title level={3} style={{ margin: 0 }}>{batch.name}</Title>
            {batchStatusTag(batch.status)}
          </Space>
          <div><Text type="secondary">{batch.payMonth} - {batch.memberCount} employee(s){batch.heldCount ? ` (+${batch.heldCount} held back)` : ""} - {batch.scopeDesc || batch.scopeType}</Text></div>
        </div>
        <Space>
          <Button icon={<ReloadOutlined />} onClick={() => refreshAll()}>Refresh</Button>
          {canAct && batch.status === "OPEN" && (
            <Popconfirm title="Cancel this batch? Its employees become free for another batch." okText="Cancel batch"
              onConfirm={async () => { const r = await act("cancel", () => payrollProcessService.cancelBatch(id)); if (r) navigate("/salary/process"); }}>
              <Button danger>Cancel batch</Button>
            </Popconfirm>
          )}
        </Space>
      </Flex>

      {frozen && batch.status !== "CLOSED" && (
        <Alert type="info" showIcon style={{ marginBottom: 16 }}
          message="A payroll run exists for this batch, so its employees and earlier steps are frozen."
          description="Discard the run (while it is not yet approved) to change them. Anyone missed goes into a new batch." />
      )}

      {batch.status !== "CLOSED" && batch.status !== "CANCELLED" && (() => {
        const next = batch.steps.find((s) => s.status !== "DONE" && s.status !== "NOT_APPLICABLE");
        if (!next) return null;
        const blocked = next.status === "LOCKED";
        return (
          <Alert type={blocked ? "warning" : "info"} showIcon style={{ marginBottom: 16 }}
            message={<span><b>Next: step {next.number} - {next.title}</b></span>}
            description={blocked ? (next.lockedReason || "Finish the earlier steps first.") : next.description}
            action={
              <Space direction="vertical" size={4}>
                {!blocked && <Button size="small" type="primary" onClick={() => { selectedFollowsProgress.current = false; setSelectedKey(next.key); setTab("steps"); }}>Go to step</Button>}
                <Link to="/help/payroll-process">How this works</Link>
              </Space>
            } />
        );
      })()}

      <Tabs activeKey={tab} onChange={setTab} items={[
        {
          key: "steps", label: "Steps",
          children: (
            <Row gutter={16}>
              <Col xs={24} md={8} lg={7}>
                <Card size="small">
                  <Steps direction="vertical" size="small" current={batch.currentStep - 1} items={stepItems}
                    onChange={(i) => { selectedFollowsProgress.current = false; setSelectedKey(batch.steps[i].key); }} />
                </Card>
              </Col>
              <Col xs={24} md={16} lg={17}>
                {step ? (
                  <Card title={<Space>{stepIcon(step.status)}<span>Step {step.number}: {step.title}</span>
                      {step.mandatory ? <Tag color="red">Mandatory</Tag> : <Tag>Optional</Tag>}</Space>}
                    extra={<Tag>{stepStatusText[step.status]}</Tag>}>
                    <Paragraph>{step.description}</Paragraph>
                    {renderStepBody(step)}
                  </Card>
                ) : <Empty />}
              </Col>
            </Row>
          ),
        },
        { key: "members", label: `Employees (${batch.memberCount + batch.heldCount})`,
          children: (
            <>
              <Flex gap={8} wrap="wrap" style={{ marginBottom: 12 }}>
                <Input allowClear prefix={<SearchOutlined />} placeholder="Search employee no. or name" style={{ width: 280 }}
                  value={memberSearch} onChange={(e) => setMemberSearch(e.target.value)} />
                <Select value={memberFilter} onChange={setMemberFilter} style={{ width: 220 }} options={[
                  { value: "ALL", label: "All employees" }, { value: "NOT_FINAL", label: "Attendance not finalized" },
                  { value: "FINAL", label: "Attendance finalized" }, { value: "HELD", label: "Held back" }]} />
                <Text type="secondary" style={{ alignSelf: "center" }}>{visibleMembers.length} of {members.length}</Text>
              </Flex>
              <Table<MemberView> size="middle" rowKey="empNo" columns={memberColumns} dataSource={visibleMembers} scroll={{ x: 800 }}
                pagination={{ pageSize: 25, showSizeChanger: true, pageSizeOptions: [25, 50, 100], hideOnSinglePage: true }} />
            </>
          ) },
        { key: "activity", label: "Activity",
          children: events.length === 0 ? <Empty description="Nothing yet" /> : (
            <Table<BatchEvent> size="small" rowKey={(e) => `${e.at}-${e.action}-${e.stepKey}`} dataSource={events}
              pagination={{ pageSize: 20, hideOnSinglePage: true }}
              columns={[
                { title: "When", key: "at", width: 130, render: (_: any, e) => e.at
                    ? new Date(e.at).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "-" },
                { title: "Who", key: "actor", width: 150, ellipsis: true, render: (_: any, e) => <Tooltip title={e.actor}>{(e.actor || "-").split("@")[0]}</Tooltip> },
                { title: "Step", key: "step", width: 190, ellipsis: true,
                  render: (_: any, e) => e.stepKey ? batch.steps.find((x) => x.key === e.stepKey)?.title || e.stepKey : <Text type="secondary">Batch</Text> },
                { title: "What happened", key: "action", width: 190,
                  render: (_: any, e) => {
                    const t = e.action.replace(/_/g, " ").toLowerCase();
                    const bad = /fail|refus|cancel/.test(t + " " + (e.detail || "").toLowerCase().replace(/0 (failed|refused)/g, ""));
                    return <Tag color={bad ? "orange" : /final|confirm|publish|finish|creat|approve/.test(t) ? "green" : "blue"}>{t.charAt(0).toUpperCase() + t.slice(1)}</Tag>;
                  } },
                { title: "Detail", key: "detail", ellipsis: { showTitle: false },
                  render: (_: any, e) => e.detail ? <Tooltip title={e.detail}>{e.detail}</Tooltip> : <Text type="secondary">-</Text> },
              ]} />
          ) },
      ]} />

      <Modal title={`Hold back ${holdTarget ? (holdTarget as any).empNo : ""} for a later batch?`} open={!!holdTarget}
        onCancel={() => setHoldTarget(null)} okText="Hold back" okButtonProps={{ disabled: !holdReason.trim() }}
        onOk={async () => {
          const t = holdTarget as any;
          setHoldTarget(null);
          await act("hold", () => payrollProcessService.holdBack(id, t.empNo, holdReason.trim()), "Employee held back");
          if (selectedKey === "READINESS") loadReadiness();
        }}>
        <Paragraph type="secondary">They leave this batch and can go into another one this month once the problem is fixed.</Paragraph>
        <Input.TextArea rows={3} placeholder="Why? (required)" value={holdReason} onChange={(e) => setHoldReason(e.target.value)} />
      </Modal>

      <Modal title={reasonModal?.title} open={!!reasonModal} onCancel={() => setReasonModal(null)} okText="Confirm"
        okButtonProps={{ disabled: !reasonText.trim() }}
        onOk={async () => {
          const m = reasonModal!; setReasonModal(null);
          await act("reason", () => m.run(reasonText.trim()));
        }}>
        <Input.TextArea rows={3} placeholder="Reason (required, kept in the audit log)" value={reasonText} onChange={(e) => setReasonText(e.target.value)} />
      </Modal>
    </div>
  );
};

export default PayrollProcessBatch;

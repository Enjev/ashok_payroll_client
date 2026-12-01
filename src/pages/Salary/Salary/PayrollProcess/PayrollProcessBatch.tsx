import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert, Breadcrumb, Button, Card, Col, Descriptions, Empty, Flex, Input, InputNumber, Modal, Popconfirm, Progress, Row, Select, Space,
  Spin, Steps, Table, Tabs, Tag, Timeline, Tooltip, Typography,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  ArrowLeftOutlined, CheckOutlined, DeleteOutlined, ExportOutlined, HomeOutlined, PauseCircleOutlined, PlusOutlined, ReloadOutlined,
  RocketOutlined, SafetyCertificateOutlined, SyncOutlined,
} from "@ant-design/icons";
import { Link, useNavigate, useParams } from "react-router-dom";
import toastService from "../../../../utils/toastService";
import { usePermissions } from "../../../../hooks/usePermission";
import { useAuth } from "../../../../route/AppContext";
import {
  BatchEvent, BatchView, FinalizeResult, MemberView, payrollProcessService, ReadinessEmployee, ReadinessReport,
  StepReview, StepView, VariableOption,
} from "../../../../services/payrollProcess.service";
import { batchStatusTag, runStatusColor, stepIcon, stepStatusText } from "./processUi";

const { Title, Text, Paragraph } = Typography;
const POLL_MS = 4000;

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
  const [readiness, setReadiness] = useState<ReadinessReport | null>(null);
  const [readinessLoading, setReadinessLoading] = useState(false);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [finalizeResult, setFinalizeResult] = useState<FinalizeResult | null>(null);
  const [holdTarget, setHoldTarget] = useState<ReadinessEmployee | MemberView | null>(null);
  const [holdReason, setHoldReason] = useState("");
  const [reasonModal, setReasonModal] = useState<null | { title: string; run: (reason: string) => Promise<any> }>(null);
  const [reasonText, setReasonText] = useState("");
  const [tab, setTab] = useState("steps");
  const [review, setReview] = useState<StepReview | null>(null);
  const [reviewLoading, setReviewLoading] = useState(false);
  const canEditItems = hasPermission("ALLOWANCE_DEDUCTION:CREATE");
  const canRemoveItems = hasPermission("ALLOWANCE_DEDUCTION:DELETE");
  const [addFor, setAddFor] = useState<string | null>(null);
  const [variables, setVariables] = useState<VariableOption[]>([]);
  const [addVar, setAddVar] = useState<number | null>(null);
  const [addAmount, setAddAmount] = useState<number | null>(null);
  const [addEmps, setAddEmps] = useState<string[]>([]);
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
  const REVIEW_STEPS = ["OVERTIME", "INCENTIVES", "ALLOWANCE_DEDUCTION", "LOANS_EL", "PREVIEW"];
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

  const openAdd = async (key: string) => {
    setAddFor(key); setAddVar(null); setAddAmount(null); setAddEmps([]); setVariables([]);
    try { setVariables((await payrollProcessService.getStepVariables(id, key)).data || []); }
    catch (e: any) { toastService.error(String(e)); }
  };
  const submitAdd = async () => {
    if (!addFor || !addVar || !addAmount || addAmount <= 0 || addEmps.length === 0) {
      toastService.error("Choose the item, an amount above 0 and at least one employee"); return;
    }
    const r = await act("add-item", () => payrollProcessService.addStepItems(id, addFor, { variableId: addVar, amount: addAmount, empNos: addEmps }), "Added");
    if (r) { setAddFor(null); loadReview(addFor); }
  };

  const step = useMemo(() => batch?.steps.find((s) => s.key === selectedKey) || null, [batch, selectedKey]);
  const frozen = !!batch && batch.status !== "OPEN";

  const openAfterConfirm = (path?: string | null) => { if (path) window.open(path, "_blank", "noopener"); };

  // ── step bodies ──────────────────────────────────────────────────────────

  const progressBar = (s: StepView) => s.total > 0 && (
    <div style={{ marginBottom: 12 }}>
      <Progress percent={Math.round((s.done / s.total) * 100)} status={s.status === "DONE" ? "success" : "active"} />
      <Text type="secondary">{s.done} of {s.total} employee(s)</Text>
    </div>
  );

  const readinessColumns: ColumnsType<ReadinessEmployee> = [
    { title: "Employee", key: "emp", render: (_: any, r) => <><b>{r.empNo}</b> <Text type="secondary">{r.empName}</Text></> },
    {
      title: "Problems", key: "issues",
      render: (_: any, r) => (
        <Space direction="vertical" size={2}>
          {r.issues.map((i, k) => (
            <Space key={k} size={6} wrap>
              <Tag color={i.severity === "BLOCKER" ? "red" : "gold"}>{i.area}</Tag>
              <span>{i.message}</span>
              {i.fixPath && <a href={i.fixPath} target="_blank" rel="noopener noreferrer">Fix <ExportOutlined /></a>}
            </Space>
          ))}
        </Space>
      ),
    },
    {
      title: "", key: "act", width: 130,
      render: (_: any, r) => canAct && !frozen && (
        <Button size="small" icon={<PauseCircleOutlined />} onClick={() => { setHoldTarget(r); setHoldReason(""); }}>Hold back</Button>
      ),
    },
  ];

  const renderReadiness = (s: StepView) => (
    <>
      <Flex justify="space-between" align="center" style={{ marginBottom: 12 }}>
        <Text type="secondary">Everything that would stop this batch later, found now.</Text>
        <Button icon={<ReloadOutlined />} onClick={loadReadiness} loading={readinessLoading}>Re-check</Button>
      </Flex>
      {frozen ? (
        <Alert type="success" showIcon message="This batch has already passed the readiness check." />
      ) : readiness ? (
        readiness.blockerCount === 0 ? (
          <Alert type="success" showIcon message={`All ${readiness.memberCount} employee(s) are clear.`}
            description={readiness.warningCount ? `${readiness.warningCount} warning(s) only.` : undefined} />
        ) : (
          <>
            <Alert type="error" showIcon style={{ marginBottom: 12 }}
              message={`${readiness.blockedEmployees} of ${readiness.memberCount} employee(s) have problems that must be fixed or held back`}
              description={<Space wrap>{Object.entries(readiness.blockersByArea).map(([a, n]) => <Tag key={a} color="red">{a}: {n}</Tag>)}</Space>} />
            <Table<ReadinessEmployee> size="small" rowKey="empNo" columns={readinessColumns}
              dataSource={readiness.employees} pagination={{ pageSize: 20, hideOnSinglePage: true }} />
          </>
        )
      ) : <Spin />}
      {s.status === "DONE" && !frozen && <Alert style={{ marginTop: 12 }} type="success" showIcon message="Step 1 is complete. Continue with attendance sync." />}
    </>
  );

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

  const renderFinalize = (s: StepView) => (
    <>
      {progressBar(s)}
      {s.message && <Alert type="warning" showIcon style={{ marginBottom: 12 }} message={s.message} />}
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
      {!canFinalize && <Paragraph type="secondary" style={{ marginTop: 8 }}>You need the monthly-summary update permission to finalize.</Paragraph>}
      {finalizeResult && finalizeResult.failed.length > 0 && (
        <Alert type="error" showIcon style={{ marginTop: 12 }}
          message={`${finalizeResult.failed.length} employee(s) could not be finalized`}
          description={<ul style={{ margin: 0, paddingLeft: 18 }}>{finalizeResult.failed.map((f) => <li key={f.empNo}><b>{f.empNo}</b>: {f.reason}</li>)}</ul>} />
      )}
    </>
  );

  const renderManual = (s: StepView) => {
    const editable = canAct && !frozen && s.status !== "LOCKED" && s.status !== "DONE" && s.status !== "NOT_APPLICABLE";
    return (
    <>
      {s.message && <Alert type="info" showIcon style={{ marginBottom: 12 }} message={s.message} />}
      {s.status === "DONE" || s.status === "NOT_APPLICABLE" ? (
        <Alert type={s.status === "DONE" ? "success" : "info"} showIcon style={{ marginBottom: 12 }}
          message={`${s.status === "DONE" ? "Confirmed" : "Marked not applicable"} by ${s.completedBy || "-"}`}
          description={s.remark || undefined} />
      ) : null}
      {REVIEW_STEPS.includes(s.key) && (
        <div style={{ marginBottom: 16 }}>
          <Flex justify="space-between" align="center" style={{ marginBottom: 8 }}>
            <Text type="secondary">{review ? review.summary : "Loading what is in this step..."}</Text>
            <Button size="small" icon={<ReloadOutlined />} loading={reviewLoading} onClick={() => loadReview(s.key)}>Refresh</Button>
          </Flex>
          {review && review.items ? (
            review.items.length > 0 ? (
              <Table size="small" rowKey={(r) => `${r.assignId}-${r.empNo}`} pagination={{ pageSize: 10, hideOnSinglePage: true }} dataSource={review.items}
                columns={[
                  { title: "Employee", key: "e", render: (_: any, r: any) => <><b>{r.empNo}</b> <Text type="secondary">{r.empName}</Text></> },
                  { title: "Item", dataIndex: "name", key: "name" },
                  { title: "Amount", dataIndex: "amount", key: "amount", align: "right" as const, render: (v: any) => Number(v).toLocaleString("en-IN", { maximumFractionDigits: 2 }) },
                  {
                    title: "", key: "x", width: 110,
                    render: (_: any, r: any) => r.recurring ? <Tag>Recurring</Tag> : (editable && canRemoveItems && (
                      <Popconfirm title="Remove this line?" okText="Remove" onConfirm={async () => {
                        const res = await act("rm-item", () => payrollProcessService.removeStepItem(id, s.key, r.assignId, r.empNo), "Removed");
                        if (res) loadReview(s.key);
                      }}><Button size="small" danger icon={<DeleteOutlined />}>Remove</Button></Popconfirm>
                    )),
                  },
                ]} />
            ) : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Nothing recorded for this batch this month" />
          ) : review && review.rows.length > 0 ? (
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
          {editable && (s.key === "OVERTIME" || s.key === "INCENTIVES" || s.key === "ALLOWANCE_DEDUCTION") && (
            <Space style={{ marginTop: 12 }}>
              {s.key === "OVERTIME" ? (
                <Popconfirm title="Calculate and save overtime for every employee in this batch?"
                  description="It reads attendance and approved overtime requests, and replaces any earlier calculation for these employees this month."
                  okText="Calculate" onConfirm={async () => { const r = await act("ot-calc", () => payrollProcessService.calculateOvertime(id)); if (r) loadReview(s.key); }}>
                  <Button type="primary" icon={<SyncOutlined />} loading={busy === "ot-calc"}>Calculate &amp; save overtime</Button>
                </Popconfirm>
              ) : canEditItems && (
                <Button type="primary" icon={<PlusOutlined />} onClick={() => openAdd(s.key)}>
                  {s.key === "INCENTIVES" ? "Add incentive" : "Add allowance / deduction"}
                </Button>
              )}
            </Space>
          )}
        </div>
      )}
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
  };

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
    </Space>
  );

  const renderDistribute = (s: StepView) => (
    <>
      {progressBar(s)}
      {s.message && <Alert type="info" showIcon style={{ marginBottom: 12 }} message={s.message} />}
      <Space wrap>
        <Button icon={<ExportOutlined />} onClick={() => openAfterConfirm("/salary/payment-distribution")}>Open Payment Distribution</Button>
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
    { title: "Reason held", dataIndex: "holdReason", render: (r: string, m) => r ? `${r} (${m.heldBy || ""})` : "" },
    {
      title: "", key: "act", width: 120,
      render: (_: any, m) => m.state === "IN" && canAct && !frozen
        ? <Button size="small" onClick={() => { setHoldTarget(m); setHoldReason(""); }}>Hold back</Button> : null,
    },
  ];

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
          children: <Table<MemberView> size="small" rowKey="empNo" columns={memberColumns} dataSource={members} pagination={{ pageSize: 25, hideOnSinglePage: true }} /> },
        { key: "activity", label: "Activity",
          children: events.length === 0 ? <Empty description="Nothing yet" /> : (
            <Timeline items={events.map((e) => ({
              children: <div><b>{e.action.replace(/_/g, " ").toLowerCase()}</b>{e.stepKey ? <Text type="secondary"> - {e.stepKey}</Text> : null}
                {e.detail ? <div>{e.detail}</div> : null}
                <Text type="secondary" style={{ fontSize: 12 }}>{e.actor} - {e.at ? new Date(e.at).toLocaleString() : ""}</Text></div>,
            }))} />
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

      <Modal title={addFor === "INCENTIVES" ? "Add incentive" : "Add allowance / deduction"} open={!!addFor}
        onCancel={() => setAddFor(null)} onOk={submitAdd} okText="Add" confirmLoading={busy === "add-item"} destroyOnClose>
        <Space direction="vertical" style={{ width: "100%" }} size={12}>
          <div>
            <div style={{ marginBottom: 4 }}>Item</div>
            <Select style={{ width: "100%" }} showSearch optionFilterProp="label" placeholder="Choose" value={addVar ?? undefined}
              onChange={setAddVar} options={variables.map((v) => ({ value: v.id, label: v.name }))} />
          </div>
          <div>
            <div style={{ marginBottom: 4 }}>Amount (each employee)</div>
            <InputNumber style={{ width: "100%" }} min={0.01} precision={2} value={addAmount} onChange={(v) => setAddAmount(v as number | null)} />
          </div>
          <div>
            <Flex justify="space-between" style={{ marginBottom: 4 }}>
              <span>Employees</span>
              <a onClick={() => setAddEmps(members.filter((m) => m.state === "IN").map((m) => m.empNo))}>All {members.filter((m) => m.state === "IN").length} in this batch</a>
            </Flex>
            <Select mode="multiple" style={{ width: "100%" }} optionFilterProp="label" placeholder="Search by number or name"
              value={addEmps} onChange={setAddEmps} maxTagCount={4}
              options={members.filter((m) => m.state === "IN").map((m) => ({ value: m.empNo, label: `${m.empNo} ${m.empName}` }))} />
          </div>
          <Text type="secondary">Applies to {batch?.payMonth} only. Attendance must already be finalized.</Text>
        </Space>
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

import React, { useCallback, useEffect, useState } from "react";
import { Alert, Button, Card, Input, Modal, Popconfirm, Space, Steps, Table, Tabs, Tag, Typography } from "antd";
import type { ColumnsType } from "antd/es/table";
import dayjs from "dayjs";
import { superAdmin } from "../../../services/api.services";
import toastService from "../../../utils/toastService";
import { usePermissions } from "../../../hooks/usePermission";

const { Text } = Typography;

interface Approval {
  stage: string;
  stageLabel: string;
  decision: string; // SUBMITTED | APPROVED | REJECTED
  decidedBy: string;
  decidedByName?: string;
  decidedAt?: string;
  remarks?: string;
}

interface PromotionRow {
  id: number;
  empNo: string;
  empName?: string;
  effectiveDate: string;
  promotionType: string;
  status: string;
  currentStage?: string | null;
  currentStageLabel?: string | null;
  submittedBy?: string;
  submittedByName?: string;
  approvals?: Approval[];
  canAct?: boolean;
  actionBlockedReason?: string | null;
  oldDesignationName?: string;
  newDesignationName?: string;
  oldDepartmentName?: string;
  newDepartmentName?: string;
  oldDivisionName?: string;
  newDivisionName?: string;
}

const STAGE_PERMISSIONS = [
  "PROMOTION_APPROVAL:APPROVE_HOD",
  "PROMOTION_APPROVAL:APPROVE_GM",
  "PROMOTION_APPROVAL:APPROVE_MD",
];
const CHAIN = ["HOD", "GM", "MD"];

const who = (a?: { decidedBy?: string; decidedByName?: string; submittedBy?: string; submittedByName?: string }) =>
  a ? (a.decidedByName || a.submittedByName || a.decidedBy || a.submittedBy || "-") : "-";

/**
 * Promotion approval chain: the Supervisor's save is Level 1, then HOD -> GM -> MD in order.
 * "Waiting for my approval" lists what stands at or below the caller's level; "All in progress" (HR) shows
 * every promotion still travelling the chain. Approve / Reject are enabled only when the server says
 * the caller may act (right stage, not the creator, and the caller's level (HOD=1, GM=2, MD=3) is at or above the current stage).
 */
const PendingPromotions: React.FC = () => {
  const { hasPermission } = usePermissions();
  const isApprover = STAGE_PERMISSIONS.some((p) => hasPermission(p));
  const isHr = hasPermission("EMPLOYEE:VIEW_ALL");

  const [mine, setMine] = useState<PromotionRow[]>([]);
  const [all, setAll] = useState<PromotionRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [rejecting, setRejecting] = useState<PromotionRow | null>(null);
  const [remarks, setRemarks] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      if (isApprover) {
        const res = await superAdmin.getPendingPromotions();
        setMine(res?.data || []);
      }
      if (isHr) {
        const res = await superAdmin.getInProgressPromotions();
        setAll(res?.data || []);
      }
    } catch (e: any) {
      toastService.error(typeof e === "string" ? e : "Failed to load promotions");
    } finally {
      setLoading(false);
    }
  }, [isApprover, isHr]);

  useEffect(() => {
    load();
  }, [load]);

  const decide = async (row: PromotionRow, action: "approve" | "reject", note?: string) => {
    try {
      const res = await superAdmin.decidePromotion(row.id, action, note, row.currentStage || undefined);
      toastService.success(
        action === "reject"
          ? "Promotion rejected. It will not be applied."
          : res?.message || "Promotion approved."
      );
      setRejecting(null);
      setRemarks("");
      load();
    } catch (e: any) {
      toastService.error(typeof e === "string" ? e : `Could not ${action} the promotion`);
      load(); // the stage may have moved; show the current state
    }
  };

  // The server prefixes the remarks with "Approved on behalf of <stage> by ..." when a higher-level approver signs a lower stage.
  const actingFor = (a: Approval) =>
    a.decision === "APPROVED" && (a.remarks || "").startsWith("Approved on behalf of") ? ` (acting for ${a.stage})` : "";

  const change = (from?: string, to?: string) => (from || to ? `${from || "-"} → ${to || "-"}` : "-");

  const trail = (r: PromotionRow) => {
    const done = (r.approvals || []).filter((a) => a.decision !== "REJECTED");
    return (
      <Space direction="vertical" size={0}>
        <Text type="secondary" style={{ fontSize: 12 }}>
          Created by {r.submittedByName || r.submittedBy || "-"}
        </Text>
        {done
          .filter((a) => a.decision === "APPROVED")
          .map((a) => (
            <Text key={a.stage} style={{ fontSize: 12 }}>
              {a.stage}: {who(a)}{actingFor(a)}
              {a.decidedAt ? ` (${dayjs(a.decidedAt).format("DD MMM HH:mm")})` : ""}
            </Text>
          ))}
      </Space>
    );
  };

  const stageSteps = (r: PromotionRow) => {
    const idx = r.currentStage ? CHAIN.indexOf(r.currentStage) : CHAIN.length;
    return (
      <Steps
        size="small"
        current={idx}
        items={CHAIN.map((s) => {
          const a = (r.approvals || []).find((x) => x.stage === s && x.decision === "APPROVED");
          return {
            title: s,
            description: a ? (
              <Text type="secondary" style={{ fontSize: 11 }}>
                approved by {who(a)}{actingFor(a)}
              </Text>
            ) : undefined,
          };
        })}
        style={{ minWidth: 190 }}
      />
    );
  };

  const baseColumns: ColumnsType<PromotionRow> = [
    {
      title: "Employee",
      key: "emp",
      render: (_, r) => (r.empName ? `${r.empName} (${r.empNo})` : r.empNo),
    },
    {
      title: "Effective from",
      dataIndex: "effectiveDate",
      key: "effectiveDate",
      render: (v: string) => (v ? dayjs(v).format("DD MMM YYYY") : "-"),
    },
    { title: "Designation", key: "designation", render: (_, r) => change(r.oldDesignationName, r.newDesignationName) },
    { title: "Department", key: "department", render: (_, r) => change(r.oldDepartmentName, r.newDepartmentName) },
    { title: "Division", key: "division", render: (_, r) => change(r.oldDivisionName, r.newDivisionName) },
    {
      title: "Waiting for",
      key: "stage",
      render: (_, r) => (
        <Space direction="vertical" size={4}>
          <Tag color="orange">{r.currentStageLabel || r.status}</Tag>
          {stageSteps(r)}
        </Space>
      ),
    },
    { title: "Approved so far", key: "trail", render: (_, r) => trail(r) },
  ];

  const actionColumn: ColumnsType<PromotionRow>[number] = {
    title: "Action",
    key: "action",
    render: (_, r) => {
      const disabled = !r.canAct;
      return (
        <Space direction="vertical" size={4}>
          <Space>
            <Popconfirm
              title={`Approve as ${r.currentStage}?`}
              description={
                r.currentStage === "MD"
                  ? `This is the final approval. The promotion will apply on ${dayjs(r.effectiveDate).format("DD MMM YYYY")}${
                      dayjs(r.effectiveDate).isAfter(dayjs(), "day") ? "." : " (today or earlier, so immediately)."
                    }`
                  : "It will then move to the next approver."
              }
              disabled={disabled}
              onConfirm={() => decide(r, "approve")}
            >
              <Button type="primary" size="small" disabled={disabled}>Approve</Button>
            </Popconfirm>
            <Button danger size="small" disabled={disabled} onClick={() => setRejecting(r)}>Reject</Button>
          </Space>
          {disabled && r.actionBlockedReason && (
            <Text type="secondary" style={{ fontSize: 12, maxWidth: 260 }}>{r.actionBlockedReason}</Text>
          )}
        </Space>
      );
    },
  };

  const table = (rows: PromotionRow[], withAction: boolean, empty: string) => (
    <Table<PromotionRow>
      rowKey="id"
      size="small"
      loading={loading}
      columns={withAction ? [...baseColumns, actionColumn] : baseColumns}
      dataSource={rows}
      pagination={false}
      scroll={{ x: "max-content" }}
      locale={{ emptyText: empty }}
    />
  );

  if (!isApprover && !isHr) return null;

  const items = [
    ...(isApprover
      ? [{
          key: "mine",
          label: `Waiting for my approval (${mine.length})`,
          children: table(mine, true, "No promotions are waiting for your approval"),
        }]
      : []),
    ...(isHr
      ? [{
          key: "all",
          label: `All in progress (${all.length})`,
          children: table(all, isApprover, "No promotions are in the approval chain"),
        }]
      : []),
  ];

  return (
    <Card
      title="Promotion approvals"
      extra={<Button size="small" onClick={load}>Refresh</Button>}
      style={{ marginTop: 16 }}
    >
      <Alert
        type="info"
        showIcon
        style={{ marginBottom: 12 }}
        message="Approval order: Supervisor (creates) → HOD → GM → MD"
        description="Each stage must be signed in order. An MD can approve any stage, a GM the HOD and GM stages, a HOD only the HOD stage (the same person may sign consecutive stages they are entitled to). The creator cannot approve. A rejection at any stage ends the promotion. After the MD approves, it is applied on its effective date."
      />
      <Tabs items={items} />
      <Modal
        title="Reject promotion"
        open={!!rejecting}
        onCancel={() => { setRejecting(null); setRemarks(""); }}
        onOk={() => rejecting && decide(rejecting, "reject", remarks)}
        okText="Reject"
        okButtonProps={{ danger: true, disabled: !remarks.trim() }}
      >
        <Text type="secondary">Reason (required, kept in the promotion record)</Text>
        <Input.TextArea rows={3} value={remarks} onChange={(e) => setRemarks(e.target.value)} maxLength={500} style={{ marginTop: 8 }} />
      </Modal>
    </Card>
  );
};

export default PendingPromotions;

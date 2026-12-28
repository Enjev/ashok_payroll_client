import React, { useCallback, useEffect, useState } from "react";
import { Alert, Button, Popconfirm, Space, Table, Tag, Typography, message } from "antd";
import { ReloadOutlined } from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import { deviceService } from "../../services/api.services";
import { usePermissions } from "../../hooks/usePermission";

interface UnreadableLine {
  lineId: number;
  deviceId: number;
  deviceName: string;
  rawLine: string;
  receivedAt: string;
}

interface HeldPunch {
  inboxId: number;
  deviceId: number;
  deviceName: string;
  pin: string;
  punchTime: string;
  deviceTime: string;
  statusCode?: string;
  processingStatus: string;
  message?: string;
  receivedAt: string;
}

/**
 * Punches a machine sent that the payroll side refused (a locked month, an inactive employee) or
 * failed on repeatedly. They stay stored; after the cause is fixed, "Try again" puts one back in the queue.
 */
const HeldPunches: React.FC<{ onChanged?: () => void }> = ({ onChanged }) => {
  const { hasPermission } = usePermissions();
  const canUpdate = hasPermission("ATTENDANCE_DEVICE:UPDATE");
  const [rows, setRows] = useState<HeldPunch[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [retryingFailed, setRetryingFailed] = useState(false);
  const [lines, setLines] = useState<UnreadableLine[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await deviceService.getPunchesNeedingReview(200);
      setRows(r?.data || []);
      const u = await deviceService.getUnreadableLines(100);
      setLines(u?.data || []);
    } catch (e: any) {
      message.error(typeof e === "string" ? e : "Could not load held punches");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const retry = async (id: number) => {
    setBusyId(id);
    try {
      await deviceService.retryHeldPunch(id);
      message.success("Punch queued again");
      await load();
      onChanged?.();
    } catch (e: any) {
      message.error(typeof e === "string" ? e : "Could not retry the punch");
    } finally {
      setBusyId(null);
    }
  };

  const retryFailed = async () => {
    setRetryingFailed(true);
    try {
      const r = await deviceService.retryFailedPunches();
      message.success(`${r?.data ?? 0} failed punches queued again`);
      await load();
      onChanged?.();
    } catch (e: any) {
      message.error(typeof e === "string" ? e : "Could not retry the punches");
    } finally {
      setRetryingFailed(false);
    }
  };

  const dismiss = async (id: number) => {
    setBusyId(id);
    try {
      await deviceService.dismissUnreadableLine(id);
      await load();
      onChanged?.();
    } catch (e: any) {
      message.error(typeof e === "string" ? e : "Could not mark the line as looked at");
    } finally {
      setBusyId(null);
    }
  };

  const lineColumns: ColumnsType<UnreadableLine> = [
    { title: "Machine", dataIndex: "deviceName", width: 200 },
    { title: "Received", dataIndex: "receivedAt", width: 190, render: (v) => (v ? String(v).replace("T", " ").slice(0, 19) : "") },
    { title: "Line as the machine sent it", dataIndex: "rawLine", render: (v) => <Typography.Text code>{v}</Typography.Text> },
    {
      title: "",
      key: "action",
      width: 150,
      render: (_, r) =>
        canUpdate ? (
          <Button size="small" loading={busyId === r.lineId} onClick={() => dismiss(r.lineId)}>Mark as looked at</Button>
        ) : null,
    },
  ];

  const columns: ColumnsType<HeldPunch> = [
    { title: "Employee no.", dataIndex: "pin", width: 120 },
    { title: "Machine", dataIndex: "deviceName" },
    { title: "Punch time", dataIndex: "punchTime", render: (v) => (v ? String(v).replace("T", " ") : "") },
    {
      title: "State",
      dataIndex: "processingStatus",
      width: 100,
      render: (v) => <Tag color={v === "ERROR" ? "red" : "orange"}>{v === "ERROR" ? "Failed" : "Held"}</Tag>,
    },
    { title: "Why", dataIndex: "message", render: (v) => v || "-" },
    {
      title: "",
      key: "action",
      width: 120,
      render: (_, r) =>
        canUpdate ? (
          <Popconfirm
            title="Put this punch back in the queue?"
            description="It will be tried again against attendance."
            onConfirm={() => retry(r.inboxId)}
          >
            <Button size="small" loading={busyId === r.inboxId}>Try again</Button>
          </Popconfirm>
        ) : null,
    },
  ];

  return (
    <div>
      <Alert
        type="info"
        showIcon
        style={{ marginBottom: 12 }}
        message="These punches are safe. They are stored, but could not be added to attendance."
        description="Fix the cause first (for example, reopen the locked month or reactivate the employee), then press Try again. Punches marked Failed hit a system problem: they were already retried for about three hours, so give support the reference shown."
      />
      <div style={{ marginBottom: 8, textAlign: "right" }}>
        <Space>
          {canUpdate && rows.some((r) => r.processingStatus === "ERROR") && (
            <Popconfirm
              title="Try every failed punch again?"
              description="Do this once the system problem is fixed. Held punches are not affected."
              onConfirm={retryFailed}
            >
              <Button loading={retryingFailed}>Try all failed again</Button>
            </Popconfirm>
          )}
          <Button icon={<ReloadOutlined />} onClick={load}>Refresh</Button>
        </Space>
      </div>
      <Table
        rowKey="inboxId"
        size="small"
        loading={loading}
        columns={columns}
        dataSource={rows}
        pagination={{ pageSize: 20, hideOnSinglePage: true }}
        locale={{ emptyText: <Typography.Text type="secondary">No held punches</Typography.Text> }}
      />
      {lines.length > 0 && (
        <div style={{ marginTop: 24 }}>
          <Alert
            type="warning"
            showIcon
            style={{ marginBottom: 12 }}
            message="Lines the server could not read"
            description="A machine sent these but they are not in a punch format we understand. They are kept exactly as received. If they are real punches, send them to the developer so the format can be supported."
          />
          <Table rowKey="lineId" size="small" columns={lineColumns} dataSource={lines}
                 pagination={{ pageSize: 20, hideOnSinglePage: true }} />
        </div>
      )}
    </div>
  );
};

export default HeldPunches;

import React, { useCallback, useEffect, useState } from "react";
import { Alert, Button, Popconfirm, Table, Tag, Typography, message } from "antd";
import { ReloadOutlined } from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import { deviceService } from "../../services/api.services";
import { usePermissions } from "../../hooks/usePermission";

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

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await deviceService.getPunchesNeedingReview(200);
      setRows(r?.data || []);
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
        description="Fix the cause first (for example, reopen the locked month or reactivate the employee), then press Try again."
      />
      <div style={{ marginBottom: 8, textAlign: "right" }}>
        <Button icon={<ReloadOutlined />} onClick={load}>Refresh</Button>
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
    </div>
  );
};

export default HeldPunches;

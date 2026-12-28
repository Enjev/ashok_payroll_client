import React, { useCallback, useEffect, useState } from "react";
import {
  Drawer,
  Descriptions,
  Tag,
  Tabs,
  Table,
  Button,
  Space,
  Switch,
  Statistic,
  Row,
  Col,
  Alert,
  Select,
  Typography,
  Popconfirm,
  Input,
  Modal,
  DatePicker,
} from "antd";
import dayjs, { Dayjs } from "dayjs";
import { ControlOutlined, ReloadOutlined } from "@ant-design/icons";
import { useLocation, useNavigate } from "react-router-dom";
import { deviceService } from "../../../services/api.services";
import toastService from "../../../utils/toastService";
import { getErrorMessage } from "../../../utils/errorMessage";

const { Text } = Typography;

interface Props {
  deviceId: number | null;
  canUpdate: boolean;
  canApprove: boolean;
  onClose: () => void;
  onChanged: () => void;
}

const fmt = (v?: string | null) => (v ? new Date(v).toLocaleString() : "-");

export const STATE_TAG: Record<string, { color: string; text: string }> = {
  ONLINE: { color: "success", text: "Online" },
  OFFLINE: { color: "error", text: "Offline" },
  NEVER_CONNECTED: { color: "default", text: "Never connected" },
};

const PUNCH_COLOR: Record<string, string> = {
  PENDING: "processing",
  PROCESSED: "success",
  DUPLICATE: "default",
  UNMATCHED: "warning",
  REVIEW: "orange",
  ERROR: "error",
  SKIPPED: "default",
};

const COMMANDS = [
  { value: "SYNC_LOGS", label: "Send me the punches again (last 3 days)" },
  { value: "INFO", label: "Report machine details" },
  { value: "CHECK", label: "Check the connection" },
  { value: "REBOOT", label: "Restart the machine" },
];

const MachineDetailDrawer: React.FC<Props> = ({ deviceId, canUpdate, canApprove, onClose, onChanged }) => {
  const [detail, setDetail] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [punches, setPunches] = useState<any[]>([]);
  const [commands, setCommands] = useState<any[]>([]);
  const [events, setEvents] = useState<any[]>([]);
  const [health, setHealth] = useState<any[]>([]);
  const [command, setCommand] = useState<string>("SYNC_LOGS");
  const [reasonModal, setReasonModal] = useState<null | "suspend" | "archive">(null);
  const [countFromOpen, setCountFromOpen] = useState(false);
  const [countFrom, setCountFrom] = useState<Dayjs | null>(null);
  const [reason, setReason] = useState("");
  const navigate = useNavigate();
  const location = useLocation();

  const load = useCallback(async () => {
    if (deviceId == null) return;
    setLoading(true);
    try {
      const [d, p, c, e, h] = await Promise.all([
        deviceService.getMachineDetail(deviceId),
        deviceService.getMachinePunches(deviceId, undefined, 0, 30),
        deviceService.getMachineCommands(deviceId),
        deviceService.getMachineEvents(deviceId, 0, 30),
        deviceService.getMachineHealth(deviceId, 24),
      ]);
      setDetail(d?.data ?? null);
      setPunches(p?.data?.content ?? []);
      setCommands(c?.data ?? []);
      setEvents(e?.data?.content ?? []);
      setHealth(h?.data ?? []);
    } catch (err: any) {
      toastService.error(getErrorMessage(err, "Failed to load the machine"));
    } finally {
      setLoading(false);
    }
  }, [deviceId]);

  useEffect(() => {
    setDetail(null);
    if (deviceId != null) load();
  }, [deviceId, load]);

  const run = async (fn: () => Promise<any>, ok: string) => {
    try {
      await fn();
      toastService.success(ok);
      await load();
      onChanged();
    } catch (err: any) {
      toastService.error(getErrorMessage(err, "That did not work"));
    }
  };

  const d = detail?.device;
  const state = d?.connectionState ? STATE_TAG[d.connectionState] : undefined;
  const live = d && d.status !== "ARCHIVED";

  const confirmReason = async () => {
    if (!reasonModal || deviceId == null) return;
    const action = reasonModal;
    setReasonModal(null);
    await run(() => deviceService.machineAction(deviceId, action, reason.trim() || undefined),
      action === "suspend" ? "Machine suspended" : "Machine archived");
    setReason("");
  };

  return (
    <Drawer
      title={d ? `${d.deviceName || d.esslSerial}` : "Machine"}
      open={deviceId != null}
      onClose={onClose}
      width={760}
      loading={loading && !d}
      extra={
        <Space>
          {detail?.device && ["APPROVED", "SUSPENDED"].includes(detail.device.status) && (
            <Button
              type="primary"
              icon={<ControlOutlined />}
              onClick={() => navigate(`${location.pathname.replace(/\/$/, "")}/${deviceId}`)}
            >
              Open machine control
            </Button>
          )}
          <Button icon={<ReloadOutlined />} onClick={load}>Refresh</Button>
        </Space>
      }
    >
      {d && (
        <>
          {d.ipChanged && (
            <Alert
              type="warning"
              showIcon
              style={{ marginBottom: 12 }}
              message={`This machine is now contacting us from ${d.lastSeenIp}, not ${d.knownIp}.`}
              description="Punches from the new address are held, not counted. The machine is sent nothing, and people or fingerprints from it are ignored. If you recognise the address, accept it to release the punches, then read the list of people again."
              action={
                canApprove ? (
                  <Button size="small" onClick={() => run(() => deviceService.acceptMachineAddress(d.deviceId, d.lastSeenIp), "New address accepted")}>
                    Accept new address
                  </Button>
                ) : undefined
              }
            />
          )}
          {d.status === "SUSPENDED" && (
            <Alert
              type="info"
              showIcon
              style={{ marginBottom: 12 }}
              message="Suspended: new punches are held and will be processed when the machine is resumed."
            />
          )}
          {d.clockDriftSeconds != null && Math.abs(d.clockDriftSeconds) > 120 && (
            <Alert
              type="warning"
              showIcon
              style={{ marginBottom: 12 }}
              message={`The machine clock is ${Math.abs(d.clockDriftSeconds)} seconds ${d.clockDriftSeconds > 0 ? "behind" : "ahead of"} the server.`}
              description="Fix the time on the machine so punch times are accurate. Punches more than 10 minutes out from the server clock are held for review."
            />
          )}

          <Row gutter={16} style={{ marginBottom: 16 }}>
            <Col span={8}><Statistic title="Punches today" value={detail.punchesToday} /></Col>
            <Col span={8}><Statistic title="Waiting to process" value={detail.punchesWaiting} /></Col>
            <Col span={8}><Statistic title="Need review" value={detail.punchesNeedingReview} valueStyle={detail.punchesNeedingReview ? { color: "#d46b08" } : undefined} /></Col>
          </Row>

          <Descriptions size="small" bordered column={2} style={{ marginBottom: 16 }}>
            <Descriptions.Item label="Status">
              <Tag>{d.status}</Tag> {state && <Tag color={state.color}>{state.text}</Tag>}
            </Descriptions.Item>
            <Descriptions.Item label="Serial"><Text code>{d.esslSerial}</Text></Descriptions.Item>
            <Descriptions.Item label="Branch">{d.branchName || "-"}</Descriptions.Item>
            <Descriptions.Item label="Direction">{d.deviceType === "IN" ? "In only" : d.deviceType === "OUT" ? "Out only" : "In and out"}</Descriptions.Item>
            <Descriptions.Item label="Model">{d.model || "-"}</Descriptions.Item>
            <Descriptions.Item label="Firmware">{d.firmware || "-"}</Descriptions.Item>
            <Descriptions.Item label="Last contact">{fmt(d.lastSeenAt)}</Descriptions.Item>
            <Descriptions.Item label="Last punch">{fmt(d.lastPunchAt)}</Descriptions.Item>
            <Descriptions.Item label="Address">{d.lastSeenIp || "-"}</Descriptions.Item>
            <Descriptions.Item label="Time zone">{d.deviceTimezone || "-"}</Descriptions.Item>
            <Descriptions.Item label="Users on machine">{d.userCount ?? "-"}</Descriptions.Item>
            <Descriptions.Item label="Records on machine">{d.logCount ?? "-"}</Descriptions.Item>
            <Descriptions.Item label="Approved by">{d.approvedBy ? `${d.approvedBy} on ${fmt(d.approvedAt)}` : "-"}</Descriptions.Item>
            <Descriptions.Item label="Note">{d.statusReason || "-"}</Descriptions.Item>
          </Descriptions>

          {(d.status === "APPROVED" || d.status === "SUSPENDED") && (
            <div style={{ marginBottom: 16 }}>
              <Space align="center">
                <Switch
                  checked={Boolean(d.pushProcessingEnabled)}
                  disabled={!canApprove}
                  onChange={(on) => {
                    if (on) {
                      setCountFrom(d.pushCountFrom ? dayjs(d.pushCountFrom) : null);
                      setCountFromOpen(true);
                    } else {
                      run(() => deviceService.setMachineProcessing(d.deviceId, false),
                        "Punches are being received but not counted");
                    }
                  }}
                />
                <Text strong>Count this machine's punches in attendance</Text>
                {d.pushProcessingEnabled && d.pushCountFrom && (
                  <Tag color="blue">from {d.pushCountFrom}</Tag>
                )}
                {d.pushProcessingEnabled && canApprove && (
                  <Button
                    size="small"
                    type="link"
                    onClick={() => {
                      setCountFrom(d.pushCountFrom ? dayjs(d.pushCountFrom) : null);
                      setCountFromOpen(true);
                    }}
                  >
                    Change date
                  </Button>
                )}
              </Space>
              <div><Text type="secondary">
                Off means punches are stored but attendance still comes from the old sync. Turn on once you have checked the punches match the old sync.
              </Text></div>
            </div>
          )}

          <Space wrap style={{ marginBottom: 16 }}>
            {canApprove && d.status === "APPROVED" && (
              <Button onClick={() => { setReason(""); setReasonModal("suspend"); }}>Suspend</Button>
            )}
            {canApprove && d.status === "SUSPENDED" && (
              <Button type="primary" onClick={() => run(() => deviceService.machineAction(d.deviceId, "resume"), "Machine resumed")}>Resume</Button>
            )}
            {canApprove && live && d.status !== "DISCOVERED" && (
              <Button danger onClick={() => { setReason(""); setReasonModal("archive"); }}>Archive</Button>
            )}
            {canApprove && d.status === "ARCHIVED" && (
              <Button onClick={() => run(() => deviceService.machineAction(d.deviceId, "restore"), "Machine restored")}>Restore</Button>
            )}
          </Space>

          <Tabs
            items={[
              {
                key: "punches",
                label: "Recent punches",
                children: (
                  <Table
                    size="small"
                    rowKey="inboxId"
                    dataSource={punches}
                    pagination={false}
                    columns={[
                      { title: "Machine ID", dataIndex: "pin", width: 90 },
                      { title: "Punch time", dataIndex: "punchTime", render: fmt },
                      { title: "Result", dataIndex: "processingStatus", render: (s: string) => <Tag color={PUNCH_COLOR[s]}>{s}</Tag> },
                      { title: "Detail", dataIndex: "message", ellipsis: true },
                    ]}
                  />
                ),
              },
              {
                key: "commands",
                label: "Commands",
                children: (
                  <>
                    {canUpdate && d.status === "APPROVED" && (
                      <Space style={{ marginBottom: 12 }}>
                        <Select value={command} onChange={setCommand} options={COMMANDS} style={{ width: 320 }} />
                        <Popconfirm
                          title={command === "REBOOT" ? "Restart this machine?" : "Send this to the machine?"}
                          disabled={command !== "REBOOT"}
                          onConfirm={() => run(() => deviceService.queueMachineCommand(d.deviceId, { commandType: command }), "Queued. The machine picks it up within a minute.")}
                        >
                          <Button
                            type="primary"
                            onClick={command === "REBOOT" ? undefined : () => run(() => deviceService.queueMachineCommand(d.deviceId, { commandType: command }), "Queued. The machine picks it up within a minute.")}
                          >
                            Send
                          </Button>
                        </Popconfirm>
                      </Space>
                    )}
                    <Table
                      size="small"
                      rowKey="commandId"
                      dataSource={commands}
                      pagination={false}
                      columns={[
                        { title: "Command", dataIndex: "commandType" },
                        { title: "Status", dataIndex: "status", render: (s: string) => <Tag>{s}</Tag> },
                        { title: "Queued", dataIndex: "createdAt", render: fmt },
                        { title: "By", dataIndex: "createdBy" },
                        { title: "Result", dataIndex: "resultText", ellipsis: true },
                      ]}
                    />
                  </>
                ),
              },
              {
                key: "health",
                label: "Contact (24 h)",
                children: (
                  <Table
                    size="small"
                    rowKey={(r: any) => r.receivedAt}
                    dataSource={health}
                    pagination={{ pageSize: 12 }}
                    columns={[
                      { title: "Time", dataIndex: "receivedAt", render: fmt },
                      { title: "Address", dataIndex: "sourceIp" },
                      { title: "Clock difference (s)", dataIndex: "driftSeconds" },
                    ]}
                  />
                ),
              },
              {
                key: "events",
                label: "History",
                children: (
                  <Table
                    size="small"
                    rowKey="logId"
                    dataSource={events}
                    pagination={{ pageSize: 10 }}
                    columns={[
                      { title: "When", dataIndex: "createdDateTime", render: fmt, width: 180 },
                      { title: "Event", dataIndex: "eventType", width: 200 },
                      { title: "Detail", dataIndex: "eventData", ellipsis: true },
                    ]}
                  />
                ),
              },
            ]}
          />
        </>
      )}

      <Modal
        title={d?.pushProcessingEnabled ? "Change the count-from date" : "Start counting this machine's punches"}
        open={countFromOpen}
        okText={d?.pushProcessingEnabled ? "Change date" : "Turn on"}
        okButtonProps={{ disabled: !countFrom }}
        onCancel={() => setCountFromOpen(false)}
        onOk={async () => {
          if (!countFrom || !d) return;
          setCountFromOpen(false);
          await run(
            () => deviceService.setMachineProcessing(d.deviceId, true, countFrom.format("YYYY-MM-DD")),
            "Punches from this machine now count in attendance"
          );
        }}
      >
        <p>
          Only punches on or after this date become attendance. Older punches stay stored but are not
          counted. If you choose an earlier date than before, the stored punches from that date on are
          counted too, so check for days already corrected by hand.
        </p>
        <DatePicker
          value={countFrom}
          onChange={(v) => setCountFrom(v)}
          format="DD-MM-YYYY"
          disabledDate={(c) => c.isAfter(dayjs().add(1, "day"))}
          style={{ width: "100%" }}
        />
      </Modal>

      <Modal
        title={reasonModal === "suspend" ? "Suspend machine" : "Archive machine"}
        open={reasonModal != null}
        onCancel={() => setReasonModal(null)}
        onOk={confirmReason}
        okText={reasonModal === "suspend" ? "Suspend" : "Archive"}
        okButtonProps={{ danger: reasonModal === "archive" }}
      >
        <p>
          {reasonModal === "suspend"
            ? "New punches will be held and processed when you resume. Existing records stay."
            : "The machine stops being accepted. Its records and history stay, and you can restore it later."}
        </p>
        <Input.TextArea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason (optional)" />
      </Modal>
    </Drawer>
  );
};

export default MachineDetailDrawer;

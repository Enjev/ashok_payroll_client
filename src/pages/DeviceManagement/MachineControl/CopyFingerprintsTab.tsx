import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Button,
  Card,
  Checkbox,
  Col,
  Empty,
  Input,
  Modal,
  Row,
  Segmented,
  Select,
  Space,
  Table,
  Tag,
  Typography,
} from "antd";
import { ArrowRightOutlined, CloudSyncOutlined, CopyOutlined, SearchOutlined } from "@ant-design/icons";
import { deviceService } from "../../../services/api.services";
import { getErrorMessage } from "../../../utils/errorMessage";
import toastService from "../../../utils/toastService";
import { STATE_TAG } from "../Dialog/MachineDetailDrawer";
import PendingTag from "./PendingTag";
import { filterPeople, MachinePeople, MachinePerson } from "./controlLogic";

const { Text, Title } = Typography;

interface Props {
  device: any;
  people: MachinePeople | null;
  canChange: boolean;
  act: (fn: () => Promise<any>, ok: string) => Promise<boolean>;
}

type Show = "WITH" | "WITHOUT" | "ALL";

/**
 * Copy people's fingerprints from one machine to others, in three steps: where from, who, where to.
 * The fingerprints themselves never come to the browser; only how many are kept per person.
 */
const CopyFingerprintsTab: React.FC<Props> = ({ device, people, canChange, act }) => {
  const [machines, setMachines] = useState<any[]>([]);
  const [sourceId, setSourceId] = useState<number>(device.deviceId);
  const [sourcePeople, setSourcePeople] = useState<MachinePeople | null>(people);
  const [loadingSource, setLoadingSource] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [targets, setTargets] = useState<number[]>([]);
  const [search, setSearch] = useState("");
  const [show, setShow] = useState<Show>("WITH");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [result, setResult] = useState<any>(null);

  useEffect(() => {
    deviceService
      .getMachines({ kind: "ESSL", page: 0, size: 200 })
      .then((res: any) => {
        const list = (res?.data?.content ?? []).filter(
          (m: any) => m.status === "APPROVED" || m.status === "SUSPENDED"
        );
        setMachines(list);
      })
      .catch((err: any) => toastService.error(getErrorMessage(err, "Could not load the machines")));
  }, []);

  const loadSource = useCallback(async (id: number) => {
    if (id === device.deviceId) {
      setSourcePeople(people);
      return;
    }
    setLoadingSource(true);
    try {
      const res = await deviceService.getMachinePeople(id);
      setSourcePeople(res?.data ?? null);
    } catch (err: any) {
      toastService.error(getErrorMessage(err, "Could not load that machine's people"));
    } finally {
      setLoadingSource(false);
    }
  }, [device.deviceId, people]);

  // The page refreshes this machine's people while it waits; keep the source list in step with it.
  useEffect(() => {
    loadSource(sourceId);
  }, [sourceId, loadSource]);

  // Another machine's answers are not covered by the page's own refresh: check them here while waiting.
  const sourceWaiting = sourceId !== device.deviceId
    && (!!sourcePeople?.readPending || (sourcePeople?.users ?? []).some((u) => !!u.pending));
  useEffect(() => {
    if (!sourceWaiting) return;
    const t = setInterval(() => loadSource(sourceId), 5000);
    return () => clearInterval(t);
  }, [sourceWaiting, sourceId, loadSource]);

  const source = machines.find((m) => m.deviceId === sourceId) ?? (sourceId === device.deviceId ? device : null);
  const rows = useMemo(() => sourcePeople?.users ?? [], [sourcePeople]);
  const byPin = useMemo(() => new Map(rows.map((r) => [r.pin, r])), [rows]);
  const shown = useMemo(() => {
    const list = filterPeople(rows, "ALL", search);
    if (show === "WITH") return list.filter((r) => r.fingerprints > 0);
    if (show === "WITHOUT") return list.filter((r) => r.fingerprints === 0);
    return list;
  }, [rows, search, show]);
  const withCount = rows.filter((r) => r.fingerprints > 0).length;

  const chosen = selected.map((p) => byPin.get(p)).filter(Boolean) as MachinePerson[];
  const ready = chosen.filter((r) => r.fingerprints > 0);
  const notRead = chosen.filter((r) => r.fingerprints === 0);
  const fingers = ready.reduce((n, r) => n + r.fingerprints, 0);
  const targetMachines = machines.filter((m) => targets.includes(m.deviceId));
  const others = machines.filter((m) => m.deviceId !== sourceId);

  const changeSource = (id: number) => {
    setSourceId(id);
    setSelected([]);
    setTargets((t) => t.filter((x) => x !== id));
    setResult(null);
  };

  const readMissing = async () => {
    const pins = notRead.map((r) => r.pin);
    await act(
      () => deviceService.readMachineFingerprints(sourceId, pins),
      `Asked ${source?.deviceName ?? "the machine"} for the fingerprints of ${pins.length} ${pins.length === 1 ? "person" : "people"}.`
    );
    await loadSource(sourceId);
  };

  const copy = async () => {
    setConfirmOpen(false);
    try {
      const res = await deviceService.copyMachineFingerprints({
        fromDeviceId: sourceId,
        toDeviceIds: targets,
        empNos: ready.map((r) => r.pin),
      });
      setResult(res?.data ?? null);
      toastService.success("Copying has started. Follow it in Command history.");
      setSelected([]);
    } catch (err: any) {
      toastService.error(getErrorMessage(err, "Could not copy the fingerprints"));
    }
  };

  const step = (n: number, title: string, done: boolean) => (
    <Space>
      <Tag color={done ? "success" : "blue"} style={{ borderRadius: 12, minWidth: 24, textAlign: "center" }}>{n}</Tag>
      <Title level={5} style={{ margin: 0 }}>{title}</Title>
    </Space>
  );

  return (
    <>
      <Alert
        type="info"
        showIcon
        style={{ marginBottom: 16 }}
        message="Enrol a person once, then copy their fingerprints to every machine they use."
        description="Copying works between machines that read fingerprints the same way (same model and firmware family). After copying, ask one person to punch on the new machine to confirm it worked."
      />

      {result && (
        <Alert
          type="success"
          showIcon
          closable
          onClose={() => setResult(null)}
          style={{ marginBottom: 16 }}
          message={`Copying ${result.fingerprintsQueued} fingerprint${result.fingerprintsQueued === 1 ? "" : "s"} of ${result.people} ${result.people === 1 ? "person" : "people"} to ${result.machines} machine${result.machines === 1 ? "" : "s"}.`}
          description={
            result.withoutFingerprints?.length
              ? `Left out, because no fingerprint has been read for them yet: ${result.withoutFingerprints.join(", ")}.`
              : "Each person is added to the machine first, then their fingers are written. Follow progress in Command history on each machine."
          }
        />
      )}

      <Card size="small" style={{ marginBottom: 12 }} title={step(1, "Copy from", !!source)}>
        <Space wrap>
          <Select
            value={sourceId}
            onChange={changeSource}
            style={{ width: 320 }}
            showSearch
            optionFilterProp="label"
            options={(machines.length ? machines : [device]).map((m: any) => ({
              value: m.deviceId,
              label: `${m.deviceName}${m.deviceNo != null ? ` (No ${m.deviceNo})` : ""}${m.deviceId === device.deviceId ? " - this machine" : ""}`,
            }))}
          />
          <Text type="secondary">
            {loadingSource
              ? "Loading…"
              : `${rows.length} people on it, fingerprints kept for ${withCount}`}
          </Text>
        </Space>
      </Card>

      <Card
        size="small"
        style={{ marginBottom: 12 }}
        title={step(2, "Choose people", ready.length > 0)}
        extra={
          notRead.length > 0 && (
            <Button size="small" icon={<CloudSyncOutlined />} disabled={!canChange} onClick={readMissing}>
              Read fingerprints of {notRead.length} from {source?.deviceName ?? "the machine"}
            </Button>
          )
        }
      >
        {rows.length === 0 ? (
          <Empty
            description={
              sourcePeople?.lastReadAt
                ? "Nobody is on this machine."
                : "This machine's list has not been read yet. Open it in Machine control and press Read list from machine."
            }
          />
        ) : (
          <>
            <Space wrap style={{ marginBottom: 8 }}>
              <Segmented
                value={show}
                onChange={(v) => setShow(v as Show)}
                options={[
                  { label: `Fingerprints kept (${withCount})`, value: "WITH" },
                  { label: `Not read yet (${rows.length - withCount})`, value: "WITHOUT" },
                  { label: `Everyone (${rows.length})`, value: "ALL" },
                ]}
              />
              <Input
                allowClear
                prefix={<SearchOutlined />}
                placeholder="Search ID or name"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{ width: 220 }}
              />
            </Space>
            {show !== "WITH" && (
              <Text type="secondary" style={{ display: "block", marginBottom: 8 }}>
                People whose fingerprints have not been read cannot be copied yet. Select them and press
                "Read fingerprints" above; it takes a few seconds per person.
              </Text>
            )}
            <Table
              size="small"
              rowKey="pin"
              dataSource={shown}
              pagination={{ pageSize: 10, showTotal: (t) => `${t} people` }}
              rowSelection={{
                selectedRowKeys: selected,
                onChange: (keys) => setSelected(keys as string[]),
                preserveSelectedRowKeys: true,
              }}
              columns={[
                { title: "Machine ID", dataIndex: "pin", width: 110 },
                { title: "Name", key: "name", render: (_, r: MachinePerson) => r.employeeName || r.nameOnMachine || "-" },
                { title: "Department", dataIndex: "department", render: (v) => v || "-" },
                {
                  title: "Fingerprints kept",
                  dataIndex: "fingerprints",
                  width: 140,
                  render: (n: number) => (n > 0 ? <Tag color="blue">{n} finger{n > 1 ? "s" : ""}</Tag> : <Tag>Not read yet</Tag>),
                },
                { title: "", dataIndex: "pending", width: 180, render: (p) => <PendingTag pending={p} /> },
              ]}
            />
          </>
        )}
      </Card>

      <Card size="small" style={{ marginBottom: 12 }} title={step(3, "Copy to", targets.length > 0)}>
        {others.length === 0 ? (
          <Text type="secondary">There is no other approved machine to copy to.</Text>
        ) : (
          <Checkbox.Group value={targets} onChange={(v) => setTargets(v as number[])} style={{ width: "100%" }}>
            <Row gutter={[8, 8]}>
              {others.map((m) => {
                const st = m.connectionState ? STATE_TAG[m.connectionState] : undefined;
                return (
                  <Col xs={24} sm={12} md={8} lg={6} key={m.deviceId}>
                    <Checkbox value={m.deviceId}>
                      <Space size={4}>
                        <span>{m.deviceName}{m.deviceNo != null ? ` (No ${m.deviceNo})` : ""}</span>
                        {st && <Tag color={st.color} style={{ marginInlineEnd: 0 }}>{st.text}</Tag>}
                      </Space>
                    </Checkbox>
                  </Col>
                );
              })}
            </Row>
          </Checkbox.Group>
        )}
      </Card>

      <Row justify="space-between" align="middle" gutter={[8, 8]}>
        <Col>
          {ready.length > 0 && targets.length > 0 ? (
            <Text>
              Copy <Text strong>{fingers}</Text> fingerprint{fingers === 1 ? "" : "s"} of <Text strong>{ready.length}</Text>{" "}
              {ready.length === 1 ? "person" : "people"} from <Text strong>{source?.deviceName}</Text>{" "}
              <ArrowRightOutlined /> <Text strong>{targetMachines.map((m) => m.deviceName).join(", ")}</Text>
              {notRead.length > 0 && <Text type="warning"> ({notRead.length} selected without fingerprints are left out)</Text>}
            </Text>
          ) : (
            <Text type="secondary">Choose people with fingerprints kept, and at least one machine to copy to.</Text>
          )}
        </Col>
        <Col>
          <Button
            type="primary"
            size="large"
            icon={<CopyOutlined />}
            disabled={!canChange || ready.length === 0 || targets.length === 0}
            onClick={() => setConfirmOpen(true)}
          >
            Copy fingerprints
          </Button>
        </Col>
      </Row>

      <Modal
        title="Copy fingerprints?"
        open={confirmOpen}
        onCancel={() => setConfirmOpen(false)}
        onOk={copy}
        okText="Copy"
      >
        <p>
          {ready.length} {ready.length === 1 ? "person" : "people"} ({fingers} fingerprint{fingers === 1 ? "" : "s"}) from{" "}
          <b>{source?.deviceName}</b> to <b>{targetMachines.map((m) => m.deviceName).join(", ")}</b>.
        </p>
        <p>
          Anyone not on a target machine is added with their payroll name. Someone already there keeps their card and
          admin level; a finger they already have on that machine is replaced.
        </p>
      </Modal>
    </>
  );
};

export default CopyFingerprintsTab;

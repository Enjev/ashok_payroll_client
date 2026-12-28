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
  Tooltip,
  Typography,
} from "antd";
import {
  ArrowRightOutlined,
  CopyOutlined,
  CreditCardOutlined,
  CrownOutlined,
  KeyOutlined,
  ReloadOutlined,
  SearchOutlined,
} from "@ant-design/icons";
import { deviceService } from "../../../services/api.services";
import { getErrorMessage } from "../../../utils/errorMessage";
import toastService from "../../../utils/toastService";
import { STATE_TAG } from "../Dialog/MachineDetailDrawer";
import PendingTag from "./PendingTag";
import {
  COPY_STATE,
  copiesActive,
  copyContents,
  filterPeople,
  fmtTime,
  MachinePeople,
  MachinePerson,
  PersonCopy,
} from "./controlLogic";

const { Text, Title } = Typography;

interface Props {
  device: any;
  people: MachinePeople | null;
  canChange: boolean;
  /** People chosen on the People tab, to start with. */
  preselect: string[];
}

type Show = "ALL" | "ADMINS" | "WITH";

/**
 * Copy whole people from one machine to others: name, card, password, admin rights and every
 * enrolled finger. The source machine is asked for the fingers first; each copy goes to its target
 * once they have arrived. Passwords and fingerprints never come to the browser.
 */
const CopyPeopleTab: React.FC<Props> = ({ device, people, canChange, preselect }) => {
  const [machines, setMachines] = useState<any[]>([]);
  const [sourceId, setSourceId] = useState<number>(device.deviceId);
  const [sourcePeople, setSourcePeople] = useState<MachinePeople | null>(people);
  const [loadingSource, setLoadingSource] = useState(false);
  const [selected, setSelected] = useState<string[]>(preselect);
  const [targets, setTargets] = useState<number[]>([]);
  const [search, setSearch] = useState("");
  const [show, setShow] = useState<Show>("ALL");
  const [copyAdmin, setCopyAdmin] = useState(true);
  const [readFresh, setReadFresh] = useState(true);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [copies, setCopies] = useState<PersonCopy[]>([]);
  const [loadingCopies, setLoadingCopies] = useState(false);

  useEffect(() => {
    if (preselect.length) {
      setSourceId(device.deviceId);
      setSelected(preselect);
    }
  }, [preselect, device.deviceId]);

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

  useEffect(() => {
    loadSource(sourceId);
  }, [sourceId, loadSource]);

  const loadCopies = useCallback(async (quiet = false) => {
    if (!quiet) setLoadingCopies(true);
    try {
      const res = await deviceService.getMachineCopies(device.deviceId);
      setCopies(res?.data ?? []);
    } catch (err: any) {
      if (!quiet) toastService.error(getErrorMessage(err, "Could not load the copies"));
    } finally {
      if (!quiet) setLoadingCopies(false);
    }
  }, [device.deviceId]);

  useEffect(() => {
    loadCopies();
  }, [loadCopies]);

  // Keep the progress fresh while any copy is on its way.
  const active = copiesActive(copies);
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => loadCopies(true), 5000);
    return () => clearInterval(t);
  }, [active, loadCopies]);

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
    if (show === "ADMINS") return list.filter((r) => r.admin);
    if (show === "WITH") return list.filter((r) => r.fingerprints > 0);
    return list;
  }, [rows, search, show]);
  const adminCount = rows.filter((r) => r.admin).length;
  const withCount = rows.filter((r) => r.fingerprints > 0).length;

  const chosen = selected.map((p) => byPin.get(p)).filter(Boolean) as MachinePerson[];
  const notOnList = selected.filter((p) => !byPin.has(p));
  const chosenAdmins = chosen.filter((r) => r.admin).length;
  const chosenWithFingers = chosen.filter((r) => r.fingerprints > 0).length;
  const targetMachines = machines.filter((m) => targets.includes(m.deviceId));
  const others = machines.filter((m) => m.deviceId !== sourceId);
  const contents = copyContents(chosen, copyAdmin);
  const ready = chosen.length > 0 && targets.length > 0;
  const seconds = chosen.length * 10;

  const changeSource = (id: number) => {
    setSourceId(id);
    setSelected([]);
    setTargets((t) => t.filter((x) => x !== id));
  };

  const copy = async () => {
    setSaving(true);
    try {
      const res = await deviceService.copyMachinePeople({
        fromDeviceId: sourceId,
        toDeviceIds: targets,
        empNos: chosen.map((r) => r.pin),
        copyAdmin,
        readFingerprints: readFresh,
      });
      const r = res?.data ?? {};
      const extra = r.alreadyWaiting ? ` ${r.alreadyWaiting} already waiting were left as they are.` : "";
      toastService.success(
        `Copying ${r.people} ${r.people === 1 ? "person" : "people"} to ${r.machines} machine${r.machines === 1 ? "" : "s"}.${extra}`
      );
      setConfirmOpen(false);
      setSelected([]);
      await Promise.all([loadCopies(true), loadSource(sourceId)]);
    } catch (err: any) {
      toastService.error(getErrorMessage(err, "Could not copy the people"));
    } finally {
      setSaving(false);
    }
  };

  const step = (n: number, title: string, done: boolean) => (
    <Space>
      <Tag color={done ? "success" : "blue"} style={{ borderRadius: 12, minWidth: 24, textAlign: "center" }}>{n}</Tag>
      <Title level={5} style={{ margin: 0 }}>{title}</Title>
    </Space>
  );

  const details = (r: MachinePerson) => (
    <Space size={4} wrap>
      {r.admin && <Tag color="gold" icon={<CrownOutlined />}>Admin</Tag>}
      {r.hasCard && <Tag icon={<CreditCardOutlined />}>Card</Tag>}
      {r.hasPassword && <Tag icon={<KeyOutlined />}>Password</Tag>}
      {r.fingerprints > 0
        ? <Tag color="blue">{r.fingerprints} finger{r.fingerprints > 1 ? "s" : ""} kept</Tag>
        : <Tag>Fingers not read yet</Tag>}
      {(r.faces ?? 0) > 0 && <Tag color="purple">Face kept</Tag>}
    </Space>
  );

  return (
    <>
      <Alert
        type="info"
        showIcon
        style={{ marginBottom: 16 }}
        message="Enrol a person once, then copy them to every machine they use."
        description="Copies the name, card, password, admin rights, every enrolled finger and the face. Works between machines of the same model family; fingers and faces are copied only when both machines use the same system for them. After copying, ask the person to punch on the new machine once."
      />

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
            {loadingSource ? "Loading…" : `${rows.length} people on it`}
          </Text>
        </Space>
      </Card>

      <Card size="small" style={{ marginBottom: 12 }} title={step(2, "Choose people", chosen.length > 0)}>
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
                  { label: `Everyone (${rows.length})`, value: "ALL" },
                  { label: `Admins (${adminCount})`, value: "ADMINS" },
                  { label: `Fingers kept (${withCount})`, value: "WITH" },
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
              {selected.length > 0 && (
                <Button size="small" type="link" onClick={() => setSelected([])}>
                  Clear {selected.length} selected
                </Button>
              )}
            </Space>
            {notOnList.length > 0 && (
              <Alert
                type="warning"
                showIcon
                style={{ marginBottom: 8 }}
                message={`Not on ${source?.deviceName ?? "this machine"}'s list, so they cannot be copied from it: ${notOnList.join(", ")}`}
              />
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
                {
                  title: "Name",
                  key: "name",
                  render: (_, r: MachinePerson) => (
                    <Space direction="vertical" size={0}>
                      <span>{r.employeeName || r.nameOnMachine || "-"}</span>
                      {r.employeeName && r.nameOnMachine && r.nameOnMachine !== r.employeeName && (
                        <Text type="secondary" style={{ fontSize: 12 }}>On machine: {r.nameOnMachine}</Text>
                      )}
                    </Space>
                  ),
                },
                { title: "Department", dataIndex: "department", render: (v) => v || "-" },
                { title: "On the machine", key: "details", render: (_, r: MachinePerson) => details(r) },
                { title: "", dataIndex: "pending", width: 170, render: (p) => <PendingTag pending={p} /> },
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

      <Card size="small" style={{ marginBottom: 12 }} title={step(4, "Options", true)}>
        <Space direction="vertical" size={8}>
          <div>
            <Checkbox checked={readFresh} onChange={(e) => setReadFresh(e.target.checked)}>
              Read the fingers and face fresh from {source?.deviceName ?? "the machine"} first (recommended)
            </Checkbox>
            <div style={{ marginLeft: 24 }}>
              <Text type="secondary">
                {readFresh
                  ? `Every finger 0 to 9 is asked for, about 10 seconds per person${chosen.length ? ` (about ${seconds < 60 ? `${seconds} seconds` : `${Math.ceil(seconds / 60)} minutes`} for ${chosen.length})` : ""}. The copy starts by itself when they arrive.`
                  : `Uses the fingers already kept: ${chosenWithFingers} of ${chosen.length} selected have some. Anyone without is copied without fingers.`}
              </Text>
            </div>
          </div>
          <div>
            <Checkbox checked={copyAdmin} onChange={(e) => setCopyAdmin(e.target.checked)}>
              Copy admin rights
            </Checkbox>
            <div style={{ marginLeft: 24 }}>
              <Text type="secondary">
                {chosenAdmins
                  ? `${chosenAdmins} of the selected ${chosenAdmins === 1 ? "is an admin" : "are admins"} on ${source?.deviceName}. `
                  : "None of the selected is an admin. "}
                {copyAdmin
                  ? "They get the same level on the target machines."
                  : "They become normal users on the target; someone already there keeps their level."}
              </Text>
            </div>
          </div>
        </Space>
      </Card>

      <Row justify="space-between" align="middle" gutter={[8, 8]} style={{ marginBottom: 16 }}>
        <Col>
          {ready ? (
            <Text>
              Copy <Text strong>{chosen.length}</Text> {chosen.length === 1 ? "person" : "people"} from{" "}
              <Text strong>{source?.deviceName}</Text> <ArrowRightOutlined />{" "}
              <Text strong>{targetMachines.map((m) => m.deviceName).join(", ")}</Text>
            </Text>
          ) : (
            <Text type="secondary">Choose at least one person and one machine to copy to.</Text>
          )}
        </Col>
        <Col>
          <Button
            type="primary"
            size="large"
            icon={<CopyOutlined />}
            disabled={!canChange || !ready}
            onClick={() => setConfirmOpen(true)}
          >
            Copy {chosen.length ? `${chosen.length} ${chosen.length === 1 ? "person" : "people"}` : "people"}
          </Button>
        </Col>
      </Row>

      <Card
        size="small"
        title={<Title level={5} style={{ margin: 0 }}>Copies to and from this machine</Title>}
        extra={<Button size="small" icon={<ReloadOutlined />} loading={loadingCopies} onClick={() => loadCopies()}>Refresh</Button>}
      >
        <Table
          size="small"
          rowKey="copyId"
          loading={loadingCopies}
          dataSource={copies}
          locale={{ emptyText: "Nobody has been copied to or from this machine yet." }}
          pagination={{ pageSize: 10, showTotal: (t) => `${t} copies` }}
          columns={[
            {
              title: "Person",
              key: "person",
              render: (_, c: PersonCopy) => (
                <Space direction="vertical" size={0}>
                  <span>{c.personName || "-"}</span>
                  <Text type="secondary" style={{ fontSize: 12 }}>{c.pin}</Text>
                </Space>
              ),
            },
            {
              title: "From → To",
              key: "route",
              render: (_, c: PersonCopy) => (
                <span>{c.fromName ?? c.fromDeviceId} <ArrowRightOutlined /> {c.toName ?? c.toDeviceId}</span>
              ),
            },
            {
              title: "Status",
              key: "state",
              width: 190,
              render: (_, c: PersonCopy) => {
                const s = COPY_STATE[c.state] ?? { color: "default", text: c.state, hint: "" };
                return (
                  <Tooltip title={c.state === "FAILED" ? c.problem : s.hint}>
                    <span>
                      <Tag color={s.color}>{s.text}</Tag>
                      {c.state === "FAILED" && c.problem && (
                        <div><Text type="danger" style={{ fontSize: 12 }}>{c.problem}</Text></div>
                      )}
                    </span>
                  </Tooltip>
                );
              },
            },
            {
              title: "Fingers sent",
              dataIndex: "fingerprintsSent",
              width: 110,
              render: (n: number | null | undefined, c: PersonCopy) =>
                n == null ? "-" : n > 0 ? n : (
                  <Tooltip title={c.fingerprintsNote || "No finger came from the machine copied from"}>
                    <Text type="secondary" style={{ borderBottom: "1px dotted" }}>0</Text>
                  </Tooltip>
                ),
            },
            {
              title: "Face sent",
              dataIndex: "facesSent",
              width: 100,
              render: (n: number | null | undefined, c: PersonCopy) =>
                n == null ? "-" : n > 0 ? <Tag color="purple">Yes</Tag> : (
                  <Tooltip title={c.facesNote || "No face came from the machine copied from"}>
                    <Text type="secondary" style={{ borderBottom: "1px dotted" }}>No</Text>
                  </Tooltip>
                ),
            },
            {
              title: "Admin rights",
              dataIndex: "copyAdmin",
              width: 110,
              render: (v: boolean) => (v ? "Copied" : "Not copied"),
            },
            { title: "Started", dataIndex: "createdAt", width: 200, render: (v) => fmtTime(v) },
            { title: "By", dataIndex: "createdBy", width: 120, render: (v) => v || "-" },
          ]}
        />
      </Card>

      <Modal
        title={`Copy ${chosen.length} ${chosen.length === 1 ? "person" : "people"}?`}
        open={confirmOpen}
        onCancel={() => setConfirmOpen(false)}
        onOk={copy}
        okText="Copy"
        confirmLoading={saving}
      >
        <p>
          From <b>{source?.deviceName}</b> to <b>{targetMachines.map((m) => m.deviceName).join(", ")}</b>:{" "}
          {chosen.slice(0, 8).map((r) => r.employeeName || r.nameOnMachine || r.pin).join(", ")}
          {chosen.length > 8 ? ` and ${chosen.length - 8} more` : ""}.
        </p>
        <p>Copies their {contents.join(", ")}.</p>
        {chosenAdmins > 0 && copyAdmin && (
          <Alert
            type="warning"
            showIcon
            style={{ marginBottom: 12 }}
            message={`${chosenAdmins} ${chosenAdmins === 1 ? "person gets" : "people get"} admin rights on the target machines, and can change their settings.`}
          />
        )}
        <p>
          Anyone already on a target machine is updated to match; fingers and faces they already have there are replaced.
          {readFresh ? " The fingers and face are read from the machine first, so this takes a few minutes; follow it below." : ""}
        </p>
      </Modal>
    </>
  );
};

export default CopyPeopleTab;

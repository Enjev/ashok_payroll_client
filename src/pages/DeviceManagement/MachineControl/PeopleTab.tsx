import React, { useMemo, useState } from "react";
import {
  Alert,
  Button,
  Col,
  Empty,
  Input,
  Modal,
  Row,
  Segmented,
  Space,
  Statistic,
  Table,
  Tag,
  Tooltip,
  Typography,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  CloudSyncOutlined,
  CreditCardOutlined,
  DeleteOutlined,
  KeyOutlined,
  SearchOutlined,
  UserAddOutlined,
  CopyOutlined,
} from "@ant-design/icons";
import { deviceService } from "../../../services/api.services";
import AddPeopleModal from "./AddPeopleModal";
import PendingTag from "./PendingTag";
import {
  filterPeople,
  fmtTime,
  isActiveEmployee,
  MachinePeople,
  MachinePerson,
  peopleCounts,
  PeopleFilter,
} from "./controlLogic";

const { Text } = Typography;

interface Props {
  device: any;
  people: MachinePeople | null;
  canChange: boolean;
  act: (fn: () => Promise<any>, ok: string) => Promise<boolean>;
  /** Open the copy tab with these people already chosen. */
  onCopy: (pins: string[]) => void;
}

const PeopleTab: React.FC<Props> = ({ device, people, canChange, act, onCopy }) => {
  const [filter, setFilter] = useState<PeopleFilter>("ALL");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [addOpen, setAddOpen] = useState(false);
  const [removeOpen, setRemoveOpen] = useState(false);

  const rows = useMemo(() => people?.users ?? [], [people]);
  const counts = useMemo(() => peopleCounts(rows), [rows]);
  const shown = useMemo(() => filterPeople(rows, filter, search), [rows, filter, search]);
  const byPin = useMemo(() => new Map(rows.map((r) => [r.pin, r])), [rows]);
  const selectedRows = selected.map((p) => byPin.get(p)).filter(Boolean) as MachinePerson[];
  const neverRead = !people?.lastReadAt && rows.length === 0;

  const readList = () =>
    act(() => deviceService.readMachinePeople(device.deviceId), "Asked the machine for its list. It appears here in a few seconds.");

  const readFingerprints = async () => {
    const ok = await act(
      () => deviceService.readMachineFingerprints(device.deviceId, selected),
      `Asked the machine for the fingerprints of ${selected.length} ${selected.length === 1 ? "person" : "people"}.`
    );
    if (ok) setSelected([]);
  };

  const readFaces = async () => {
    const ok = await act(
      () => deviceService.readMachineFaces(device.deviceId, selected),
      `Asked the machine for the face of ${selected.length} ${selected.length === 1 ? "person" : "people"}.`
    );
    if (ok) setSelected([]);
  };

  const remove = async () => {
    setRemoveOpen(false);
    const ok = await act(
      () => deviceService.removeMachinePeople(device.deviceId, selected),
      `${selected.length} ${selected.length === 1 ? "person is" : "people are"} being removed from the machine.`
    );
    if (ok) setSelected([]);
  };

  const columns: ColumnsType<MachinePerson> = [
    {
      title: "Machine ID",
      dataIndex: "pin",
      width: 110,
      render: (v: string) => <Text strong>{v}</Text>,
    },
    {
      title: "Name on machine",
      dataIndex: "nameOnMachine",
      render: (v: string | null, r) => (
        <Space size={4}>
          <span>{v || <Text type="secondary">(no name)</Text>}</span>
          {r.admin && <Tag color="gold">Admin</Tag>}
        </Space>
      ),
    },
    {
      title: "In payroll",
      key: "payroll",
      render: (_, r) => {
        if (!r.employeeName) return <Tag color="orange">Not in payroll</Tag>;
        return (
          <Space direction="vertical" size={0}>
            <span>{r.employeeName}</span>
            <Text type="secondary" style={{ fontSize: 12 }}>
              {[r.department, r.designation].filter(Boolean).join(" · ") || "-"}
            </Text>
          </Space>
        );
      },
    },
    {
      title: "Employee status",
      key: "status",
      width: 140,
      render: (_, r) =>
        !r.employeeName ? (
          "-"
        ) : isActiveEmployee(r) ? (
          <Tag color="success">Working</Tag>
        ) : (
          <Tag color="red">{r.employeeStatus === "INACTIVE" ? "Left / inactive" : r.employeeStatus}</Tag>
        ),
    },
    {
      title: (
        <Tooltip title="Fingerprints read from this machine and kept for copying to other machines. The machine itself may hold more.">
          Fingerprints kept
        </Tooltip>
      ),
      dataIndex: "fingerprints",
      width: 130,
      align: "center",
      render: (n: number) => (n > 0 ? <Tag color="blue">{n} finger{n > 1 ? "s" : ""}</Tag> : <Text type="secondary">-</Text>),
    },
    {
      title: (
        <Tooltip title="Face read from this machine and kept for copying to other machines.">
          Face kept
        </Tooltip>
      ),
      dataIndex: "faces",
      width: 100,
      align: "center",
      render: (n?: number) => (n && n > 0 ? <Tag color="purple">Face</Tag> : <Text type="secondary">-</Text>),
    },
    {
      title: "Card / password",
      key: "access",
      width: 120,
      align: "center",
      render: (_, r) => (
        <Space>
          {r.hasCard && <Tooltip title="Has a card"><CreditCardOutlined /></Tooltip>}
          {r.hasPassword && <Tooltip title="Has a password"><KeyOutlined /></Tooltip>}
          {!r.hasCard && !r.hasPassword && <Text type="secondary">-</Text>}
        </Space>
      ),
    },
    {
      title: "",
      key: "pending",
      width: 190,
      render: (_, r) => <PendingTag pending={r.pending} />,
    },
  ];

  return (
    <>
      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={12} md={6} lg={3}><Statistic title="On the machine" value={counts.total} /></Col>
        <Col xs={12} md={6} lg={3}><Statistic title="Working employees" value={counts.inPayroll} valueStyle={{ color: "#389e0d" }} /></Col>
        <Col xs={12} md={6} lg={3}><Statistic title="Not in payroll" value={counts.notInPayroll} valueStyle={counts.notInPayroll ? { color: "#d46b08" } : undefined} /></Col>
        <Col xs={12} md={6} lg={3}><Statistic title="Left / inactive" value={counts.inactive} valueStyle={counts.inactive ? { color: "#cf1322" } : undefined} /></Col>
        <Col xs={12} md={6} lg={4}><Statistic title="Not on the machine" value={people?.missing?.length ?? 0} /></Col>
        <Col xs={12} md={6} lg={4}><Statistic title="Fingerprints kept" value={counts.withFingerprints} suffix={<Text type="secondary" style={{ fontSize: 14 }}>people</Text>} /></Col>
        <Col xs={12} md={6} lg={4}><Statistic title="Faces kept" value={counts.withFaces} suffix={<Text type="secondary" style={{ fontSize: 14 }}>people</Text>} /></Col>
      </Row>

      {people?.lastReadProblem && (
        <Alert
          type="error"
          showIcon
          style={{ marginBottom: 12 }}
          message="The machine could not send its list"
          description={people.lastReadProblem}
        />
      )}

      <Row justify="space-between" align="middle" gutter={[8, 8]} style={{ marginBottom: 12 }}>
        <Col>
          <Space wrap>
            <Button
              type={neverRead ? "primary" : "default"}
              icon={<CloudSyncOutlined />}
              loading={people?.readPending}
              disabled={!canChange}
              onClick={readList}
            >
              {people?.readPending ? "Reading the list…" : "Read list from machine"}
            </Button>
            <Button icon={<UserAddOutlined />} disabled={!canChange} onClick={() => setAddOpen(true)}>
              Add employees
            </Button>
            <Tooltip title="Read the selected people's fingerprints so they can be copied to other machines">
              <Button icon={<CloudSyncOutlined />} disabled={!canChange || selected.length === 0} onClick={readFingerprints}>
                Read fingerprints{selected.length ? ` (${selected.length})` : ""}
              </Button>
            </Tooltip>
            <Tooltip title="Read the selected people's faces so they can be copied to other machines">
              <Button icon={<CloudSyncOutlined />} disabled={!canChange || selected.length === 0} onClick={readFaces}>
                Read faces{selected.length ? ` (${selected.length})` : ""}
              </Button>
            </Tooltip>
            <Button icon={<CopyOutlined />} onClick={() => onCopy(selected)}>
              {selected.length ? `Copy ${selected.length} to other machines…` : "Copy to other machines…"}
            </Button>
            <Button
              danger
              icon={<DeleteOutlined />}
              disabled={!canChange || selected.length === 0}
              onClick={() => setRemoveOpen(true)}
            >
              Remove{selected.length ? ` (${selected.length})` : ""}
            </Button>
          </Space>
        </Col>
        <Col>
          <Space wrap>
            <Segmented
              value={filter}
              onChange={(v) => setFilter(v as PeopleFilter)}
              options={[
                { label: `All (${counts.total})`, value: "ALL" },
                { label: `Not in payroll (${counts.notInPayroll})`, value: "NOT_IN_PAYROLL" },
                { label: `Left (${counts.inactive})`, value: "INACTIVE" },
                { label: `Admins (${counts.admins})`, value: "ADMINS" },
                { label: "No fingerprints kept", value: "NO_FINGERPRINTS" },
              ]}
            />
            <Input
              allowClear
              prefix={<SearchOutlined />}
              placeholder="Search ID, name, department"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ width: 240 }}
            />
          </Space>
        </Col>
      </Row>

      <Text type="secondary" style={{ display: "block", marginBottom: 8 }}>
        {people?.lastReadAt
          ? `List read from the machine on ${fmtTime(people.lastReadAt)}. Changes made here show once the machine confirms them.`
          : "The machine's list has not been read yet."}
      </Text>

      {neverRead ? (
        <Empty
          style={{ padding: 32 }}
          description={
            <Space direction="vertical">
              <span>We don't know who is on this machine yet.</span>
              <Text type="secondary">Read the list once; it takes a few seconds while the machine is online.</Text>
            </Space>
          }
        >
          <Button type="primary" icon={<CloudSyncOutlined />} onClick={readList} disabled={!canChange} loading={people?.readPending}>
            Read list from machine
          </Button>
        </Empty>
      ) : (
        <Table
          size="middle"
          rowKey="pin"
          columns={columns}
          dataSource={shown}
          pagination={{ pageSize: 50, showSizeChanger: true, pageSizeOptions: [20, 50, 100, 200], showTotal: (t) => `${t} people` }}
          rowSelection={
            canChange
              ? {
                  selectedRowKeys: selected,
                  onChange: (keys) => setSelected(keys as string[]),
                  preserveSelectedRowKeys: true,
                }
              : undefined
          }
          scroll={{ x: 900 }}
        />
      )}

      <AddPeopleModal
        open={addOpen}
        device={device}
        missing={people?.missing ?? []}
        onClose={() => setAddOpen(false)}
        act={act}
      />

      <Modal
        title={`Remove ${selected.length} ${selected.length === 1 ? "person" : "people"} from ${device.deviceName}?`}
        open={removeOpen}
        onCancel={() => setRemoveOpen(false)}
        onOk={remove}
        okText="Remove from machine"
        okButtonProps={{ danger: true, disabled: selectedRows.some((r) => r.admin) }}
      >
        {selectedRows.some((r) => r.admin) ? (
          <Alert
            type="warning"
            showIcon
            message="Administrators cannot be removed from here"
            description={`Unselect ${selectedRows.filter((r) => r.admin).map((r) => r.pin).join(", ")}. Remove administrators on the machine itself, so nobody is locked out of it.`}
          />
        ) : (
          <>
            <p>
              They will no longer be able to punch on this machine. Their past punches stay in payroll. Their
              fingerprints on this machine are deleted; enrol again or copy from another machine to undo.
            </p>
            <div style={{ maxHeight: 180, overflow: "auto" }}>
              {selectedRows.map((r) => (
                <div key={r.pin}>
                  <Text strong>{r.pin}</Text> {r.employeeName || r.nameOnMachine || ""}
                  {r.employeeName && isActiveEmployee(r) && <Tag color="warning" style={{ marginLeft: 8 }}>still working</Tag>}
                </div>
              ))}
            </div>
          </>
        )}
      </Modal>
    </>
  );
};

export default PeopleTab;

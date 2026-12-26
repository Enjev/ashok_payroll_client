import React, { useEffect, useMemo, useState } from "react";
import { Alert, Input, Modal, Select, Space, Switch, Table, Tabs, Typography } from "antd";
import { SearchOutlined } from "@ant-design/icons";
import { deviceService } from "../../../services/api.services";
import { filterMissing, MissingEmployee, parseEmpNos } from "./controlLogic";
import PendingTag from "./PendingTag";

const { Text } = Typography;

interface Props {
  open: boolean;
  device: any;
  missing: MissingEmployee[];
  onClose: () => void;
  act: (fn: () => Promise<any>, ok: string) => Promise<boolean>;
}

/** Picks employees who are not on the machine yet, or takes typed employee numbers, and adds them. */
const AddPeopleModal: React.FC<Props> = ({ open, device, missing, onClose, act }) => {
  const [mode, setMode] = useState<"pick" | "type">("pick");
  const [search, setSearch] = useState("");
  const [sameBranch, setSameBranch] = useState(true);
  const [department, setDepartment] = useState<string | undefined>();
  const [picked, setPicked] = useState<string[]>([]);
  const [typed, setTyped] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setPicked([]);
      setTyped("");
      setSearch("");
      setDepartment(undefined);
      setSameBranch(!!device?.branchName);
    }
  }, [open, device]);

  const branch = sameBranch ? device?.branchName : null;
  const shown = useMemo(() => filterMissing(missing, search, branch, department), [missing, search, branch, department]);
  const departments = useMemo(
    () => Array.from(new Set(missing.map((m) => m.department).filter(Boolean) as string[])).sort(),
    [missing]
  );
  const empNos = mode === "pick" ? picked : parseEmpNos(typed);

  const add = async () => {
    setSaving(true);
    const ok = await act(
      () => deviceService.addMachinePeople(device.deviceId, empNos),
      `${empNos.length} ${empNos.length === 1 ? "person is" : "people are"} being added to ${device.deviceName}.`
    );
    setSaving(false);
    if (ok) onClose();
  };

  return (
    <Modal
      title={`Add employees to ${device?.deviceName ?? "the machine"}`}
      open={open}
      onCancel={onClose}
      onOk={add}
      okText={empNos.length ? `Add ${empNos.length} to machine` : "Add to machine"}
      okButtonProps={{ disabled: empNos.length === 0, loading: saving }}
      width={900}
      destroyOnClose
    >
      <Alert
        type="info"
        showIcon
        style={{ marginBottom: 12 }}
        message="This puts the employee number and payroll name on the machine."
        description="Each person then enrols a finger on the machine, or copy their fingerprints from another machine on the Copy fingerprints tab. Someone already on the machine keeps their fingerprints, card and admin level; only the name is updated."
      />
      <Tabs
        activeKey={mode}
        onChange={(k) => setMode(k as "pick" | "type")}
        items={[
          {
            key: "pick",
            label: `Choose employees (${missing.length} not on this machine)`,
            children: (
              <>
                <Space wrap style={{ marginBottom: 8 }}>
                  <Input
                    allowClear
                    prefix={<SearchOutlined />}
                    placeholder="Search number, name, department"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    style={{ width: 260 }}
                  />
                  <Select
                    allowClear
                    placeholder="All departments"
                    value={department}
                    onChange={setDepartment}
                    options={departments.map((d) => ({ value: d, label: d }))}
                    style={{ width: 200 }}
                    showSearch
                  />
                  {device?.branchName && (
                    <Space>
                      <Switch checked={sameBranch} onChange={setSameBranch} size="small" />
                      <Text>Only {device.branchName}</Text>
                    </Space>
                  )}
                </Space>
                <Table
                  size="small"
                  rowKey="empNo"
                  dataSource={shown}
                  pagination={{ pageSize: 10, showTotal: (t) => `${t} employees` }}
                  rowSelection={{
                    selectedRowKeys: picked,
                    onChange: (keys) => setPicked(keys as string[]),
                    preserveSelectedRowKeys: true,
                    getCheckboxProps: (r) => ({ disabled: !!r.pending }),
                  }}
                  columns={[
                    { title: "Emp No", dataIndex: "empNo", width: 100 },
                    { title: "Name", dataIndex: "empName" },
                    { title: "Department", dataIndex: "department", render: (v) => v || "-" },
                    { title: "Designation", dataIndex: "designation", render: (v) => v || "-" },
                    { title: "Branch", dataIndex: "branchName", render: (v) => v || "-", width: 110 },
                    { title: "", dataIndex: "pending", render: (p) => <PendingTag pending={p} />, width: 140 },
                  ]}
                />
              </>
            ),
          },
          {
            key: "type",
            label: "Type employee numbers",
            children: (
              <>
                <Input.TextArea
                  rows={6}
                  value={typed}
                  onChange={(e) => setTyped(e.target.value)}
                  placeholder={"One per line, or separated by commas\n240\n11506"}
                />
                <Text type="secondary">
                  {empNos.length} number{empNos.length === 1 ? "" : "s"}. Numbers that are not employees are refused.
                </Text>
              </>
            ),
          },
        ]}
      />
    </Modal>
  );
};

export default AddPeopleModal;

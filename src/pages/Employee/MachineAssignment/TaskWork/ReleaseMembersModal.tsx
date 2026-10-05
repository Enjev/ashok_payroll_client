import React, { useEffect, useState } from "react";
import { Alert, Col, Form, InputNumber, Modal, Radio, Row, Select, Table, TimePicker, Typography } from "antd";
import dayjs from "dayjs";
import toastService from "../../../../utils/toastService";
import { superAdmin } from "../../../../services/api.services";
import type { TaskAssignmentRecord, TaskMemberStint } from "./TaskAssignmentModal";

const { Text } = Typography;

type Mode = "release" | "existing" | "new";

interface Props {
  open: boolean;
  /** The running task the people leave. */
  record: TaskAssignmentRecord | null;
  /** Active people being released or moved. */
  members: TaskMemberStint[];
  /** Other running tasks that people can be moved to. */
  otherRunning: TaskAssignmentRecord[];
  onClose: () => void;
  onSaved: () => void;
}

const extract = (res: any): any[] =>
  Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : [];

/** Hours between joining and leaving; a leave time earlier on the clock is the next day (night work). */
const hoursSince = (joinedAt: string, leave: dayjs.Dayjs | null): number | null => {
  if (!leave) return null;
  let mins = leave.diff(dayjs(joinedAt, "HH:mm"), "minute");
  if (mins < 0) mins += 24 * 60;
  return mins > 0 ? Math.round((mins / 60) * 100) / 100 : null;
};

/**
 * Takes people off a running task and rates their stint, optionally moving them straight to another
 * running task or to a new one. When everyone is released the task closes; that is confirmed first.
 */
const ReleaseMembersModal: React.FC<Props> = ({ open, record, members, otherRunning, onClose, onSaved }) => {
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);
  const [mode, setMode] = useState<Mode>("release");
  const [ratings, setRatings] = useState<Record<string, number | null>>({});
  const [tasks, setTasks] = useState<any[]>([]);
  const leaveTime = Form.useWatch("leaveTime", form);

  useEffect(() => {
    if (!open) return;
    form.resetFields();
    form.setFieldsValue({ leaveTime: dayjs().startOf("minute") });
    setMode("release");
    setRatings({});
    (async () => {
      try {
        setTasks(extract(await superAdmin.getAllActiveTasks()));
      } catch (e) {
        toastService.error(typeof e === "string" ? e : "Failed to load tasks");
      }
    })();
    // eslint-disable-next-line
  }, [open, record]);

  const closesTask = !!record && members.length >= record.activeMemberCount;

  const send = async (confirmClose: boolean) => {
    if (!record) return;
    const values = await form.validateFields();
    const unrated = members.filter((m) => ratings[m.empNo] == null);
    if (unrated.length) {
      throw `Rate ${unrated.map((m) => m.empName || m.empNo).join(", ")} before releasing.`;
    }
    const payload: any = {
      leaveTime: values.leaveTime.format("HH:mm"),
      confirmClose,
      members: members.map((m) => ({ empNo: m.empNo, rating: ratings[m.empNo] ?? null })),
    };
    if (mode === "existing") payload.targetAssignmentId = values.targetAssignmentId;
    if (mode === "new") {
      payload.newTask = {
        taskIds: values.newTaskIds,
        estimatedHours: values.newEstimatedHours,
        machineIds: [],
      };
    }
    await superAdmin.releaseTaskMembers(record.id, payload);
    toastService.success(
      mode === "release" ? "Members released" : "Members moved to the other task"
    );
    onSaved();
    onClose();
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      try {
        await send(false);
      } catch (e: any) {
        if (e?.code === "LAST_MEMBER_CONFIRM_REQUIRED") {
          // Nobody would be left on the task: it closes. Ask once, then repeat with the confirmation.
          Modal.confirm({
            title: "Close this task?",
            content: `${members.length === 1 ? "This is the last person" : "These are the last people"} on ${
              record?.taskNames || "the task"
            }. Releasing them closes the task at ${leaveTime?.format("HH:mm")}.`,
            okText: "Yes, release and close",
            okButtonProps: { danger: true },
            onOk: async () => {
              try {
                await send(true);
              } catch (err: any) {
                toastService.error(typeof err === "string" ? err : err?.message || "Failed to release members");
              }
            },
          });
          return;
        }
        if (e?.errorFields) return; // form validation, shown inline
        throw e;
      }
    } catch (e: any) {
      toastService.error(typeof e === "string" ? e : e?.message || "Failed to release members");
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    { title: "Emp. No.", dataIndex: "empNo", key: "empNo" },
    { title: "Name", dataIndex: "empName", key: "empName" },
    { title: "Joined", dataIndex: "joinedAt", key: "joinedAt" },
    {
      title: "Hours on this stint",
      key: "hours",
      render: (_: any, m: TaskMemberStint) => {
        const h = hoursSince(m.joinedAt, leaveTime ?? null);
        return h != null ? `${h.toFixed(2)} h` : "-";
      },
    },
    {
      title: "Rating (0-10)",
      key: "rating",
      render: (_: any, m: TaskMemberStint) => (
        <InputNumber
          min={0}
          max={10}
          step={0.5}
          precision={1}
          value={ratings[m.empNo] ?? undefined}
          onChange={(v) => setRatings((prev) => ({ ...prev, [m.empNo]: v ?? null }))}
        />
      ),
    },
  ];

  return (
    <Modal
      title={`Release / Switch${record?.taskNames ? ` - ${record.taskNames}` : ""}`}
      open={open}
      onCancel={onClose}
      onOk={handleSave}
      okText={mode === "release" ? "Release" : "Move"}
      confirmLoading={saving}
      width={820}
      destroyOnHidden
      maskClosable={false}
    >
      {closesTask && (
        <Alert
          style={{ marginBottom: 12 }}
          type="warning"
          showIcon
          message="Everyone still on this task is selected, so it will be closed."
        />
      )}
      <Form form={form} layout="vertical">
        <Row gutter={16}>
          <Col xs={24} md={8}>
            <Form.Item
              name="leaveTime"
              label="Leave Time"
              rules={[{ required: true, message: "Select leave time" }]}
            >
              <TimePicker format="HH:mm" minuteStep={5} style={{ width: "100%" }} needConfirm={false} />
            </Form.Item>
            {record && leaveTime && leaveTime.format("HH:mm") < record.startTime && (
              <Text type="secondary">Earlier than the task start, so counted as the next day.</Text>
            )}
          </Col>
          <Col xs={24} md={16}>
            <Form.Item label="After leaving">
              <Radio.Group value={mode} onChange={(e) => setMode(e.target.value)}>
                <Radio.Button value="release">Free (available)</Radio.Button>
                <Radio.Button value="existing" disabled={!otherRunning.length}>
                  Move to running task
                </Radio.Button>
                <Radio.Button value="new">Start new task</Radio.Button>
              </Radio.Group>
            </Form.Item>
          </Col>
          {mode === "existing" && (
            <Col xs={24}>
              <Form.Item
                name="targetAssignmentId"
                label="Move to"
                rules={[{ required: true, message: "Select the task to move to" }]}
              >
                <Select
                  showSearch
                  optionFilterProp="label"
                  placeholder="Select a running task"
                  options={otherRunning.map((t) => ({
                    label: `${t.taskNames} (started ${t.startTime}, ${t.activeMemberCount} on it)`,
                    value: t.id,
                  }))}
                />
              </Form.Item>
            </Col>
          )}
          {mode === "new" && (
            <>
              <Col xs={24} md={16}>
                <Form.Item
                  name="newTaskIds"
                  label="New task"
                  rules={[{ required: true, message: "Select at least one task" }]}
                >
                  <Select
                    mode="multiple"
                    showSearch
                    optionFilterProp="label"
                    placeholder="Select tasks"
                    options={tasks.map((t) => ({
                      label: `${t.taskName} (${t.minPersons === t.maxPersons ? t.minPersons : `${t.minPersons}-${t.maxPersons}`} persons)`,
                      value: t.taskId,
                    }))}
                  />
                </Form.Item>
              </Col>
              <Col xs={24} md={8}>
                <Form.Item
                  name="newEstimatedHours"
                  label="Estimated Hours"
                  rules={[{ required: true, message: "Enter estimated hours" }]}
                >
                  <InputNumber min={0.25} max={24} step={0.25} precision={2} style={{ width: "100%" }} />
                </Form.Item>
              </Col>
            </>
          )}
        </Row>
      </Form>

      <Text strong style={{ display: "block", marginBottom: 8 }}>
        People leaving ({members.length})
      </Text>
      <Table size="small" rowKey="empNo" columns={columns} dataSource={members} pagination={false} />
    </Modal>
  );
};

export default ReleaseMembersModal;

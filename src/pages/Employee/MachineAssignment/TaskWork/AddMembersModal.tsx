import React, { useEffect, useState } from "react";
import { Alert, Form, Modal, Select, Table, TimePicker, Typography } from "antd";
import dayjs from "dayjs";
import toastService from "../../../../utils/toastService";
import { superAdmin } from "../../../../services/api.services";
import type { TaskAssignmentRecord, TaskEmployeeOption } from "./TaskAssignmentModal";

const { Text } = Typography;

interface Props {
  open: boolean;
  /** The running task people are added to. */
  record: TaskAssignmentRecord | null;
  /** Everyone free that day (not on a machine, not active on a task). */
  availableEmployees: TaskEmployeeOption[];
  onClose: () => void;
  onSaved: () => void;
}

/**
 * Adds people to a task that is already running. They join at the chosen time and their hours on the
 * task are counted from then; their shift hours are not touched.
 */
const AddMembersModal: React.FC<Props> = ({ open, record, availableEmployees, onClose, onSaved }) => {
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);

  useEffect(() => {
    if (!open) return;
    form.resetFields();
    form.setFieldsValue({ joinTime: dayjs().startOf("minute") });
    setSelected([]);
    // eslint-disable-next-line
  }, [open, record]);

  const chosen = availableEmployees.filter((e) => selected.includes(e.empNo));

  const handleSave = async () => {
    if (!record) return;
    let values: any;
    try {
      values = await form.validateFields();
    } catch {
      return;
    }
    if (!selected.length) {
      toastService.error("Select at least one employee");
      return;
    }
    try {
      setSaving(true);
      await superAdmin.addTaskMembers(record.id, {
        joinTime: values.joinTime.format("HH:mm"),
        members: chosen.map((e) => ({ empNo: e.empNo, shiftWorkingHours: e.shiftWorkingHours ?? null })),
      });
      toastService.success("Members added to the task");
      onSaved();
      onClose();
    } catch (e: any) {
      toastService.error(typeof e === "string" ? e : e?.message || "Failed to add members");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={`Add Members${record?.taskNames ? ` - ${record.taskNames}` : ""}`}
      open={open}
      onCancel={onClose}
      onOk={handleSave}
      okText="Add"
      confirmLoading={saving}
      width={720}
      destroyOnHidden
      maskClosable={false}
    >
      <Alert
        style={{ marginBottom: 12 }}
        type="info"
        showIcon
        message={`${record?.activeMemberCount ?? 0} on the task now. People released from another task can be added here.`}
      />
      <Form form={form} layout="vertical">
        <Form.Item
          name="joinTime"
          label="Join Time"
          rules={[{ required: true, message: "Select join time" }]}
          extra={record ? `The task started at ${record.startTime}.` : undefined}
        >
          <TimePicker format="HH:mm" minuteStep={5} style={{ width: 160 }} needConfirm={false} />
        </Form.Item>
        <Form.Item label="Employees" required>
          <Select
            mode="multiple"
            showSearch
            optionFilterProp="label"
            placeholder="Select employees to add"
            value={selected}
            onChange={setSelected}
            options={availableEmployees.map((e) => ({ label: `${e.empNo} - ${e.empName}`, value: e.empNo }))}
          />
        </Form.Item>
      </Form>
      <Text strong style={{ display: "block", marginBottom: 8 }}>
        Shift vs task hours ({chosen.length})
      </Text>
      <Table
        size="small"
        rowKey="empNo"
        dataSource={chosen}
        pagination={false}
        columns={[
          { title: "Emp. No.", dataIndex: "empNo", key: "empNo" },
          { title: "Name", dataIndex: "empName", key: "empName" },
          {
            title: "Shift Hours",
            dataIndex: "shiftWorkingHours",
            key: "shift",
            render: (v: number | null) => (v != null ? `${v} h` : "-"),
          },
          {
            title: "Task Hours Today",
            dataIndex: "taskHoursToday",
            key: "used",
            render: (v: number | null) => `${v ?? 0} h`,
          },
          {
            title: "Remaining",
            dataIndex: "remainingShiftHours",
            key: "remaining",
            render: (v: number | null) => (v != null ? `${v} h` : "-"),
          },
        ]}
      />
    </Modal>
  );
};

export default AddMembersModal;

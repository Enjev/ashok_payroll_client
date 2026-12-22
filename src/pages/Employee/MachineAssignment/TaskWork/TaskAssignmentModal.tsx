import React, { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Button,
  Col,
  Form,
  InputNumber,
  Modal,
  Row,
  Select,
  Table,
  TimePicker,
  Typography,
} from "antd";
import { DeleteOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import toastService from "../../../../utils/toastService";
import { superAdmin } from "../../../../services/api.services";

const { Text } = Typography;

export interface TaskEmployeeOption {
  empNo: string;
  empName: string;
  division?: string;
  department?: string;
  designationName?: string;
  shiftName?: string;
  punchInTime?: string;
  shiftWorkingHours?: number | null;
  /** Hours already spent on tasks today. */
  taskHoursToday?: number | null;
  /** Shift hours not yet used by tasks. */
  remainingShiftHours?: number | null;
}

/** One person's stint on a task: a person who left and rejoined has several. */
export interface TaskMemberStint {
  empNo: string;
  empName?: string;
  rating?: number | null;
  shiftWorkingHours?: number | null;
  joinedAt: string;
  /** Null while the person is still on the task. */
  leftAt?: string | null;
  active: boolean;
  /** Hours of this stint (so far, for an active one). */
  taskHours?: number | null;
  /** The person's task hours across all tasks that day. */
  totalTaskHoursToday?: number | null;
  remainingShiftHours?: number | null;
}

export interface TaskAssignmentRecord {
  id: number;
  /** STARTED until completed, then COMPLETED. */
  status: "STARTED" | "COMPLETED";
  date: string;
  divisionId?: number | null;
  departmentId?: number | null;
  machineIds: number[];
  taskIds: number[];
  taskNames?: string;
  machineNames?: string;
  divisionName?: string;
  departmentName?: string;
  estimatedHours?: number | null;
  startTime: string;
  endTime?: string | null;
  workedHours?: number | null;
  /** Distinct people who have worked on the task. */
  noOfPersons: number;
  /** People on the task right now. */
  activeMemberCount: number;
  teamRating?: number | null;
  remarks?: string | null;
  members: TaskMemberStint[];
}

/** Once anyone has joined late or left, the member list is managed with Add / Release, not the edit form. */
export const hasMemberHistory = (r: TaskAssignmentRecord): boolean =>
  r.members.some((m) => !m.active || m.joinedAt !== r.startTime);

interface MemberRow {
  empNo: string;
  empName?: string;
  shiftWorkingHours: number | null;
}

interface Props {
  open: boolean;
  date: dayjs.Dayjs;
  /** Employees ticked on the Unassigned tab (start mode). */
  selectedEmployees: TaskEmployeeOption[];
  /** Everyone still free that day; lets the user add people while the form is open. */
  availableEmployees: TaskEmployeeOption[];
  /** Set when changing a started team. */
  editing: TaskAssignmentRecord | null;
  defaultDivisionId?: number | null;
  defaultDepartmentId?: number | null;
  onClose: () => void;
  onSaved: () => void;
}

const extract = (res: any): any[] =>
  Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : [];

const toLookup = (res: any) =>
  extract(res)
    .map((i: any) => ({ id: i.lookupId ?? i.id, name: i.lookupValue ?? i.name }))
    .filter((i: any) => i.id != null && i.name != null);

/**
 * Starting a task team (phase 1): division, department, machines, tasks, estimated hours, start time
 * and the people. End time, ratings and remarks are entered later, when the task is completed.
 */
const TaskAssignmentModal: React.FC<Props> = ({
  open,
  date,
  selectedEmployees,
  availableEmployees,
  editing,
  defaultDivisionId,
  defaultDepartmentId,
  onClose,
  onSaved,
}) => {
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);
  const [divisions, setDivisions] = useState<{ id: number; name: string }[]>([]);
  const [departments, setDepartments] = useState<{ id: number; name: string }[]>([]);
  const [machines, setMachines] = useState<any[]>([]);
  const [tasks, setTasks] = useState<any[]>([]);
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [pickerKey, setPickerKey] = useState(0);

  const divisionId = Form.useWatch("divisionId", form);
  const departmentId = Form.useWatch("departmentId", form);
  const taskIds: number[] = Form.useWatch("taskIds", form) || [];

  useEffect(() => {
    if (!open) return;
    (async () => {
      try {
        const [d, dep, m, t] = await Promise.all([
          superAdmin.getCommonLookups("DIV"),
          superAdmin.getCommonLookups("DEPT"),
          superAdmin.getAllActiveMachines(),
          superAdmin.getAllActiveTasks(),
        ]);
        setDivisions(toLookup(d));
        setDepartments(toLookup(dep));
        setMachines(extract(m));
        setTasks(extract(t));
      } catch (e) {
        toastService.error(typeof e === "string" ? e : "Failed to load task form data");
      }
    })();
  }, [open]);

  // Fill the form when it opens: the saved team when editing, the ticked employees otherwise.
  useEffect(() => {
    if (!open) return;
    form.resetFields();
    if (editing) {
      form.setFieldsValue({
        divisionId: editing.divisionId ?? undefined,
        departmentId: editing.departmentId ?? undefined,
        machineIds: editing.machineIds,
        taskIds: editing.taskIds,
        estimatedHours: editing.estimatedHours ?? undefined,
        startTime: dayjs(editing.startTime, "HH:mm"),
      });
      // A person who left and rejoined has several stints; list each person once.
      setMembers(
        editing.members
          .filter((m, i, all) => all.findIndex((x) => x.empNo === m.empNo) === i)
          .map((m) => ({
            empNo: m.empNo,
            empName: m.empName,
            shiftWorkingHours: m.shiftWorkingHours ?? null,
          }))
      );
    } else {
      form.setFieldsValue({
        divisionId: defaultDivisionId ?? undefined,
        departmentId: defaultDepartmentId ?? undefined,
        startTime: dayjs().startOf("minute"),
      });
      setMembers(
        selectedEmployees.map((e) => ({
          empNo: e.empNo,
          empName: e.empName,
          shiftWorkingHours: e.shiftWorkingHours ?? null,
        }))
      );
    }
    // eslint-disable-next-line
  }, [open, editing]);

  const selectedTasks = useMemo(
    () => tasks.filter((t) => taskIds.includes(t.taskId)),
    [tasks, taskIds]
  );
  const minPersons = selectedTasks.length ? Math.max(...selectedTasks.map((t) => t.minPersons)) : null;
  const maxPersons = selectedTasks.length ? Math.min(...selectedTasks.map((t) => t.maxPersons)) : null;
  // With member history the team is changed through Add / Release, so this form leaves it alone.
  const membersLocked = editing ? hasMemberHistory(editing) : false;
  const sizeProblem =
    membersLocked
      ? null
      : minPersons != null && maxPersons != null
      ? minPersons > maxPersons
        ? `The selected tasks need incompatible team sizes (at least ${minPersons} for one, at most ${maxPersons} for another).`
        : members.length < minPersons || members.length > maxPersons
          ? `The selected tasks need ${minPersons === maxPersons ? minPersons : `${minPersons} to ${maxPersons}`} persons; ${members.length} selected.`
          : null
      : null;

  const machineOptions = machines
    .filter((m) => (divisionId ? m.divisionId === divisionId : true))
    .filter((m) => (departmentId ? m.departmentId === departmentId : true))
    .map((m) => ({ label: m.machineName, value: m.machineId }));

  const addableEmployees = availableEmployees.filter((e) => !members.some((m) => m.empNo === e.empNo));

  const handleSave = async () => {
    let values: any;
    try {
      values = await form.validateFields();
    } catch {
      return;
    }
    if (!members.length) {
      toastService.error("Select at least one employee");
      return;
    }
    if (sizeProblem) {
      toastService.error(sizeProblem);
      return;
    }
    const payload = {
      date: date.format("YYYY-MM-DD"),
      divisionId: values.divisionId ?? null,
      departmentId: values.departmentId ?? null,
      machineIds: values.machineIds || [],
      taskIds: values.taskIds,
      estimatedHours: values.estimatedHours,
      startTime: values.startTime.format("HH:mm"),
      members: members.map((m) => ({ empNo: m.empNo, shiftWorkingHours: m.shiftWorkingHours })),
    };
    try {
      setSaving(true);
      if (editing) {
        await superAdmin.updateTaskAssignment(editing.id, payload);
        toastService.success("Task details updated");
      } else {
        await superAdmin.createTaskAssignment(payload);
        toastService.success("Task started successfully");
      }
      onSaved();
      onClose();
    } catch (e: any) {
      toastService.error(typeof e === "string" ? e : e?.message || "Failed to save task assignment");
    } finally {
      setSaving(false);
    }
  };

  const memberColumns = [
    { title: "Emp. No.", dataIndex: "empNo", key: "empNo" },
    { title: "Name", dataIndex: "empName", key: "empName" },
    {
      title: "Shift Hours",
      dataIndex: "shiftWorkingHours",
      key: "shiftWorkingHours",
      render: (v: number | null) => (v != null ? `${v} h` : "-"),
    },
    ...(membersLocked
      ? []
      : [
          {
            title: "",
            key: "remove",
            width: 48,
            render: (_: any, row: MemberRow) => (
              <Button
                type="text"
                danger
                icon={<DeleteOutlined />}
                onClick={() => setMembers((prev) => prev.filter((m) => m.empNo !== row.empNo))}
              />
            ),
          },
        ]),
  ];

  return (
    <Modal
      title={editing ? "Edit Task Details" : "Start Task"}
      open={open}
      onCancel={onClose}
      onOk={handleSave}
      okText={editing ? "Update" : "Start Task"}
      confirmLoading={saving}
      width={860}
      destroyOnHidden
      maskClosable={false}
    >
      <Form form={form} layout="vertical">
        <Row gutter={16}>
          <Col xs={24} md={12}>
            <Form.Item name="divisionId" label="Division">
              <Select
                allowClear
                showSearch
                optionFilterProp="label"
                placeholder="Select division"
                options={divisions.map((d) => ({ label: d.name, value: d.id }))}
                onChange={() => form.setFieldValue("machineIds", [])}
              />
            </Form.Item>
          </Col>
          <Col xs={24} md={12}>
            <Form.Item name="departmentId" label="Department">
              <Select
                allowClear
                showSearch
                optionFilterProp="label"
                placeholder="Select department"
                options={departments.map((d) => ({ label: d.name, value: d.id }))}
                onChange={() => form.setFieldValue("machineIds", [])}
              />
            </Form.Item>
          </Col>
          <Col xs={24} md={12}>
            <Form.Item name="machineIds" label="Machine No.">
              <Select
                mode="multiple"
                allowClear
                showSearch
                optionFilterProp="label"
                placeholder="Select machines (optional)"
                options={machineOptions}
              />
            </Form.Item>
          </Col>
          <Col xs={24} md={12}>
            <Form.Item
              name="taskIds"
              label="Task"
              rules={[{ required: true, message: "Select at least one task" }]}
            >
              <Select
                mode="multiple"
                allowClear
                showSearch
                optionFilterProp="label"
                placeholder="Select tasks"
                options={tasks
                  .filter((t) => !divisionId || !t.divisionId || t.divisionId === divisionId)
                  .filter((t) => !departmentId || !t.departmentId || t.departmentId === departmentId)
                  .map((t) => ({
                  label: `${t.taskName} (${t.minPersons === t.maxPersons ? t.minPersons : `${t.minPersons}-${t.maxPersons}`} persons)`,
                  value: t.taskId,
                }))}
              />
            </Form.Item>
          </Col>
          <Col xs={24} md={8}>
            <Form.Item
              name="startTime"
              label="Start Time"
              rules={[{ required: true, message: "Select start time" }]}
            >
              <TimePicker format="HH:mm" minuteStep={5} style={{ width: "100%" }} needConfirm={false} />
            </Form.Item>
          </Col>
          <Col xs={24} md={8}>
            <Form.Item
              name="estimatedHours"
              label="Estimated Hours"
              rules={[{ required: true, message: "Enter estimated hours" }]}
            >
              <InputNumber min={0.25} max={24} step={0.25} precision={2} style={{ width: "100%" }} />
            </Form.Item>
          </Col>
          <Col xs={24} md={8}>
            <Form.Item label="No of Persons">
              <InputNumber readOnly value={members.length} style={{ width: "100%" }} controls={false} />
            </Form.Item>
          </Col>
        </Row>
      </Form>

      {minPersons != null && maxPersons != null && (
        <Alert
          style={{ marginBottom: 12 }}
          type={sizeProblem ? "warning" : "info"}
          showIcon
          message={
            sizeProblem ??
            `Team size allowed for the selected tasks: ${minPersons === maxPersons ? minPersons : `${minPersons} to ${maxPersons}`}.`
          }
        />
      )}

      {membersLocked && (
        <Alert
          style={{ marginBottom: 12 }}
          type="info"
          showIcon
          message="People have joined or left this task, so the team is changed with Add members / Release on the task row."
        />
      )}

      <Row justify="space-between" align="middle" style={{ marginBottom: 8 }}>
        <Col>
          <Text strong>{membersLocked ? "Team" : "Selected Employee List"} ({members.length})</Text>
        </Col>
        <Col>
          {!membersLocked && (
          <Select
            key={pickerKey}
            style={{ width: 280 }}
            showSearch
            placeholder="Add an in-punch employee"
            optionFilterProp="label"
            options={addableEmployees.map((e) => ({ label: `${e.empNo} - ${e.empName}`, value: e.empNo }))}
            onChange={(empNo: string) => {
              const e = availableEmployees.find((x) => x.empNo === empNo);
              if (e) {
                setMembers((prev) => [
                  ...prev,
                  { empNo: e.empNo, empName: e.empName, shiftWorkingHours: e.shiftWorkingHours ?? null },
                ]);
                setPickerKey((k) => k + 1);
              }
            }}
          />
          )}
        </Col>
      </Row>
      <Table
        size="small"
        rowKey="empNo"
        columns={memberColumns}
        dataSource={members}
        pagination={false}
        scroll={{ x: "max-content", y: 240 }}
      />
    </Modal>
  );
};

export default TaskAssignmentModal;

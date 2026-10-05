import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Button, Card, Modal, Space, Table, Tabs, Tag, Typography } from "antd";
import {
  CheckCircleOutlined,
  DeleteOutlined,
  EditOutlined,
  FormOutlined,
  SwapOutlined,
  UserAddOutlined,
  UsergroupAddOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import toastService from "../../../../utils/toastService";
import { superAdmin } from "../../../../services/api.services";
import { usePermissions } from "../../../../hooks/usePermission";
import TaskAssignmentModal, { TaskAssignmentRecord, TaskEmployeeOption, TaskMemberStint } from "./TaskAssignmentModal";
import TaskCompleteModal from "./TaskCompleteModal";
import AddMembersModal from "./AddMembersModal";
import ReleaseMembersModal from "./ReleaseMembersModal";

const { Text } = Typography;

export interface TaskStats {
  available: number;
  started: number;
  completed: number;
  /** People on any task team (started or completed). */
  persons: number;
}

interface Props {
  /** The page's applied filters; the panel reloads when they change or Apply is pressed. */
  date: dayjs.Dayjs;
  branchId: number | null;
  divisionId: number | null;
  departmentId: number | null;
  searchText: string;
  refreshKey: number;
  /** Reports counts for the page's summary cards. */
  onStats?: (stats: TaskStats) => void;
}

const extract = (res: any): any[] =>
  Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : [];

/**
 * Task Work, mirroring the machine flow: employees are picked and the task is started (tab 1), the
 * running task is completed with its end time and ratings when the work ends (tab 2), and finished
 * tasks are listed (tab 3).
 */
const TaskWorkPanel: React.FC<Props> = ({ date, branchId, divisionId, departmentId, searchText, refreshKey, onStats }) => {
  const { hasPermission } = usePermissions();
  const canAssign = hasPermission("TASK_ASSIGNMENT:CREATE");
  const canUpdate = hasPermission("TASK_ASSIGNMENT:UPDATE");
  const canDelete = hasPermission("TASK_ASSIGNMENT:DELETE");

  const [activeTab, setActiveTab] = useState("unassigned");
  const [available, setAvailable] = useState<TaskEmployeeOption[]>([]);
  const [assignments, setAssignments] = useState<TaskAssignmentRecord[]>([]);
  const [loadingAvailable, setLoadingAvailable] = useState(false);
  const [loadingAssigned, setLoadingAssigned] = useState(false);
  const [selectedKeys, setSelectedKeys] = useState<React.Key[]>([]);
  const [startOpen, setStartOpen] = useState(false);
  const [editing, setEditing] = useState<TaskAssignmentRecord | null>(null);
  const [completing, setCompleting] = useState<TaskAssignmentRecord | null>(null);
  const [addingTo, setAddingTo] = useState<TaskAssignmentRecord | null>(null);
  const [releasing, setReleasing] = useState<{ record: TaskAssignmentRecord; members: TaskMemberStint[] } | null>(null);
  /** Ticked running stints per task, keyed by task id. */
  const [memberSel, setMemberSel] = useState<Record<number, React.Key[]>>({});

  const dateStr = date.format("YYYY-MM-DD");

  const loadAvailable = useCallback(async () => {
    try {
      setLoadingAvailable(true);
      const params: any = {};
      if (branchId) params.branchId = branchId;
      if (divisionId) params.divisionId = divisionId;
      if (departmentId) params.departmentId = departmentId;
      const list: TaskEmployeeOption[] = extract(await superAdmin.getAvailableEmployeesForTask(dateStr, params));
      setAvailable(list);
      // Drop ticks for people who are no longer free (just assigned, or filtered out).
      setSelectedKeys((prev) => prev.filter((k) => list.some((e) => e.empNo === k)));
    } catch (e: any) {
      toastService.error(typeof e === "string" ? e : "Failed to load available employees");
      setAvailable([]);
    } finally {
      setLoadingAvailable(false);
    }
  }, [dateStr, branchId, divisionId, departmentId]);

  const loadAssignments = useCallback(async () => {
    try {
      setLoadingAssigned(true);
      const params: any = {};
      if (divisionId) params.divisionId = divisionId;
      if (departmentId) params.departmentId = departmentId;
      setAssignments(extract(await superAdmin.getTaskAssignments(dateStr, params)));
    } catch (e: any) {
      toastService.error(typeof e === "string" ? e : "Failed to load task assignments");
      setAssignments([]);
    } finally {
      setLoadingAssigned(false);
    }
  }, [dateStr, divisionId, departmentId]);

  const reload = useCallback(() => {
    loadAvailable();
    loadAssignments();
  }, [loadAvailable, loadAssignments]);

  useEffect(() => {
    reload();
    // eslint-disable-next-line
  }, [refreshKey, dateStr]);

  const started = useMemo(() => assignments.filter((a) => a.status === "STARTED"), [assignments]);
  const completed = useMemo(() => assignments.filter((a) => a.status === "COMPLETED"), [assignments]);

  useEffect(() => {
    onStats?.({
      available: available.length,
      started: started.length,
      completed: completed.length,
      persons: assignments.reduce((sum, a) => sum + (a.noOfPersons || 0), 0),
    });
  }, [available, assignments, started, completed, onStats]);

  const visibleAvailable = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) return available;
    return available.filter(
      (e) => e.empNo?.toLowerCase().includes(q) || e.empName?.toLowerCase().includes(q)
    );
  }, [available, searchText]);

  const selectedEmployees = useMemo(
    () => available.filter((e) => selectedKeys.includes(e.empNo)),
    [available, selectedKeys]
  );

  // Deleting a started task removes it; deleting a completed one reopens it (like the machine flow).
  const handleDelete = (record: TaskAssignmentRecord) => {
    const isCompleted = record.status === "COMPLETED";
    Modal.confirm({
      title: isCompleted ? "Reopen this task?" : "Delete this task?",
      content: isCompleted
        ? "The end time, ratings and remarks will be cleared and the task goes back to Task Complete (Ending)."
        : `${record.taskNames || "This team"} (${record.noOfPersons} persons) will be removed and the employees become available again.`,
      okText: isCompleted ? "Yes, Reopen" : "Yes, Delete",
      okButtonProps: { danger: true },
      onOk: async () => {
        try {
          const res = await superAdmin.deleteTaskAssignment(record.id);
          // The API says when some people could not be put back (they started another task meanwhile).
          if (isCompleted && res?.message && res.message.startsWith("Task reopened, but")) {
            toastService.warning(res.message);
          } else {
            toastService.success(isCompleted ? "Task reopened" : "Task deleted");
          }
          reload();
        } catch (e: any) {
          toastService.error(typeof e === "string" ? e : "Failed to update task");
        }
      },
    });
  };

  const availableColumns = [
    { title: "Employee ID", dataIndex: "empNo", key: "empNo" },
    { title: "Employee Name", dataIndex: "empName", key: "empName" },
    { title: "Division", dataIndex: "division", key: "division" },
    { title: "Department", dataIndex: "department", key: "department" },
    { title: "Designation", dataIndex: "designationName", key: "designationName" },
    { title: "Shift", dataIndex: "shiftName", key: "shiftName" },
    { title: "Punch In", dataIndex: "punchInTime", key: "punchInTime" },
    {
      title: "Shift Hours",
      dataIndex: "shiftWorkingHours",
      key: "shiftWorkingHours",
      render: (v: number | null) => (v != null ? `${v} h` : "-"),
    },
    {
      title: "Task Hours Today",
      dataIndex: "taskHoursToday",
      key: "taskHoursToday",
      render: (v: number | null) => `${v ?? 0} h`,
    },
    {
      title: "Shift Left",
      dataIndex: "remainingShiftHours",
      key: "remainingShiftHours",
      render: (v: number | null) => (v != null ? `${v} h` : "-"),
    },
  ];

  const baseColumns = [
    { title: "Task", dataIndex: "taskNames", key: "taskNames" },
    { title: "Division", dataIndex: "divisionName", key: "divisionName", render: (v: string) => v || "-" },
    { title: "Department", dataIndex: "departmentName", key: "departmentName", render: (v: string) => v || "-" },
    { title: "Machines", dataIndex: "machineNames", key: "machineNames", render: (v: string) => v || "-" },
    { title: "Persons", dataIndex: "noOfPersons", key: "noOfPersons" },
    { title: "Est. Hours", dataIndex: "estimatedHours", key: "estimatedHours", render: (v: number) => v ?? "-" },
  ];

  const startedColumns = [
    ...baseColumns,
    { title: "Started At", dataIndex: "startTime", key: "startTime" },
    {
      title: "Status",
      key: "status",
      render: (_: any, r: TaskAssignmentRecord) => (
        <Tag color="warning">In Progress ({r.activeMemberCount} on task)</Tag>
      ),
    },
    {
      title: "Action",
      key: "action",
      render: (_: any, r: TaskAssignmentRecord) => (
        <Space size="small">
          {canUpdate && (
            <Button
              type="text"
              title="Complete task"
              icon={<CheckCircleOutlined style={{ color: "#52c41a", fontSize: 18 }} />}
              onClick={() => setCompleting(r)}
            />
          )}
          {canUpdate && (
            <Button
              type="text"
              title="Edit task details"
              icon={<EditOutlined style={{ color: "#1890ff" }} />}
              onClick={() => {
                setEditing(r);
                setStartOpen(true);
              }}
            />
          )}
          {canDelete && (
            <Button type="text" danger title="Delete" icon={<DeleteOutlined />} onClick={() => handleDelete(r)} />
          )}
        </Space>
      ),
    },
  ];

  const completedColumns = [
    ...baseColumns,
    {
      title: "Time",
      key: "time",
      render: (_: any, r: TaskAssignmentRecord) => `${r.startTime} - ${r.endTime ?? "-"}`,
    },
    { title: "Worked Hours", dataIndex: "workedHours", key: "workedHours", render: (v: number) => v ?? "-" },
    {
      title: "Team Rating",
      dataIndex: "teamRating",
      key: "teamRating",
      render: (v: number | null) => (v != null ? <Tag color="blue">{v}/10</Tag> : "-"),
    },
    { title: "Remarks", dataIndex: "remarks", key: "remarks", render: (v: string) => v || "-" },
    {
      title: "Action",
      key: "action",
      render: (_: any, r: TaskAssignmentRecord) => (
        <Space size="small">
          {canUpdate && (
            <Button
              type="text"
              title="Edit ratings and remarks"
              icon={<FormOutlined style={{ color: "#1890ff", fontSize: 18 }} />}
              onClick={() => setCompleting(r)}
            />
          )}
          {canDelete && (
            <Button type="text" danger title="Reopen" icon={<DeleteOutlined />} onClick={() => handleDelete(r)} />
          )}
        </Space>
      ),
    },
  ];

  const hours = (v?: number | null) => (v != null ? `${v} h` : "-");

  // Time on the task so far for someone still on it. The server records hours only when a stint ends
  // (it keeps no clock or time zone of its own), so the running part is added here from the join time.
  // A join time later on the clock than now means the stint began before midnight.
  const runningHours = (r: TaskAssignmentRecord, m: TaskMemberStint): number => {
    if (!m.active) return 0;
    const today = dayjs().startOf("day");
    const taskDay = dayjs(r.date);
    if (!taskDay.isSame(today, "day") && !taskDay.isSame(today.subtract(1, "day"), "day")) return 0;
    let mins = dayjs().diff(dayjs(m.joinedAt, "HH:mm"), "minute");
    if (mins < 0) mins += 24 * 60;
    return Math.round((mins / 60) * 100) / 100;
  };
  const round2 = (n: number) => Math.round(n * 100) / 100;

  // One row per stint: a person who left and came back (or was moved) has more than one.
  const memberColumnsFor = (r: TaskAssignmentRecord) => [
    { title: "Emp. No.", dataIndex: "empNo", key: "empNo" },
    { title: "Name", dataIndex: "empName", key: "empName" },
    { title: "Joined", dataIndex: "joinedAt", key: "joinedAt" },
    {
      title: "Left",
      dataIndex: "leftAt",
      key: "leftAt",
      render: (v: string | null, m: TaskMemberStint) => (m.active ? <Tag color="processing">On task</Tag> : v ?? "-"),
    },
    {
      title: "Task Hours",
      dataIndex: "taskHours",
      key: "taskHours",
      render: (v: number | null, m: TaskMemberStint) => (m.active ? `${runningHours(r, m)} h so far` : hours(v)),
    },
    { title: "Shift Hours", dataIndex: "shiftWorkingHours", key: "shiftWorkingHours", render: hours },
    {
      title: "Task Hours Today",
      dataIndex: "totalTaskHoursToday",
      key: "totalTaskHoursToday",
      render: (v: number | null, m: TaskMemberStint) => hours(round2((v ?? 0) + runningHours(r, m))),
    },
    {
      title: "Shift Left",
      dataIndex: "remainingShiftHours",
      key: "remainingShiftHours",
      render: (v: number | null, m: TaskMemberStint) =>
        v != null ? hours(Math.max(0, round2(v - runningHours(r, m)))) : "-",
    },
    { title: "Rating", dataIndex: "rating", key: "rating", render: (v: number | null) => (v != null ? `${v}/10` : "-") },
  ];

  const stintKey = (m: TaskMemberStint) => `${m.empNo}@${m.joinedAt}`;

  const openRelease = (r: TaskAssignmentRecord, keys: React.Key[]) => {
    const people = r.members.filter((m) => m.active && keys.includes(stintKey(m)));
    if (people.length) setReleasing({ record: r, members: people });
  };

  const expandable = {
    expandedRowRender: (r: TaskAssignmentRecord) => {
      const running = r.status === "STARTED" && canUpdate;
      const selected = memberSel[r.id] || [];
      return (
        <>
          {running && (
            <Space style={{ marginBottom: 8 }}>
              <Button size="small" icon={<UserAddOutlined />} onClick={() => setAddingTo(r)}>
                Add members
              </Button>
              <Button
                size="small"
                icon={<SwapOutlined />}
                disabled={selected.length === 0}
                onClick={() => openRelease(r, selected)}
              >
                Release / Switch selected{selected.length ? ` (${selected.length})` : ""}
              </Button>
            </Space>
          )}
          <Table
            size="small"
            rowKey={stintKey}
            columns={memberColumnsFor(r)}
            dataSource={r.members}
            pagination={false}
            rowSelection={
              running
                ? {
                    selectedRowKeys: selected,
                    onChange: (keys) => setMemberSel((prev) => ({ ...prev, [r.id]: keys })),
                    getCheckboxProps: (m: TaskMemberStint) => ({ disabled: !m.active }),
                  }
                : undefined
            }
            scroll={{ x: "max-content" }}
          />
        </>
      );
    },
  };

  const pagination = (label: string) => ({
    defaultPageSize: 10,
    showSizeChanger: true,
    pageSizeOptions: ["10", "20", "50", "100"],
    showTotal: (total: number, range: [number, number]) => `${range[0]}-${range[1]} of ${total} ${label}`,
  });

  return (
    <Card variant="borderless" className="tabs-card">
      <Tabs
        activeKey={activeTab}
        onChange={setActiveTab}
        tabBarExtraContent={
          canAssign && activeTab === "unassigned" ? (
            <Button
              type="primary"
              icon={<UsergroupAddOutlined />}
              disabled={selectedKeys.length === 0}
              onClick={() => {
                setEditing(null);
                setStartOpen(true);
              }}
            >
              Start Task{selectedKeys.length ? ` (${selectedKeys.length})` : ""}
            </Button>
          ) : null
        }
        items={[
          {
            key: "unassigned",
            label: "Task Assign (Starting)",
            children: (
              <>
                <Text type="secondary" style={{ display: "block", marginBottom: 8 }}>
                  Employees who punched in and are not on a machine job or a running task, and still have shift
                  hours left. People released from a task show up here again. Tick one or more and press Start Task.
                </Text>
                <Table
                  rowKey="empNo"
                  columns={availableColumns}
                  dataSource={visibleAvailable}
                  loading={loadingAvailable}
                  rowSelection={
                    canAssign
                      ? {
                          selectedRowKeys: selectedKeys,
                          onChange: setSelectedKeys,
                          preserveSelectedRowKeys: true,
                          selections: [Table.SELECTION_ALL, Table.SELECTION_INVERT, Table.SELECTION_NONE],
                        }
                      : undefined
                  }
                  pagination={pagination("employees")}
                  scroll={{ x: "max-content" }}
                />
              </>
            ),
          },
          {
            key: "started",
            label: `Task Complete (Ending) (${started.length})`,
            children: (
              <Table
                rowKey="id"
                columns={startedColumns}
                dataSource={started}
                loading={loadingAssigned}
                expandable={expandable}
                pagination={pagination("tasks")}
                scroll={{ x: "max-content" }}
              />
            ),
          },
          {
            key: "completed",
            label: `Task Completed (${completed.length})`,
            children: (
              <Table
                rowKey="id"
                columns={completedColumns}
                dataSource={completed}
                loading={loadingAssigned}
                expandable={expandable}
                pagination={pagination("tasks")}
                scroll={{ x: "max-content" }}
              />
            ),
          },
        ]}
      />

      <TaskAssignmentModal
        open={startOpen}
        date={date}
        selectedEmployees={selectedEmployees}
        availableEmployees={available}
        editing={editing}
        defaultDivisionId={divisionId}
        defaultDepartmentId={departmentId}
        onClose={() => setStartOpen(false)}
        onSaved={() => {
          setSelectedKeys([]);
          reload();
          setActiveTab("started");
        }}
      />

      <AddMembersModal
        open={addingTo !== null}
        record={addingTo}
        availableEmployees={available}
        onClose={() => setAddingTo(null)}
        onSaved={() => {
          setMemberSel({});
          reload();
        }}
      />

      <ReleaseMembersModal
        open={releasing !== null}
        record={releasing?.record ?? null}
        members={releasing?.members ?? []}
        otherRunning={started.filter((t) => t.id !== releasing?.record.id)}
        onClose={() => setReleasing(null)}
        onSaved={() => {
          setMemberSel({});
          reload();
        }}
      />

      <TaskCompleteModal
        open={completing !== null}
        record={completing}
        onClose={() => setCompleting(null)}
        onSaved={() => {
          setMemberSel({});
          reload();
          setActiveTab("completed");
        }}
      />
    </Card>
  );
};

export default TaskWorkPanel;

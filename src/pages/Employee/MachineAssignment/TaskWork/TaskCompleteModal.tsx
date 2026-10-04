import React, { useEffect, useState } from "react";
import { Alert, Col, Descriptions, Form, Input, InputNumber, Modal, Row, Table, TimePicker, Typography } from "antd";
import dayjs from "dayjs";
import toastService from "../../../../utils/toastService";
import { superAdmin } from "../../../../services/api.services";
import type { TaskAssignmentRecord } from "./TaskAssignmentModal";

const { Text } = Typography;

interface MemberRating {
  empNo: string;
  empName?: string;
  shiftWorkingHours?: number | null;
  rating: number | null;
}

interface Props {
  open: boolean;
  /** The started team being completed, or a completed one whose record is being changed. */
  record: TaskAssignmentRecord | null;
  onClose: () => void;
  onSaved: () => void;
}

const hoursBetween = (start?: dayjs.Dayjs | null, end?: dayjs.Dayjs | null): number | null => {
  if (!start || !end) return null;
  const mins = end.diff(start, "minute");
  return mins > 0 ? Math.round((mins / 60) * 100) / 100 : null;
};

/**
 * Completing a task team (phase 2): end time, worked hours (calculated), team rating, remarks and a
 * rating per person. Filling the team rating copies it to every person; each can then be changed.
 */
const TaskCompleteModal: React.FC<Props> = ({ open, record, onClose, onSaved }) => {
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);
  const [members, setMembers] = useState<MemberRating[]>([]);

  const endTime = Form.useWatch("endTime", form);
  const start = record ? dayjs(record.startTime, "HH:mm") : null;
  const workedHours = hoursBetween(start, endTime);
  const completed = record?.status === "COMPLETED";
  const estimated = Number(record?.estimatedHours ?? 0);
  const overrun = workedHours != null && estimated > 0 && workedHours > estimated ? workedHours - estimated : 0;

  useEffect(() => {
    if (!open || !record) return;
    form.resetFields();
    form.setFieldsValue({
      endTime: record.endTime ? dayjs(record.endTime, "HH:mm") : undefined,
      teamRating: record.teamRating ?? undefined,
      remarks: record.remarks ?? undefined,
    });
    setMembers(
      record.members.map((m) => ({
        empNo: m.empNo,
        empName: m.empName,
        shiftWorkingHours: m.shiftWorkingHours ?? null,
        rating: m.rating ?? null,
      }))
    );
    // eslint-disable-next-line
  }, [open, record]);

  const handleSave = async () => {
    if (!record) return;
    let values: any;
    try {
      values = await form.validateFields();
    } catch {
      return;
    }
    if (workedHours == null) {
      toastService.error("End time must be after the start time");
      return;
    }
    try {
      setSaving(true);
      await superAdmin.completeTaskAssignment(record.id, {
        endTime: values.endTime.format("HH:mm"),
        teamRating: values.teamRating ?? null,
        remarks: values.remarks?.trim() || null,
        memberRatings: members.map((m) => ({ empNo: m.empNo, rating: m.rating })),
      });
      toastService.success(completed ? "Task record updated" : "Task completed successfully");
      onSaved();
      onClose();
    } catch (e: any) {
      toastService.error(typeof e === "string" ? e : e?.message || "Failed to complete task");
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    { title: "Emp. No.", dataIndex: "empNo", key: "empNo" },
    { title: "Name", dataIndex: "empName", key: "empName" },
    {
      title: "Rating (0-10)",
      key: "rating",
      render: (_: any, row: MemberRating) => (
        <InputNumber
          min={0}
          max={10}
          step={0.5}
          precision={1}
          value={row.rating ?? undefined}
          onChange={(v) =>
            setMembers((prev) => prev.map((m) => (m.empNo === row.empNo ? { ...m, rating: v ?? null } : m)))
          }
        />
      ),
    },
    {
      title: "Shift Working Hours",
      dataIndex: "shiftWorkingHours",
      key: "shiftWorkingHours",
      render: (v: number | null) => (v != null ? v : "-"),
    },
  ];

  return (
    <Modal
      title={completed ? "Edit Completed Task" : "Complete Task"}
      open={open}
      onCancel={onClose}
      onOk={handleSave}
      okText={completed ? "Update" : "Complete Task"}
      confirmLoading={saving}
      width={820}
      destroyOnHidden
      maskClosable={false}
    >
      {record && (
        <Descriptions size="small" column={{ xs: 1, md: 2 }} style={{ marginBottom: 16 }} bordered>
          <Descriptions.Item label="Task">{record.taskNames || "-"}</Descriptions.Item>
          <Descriptions.Item label="Machines">{record.machineNames || "-"}</Descriptions.Item>
          <Descriptions.Item label="Division / Department">
            {[record.divisionName, record.departmentName].filter(Boolean).join(" / ") || "-"}
          </Descriptions.Item>
          <Descriptions.Item label="Started / Estimated">
            {record.startTime} / {record.estimatedHours ?? "-"} h
          </Descriptions.Item>
        </Descriptions>
      )}

      <Form form={form} layout="vertical">
        <Row gutter={16}>
          <Col xs={12} md={6}>
            <Form.Item
              name="endTime"
              label="End Time"
              rules={[
                { required: true, message: "Select end time" },
                () => ({
                  validator(_, value) {
                    if (!value || !start || value.isAfter(start)) return Promise.resolve();
                    return Promise.reject(new Error(`End time must be after ${record?.startTime}`));
                  },
                }),
              ]}
            >
              <TimePicker format="HH:mm" minuteStep={5} style={{ width: "100%" }} needConfirm={false} />
            </Form.Item>
          </Col>
          <Col xs={12} md={6}>
            <Form.Item label="Worked Hours">
              <Input readOnly value={workedHours != null ? workedHours.toFixed(2) : "-"} />
            </Form.Item>
          </Col>
          <Col xs={12} md={6}>
            <Form.Item name="teamRating" label="Team Rating (0-10)">
              <InputNumber
                min={0}
                max={10}
                step={0.5}
                precision={1}
                style={{ width: "100%" }}
                onChange={(v) => {
                  // The team rating is the starting point for everyone; individual ratings can still be changed.
                  setMembers((prev) => prev.map((m) => ({ ...m, rating: v ?? null })));
                }}
              />
            </Form.Item>
          </Col>
          <Col xs={24} md={24}>
            <Form.Item name="remarks" label="Remarks" rules={[{ max: 500, message: "Maximum 500 characters" }]}>
              <Input placeholder="Remarks" />
            </Form.Item>
          </Col>
        </Row>
      </Form>

      <Alert
        style={{ marginBottom: 12 }}
        type="info"
        showIcon
        message="Entering the team rating fills every employee's rating. You can then change any individual rating."
        description={
          overrun > 0
            ? `The team took ${overrun.toFixed(2)} h more than the ${estimated} h estimated, so each person's efficiency is reduced to ${Math.round((estimated / (workedHours as number)) * 100)}% of what their rating gives. The rating you enter is saved as typed.`
            : "Efficiency is the rating x 10. If the team takes longer than the estimated hours it is reduced in proportion; finishing early does not raise it."
        }
      />
      <Text strong style={{ display: "block", marginBottom: 8 }}>
        Employee Ratings ({members.length})
      </Text>
      <Table
        size="small"
        rowKey="empNo"
        columns={columns}
        dataSource={members}
        pagination={false}
        scroll={{ x: "max-content", y: 260 }}
      />
    </Modal>
  );
};

export default TaskCompleteModal;

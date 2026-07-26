import React, { useState, useEffect } from "react";
import { Modal, Form, Input, TimePicker, InputNumber, Switch, Button, Space, Row, Col, Typography } from "antd";
import { SaveOutlined } from "@ant-design/icons";
import { useAuth } from "../../../route/AppContext";
import { superAdmin } from "../../../services/api.services";
import toastService from "../../../utils/toastService";
import dayjs from "dayjs";
import customParseFormat from "dayjs/plugin/customParseFormat";
dayjs.extend(customParseFormat);

// Shared interface - updated to match backend API response
export interface ShiftRow {
  shiftId: number; // Backend uses shiftId (not id)
  shiftCode: string; // UNIQUE identifier - required by backend
  shiftName: string;
  startTime: string; // HH:mm format
  endTime: string; // HH:mm format
  graceInTime?: string; // HH:mm format - optional
  graceOutTime?: string; // HH:mm format - optional
  workDurationMins?: number; // Expected work duration in minutes
  breakDurationMins?: number; // Break duration in minutes
  earlyInMins?: number; // Minutes before shift start that punch-in is allowed
  earlyOutMins?: number; // Minutes before shift end that punch-out is allowed
  // Legacy fields (still supported by backend)
  inPunchTime?: string; // HH:mm format - legacy
  outPunchTime?: string; // HH:mm format - legacy
  shiftInMinutes?: number; // Legacy
  status?: number; // Legacy status field
  isActive: boolean; // Active/Inactive flag - primary status field
  createdBy?: string;
  createdDateTime?: string;
  updatedBy?: string;
  updatedDateTime?: string;
}

interface ShiftModalProps {
  open: boolean;
  mode: "add" | "edit";
  data?: ShiftRow | null;
  orgId: number;
  onCancel: () => void;
  onSave: () => void;
}

const AddEditShiftModal: React.FC<ShiftModalProps> = ({ open, mode, data, onCancel, onSave }) => {
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);
  const { user } = useAuth();

  const startTime = Form.useWatch('startTime', form);
  const endTime = Form.useWatch('endTime', form);
  
  const inPunchTime = Form.useWatch('inPunchTime', form);
  const outPunchTime = Form.useWatch('outPunchTime', form);

  // Auto-calculate Work Duration (Minutes)
  useEffect(() => {
    if (startTime && endTime) {
      let diff = endTime.diff(startTime, 'minute');
      if (diff < 0) {
        diff += 24 * 60;
      }
      form.setFieldsValue({
        workDurationMins: diff,
      });
    }
  }, [startTime, endTime, form]);

  // Auto-calculate Shift Duration (Legacy)
  useEffect(() => {
    if (inPunchTime && outPunchTime) {
      let diff = outPunchTime.diff(inPunchTime, 'minute');
      if (diff < 0) {
        diff += 24 * 60;
      }
      form.setFieldsValue({
        shiftInMinutes: diff,
      });
    }
  }, [inPunchTime, outPunchTime, form]);

  useEffect(() => {
    if (open) {
      if (mode === "edit" && data) {
        // Helper to parse time string - handles undefined/null values
        const parseTime = (timeStr: string | undefined) => {
          if (!timeStr) return null;
          // Handle potential full ISO string or just time string, try simplest first
          return dayjs(timeStr, "HH:mm");
        };

        form.setFieldsValue({
          shiftId: data.shiftId,
          shiftCode: data.shiftCode,
          shiftName: data.shiftName,
          startTime: parseTime(data.startTime),
          endTime: parseTime(data.endTime),
          graceInTime: data.graceInTime ? parseTime(data.graceInTime) : null,
          graceOutTime: data.graceOutTime ? parseTime(data.graceOutTime) : null,
          workDurationMins: data.workDurationMins,
          breakDurationMins: data.breakDurationMins || 0,
          earlyInMins: data.earlyInMins ?? null,
          earlyOutMins: data.earlyOutMins ?? null,
          // Legacy fields
          inPunchTime: data.inPunchTime ? parseTime(data.inPunchTime) : null,
          outPunchTime: data.outPunchTime ? parseTime(data.outPunchTime) : null,
          shiftInMinutes: data.shiftInMinutes,
          isActive: data.isActive,
        });
      } else {
        // For add mode, reset all fields
        form.resetFields();
        form.setFieldsValue({
          isActive: true, // Set default to active
          breakDurationMins: 0, // Default break duration
        });
      }
    }
  }, [open, mode, data, form]);

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      setSubmitting(true);

      const formatTime = (time: any) => time ? time.format("HH:mm") : null;

      const shiftPayload = {
        ...(mode === "edit" && { shiftId: data?.shiftId }),
        shiftCode: values.shiftCode, // REQUIRED - unique identifier
        shiftName: values.shiftName,
        startTime: formatTime(values.startTime), // REQUIRED
        endTime: formatTime(values.endTime), // REQUIRED
        graceInTime: formatTime(values.graceInTime), // Optional
        graceOutTime: formatTime(values.graceOutTime), // Optional
        workDurationMins: values.workDurationMins ? Number(values.workDurationMins) : null,
        breakDurationMins: values.breakDurationMins ? Number(values.breakDurationMins) : 0,
        earlyInMins: values.earlyInMins != null ? Number(values.earlyInMins) : null,
        earlyOutMins: values.earlyOutMins != null ? Number(values.earlyOutMins) : null,
        isActive: values.isActive !== undefined ? values.isActive : true,
        // Legacy fields (still supported by backend)
        inPunchTime: formatTime(values.inPunchTime),
        outPunchTime: formatTime(values.outPunchTime),
        shiftInMinutes: values.shiftInMinutes ? Number(values.shiftInMinutes) : null,
      };

      let response;
      if (mode === "add") {
        response = await superAdmin.insertShift(shiftPayload);
      } else {
        response = await superAdmin.updateShift(data?.shiftId!, shiftPayload);
      }

      // Check success based on common patterns
      if (response && (response.status === true || response.status === "success" || response.message)) {
        toastService.success(
          mode === "add"
            ? "Shift added successfully"
            : "Shift updated successfully"
        );
        onSave();
        onCancel();
      } else {
        toastService.error(response?.errmessage || "Shift save failed");
      }

    } catch (err: any) {
      if (err?.errorFields) {
        toastService.warning("Please check the form for errors and try again.");
        return;
      }
      // Display the actual error message from the API (e.g., duplicate shift message)
      const errorMessage = err?.response?.data?.message || err?.message || "Shift save failed";
      toastService.error(errorMessage);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      title={mode === "add" ? "Add Shift" : "Edit Shift"}
      open={open}
      onCancel={onCancel}
      width={800}
      destroyOnHidden
      maskClosable={false}
      forceRender={true}
      footer={
        <Space>
          <Button onClick={onCancel}>Cancel</Button>
          <Button type="primary" icon={<SaveOutlined />} loading={submitting} onClick={handleSubmit}>
            {mode === "add" ? "Add Shift" : "Update Shift"}
          </Button>
        </Space>
      }
    >
      <Form
        form={form}
        layout="vertical"
        requiredMark={false}
        style={{ marginTop: 16 }}
        onKeyDown={(e) => e.key === 'Enter' && handleSubmit()}
      >
        <Row gutter={16}>
          <Col span={12}>
            <Form.Item
              label="Shift Code"
              name="shiftCode"
              rules={[
                { required: true, message: "Please enter shift code" },
                { max: 20, message: "Shift code must be max 20 characters" },
                { pattern: /^[A-Za-z0-9-_]+$/, message: "Use letters, numbers, hyphens, and underscores only" }
              ]}
              tooltip="Unique identifier (e.g., DAY-SHIFT, NIGHT-01). Cannot be changed after creation."
            >
              <Input
                placeholder="e.g., DAY-SHIFT"
                disabled={mode === "edit"}
                style={{ textTransform: 'uppercase' }}
              />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item
              label="Shift Name"
              name="shiftName"
              rules={[
                { required: true, message: "Please enter shift name" },
                { max: 100, message: "Shift name must be max 100 characters" }
              ]}
            >
              <Input placeholder="e.g., Day Shift (9 AM - 6 PM)" />
            </Form.Item>
          </Col>
        </Row>

        <Row gutter={16}>
          <Col span={24}>
            <Form.Item label="Active Status" name="isActive" valuePropName="checked" initialValue={true}>
              <Switch checkedChildren="Active" unCheckedChildren="Inactive" />
            </Form.Item>
          </Col>
        </Row>

        <Row gutter={16}>
          <Col span={8}>
            <Form.Item
              label="Start Time"
              name="startTime"
              rules={[{ required: true, message: "Select start time" }]}
              tooltip="Official shift start time"
            >
              <TimePicker format="HH:mm" style={{ width: "100%" }} placeholder="09:00" />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item
              label="End Time"
              name="endTime"
              rules={[{ required: true, message: "Select end time" }]}
              tooltip="Official shift end time"
            >
              <TimePicker format="HH:mm" style={{ width: "100%" }} placeholder="18:00" />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item
              label="Work Duration (Minutes)"
              name="workDurationMins"
              rules={[{ required: true, message: "Please enter work duration" }]}
              tooltip="Expected working hours in minutes (e.g., 480 = 8 hours)"
            >
              <InputNumber style={{ width: "100%" }} min={0} placeholder="e.g., 480" />
            </Form.Item>
          </Col>
        </Row>

        <Row gutter={16}>
          <Col span={12}>
            <Form.Item
              label="Grace In Time"
              name="graceInTime"
              tooltip="Employees are NOT marked late if they punch in before this time (e.g., 09:15)"
            >
              <TimePicker format="HH:mm" style={{ width: "100%" }} placeholder="Optional" />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item
              label="Grace Out Time"
              name="graceOutTime"
              tooltip="Employees are NOT marked for early exit if they punch out after this time (e.g., 17:45)"
            >
              <TimePicker format="HH:mm" style={{ width: "100%" }} placeholder="Optional" />
            </Form.Item>
          </Col>
        </Row>

        <Row gutter={16}>
          <Col span={8}>
            <Form.Item
              label="Break Duration (Minutes)"
              name="breakDurationMins"
              rules={[{ required: true, message: "Please enter break duration" }]}
              tooltip="Total break time in minutes (e.g., 60 = 1 hour lunch break)"
            >
              <InputNumber style={{ width: "100%" }} min={0} placeholder="e.g., 60" />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item
              label="Early Punch-In (Minutes)"
              name="earlyInMins"
              tooltip="How many minutes BEFORE shift start an employee can punch in. Leave empty for no restriction."
            >
              <InputNumber style={{ width: "100%" }} min={0} placeholder="e.g., 30" />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item
              label="Early Punch-Out (Minutes)"
              name="earlyOutMins"
              tooltip="How many minutes BEFORE shift end an employee can punch out. Leave empty for no restriction."
            >
              <InputNumber style={{ width: "100%" }} min={0} placeholder="e.g., 15" />
            </Form.Item>
          </Col>
        </Row>

        {/* Legacy Fields - Keep for backward compatibility */}
        <Row gutter={16} style={{ marginTop: 16 }}>
          <Col span={24}>
            <Typography.Text type="secondary" style={{ fontSize: '12px' }}>
              <strong>Legacy Fields (Required):</strong>
            </Typography.Text>
          </Col>
        </Row>
        <Row gutter={16}>
          <Col span={8}>
            <Form.Item
              label="In Punch Time (Legacy)"
              name="inPunchTime"
              rules={[{ required: true, message: "Please select in punch time" }]}
            >
              <TimePicker format="HH:mm" style={{ width: "100%" }} placeholder="HH:mm" />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item
              label="Out Punch Time (Legacy)"
              name="outPunchTime"
              rules={[{ required: true, message: "Please select out punch time" }]}
            >
              <TimePicker format="HH:mm" style={{ width: "100%" }} placeholder="HH:mm" />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item
              label="Shift Duration (Legacy)"
              name="shiftInMinutes"
              rules={[{ required: true, message: "Please enter shift duration" }]}
            >
              <InputNumber style={{ width: "100%" }} min={0} placeholder="e.g., 480" />
            </Form.Item>
          </Col>
        </Row>
      </Form>
    </Modal>
  );
};

export default AddEditShiftModal;

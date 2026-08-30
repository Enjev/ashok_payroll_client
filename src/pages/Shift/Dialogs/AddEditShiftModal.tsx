import React, { useState, useEffect } from "react";
import { Modal, Form, Input, TimePicker, InputNumber, Switch, Button, Space, Row, Col, Typography, Select, Alert, Divider } from "antd";
import { SaveOutlined } from "@ant-design/icons";
import { useAuth } from "../../../route/AppContext";
import { superAdmin, shiftRotationService } from "../../../services/api.services";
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
  lateOutMins?: number; // Minutes after shift end that punch-out is allowed
  isNextDay?: boolean; // True if shift ends on next calendar day
  isRotational?: boolean; // True if employees on this shift move on the rotation weekday
  rotationWeekday?: string; // MONDAY..SUNDAY - shared by every rotational shift
  passesOnToShiftId?: number; // The shift employees move to on the rotation weekday
  passesOnToShiftCode?: string;
  passesOnToShiftName?: string;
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

  const isNextDay = Form.useWatch('isNextDay', form);
  const breakDurationMins = Form.useWatch('breakDurationMins', form);
  const isRotational = Form.useWatch('isRotational', form);

  // Other shifts are needed for two reasons: they populate the "Passes on to" picker, and their
  // count decides whether Rotational can be switched on at all — rotation moves an employee from
  // one shift to another, so a second shift has to exist first.
  const [otherShifts, setOtherShifts] = useState<ShiftRow[]>([]);
  const [establishedWeekday, setEstablishedWeekday] = useState<string | null>(null);
  const [shiftsLoading, setShiftsLoading] = useState(false);
  // Set when the rotation endpoints aren't reachable — usually a UI pointed at an API build that
  // predates rotation, which otherwise looks identical to "you only have one shift".
  const [rotationUnavailable, setRotationUnavailable] = useState(false);

  const WEEKDAYS = [
    { value: 'MONDAY', label: 'Monday' },
    { value: 'TUESDAY', label: 'Tuesday' },
    { value: 'WEDNESDAY', label: 'Wednesday' },
    { value: 'THURSDAY', label: 'Thursday' },
    { value: 'FRIDAY', label: 'Friday' },
    { value: 'SATURDAY', label: 'Saturday' },
    { value: 'SUNDAY', label: 'Sunday' },
  ];

  // Every rotational shift has to hand over on the same day, so once one is set the rest inherit
  // it and the picker is read-only. Changing it means changing it on all of them together.
  const weekdayLocked = !!establishedWeekday;
  const canEnableRotation = otherShifts.length > 0;

  // When the rotation day is inherited, put it in the form so the disabled picker shows the real
  // day. Without this, toggling a fixed shift to Rotational leaves the field reading "Select a
  // day" while disabled — which looks like a required field you are not allowed to fill.
  useEffect(() => {
    if (isRotational && establishedWeekday && !form.getFieldValue('rotationWeekday')) {
      form.setFieldsValue({ rotationWeekday: establishedWeekday });
    }
  }, [isRotational, establishedWeekday, form]);

  // Live preview for UI only (Backend recalculates autoritatively)
  useEffect(() => {
    if (startTime && endTime) {
      let diff = endTime.diff(startTime, 'minute');
      
      // If Next Day is checked, or if time wraps around past midnight, add 24 hours
      if (isNextDay || diff < 0) {
        diff += 24 * 60;
      }

      let netWorkMins = diff - (breakDurationMins || 0);
      if (netWorkMins < 0) netWorkMins = 0;

      form.setFieldsValue({
        workDurationMins: netWorkMins,
      });
    } else {
      form.setFieldsValue({ workDurationMins: null });
    }
  }, [startTime, endTime, isNextDay, breakDurationMins, form]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    const loadRotationContext = async () => {
      setShiftsLoading(true);
      try {
        const [shiftsRes, statusRes] = await Promise.all([
          superAdmin.getActiveShiftList().catch(() => null),
          shiftRotationService.getStatus().catch(() => null),
        ]);
        if (cancelled) return;

        // A missing status means the API has no rotation support (or is unreachable). Say so
        // rather than leaving the reader to guess why the toggle won't move.
        setRotationUnavailable(statusRes == null);

        const list: ShiftRow[] = (shiftsRes?.data ?? shiftsRes ?? []) as ShiftRow[];
        // A shift can never pass on to itself, so it is not offered as a target.
        setOtherShifts(
          (Array.isArray(list) ? list : []).filter(
            (sh) => !(mode === "edit" && data && sh.shiftId === data.shiftId)
          )
        );

        const status = statusRes?.data ?? statusRes ?? null;
        const weekdayFromOthers =
          status?.rotationWeekday && !(mode === "edit" && data?.rotationWeekday && status.rotationalShiftCount === 1)
            ? status.rotationWeekday
            : null;
        setEstablishedWeekday(weekdayFromOthers);
      } finally {
        if (!cancelled) setShiftsLoading(false);
      }
    };

    loadRotationContext();
    return () => { cancelled = true; };
  }, [open, mode, data]);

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
          lateOutMins: data.lateOutMins ?? null,
          isActive: data.isActive,
          isNextDay: data.isNextDay ?? false,
          isRotational: data.isRotational ?? false,
          rotationWeekday: data.rotationWeekday ?? null,
          passesOnToShiftId: data.passesOnToShiftId ?? null,
        });
      } else {
        // For add mode, reset all fields
        form.resetFields();
        form.setFieldsValue({
          isActive: true, // Set default to active
          isNextDay: false, // Default same day
          breakDurationMins: 0, // Default break duration
          isRotational: false, // A new shift is fixed until somebody opts it into the rotation
          rotationWeekday: null,
          passesOnToShiftId: null,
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
        lateOutMins: values.lateOutMins != null ? Number(values.lateOutMins) : null,
        status: values.isActive !== undefined ? (values.isActive ? 1 : 0) : 1,
        isActive: values.isActive !== undefined ? values.isActive : true,
        isNextDay: values.isNextDay !== undefined ? values.isNextDay : false,
        isRotational: values.isRotational === true,
        // Left blank when the day is inherited — the API resolves it from the other rotational
        // shifts, so the form never has to guess and the two can't drift apart.
        rotationWeekday: values.isRotational === true ? (values.rotationWeekday || null) : null,
        passesOnToShiftId: values.isRotational === true ? (values.passesOnToShiftId ?? null) : null,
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
          <Col span={12}>
            <Form.Item label="Active Status" name="isActive" valuePropName="checked" initialValue={true}>
              <Switch checkedChildren="Active" unCheckedChildren="Inactive" />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item label="Ends on Next Day" name="isNextDay" valuePropName="checked" initialValue={false} tooltip="Enable if the shift crosses midnight (e.g. 10:00 PM to 06:00 AM)">
              <Switch checkedChildren="Next Day" unCheckedChildren="Same Day" />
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
              <TimePicker use12Hours format="hh:mm A" style={{ width: "100%" }} placeholder="09:00 AM" />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item
              label="End Time"
              name="endTime"
              rules={[{ required: true, message: "Select end time" }]}
              tooltip="Official shift end time"
            >
              <TimePicker use12Hours format="hh:mm A" style={{ width: "100%" }} placeholder="06:00 PM" />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item
              label="Work Duration (Minutes)"
              name="workDurationMins"
              tooltip="Calculated automatically by the system upon saving."
            >
              <InputNumber style={{ width: "100%" }} placeholder="Auto-calculated" disabled={true} />
            </Form.Item>
          </Col>
        </Row>

        <Row gutter={16}>
          <Col span={8}>
            <Form.Item
              label="Grace In Time"
              name="graceInTime"
              tooltip="Employees are NOT marked late if they punch in before this time (e.g., 09:15)"
            >
              <TimePicker use12Hours format="hh:mm A" style={{ width: "100%" }} placeholder="Optional" />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item
              label="Grace Out Time"
              name="graceOutTime"
              tooltip="Employees are NOT marked for early exit if they punch out after this time (e.g., 17:45)"
            >
              <TimePicker use12Hours format="hh:mm A" style={{ width: "100%" }} placeholder="Optional" />
            </Form.Item>
          </Col>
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
        </Row>

        <Row gutter={16}>
          <Col span={12}>
            <Form.Item
              label="Early Punch-In (Minutes)"
              name="earlyInMins"
              tooltip="How many minutes BEFORE shift start an employee can punch in. Leave empty for no restriction."
            >
              <InputNumber style={{ width: "100%" }} min={0} placeholder="e.g., 30" />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item
              label="Late Punch-Out (Minutes)"
              name="lateOutMins"
              tooltip="How many minutes AFTER shift end an employee can punch out. Leave empty for no restriction."
            >
              <InputNumber style={{ width: "100%" }} min={0} placeholder="e.g., 15" />
            </Form.Item>
          </Col>
        </Row>

        <Divider orientation="left" plain style={{ marginTop: 4, marginBottom: 16 }}>
          <Typography.Text type="secondary" style={{ fontSize: 12, letterSpacing: '0.06em' }}>
            ROTATION
          </Typography.Text>
        </Divider>

        <Row gutter={16}>
          <Col span={8}>
            <Form.Item
              label="Rotational"
              name="isRotational"
              valuePropName="checked"
              initialValue={false}
              tooltip={
                canEnableRotation
                  ? "Employees on this shift move to the shift below on the rotation day. Leave off for a fixed shift such as General."
                  : "Rotation needs a second shift to move employees to. Create another shift first."
              }
            >
              <Switch
                checkedChildren="Rotational"
                unCheckedChildren="Fixed"
                disabled={!canEnableRotation || shiftsLoading || rotationUnavailable}
              />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item
              label="Rotation Day"
              name="rotationWeekday"
              rules={[
                {
                  // Only the shift that starts the rotation has to choose the day; the rest inherit it.
                  required: isRotational === true && !weekdayLocked,
                  message: "Pick the weekday the rotation happens on",
                },
              ]}
              tooltip={
                weekdayLocked
                  ? "Already set by the other rotational shifts. To change it, change it on all of them together."
                  : "The weekday every rotating employee moves to their next shift. This applies to the whole rotation."
              }
              extra={
                weekdayLocked && isRotational
                  ? <Typography.Text type="secondary" style={{ fontSize: 11 }}>Inherited from the rotation</Typography.Text>
                  : undefined
              }
            >
              <Select
                placeholder={isRotational ? "Select a day" : "—"}
                options={WEEKDAYS}
                allowClear
                disabled={!isRotational || weekdayLocked}
              />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item
              label="Passes On To"
              name="passesOnToShiftId"
              tooltip="The shift an employee on this shift moves to on the rotation day."
            >
              <Select
                placeholder={isRotational ? "Select a shift" : "—"}
                allowClear
                showSearch
                optionFilterProp="label"
                loading={shiftsLoading}
                disabled={!isRotational}
                options={otherShifts.map((sh) => ({
                  value: sh.shiftId,
                  label: `${sh.shiftName} (${sh.shiftCode})`,
                }))}
              />
            </Form.Item>
          </Col>
        </Row>

        {isRotational && (
          <Alert
            type="info"
            showIcon
            style={{ marginBottom: 8 }}
            message="The rotation runs once the loop closes"
            description={
              "Following “Passes on to” from every rotational shift has to come back to where it "
              + "started. Until it does, the rotation stays off and the shift list shows what is "
              + "still missing — so you can set this up across several saves safely."
            }
          />
        )}

        {rotationUnavailable && (
          <Alert
            type="error"
            showIcon
            style={{ marginBottom: 8 }}
            message="This API build does not support shift rotation"
            description={
              "The rotation fields are shown but cannot be saved — the server did not answer "
              + "/shifts/rotation/status. This usually means the UI is pointed at an older API. "
              + "Check REACT_APP_API_BASE_URL and restart the API on that port."
            }
          />
        )}

        {!canEnableRotation && !rotationUnavailable && !shiftsLoading && (
          <Alert
            type="warning"
            showIcon
            style={{ marginBottom: 8 }}
            message="This is your only shift, so it has to be a fixed shift"
            description="Rotation moves an employee from one shift to another. Create a second shift, then come back and mark both rotational."
          />
        )}

      </Form>
    </Modal>
  );
};

export default AddEditShiftModal;

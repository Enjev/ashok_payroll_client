import React, { useEffect } from "react";
import { Modal, Form, Input, InputNumber, Switch, Row, Col } from "antd";
import toastService from "../../../utils/toastService";
import { leaveService } from "../../../services/api.services";

export interface LeaveTypeRow {
  key?: number;
  leaveTypeId?: number;
  leaveCode: string;
  leaveName: string;
  isPaid: boolean;
  yearlyQuota: number;
  isCarryForward: boolean;
  maxCarryForwardDays: number;
  isEncashable: boolean;
  maxEncashDays: number;
  maxConsecutiveDays?: number;
  minDaysNotice: number;
  requiresAttachment: boolean;
  isActive: boolean;
}

interface AddEditLeaveTypeModalProps {
  open: boolean;
  mode: "add" | "edit";
  leaveType: LeaveTypeRow | null;
  onClose: () => void;
  onSuccess: () => void;
}

const AddEditLeaveTypeModal: React.FC<AddEditLeaveTypeModalProps> = ({
  open,
  mode,
  leaveType,
  onClose,
  onSuccess,
}) => {
  const [form] = Form.useForm();

  useEffect(() => {
    if (open && mode === "edit" && leaveType) {
      form.setFieldsValue(leaveType);
    } else if (open && mode === "add") {
      form.resetFields();
      form.setFieldsValue({
        isPaid: true,
        yearlyQuota: 0,
        isCarryForward: false,
        maxCarryForwardDays: 0,
        isEncashable: false,
        maxEncashDays: 0,
        minDaysNotice: 0,
        requiresAttachment: false,
        isActive: true,
      });
    }
  }, [open, mode, leaveType, form]);

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();

      if (mode === "add") {
        const response = await leaveService.createLeaveType(values);
        if (response?.status === "success" || response?.data) {
          toastService.success("Leave type created successfully");
          onSuccess();
        } else {
          toastService.error(response?.message || "Failed to create leave type");
        }
      } else if (mode === "edit" && leaveType?.leaveTypeId) {
        const response = await leaveService.updateLeaveType(leaveType.leaveTypeId, values);
        if (response?.status === "success" || response?.data) {
          toastService.success("Leave type updated successfully");
          onSuccess();
        } else {
          toastService.error(response?.message || "Failed to update leave type");
        }
      }
    } catch (error: any) {
      if (error.errorFields) {
        // Validation error
        return;
      }
      console.error("Error saving leave type:", error);
      toastService.error(error.message || "Failed to save leave type");
    }
  };

  return (
    <Modal
      title={mode === "add" ? "Add Leave Type" : "Edit Leave Type"}
      open={open}
      onOk={handleSubmit}
      onCancel={onClose}
      width={800}
      okText={mode === "add" ? "Create" : "Update"}
    >
      <Form form={form} layout="vertical">
        <Row gutter={16}>
          <Col span={12}>
            <Form.Item
              name="leaveCode"
              label="Leave Code"
              rules={[{ required: true, message: "Please enter leave code" }]}
            >
              <Input placeholder="e.g., AL, SL, CL" />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item
              name="leaveName"
              label="Leave Name"
              rules={[{ required: true, message: "Please enter leave name" }]}
            >
              <Input placeholder="e.g., Annual Leave" />
            </Form.Item>
          </Col>
        </Row>

        <Row gutter={16}>
          <Col span={8}>
            <Form.Item name="isPaid" label="Paid Leave" valuePropName="checked">
              <Switch checkedChildren="Yes" unCheckedChildren="No" />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item
              name="yearlyQuota"
              label="Yearly Quota (Days)"
              rules={[{ required: true, message: "Required" }]}
            >
              <InputNumber min={0} style={{ width: "100%" }} />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item name="minDaysNotice" label="Min Days Notice">
              <InputNumber min={0} style={{ width: "100%" }} />
            </Form.Item>
          </Col>
        </Row>

        <Row gutter={16}>
          <Col span={8}>
            <Form.Item name="isCarryForward" label="Carry Forward" valuePropName="checked">
              <Switch checkedChildren="Yes" unCheckedChildren="No" />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item
              noStyle
              shouldUpdate={(prevValues, currentValues) =>
                prevValues.isCarryForward !== currentValues.isCarryForward
              }
            >
              {({ getFieldValue }) =>
                getFieldValue("isCarryForward") ? (
                  <Form.Item name="maxCarryForwardDays" label="Max CF Days">
                    <InputNumber min={0} style={{ width: "100%" }} />
                  </Form.Item>
                ) : null
              }
            </Form.Item>
          </Col>
        </Row>

        <Row gutter={16}>
          <Col span={8}>
            <Form.Item name="isEncashable" label="Encashable" valuePropName="checked">
              <Switch checkedChildren="Yes" unCheckedChildren="No" />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item
              noStyle
              shouldUpdate={(prevValues, currentValues) =>
                prevValues.isEncashable !== currentValues.isEncashable
              }
            >
              {({ getFieldValue }) =>
                getFieldValue("isEncashable") ? (
                  <Form.Item name="maxEncashDays" label="Max Encash Days">
                    <InputNumber min={0} style={{ width: "100%" }} />
                  </Form.Item>
                ) : null
              }
            </Form.Item>
          </Col>
        </Row>

        <Row gutter={16}>
          <Col span={12}>
            <Form.Item name="maxConsecutiveDays" label="Max Consecutive Days">
              <InputNumber min={0} style={{ width: "100%" }} />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item name="requiresAttachment" label="Requires Attachment" valuePropName="checked">
              <Switch checkedChildren="Yes" unCheckedChildren="No" />
            </Form.Item>
          </Col>
        </Row>

        <Row gutter={16}>
          <Col span={12}>
            <Form.Item name="isActive" label="Active" valuePropName="checked">
              <Switch checkedChildren="Active" unCheckedChildren="Inactive" />
            </Form.Item>
          </Col>
        </Row>
      </Form>
    </Modal>
  );
};

export default AddEditLeaveTypeModal;

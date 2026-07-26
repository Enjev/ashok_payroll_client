import React, { useEffect } from "react";
import { Modal, Form, Input, DatePicker, Switch, Select } from "antd";
import dayjs from "dayjs";
import toastService from "../../../utils/toastService";
import { leaveService } from "../../../services/api.services";

const { Option } = Select;

export interface HolidayRow {
  key?: number;
  holidayId?: number;
  branchId: number;
  holidayDate: string;
  holidayName: string;
  isActive: boolean;
}

interface AddEditHolidayModalProps {
  open: boolean;
  mode: "add" | "edit";
  holiday: HolidayRow | null;
  branchId: number | null;
  branches: any[];
  onClose: () => void;
  onSuccess: () => void;
}

const AddEditHolidayModal: React.FC<AddEditHolidayModalProps> = ({
  open,
  mode,
  holiday,
  branchId,
  branches,
  onClose,
  onSuccess,
}) => {
  const [form] = Form.useForm();

  // Sync local branches with prop branches
  useEffect(() => {
    if (open && mode === "edit" && holiday) {
      form.setFieldsValue({
        ...holiday,
        holidayDate: dayjs(holiday.holidayDate),
      });
    } else if (open && mode === "add") {
      form.resetFields();
      form.setFieldsValue({
        branchId: branchId,
        isActive: true,
      });
    }
  }, [open, mode, holiday, branchId, form]);

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();

      const payload = {
        ...values,
        holidayDate: values.holidayDate.format("YYYY-MM-DD"),
      };

      if (mode === "add") {
        const response = await leaveService.createHoliday(payload);
        if (response?.status === "success" || response?.data) {
          toastService.success("Holiday created successfully");
          onSuccess();
        } else {
          toastService.error(response?.message || "Failed to create holiday");
        }
      } else if (mode === "edit" && holiday?.holidayId) {
        const response = await leaveService.updateHoliday(holiday.holidayId, payload);
        if (response?.status === "success" || response?.data) {
          toastService.success("Holiday updated successfully");
          onSuccess();
        } else {
          toastService.error(response?.message || "Failed to update holiday");
        }
      }
    } catch (error: any) {
      if (error.errorFields) {
        return;
      }
      console.error("Error saving holiday:", error);
      toastService.error(error.message || "Failed to save holiday");
    }
  };

  return (
    <>
      <Modal
        title={mode === "add" ? "Add Holiday" : "Edit Holiday"}
        open={open}
        onOk={handleSubmit}
        onCancel={onClose}
        okButtonProps={{ loading: false }}
        okText={mode === "add" ? "Create" : "Update"}
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="branchId"
            label="Branch"
            rules={[{ required: true, message: "Please select branch" }]}
          >
            <Select
              placeholder="Select Branch"
              showSearch
              optionFilterProp="children"
              filterOption={(input, option) =>
                String(option?.children ?? '').toLowerCase().includes(input.toLowerCase())
              }
              allowClear
            >
              {branches.map((b: any) => (
                <Option key={b.branchId} value={b.branchId}>
                  {b.branchName}
                </Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item
            name="holidayDate"
            label="Holiday Date"
            rules={[{ required: true, message: "Please select holiday date" }]}
          >
            <DatePicker style={{ width: "100%" }} />
          </Form.Item>

          <Form.Item
            name="holidayName"
            label="Holiday Name"
            rules={[{ required: true, message: "Please enter holiday name" }]}
          >
            <Input placeholder="e.g., New Year, Diwali" />
          </Form.Item>

          <Form.Item name="isActive" label="Active" valuePropName="checked">
            <Switch checkedChildren="Active" unCheckedChildren="Inactive" />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
};

export default AddEditHolidayModal;

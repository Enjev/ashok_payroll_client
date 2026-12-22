import React, { useState, useEffect } from "react";
import { Modal, Form, Input, InputNumber, Select, Button, Space } from "antd";
import { toProperCase } from "../../../../../utils/stringUtils";
import toastService from "../../../../../utils/toastService";
import { superAdmin } from "../../../../../services/api.services";

const { Option } = Select;

export interface TaskData {
  taskId?: number;
  taskName: string;
  minPersons: number;
  maxPersons: number;
  divisionId?: number | null;
  departmentId?: number | null;
  divisionName?: string;
  departmentName?: string;
  isActive: number;
}

interface AddEditTaskProps {
  open: boolean;
  onCancel: () => void;
  onSave: () => void;
  taskData: TaskData | null;
  mode?: "add" | "edit";
}

const AddEditTask: React.FC<AddEditTaskProps> = ({
  open,
  onCancel,
  onSave,
  taskData,
  mode = "add",
}) => {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [divisions, setDivisions] = useState<{ id: number; name: string }[]>([]);
  const [departments, setDepartments] = useState<{ id: number; name: string }[]>([]);

  useEffect(() => {
    if (!open) return;
    const toLookup = (res: any) =>
      (res?.data ?? res ?? [])
        .map((i: any) => ({ id: i.lookupId ?? i.id, name: i.lookupValue ?? i.name }))
        .filter((i: any) => i.id != null && i.name != null);
    (async () => {
      try {
        const [d, dep] = await Promise.all([
          superAdmin.getCommonLookups("DIV"),
          superAdmin.getCommonLookups("DEPT"),
        ]);
        setDivisions(toLookup(d));
        setDepartments(toLookup(dep));
      } catch (e: any) {
        toastService.error(typeof e === "string" ? e : "Failed to load divisions and departments");
      }
    })();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    if (mode === "edit" && taskData) {
      form.setFieldsValue({
        taskName: taskData.taskName,
        minPersons: taskData.minPersons,
        maxPersons: taskData.maxPersons,
        divisionId: taskData.divisionId ?? undefined,
        departmentId: taskData.departmentId ?? undefined,
        isActive: taskData.isActive === 1 ? "Active" : "Inactive",
      });
    } else {
      form.resetFields();
    }
  }, [open, mode, taskData, form]);

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      setLoading(true);

      const payload = {
        taskName: values.taskName.trim(),
        minPersons: values.minPersons,
        maxPersons: values.maxPersons,
        divisionId: values.divisionId,
        departmentId: values.departmentId,
        isActive: values.isActive === "Active" ? 1 : 0,
      };

      if (mode === "edit" && taskData?.taskId) {
        await superAdmin.updateTask(taskData.taskId, payload);
        toastService.success("Task updated successfully");
      } else {
        await superAdmin.createTask(payload);
        toastService.success("Task added successfully");
      }

      onSave();
      onCancel();
    } catch (error: any) {
      if (error.errorFields) {
        return;
      }
      toastService.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    form.resetFields();
    onCancel();
  };

  return (
    <Modal
      title={mode === "add" ? "Add New Task" : "Edit Task"}
      open={open}
      onCancel={handleCancel}
      footer={null}
      width={540}
      destroyOnHidden
    >
      <Form
        form={form}
        layout="vertical"
        onFinish={handleSubmit}
        initialValues={{ isActive: "Active", minPersons: 1, maxPersons: 1 }}
      >
        <Form.Item
          name="taskName"
          label="Task Name"
          validateTrigger={["onChange", "onBlur"]}
          rules={[
            { required: true, whitespace: true, message: "Please enter task name" },
            { min: 2, message: "Task name must be at least 2 characters" },
            { max: 100, message: "Task name must not exceed 100 characters" },
          ]}
          normalize={toProperCase}
        >
          <Input placeholder="Enter task name" />
        </Form.Item>

        <Space size="large" align="start" style={{ width: "100%" }}>
          <Form.Item
            name="divisionId"
            label="Division"
            rules={[{ required: true, message: "Please select division" }]}
          >
            <Select
              showSearch
              optionFilterProp="label"
              placeholder="Select division"
              style={{ width: 200 }}
              options={divisions.map((d) => ({ label: d.name, value: d.id }))}
            />
          </Form.Item>
          <Form.Item
            name="departmentId"
            label="Department"
            rules={[{ required: true, message: "Please select department" }]}
          >
            <Select
              showSearch
              optionFilterProp="label"
              placeholder="Select department"
              style={{ width: 200 }}
              options={departments.map((d) => ({ label: d.name, value: d.id }))}
            />
          </Form.Item>
        </Space>

        <Space size="large" align="start" style={{ width: "100%" }}>
          <Form.Item
            name="minPersons"
            label="Min Persons"
            rules={[{ required: true, message: "Enter min persons" }]}
          >
            <InputNumber min={1} max={999} precision={0} style={{ width: 160 }} />
          </Form.Item>
          <Form.Item
            name="maxPersons"
            label="Max Persons"
            dependencies={["minPersons"]}
            rules={[
              { required: true, message: "Enter max persons" },
              ({ getFieldValue }) => ({
                validator(_, value) {
                  const min = getFieldValue("minPersons");
                  if (value == null || min == null || value >= min) return Promise.resolve();
                  return Promise.reject(new Error("Max persons cannot be less than min persons"));
                },
              }),
            ]}
          >
            <InputNumber min={1} max={999} precision={0} style={{ width: 160 }} />
          </Form.Item>
        </Space>

        <Form.Item
          name="isActive"
          label="Status"
          rules={[{ required: true, message: "Please select status" }]}
        >
          <Select placeholder="Select status">
            <Option value="Active">Active</Option>
            <Option value="Inactive">Inactive</Option>
          </Select>
        </Form.Item>

        <Form.Item style={{ marginBottom: 0, textAlign: "right" }}>
          <Space>
            <Button onClick={handleCancel}>Cancel</Button>
            <Button type="primary" htmlType="submit" loading={loading}>
              {mode === "add" ? "Add Task" : "Update Task"}
            </Button>
          </Space>
        </Form.Item>
      </Form>
    </Modal>
  );
};

export default AddEditTask;

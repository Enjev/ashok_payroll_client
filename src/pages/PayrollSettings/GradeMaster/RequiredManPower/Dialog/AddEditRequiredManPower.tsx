import React, { useEffect, useState } from "react";
import { toProperCase } from "../../../../../utils/stringUtils";
import { Modal, Form, Input, Button, Switch, Select, InputNumber, Row, Col } from "antd";
import { superAdmin } from "../../../../../services/api.services";
import toastService from "../../../../../utils/toastService";
import "./AddEditRequiredManPower.css";

export interface RequiredManPowerData {
  id?: number;
  divisionId?: number;
  divisionName?: string;
  departmentId?: number;
  departmentName?: string;
  shiftId?: number;
  shiftName?: string;
  manPowerNeeded?: number;
  weekoffManPower?: number;
  absentees?: number;
  status?: number;
}

interface AddEditRequiredManPowerProps {
  open: boolean;
  onCancel: () => void;
  onSuccess: (data: RequiredManPowerData) => void;
  editData?: RequiredManPowerData | null;
  existingRecords?: RequiredManPowerData[];
}

const AddEditRequiredManPower: React.FC<AddEditRequiredManPowerProps> = ({
  open,
  onCancel,
  onSuccess,
  editData,
  existingRecords,
}) => {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);

  const [divisions, setDivisions] = useState<{ id: number; name: string }[]>([]);
  const [departments, setDepartments] = useState<{ id: number; name: string }[]>([]);
  const [shifts, setShifts] = useState<any[]>([]);

  const extractArray = (res: any): any[] => {
    if (!res) return [];
    if (Array.isArray(res)) return res;
    if (Array.isArray(res.data)) return res.data;
    if (Array.isArray(res.data?.content)) return res.data.content;
    return [];
  };

  const fetchLookups = async () => {
    try {
      const [divRes, deptRes, shiftRes] = await Promise.allSettled([
        superAdmin.getCommonLookups("DIV"),
        superAdmin.getCommonLookups("DEPT"),
        superAdmin.getAllShifts(),
      ]);

      if (divRes.status === "fulfilled") {
        setDivisions(extractArray(divRes.value).map(d => ({ id: d.lookupId, name: d.lookupValue })));
      }
      if (deptRes.status === "fulfilled") {
        setDepartments(extractArray(deptRes.value).map(d => ({ id: d.lookupId, name: d.lookupValue })));
      }
      if (shiftRes.status === "fulfilled") {
        const shiftData = shiftRes.value;
        const shiftList = Array.isArray(shiftData) ? shiftData : (shiftData.data || []);
        setShifts(shiftList);
      }
    } catch (error) {
      console.error(error);
    }
  };

  useEffect(() => {
    if (open) {
      fetchLookups();
      if (editData) {
        form.setFieldsValue({
          ...editData,
          isActive: editData.status === 1,
        });
      } else {
        form.resetFields();
        form.setFieldsValue({ isActive: true });
      }
    }
  }, [open, editData, form]);

  const handleSubmit = async (values: any) => {
    setLoading(true);
    try {
      const selectedDivision = divisions.find((d) => d.id === values.divisionId);
      const selectedDept = departments.find((d) => d.id === values.departmentId);
      const selectedShift = shifts.find((s: any) => s.shiftId === values.shiftId);

      // Duplicate check
      if (existingRecords) {
        const isDuplicate = existingRecords.some(
          (record) =>
            record.divisionId === values.divisionId &&
            record.departmentId === values.departmentId &&
            record.shiftId === values.shiftId &&
            record.id !== editData?.id
        );
        if (isDuplicate) {
          toastService.error("A record with the same Division, Department, and Shift already exists.");
          setLoading(false);
          return;
        }
      }

      const payload: RequiredManPowerData = {
        id: editData?.id,
        divisionId: values.divisionId,
        divisionName: selectedDivision?.name,
        departmentId: values.departmentId,
        departmentName: selectedDept?.name,
        shiftId: values.shiftId,
        shiftName: selectedShift?.shiftName,
        manPowerNeeded: values.manPowerNeeded,
        weekoffManPower: values.weekoffManPower,
        absentees: values.absentees,
        status: values.isActive ? 1 : 0,
      };

      // Mock save to backend, replacing it with local state return
      setTimeout(() => {
        toastService.success(editData ? "Updated successfully" : "Added successfully");
        onSuccess(payload);
        setLoading(false);
      }, 500);

    } catch (error: any) {
      toastService.error("Operation failed");
      setLoading(false);
    }
  };

  return (
    <Modal
      title={editData ? "Edit Required Man Power" : "Add Required Man Power"}
      open={open}
      onCancel={onCancel}
      footer={[
        <Button key="cancel" onClick={onCancel} disabled={loading}>
          Cancel
        </Button>,
        <Button
          key="submit"
          type="primary"
          onClick={() => form.submit()}
          loading={loading}
        >
          {editData ? "Update" : "Save"}
        </Button>,
      ]}
      destroyOnClose
      width={700}
    >
      <Form
        form={form}
        layout="vertical"
        onFinish={handleSubmit}
        className="add-edit-man-power-form"
      >
        <Row gutter={16}>
          <Col span={12}>
            <Form.Item
              name="divisionId"
              label="Division"
              rules={[{ required: true, message: "Please select a division!" }]}
            >
              <Select
                showSearch
                placeholder="Select Division"
                options={divisions.map(d => ({ label: d.name, value: d.id }))}
                filterOption={(input, option) =>
                  (option?.label ?? "").toLowerCase().includes(input.toLowerCase())
                }
                allowClear
              />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item
              name="departmentId"
              label="Department"
              rules={[{ required: true, message: "Please select a department!" }]}
            >
              <Select
                showSearch
                placeholder="Select Department"
                options={departments.map(d => ({ label: d.name, value: d.id }))}
                filterOption={(input, option) =>
                  (option?.label ?? "").toLowerCase().includes(input.toLowerCase())
                }
                allowClear
              />
            </Form.Item>
          </Col>
        </Row>

        <Row gutter={16}>
          <Col span={12}>
            <Form.Item
              name="shiftId"
              label="Shift"
              rules={[{ required: true, message: "Please select a shift!" }]}
            >
              <Select
                showSearch
                placeholder="Select Shift"
                options={shifts.map((s: any) => ({ label: `${s.shiftName} (${s.startTime} - ${s.endTime})`, value: s.shiftId }))}
                filterOption={(input, option) =>
                  (option?.label ?? "").toLowerCase().includes(input.toLowerCase())
                }
                allowClear
              />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item
              name="manPowerNeeded"
              label="Man Power Needed (Total)"
              rules={[{ required: true, message: "Please enter man power needed!" }]}
            >
              <InputNumber style={{ width: '100%' }} min={0} placeholder="Enter total number of workers" />
            </Form.Item>
          </Col>
        </Row>

        <Row gutter={16}>
          <Col span={12}>
            <Form.Item
              name="weekoffManPower"
              label="Weekoff Man Power"
            >
              <InputNumber min={0} style={{ width: '100%' }} placeholder="Enter weekoff man power" />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item
              name="absentees"
              label="Absentees"
            >
              <InputNumber style={{ width: '100%' }} min={0} placeholder="Enter number of absentees" />
            </Form.Item>
          </Col>
        </Row>

        <Form.Item name="isActive" label="Status" valuePropName="checked">
          <Switch checkedChildren="Active" unCheckedChildren="Inactive" />
        </Form.Item>
      </Form>
    </Modal>
  );
};

export default AddEditRequiredManPower;

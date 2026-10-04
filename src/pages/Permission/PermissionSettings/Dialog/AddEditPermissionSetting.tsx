import React, { useEffect, useState } from "react";
import { Modal, Form, Select, InputNumber, Switch, Button, Spin, Row, Col } from "antd";
import { superAdmin } from "../../../../services/api.services";
import toastService from "../../../../utils/toastService";

const { Option } = Select;

export interface PermissionSettingData {
  id?: number;
  salaryCategoryId: number;
  salaryCategoryName?: string;
  isPermissionAllowed: boolean;
  totalHours?: number;
  slots?: number;
  isActive: boolean;
}

interface AddEditPermissionSettingProps {
  open: boolean;
  settingData: PermissionSettingData | null;
  mode: "add" | "edit";
  onSave: () => void;
  onCancel: () => void;
}

const AddEditPermissionSetting: React.FC<AddEditPermissionSettingProps> = ({
  open,
  settingData,
  mode,
  onSave,
  onCancel,
}) => {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [categories, setCategories] = useState<{ id: number; name: string }[]>([]);
  const [isAllowed, setIsAllowed] = useState(false);

  useEffect(() => {
    if (open) {
      fetchCategories();
      if (mode === "edit" && settingData) {
        form.setFieldsValue(settingData);
        setIsAllowed(settingData.isPermissionAllowed);
      } else {
        form.resetFields();
        form.setFieldsValue({ isPermissionAllowed: false, isActive: true });
        setIsAllowed(false);
      }
    }
  }, [open, settingData, mode, form]);

  const fetchCategories = async () => {
    try {
      // Use searchCategories with a large size to get all
      const response = await superAdmin.searchCategories("", 0, 100);
      if (response?.status && response.data?.content) {
        setCategories(
          response.data.content.map((cat: any) => ({
            id: cat.id || cat.lookupId,
            name: cat.categoryName || cat.lookupValue,
          }))
        );
      }
    } catch (error) {
      console.error("Failed to fetch salary categories", error);
    }
  };

  const onFinish = async (values: any) => {
    setLoading(true);
    try {
      const payload = {
        ...values,
        totalHours: values.isPermissionAllowed ? values.totalHours : null,
        slots: values.isPermissionAllowed ? values.slots : null,
      };

      if (mode === "add") {
        const response = await superAdmin.createPermissionSetting(payload);
        if (response?.status) {
          toastService.success("Setting created successfully");
          onSave();
          onCancel();
        } else {
          toastService.error(response?.message || "Failed to create setting");
        }
      } else {
        const response = await superAdmin.updatePermissionSetting(settingData!.id!, payload);
        if (response?.status) {
          toastService.success("Setting updated successfully");
          onSave();
          onCancel();
        } else {
          toastService.error(response?.message || "Failed to update setting");
        }
      }
    } catch (error: any) {
      toastService.error(error?.message || "An error occurred");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      title={mode === "add" ? "Add Permission Setting" : "Edit Permission Setting"}
      open={open}
      onCancel={onCancel}
      footer={null}
      destroyOnHidden
    >
      <Form form={form} layout="vertical" onFinish={onFinish} onValuesChange={(changedValues) => {
        if (changedValues.isPermissionAllowed !== undefined) {
          setIsAllowed(changedValues.isPermissionAllowed);
        }
      }}>
        <Form.Item
          name="salaryCategoryId"
          label="Salary Category"
          rules={[{ required: true, message: "Please select a salary category" }]}
        >
          <Select placeholder="Select category" disabled={mode === "edit"} showSearch optionFilterProp="children">
            {categories.map((cat) => (
              <Option key={cat.id} value={cat.id}>
                {cat.name}
              </Option>
            ))}
          </Select>
        </Form.Item>

        <Row gutter={16}>
          <Col span={12}>
            <Form.Item
              name="isPermissionAllowed"
              label="Permission Allowed"
              valuePropName="checked"
            >
              <Switch checkedChildren="Yes" unCheckedChildren="No" />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item
              name="isActive"
              label="Status"
              valuePropName="checked"
            >
              <Switch checkedChildren="Active" unCheckedChildren="Inactive" />
            </Form.Item>
          </Col>
        </Row>

        {isAllowed && (
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="totalHours"
                label="Total Work Hrs / Month"
                rules={[{ required: true, message: "Please enter total hours" }]}
              >
                <InputNumber min={0} style={{ width: '100%' }} placeholder="e.g. 4" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="slots"
                label="Slots"
                rules={[{ required: true, message: "Please enter slots" }]}
              >
                <InputNumber min={1} style={{ width: '100%' }} placeholder="e.g. 2" />
              </Form.Item>
            </Col>
          </Row>
        )}

        <div style={{ textAlign: "right", marginTop: 24 }}>
          <Button onClick={onCancel} style={{ marginRight: 8 }}>
            Cancel
          </Button>
          <Button type="primary" htmlType="submit" loading={loading}>
            {mode === "add" ? "Save" : "Update"}
          </Button>
        </div>
      </Form>
    </Modal>
  );
};

export default AddEditPermissionSetting;

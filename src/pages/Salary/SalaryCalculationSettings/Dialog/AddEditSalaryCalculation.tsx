import React, { useEffect, useState } from "react";
import {
  Modal,
  Form,
  Select,
  Switch,
  Button,
  Spin,
  Row,
  Col,
  Input,
} from "antd";
import { superAdmin } from "../../../../services/api.services";
import toastService from "../../../../utils/toastService";

const { Option } = Select;

export interface SalaryCalculationData {
  id?: number;
  salaryCategory: { id: number; categoryName?: string; salaryType?: string };
  salaryType: string;
  calculationType?: string;
  isActive: boolean;
}

interface AddEditSalaryCalculationProps {
  open: boolean;
  onCancel: () => void;
  onSuccess: () => void;
  mode: "add" | "edit";
  settingData?: SalaryCalculationData | null;
}

const AddEditSalaryCalculation: React.FC<AddEditSalaryCalculationProps> = ({
  open,
  onCancel,
  onSuccess,
  mode,
  settingData,
}) => {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [categories, setCategories] = useState<any[]>([]);
  const [selectedSalaryType, setSelectedSalaryType] = useState<string>("");

  useEffect(() => {
    if (open) {
      fetchCategories();
      if (mode === "edit" && settingData) {
        form.setFieldsValue({
          salaryCategoryId: settingData.salaryCategory?.id,
          salaryType: settingData.salaryType,
          calculationType: settingData.calculationType,
          isActive: settingData.isActive,
        });
        setSelectedSalaryType(settingData.salaryType || "");
      } else {
        form.resetFields();
        form.setFieldsValue({ isActive: true });
        setSelectedSalaryType("");
      }
    }
  }, [open, settingData, mode, form]);

  const fetchCategories = async () => {
    try {
      const response = await superAdmin.getAllCategories();
      let data = [];
      if (response && response.status && response.data) {
        data = response.data;
      } else if (Array.isArray(response)) {
        data = response;
      }
      setCategories(
        data.map((cat: any) => ({
          id: cat.id || cat.lookupId,
          name: cat.categoryName || cat.lookupValue,
          salaryType: cat.salaryTypeLabel || cat.salaryType,
        })),
      );
    } catch (error) {
      console.error("Failed to fetch salary categories", error);
    }
  };

  const handleCategoryChange = (categoryId: number) => {
    const category = categories.find((c) => c.id === categoryId);
    if (category) {
      // Ensure type is a string to prevent toUpperCase crashes
      const type = String(category.salaryType || "MONTHLY");
      setSelectedSalaryType(type);
      form.setFieldsValue({
        salaryType: type,
        calculationType: undefined, // Reset calculation type when category changes
      });
    }
  };

  const handleFinish = async (values: any) => {
    setLoading(true);
    try {
      const payload = {
        salaryCategory: { id: values.salaryCategoryId },
        salaryType: String(values.salaryType),
        calculationType: values.calculationType || null,
        isActive: values.isActive,
        active: values.isActive, // Add this in case Jackson expects 'active' instead of 'isActive'
      };

      if (mode === "add") {
        await superAdmin.createSalaryCalculationSetting(payload);
        toastService.success("Salary Calculation Setting created successfully");
      } else if (mode === "edit" && settingData?.id) {
        await superAdmin.updateSalaryCalculationSetting(
          settingData.id,
          payload,
        );
        toastService.success("Salary Calculation Setting updated successfully");
      }
      onSuccess();
    } catch (error: any) {
      const errorMsg =
        typeof error === "string"
          ? error
          : error?.message || "Failed to submit";
      toastService.error(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  /**
   * The calculation type answers "what do we divide the monthly salary by?" — so it only applies to
   * salary types that divide at all.
   *
   * MONTHLY  earned = salary / D * paidDays, where D comes from this setting.
   * DAILY    earned = dayRate * paidDays. There is NO denominator, so no calculation type.
   *
   * The salary engine reads this setting for every payroll run (master_salary_calculation_settings),
   * so the choice here changes every payslip for the category. ACTUAL_MONTH_DAYS is what the
   * business uses.
   */
  const renderCalculationTypeOptions = () => {
    const type = String(selectedSalaryType || "").toUpperCase();
    if (type === "MONTHLY") {
      return (
        <>
          <Option value="ACTUAL_MONTH_DAYS">
            Actual Month Days (28/29/30/31)
          </Option>
          <Option value="FIXED_30_DAYS">Fixed 30 Days</Option>
          <Option value="FIXED_26_DAYS">Fixed 26 Days</Option>
        </>
      );
    } else if (type === "WEEKLY") {
      return (
        <>
          <Option value="7_DAYS">7 Days (Standard)</Option>
          <Option value="6_DAYS">6 Days (1 Rest Day)</Option>
          <Option value="5_DAYS">5 Days (2 Rest Days)</Option>
        </>
      );
    }
    // DAILY: no denominator exists, so no option is offered.
    return null;
  };

  const normalizedSalaryType = String(selectedSalaryType || "").toUpperCase();
  const isDaily = normalizedSalaryType === "DAILY";

  const isCalculationTypeRequired =
    normalizedSalaryType === "MONTHLY" || normalizedSalaryType === "WEEKLY";

  /** Plain-English summary of what this configuration will do to a payslip. */
  const salaryTypeHelp = () => {
    if (isDaily) {
      return "Daily wage: pay = day rate x paid days. Week-offs are not paid; holidays and paid leave are. No denominator applies.";
    }
    if (normalizedSalaryType === "MONTHLY") {
      return "Monthly salary: pay = salary / month days x paid days. Week-offs, holidays and paid leave are all paid.";
    }
    if (normalizedSalaryType === "WEEKLY") {
      return "Weekly salary: pay = weekly salary / week days (7/6/5) x paid days. Standard 7-day week pays rest days; 6/5 days treat rest days as unpaid.";
    }
    return null;
  };

  return (
    <Modal
      title={
        mode === "add"
          ? "Add Salary Calculation Setting"
          : "Edit Salary Calculation Setting"
      }
      open={open}
      onCancel={onCancel}
      footer={null}
      destroyOnClose
      width={600}
    >
      <Spin spinning={loading}>
        <Form form={form} layout="vertical" onFinish={handleFinish}>
          <Row gutter={16}>
            <Col span={24}>
              <Form.Item
                name="salaryCategoryId"
                label="Salary Category"
                rules={[
                  {
                    required: true,
                    message: "Please select a salary category",
                  },
                ]}
              >
                <Select
                  showSearch
                  placeholder="Select a category"
                  optionFilterProp="children"
                  onChange={handleCategoryChange}
                >
                  {categories.map((cat) => (
                    <Option key={cat.id} value={cat.id}>
                      {cat.name}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>

            <Col span={12}>
              <Form.Item
                name="salaryType"
                label="Salary Type"
                rules={[{ required: true, message: "Salary type is required" }]}
                extra={salaryTypeHelp()}
              >
                <Input disabled placeholder="Auto-populated from category" />
              </Form.Item>
            </Col>

            <Col span={12}>
              {isCalculationTypeRequired ? (
                <Form.Item
                  name="calculationType"
                  label="Calculation Type"
                  rules={[
                    {
                      required: true,
                      message: "Please select a calculation type",
                    },
                  ]}
                  extra="The denominator the monthly salary is divided by. This changes every payslip for the category."
                >
                  <Select placeholder="Select calculation type">
                    {renderCalculationTypeOptions()}
                  </Select>
                </Form.Item>
              ) : (
                <Form.Item
                  name="calculationType"
                  label="Calculation Type"
                  extra={
                    isDaily
                      ? "Not applicable — a daily wage multiplies the day rate by paid days, so there is no denominator."
                      : undefined
                  }
                >
                  <Input
                    disabled
                    placeholder={
                      isDaily
                        ? "Not applicable for Daily"
                        : "Select a category first"
                    }
                  />
                </Form.Item>
              )}
            </Col>

            <Col span={24}>
              <Form.Item name="isActive" label="Status" valuePropName="checked">
                <Switch checkedChildren="Active" unCheckedChildren="Inactive" />
              </Form.Item>
            </Col>
          </Row>
          <Row justify="end">
            <Button onClick={onCancel} style={{ marginRight: 8 }}>
              Cancel
            </Button>
            <Button type="primary" htmlType="submit">
              {mode === "add" ? "Create" : "Update"}
            </Button>
          </Row>
        </Form>
      </Spin>
    </Modal>
  );
};

export default AddEditSalaryCalculation;

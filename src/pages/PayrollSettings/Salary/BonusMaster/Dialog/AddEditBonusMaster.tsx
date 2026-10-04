import React, { useEffect, useState } from "react";
import {
  Modal,
  Form,
  Select,
  InputNumber,
  DatePicker,
  Button,
  Row,
  Col,
  Spin,
  Alert,
} from "antd";
import dayjs from "dayjs";
import { bonusMasterService, superAdmin } from "../../../../../services/api.services";
import toastService from "../../../../../utils/toastService";

const { Option } = Select;

export interface BonusMasterData {
  id?: number;
  branchId: number;
  branchName?: string;
  branchCode?: string;
  salaryCategoryId: number;
  salaryCategoryName?: string;
  fromMonth: string;
  toMonth: string;
  bonusPercentage: number;
  exGratia: number;
  createdDateTime?: string;
  updatedDateTime?: string;
}

interface AddEditBonusMasterProps {
  open: boolean;
  mode: "create" | "edit" | "view";
  initialData?: BonusMasterData | null;
  onClose: () => void;
  onSuccess: () => void;
}

const AddEditBonusMaster: React.FC<AddEditBonusMasterProps> = ({
  open,
  mode,
  initialData,
  onClose,
  onSuccess,
}) => {
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);
  const [branches, setBranches] = useState<any[]>([]);
  const [salaryCategories, setSalaryCategories] = useState<any[]>([]);
  const [loadingLookups, setLoadingLookups] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isView = mode === "view";
  const isEdit = mode === "edit";

  useEffect(() => {
    if (open) {
      loadLookups();
      setErrorMsg(null);
      if (initialData && (isEdit || isView)) {
        form.setFieldsValue({
          branchId: initialData.branchId,
          salaryCategoryId: initialData.salaryCategoryId,
          fromMonth: initialData.fromMonth ? dayjs(initialData.fromMonth, "YYYY-MM") : null,
          toMonth: initialData.toMonth ? dayjs(initialData.toMonth, "YYYY-MM") : null,
          bonusPercentage: Number(initialData.bonusPercentage),
          exGratia: Number(initialData.exGratia),
        });
      } else {
        form.resetFields();
      }
    }
  }, [open, initialData, mode]);

  const loadLookups = async () => {
    setLoadingLookups(true);
    try {
      const [branchRes, categoryRes] = await Promise.all([
        superAdmin.getActiveBranches(),
        superAdmin.getAllCategories(),
      ]);

      if (branchRes?.data && Array.isArray(branchRes.data)) {
        setBranches(branchRes.data);
      } else if (Array.isArray(branchRes)) {
        setBranches(branchRes);
      }

      if (categoryRes?.data && Array.isArray(categoryRes.data)) {
        setSalaryCategories(categoryRes.data);
      } else if (Array.isArray(categoryRes)) {
        setSalaryCategories(categoryRes);
      }
    } catch (err) {
      console.error("Failed to load lookups", err);
      toastService.error("Failed to load branches and salary categories");
    } finally {
      setLoadingLookups(false);
    }
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      setErrorMsg(null);
      setSubmitting(true);

      const payload = {
        branchId: values.branchId,
        salaryCategoryId: values.salaryCategoryId,
        fromMonth: values.fromMonth.format("YYYY-MM"),
        toMonth: values.toMonth.format("YYYY-MM"),
        bonusPercentage: values.bonusPercentage,
        exGratia: values.exGratia,
      };

      if (isEdit && initialData?.id) {
        await bonusMasterService.updateBonusMaster(initialData.id, payload);
        toastService.success("Bonus Master updated successfully");
      } else {
        await bonusMasterService.createBonusMaster(payload);
        toastService.success("Bonus Master created successfully");
      }

      onSuccess();
      onClose();
    } catch (err: any) {
      const msg = typeof err === "string" ? err : err?.message || "Failed to save Bonus Master";
      setErrorMsg(msg);
      toastService.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const getTitle = () => {
    if (isView) return "View Bonus Master";
    if (isEdit) return "Edit Bonus Master";
    return "Create Bonus Master";
  };

  return (
    <Modal
      title={getTitle()}
      open={open}
      onCancel={onClose}
      width={680}
      destroyOnHidden
      maskClosable={false}
      footer={
        isView ? (
          <Button onClick={onClose}>Close</Button>
        ) : (
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
            <Button onClick={onClose} disabled={submitting}>
              Cancel
            </Button>
            <Button
              type="primary"
              onClick={handleSubmit}
              loading={submitting}
              style={{ background: "#1677ff" }}
            >
              {isEdit ? "Update" : "Create"}
            </Button>
          </div>
        )
      }
    >
      <Spin spinning={loadingLookups}>
        {errorMsg && (
          <Alert
            message="Validation Error"
            description={errorMsg}
            type="error"
            showIcon
            closable
            onClose={() => setErrorMsg(null)}
            style={{ marginBottom: 16 }}
          />
        )}

        <Form form={form} layout="vertical" disabled={isView}>
          <Row gutter={16}>
            <Col xs={24} sm={12}>
              <Form.Item
                name="branchId"
                label="Branch"
                rules={[{ required: true, message: "Please select a branch" }]}
              >
                <Select
                  placeholder="Select Branch"
                  showSearch
                  optionFilterProp="children"
                  filterOption={(input, option: any) =>
                    (option?.children ?? "").toLowerCase().includes(input.toLowerCase())
                  }
                >
                  {branches.map((b) => (
                    <Option key={b.branchId || b.id} value={b.branchId || b.id}>
                      {b.branchName} ({b.branchCode})
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>

            <Col xs={24} sm={12}>
              <Form.Item
                name="salaryCategoryId"
                label="Salary Category"
                rules={[{ required: true, message: "Please select a salary category" }]}
              >
                <Select
                  placeholder="Select Salary Category"
                  showSearch
                  optionFilterProp="children"
                  filterOption={(input, option: any) =>
                    (option?.children ?? "").toLowerCase().includes(input.toLowerCase())
                  }
                >
                  {salaryCategories.map((c) => (
                    <Option key={c.id} value={c.id}>
                      {c.categoryName}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>

            <Col xs={24} sm={12}>
              <Form.Item
                name="fromMonth"
                label="From Month"
                rules={[{ required: true, message: "Please select From Month" }]}
              >
                <DatePicker
                  picker="month"
                  format="YYYY-MM"
                  style={{ width: "100%" }}
                  placeholder="Select From Month"
                  onChange={(val) => {
                    if (val) {
                      form.setFieldValue("toMonth", val.add(11, "month"));
                      form.validateFields(["toMonth"]);
                    }
                  }}
                />
              </Form.Item>
            </Col>

            <Col xs={24} sm={12}>
              <Form.Item
                name="toMonth"
                label="To Month"
                dependencies={["fromMonth"]}
                rules={[
                  { required: true, message: "Please select To Month" },
                  ({ getFieldValue }) => ({
                    validator(_, value) {
                      const fromMonth = getFieldValue("fromMonth");
                      if (!value || !fromMonth) {
                        return Promise.resolve();
                      }
                      const startYear = fromMonth.year();
                      const startMonth = fromMonth.month();
                      const endYear = value.year();
                      const endMonth = value.month();
                      const totalMonths = (endYear - startYear) * 12 + (endMonth - startMonth) + 1;
                      if (totalMonths !== 12) {
                        return Promise.reject(
                          new Error(
                            `Bonus period must be exactly 12 months (e.g., April to next March). Current selection: ${totalMonths} month(s).`
                          )
                        );
                      }
                      return Promise.resolve();
                    },
                  }),
                ]}
              >
                <DatePicker
                  picker="month"
                  format="YYYY-MM"
                  style={{ width: "100%" }}
                  placeholder="Select To Month"
                />
              </Form.Item>
            </Col>

            <Col xs={24} sm={12}>
              <Form.Item
                name="bonusPercentage"
                label="Bonus Percentage"
                rules={[
                  { required: true, message: "Please enter Bonus Percentage" },
                  {
                    type: "number",
                    min: 0,
                    max: 100,
                    message: "Bonus percentage must be between 0% and 100%",
                  },
                ]}
              >
                <InputNumber
                  style={{ width: "100%" }}
                  placeholder="e.g. 8.33"
                  min={0}
                  max={100}
                  step={0.01}
                  precision={2}
                  addonAfter="%"
                />
              </Form.Item>
            </Col>

            <Col xs={24} sm={12}>
              <Form.Item
                name="exGratia"
                label="Ex-Gratia (%)"
                rules={[
                  { required: true, message: "Please enter Ex-Gratia Percentage" },
                  {
                    type: "number",
                    min: 0,
                    max: 100,
                    message: "Ex-Gratia percentage must be between 0% and 100%",
                  },
                ]}
              >
                <InputNumber
                  style={{ width: "100%" }}
                  placeholder="e.g. 8.33"
                  min={0}
                  max={100}
                  step={0.01}
                  precision={2}
                  addonAfter="%"
                />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Spin>
    </Modal>
  );
};

export default AddEditBonusMaster;

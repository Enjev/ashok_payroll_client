import React, { useEffect, useState } from "react";
import {
  Modal,
  Form,
  InputNumber,
  Input,
  Row,
  Col,
  Card,
  Typography,
  Divider,
  Button,
  Flex,
  Alert,
} from "antd";
import { EditOutlined, CalculatorOutlined } from "@ant-design/icons";
import { bonusCalculationService } from "../../../../../services/api.services";
import toastService from "../../../../../utils/toastService";

const { Text, Title } = Typography;

interface EditOpeningSalaryModalProps {
  open: boolean;
  record: any | null;
  onCancel: () => void;
  onSuccess: () => void;
}

const EditOpeningSalaryModal: React.FC<EditOpeningSalaryModalProps> = ({
  open,
  record,
  onCancel,
  onSuccess,
}) => {
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);
  const [currentOpening, setCurrentOpening] = useState<number>(0);

  useEffect(() => {
    if (open && record) {
      const initialOpening = Number(record.openingEarningSalary || 0);
      setCurrentOpening(initialOpening);
      form.setFieldsValue({
        openingEarningSalary: initialOpening,
        remarks: record.remarks || "",
      });
    }
  }, [open, record, form]);

  const monthlySum = record
    ? Math.max(0, Number(record.totalEarningSalary || 0) - Number(record.openingEarningSalary || 0))
    : 0;

  const bonusRate = Number(record?.bonusPercentage || 0);
  const exGratiaRate = Number(record?.exGratiaPercentage || 0);

  // Live recalculated preview
  const liveTotalEarning = currentOpening + monthlySum;
  const liveBonusAmt = Number(((liveTotalEarning * bonusRate) / 100).toFixed(2));
  const liveExGratiaAmt = Number(((liveTotalEarning * exGratiaRate) / 100).toFixed(2));
  const livePaidAmt = Number((liveBonusAmt + liveExGratiaAmt).toFixed(2));

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      setSubmitting(true);

      await bonusCalculationService.updateOpeningSalary(record.id, {
        openingEarningSalary: values.openingEarningSalary,
        remarks: values.remarks,
      });

      toastService.success("Opening Earning Salary updated and bonus recalculated successfully");
      onSuccess();
      onCancel();
    } catch (err: any) {
      toastService.error(err || "Failed to update Opening Earning Salary");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      title={
        <Flex align="center" gap="small">
          <EditOutlined style={{ color: "#1677ff", fontSize: 18 }} />
          <span>Edit Opening Earning Salary</span>
        </Flex>
      }
      open={open}
      onCancel={onCancel}
      width={560}
      footer={[
        <Button key="cancel" onClick={onCancel} disabled={submitting}>
          Cancel
        </Button>,
        <Button
          key="submit"
          type="primary"
          onClick={handleSubmit}
          loading={submitting}
          style={{ background: "#1677ff" }}
        >
          Save & Recalculate
        </Button>,
      ]}
      destroyOnHidden
    >
      {record && (
        <div>
          <Card
            size="small"
            style={{
              background: "#f8fafc",
              borderRadius: 8,
              marginBottom: 16,
              border: "1px solid #e2e8f0",
            }}
          >
            <Flex justify="space-between" align="center">
              <div>
                <Text strong style={{ fontSize: 14 }}>
                  {record.empName}
                </Text>
                <div style={{ fontSize: 12, color: "#64748b" }}>
                  Emp No: {record.empNo} | Branch: {record.branchName}
                </div>
              </div>
              <div style={{ textAlign: "right" }}>
                <Text type="secondary" style={{ fontSize: 11 }}>
                  Category
                </Text>
                <div style={{ fontWeight: 600, color: "#334155", fontSize: 12 }}>
                  {record.salaryCategoryName || "-"}
                </div>
              </div>
            </Flex>
          </Card>

          {Number(record.openingEarningSalary || 0) === 0 && (
            <Alert
              type="warning"
              showIcon
              message="Check the amount before saving. Once saved, it cannot be changed."
              style={{ marginBottom: 16 }}
            />
          )}

          <Form form={form} layout="vertical">
            <Form.Item
              name="openingEarningSalary"
              label="Opening Earning Salary"
              rules={[
                { required: true, message: "Please enter Opening Earning Salary" },
                { type: "number", min: 0, message: "Cannot be negative" },
              ]}
              extra="This value will be added to the 12-month earnings to compute the total earning salary."
            >
              <InputNumber
                style={{ width: "100%" }}
                prefix="₹"
                min={0}
                step={100}
                precision={2}
                placeholder="0.00"
                onChange={(val) => setCurrentOpening(Number(val || 0))}
              />
            </Form.Item>

            <Form.Item name="remarks" label="Remarks / Note (Optional)">
              <Input.TextArea rows={2} placeholder="Reason for adjusting opening salary..." />
            </Form.Item>
          </Form>

          <Divider orientation="left" style={{ margin: "16px 0 12px" }}>
            <Flex align="center" gap="small">
              <CalculatorOutlined style={{ color: "#1677ff" }} />
              <Text strong style={{ fontSize: 12, color: "#475569" }}>
                Live Recalculation Preview
              </Text>
            </Flex>
          </Divider>

          <Card size="small" style={{ background: "#f0fdf4", borderRadius: 8, border: "1px solid #bbf7d0" }}>
            <Row gutter={[12, 8]}>
              <Col span={12}>
                <Text type="secondary" style={{ fontSize: 11 }}>12-Month Earning Sum</Text>
                <div style={{ fontWeight: 600, color: "#334155" }}>
                  ₹{monthlySum.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                </div>
              </Col>
              <Col span={12}>
                <Text type="secondary" style={{ fontSize: 11 }}>New Total Earning Per Annum</Text>
                <div style={{ fontWeight: 700, color: "#16a34a" }}>
                  ₹{liveTotalEarning.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                </div>
              </Col>
              <Col span={12}>
                <Text type="secondary" style={{ fontSize: 11 }}>Bonus ({bonusRate.toFixed(2)}%)</Text>
                <div style={{ fontWeight: 600, color: "#2563eb" }}>
                  ₹{liveBonusAmt.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                </div>
              </Col>
              <Col span={12}>
                <Text type="secondary" style={{ fontSize: 11 }}>Ex-Gratia ({exGratiaRate.toFixed(2)}%)</Text>
                <div style={{ fontWeight: 600, color: "#ea580c" }}>
                  ₹{liveExGratiaAmt.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                </div>
              </Col>
            </Row>

            <Divider style={{ margin: "8px 0" }} />

            <Flex justify="space-between" align="center">
              <Text strong style={{ color: "#1e293b", fontSize: 13 }}>
                New Calculated Paid Amount:
              </Text>
              <Text strong style={{ fontSize: 17, color: "#15803d" }}>
                ₹{livePaidAmt.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
              </Text>
            </Flex>
          </Card>
        </div>
      )}
    </Modal>
  );
};

export default EditOpeningSalaryModal;

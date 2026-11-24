import React, { useEffect, useMemo, useState } from "react";
import { Modal, Form, InputNumber, DatePicker, Input, Radio, Table, Alert, Typography } from "antd";
import { CalculatorOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import { leaveService } from "../../../../services/api.services";
import toastService from "../../../../utils/toastService";
import { getErrorMessage } from "../../../../utils/errorMessage";

const { Text } = Typography;

interface GrantRow {
  empNo: string;
  empName: string;
  eligible: boolean;
  elBalance: number;
  salaryRate: number;
}

interface GrantElModalProps {
  open: boolean;
  employees: GrantRow[];
  defaultPayMonth: string; // YYYY-MM
  onCancel: () => void;
  onSuccess: () => void;
}

const money = (v: number) => `₹${v.toLocaleString("en-IN", { minimumFractionDigits: 2 })}`;

/**
 * Grants EL to employees for a pay month. It is paid either on that month's payslip as an
 * "EL Encashment" earning (the payslip shows the balance that remains), or as a separate
 * payment through Payment Distribution.
 */
const GrantElModal: React.FC<GrantElModalProps> = ({ open, employees, defaultPayMonth, onCancel, onSuccess }) => {
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);
  const [mode, setMode] = useState<"FULL" | "DAYS">("FULL");
  const [paymentMode, setPaymentMode] = useState<"PAYSLIP" | "SEPARATE">("PAYSLIP");
  const [days, setDays] = useState<number | null>(null);
  const [rate, setRate] = useState<number | null>(null);

  // Only eligible employees with something to give can be granted; say who is left out and why.
  const grantable = useMemo(() => employees.filter((e) => e.eligible && e.elBalance > 0), [employees]);
  const skipped = employees.length - grantable.length;

  useEffect(() => {
    if (open) {
      setMode("FULL");
      setPaymentMode("PAYSLIP");
      setDays(null);
      setRate(null);
      form.setFieldsValue({ payMonth: dayjs(defaultPayMonth + "-01"), remarks: undefined });
    }
  }, [open, defaultPayMonth, form]);

  const daysFor = (e: GrantRow) => (mode === "FULL" ? e.elBalance : Math.min(days ?? 0, e.elBalance));
  const rateFor = (e: GrantRow) => (rate != null ? rate : e.salaryRate);
  const total = grantable.reduce((sum, e) => sum + daysFor(e) * rateFor(e), 0);

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      if (grantable.length === 0) {
        toastService.warning("None of the selected employees can be granted EL");
        return;
      }
      if (mode === "DAYS" && (!days || days <= 0)) {
        toastService.warning("Enter the number of days to grant");
        return;
      }
      setSubmitting(true);
      const res = await leaveService.grantEarnedLeave({
        empNos: grantable.map((e) => e.empNo),
        payMonth: values.payMonth.format("YYYY-MM"),
        days: mode === "FULL" ? null : days,
        ratePerDay: rate,
        paymentMode,
        remarks: values.remarks,
      });
      const result = res?.data;
      if (result?.errors?.length) {
        Modal.warning({
          title: `Granted for ${result.granted} employee(s), ${result.errors.length} not granted`,
          width: 640,
          content: (
            <div style={{ maxHeight: 320, overflow: "auto", marginTop: 8 }}>
              {result.errors.map((e: string) => (
                <div key={e} style={{ fontSize: 13, padding: "2px 0" }}>
                  {e}
                </div>
              ))}
            </div>
          ),
        });
      } else {
        toastService.success(res?.message || "EL granted");
      }
      onSuccess();
      onCancel();
    } catch (err: any) {
      if (err?.errorFields) return;
      toastService.error(getErrorMessage(err, "Failed to grant EL"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      title={
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <CalculatorOutlined style={{ color: "#16a34a", fontSize: 20 }} />
          <span style={{ fontSize: 16, fontWeight: 600, color: "#0f172a" }}>Grant Earned Leave</span>
        </div>
      }
      open={open}
      onCancel={onCancel}
      onOk={handleSubmit}
      okText={`Grant to ${grantable.length} employee(s)`}
      okButtonProps={{ disabled: grantable.length === 0 }}
      confirmLoading={submitting}
      destroyOnClose
      width={680}
    >
      {skipped > 0 && (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 12 }}
          message={`${skipped} selected employee(s) will be skipped`}
          description="They have not reached 240 worked days yet, or have no EL balance."
        />
      )}

      <Form form={form} layout="vertical">
        <Form.Item
          name="payMonth"
          label="Pay month"
          rules={[{ required: true, message: "Select a month" }]}
          tooltip="The month's attendance must be finalized. For a payslip grant its payroll must not have run yet."
        >
          <DatePicker picker="month" format="MMM YYYY" allowClear={false} style={{ width: 180 }} />
        </Form.Item>

        <Form.Item
          label="Pay it"
          extra={
            paymentMode === "PAYSLIP"
              ? "Added to the month's payslip as an EL Encashment earning (not part of PF/ESI)."
              : "Paid on its own from Salary > Payment Distribution (Earnings Type: EL). It does not appear on the payslip."
          }
        >
          <Radio.Group value={paymentMode} onChange={(e) => setPaymentMode(e.target.value)}>
            <Radio value="PAYSLIP">With the payslip</Radio>
            <Radio value="SEPARATE">Separate payment</Radio>
          </Radio.Group>
        </Form.Item>

        <Form.Item label="How many days">
          <Radio.Group value={mode} onChange={(e) => setMode(e.target.value)}>
            <Radio value="FULL">Full available balance</Radio>
            <Radio value="DAYS">Specific days</Radio>
          </Radio.Group>
          {mode === "DAYS" && (
            <InputNumber
              min={0.5}
              step={0.5}
              precision={2}
              value={days}
              onChange={setDays}
              placeholder="Days per employee"
              style={{ marginLeft: 16, width: 160 }}
            />
          )}
        </Form.Item>

        <Form.Item label="Rate per day" extra="Leave empty to use each employee's current salary rate.">
          <InputNumber
            min={0}
            step={10}
            precision={2}
            value={rate}
            onChange={setRate}
            prefix="₹"
            placeholder="Salary rate"
            style={{ width: 180 }}
          />
        </Form.Item>

        <Form.Item name="remarks" label="Remarks">
          <Input.TextArea rows={2} maxLength={500} placeholder="Optional" />
        </Form.Item>
      </Form>

      <Table
        size="small"
        rowKey="empNo"
        pagination={false}
        scroll={{ y: 220 }}
        dataSource={grantable}
        columns={[
          { title: "Emp ID", dataIndex: "empNo", width: 90 },
          { title: "Name", dataIndex: "empName" },
          { title: "Balance", dataIndex: "elBalance", width: 80, align: "center" },
          { title: "Grant", key: "grant", width: 80, align: "center", render: (_, e) => daysFor(e) },
          { title: "Amount", key: "amt", width: 120, align: "right", render: (_, e) => money(daysFor(e) * rateFor(e)) },
        ]}
        summary={() => (
          <Table.Summary.Row>
            <Table.Summary.Cell index={0} colSpan={4}>
              <Text strong>Total</Text>
            </Table.Summary.Cell>
            <Table.Summary.Cell index={1} align="right">
              <Text strong>{money(total)}</Text>
            </Table.Summary.Cell>
          </Table.Summary.Row>
        )}
      />
    </Modal>
  );
};

export default GrantElModal;

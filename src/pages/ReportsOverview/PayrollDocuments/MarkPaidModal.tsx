import React, { useEffect, useState } from "react";
import { Alert, Checkbox, DatePicker, Descriptions, Modal, Space, Typography } from "antd";
import dayjs, { Dayjs } from "dayjs";
import {
  CompanyAccount, MarkPaidRequest, PaymentMode, PayrollDocuments, payrollDocumentsService,
} from "../../../services/payrollDocuments.service";
import toastService from "../../../utils/toastService";
import { formatMoney } from "../../../utils/formatMoney";
import { modeLabel } from "./PaidPayments";

const { Text } = Typography;

const MODES: PaymentMode[] = ["NEFT", "TRANSFER", "CASH"];

/** The employees of one payment type who are not recorded as paid yet. */
export const unpaid = (data: PayrollDocuments, mode: PaymentMode) => {
  const amounts = mode === "CASH"
    ? data.cash.rows.filter((r) => !r.paid).map((r) => r.amount)
    : (mode === "NEFT" ? data.neft : data.transfer).rows.filter((r) => !r.paid).map((r) => r.payment);
  return { people: amounts.length, amount: amounts.reduce((a, b) => a + b, 0) };
};

interface Props {
  open: boolean;
  data: PayrollDocuments;
  account?: CompanyAccount;
  runId?: number;
  branchId?: number;
  onClose: () => void;
  onDone: () => void;
}

const MarkPaidModal: React.FC<Props> = ({ open, data, account, runId, branchId, onClose, onDone }) => {
  const [paidDate, setPaidDate] = useState<Dayjs>(dayjs());
  const [modes, setModes] = useState<PaymentMode[]>(MODES);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setPaidDate(dayjs());
      setModes(MODES);
    }
  }, [open]);

  const chosen = modes.map((m) => unpaid(data, m));
  const people = chosen.reduce((a, c) => a + c.people, 0);
  const amount = chosen.reduce((a, c) => a + c.amount, 0);

  const save = async () => {
    if (!account) return;
    const request: MarkPaidRequest = {
      payMonth: data.payMonth, runId, branchId, companyBankAccountId: account.bankAccountId,
      paidDate: paidDate.format("YYYY-MM-DD"), modes, expectedCount: people, expectedTotal: amount,
    };
    setSaving(true);
    try {
      const count = await payrollDocumentsService.markPaid(request);
      toastService.success(`Recorded ${count} salary payment(s)`);
      onDone();
    } catch (err: any) {
      toastService.error(typeof err === "string" ? err : "Failed to record the payments");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title={`Mark ${data.payMonthLabel} salary as paid`} open={open} onCancel={onClose} onOk={save}
      okText={`Mark ${people} as paid`} okButtonProps={{ disabled: !account || !people }} confirmLoading={saving}
      destroyOnClose>
      <Space direction="vertical" size="middle" style={{ width: "100%" }}>
        <Alert type="warning" showIcon
          message="Do this only after the payment has actually been made"
          description="It records who was paid, how much, and both bank accounts. This does not send any money." />
        <Descriptions size="small" column={1} bordered items={[
          { key: "from", label: "Paying from", children: account ? `${account.bankName} · ${account.accountNumber}` : "-" },
          {
            key: "date", label: "Paid date",
            children: (
              <DatePicker value={paidDate} allowClear={false} format="DD/MM/YYYY"
                disabledDate={(d) => d.isAfter(dayjs(), "day")} onChange={(v) => v && setPaidDate(v)} />
            ),
          },
        ]} />
        <Checkbox.Group value={modes} onChange={(v) => setModes(v as PaymentMode[])}>
          <Space direction="vertical">
            {MODES.map((m) => {
              const u = unpaid(data, m);
              return (
                <Checkbox key={m} value={m}>
                  {modeLabel[m]}: {u.people} employee(s), ₹{formatMoney(u.amount)}
                </Checkbox>
              );
            })}
          </Space>
        </Checkbox.Group>
        <Text strong>Total: {people} employee(s), ₹{formatMoney(amount)}</Text>
        <Text type="secondary">Employees already recorded for this month are left out.</Text>
      </Space>
    </Modal>
  );
};

export default MarkPaidModal;

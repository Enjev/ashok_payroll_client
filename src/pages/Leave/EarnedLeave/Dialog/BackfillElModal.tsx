import React, { useEffect, useState } from "react";
import { Modal, DatePicker, Alert, Typography, Descriptions } from "antd";
import { SyncOutlined } from "@ant-design/icons";
import dayjs, { Dayjs } from "dayjs";
import { leaveService } from "../../../../services/api.services";
import toastService from "../../../../utils/toastService";
import { getErrorMessage } from "../../../../utils/errorMessage";

const { Text } = Typography;
const { RangePicker } = DatePicker;

interface BackfillElModalProps {
  open: boolean;
  onCancel: () => void;
  onSuccess: () => void;
}

interface BackfillResult {
  months: number;
  summaries: number;
  employees: number;
  employeesWithoutOpening: number;
  emptyMonths: string[];
}

/**
 * Calculates EL from attendance that was already FINALIZED before the EL ledger existed.
 * Finalizing a month posts it automatically from now on, so this is a one-off catch-up.
 */
const BackfillElModal: React.FC<BackfillElModalProps> = ({ open, onCancel, onSuccess }) => {
  const [range, setRange] = useState<[Dayjs, Dayjs]>([dayjs().subtract(3, "month"), dayjs().subtract(1, "month")]);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<BackfillResult | null>(null);

  useEffect(() => {
    if (open) setResult(null);
  }, [open]);

  const handleRun = async () => {
    setSubmitting(true);
    try {
      const res = await leaveService.backfillEarnedLeave(range[0].format("YYYY-MM"), range[1].format("YYYY-MM"));
      setResult(res?.data ?? null);
      toastService.success(res?.message || "EL calculated");
      onSuccess();
    } catch (err: any) {
      toastService.error(getErrorMessage(err, "Failed to calculate EL from finalized attendance"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      title={
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <SyncOutlined style={{ color: "#2563eb", fontSize: 20 }} />
          <span style={{ fontSize: 16, fontWeight: 600, color: "#0f172a" }}>Calculate EL from finalized attendance</span>
        </div>
      }
      open={open}
      onCancel={onCancel}
      onOk={result ? onCancel : handleRun}
      okText={result ? "Close" : "Calculate"}
      cancelButtonProps={{ style: { display: result ? "none" : undefined } }}
      confirmLoading={submitting}
      destroyOnClose
      width={560}
    >
      <Alert
        type="info"
        showIcon
        style={{ marginBottom: 16 }}
        message="Only for months finalized before EL was set up"
        description="Months you finalize from now on are added automatically. This reads attendance that is already finalized, and does not change attendance or payroll. It is safe to run again."
      />

      <div style={{ marginBottom: 8 }}>
        <Text strong>Months to calculate</Text>
      </div>
      <RangePicker
        picker="month"
        format="MMM YYYY"
        allowClear={false}
        value={range}
        onChange={(v) => v && v[0] && v[1] && setRange([v[0], v[1]])}
        disabled={!!result}
        style={{ width: "100%" }}
      />
      <div style={{ marginTop: 8 }}>
        <Text type="secondary" style={{ fontSize: 12 }}>
          Months up to each employee's opening cut-over are skipped. Opening values can be imported before or after
          this; balances are recalculated either way.
        </Text>
      </div>

      {result && (
        <div style={{ marginTop: 16 }}>
          <Descriptions size="small" column={1} bordered>
            <Descriptions.Item label="Months covered">{result.months}</Descriptions.Item>
            <Descriptions.Item label="Finalized records read">{result.summaries}</Descriptions.Item>
            <Descriptions.Item label="Employees calculated">{result.employees}</Descriptions.Item>
          </Descriptions>
          {result.employeesWithoutOpening > 0 && (
            <Alert
              type="warning"
              showIcon
              style={{ marginTop: 12 }}
              message={`${result.employeesWithoutOpening} employee(s) have no opening values yet`}
              description="They were calculated from zero, so their balances are too low until their openings are imported."
            />
          )}
          {result.emptyMonths.length > 0 && (
            <Alert
              type="warning"
              showIcon
              style={{ marginTop: 12 }}
              message="No finalized attendance for these months"
              description={result.emptyMonths.map((m) => dayjs(m + "-01").format("MMM YYYY")).join(", ")}
            />
          )}
        </div>
      )}
    </Modal>
  );
};

export default BackfillElModal;

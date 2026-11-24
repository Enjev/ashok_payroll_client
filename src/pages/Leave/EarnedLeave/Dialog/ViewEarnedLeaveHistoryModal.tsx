import React, { useEffect, useState } from "react";
import { Modal, Select, Table, Tag, Spin, Empty, Space, Typography, Tooltip } from "antd";
import type { ColumnsType } from "antd/es/table";
import { EyeOutlined } from "@ant-design/icons";
import { leaveService } from "../../../../services/api.services";
import toastService from "../../../../utils/toastService";
import { getErrorMessage } from "../../../../utils/errorMessage";

const { Text } = Typography;

interface LedgerRow {
  year: number;
  month: number;
  monthName: string;
  openingCumWorkedDays: number;
  monthWorkedDays: number;
  closingCumWorkedDays: number;
  openingRemainingDays: number;
  earnedElDays: number;
  closingRemainingDays: number;
  openingBalance: number;
  encashedDays: number;
  closingBalance: number;
  eligible: boolean;
  becameEligible: boolean;
}

interface ViewEarnedLeaveHistoryModalProps {
  open: boolean;
  empNo: string | null;
  initialYear: number;
  onCancel: () => void;
}

const n = (v: number | null | undefined, digits = 1) => Number(v || 0).toFixed(digits).replace(/\.0+$/, "");

/** Month-by-month EL record: what came in, what was paid out, what is left. */
const ViewEarnedLeaveHistoryModal: React.FC<ViewEarnedLeaveHistoryModalProps> = ({
  open,
  empNo,
  initialYear,
  onCancel,
}) => {
  const [year, setYear] = useState<number>(initialYear);
  const [loading, setLoading] = useState(false);
  const [summary, setSummary] = useState<any | null>(null);
  const [months, setMonths] = useState<LedgerRow[]>([]);

  useEffect(() => {
    if (open) setYear(initialYear);
  }, [open, initialYear]);

  useEffect(() => {
    if (!open || !empNo) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const res = await leaveService.getEarnedLeaveLedger(empNo, year);
        if (cancelled) return;
        setSummary(res?.data?.summary ?? null);
        setMonths(res?.data?.months ?? []);
      } catch (e: any) {
        if (!cancelled) toastService.error(getErrorMessage(e, "Failed to load the EL ledger"));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, empNo, year]);

  const columns: ColumnsType<LedgerRow> = [
    { title: "Month", key: "month", width: 80, fixed: "left", render: (_, r) => <b>{r.monthName}</b> },
    {
      title: "Worked this month",
      dataIndex: "monthWorkedDays",
      width: 120,
      align: "center",
      render: (v) => n(v),
    },
    {
      title: "Total worked",
      dataIndex: "closingCumWorkedDays",
      width: 140,
      align: "center",
      render: (v, r) => (
        <Space size={4}>
          <span>{n(v)}</span>
          {r.becameEligible && <Tag color="success" style={{ margin: 0 }}>Reached 240</Tag>}
        </Space>
      ),
    },
    {
      title: "Carry",
      key: "carry",
      width: 110,
      align: "center",
      render: (_, r) => `${n(r.openingRemainingDays)} → ${n(r.closingRemainingDays)}`,
    },
    {
      title: "EL earned",
      dataIndex: "earnedElDays",
      width: 90,
      align: "center",
      render: (v) => <span style={{ color: "#9333ea", fontWeight: 600 }}>{n(v)}</span>,
    },
    { title: "Opening", dataIndex: "openingBalance", width: 90, align: "center", render: (v) => n(v) },
    {
      title: "Paid on payslip",
      dataIndex: "encashedDays",
      width: 120,
      align: "center",
      render: (v) => (Number(v) > 0 ? <b style={{ color: "#2563eb" }}>{n(v)}</b> : "-"),
    },
    {
      title: "Closing",
      key: "closing",
      width: 100,
      align: "center",
      render: (_, r) =>
        r.eligible ? (
          <b>{n(r.closingBalance)}</b>
        ) : (
          <Tooltip title={`${n(r.closingBalance)} accruing; unlocks at 240 worked days`}>
            <Tag style={{ margin: 0 }}>Nil</Tag>
          </Tooltip>
        ),
    },
  ];

  const years = Array.from({ length: 5 }, (_, i) => initialYear - 3 + i);

  return (
    <Modal
      title={
        <Space>
          <EyeOutlined style={{ color: "#2563eb" }} />
          <span style={{ fontSize: 16, fontWeight: 600 }}>
            Earned Leave Ledger{summary ? ` — ${summary.empName} (${summary.empNo})` : ""}
          </span>
        </Space>
      }
      open={open}
      onCancel={onCancel}
      footer={null}
      width={900}
      destroyOnClose
    >
      <Spin spinning={loading}>
        {summary && (
          <Space size="large" wrap style={{ marginBottom: 12 }}>
            <Text>
              Total worked: <b>{n(summary.cumWorkedDays)}</b>
            </Text>
            <Text>
              Remaining: <b>{n(summary.remainingDays)}</b>
            </Text>
            <Text>
              EL balance: {summary.eligible ? <b>{n(summary.elBalance)}</b> : <Tag>Nil</Tag>}
            </Text>
            {summary.eligible ? (
              <Tag color="success">Eligible</Tag>
            ) : (
              <Tag color="warning">{n(summary.daysToEligible)} days to 240</Tag>
            )}
            {summary.openingAsOfMonth && (
              <Text type="secondary">
                Opening carried over as of {summary.openingAsOfMonth}: worked {n(summary.openingWorkedDays)}, EL{" "}
                {n(summary.openingElBalance)}
              </Text>
            )}
          </Space>
        )}

        <div style={{ marginBottom: 12 }}>
          <Text strong style={{ marginRight: 8 }}>Year</Text>
          <Select
            value={year}
            onChange={setYear}
            style={{ width: 100 }}
            options={years.map((y) => ({ label: y, value: y }))}
          />
        </div>

        {months.length === 0 && !loading ? (
          <Empty description="No months calculated yet. A month appears here once its attendance is finalized." />
        ) : (
          <Table
            size="small"
            rowKey={(r) => `${r.year}-${r.month}`}
            columns={columns}
            dataSource={months}
            pagination={false}
            scroll={{ x: 850 }}
          />
        )}
      </Spin>
    </Modal>
  );
};

export default ViewEarnedLeaveHistoryModal;

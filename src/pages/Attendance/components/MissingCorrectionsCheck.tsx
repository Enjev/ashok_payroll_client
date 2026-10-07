import React, { useState } from "react";
import { Alert, Button, Descriptions, Modal, Popconfirm, Result, Space, Spin, Table, Tag, Typography } from "antd";
import { SafetyCertificateOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import { attendanceService } from "../../../services/api.services";
import toastService from "../../../utils/toastService";

const { Text } = Typography;

interface RepairDay {
  summaryId: number;
  empNo: string;
  empName?: string | null;
  date: string;
  actionType?: string | null;
  status?: string | null;
  action: "CLEAR_EMPTY_MARKER" | "RESYNC";
}

interface RepairReport {
  applied: boolean;
  startDate: string;
  endDate: string;
  days: number;
  employees: number;
  byAction: Record<string, number>;
  cleared: number;
  resynced: number;
  failed: number;
  stillFlaggedWithoutCorrection: number;
  items: RepairDay[];
}

interface Props {
  /** The period the page is showing. */
  getRange: () => { startDate: string; endDate: string };
  /** Called after a fix so the page can reload its list. */
  onFixed: () => void;
  size?: "small" | "middle";
}

const FLAG_LABEL: Record<string, string> = {
  MISSED_OUT: "Missed Out",
  MISSED_IN: "Missed In",
  MISSING_OUT_PUNCH: "Missing Out Punch",
  MISSING_IN_PUNCH: "Missing In Punch",
  UNMATCHED_PUNCH: "Unmatched Punch",
  INSUFFICIENT_HOURS: "Insufficient Hours",
  LATE_IN: "Late In",
  EARLY_OUT: "Early Out",
};
const flagLabel = (f?: string | null) => (f ? FLAG_LABEL[f] || f.replace(/_/g, " ") : "—");

/**
 * Finds days an attendance record flags as needing action that have no correction in the list. They
 * block finalising the month and cannot be seen in Attendance Correction. The check only reads;
 * nothing is changed until the person confirms the fix, and corrections that already exist are never
 * rewritten.
 */
const MissingCorrectionsCheck: React.FC<Props> = ({ getRange, onFixed, size }) => {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [applying, setApplying] = useState(false);
  const [report, setReport] = useState<RepairReport | null>(null);
  const [done, setDone] = useState<RepairReport | null>(null);

  const check = async () => {
    setOpen(true);
    setDone(null);
    setReport(null);
    setLoading(true);
    try {
      const { startDate, endDate } = getRange();
      const res = await attendanceService.repairMissingCorrections({ startDate, endDate, apply: false });
      setReport(res?.data || null);
    } catch (err: any) {
      toastService.error(err || "Failed to check for missing corrections");
      setOpen(false);
    } finally {
      setLoading(false);
    }
  };

  const fix = async () => {
    if (!report) return;
    setApplying(true);
    try {
      const res = await attendanceService.repairMissingCorrections({
        startDate: report.startDate,
        endDate: report.endDate,
        apply: true,
      });
      setDone(res?.data || null);
      onFixed();
    } catch (err: any) {
      toastService.error(err || "Failed to fix the missing corrections");
    } finally {
      setApplying(false);
    }
  };

  const period = (r: { startDate: string; endDate: string }) =>
    r.startDate === r.endDate
      ? dayjs(r.startDate).format("DD MMM YYYY")
      : `${dayjs(r.startDate).format("DD MMM YYYY")} to ${dayjs(r.endDate).format("DD MMM YYYY")}`;

  const clearCount = report?.byAction?.CLEAR_EMPTY_MARKER ?? 0;
  const resyncCount = report?.byAction?.RESYNC ?? 0;

  let body: React.ReactNode;
  if (loading || !report) {
    body = <div style={{ padding: 40, textAlign: "center" }}><Spin tip="Checking…" /></div>;
  } else if (done) {
    body = (
      <Result
        status={done.failed > 0 ? "warning" : "success"}
        title={done.failed > 0 ? "Fixed, with some failures" : "Fixed"}
        subTitle={`${done.resynced} day(s) now have a correction to review, ${done.cleared} leftover flag(s) cleared${
          done.failed ? `, ${done.failed} failed` : ""
        }. Corrections that already existed were not changed.`}
        extra={
          done.stillFlaggedWithoutCorrection > 0 ? (
            <Text type="warning">{done.stillFlaggedWithoutCorrection} day(s) are still flagged without a correction. Run the check again.</Text>
          ) : null
        }
      />
    );
  } else if (report.days === 0) {
    body = (
      <Result
        status="success"
        title="Nothing missing"
        subTitle={`Every day flagged for action in ${period(report)} has a correction to review.`}
      />
    );
  } else {
    body = (
      <Space direction="vertical" size={12} style={{ width: "100%" }}>
        <Alert
          type="warning"
          showIcon
          message={`${report.days} day(s) for ${report.employees} employee(s) are flagged for action but have no correction`}
          description="These days cannot be seen below and they block finalising the month. Nothing changes until you press Fix."
        />
        <Descriptions size="small" column={1} bordered>
          <Descriptions.Item label="Will become a correction to review">{resyncCount} day(s)</Descriptions.Item>
          <Descriptions.Item label="Leftover flag on a day with no punches (cleared, status untouched)">{clearCount} day(s)</Descriptions.Item>
        </Descriptions>
        <Table<RepairDay>
          size="small"
          rowKey="summaryId"
          dataSource={report.items}
          pagination={{ pageSize: 8, showSizeChanger: false, hideOnSinglePage: true }}
          columns={[
            {
              title: "Employee",
              key: "emp",
              render: (_: unknown, r: RepairDay) => (
                <>
                  <div style={{ fontWeight: 500 }}>{r.empName || r.empNo}</div>
                  <Text type="secondary" style={{ fontSize: 12 }}>{r.empNo}</Text>
                </>
              ),
            },
            { title: "Date", dataIndex: "date", key: "date", render: (d: string) => dayjs(d).format("DD MMM YYYY") },
            { title: "Flag", dataIndex: "actionType", key: "actionType", render: (f: string) => <Tag>{flagLabel(f)}</Tag> },
            {
              title: "What the fix does",
              dataIndex: "action",
              key: "action",
              render: (a: RepairDay["action"]) =>
                a === "CLEAR_EMPTY_MARKER" ? <Tag color="default">Clear leftover flag</Tag> : <Tag color="blue">Create correction</Tag>,
            },
          ]}
        />
        {report.items.length < report.days && (
          <Text type="secondary">Showing the first {report.items.length} of {report.days} days; the fix covers all of them.</Text>
        )}
      </Space>
    );
  }

  return (
    <>
      <Button icon={<SafetyCertificateOutlined />} onClick={check} size={size}>
        Check for missing corrections
      </Button>
      <Modal
        title="Missing corrections"
        open={open}
        onCancel={() => setOpen(false)}
        width={760}
        destroyOnHidden
        footer={
          <Space>
            <Button onClick={() => setOpen(false)}>{done || (report && report.days === 0) ? "Close" : "Cancel"}</Button>
            {report && report.days > 0 && !done && (
              <Popconfirm
                title={`Fix ${report.days} day(s)?`}
                description="Existing corrections are not changed. This creates the missing ones and clears leftover flags."
                okText="Fix"
                onConfirm={fix}
              >
                <Button type="primary" loading={applying}>Fix {report.days} day(s)</Button>
              </Popconfirm>
            )}
          </Space>
        }
      >
        <Text type="secondary" style={{ display: "block", marginBottom: 12 }}>
          Period: {report ? period(report) : (() => { const r = getRange(); return period(r); })()}
        </Text>
        {body}
      </Modal>
    </>
  );
};

export default MissingCorrectionsCheck;

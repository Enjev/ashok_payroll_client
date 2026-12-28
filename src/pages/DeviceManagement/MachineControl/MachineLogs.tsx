import React, { useEffect, useState } from "react";
import { Table, Tag } from "antd";
import { deviceService } from "../../../services/api.services";
import { getErrorMessage } from "../../../utils/errorMessage";
import toastService from "../../../utils/toastService";
import { fmtTime } from "./controlLogic";

const PUNCH_COLOR: Record<string, string> = {
  PENDING: "processing",
  PROCESSED: "success",
  DUPLICATE: "default",
  UNMATCHED: "warning",
  REVIEW: "orange",
  ERROR: "error",
  SKIPPED: "default",
};

interface Props {
  deviceId: number;
  /** Changes when the page is refreshed or something is done to the machine. */
  refreshKey: number;
}

/** Rows for one log tab, fetched when the tab is first opened and again when refreshKey changes. */
function useRows(fetch: () => Promise<any[]>, deviceId: number, refreshKey: number, failed: string) {
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let stale = false;
    setLoading(true);
    fetch()
      .then((r) => !stale && setRows(r))
      .catch((err) => !stale && toastService.error(getErrorMessage(err, failed)))
      .finally(() => !stale && setLoading(false));
    return () => {
      stale = true;
    };
    // fetch is rebuilt on every render; the machine and the refresh key are what matter
    // eslint-disable-next-line
  }, [deviceId, refreshKey]);
  return { rows, loading };
}

export const PunchesTab: React.FC<Props> = ({ deviceId, refreshKey }) => {
  const { rows, loading } = useRows(
    async () => (await deviceService.getMachinePunches(deviceId, undefined, 0, 30))?.data?.content ?? [],
    deviceId, refreshKey, "Failed to load the punches"
  );
  return (
    <Table
      size="small"
      rowKey="inboxId"
      loading={loading}
      dataSource={rows}
      pagination={false}
      scroll={{ x: "max-content" }}
      columns={[
        { title: "Machine ID", dataIndex: "pin", width: 90 },
        { title: "Punch time", dataIndex: "punchTime", render: fmtTime },
        { title: "Result", dataIndex: "processingStatus", render: (s: string) => <Tag color={PUNCH_COLOR[s]}>{s}</Tag> },
        { title: "Detail", dataIndex: "message" },
      ]}
    />
  );
};

export const ContactTab: React.FC<Props> = ({ deviceId, refreshKey }) => {
  const { rows, loading } = useRows(
    async () => (await deviceService.getMachineHealth(deviceId, 24))?.data ?? [],
    deviceId, refreshKey, "Failed to load the contact log"
  );
  return (
    <Table
      size="small"
      rowKey={(r: any) => r.receivedAt}
      loading={loading}
      dataSource={rows}
      pagination={{ pageSize: 12 }}
      scroll={{ x: "max-content" }}
      columns={[
        { title: "Time", dataIndex: "receivedAt", render: fmtTime },
        { title: "Address", dataIndex: "sourceIp" },
        { title: "Clock difference (s)", dataIndex: "driftSeconds" },
      ]}
    />
  );
};

export const EventsTab: React.FC<Props> = ({ deviceId, refreshKey }) => {
  const { rows, loading } = useRows(
    async () => (await deviceService.getMachineEvents(deviceId, 0, 30))?.data?.content ?? [],
    deviceId, refreshKey, "Failed to load the history"
  );
  return (
    <Table
      size="small"
      rowKey="logId"
      loading={loading}
      dataSource={rows}
      pagination={{ pageSize: 10 }}
      scroll={{ x: "max-content" }}
      columns={[
        { title: "When", dataIndex: "createdDateTime", render: fmtTime, width: 180 },
        { title: "Event", dataIndex: "eventType", width: 200 },
        { title: "Detail", dataIndex: "eventData" },
      ]}
    />
  );
};

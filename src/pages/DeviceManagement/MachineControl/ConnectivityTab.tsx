import React, { useEffect, useState } from "react";
import { Col, Row, Segmented, Statistic, Table, Tag } from "antd";
import { deviceService } from "../../../services/api.services";
import { getErrorMessage } from "../../../utils/errorMessage";
import toastService from "../../../utils/toastService";
import { fmtTime } from "./controlLogic";

interface Outage {
  wentOffline: string;
  cameOnline: string | null;
  minutes: number | null;
  ongoing: boolean;
}

interface Connectivity {
  offlineNow: boolean;
  outageCount: number;
  offlineMinutes: number;
  outages: Outage[];
}

const duration = (minutes: number | null) => {
  if (minutes == null) return "-";
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  return [days && `${days} d`, hours && `${hours} h`, `${minutes % 60} min`].filter(Boolean).join(" ");
};

/** When this machine went offline, when it came back, and how long it was away. */
const ConnectivityTab: React.FC<{ deviceId: number; refreshKey: number }> = ({ deviceId, refreshKey }) => {
  const [days, setDays] = useState(30);
  const [data, setData] = useState<Connectivity | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let stale = false;
    setLoading(true);
    deviceService
      .getMachineConnectivity(deviceId, days)
      .then((r) => !stale && setData(r?.data ?? null))
      .catch((err) => {
        if (stale) return;
        setData(null);
        toastService.error(getErrorMessage(err, "Failed to load the online and offline history"));
      })
      .finally(() => !stale && setLoading(false));
    return () => {
      stale = true;
    };
  }, [deviceId, refreshKey, days]);

  return (
    <>
      <Segmented
        value={days}
        onChange={(v) => setDays(Number(v))}
        options={[
          { label: "7 days", value: 7 },
          { label: "30 days", value: 30 },
          { label: "90 days", value: 90 },
        ]}
        style={{ marginBottom: 16 }}
      />
      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col xs={12} md={6}>
          <Statistic title="Times offline" value={data?.outageCount ?? "-"} />
        </Col>
        <Col xs={12} md={6}>
          <Statistic title="Total time offline" value={data ? duration(data.offlineMinutes) : "-"} />
        </Col>
      </Row>
      <Table
        size="small"
        rowKey="wentOffline"
        loading={loading}
        dataSource={data?.outages ?? []}
        pagination={{ pageSize: 10 }}
        scroll={{ x: "max-content" }}
        locale={{ emptyText: "No offline periods recorded" }}
        columns={[
          { title: "Went offline", dataIndex: "wentOffline", render: fmtTime, width: 200 },
          {
            title: "Came back online",
            dataIndex: "cameOnline",
            width: 200,
            render: (v: string | null, r: Outage) =>
              r.ongoing ? <Tag color="error">Still offline</Tag> : v ? fmtTime(v) : "Not recorded",
          },
          { title: "Time offline", dataIndex: "minutes", render: duration },
        ]}
      />
    </>
  );
};

export default ConnectivityTab;

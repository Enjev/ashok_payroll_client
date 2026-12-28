import React, { useState } from "react";
import { Button, Col, DatePicker, Descriptions, Modal, Row, Space, Statistic, Switch, Tag, Tooltip, Typography } from "antd";
import dayjs, { Dayjs } from "dayjs";
import { deviceService } from "../../../services/api.services";
import { fmtTime } from "./controlLogic";

const { Text } = Typography;

interface Props {
  detail: any;
  canApprove: boolean;
  act: (fn: () => Promise<any>, ok: string) => Promise<boolean>;
}

/** What the machine is, what it has sent today, and whether its punches count. */
const OverviewTab: React.FC<Props> = ({ detail, canApprove, act }) => {
  const [countFromOpen, setCountFromOpen] = useState(false);
  const [countFrom, setCountFrom] = useState<Dayjs | null>(null);
  const d = detail.device;

  const askCountFrom = () => {
    setCountFrom(d.pushCountFrom ? dayjs(d.pushCountFrom) : null);
    setCountFromOpen(true);
  };

  return (
    <>
      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col xs={24} sm={8}><Statistic title="Punches today" value={detail.punchesToday} /></Col>
        <Col xs={24} sm={8}><Statistic title="Waiting to process" value={detail.punchesWaiting} /></Col>
        <Col xs={24} sm={8}>
          <Statistic title="Need review" value={detail.punchesNeedingReview} valueStyle={detail.punchesNeedingReview ? { color: "#d46b08" } : undefined} />
        </Col>
      </Row>

      <Descriptions size="small" bordered column={{ xs: 1, md: 2 }} style={{ marginBottom: 16 }}>
        <Descriptions.Item label="Serial"><Text code>{d.esslSerial}</Text></Descriptions.Item>
        <Descriptions.Item label="Branch">{d.branchName || "-"}</Descriptions.Item>
        <Descriptions.Item label="Direction">{d.deviceType === "IN" ? "In only" : d.deviceType === "OUT" ? "Out only" : "In and out"}</Descriptions.Item>
        <Descriptions.Item label="Time zone">{d.deviceTimezone || "-"}</Descriptions.Item>
        <Descriptions.Item label="Model">{d.model || "-"}</Descriptions.Item>
        <Descriptions.Item label="Firmware">{d.firmware || "-"}</Descriptions.Item>
        <Descriptions.Item label="Last contact">{fmtTime(d.lastSeenAt)}</Descriptions.Item>
        <Descriptions.Item label="Last punch">{fmtTime(d.lastPunchAt)}</Descriptions.Item>
        <Descriptions.Item label="Address">{d.lastSeenIp || "-"}</Descriptions.Item>
        <Descriptions.Item label="Users / records on machine">{d.userCount ?? "-"} / {d.logCount ?? "-"}</Descriptions.Item>
        <Descriptions.Item label="Fingerprints / faces">
          <Tooltip
            title={
              d.fingerprintAlgorithm || d.faceAlgorithm
                ? `Finger system ${d.fingerprintAlgorithm || "-"}, face system ${d.faceAlgorithm || "-"}. A face copies only between machines with the same face system.`
                : "Reported by the machine when it restarts"
            }
          >
            <span>{d.fingerprintCount ?? "-"} / {d.faceCount ?? "-"}</span>
          </Tooltip>
        </Descriptions.Item>
        <Descriptions.Item label="Approved by">{d.approvedBy ? `${d.approvedBy} on ${fmtTime(d.approvedAt)}` : "-"}</Descriptions.Item>
        <Descriptions.Item label="Note">{d.statusReason || "-"}</Descriptions.Item>
      </Descriptions>

      {(d.status === "APPROVED" || d.status === "SUSPENDED") && (
        <div>
          <Space align="center" wrap>
            <Switch
              checked={Boolean(d.pushProcessingEnabled)}
              disabled={!canApprove}
              onChange={(on) => {
                if (on) {
                  askCountFrom();
                } else {
                  act(() => deviceService.setMachineProcessing(d.deviceId, false),
                    "Punches are being received but not counted");
                }
              }}
            />
            <Text strong>Count this machine's punches in attendance</Text>
            {d.pushProcessingEnabled && d.pushCountFrom && <Tag color="blue">from {d.pushCountFrom}</Tag>}
            {d.pushProcessingEnabled && canApprove && (
              <Button size="small" type="link" onClick={askCountFrom}>Change date</Button>
            )}
          </Space>
          <div>
            <Text type="secondary">
              Off means punches are stored but attendance still comes from the old sync. Turn on once you have checked the punches match the old sync.
            </Text>
          </div>
        </div>
      )}

      <Modal
        title={d.pushProcessingEnabled ? "Change the count-from date" : "Start counting this machine's punches"}
        open={countFromOpen}
        okText={d.pushProcessingEnabled ? "Change date" : "Turn on"}
        okButtonProps={{ disabled: !countFrom }}
        onCancel={() => setCountFromOpen(false)}
        onOk={async () => {
          if (!countFrom) return;
          setCountFromOpen(false);
          await act(
            () => deviceService.setMachineProcessing(d.deviceId, true, countFrom.format("YYYY-MM-DD")),
            "Punches from this machine now count in attendance"
          );
        }}
      >
        <p>
          Only punches on or after this date become attendance. Older punches stay stored but are not
          counted. If you choose an earlier date than before, the stored punches from that date on are
          counted too, so check for days already corrected by hand.
        </p>
        <DatePicker
          value={countFrom}
          onChange={(v) => setCountFrom(v)}
          format="DD-MM-YYYY"
          disabledDate={(c) => c.isAfter(dayjs().add(1, "day"))}
          style={{ width: "100%" }}
        />
      </Modal>
    </>
  );
};

export default OverviewTab;

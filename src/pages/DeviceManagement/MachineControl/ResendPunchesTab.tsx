import React, { useMemo, useState } from "react";
import { Alert, Button, Card, Col, DatePicker, Row, Space, Table, Tag, Typography } from "antd";
import { CloudDownloadOutlined } from "@ant-design/icons";
import dayjs, { Dayjs } from "dayjs";
import { deviceService } from "../../../services/api.services";
import {
  COMMAND_STATUS,
  commandResult,
  fmtTime,
  MachineCommand,
  MAX_RESEND_DAYS,
  resendPresets,
  resendProblem,
  toServerTime,
} from "./controlLogic";

const { RangePicker } = DatePicker;
const { Text, Paragraph } = Typography;

interface Props {
  device: any;
  commands: MachineCommand[];
  canChange: boolean;
  act: (fn: () => Promise<any>, ok: string) => Promise<boolean>;
}

/** Ask the machine to send its stored punches for a chosen period again. */
const ResendPunchesTab: React.FC<Props> = ({ device, commands, canChange, act }) => {
  const [range, setRange] = useState<[Dayjs | null, Dayjs | null]>([dayjs().subtract(2, "day").startOf("day"), dayjs()]);
  const [sending, setSending] = useState(false);
  const problem = resendProblem(range[0], range[1]);
  const presets = useMemo(() => resendPresets(), []);
  const recent = commands.filter((c) => c.commandType === "SYNC_LOGS").slice(0, 10);

  const send = async () => {
    if (problem || !range[0] || !range[1]) return;
    setSending(true);
    await act(
      () =>
        deviceService.queueMachineCommand(device.deviceId, {
          commandType: "SYNC_LOGS",
          fromTime: toServerTime(range[0]!),
          toTime: toServerTime(range[1]!),
        }),
      "Asked the machine to send those punches again."
    );
    setSending(false);
  };

  return (
    <Row gutter={[16, 16]}>
      <Col xs={24} lg={10}>
        <Card size="small" title="Period to send again">
          <Space direction="vertical" style={{ width: "100%" }} size="middle">
            <RangePicker
              showTime={{ format: "hh:mm A", use12Hours: true }}
              format="DD-MM-YYYY hh:mm A"
              value={range}
              onChange={(v) => setRange([v?.[0] ?? null, v?.[1] ?? null])}
              presets={presets}
              disabledDate={(d) => d.isAfter(dayjs().endOf("day"))}
              allowClear={false}
              style={{ width: "100%" }}
            />
            {range[0] && range[1] && !problem && (
              <Text type="secondary">
                {Math.max(1, Math.ceil(range[1].diff(range[0], "day", true)))} day(s) selected, at most {MAX_RESEND_DAYS}.
              </Text>
            )}
            {problem && <Alert type="warning" showIcon message={problem} />}
            <Button
              type="primary"
              icon={<CloudDownloadOutlined />}
              disabled={!canChange || !!problem}
              loading={sending}
              onClick={send}
              block
            >
              Ask the machine to send these punches
            </Button>
          </Space>
        </Card>
      </Col>
      <Col xs={24} lg={14}>
        <Card size="small" title="What happens">
          <Paragraph style={{ marginBottom: 8 }}>
            The machine sends every punch it still holds for the period. Punches we already have are skipped, so asking
            twice does no harm. New ones are stored and, if this machine's punches count in attendance, added to
            attendance from the count-from date.
          </Paragraph>
          <Paragraph type="secondary" style={{ marginBottom: 0 }}>
            Use it after the machine was offline, or to check a month against the old sync. A whole month can take a
            few minutes on a busy machine.
          </Paragraph>
        </Card>
      </Col>
      <Col span={24}>
        <Card size="small" title="Recent requests">
          <Table
            size="small"
            rowKey="commandId"
            dataSource={recent}
            pagination={false}
            locale={{ emptyText: "No punches have been asked for yet" }}
            columns={[
              { title: "Period", key: "label", render: (_, c: MachineCommand) => c.label || c.payload },
              {
                title: "Status",
                dataIndex: "status",
                width: 200,
                render: (s: string) => <Tag color={COMMAND_STATUS[s]?.color}>{COMMAND_STATUS[s]?.text ?? s}</Tag>,
              },
              { title: "Asked", dataIndex: "createdAt", render: fmtTime, width: 200 },
              { title: "By", dataIndex: "createdBy", width: 120 },
              { title: "Result", key: "result", render: (_, c: MachineCommand) => commandResult(c) },
            ]}
          />
        </Card>
      </Col>
    </Row>
  );
};

export default ResendPunchesTab;

import React, { useState } from "react";
import { Button, Popconfirm, Select, Space } from "antd";
import { deviceService } from "../../../services/api.services";

const COMMANDS = [
  { value: "SYNC_LOGS", label: "Send me the punches again (last 3 days)" },
  { value: "INFO", label: "Report machine details" },
  { value: "CHECK", label: "Check the connection" },
  { value: "REBOOT", label: "Restart the machine" },
];

interface Props {
  deviceId: number;
  act: (fn: () => Promise<any>, ok: string) => Promise<boolean>;
}

const SendCommand: React.FC<Props> = ({ deviceId, act }) => {
  const [command, setCommand] = useState<string>("SYNC_LOGS");
  const send = () =>
    act(() => deviceService.queueMachineCommand(deviceId, { commandType: command }),
      "Queued. The machine picks it up within a minute.");

  return (
    <Space style={{ marginBottom: 12 }} wrap>
      <Select value={command} onChange={setCommand} options={COMMANDS} style={{ width: 320, maxWidth: "100%" }} />
      <Popconfirm title="Restart this machine?" disabled={command !== "REBOOT"} onConfirm={send}>
        <Button type="primary" onClick={command === "REBOOT" ? undefined : send}>Send</Button>
      </Popconfirm>
    </Space>
  );
};

export default SendCommand;

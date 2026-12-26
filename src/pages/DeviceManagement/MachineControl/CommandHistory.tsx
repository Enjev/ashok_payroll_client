import React, { useMemo, useState } from "react";
import { Segmented, Space, Table, Tag, Typography } from "antd";
import { COMMAND_STATUS, commandResult, fmtTime, MachineCommand } from "./controlLogic";

const { Text } = Typography;

type Show = "ALL" | "OPEN" | "FAILED";

/** Everything asked of the machine, newest first, and what it answered. */
const CommandHistory: React.FC<{ commands: MachineCommand[] }> = ({ commands }) => {
  const [show, setShow] = useState<Show>("ALL");
  const open = commands.filter((c) => c.status === "QUEUED" || c.status === "SENT").length;
  const failed = commands.filter((c) => c.status === "FAILED").length;
  const shown = useMemo(
    () =>
      commands.filter((c) =>
        show === "OPEN" ? c.status === "QUEUED" || c.status === "SENT" : show === "FAILED" ? c.status === "FAILED" : true
      ),
    [commands, show]
  );

  return (
    <>
      <Space style={{ marginBottom: 12 }} wrap>
        <Segmented
          value={show}
          onChange={(v) => setShow(v as Show)}
          options={[
            { label: `All (${commands.length})`, value: "ALL" },
            { label: `Waiting (${open})`, value: "OPEN" },
            { label: `Failed (${failed})`, value: "FAILED" },
          ]}
        />
        <Text type="secondary">The latest 50 requests.</Text>
      </Space>
      <Table
        size="small"
        rowKey="commandId"
        dataSource={shown}
        pagination={{ pageSize: 20 }}
        columns={[
          { title: "What", key: "label", width: "28%", render: (_, c: MachineCommand) => c.label || c.commandType },
          {
            title: "Status",
            dataIndex: "status",
            width: 175,
            render: (s: string) => <Tag color={COMMAND_STATUS[s]?.color}>{COMMAND_STATUS[s]?.text ?? s}</Tag>,
          },
          { title: "Asked", dataIndex: "createdAt", render: fmtTime, width: 165 },
          { title: "Answered", dataIndex: "completedAt", render: fmtTime, width: 165 },
          { title: "By", dataIndex: "createdBy", width: 100 },
          {
            title: "Result",
            key: "result",
            render: (_, c: MachineCommand) =>
              c.status === "FAILED" ? <Text type="danger">{commandResult(c)}</Text> : commandResult(c),
          },
        ]}
      />
    </>
  );
};

export default CommandHistory;

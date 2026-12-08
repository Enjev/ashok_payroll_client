import React, { useCallback, useEffect, useState } from "react";
import { Card, DatePicker, Input, Select, Space, Table, Tag, Typography } from "antd";
import dayjs, { Dayjs } from "dayjs";
import { ChangeEntry, changeHistoryService } from "../../../services/support.service";
import { fieldChanges, readableName } from "./changeRows";

const { Title, Text } = Typography;
const PAGE_SIZE = 50;
const COUNT_LIMIT = 10000;

const ACTIONS = ["INSERT", "UPDATE", "DELETE", "LOGIN", "LOGIN_FAILED", "LOGOUT", "TRUNCATE"];
const ACTION_LABEL: Record<string, string> = { INSERT: "Added", UPDATE: "Changed", DELETE: "Deleted" };
const ACTION_COLOR: Record<string, string> = { INSERT: "green", UPDATE: "blue", DELETE: "red", LOGIN_FAILED: "orange" };
const actionLabel = (action: string) => ACTION_LABEL[action] ?? readableName(action);
const value = (v: string) => <span style={{ wordBreak: "break-all" }}>{v || "-"}</span>;

const ChangeHistory: React.FC = () => {
  const [range, setRange] = useState<[Dayjs, Dayjs] | null>([dayjs().subtract(6, "day"), dayjs()]);
  const [username, setUsername] = useState("");
  const [userType, setUserType] = useState<string>();
  const [action, setAction] = useState<string>();
  const [table, setTable] = useState<string>();
  const [recordKey, setRecordKey] = useState("");
  const [page, setPage] = useState(1);
  const [tables, setTables] = useState<string[]>([]);
  const [result, setResult] = useState<{ content: ChangeEntry[]; total: number }>({ content: [], total: 0 });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    changeHistoryService.tables().then(setTables).catch(() => setTables([]));
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setResult(await changeHistoryService.search({
        from: range?.[0].format("YYYY-MM-DD"),
        to: range?.[1].format("YYYY-MM-DD"),
        username: username || undefined,
        userType,
        action,
        table,
        recordKey: recordKey || undefined,
        page: page - 1,
        size: PAGE_SIZE,
      }));
    } catch {
      setResult({ content: [], total: 0 });
    } finally {
      setLoading(false);
    }
  }, [range, username, userType, action, table, recordKey, page]);

  useEffect(() => {
    void load();
  }, [load]);

  /** Any filter change starts again from the first page. */
  const filtered = <T,>(set: (value: T) => void) => (value: T) => {
    set(value);
    setPage(1);
  };

  return (
    <Card>
      <Title level={3} style={{ marginTop: 0, marginBottom: 4 }}>Change History</Title>
      <Text type="secondary">Every change and sign-in, with who made it. Entries cannot be edited or removed.</Text>

      <Space wrap style={{ margin: "16px 0" }}>
        <DatePicker.RangePicker
          value={range}
          format="DD MMM YYYY"
          onChange={(value) => filtered(setRange)(value && value[0] && value[1] ? [value[0], value[1]] : null)}
        />
        <Input.Search allowClear placeholder="Username" onSearch={filtered(setUsername)} style={{ width: 200 }} />
        <Select allowClear placeholder="Made by" value={userType} onChange={filtered(setUserType)} style={{ width: 150 }}
          options={[{ value: "SUPPORT", label: "Support" }, { value: "EMPLOYEE", label: "Employees" }]} />
        <Select allowClear placeholder="Action" value={action} onChange={filtered(setAction)} style={{ width: 150 }}
          options={ACTIONS.map((a) => ({ value: a, label: actionLabel(a) }))} />
        <Select allowClear showSearch placeholder="Area" value={table} onChange={filtered(setTable)} style={{ width: 240 }}
          optionFilterProp="label" options={tables.map((t) => ({ value: t, label: readableName(t) }))} />
        <Input.Search allowClear placeholder="Record, e.g. emp_no=1001" onSearch={filtered(setRecordKey)} style={{ width: 240 }} />
      </Space>

      {result.total > COUNT_LIMIT && (
        <div style={{ marginBottom: 8 }}>
          <Text type="warning">More than {COUNT_LIMIT.toLocaleString()} entries match. Narrow the dates or filters to reach older ones.</Text>
        </div>
      )}

      <Table
        rowKey="id"
        size="small"
        loading={loading}
        dataSource={result.content}
        scroll={{ x: true }}
        pagination={{
          current: page,
          pageSize: PAGE_SIZE,
          total: Math.min(result.total, COUNT_LIMIT),
          showSizeChanger: false,
          onChange: setPage,
        }}
        expandable={{
          rowExpandable: (e) => !!(e.oldValues || e.newValues),
          expandedRowRender: (e) => (
            <>
              <Table
                rowKey="field"
                size="small"
                pagination={false}
                dataSource={fieldChanges(e.oldValues, e.newValues)}
                columns={[
                  { title: "Field", dataIndex: "field", width: 220, render: readableName },
                  { title: "Before", dataIndex: "before", render: value },
                  { title: "After", dataIndex: "after", render: value },
                ]}
              />
              <Text type="secondary">
                {[e.requestPath, e.ipAddress && `from ${e.ipAddress}`].filter(Boolean).join(" ")}
              </Text>
            </>
          ),
        }}
        columns={[
          { title: "When", dataIndex: "occurredAt", render: (at: string) => dayjs(at).format("DD MMM YYYY, hh:mm:ss A") },
          {
            title: "Who",
            render: (_: unknown, e: ChangeEntry) => (
              <Space size={4}>
                <span>{e.username === "SYSTEM" ? "System" : e.username}</span>
                {e.userType === "SUPPORT" && <Tag color="purple">Support</Tag>}
              </Space>
            ),
          },
          { title: "Action", dataIndex: "action", render: (a: string) => <Tag color={ACTION_COLOR[a]}>{actionLabel(a)}</Tag> },
          { title: "Area", dataIndex: "tableName", render: readableName },
          { title: "Record", dataIndex: "recordKey" },
        ]}
      />
    </Card>
  );
};

export default ChangeHistory;

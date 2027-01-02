import React from "react";
import { Button, Checkbox, DatePicker, Typography } from "antd";
import { ClockCircleOutlined, DeleteOutlined, PlusOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import { formatMins, WorkSession } from "../../../utils/workSessions";
import { rowMinutes, rowsWorkedMins, StintRow } from "../../../utils/stints";

const { Text } = Typography;

interface Props {
  rows: StintRow[];
  onChange: (rows: StintRow[]) => void;
  /** The machine's own stints, kept in view beside what HR enters. */
  punches: WorkSession[];
  attendDate: string;
  breakMins: number;
  expectedMins: number;
  problem: string | null;
}

const FORMAT = "DD MMM hh:mm A";
const when = (t: string | null, missing: string) => (t ? dayjs(t).format(FORMAT) : missing);

/** Each stint of the day with its own punch in and out. Only the ticked ones count as worked. */
const StintEditor: React.FC<Props> = ({ rows, onChange, punches, attendDate, breakMins, expectedMins, problem }) => {
  const update = (index: number, change: Partial<StintRow>) =>
    onChange(rows.map((r, i) => (i === index ? { ...r, ...change } : r)));

  const day = dayjs(attendDate).startOf("day");
  const outOfRange = (d: dayjs.Dayjs) => d.isBefore(day.subtract(1, "day")) || d.isAfter(day.add(2, "day").endOf("day"));

  const picker = (index: number, side: "inTime" | "outTime", label: string) => (
    <DatePicker
      aria-label={`Stint ${index + 1} ${label}`}
      showTime={{ format: "hh:mm A", use12Hours: true }}
      format={FORMAT}
      needConfirm={false}
      placeholder={`Enter ${label}`}
      value={rows[index][side]}
      defaultPickerValue={day}
      disabledDate={outOfRange}
      status={rows[index].counted && !rows[index][side] ? "warning" : undefined}
      onChange={(v) => update(index, { [side]: v ? v.startOf("minute") : null })}
      style={{ width: 190 }}
    />
  );

  return (
    <div className="work-sessions-panel">
      <Text strong><ClockCircleOutlined /> Work sessions</Text>
      <Text type="secondary" style={{ marginLeft: 8, fontSize: 12 }}>Tick the stints that count. Each is saved separately.</Text>

      <div className="work-sessions-list">
        {rows.map((r, i) => (
          <div className="work-sessions-row" key={i}>
            <Checkbox checked={r.counted} onChange={(e) => update(i, { counted: e.target.checked })}>
              Stint {i + 1}
            </Checkbox>
            {picker(i, "inTime", "punch in")}
            <Text type="secondary">→</Text>
            {picker(i, "outTime", "punch out")}
            <Text strong={r.counted} type={r.counted ? undefined : "secondary"} style={{ marginLeft: "auto" }}>
              {r.counted ? formatMins(rowMinutes(r)) : "Not counted"}
            </Text>
            {i >= punches.length && (
              <Button type="text" size="small" icon={<DeleteOutlined />} aria-label={`Remove stint ${i + 1}`}
                      onClick={() => onChange(rows.filter((_, j) => j !== i))} />
            )}
          </div>
        ))}
      </div>
      <Button size="small" icon={<PlusOutlined />}
              onClick={() => onChange([...rows, { inTime: null, outTime: null, counted: true }])}>
        Add stint
      </Button>

      <div className="work-sessions-totals">
        <div>
          Worked <Text strong>{formatMins(rowsWorkedMins(rows, breakMins))}</Text>
          <Text type="secondary"> after the {formatMins(breakMins)} break · expected {formatMins(expectedMins)}</Text>
        </div>
        {punches.length > 0 && (
          <Text type="secondary" style={{ fontSize: 12 }}>
            Machine punches: {punches.map((p) => `${when(p.inTime, "no punch in")} → ${when(p.outTime, "no punch out")}`).join("; ")}
          </Text>
        )}
        {problem && <div role="alert"><Text type="danger" style={{ fontSize: 12 }}>{problem}</Text></div>}
      </div>
    </div>
  );
};

export default StintEditor;

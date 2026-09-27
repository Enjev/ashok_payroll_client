import React, { useMemo, useState } from "react";
import { Button, Space, Tag, TimePicker, Typography } from "antd";
import { ClockCircleOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import { dayFigures, formatMins, outOnStintDay, stintMinutes, WorkSession } from "../../../utils/workSessions";

const { Text } = Typography;

interface Props {
  sessions: WorkSession[];
  spanMins?: number | null;
  breakMins?: number | null;
  expectedWorkMins?: number | null;
  /** Called when the reviewer takes the figures, e.g. after supplying a missing punch-out. */
  onApply?: (workedMins: number, overtimeMins: number) => void;
}

const when = (t: string | null) => (t ? dayjs(t).format("DD MMM hh:mm A") : null);

/**
 * The stints a day's taps show, the gap between them, and what the day is worth.
 *
 * First-in to last-out cannot explain a split day — 08:26 → 02:50 reads as eighteen hours at work
 * when it was two stints and a five-hour gap. This shows the reviewer each stint and lets them
 * supply the punch-out one of them is missing, so the overtime they approve is the overtime worked.
 */
export const WorkSessionsPanel: React.FC<Props> = ({ sessions, spanMins, breakMins, expectedWorkMins, onApply }) => {
  const [suppliedOuts, setSuppliedOuts] = useState<Record<number, dayjs.Dayjs | null>>({});
  const brk = breakMins ?? 0;
  const expected = expectedWorkMins ?? 480;

  const figures = useMemo(() => dayFigures(sessions, brk, expected, suppliedOuts), [sessions, brk, expected, suppliedOuts]);
  const supplied = Object.values(suppliedOuts).some(Boolean);

  if (!sessions || sessions.length === 0) return null;

  return (
    <div className="work-sessions-panel">
      <Text strong>
        <ClockCircleOutlined /> Work sessions
      </Text>
      {sessions.length > 1 && (
        <Text type="secondary" style={{ marginLeft: 8, fontSize: 12 }}>
          Only the time inside each stint counts as work.
        </Text>
      )}

      <div className="work-sessions-list">
        {sessions.map((s, i) => {
          const prev = i > 0 ? sessions[i - 1] : null;
          const prevEnd = prev ? prev.outTime || null : null;
          const gap = prevEnd && s.inTime ? dayjs(s.inTime).diff(dayjs(prevEnd), "minute") : null;
          const open = !!s.inTime && !s.outTime;
          return (
            <React.Fragment key={i}>
              {gap !== null && gap > 0 && (
                <div className="work-sessions-gap">
                  <Text type="secondary">Gap {formatMins(gap)} — not counted</Text>
                </div>
              )}
              <div className="work-sessions-row">
                <Tag>Stint {i + 1}</Tag>
                <Text>{when(s.inTime) || <Text type="warning">No punch-in</Text>}</Text>
                <Text type="secondary"> → </Text>
                {open ? (
                  <Space size={4}>
                    <Text type="warning">No punch-out</Text>
                    <TimePicker
                      size="small"
                      format="hh:mm A"
                      use12Hours
                      placeholder="Supply punch-out"
                      value={suppliedOuts[i] || null}
                      onChange={(v) =>
                        setSuppliedOuts((cur) => ({ ...cur, [i]: v && s.inTime ? outOnStintDay(s.inTime, v) : null }))
                      }
                    />
                  </Space>
                ) : (
                  <Text>{when(s.outTime) || <Text type="warning">No punch-out</Text>}</Text>
                )}
                <Text strong style={{ marginLeft: "auto" }}>
                  {formatMins(stintMinutes(s, suppliedOuts[i]))}
                </Text>
              </div>
            </React.Fragment>
          );
        })}
      </div>

      <div className="work-sessions-totals">
        <div>
          At work <Text strong>{formatMins(figures.atWorkMins)}</Text>
          {spanMins ? <Text type="secondary"> of a {formatMins(spanMins)} span</Text> : null}
        </div>
        <div>
          After the {formatMins(brk)} break <Text strong>{formatMins(figures.workedMins)}</Text>
          <Text type="secondary"> · expected {formatMins(expected)}</Text>
          {" · "}overtime <Text strong>{formatMins(figures.overtimeMins)}</Text>
        </div>
        {figures.openStints > 0 && (
          <Text type="warning" style={{ fontSize: 12 }}>
            A stint with no punch-out counts nothing until you supply it.
          </Text>
        )}
      </div>

      {onApply && (
        <Button size="small" type={supplied ? "primary" : "default"} style={{ marginTop: 8 }}
                onClick={() => onApply(figures.workedMins, figures.overtimeMins)}>
          Use these figures ({formatMins(figures.workedMins)} worked, {figures.overtimeMins} OT mins)
        </Button>
      )}
    </div>
  );
};

export default WorkSessionsPanel;

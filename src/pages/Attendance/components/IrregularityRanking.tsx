import React, { useEffect, useRef, useState } from "react";
import { InfoCircleOutlined } from "@ant-design/icons";
import { Button, Progress, Table, Tag, Tooltip, Typography } from "antd";
import dayjs from "dayjs";
import toastService from "../../../utils/toastService";

const { Text } = Typography;

export interface RankedEmployee {
  rank: number;
  empNo: string;
  empName: string;
  department?: string | null;
  score: number;
  irregularDays: number;
  workingDays: number;
  irregularPercent: number;
  openCount: number;
  lastOccurrence?: string | null;
  byIssue: Record<string, number>;
}

// Points per occurrence. Mirrors IrregularityScoring.WEIGHTS on the server — the server decides the
// ranking; these are shown only so the legend explains the score.
const ISSUES: { key: string; label: string; weight: number; color: string }[] = [
  { key: "MISSED_IN", label: "Missed In", weight: 3, color: "volcano" },
  { key: "MISSED_OUT", label: "Missed Out", weight: 3, color: "volcano" },
  { key: "ANOMALY", label: "Anomaly", weight: 3, color: "purple" },
  { key: "UNMATCHED_PUNCH", label: "Unmatched Punch", weight: 3, color: "orange" },
  { key: "INSUFFICIENT_HOURS", label: "Insufficient Hours", weight: 2, color: "gold" },
  { key: "LATE_IN", label: "Late In", weight: 1, color: "blue" },
  { key: "EARLY_OUT", label: "Early Out", weight: 1, color: "cyan" },
];
const ISSUE_BY_KEY = Object.fromEntries(ISSUES.map((i) => [i.key, i]));

const severity = (percent: number) => {
  if (percent >= 40) return { label: "High", color: "red", stroke: "#cf1322" };
  if (percent >= 20) return { label: "Medium", color: "orange", stroke: "#fa8c16" };
  return { label: "Low", color: "green", stroke: "#52c41a" };
};

interface Props {
  /** Bumped by the page whenever the ranking should be (re)loaded with the current filters. */
  reloadKey: number;
  fetchRanking: () => Promise<RankedEmployee[]>;
  onViewCorrections: (empNo: string) => void;
}

const IrregularityRanking: React.FC<Props> = ({ reloadKey, fetchRanking, onViewCorrections }) => {
  const [rows, setRows] = useState<RankedEmployee[]>([]);
  const [loading, setLoading] = useState(false);
  const fetchRef = useRef(fetchRanking);
  fetchRef.current = fetchRanking;

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetchRef
      .current()
      .then((data) => {
        if (!cancelled) setRows(data);
      })
      .catch((err: any) => {
        if (!cancelled) toastService.error(err || "Failed to load the irregularity ranking");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const columns = [
    {
      title: "Rank",
      dataIndex: "rank",
      key: "rank",
      width: 70,
      render: (rank: number) => (
        <Text strong style={{ color: rank <= 3 ? "#cf1322" : undefined }}>#{rank}</Text>
      ),
    },
    {
      title: "Employee",
      key: "employee",
      render: (_: unknown, r: RankedEmployee) => (
        <>
          <div style={{ fontWeight: 500 }}>{r.empName}</div>
          <div style={{ fontSize: 12, color: "#888" }}>
            {r.empNo}
            {r.department ? ` · ${r.department}` : ""}
          </div>
        </>
      ),
    },
    {
      title: (
        <Tooltip title="Points per occurrence: missed in/out, anomaly and unmatched punch 3; insufficient hours 2; late in and early out 1.">
          Score
        </Tooltip>
      ),
      dataIndex: "score",
      key: "score",
      width: 90,
      sorter: (a: RankedEmployee, b: RankedEmployee) => a.score - b.score,
      render: (score: number) => <Text strong>{score}</Text>,
    },
    {
      title: "Irregular days",
      key: "days",
      width: 220,
      sorter: (a: RankedEmployee, b: RankedEmployee) => a.irregularPercent - b.irregularPercent,
      render: (_: unknown, r: RankedEmployee) => {
        const sev = severity(r.irregularPercent);
        return (
          <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Text strong>{r.irregularPercent}%</Text>
              <Tag color={sev.color} style={{ margin: 0 }}>{sev.label}</Tag>
            </div>
            <Progress
              percent={Math.min(100, r.irregularPercent)}
              showInfo={false}
              size="small"
              strokeColor={sev.stroke}
              style={{ margin: 0, lineHeight: 1 }}
            />
            <Text type="secondary" style={{ fontSize: 12 }}>
              {r.irregularDays} of {r.workingDays} working days
            </Text>
          </div>
        );
      },
    },
    {
      title: "Issues",
      key: "issues",
      width: 360,
      render: (_: unknown, r: RankedEmployee) => (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
          {ISSUES.filter((i) => r.byIssue[i.key]).map((i) => (
            <Tag key={i.key} color={i.color} style={{ margin: 0, lineHeight: "20px" }}>
              {i.label} × {r.byIssue[i.key]}
            </Tag>
          ))}
        </div>
      ),
    },
    {
      title: "Still open",
      dataIndex: "openCount",
      key: "openCount",
      width: 100,
      sorter: (a: RankedEmployee, b: RankedEmployee) => a.openCount - b.openCount,
      render: (n: number) => (n > 0 ? <Tag color="gold">{n}</Tag> : <Text type="secondary">—</Text>),
    },
    {
      title: "Last seen",
      dataIndex: "lastOccurrence",
      key: "lastOccurrence",
      width: 120,
      render: (d?: string | null) => (d ? dayjs(d).format("DD MMM YYYY") : "—"),
    },
    {
      title: "",
      key: "action",
      width: 150,
      render: (_: unknown, r: RankedEmployee) => (
        <Button size="small" type="link" onClick={() => onViewCorrections(r.empNo)}>
          View corrections
        </Button>
      ),
    },
  ];

  return (
    <>
      <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 12 }}>
        <Text type="secondary">Employees ranked by how often they land in correction</Text>
        <Tooltip
          placement="right"
          overlayStyle={{ maxWidth: 380 }}
          title={
            <div>
              <div style={{ marginBottom: 6 }}>
                Ranked for the selected period and filters by score, then by the share of working days
                affected. Overtime, holiday and week-off punches are not counted.
              </div>
              {ISSUES.map((i) => (
                <div key={i.key}>
                  {i.label}: {i.weight} pt{i.weight > 1 ? "s" : ""} each
                </div>
              ))}
              <div style={{ marginTop: 6 }}>Badge: High ≥ 40% of working days, Medium ≥ 20%.</div>
            </div>
          }
        >
          <InfoCircleOutlined style={{ color: "#1677ff", cursor: "help" }} />
        </Tooltip>
      </div>
      <Table<RankedEmployee>
        rowKey="empNo"
        columns={columns}
        dataSource={rows}
        loading={loading}
        pagination={{ pageSize: 20, showSizeChanger: true, showTotal: (t) => `Total ${t} employees` }}
        scroll={{ x: 1100 }}
        locale={{ emptyText: "No irregularities in this period" }}
      />
    </>
  );
};

export default IrregularityRanking;
export { ISSUE_BY_KEY };

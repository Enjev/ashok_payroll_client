import React, { useEffect, useMemo, useState } from "react";
import { Button, Card, Col, Empty, Row, Segmented, Space, Spin, Table, Tag, Tooltip, Typography } from "antd";
import { FileExcelOutlined, FilePdfOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import { superAdmin } from "../../../services/api.services";
import toastService from "../../../utils/toastService";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { GroupedView, GroupLevel, buildGroupTree, collectGroupKeys, sortByLevels } from "./PerformanceGroups";

const { Text } = Typography;

interface TaskRow {
  date: string;
  empNo: string;
  empName?: string;
  divisionName?: string | null;
  departmentName?: string | null;
  categoryName?: string | null;
  shiftName?: string | null;
  /** What the supervisor wrote when completing the task team in Work Management. */
  remarks?: string | null;
  taskNames?: string;
  estimatedHours?: number | null;
  workedHours?: number | null;
  overrunHours?: number | null;
  teamRating?: number | null;
  rating?: number | null;
  efficiencyPercent?: number | null;
  performance?: "Bad" | "Good" | "Better" | null;
  teamSize: number;
  expectedMin: number;
  expectedMax: number;
  headcountStatus: "Low" | "Equal" | "High";
}

interface Props {
  startDate: string;
  endDate: string;
  /** Bumped by the parent's Apply / period change so the rows reload. */
  reloadKey: number;
  divisions: string[];
  departments: string[];
  searchTerm: string;
}

const BAND_COLOR: Record<string, string> = { Bad: "error", Good: "warning", Better: "success" };
const HEADCOUNT_COLOR: Record<string, string> = { Low: "error", Equal: "default", High: "success" };

const unassigned = (v?: string | null) => (v && v !== "-" ? v : "Unassigned");

// Same hierarchy as machine work: Division > Salary Category > Department > Shift.
const GROUP_LEVELS: GroupLevel<TaskRow>[] = [
  { title: "Division", value: (r) => unassigned(r.divisionName) },
  { title: "Salary Category", value: (r) => unassigned(r.categoryName) },
  { title: "Department", value: (r) => unassigned(r.departmentName) },
  { title: "Shift", value: (r) => unassigned(r.shiftName) },
];
// The group headers already show these, so the tables under them leave them out.
const GROUP_COLUMN_KEYS = ["divisionName", "categoryName", "departmentName", "shiftName"];

const rowKey = (r: TaskRow) => `${r.date}-${r.empNo}-${r.taskNames}`;

/**
 * Task work on the Work Performance dashboard: one row per person per completed team, with the
 * person's own rating (the team rating unless the supervisor changed it), read as efficiency %
 * and Bad / Good / Better exactly like machine work.
 */
const TaskPerformanceView: React.FC<Props> = ({ startDate, endDate, reloadKey, divisions, departments, searchTerm }) => {
  const [rows, setRows] = useState<TaskRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [viewType, setViewType] = useState<"table" | "grouped">("grouped");
  const [expandedKeys, setExpandedKeys] = useState<string[]>([]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    superAdmin
      .getTaskPerformanceData(startDate, endDate)
      .then((res: TaskRow[]) => {
        if (!cancelled) setRows(res || []);
      })
      .catch((err: any) => {
        if (!cancelled) toastService.error(err || "Failed to load task performance");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [startDate, endDate, reloadKey]);

  const visible = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return rows.filter((r) => {
      if (divisions.length && !divisions.some((d) => (r.divisionName || "").trim().toLowerCase() === d.trim().toLowerCase())) return false;
      if (departments.length && !departments.includes(r.departmentName || "")) return false;
      if (q && !(r.empNo || "").toLowerCase().includes(q) && !(r.empName || "").toLowerCase().includes(q) && !(r.taskNames || "").toLowerCase().includes(q)) return false;
      return true;
    });
  }, [rows, divisions, departments, searchTerm]);

  // Division > Salary Category > Department > Shift, then newest first, then employee.
  const sorted = useMemo(
    () =>
      sortByLevels(
        visible,
        GROUP_LEVELS,
        (a, b) => b.date.localeCompare(a.date) || a.empNo.localeCompare(b.empNo, undefined, { numeric: true })
      ),
    [visible]
  );
  const groupTree = useMemo(() => buildGroupTree(sorted, GROUP_LEVELS), [sorted]);

  // Open the top level (divisions) whenever the data changes.
  useEffect(() => {
    setExpandedKeys(groupTree.map((n) => n.key));
  }, [groupTree]);

  const stats = useMemo(() => {
    const count = (band: string) => visible.filter((r) => r.performance === band).length;
    const rated = visible.filter((r) => r.efficiencyPercent != null);
    const avg = rated.length ? rated.reduce((a, r) => a + (r.efficiencyPercent || 0), 0) / rated.length : null;
    // Headcount is a property of the team, so count each team once (by date + tasks + size).
    const teams = new Map<string, TaskRow>();
    visible.forEach((r) => teams.set(`${r.date}|${r.taskNames}|${r.teamSize}|${r.teamRating}`, r));
    const teamList = Array.from(teams.values());
    return {
      total: visible.length,
      bad: count("Bad"),
      good: count("Good"),
      better: count("Better"),
      avg,
      low: teamList.filter((t) => t.headcountStatus === "Low").length,
      equal: teamList.filter((t) => t.headcountStatus === "Equal").length,
      high: teamList.filter((t) => t.headcountStatus === "High").length,
    };
  }, [visible]);

  const tableRows = () =>
    sorted.map((r) => [
      r.divisionName || "",
      r.categoryName || "",
      r.departmentName || "",
      r.shiftName || "",
      dayjs(r.date).format("DD MMM YYYY"),
      r.empNo,
      r.empName || "",
      r.taskNames || "",
      r.workedHours ?? "",
      r.estimatedHours ?? "",
      r.teamRating ?? "",
      r.rating ?? "",
      r.efficiencyPercent != null ? `${r.efficiencyPercent}%` : "",
      r.performance || "",
      `${r.teamSize} (needs ${r.expectedMin}-${r.expectedMax}) ${r.headcountStatus}`,
      r.remarks || "",
    ]);
  const HEADERS = ["Division", "Salary Category", "Department", "Shift", "Date", "Emp No", "Name", "Task(s)", "Hours", "Est. Hours", "Team Rating", "Own Rating", "Efficiency", "Performance", "Team size", "Remarks"];

  const exportPdf = () => {
    const doc = new jsPDF({ orientation: "landscape" });
    doc.setFontSize(14);
    doc.text("Task Work Report", 14, 14);
    doc.setFontSize(9);
    doc.text(`Period: ${startDate} to ${endDate}  |  People rated: ${stats.total}  |  Bad ${stats.bad}, Good ${stats.good}, Better ${stats.better}`, 14, 21);
    autoTable(doc, {
      head: [HEADERS],
      body: tableRows() as any,
      startY: 26,
      styles: { fontSize: 7 },
      columnStyles: { 15: { cellWidth: 40 } },
    });
    doc.save(`task-work-report_${startDate}_${endDate}.pdf`);
  };

  const exportExcel = async () => {
    const ExcelJS = (await import("exceljs")).default;
    const { saveAs } = await import("file-saver");
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet("Task Work");
    ws.addRow(HEADERS).font = { bold: true };
    tableRows().forEach((r) => ws.addRow(r));
    ws.columns.forEach((c) => { c.width = 16; });
    ws.getColumn(HEADERS.length).width = 40;
    const buf = await wb.xlsx.writeBuffer();
    saveAs(new Blob([buf]), `task-work-report_${startDate}_${endDate}.xlsx`);
  };

  const statCard = (label: string, value: React.ReactNode, color?: string) => (
    <Col xs={12} sm={8} md={4}>
      <Card variant="borderless" styles={{ body: { padding: "16px 20px" } }}>
        <div style={{ color: "#595959", fontSize: 12, fontWeight: 500, marginBottom: 4 }}>{label}</div>
        <div style={{ fontSize: 24, fontWeight: 600, color: color || "#262626" }}>{value}</div>
      </Card>
    </Col>
  );

  const columns = [
    { title: "Division", dataIndex: "divisionName", key: "divisionName", render: (v: string | null) => v || "-" },
    { title: "Salary Category", dataIndex: "categoryName", key: "categoryName", render: (v: string | null) => v || "-" },
    { title: "Department", dataIndex: "departmentName", key: "departmentName", render: (v: string | null) => v || "-" },
    { title: "Shift", dataIndex: "shiftName", key: "shiftName", render: (v: string | null) => v || "-" },
    { title: "Date", dataIndex: "date", key: "date", render: (d: string) => dayjs(d).format("DD MMM YYYY") },
    {
      title: "Employee",
      key: "emp",
      render: (_: unknown, r: TaskRow) => (
        <>
          <div style={{ fontWeight: 500 }}>{r.empName || r.empNo}</div>
          <Text type="secondary" style={{ fontSize: 12 }}>{r.empNo}</Text>
        </>
      ),
    },
    { title: "Task(s)", dataIndex: "taskNames", key: "taskNames" },
    {
      title: "Hours (worked / est.)",
      key: "hours",
      render: (_: unknown, r: TaskRow) => (
        <span>
          {r.workedHours ?? "—"} / {r.estimatedHours ?? "—"}
          {r.overrunHours ? (
            <Tooltip title="Time over the estimate lowers the efficiency">
              <Tag color="orange" style={{ marginLeft: 6 }}>+{r.overrunHours}h over</Tag>
            </Tooltip>
          ) : null}
        </span>
      ),
    },
    { title: "Team Rating", dataIndex: "teamRating", key: "teamRating", render: (v: number | null) => (v != null ? `${v} / 10` : "—") },
    {
      title: "Own Rating",
      dataIndex: "rating",
      key: "rating",
      sorter: (a: TaskRow, b: TaskRow) => (a.rating ?? -1) - (b.rating ?? -1),
      render: (v: number | null, r: TaskRow) =>
        v == null ? "—" : (
          <Tooltip title={r.teamRating != null && v !== r.teamRating ? `Changed by the supervisor from the team's ${r.teamRating}` : "Same as the team rating"}>
            <strong>{v} / 10</strong>
            {r.teamRating != null && v !== r.teamRating && <Tag style={{ marginLeft: 6 }}>edited</Tag>}
          </Tooltip>
        ),
    },
    {
      title: "Efficiency",
      dataIndex: "efficiencyPercent",
      key: "efficiencyPercent",
      sorter: (a: TaskRow, b: TaskRow) => (a.efficiencyPercent ?? -1) - (b.efficiencyPercent ?? -1),
      render: (v: number | null) => (v != null ? `${v}%` : "—"),
    },
    {
      title: "Performance",
      dataIndex: "performance",
      key: "performance",
      render: (v: string | null) => (v ? <Tag color={BAND_COLOR[v]}>{v}</Tag> : "—"),
    },
    {
      title: "Team (need)",
      key: "team",
      render: (_: unknown, r: TaskRow) => (
        <Tooltip title={`Needs ${r.expectedMin}–${r.expectedMax} people`}>
          {r.teamSize} <Tag color={HEADCOUNT_COLOR[r.headcountStatus]}>{r.headcountStatus}</Tag>
        </Tooltip>
      ),
    },
    {
      title: "Remarks",
      dataIndex: "remarks",
      key: "remarks",
      width: 220,
      ellipsis: true,
      render: (v: string | null) => v || "-",
    },
  ];

  return (
    <>
      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        {statCard("People Rated", stats.total)}
        {statCard("Bad (<50%)", stats.bad, "#cf1322")}
        {statCard("Good (50–79%)", stats.good, "#d48806")}
        {statCard("Better (80%+)", stats.better, "#389e0d")}
        {statCard("Avg Efficiency", stats.avg != null ? `${stats.avg.toFixed(1)}%` : "—")}
        <Col xs={12} sm={8} md={4}>
          <Card variant="borderless" styles={{ body: { padding: "16px 20px" } }}>
            <div style={{ color: "#595959", fontSize: 12, fontWeight: 500, marginBottom: 4 }}>
              <Tooltip title="Team size against the persons the chosen tasks need">Teams Low / Equal / High</Tooltip>
            </div>
            <div style={{ fontSize: 24, fontWeight: 600 }}>
              <span style={{ color: "#cf1322" }}>{stats.low}</span> / {stats.equal} /{" "}
              <span style={{ color: "#389e0d" }}>{stats.high}</span>
            </div>
          </Card>
        </Col>
      </Row>

      <Card
        title="Individual Task Performance"
        className="employee-table-card"
        extra={
          <Space wrap>
            <Segmented
              size="small"
              value={viewType}
              onChange={(v) => setViewType(v as "table" | "grouped")}
              options={[
                { label: "Grouped", value: "grouped" },
                { label: "Table", value: "table" },
              ]}
            />
            {viewType === "grouped" && (
              <>
                <Button size="small" onClick={() => setExpandedKeys(collectGroupKeys(groupTree))}>Expand all</Button>
                <Button size="small" onClick={() => setExpandedKeys([])}>Collapse all</Button>
              </>
            )}
            <Button size="small" icon={<FileExcelOutlined />} onClick={exportExcel} disabled={!sorted.length}>Excel</Button>
            <Button size="small" icon={<FilePdfOutlined />} onClick={exportPdf} disabled={!sorted.length}>PDF</Button>
          </Space>
        }
      >
        {viewType === "grouped" ? (
          <Spin spinning={loading}>
            {groupTree.length > 0 ? (
              <GroupedView<TaskRow>
                tree={groupTree}
                levels={GROUP_LEVELS}
                expandedKeys={expandedKeys}
                onExpandedChange={setExpandedKeys}
                performanceOf={(r) => r.performance}
                renderLeaf={(leafRows) => (
                  <Table<TaskRow>
                    size="small"
                    rowKey={rowKey}
                    dataSource={leafRows}
                    pagination={false}
                    scroll={{ x: "max-content" }}
                    columns={columns.filter((c) => !GROUP_COLUMN_KEYS.includes(c.key))}
                    bordered
                  />
                )}
              />
            ) : (
              <Empty description="No completed task work in this period" />
            )}
          </Spin>
        ) : (
          <Table<TaskRow>
            size="middle"
            rowKey={rowKey}
            loading={loading}
            dataSource={sorted}
            pagination={{ pageSize: 20, showSizeChanger: true, pageSizeOptions: ["10", "20", "50", "100"] }}
            scroll={{ x: "max-content" }}
            locale={{ emptyText: "No completed task work in this period" }}
            columns={columns}
          />
        )}
      </Card>
    </>
  );
};

export default TaskPerformanceView;

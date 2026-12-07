import React, { useEffect, useMemo, useState } from "react";
import { Button, Card, Col, Empty, Row, Segmented, Space, Spin, Table, Tag, Tooltip, Typography } from "antd";
import { FileExcelOutlined, FilePdfOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import { superAdmin } from "../../../services/api.services";
import type { PerformanceFilterRequest } from "../../../services/api.services";
import toastService from "../../../utils/toastService";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { EMPTY_RESULT, GroupedResult, GroupedView, collectGroupKeys, flattenRows } from "./PerformanceGroups";
import { viewJsPdf } from "../../../utils/viewJsPdf";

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
  /** The dates and the applied filters; the API filters and groups, this view only draws the result. */
  request: PerformanceFilterRequest;
}

const BAND_COLOR: Record<string, string> = { Bad: "error", Good: "warning", Better: "success" };
const HEADCOUNT_COLOR: Record<string, string> = { Low: "error", Equal: "default", High: "success" };

// The group headers already show these, so the tables under them leave them out.
const HIDDEN_BY_GROUPING: Record<string, string[]> = {
  OVERALL: ["divisionName", "departmentName", "shiftName"],
  EMPLOYEE: ["emp", "shiftName"],
  CATEGORY: ["categoryName"],
};

const rowKey = (r: TaskRow) => `${r.date}-${r.empNo}-${r.taskNames}`;

/**
 * Task work on the Work Performance dashboard: one row per person per completed team, with the
 * person's own rating (the team rating unless the supervisor changed it), read as efficiency %
 * and Bad / Good / Better exactly like machine work.
 */
const TaskPerformanceView: React.FC<Props> = ({ request }) => {
  const [result, setResult] = useState<GroupedResult<TaskRow>>(EMPTY_RESULT<TaskRow>());
  const [loading, setLoading] = useState(false);
  const [viewType, setViewType] = useState<"table" | "grouped">("grouped");
  const [expandedKeys, setExpandedKeys] = useState<string[]>([]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    superAdmin
      .getTaskPerformanceGrouped(request)
      .then((res: GroupedResult<TaskRow>) => {
        if (!cancelled) setResult(res || EMPTY_RESULT<TaskRow>());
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
  }, [request]);

  const { summary, groups } = result;
  const rows = useMemo(() => flattenRows(groups), [groups]);

  // Open the divisions whenever new data arrives.
  useEffect(() => {
    setExpandedKeys(groups.map((g) => g.key));
  }, [groups]);

  const tableRows = () =>
    rows.map((r) => [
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
    doc.text(`Period: ${request.startDate} to ${request.endDate}  |  People rated: ${summary.total}  |  Bad ${summary.bad}, Good ${summary.good}, Better ${summary.better}`, 14, 21);
    autoTable(doc, {
      head: [HEADERS],
      body: tableRows() as any,
      startY: 26,
      styles: { fontSize: 7 },
      columnStyles: { 15: { cellWidth: 40 } },
    });
    viewJsPdf(doc, `task-work-report_${request.startDate}_${request.endDate}.pdf`);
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
    saveAs(new Blob([buf]), `task-work-report_${request.startDate}_${request.endDate}.xlsx`);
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
        {statCard("People Rated", summary.total)}
        {statCard("Bad (<50%)", summary.bad, "#cf1322")}
        {statCard("Good (50–79%)", summary.good, "#d48806")}
        {statCard("Better (80%+)", summary.better, "#389e0d")}
        {statCard("Avg Efficiency", summary.avgEfficiency != null ? `${summary.avgEfficiency}%` : "—")}
        <Col xs={12} sm={8} md={4}>
          <Card variant="borderless" styles={{ body: { padding: "16px 20px" } }}>
            <div style={{ color: "#595959", fontSize: 12, fontWeight: 500, marginBottom: 4 }}>
              <Tooltip title="Team size against the persons the chosen tasks need">Teams Low / Equal / High</Tooltip>
            </div>
            <div style={{ fontSize: 24, fontWeight: 600 }}>
              <span style={{ color: "#cf1322" }}>{summary.lowCapacity}</span> / {summary.equalCapacity} /{" "}
              <span style={{ color: "#389e0d" }}>{summary.highCapacity}</span>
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
                <Button size="small" onClick={() => setExpandedKeys(collectGroupKeys(groups))}>Expand all</Button>
                <Button size="small" onClick={() => setExpandedKeys([])}>Collapse all</Button>
              </>
            )}
            <Button size="small" icon={<FileExcelOutlined />} onClick={exportExcel} disabled={!rows.length}>Excel</Button>
            <Button size="small" icon={<FilePdfOutlined />} onClick={exportPdf} disabled={!rows.length}>PDF</Button>
          </Space>
        }
      >
        {viewType === "grouped" ? (
          <Spin spinning={loading}>
            {groups.length > 0 ? (
              <GroupedView<TaskRow>
                groups={groups}
                expandedKeys={expandedKeys}
                onExpandedChange={setExpandedKeys}
                capacityLabel="Teams"
                renderLeaf={(leafRows) => (
                  <Table<TaskRow>
                    size="small"
                    rowKey={rowKey}
                    dataSource={leafRows}
                    pagination={false}
                    scroll={{ x: "max-content" }}
                    columns={columns.filter((c) => !(HIDDEN_BY_GROUPING[request.groupBy || "OVERALL"] || []).includes(c.key))}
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
            dataSource={rows}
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

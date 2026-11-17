import React, { useMemo, useState } from "react";
import { Breadcrumb, Button, Card, DatePicker, Flex, Input, Typography } from "antd";
import { ArrowLeftOutlined, HomeOutlined, SearchOutlined } from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import dayjs, { Dayjs } from "dayjs";
import TaskPerformanceView from "../../Dashboard/PerformanceDashboard/TaskPerformanceView";

const { Title } = Typography;
const { RangePicker } = DatePicker;

/** Task Work report: who worked which task teams, with their own ratings, efficiency and team size. */
const TaskWorkReport: React.FC = () => {
  const navigate = useNavigate();
  const [range, setRange] = useState<[Dayjs, Dayjs]>([dayjs().startOf("month"), dayjs().subtract(1, "day")]);
  const [search, setSearch] = useState("");
  const [applied, setApplied] = useState({ range, search: "" });
  const [reloadKey, setReloadKey] = useState(0);

  // A new object on every Apply, so applying the same filters again reloads.
  const request = useMemo(() => ({
    startDate: applied.range[0].format("YYYY-MM-DD"),
    endDate: applied.range[1].format("YYYY-MM-DD"),
    search: applied.search.trim() || undefined,
  }), [applied, reloadKey]);

  const apply = () => {
    setApplied({ range, search });
    setReloadKey((k) => k + 1);
  };

  return (
    <div style={{ padding: 8 }}>
      <Flex align="center" gap="large" style={{ marginBottom: 16 }}>
        <span
          onClick={() => navigate("/reports")}
          style={{ cursor: "pointer", color: "black", display: "flex", alignItems: "center", gap: 8, fontSize: 16, fontWeight: 500 }}
        >
          <ArrowLeftOutlined /> Back
        </span>
        <div>
          <Title level={2} style={{ margin: 0 }}>Task Work Report</Title>
          <Breadcrumb
            style={{ marginTop: 4 }}
            items={[
              { title: <HomeOutlined style={{ cursor: "pointer" }} />, onClick: () => navigate("/") },
              { title: <a onClick={() => navigate("/reports")}>Reports</a> },
              { title: "Task Work Report" },
            ]}
          />
        </div>
      </Flex>

      <Card variant="borderless" style={{ marginBottom: 16 }}>
        <Flex gap="middle" wrap="wrap" align="end">
          <div>
            <div style={{ fontSize: 12, fontWeight: 500, color: "#595959", marginBottom: 4 }}>Period</div>
            <RangePicker
              value={range}
              allowClear={false}
              onChange={(v) => v && v[0] && v[1] && setRange([v[0], v[1]])}
              presets={[
                { label: "Last 7 days", value: [dayjs().subtract(7, "day"), dayjs().subtract(1, "day")] },
                { label: "This month", value: [dayjs().startOf("month"), dayjs().subtract(1, "day")] },
                { label: "Last month", value: [dayjs().subtract(1, "month").startOf("month"), dayjs().subtract(1, "month").endOf("month")] },
                { label: "Last 90 days", value: [dayjs().subtract(90, "day"), dayjs().subtract(1, "day")] },
              ]}
            />
          </div>
          <div>
            <div style={{ fontSize: 12, fontWeight: 500, color: "#595959", marginBottom: 4 }}>Search</div>
            <Input
              allowClear
              prefix={<SearchOutlined />}
              placeholder="Emp no, name or task"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onPressEnter={apply}
              style={{ width: 240 }}
            />
          </div>
          <Button type="primary" icon={<SearchOutlined />} onClick={apply}>Apply</Button>
        </Flex>
      </Card>

      <TaskPerformanceView request={request} />
    </div>
  );
};

export default TaskWorkReport;

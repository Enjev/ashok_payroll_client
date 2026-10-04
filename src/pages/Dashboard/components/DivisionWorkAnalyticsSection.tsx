import React, { useEffect, useState, useCallback } from "react";
import {
  Card,
  Row,
  Col,
  Typography,
  Select,
  Button,
  Spin,
  Tooltip,
  Tag,
  Empty,
  DatePicker,
  Segmented,
  Radio,
} from "antd";
import { MachineIcon, LabourerIcon } from "../../Employee/MachineAssignment/workModeIcons";
import {
  CaretLeftOutlined,
  CaretRightOutlined,
  ReloadOutlined,
  RightOutlined,
} from "@ant-design/icons";

import dayjs, { Dayjs } from "dayjs";
import quarterOfYear from "dayjs/plugin/quarterOfYear";
import weekOfYear from "dayjs/plugin/weekOfYear";
import advancedFormat from "dayjs/plugin/advancedFormat";
import { dashboardService } from "../../../services/api.services";
import { useNavigate } from "react-router-dom";
import "./DivisionWorkAnalyticsSection.css";
import toastService from "../../../utils/toastService";

dayjs.extend(quarterOfYear);
dayjs.extend(weekOfYear);
dayjs.extend(advancedFormat);

const { Title, Text } = Typography;

export interface DivisionInfo {
  id: number;
  name: string;
}

export interface DepartmentAnalyticsItem {
  departmentId: number | null;
  departmentName: string;
  divisionId: number | null;
  divisionName: string | null;
  badCount: number;
  goodCount: number;
  betterCount: number;
  totalPerformanceLogged: number;
  lowCount: number;
  equalCount: number;
  highCount: number;
  totalGradeAnalyzed: number;
  // Task work: Bad/Good/Better per rated person, Low/Equal/High per team
  taskBadCount?: number;
  taskGoodCount?: number;
  taskBetterCount?: number;
  taskTotalPerformanceLogged?: number;
  taskLowCount?: number;
  taskEqualCount?: number;
  taskHighCount?: number;
  taskTeamsAnalyzed?: number;
}

export interface DivisionWorkAnalyticsData {
  totalDivisions: number;
  divisions: DivisionInfo[];
  period: string;
  startDate: string;
  endDate: string;
  selectedDivisionId: number | null;
  selectedDivisionName: string | null;
  salaryCategory: string;
  departmentAnalytics: DepartmentAnalyticsItem[];
}

export type ViewMode = "daily" | "weekly" | "monthly" | "quarterly" | "custom";

export const VIEW_MODE_OPTIONS = [
  { label: "Daily", value: "daily" },
  { label: "Weekly", value: "weekly" },
  { label: "Monthly", value: "monthly" },
  { label: "3 Months", value: "quarterly" },
  { label: "Custom", value: "custom" },
];

type WorkMode = "machine" | "task";

// Task work reads through the same charts: its counts are mapped onto the machine fields.
const asTaskItem = (d: DepartmentAnalyticsItem): DepartmentAnalyticsItem => ({
  ...d,
  badCount: d.taskBadCount ?? 0,
  goodCount: d.taskGoodCount ?? 0,
  betterCount: d.taskBetterCount ?? 0,
  totalPerformanceLogged: d.taskTotalPerformanceLogged ?? 0,
  lowCount: d.taskLowCount ?? 0,
  equalCount: d.taskEqualCount ?? 0,
  highCount: d.taskHighCount ?? 0,
  totalGradeAnalyzed: d.taskTeamsAnalyzed ?? 0,
});

interface SingleDivisionCardProps {
  division: DivisionInfo;
  departmentList: DepartmentAnalyticsItem[];
  mode?: WorkMode;
}

const SingleDivisionCard: React.FC<SingleDivisionCardProps> = ({
  division,
  departmentList,
  mode = "machine",
}) => {
  const isTask = mode === "task";
  const [activeTab, setActiveTab] = useState<"performance" | "grade">("performance");
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const [scrollThumbPos, setScrollThumbPos] = useState(0);

  // Maximum value across departments for performance
  const maxPerfVal = Math.max(
    ...departmentList.flatMap((d) => [d.badCount, d.goodCount, d.betterCount]),
    1
  );

  // Maximum value across departments for grade analysis
  const maxGradeVal = Math.max(
    ...departmentList.flatMap((d) => [d.lowCount, d.equalCount, d.highCount]),
    1
  );

  const checkScroll = useCallback(() => {
    if (scrollRef.current) {
      const { scrollLeft, scrollWidth, clientWidth } = scrollRef.current;
      const maxScroll = scrollWidth - clientWidth;
      setCanScrollLeft(scrollLeft > 5);
      setCanScrollRight(scrollLeft < maxScroll - 5);
      if (maxScroll > 0) {
        setScrollThumbPos((scrollLeft / maxScroll) * 100);
      } else {
        setScrollThumbPos(0);
      }
    }
  }, []);

  useEffect(() => {
    checkScroll();
  }, [departmentList, activeTab, checkScroll]);

  const handleScrollLeft = () => {
    if (scrollRef.current) {
      scrollRef.current.scrollBy({ left: -240, behavior: "smooth" });
    }
  };

  const handleScrollRight = () => {
    if (scrollRef.current) {
      scrollRef.current.scrollBy({ left: 240, behavior: "smooth" });
    }
  };

  return (
    <Card
      variant="borderless"
      className="division-card"
      title={
        <div className="division-card-header">
          <div className="division-title-group">
            <span className="division-badge">DIVISION</span>
            <h3 className="division-name-heading">{division.name}</h3>
          </div>
          <Segmented
            size="middle"
            value={activeTab}
            onChange={(val) => setActiveTab(val as "performance" | "grade")}
            options={[
              { label: "Bad, Good & Better", value: "performance" },
              { label: "Low, Equal & High", value: "grade" },
            ]}
            className="division-segmented-toggle"
          />
        </div>
      }
    >
      {/* Tab 1: Work Performance (Bad, Good & Better) - Reference Image 1 */}
      {activeTab === "performance" && (
        <div className="card-tab-content">
          <div className="chart-header-block">
            <h4 className="chart-main-title">
              Department-Wise Work Performance – Bad, Good & Better
            </h4>
            <p className="chart-subtitle-text">
              {isTask
                ? "Work Management → Task Work → Complete task (efficiency from the supervisor ratings and time taken: under 50% Bad, 50–79% Good, 80%+ Better)"
                : "Work Management → Work Performance → Shift Ending entry (Worker)"}
            </p>
            <div className="chart-legend-row">
              <span className="legend-chip">
                <span className="legend-color-box" style={{ background: "#ea3943" }} />
                Bad
              </span>
              <span className="legend-chip">
                <span className="legend-color-box" style={{ background: "#f5a623" }} />
                Good
              </span>
              <span className="legend-chip">
                <span className="legend-color-box" style={{ background: "#00b87c" }} />
                Better
              </span>
            </div>
          </div>

          {departmentList.length === 0 ? (
            <div className="division-chart-empty">
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={`No worker performance records for ${division.name}`}
              />
            </div>
          ) : (
            <div className="grouped-barchart-container">
              <div
                className="grouped-barchart-scroll"
                ref={scrollRef}
                onScroll={checkScroll}
              >
                <div className="grouped-barchart-canvas">
                  <div className="grid-line-track" style={{ bottom: "25%" }} />
                  <div className="grid-line-track" style={{ bottom: "50%" }} />
                  <div className="grid-line-track" style={{ bottom: "75%" }} />

                  {departmentList.map((dept, idx) => {
                    const badPct = Math.round((dept.badCount / maxPerfVal) * 100);
                    const goodPct = Math.round((dept.goodCount / maxPerfVal) * 100);
                    const betterPct = Math.round((dept.betterCount / maxPerfVal) * 100);

                    return (
                      <div className="grouped-col" key={dept.departmentId ?? idx}>
                        <div className="bars-cluster">
                          {/* Bad Bar */}
                          <div className="bar-stem-wrap">
                            {dept.badCount > 0 && (
                              <span className="bar-val-label">{dept.badCount}</span>
                            )}
                            <Tooltip
                              title={`${dept.departmentName} - Bad: ${dept.badCount} ${isTask ? "people" : "workers"}`}
                            >
                              <div
                                className="bar-stem"
                                style={{
                                  height: `${Math.max(badPct, dept.badCount > 0 ? 12 : 3)}%`,
                                  backgroundColor: "#ea3943",
                                }}
                              />
                            </Tooltip>
                          </div>

                          {/* Good Bar */}
                          <div className="bar-stem-wrap">
                            {dept.goodCount > 0 && (
                              <span className="bar-val-label">{dept.goodCount}</span>
                            )}
                            <Tooltip
                              title={`${dept.departmentName} - Good: ${dept.goodCount} ${isTask ? "people" : "workers"}`}
                            >
                              <div
                                className="bar-stem"
                                style={{
                                  height: `${Math.max(goodPct, dept.goodCount > 0 ? 12 : 3)}%`,
                                  backgroundColor: "#f5a623",
                                }}
                              />
                            </Tooltip>
                          </div>

                          {/* Better Bar */}
                          <div className="bar-stem-wrap">
                            {dept.betterCount > 0 && (
                              <span className="bar-val-label">{dept.betterCount}</span>
                            )}
                            <Tooltip
                              title={`${dept.departmentName} - Better: ${dept.betterCount} ${isTask ? "people" : "workers"}`}
                            >
                              <div
                                className="bar-stem"
                                style={{
                                  height: `${Math.max(betterPct, dept.betterCount > 0 ? 12 : 3)}%`,
                                  backgroundColor: "#00b87c",
                                }}
                              />
                            </Tooltip>
                          </div>
                        </div>

                        <Tooltip title={dept.departmentName}>
                          <div className="col-dept-name">{dept.departmentName}</div>
                        </Tooltip>
                        <div className="col-dept-sub">{division.name}</div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Scroll controls matching reference images */}
              <div className="chart-scroll-footer">
                <button
                  type="button"
                  className={`scroll-arrow-btn ${!canScrollLeft ? "disabled" : ""}`}
                  onClick={handleScrollLeft}
                  disabled={!canScrollLeft}
                  title="Scroll left"
                >
                  <CaretLeftOutlined />
                </button>
                <div className="scroll-track-visual">
                  <div
                    className="scroll-thumb-visual"
                    style={{
                      transform: `translateX(${scrollThumbPos * 2.2}%)`,
                    }}
                  />
                </div>
                <button
                  type="button"
                  className={`scroll-arrow-btn ${!canScrollRight ? "disabled" : ""}`}
                  onClick={handleScrollRight}
                  disabled={!canScrollRight}
                  title="Scroll right"
                >
                  <CaretRightOutlined />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Employee Performance (Low, Equal & High) - Reference Image 2 */}
      {activeTab === "grade" && (
        <div className="card-tab-content">
          <div className="chart-header-block">
            <h4 className="chart-main-title">
              Department-Wise Employee Performance – Low, Equal & High
            </h4>
            <p className="chart-subtitle-text">
              Calculated from worker assigned Work Grade & machine work completion
            </p>
            <div className="chart-legend-row">
              <Tooltip title="Worker did not complete assigned work or performed below expected level">
                <span className="legend-chip">
                  <span className="legend-color-box" style={{ background: "#f97316" }} />
                  Low
                </span>
              </Tooltip>
              <Tooltip title="Worker completed work at expected/standard level">
                <span className="legend-chip">
                  <span className="legend-color-box" style={{ background: "#009688" }} />
                  Equal
                </span>
              </Tooltip>
              <Tooltip title="Worker completed work satisfactorily or exceeded expected work">
                <span className="legend-chip">
                  <span className="legend-color-box" style={{ background: "#5c56df" }} />
                  High
                </span>
              </Tooltip>
            </div>
          </div>

          {departmentList.length === 0 ? (
            <div className="division-chart-empty">
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={`No worker grade records for ${division.name}`}
              />
            </div>
          ) : (
            <div className="grouped-barchart-container">
              <div
                className="grouped-barchart-scroll"
                ref={scrollRef}
                onScroll={checkScroll}
              >
                <div className="grouped-barchart-canvas">
                  <div className="grid-line-track" style={{ bottom: "25%" }} />
                  <div className="grid-line-track" style={{ bottom: "50%" }} />
                  <div className="grid-line-track" style={{ bottom: "75%" }} />

                  {departmentList.map((dept, idx) => {
                    const lowPct = Math.round((dept.lowCount / maxGradeVal) * 100);
                    const equalPct = Math.round((dept.equalCount / maxGradeVal) * 100);
                    const highPct = Math.round((dept.highCount / maxGradeVal) * 100);

                    return (
                      <div className="grouped-col" key={dept.departmentId ?? idx}>
                        <div className="bars-cluster">
                          {/* Low Bar */}
                          <div className="bar-stem-wrap">
                            {dept.lowCount > 0 && (
                              <span className="bar-val-label">{dept.lowCount}</span>
                            )}
                            <Tooltip
                              title={`${dept.departmentName} - Low (Below expected): ${dept.lowCount} ${isTask ? "teams" : "workers"}`}
                            >
                              <div
                                className="bar-stem"
                                style={{
                                  height: `${Math.max(lowPct, dept.lowCount > 0 ? 12 : 3)}%`,
                                  backgroundColor: "#f97316",
                                }}
                              />
                            </Tooltip>
                          </div>

                          {/* Equal Bar */}
                          <div className="bar-stem-wrap">
                            {dept.equalCount > 0 && (
                              <span className="bar-val-label">{dept.equalCount}</span>
                            )}
                            <Tooltip
                              title={`${dept.departmentName} - Equal (Standard level): ${dept.equalCount} ${isTask ? "teams" : "workers"}`}
                            >
                              <div
                                className="bar-stem"
                                style={{
                                  height: `${Math.max(equalPct, dept.equalCount > 0 ? 12 : 3)}%`,
                                  backgroundColor: "#009688",
                                }}
                              />
                            </Tooltip>
                          </div>

                          {/* High Bar */}
                          <div className="bar-stem-wrap">
                            {dept.highCount > 0 && (
                              <span className="bar-val-label">{dept.highCount}</span>
                            )}
                            <Tooltip
                              title={`${dept.departmentName} - High (Exceeded expected): ${dept.highCount} ${isTask ? "teams" : "workers"}`}
                            >
                              <div
                                className="bar-stem"
                                style={{
                                  height: `${Math.max(highPct, dept.highCount > 0 ? 12 : 3)}%`,
                                  backgroundColor: "#5c56df",
                                }}
                              />
                            </Tooltip>
                          </div>
                        </div>

                        <Tooltip title={dept.departmentName}>
                          <div className="col-dept-name">{dept.departmentName}</div>
                        </Tooltip>
                        <div className="col-dept-sub">{division.name}</div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Scroll controls matching reference images */}
              <div className="chart-scroll-footer">
                <button
                  type="button"
                  className={`scroll-arrow-btn ${!canScrollLeft ? "disabled" : ""}`}
                  onClick={handleScrollLeft}
                  disabled={!canScrollLeft}
                  title="Scroll left"
                >
                  <CaretLeftOutlined />
                </button>
                <div className="scroll-track-visual">
                  <div
                    className="scroll-thumb-visual"
                    style={{
                      transform: `translateX(${scrollThumbPos * 2.2}%)`,
                    }}
                  />
                </div>
                <button
                  type="button"
                  className={`scroll-arrow-btn ${!canScrollRight ? "disabled" : ""}`}
                  onClick={handleScrollRight}
                  disabled={!canScrollRight}
                  title="Scroll right"
                >
                  <CaretRightOutlined />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </Card>
  );
};

interface DivisionWorkAnalyticsSectionProps {
  enabled?: boolean;
  /** If set, only the first `limit` divisions are shown in compact mode. View More navigates to the full page. */
  limit?: number;
}

const DivisionWorkAnalyticsSection: React.FC<DivisionWorkAnalyticsSectionProps> = ({ enabled = true, limit }) => {
  const navigate = useNavigate();
  // View Mode filter states
  const [viewMode, setViewMode] = useState<ViewMode>("daily");
  const [selectedDate, setSelectedDate] = useState<Dayjs>(dayjs().subtract(1, "day"));
  const [dateRange, setDateRange] = useState<[Dayjs | null, Dayjs | null]>([
    dayjs().subtract(7, "d").subtract(1, "day"),
    dayjs().subtract(1, "day"),
  ]);

  const [workMode, setWorkMode] = useState<WorkMode>("machine");
  const [loading, setLoading] = useState<boolean>(true);
  const [hasLoaded, setHasLoaded] = useState<boolean>(false);
  const [data, setData] = useState<DivisionWorkAnalyticsData | null>(null);

  // Compute startDate & endDate strings based on viewMode
  const getDateRange = useCallback(() => {
    const fmt = "YYYY-MM-DD";
    switch (viewMode) {
      case "daily":
        return {
          period: "daily",
          startDate: selectedDate.format(fmt),
          endDate: selectedDate.format(fmt),
        };
      case "weekly":
        return {
          period: "weekly",
          startDate: selectedDate.startOf("week").format(fmt),
          endDate: selectedDate.endOf("week").format(fmt),
        };
      case "monthly":
        return {
          period: "monthly",
          startDate: selectedDate.startOf("month").format(fmt),
          endDate: selectedDate.endOf("month").format(fmt),
        };
      case "quarterly":
        return {
          period: "quarterly",
          startDate: selectedDate.startOf("quarter").format(fmt),
          endDate: selectedDate.endOf("quarter").format(fmt),
        };
      case "custom":
        return {
          period: "custom",
          startDate: dateRange[0]?.format(fmt) || dayjs().subtract(7, "d").format(fmt),
          endDate: dateRange[1]?.format(fmt) || dayjs().format(fmt),
        };
      default:
        return {
          period: "daily",
          startDate: selectedDate.format(fmt),
          endDate: selectedDate.format(fmt),
        };
    }
  }, [viewMode, selectedDate, dateRange]);

  const renderDatePicker = () => {
    switch (viewMode) {
      case "daily":
        return (
          <DatePicker
            value={selectedDate}
            onChange={(d) => d && setSelectedDate(d)}
            allowClear={false}
            style={{ width: 140 }}
          />
        );
      case "weekly":
        return (
          <DatePicker
            picker="week"
            value={selectedDate}
            onChange={(d) => d && setSelectedDate(d)}
            allowClear={false}
            style={{ width: 160 }}
          />
        );
      case "monthly":
        return (
          <DatePicker
            picker="month"
            value={selectedDate}
            onChange={(d) => d && setSelectedDate(d)}
            allowClear={false}
            style={{ width: 140 }}
          />
        );
      case "quarterly":
        return (
          <DatePicker
            picker="quarter"
            value={selectedDate}
            onChange={(d) => d && setSelectedDate(d)}
            allowClear={false}
            style={{ width: 140 }}
          />
        );
      case "custom":
        return (
          <DatePicker.RangePicker
            value={dateRange}
            onChange={(dates) => setDateRange(dates as any)}
            style={{ width: 230 }}
          />
        );
      default:
        return null;
    }
  };

  // Fetch data - strictly for Worker category
  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const range = getDateRange();
      const response = await dashboardService.getDivisionWorkAnalytics({
        period: range.period,
        divisionId: null, // Load all divisions dynamically
        salaryCategory: "Worker", // Strictly worker data only
        startDate: range.startDate,
        endDate: range.endDate,
      });
      setData(response?.data || response);
      setHasLoaded(true);
    } catch (err: any) {
      console.error("Failed to load division work analytics", err);
      toastService.error("Failed to load division & department analytics");
    } finally {
      setLoading(false);
    }
  }, [getDateRange]);

  useEffect(() => {
    if (enabled) {
      fetchData();
    }
  }, [enabled, fetchData]);

  // Dynamic divisions list from Division Master
  const divisions = data?.divisions || [];
  const allDepartmentAnalytics = (data?.departmentAnalytics || []).map((d) =>
    workMode === "task" ? asTaskItem(d) : d
  );

  // Apply limit to divisions when in compact mode
  const visibleDivisions = limit !== undefined ? divisions.slice(0, limit) : divisions;
  const hiddenCount = divisions.length - visibleDivisions.length;

  return (
    <div className="division-analytics-section">
      {/* Header with Title and Global Filter Controls */}
      <div className="division-analytics-header">
        <div className="division-analytics-title-group">
          <h2 className="division-analytics-main-title">
            Department-Wise Work Performance &amp; Grade Analytics
          </h2>
          <p className="division-analytics-subtitle">
            Division-wise dynamic tracking: Shift Ending performance (Bad, Good, Better) &amp; employee work grade completion (Low, Equal, High)
          </p>
        </div>

        {/* Global Controls: View Mode + DatePicker */}
        <div className="division-analytics-controls">
          <Radio.Group
            value={workMode}
            onChange={(e) => setWorkMode(e.target.value)}
            optionType="button"
            buttonStyle="solid"
          >
            <Radio.Button value="machine"><MachineIcon /> Machine</Radio.Button>
            <Radio.Button value="task"><LabourerIcon /> Task</Radio.Button>
          </Radio.Group>

          <Select
            value={viewMode}
            onChange={(val) => setViewMode(val)}
            options={VIEW_MODE_OPTIONS}
            style={{ width: 120 }}
          />

          {renderDatePicker()}

          <Tooltip title="Refresh Data">
            <Button type="primary" icon={<ReloadOutlined />} onClick={fetchData} loading={loading} />
          </Tooltip>
        </div>
      </div>

      <Spin spinning={loading || !hasLoaded}>
        {/* Dynamic Division Cards Grid */}
        {!hasLoaded ? (
          <div style={{ minHeight: 220, display: 'flex', alignItems: 'center', justifyContent: 'center' }} />
        ) : divisions.length === 0 ? (
          <Empty description="No active divisions found in Division Master" />
        ) : (
          <>
            <Row gutter={[20, 20]} className="division-cards-grid">
              {visibleDivisions.map((div) => {
                const deptsForDivision = allDepartmentAnalytics.filter(
                  (d) =>
                    d.divisionId === div.id ||
                    (d.divisionName &&
                      d.divisionName.trim().toLowerCase() === div.name.trim().toLowerCase())
                );

                return (
                  <Col xs={24} xl={12} key={div.id}>
                    <SingleDivisionCard
                      division={div}
                      departmentList={deptsForDivision}
                      mode={workMode}
                    />
                  </Col>
                );
              })}
            </Row>

            {/* View More – only when divisions are hidden */}
            {hiddenCount > 0 && (
              <div style={{ textAlign: "right", marginTop: 16 }}>
                <Button
                  type="text"
                  className="view-more-btn"
                  icon={<RightOutlined />}
                  iconPosition="end"
                  onClick={() => navigate("/dashboard/department-work-performance")}
                >
                  View More ({hiddenCount} more division{hiddenCount !== 1 ? "s" : ""})
                </Button>
              </div>
            )}
          </>
        )}
      </Spin>
    </div>
  );
};

export default DivisionWorkAnalyticsSection;

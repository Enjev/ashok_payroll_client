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
  message,
} from "antd";
import {
  CaretLeftOutlined,
  CaretRightOutlined,
  BarChartOutlined,
  ReloadOutlined,
  CalendarOutlined,
} from "@ant-design/icons";

import dayjs, { Dayjs } from "dayjs";
import { dashboardService } from "../../../services/api.services";
import "./DivisionWorkAnalyticsSection.css";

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

export const DATE_FILTER_OPTIONS = [
  { label: "Previous Day", value: "previous_day" },
  { label: "Current Month", value: "current_month" },
  { label: "Current Year", value: "current_year" },
  { label: "Custom Date", value: "custom_date" },
  { label: "Custom Month", value: "custom_month" },
  { label: "Custom Year", value: "custom_year" },
];

interface SingleDivisionCardProps {
  division: DivisionInfo;
  departmentList: DepartmentAnalyticsItem[];
}

const SingleDivisionCard: React.FC<SingleDivisionCardProps> = ({
  division,
  departmentList,
}) => {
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
              Work Management → Work Performance → Shift Ending entry (Worker)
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
                              title={`${dept.departmentName} - Bad: ${dept.badCount} workers`}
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
                              title={`${dept.departmentName} - Good: ${dept.goodCount} workers`}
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
                              title={`${dept.departmentName} - Better: ${dept.betterCount} workers`}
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
                              title={`${dept.departmentName} - Low (Below expected): ${dept.lowCount} workers`}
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
                              title={`${dept.departmentName} - Equal (Standard level): ${dept.equalCount} workers`}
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
                              title={`${dept.departmentName} - High (Exceeded expected): ${dept.highCount} workers`}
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
}

const DivisionWorkAnalyticsSection: React.FC<DivisionWorkAnalyticsSectionProps> = ({ enabled = true }) => {
  // Filter states
  const [filterType, setFilterType] = useState<string>("previous_day");

  // Additional date/month/year inputs
  const [customDate, setCustomDate] = useState<Dayjs>(dayjs().subtract(1, "day"));
  const [customMonth, setCustomMonth] = useState<Dayjs>(dayjs());
  const [customYear, setCustomYear] = useState<Dayjs>(dayjs());

  const [loading, setLoading] = useState<boolean>(true);
  const [hasLoaded, setHasLoaded] = useState<boolean>(false);
  const [data, setData] = useState<DivisionWorkAnalyticsData | null>(null);

  // Compute startDate & endDate strings based on filterType
  const getDateRange = useCallback(() => {
    if (filterType === "custom_date") {
      const dStr = (customDate || dayjs()).format("YYYY-MM-DD");
      return { period: "custom_date", startDate: dStr, endDate: dStr };
    }
    if (filterType === "custom_month") {
      const m = customMonth || dayjs();
      return {
        period: "custom_month",
        startDate: m.startOf("month").format("YYYY-MM-DD"),
        endDate: m.endOf("month").format("YYYY-MM-DD"),
      };
    }
    if (filterType === "custom_year") {
      const y = customYear || dayjs();
      return {
        period: "custom_year",
        startDate: y.startOf("year").format("YYYY-MM-DD"),
        endDate: y.endOf("year").format("YYYY-MM-DD"),
      };
    }
    return { period: filterType, startDate: null, endDate: null };
  }, [filterType, customDate, customMonth, customYear]);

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
      message.error("Failed to load division & department analytics");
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
  const allDepartmentAnalytics = data?.departmentAnalytics || [];

  return (
    <div className="division-analytics-section">
      {/* Header with Title and Global Filter Controls */}
      <div className="division-analytics-header">
        <div className="division-analytics-title-group">
          <h2 className="division-analytics-main-title">
            <BarChartOutlined style={{ color: "#2563eb" }} />
            Department-Wise Work Performance & Grade Analytics
          </h2>
          <p className="division-analytics-subtitle">
            Division-wise dynamic tracking: Shift Ending performance (Bad, Good, Better) & employee work grade completion (Low, Equal, High)
          </p>
        </div>

        {/* Global Controls: Date Filter dropdown + Conditional Input Field */}
        <div className="division-analytics-controls">
          <Select
            value={filterType}
            onChange={(val) => setFilterType(val)}
            options={DATE_FILTER_OPTIONS}
            style={{ width: 160 }}
            suffixIcon={<CalendarOutlined />}
          />

          {/* Additional Date Input Field for Custom Date */}
          {filterType === "custom_date" && (
            <DatePicker
              value={customDate}
              onChange={(d) => d && setCustomDate(d)}
              format="YYYY-MM-DD"
              allowClear={false}
              placeholder="Select Date"
              style={{ width: 140 }}
            />
          )}

          {/* Additional Month Input Field for Custom Month */}
          {filterType === "custom_month" && (
            <DatePicker
              picker="month"
              value={customMonth}
              onChange={(m) => m && setCustomMonth(m)}
              format="YYYY-MM"
              allowClear={false}
              placeholder="Select Month"
              style={{ width: 140 }}
            />
          )}

          {/* Additional Year Input Field for Custom Year */}
          {filterType === "custom_year" && (
            <DatePicker
              picker="year"
              value={customYear}
              onChange={(y) => y && setCustomYear(y)}
              format="YYYY"
              allowClear={false}
              placeholder="Select Year"
              style={{ width: 120 }}
            />
          )}

          <Tooltip title="Refresh Data">
            <Button icon={<ReloadOutlined />} onClick={fetchData} loading={loading} />
          </Tooltip>
        </div>
      </div>

      <Spin spinning={loading || !hasLoaded}>
        {/* Dynamic Division Cards Grid (Requirements 3, 4, 5, 6, 7) */}
        {!hasLoaded ? (
          <div style={{ minHeight: 220, display: 'flex', alignItems: 'center', justifyContent: 'center' }} />
        ) : divisions.length === 0 ? (
          <Empty description="No active divisions found in Division Master" />
        ) : (
          <Row gutter={[20, 20]} className="division-cards-grid">
            {divisions.map((div) => {
              // Filter departments strictly for this specific division (Requirement 5)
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
                  />
                </Col>
              );
            })}
          </Row>
        )}
      </Spin>
    </div>
  );
};

export default DivisionWorkAnalyticsSection;

import React from "react";
import { Card, Select, Spin, Typography, Tooltip } from "antd";

const { Text } = Typography;

export interface DistributionItem {
  label: string;
  count: number;
  percentage: number;
  color: string;
}

export interface CardAnalyticsData {
  cardKey: string;
  title: string;
  totalCount: number;
  dimension: string;
  items: DistributionItem[];
}

export const DIMENSION_OPTIONS = [
  { value: "gender", label: "Gender Wise" },
  { value: "branch", label: "Branch Wise" },
  { value: "division", label: "Division Wise" },
  { value: "department", label: "Department Wise" },
  { value: "salary_category", label: "Salary Category Wise" },
  { value: "mother_tongue", label: "Mother Tongue Wise" },
  { value: "accommodation", label: "Accommodation Wise" },
  { value: "marital_status", label: "Marital Status Wise" },
];

interface DashboardAnalyticsCardProps {
  cardKey: string;
  title: string;
  data?: CardAnalyticsData;
  currentDimension: string;
  onDimensionChange: (cardKey: string, newDimension: string) => void;
  loading?: boolean;
  chartType?: "bar" | "donut";
}

// Fallback color palette
const DEFAULT_COLORS = [
  "#3b82f6", "#10b981", "#f59e0b", "#8b5cf6", "#ec4899",
  "#06b6d4", "#f97316", "#14b8a6", "#6366f1", "#84cc16",
  "#e11d48", "#0284c7", "#a855f7", "#d97706", "#059669"
];

const DashboardAnalyticsCard: React.FC<DashboardAnalyticsCardProps> = ({
  cardKey,
  title,
  data,
  currentDimension,
  onDimensionChange,
  loading = false,
  chartType = "bar",
}) => {
  const items = data?.items || [];
  const totalCount = data?.totalCount ?? 0;

  // Render SVG Donut Chart (design reference from Image 3)
  const renderDonutChart = () => {
    if (items.length === 0 || totalCount === 0) {
      return (
        <div className="analytics-donut-wrapper">
          <div className="analytics-donut-svg-container">
            <svg width="150" height="150" viewBox="0 0 150 150" className="analytics-donut-svg">
              <circle
                cx={75}
                cy={75}
                r={54}
                fill="transparent"
                stroke="#e2e8f0"
                strokeWidth={18}
              />
            </svg>
            <div className="analytics-donut-center">
              <div className="analytics-donut-center-value">0</div>
              <div className="analytics-donut-center-label">Total Employees</div>
            </div>
          </div>
          <div className="analytics-donut-legend">
            <Text type="secondary" style={{ fontSize: "11px" }}>
              No records found
            </Text>
          </div>
        </div>
      );
    }

    const radius = 54;
    const strokeWidth = 18;
    const center = 75;
    const circumference = 2 * Math.PI * radius;

    let accumulatedPct = 0;

    return (
      <div className="analytics-donut-wrapper">
        <div className="analytics-donut-svg-container">
          <svg width="150" height="150" viewBox="0 0 150 150" className="analytics-donut-svg">
            {/* Background track circle */}
            <circle
              cx={center}
              cy={center}
              r={radius}
              fill="transparent"
              stroke="#f1f5f9"
              strokeWidth={strokeWidth}
            />

            {/* Arcs for each slice */}
            {items.map((item, idx) => {
              const pct = item.percentage > 0 ? item.percentage / 100 : item.count / totalCount;
              const strokeDasharray = `${pct * circumference} ${circumference}`;
              const strokeDashoffset = -accumulatedPct * circumference;
              accumulatedPct += pct;
              const sliceColor = item.color || DEFAULT_COLORS[idx % DEFAULT_COLORS.length];

              return (
                <circle
                  key={idx}
                  cx={center}
                  cy={center}
                  r={radius}
                  fill="transparent"
                  stroke={sliceColor}
                  strokeWidth={strokeWidth}
                  strokeDasharray={strokeDasharray}
                  strokeDashoffset={strokeDashoffset}
                  strokeLinecap="butt"
                  transform={`rotate(-90 ${center} ${center})`}
                  style={{
                    transition: "stroke-dasharray 0.6s cubic-bezier(0.4, 0, 0.2, 1), stroke-dashoffset 0.6s cubic-bezier(0.4, 0, 0.2, 1)",
                  }}
                />
              );
            })}
          </svg>

          {/* Center Text (matching design reference Image 3: "460 Total Employees") */}
          <div className="analytics-donut-center">
            <div className="analytics-donut-center-value">{totalCount.toLocaleString()}</div>
            <div className="analytics-donut-center-label">Total Employees</div>
          </div>
        </div>

        {/* Legend below donut */}
        <div className="analytics-donut-legend">
          {items.map((item, idx) => {
            const color = item.color || DEFAULT_COLORS[idx % DEFAULT_COLORS.length];
            return (
              <Tooltip key={idx} title={`${item.label}: ${item.count} (${item.percentage}%)`}>
                <div className="analytics-legend-item">
                  <span className="analytics-legend-dot" style={{ backgroundColor: color }} />
                  <span className="analytics-legend-name">{item.label}</span>
                  <span className="analytics-legend-count">{item.count}</span>
                  <span className="analytics-legend-pct">({item.percentage}%)</span>
                </div>
              </Tooltip>
            );
          })}
        </div>
      </div>
    );
  };

  // Render Bar Chart (Horizontal distribution bars matching Requirement 2)
  const renderBarChart = () => {
    if (items.length === 0 || totalCount === 0) {
      return (
        <div className="analytics-empty-state">
          <div className="analytics-empty-bar-icon" />
          <Text type="secondary" style={{ fontSize: "12px", marginTop: "8px" }}>
            No records found
          </Text>
        </div>
      );
    }

    const maxCount = Math.max(...items.map((i) => i.count), 1);

    return (
      <div className="analytics-bar-wrapper">
        <div className="analytics-bar-list">
          {items.map((item, idx) => {
            const color = item.color || DEFAULT_COLORS[idx % DEFAULT_COLORS.length];
            const barWidth = Math.max(Math.round((item.count / maxCount) * 100), 4);

            return (
              <Tooltip
                key={idx}
                title={`${item.label}: ${item.count.toLocaleString()} employees (${item.percentage}%)`}
              >
                <div className="analytics-bar-row">
                  <div className="analytics-bar-info">
                    <span className="analytics-bar-label" title={item.label}>
                      {item.label}
                    </span>
                    <span className="analytics-bar-metrics">
                      <strong className="analytics-bar-count">{item.count.toLocaleString()}</strong>
                      <span className="analytics-bar-pct">({item.percentage}%)</span>
                    </span>
                  </div>

                  <div className="analytics-bar-track">
                    <div
                      className="analytics-bar-fill"
                      style={{
                        width: `${barWidth}%`,
                        backgroundColor: color,
                      }}
                    />
                  </div>
                </div>
              </Tooltip>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <Card variant="borderless" className="analytics-card">
      {/* Card Header with Title and Dropdown Filter */}
      <div className="analytics-card-header">
        <div className="analytics-card-title-group">
          <Tooltip title={title}>
            <div className="analytics-card-title">{title}</div>
          </Tooltip>
        </div>

        {/* Individual Card Filter Dropdown */}
        <div className="analytics-card-filter">
          <Select
            size="small"
            value={currentDimension}
            onChange={(val) => onDimensionChange(cardKey, val)}
            options={DIMENSION_OPTIONS}
            className="analytics-dimension-select"
            popupMatchSelectWidth={false}
            dropdownStyle={{ minWidth: 160 }}
          />
        </div>
      </div>

      {/* Card Chart Body */}
      <div className="analytics-card-body">
        <Spin spinning={loading} size="small">
          {chartType === "donut" ? renderDonutChart() : renderBarChart()}
        </Spin>
      </div>
    </Card>
  );
};

export default DashboardAnalyticsCard;

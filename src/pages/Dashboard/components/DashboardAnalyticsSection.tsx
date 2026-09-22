import React, { useEffect, useState, useCallback } from "react";
import { Row, Col, Select, Typography, Segmented, Tooltip, Dropdown, Button } from "antd";
import { BarChartOutlined, PieChartOutlined, CalendarOutlined, FilterOutlined, DownOutlined, RightOutlined } from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import dayjs from "dayjs";
import DashboardAnalyticsCard, {
  CardAnalyticsData,
  DIMENSION_OPTIONS,
} from "./DashboardAnalyticsCard";
import { dashboardService } from "../../../services/api.services";
import toastService from "../../../utils/toastService";

const { Title, Text } = Typography;

// 8 Card definitions organized into 2 rows of 4 cards (Full Title Names)
const ROW_1_CARDS = [
  { key: "total_employee", title: "Total Employee" },
  { key: "present_previous_day", title: "Present Employee on Previous Day" },
  { key: "absent_previous_day", title: "Absent Employee on Previous Day" },
  { key: "week_off_leave_previous_day", title: "Week Off & Leave Employee on Previous Day" },
];

const ROW_2_CARDS = [
  { key: "continuous_absent_5", title: "Total Employee - Continuous Absent More Than 5 Days" },
  { key: "continuous_absent_3", title: "Continuous Absent Employee More Than 3 Days" },
  { key: "continuous_leave_3", title: "Continuous Leave Employee More Than 3 Days" },
  { key: "continuous_absent_10", title: "Continuous Absent Employee More Than 10 Days" },
];

const ALL_CARDS = [...ROW_1_CARDS, ...ROW_2_CARDS];

interface DashboardAnalyticsSectionProps {
  selectedMonth?: dayjs.Dayjs;
  /** When true (default on Dashboard), only Row 1 (4 cards) is shown with a "View More" link */
  isCompact?: boolean;
}

const DashboardAnalyticsSection: React.FC<DashboardAnalyticsSectionProps> = ({ selectedMonth, isCompact = true }) => {
  const navigate = useNavigate();
  // Global filter state (default "division")
  const [globalDimension, setGlobalDimension] = useState<string>("division");

  // Chart type: "donut" (initially show donut chart as requested) or "bar"
  const [chartType, setChartType] = useState<"bar" | "donut">("donut");

  // Individual dimension mapping for each card
  const [cardDimensions, setCardDimensions] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    ALL_CARDS.forEach((c) => {
      initial[c.key] = "division";
    });
    return initial;
  });

  // Cards analytics data map
  const [cardsData, setCardsData] = useState<Record<string, CardAnalyticsData>>({});

  // Loading states
  const [globalLoading, setGlobalLoading] = useState<boolean>(true);
  const [cardLoadingMap, setCardLoadingMap] = useState<Record<string, boolean>>({});
  const [referenceDate, setReferenceDate] = useState<string>("");

  // Fetch all 8 cards based on global dimension
  const fetchAllCards = useCallback(async (dimension: string, dateStr?: string) => {
    setGlobalLoading(true);
    try {
      const res = await dashboardService.getAnalyticsAll(dimension, dateStr);
      const data = res?.data || res;
      if (data && data.cards) {
        setCardsData(data.cards);
        if (data.referenceDate) {
          setReferenceDate(data.referenceDate);
        }
      }
    } catch (err) {
      console.error("Failed to load dashboard analytics cards:", err);
      toastService.error("Failed to load workforce analytics cards");
    } finally {
      setGlobalLoading(false);
    }
  }, []);

  // Initial fetch and whenever selectedMonth or globalDimension changes
  useEffect(() => {
    let dateParam: string | undefined;
    if (selectedMonth && selectedMonth.isValid()) {
      const today = dayjs();
      if (selectedMonth.isSame(today, "month") && selectedMonth.isSame(today, "year")) {
        // For current month, previous day is yesterday
        dateParam = today.subtract(1, "day").format("YYYY-MM-DD");
      } else if (selectedMonth.isAfter(today, "month")) {
        // If future month selected, cap to yesterday
        dateParam = today.subtract(1, "day").format("YYYY-MM-DD");
      } else {
        // For a past month, use the last day of that month
        dateParam = selectedMonth.endOf("month").format("YYYY-MM-DD");
      }
    }
    fetchAllCards(globalDimension, dateParam);
  }, [selectedMonth, globalDimension, fetchAllCards]);

  // Handle Global Filter Change (Updates all 8 cards simultaneously)
  const handleGlobalDimensionChange = (newDimension: string) => {
    setGlobalDimension(newDimension);
    // Sync all individual card selectors to the new global dimension
    const updatedDimensions: Record<string, string> = {};
    ALL_CARDS.forEach((c) => {
      updatedDimensions[c.key] = newDimension;
    });
    setCardDimensions(updatedDimensions);

    // Fetch all 8 cards with the new dimension, preserving referenceDate
    fetchAllCards(newDimension, referenceDate || undefined);
  };

  // Handle Individual Card Dropdown Change (Updates ONLY that specific card)
  const handleCardDimensionChange = async (cardKey: string, newDimension: string) => {
    // 1. Update only this card's dimension in state
    setCardDimensions((prev) => ({
      ...prev,
      [cardKey]: newDimension,
    }));

    // 2. Mark this card as loading
    setCardLoadingMap((prev) => ({ ...prev, [cardKey]: true }));

    try {
      // 3. Fetch single card breakdown
      const res = await dashboardService.getCardAnalytics(cardKey, newDimension, referenceDate || undefined);
      const cardData = res?.data || res;

      // 4. Update only this card's data without touching the other 7 cards
      setCardsData((prev) => ({
        ...prev,
        [cardKey]: cardData,
      }));
    } catch (err) {
      console.error(`Failed to update card ${cardKey}:`, err);
      toastService.error("Failed to update card data");
    } finally {
      setCardLoadingMap((prev) => ({ ...prev, [cardKey]: false }));
    }
  };

  return (
    <div className="analytics-section-container">
      {/* Top Header & Global Filter Bar */}
      <div className="analytics-section-header">
        <div className="analytics-header-title-group">
          <Title level={4} className="analytics-section-main-title" style={{ margin: 0 }}>
            Workforce & Attendance Analytics
          </Title>
          {referenceDate && (
            <div className="analytics-ref-date-pill">
              <CalendarOutlined style={{ marginRight: 6, color: "#3b82f6" }} />
              <span>Reference Date: {dayjs(referenceDate).format("DD MMM YYYY")}</span>
            </div>
          )}
        </div>

        <div className="analytics-controls-group">
          {/* Global Filter Button (Blue Dropdown Button) */}
          <div className="analytics-global-filter">
            <Dropdown
              menu={{
                items: DIMENSION_OPTIONS.map((opt) => ({
                  key: opt.value,
                  label: opt.label,
                })),
                selectable: true,
                selectedKeys: [globalDimension],
                onClick: ({ key }) => handleGlobalDimensionChange(key as string),
              }}
              trigger={["click"]}
            >
              <Button
                type="primary"
                icon={<FilterOutlined />}
                className="analytics-global-filter-btn"
              >
                <span>{DIMENSION_OPTIONS.find((o) => o.value === globalDimension)?.label || "Filter"}</span>
                <DownOutlined style={{ fontSize: 11, marginLeft: 4 }} />
              </Button>
            </Dropdown>
          </div>

          {/* Chart Style Switcher (Bar Chart default vs Donut Chart design ref) */}
          <div className="analytics-chart-toggle">
            <Tooltip title="Switch between Bar Chart and Donut Chart view">
              <Segmented
                value={chartType}
                onChange={(val) => setChartType(val as "bar" | "donut")}
                options={[
                  {
                    value: "bar",
                    label: "Bar Chart",
                    icon: <BarChartOutlined />,
                  },
                  {
                    value: "donut",
                    label: "Donut Chart",
                    icon: <PieChartOutlined />,
                  },
                ]}
                className="analytics-segmented-toggle"
              />
            </Tooltip>
          </div>
        </div>
      </div>

      {/* Row 1: 4 Cards – always shown */}
      <div className="analytics-row-wrapper">
        <div className="analytics-row-subtitle">
          <Text strong style={{ color: "#475569", fontSize: "13px", letterSpacing: "0.5px", textTransform: "uppercase" }}>
            Overview & Previous Day Attendance
          </Text>
        </div>
        <Row gutter={[16, 16]}>
          {ROW_1_CARDS.map((card) => (
            <Col xs={24} sm={12} lg={6} key={card.key}>
              <DashboardAnalyticsCard
                cardKey={card.key}
                title={card.title}
                data={cardsData[card.key]}
                currentDimension={cardDimensions[card.key] || globalDimension}
                onDimensionChange={handleCardDimensionChange}
                loading={globalLoading || !!cardLoadingMap[card.key]}
                chartType={chartType}
              />
            </Col>
          ))}
        </Row>
      </div>

      {/* Row 2 – only shown when NOT compact */}
      {!isCompact && (
        <div className="analytics-row-wrapper" style={{ marginTop: "24px" }}>
          <div className="analytics-row-subtitle">
            <Text strong style={{ color: "#475569", fontSize: "13px", letterSpacing: "0.5px", textTransform: "uppercase" }}>
              Continuous Absence & Leave Tracking
            </Text>
          </div>
          <Row gutter={[16, 16]}>
            {ROW_2_CARDS.map((card) => (
              <Col xs={24} sm={12} lg={6} key={card.key}>
                <DashboardAnalyticsCard
                  cardKey={card.key}
                  title={card.title}
                  data={cardsData[card.key]}
                  currentDimension={cardDimensions[card.key] || globalDimension}
                  onDimensionChange={handleCardDimensionChange}
                  loading={globalLoading || !!cardLoadingMap[card.key]}
                  chartType={chartType}
                />
              </Col>
            ))}
          </Row>
        </div>
      )}

      {/* View More link shown only in compact mode */}
      {isCompact && (
        <div style={{ textAlign: "right", marginTop: 16 }}>
          <Button
            type="link"
            icon={<RightOutlined />}
            iconPosition="end"
            onClick={() => navigate("/dashboard/workforce-analytics")}
            style={{ padding: 0, fontWeight: 600, color: "#2563eb" }}
          >
            View More ({ROW_2_CARDS.length} more cards)
          </Button>
        </div>
      )}
    </div>
  );
};

export default DashboardAnalyticsSection;

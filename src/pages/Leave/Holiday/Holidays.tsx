import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeftOutlined,
  EditOutlined,
  HomeOutlined,
  PlusOutlined,
  SearchOutlined,
  ReloadOutlined,
  SettingOutlined,
  CalendarOutlined,
  DeleteOutlined,
  TableOutlined,
  LeftOutlined,
  RightOutlined,
} from "@ant-design/icons";
import {
  Breadcrumb,
  Button,
  Card,
  Col,
  Grid,
  Input,
  Row,
  Space,
  Spin,
  Switch,
  Table,
  Tag,
  Typography,
  Select,
  Calendar,
  Modal,
  Flex,
  Segmented,
} from "antd";
import type { Dayjs } from "dayjs";
import dayjs from "dayjs";
import toastService from "../../../utils/toastService";
import { leaveService, superAdmin } from "../../../services/api.services";
import { usePermissions } from "../../../hooks/usePermission";
import AddEditHolidayModal, { HolidayRow } from "./AddEditHolidayModal";
import "./Holidays.css";

const { Title } = Typography;
const { useBreakpoint } = Grid;

const yearOptions = (selectedYear: number | null) => {
  const base = dayjs().year();
  const years = new Set<number>();
  for (let y = base - 2; y <= base + 3; y++) years.add(y);
  if (selectedYear) years.add(selectedYear);
  return Array.from(years)
    .sort((a, b) => a - b)
    .map((y) => ({ label: String(y), value: y }));
};

const Holidays: React.FC = () => {
  const navigate = useNavigate();
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  const { hasPermission } = usePermissions();

  const [holidays, setHolidays] = useState<HolidayRow[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"add" | "edit">("add");
  const [selected, setSelected] = useState<HolidayRow | null>(null);
  const [searchText, setSearchText] = useState("");
  const [selectedBranch, setSelectedBranch] = useState<number | null>(null);
  const [selectedYear, setSelectedYear] = useState<number | null>(dayjs().year());
  const [calendarDate, setCalendarDate] = useState<Dayjs>(dayjs());
  const [calendarMode, setCalendarMode] = useState<"month" | "year">("month");
  const [viewMode, setViewMode] = useState<"table" | "calendar">("calendar");

  useEffect(() => {
    fetchBranches();
  }, []);

  // Auto-select the first branch once branches are loaded
  useEffect(() => {
    if (selectedBranch === null && branches.length > 0) {
      setSelectedBranch(branches[0].branchId);
    }
  }, [branches, selectedBranch]);

  // Auto-load holidays whenever the branch or year changes
  useEffect(() => {
    if (selectedBranch && selectedYear) {
      fetchHolidays();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedBranch, selectedYear]);

  const fetchBranches = async () => {
    try {
      const resp = await superAdmin.getBranches();
      let branchData = [];
      if (resp && Array.isArray(resp.data)) {
        branchData = resp.data;
      } else if (Array.isArray(resp)) {
        branchData = resp;
      }
      setBranches(branchData);
    } catch (e: any) {
      console.error("Error fetching branches:", e);
      toastService.error("Failed to fetch branches");
    }
  };

  const fetchHolidays = async () => {
    if (!selectedBranch || !selectedYear) {
      toastService.error("Please select both Branch and Year");
      return;
    }

    setLoading(true);
    try {
      // Always load the whole year so month/year navigation in the calendar needs no refetch
      const resp = await leaveService.searchHolidays({
        branchId: selectedBranch,
        year: selectedYear,
        search: searchText.trim() || undefined,
      });

      let resultData: HolidayRow[] = [];
      if (resp && Array.isArray(resp.data)) {
        resultData = resp.data;
      } else if (Array.isArray(resp)) {
        resultData = resp;
      }

      if (resultData) {
        const mappedRows = resultData.map((row: any, index: number) => ({
          ...row,
          key: row.holidayId || index,
          holidayDate: row.holidayDate,
        }));

        setHolidays(mappedRows);
      } else {
        toastService.error(resp?.message || "Failed to fetch holidays");
        setHolidays([]);
      }
    } catch (e: any) {
      console.error("Error fetching holidays:", e);
      toastService.error(e.message || "Failed to fetch holidays");
      setHolidays([]);
    } finally {
      setLoading(false);
    }
  };

  const handleResetClick = () => {
    setSearchText("");
    setSelectedBranch(branches.length > 0 ? branches[0].branchId : null);
    setSelectedYear(dayjs().year());
    setCalendarDate(dayjs());
    setCalendarMode("month");
  };

  const handleCalendarChange = (date: Dayjs) => {
    setCalendarDate(date);
    if (date.year() !== selectedYear) setSelectedYear(date.year());
  };

  const handleYearSelect = (year: number) => {
    setSelectedYear(year);
    setCalendarDate((d) => d.year(year));
  };

  const handleDelete = async (holidayId: number) => {
    Modal.confirm({
      title: "Delete Holiday",
      content: "Are you sure you want to delete this holiday?",
      okText: "Yes, Delete",
      cancelText: "Cancel",
      okType: "danger",
      onOk: async () => {
        try {
          const resp = await leaveService.deleteHoliday(holidayId);
          if (resp?.status === "success" || resp?.message?.includes("success") || resp?.data) {
            toastService.success("Holiday deleted successfully");
            fetchHolidays();
          } else {
            toastService.error(resp?.message || "Failed to delete holiday");
          }
        } catch (e: any) {
          console.error("Error deleting holiday:", e);
          toastService.error(e.message || "Failed to delete holiday");
        }
      },
    });
  };

  const filteredHolidays = holidays;

  const columns = [
    {
      title: "Date",
      dataIndex: "holidayDate",
      width: 150,
      render: (date: string) => <Tag color="blue">{dayjs(date).format("DD MMM YYYY")}</Tag>,
      sorter: (a: HolidayRow, b: HolidayRow) =>
        dayjs(a.holidayDate).valueOf() - dayjs(b.holidayDate).valueOf(),
    },
    {
      title: "Holiday Name",
      dataIndex: "holidayName",
    },
    {
      title: "Day",
      dataIndex: "holidayDate",
      width: 100,
      render: (date: string) => dayjs(date).format("dddd"),
    },
    {
      title: "Status",
      dataIndex: "isActive",
      width: 100,
      render: (isActive: boolean) => (
        <Tag color={isActive ? "success" : "error"}>{isActive ? "Active" : "Inactive"}</Tag>
      ),
    },
    {
      title: "Action",
      key: "action",
      width: 150,
      fixed: "right" as const,
      render: (_: any, record: HolidayRow) => (
        <Space>
          {hasPermission("HOLIDAY:UPDATE") && (
            <Button
              type="text"
              icon={<EditOutlined />}
              onClick={() => {
                setSelected(record);
                setModalMode("edit");
                setModalOpen(true);
              }}
            />
          )}
          {hasPermission("HOLIDAY:DELETE") && (
            <Button
              type="text"
              danger
              icon={<DeleteOutlined />}
              onClick={() => handleDelete(record.holidayId!)}
            />
          )}
        </Space>
      ),
    },
  ];

  const holidaysByDate = useMemo(() => {
    const map = new Map<string, HolidayRow[]>();
    filteredHolidays.forEach((h) => {
      const key = String(h.holidayDate).slice(0, 10);
      map.set(key, [...(map.get(key) ?? []), h]);
    });
    return map;
  }, [filteredHolidays]);

  const holidaysInMonth = (d: Dayjs) =>
    filteredHolidays
      .filter((h) => String(h.holidayDate).slice(0, 7) === d.format("YYYY-MM"))
      .sort((a, b) => String(a.holidayDate).localeCompare(String(b.holidayDate)));

  const monthHolidays = useMemo(
    () => holidaysInMonth(calendarDate),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [filteredHolidays, calendarDate.format("YYYY-MM")]
  );

  const openEdit = (holiday: HolidayRow) => {
    setSelected(holiday);
    setModalMode("edit");
    setModalOpen(true);
  };

  const cellRender = (current: Dayjs, info: any) => {
    if (info.type === "date") {
      const list = holidaysByDate.get(current.format("YYYY-MM-DD")) ?? [];
      if (!list.length) return null;
      return (
        <ul className="hol-events hol-has-holiday">
          {list.map((item) => (
            <li
              key={item.key}
              className={`hol-pill${item.isActive === false ? " inactive" : ""}`}
              title={item.holidayName}
            >
              {item.holidayName}
            </li>
          ))}
        </ul>
      );
    }
    if (info.type === "month") {
      const list = holidaysInMonth(current);
      if (!list.length) return null;
      return (
        <ul className="hol-events hol-has-holiday">
          <li className="hol-month-count">
            {list.length} {list.length === 1 ? "holiday" : "holidays"}
          </li>
          {list.slice(0, 3).map((item) => (
            <li
              key={item.key}
              className={`hol-pill${item.isActive === false ? " inactive" : ""}`}
              title={item.holidayName}
            >
              <b>{dayjs(item.holidayDate).format("DD")}</b> {item.holidayName}
            </li>
          ))}
          {list.length > 3 && <li className="hol-more">+{list.length - 3} more</li>}
        </ul>
      );
    }
    return null;
  };

  const stepCalendar = (dir: 1 | -1) =>
    handleCalendarChange(calendarDate.add(dir, calendarMode));

  const renderCalendarHeader = () => {
    const yearTotal = filteredHolidays.length;
    const countLabel =
      calendarMode === "month"
        ? `${monthHolidays.length} ${monthHolidays.length === 1 ? "holiday" : "holidays"} in ${calendarDate.format("MMMM")}`
        : `${yearTotal} ${yearTotal === 1 ? "holiday" : "holidays"} in ${calendarDate.year()}`;
    const hasAny = calendarMode === "month" ? monthHolidays.length > 0 : yearTotal > 0;

    return (
      <div className="hol-cal-header">
        <div className="hol-cal-nav">
          <Button shape="circle" icon={<LeftOutlined />} onClick={() => stepCalendar(-1)} />
          <div className="hol-cal-title">
            {calendarMode === "month" ? calendarDate.format("MMMM YYYY") : calendarDate.format("YYYY")}
          </div>
          <Button shape="circle" icon={<RightOutlined />} onClick={() => stepCalendar(1)} />
          <Button onClick={() => handleCalendarChange(dayjs())}>Today</Button>
        </div>
        <div className="hol-cal-actions">
          <span className={`hol-count-chip${hasAny ? "" : " empty"}`}>{countLabel}</span>
          <Segmented
            value={calendarMode}
            onChange={(v) => setCalendarMode(v as "month" | "year")}
            options={[
              { label: "Month", value: "month" },
              { label: "Year", value: "year" },
            ]}
          />
        </div>
      </div>
    );
  };

  return (
    <div className="holidays-tab-content" style={{ padding: 0, background: "#ffffff", minHeight: "100vh" }}>
      {/* Header */}
      <Row gutter={[16, 16]} align="middle" style={{ marginBottom: 0, padding: 24, background: "white" }}>
        <Col xs={24}>
          {isMobile ? (
            <Flex vertical gap="middle">
              <Flex justify="space-between" align="center" wrap="wrap" gap="small">
                <Flex align="center" gap="large">
                  <span
                    onClick={() => navigate(-1)}
                    style={{ cursor: "pointer", color: "black", display: "flex", alignItems: "center", gap: "8px", fontSize: "16px", fontWeight: 500 }}
                  >
                    <ArrowLeftOutlined /> Back
                  </span>
                  <div>
                                                  <Title level={3} style={{ margin: 0 }}>
                                    Holiday Calendar
                                  </Title>
                                  <Breadcrumb
                                    style={{ marginTop: 8 }}
                                    items={[
                                      { title: <HomeOutlined />, onClick: () => navigate("/") },
                                      { title: <span style={{ cursor: "pointer" }} onClick={() => navigate("/leave/apply")}>Leave</span> },
                                      { title: "Holidays" },
                                    ]}
                                  />
                                </div>
                </Flex>
                <Flex gap="small" align="center" wrap="wrap">
                                  <Space>
                                    <TableOutlined />
                                    <Switch
                                      checked={viewMode === "table"}
                                      onChange={(checked) => setViewMode(checked ? "table" : "calendar")}
                                      checkedChildren="Table"
                                      unCheckedChildren="Calendar"
                                    />
                                    <CalendarOutlined />
                                  </Space>
                                  {hasPermission("HOLIDAY:CREATE") && (
                                    <Button
                                      type="primary"
                                      icon={<PlusOutlined />}
                                      onClick={() => {
                                        setSelected(null);
                                        setModalMode("add");
                                        setModalOpen(true);
                                      }}
                                    >
                                      Add Holiday
                                    </Button>
                                  )}
                                </Flex>
              </Flex>
            </Flex>
          ) : (
            <Flex align="center" justify="space-between" wrap="wrap" gap="middle">
              <Flex align="center" gap="large">
                <span
                  onClick={() => navigate(-1)}
                  style={{ cursor: "pointer", color: "black", display: "flex", alignItems: "center", gap: "8px", fontSize: "16px", fontWeight: 500 }}
                >
                  <ArrowLeftOutlined /> Back
                </span>
                <div>
                  <Title level={2} style={{ margin: 0 }}>
                    Holiday Calendar
                  </Title>
                  <Breadcrumb
                    style={{ marginTop: 8 }}
                    items={[
                      { title: <HomeOutlined />, onClick: () => navigate("/") },
                      { title: <span style={{ cursor: "pointer" }} onClick={() => navigate("/leave/apply")}>Leave</span> },
                      { title: "Holidays" },
                    ]}
                  />
                </div>
              </Flex>
              <Flex gap="middle" align="center">
                <Space>
                  <TableOutlined />
                  <Switch
                    checked={viewMode === "table"}
                    onChange={(checked) => setViewMode(checked ? "table" : "calendar")}
                    checkedChildren="Table"
                    unCheckedChildren="Calendar"
                  />
                  <CalendarOutlined />
                </Space>
                {hasPermission("HOLIDAY:CREATE") && (
                  <Button
                    type="primary"
                    icon={<PlusOutlined />}
                    onClick={() => {
                      setSelected(null);
                      setModalMode("add");
                      setModalOpen(true);
                    }}
                  >
                    Add Holiday
                  </Button>
                )}
              </Flex>
            </Flex>
          )}
        </Col>
      </Row>

      {/* Content */}
      <div style={{ padding: "0 24px 24px 24px" }}>
        {/* Filters and Search Section */}
        <Card 
          variant="borderless" 
          style={{ marginBottom: 24, boxShadow: "0 2px 8px rgba(0,0,0,0.05)" }} 
          styles={{ body: { padding: "16px 24px" } }}
        >
          {isMobile ? (
            <Flex vertical gap="middle">
              <div>
                <div style={{ marginBottom: 4, fontSize: 13, fontWeight: 500, color: '#595959' }}>Branch</div>
                <Select
                  value={selectedBranch}
                  onChange={setSelectedBranch}
                  style={{ width: '100%' }}
                  placeholder="Select Branch"
                  showSearch
                  optionFilterProp="label"
                  options={branches.map((b) => ({ label: b.branchName, value: b.branchId }))}
                />
              </div>
              <div>
                <div style={{ marginBottom: 4, fontSize: 13, fontWeight: 500, color: '#595959' }}>Year</div>
                <Select
                  value={selectedYear}
                  onChange={handleYearSelect}
                  style={{ width: '100%' }}
                  placeholder="Select Year"
                  options={yearOptions(selectedYear)}
                />
              </div>
              {viewMode === "table" && (
                <div>
                  <div style={{ marginBottom: 4, fontSize: 13, fontWeight: 500, color: '#595959' }}>Search</div>
                  <Input
                    placeholder="Search holidays..."
                    value={searchText}
                    onChange={(e) => setSearchText(e.target.value)}
                    onPressEnter={fetchHolidays}
                    allowClear
                    style={{ width: "100%" }}
                  />
                </div>
              )}
              <Flex gap="small">
                <Button
                  type="primary"
                  className="apply-btn"
                  icon={<SearchOutlined />}
                  onClick={fetchHolidays}
                  style={{ height: '32px', padding: 0 }}
                >
                  {!isMobile && "Apply"}
                </Button>
                <Button 
                  className="reset-btn"
                  icon={<ReloadOutlined />} 
                  onClick={handleResetClick} 
                  style={{ height: '32px', padding: 0 }}
                >
                  {!isMobile && "Reset"}
                </Button>
              </Flex>
            </Flex>
          ) : (
            <div style={{ display: "flex", alignItems: "flex-end", gap: 12, flexWrap: "wrap" }}>
              <div style={{ width: 200, flex: '0 0 auto' }}>
                <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Branch</div>
                <Select
                  value={selectedBranch}
                  onChange={setSelectedBranch}
                  style={{ width: '100%' }}
                  placeholder="Select Branch"
                  showSearch
                  optionFilterProp="label"
                  options={branches.map((b) => ({ label: b.branchName, value: b.branchId }))}
                />
              </div>

              <div style={{ width: 120, flex: '0 0 auto' }}>
                <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Year</div>
                <Select
                  value={selectedYear}
                  onChange={handleYearSelect}
                  style={{ width: '100%' }}
                  placeholder="Select Year"
                  options={yearOptions(selectedYear)}
                />
              </div>

              {viewMode === "table" && (
                <div style={{ flex: 1, minWidth: '200px' }}>
                  <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Search Holiday</div>
                  <Input
                    placeholder="Search holiday name..."
                    value={searchText}
                    onChange={(e) => setSearchText(e.target.value)}
                    onPressEnter={fetchHolidays}
                    allowClear
                    style={{ width: "100%" }}
                  />
                </div>
              )}

              <div style={{ display: 'flex', gap: 8, flex: '0 0 auto' }}>
                <Button
                  type="primary"
                  className="apply-btn"
                  icon={<SearchOutlined />}
                  onClick={fetchHolidays}
                  style={{ height: '32px', padding: isMobile ? 0 : undefined }}
                >
                  {!isMobile && "Apply"}
                </Button>
                <Button
                  className="reset-btn"
                  icon={<ReloadOutlined />}
                  onClick={handleResetClick}
                  style={{ height: '32px', padding: isMobile ? 0 : undefined }}
                >
                  {!isMobile && "Reset"}
                </Button>
              </div>
            </div>
          )}
        </Card>

        {/* Content */}
        {loading ? (
          <div className="holidays-loading-container">
            <Spin size="large" />
          </div>
        ) : viewMode === "table" ? (
          <Table
            rowKey="key"
            columns={columns}
            dataSource={filteredHolidays}
            bordered
            pagination={{ pageSize: 20 }}
            scroll={{ x: "max-content" }}
          />
        ) : (
          <Card className="hol-cal-card" styles={{ body: { padding: isMobile ? 12 : 24 } }}>
            <Calendar
              className="hol-calendar"
              headerRender={renderCalendarHeader}
              value={calendarDate}
              mode={calendarMode}
              cellRender={cellRender}
              onSelect={(date, { source }) => {
                if (source === "month") {
                  // Year view: drill into the clicked month
                  setCalendarDate(date);
                  setCalendarMode("month");
                  return;
                }
                if (source !== "date") return;
                const holiday = (holidaysByDate.get(date.format("YYYY-MM-DD")) ?? [])[0];
                if (holiday) openEdit(holiday);
                else handleCalendarChange(date);
              }}
            />

            {calendarMode === "month" && monthHolidays.length > 0 && (
              <div className="hol-month-list">
                <div className="hol-month-list-title">Holidays in {calendarDate.format("MMMM YYYY")}</div>
                <div className="hol-month-list-items">
                  {monthHolidays.map((h) => (
                    <button
                      type="button"
                      key={h.key}
                      className={`hol-chip${h.isActive === false ? " inactive" : ""}`}
                      onClick={() => openEdit(h)}
                    >
                      <span className="hol-chip-date">
                        <b>{dayjs(h.holidayDate).format("DD")}</b>
                        {dayjs(h.holidayDate).format("ddd")}
                      </span>
                      <span className="hol-chip-name">{h.holidayName}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </Card>
        )}

        {/* Modal */}
        <AddEditHolidayModal
          open={modalOpen}
          mode={modalMode}
          holiday={selected}
          branchId={selectedBranch}
          branches={branches}
          onClose={() => {
            setModalOpen(false);
            setSelected(null);
          }}
          onSuccess={() => {
            setModalOpen(false);
            setSelected(null);
            fetchHolidays();
          }}
        />
      </div>
    </div>
  );
};

export default Holidays;

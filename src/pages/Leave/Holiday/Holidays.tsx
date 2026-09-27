import React, { useEffect, useState } from "react";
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
  Badge,
  Modal,
  Flex,
  Radio,
} from "antd";
import type { Dayjs } from "dayjs";
import dayjs from "dayjs";
import toastService from "../../../utils/toastService";
import { leaveService, superAdmin } from "../../../services/api.services";
import { usePermissions } from "../../../hooks/usePermission";
import { ENTITY, OP, perm } from "../../../constants/permissions";
import AddEditHolidayModal, { HolidayRow } from "./AddEditHolidayModal";
import "./Holidays.css";

const { Title } = Typography;
const { useBreakpoint } = Grid;

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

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
  const [selectedYear, setSelectedYear] = useState<number | null>(null);
  const [selectedMonth, setSelectedMonth] = useState<number | null>(null);
  const [viewMode, setViewMode] = useState<"table" | "calendar">("calendar");

  useEffect(() => {
    fetchBranches();
  }, []);

  // Removed auto-fetch useEffect to allow manual 'Apply' only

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
      const resp = await leaveService.searchHolidays({
        branchId: selectedBranch,
        year: selectedYear,
        month: selectedMonth,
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
    setSelectedBranch(null);
    setSelectedYear(null);
    setSelectedMonth(null);
    setHolidays([]);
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
          {hasPermission(perm(ENTITY.HOLIDAY, OP.UPDATE)) && (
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
          {hasPermission(perm(ENTITY.HOLIDAY, OP.DELETE)) && (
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

  const getListData = (value: Dayjs) => {
    const dateStr = value.format("YYYY-MM-DD");
    return filteredHolidays.filter((h) => h.holidayDate === dateStr);
  };

  const dateCellRender = (value: Dayjs) => {
    const listData = getListData(value);
    return (
      <ul className="events">
        {listData.map((item) => (
          <li key={item.key}>
            <Badge status="success" text={item.holidayName} />
          </li>
        ))}
      </ul>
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
                                  {hasPermission(perm(ENTITY.HOLIDAY, OP.CREATE)) && (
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
                {hasPermission(perm(ENTITY.HOLIDAY, OP.CREATE)) && (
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
                  onChange={setSelectedYear}
                  style={{ width: '100%' }}
                  placeholder="Select Year"
                >
                  {[...Array(5)].map((_, i) => {
                    const year = dayjs().year() - 1 + i;
                    return (
                      <Select.Option key={year} value={year}>
                        {year}
                      </Select.Option>
                    );
                  })}
                </Select>
              </div>
              <div>
                <div style={{ marginBottom: 4, fontSize: 13, fontWeight: 500, color: '#595959' }}>Month</div>
                <Select
                  value={selectedMonth}
                  onChange={setSelectedMonth}
                  style={{ width: '100%' }}
                  placeholder="Select Month"
                  allowClear
                >
                  {MONTHS.map((month, index) => (
                    <Select.Option key={index} value={index}>
                      {month}
                    </Select.Option>
                  ))}
                </Select>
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
                  onChange={setSelectedYear}
                  style={{ width: '100%' }}
                  placeholder="Select Year"
                >
                  {[...Array(5)].map((_, i) => {
                    const year = dayjs().year() - 1 + i;
                    return (
                      <Select.Option key={year} value={year}>
                        {year}
                      </Select.Option>
                    );
                  })}
                </Select>
              </div>

              <div style={{ width: 150, flex: '0 0 auto' }}>
                <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Month</div>
                <Select
                  value={selectedMonth}
                  onChange={setSelectedMonth}
                  style={{ width: '100%' }}
                  placeholder="Select Month"
                  allowClear
                >
                  {MONTHS.map((month, index) => (
                    <Select.Option key={index} value={index}>
                      {month}
                    </Select.Option>
                  ))}
                </Select>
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
          <Card>
            <Calendar
              headerRender={({ type, onTypeChange }) => (
                <div style={{ padding: '16px', display: 'flex', justifyContent: 'flex-end' }}>
                  <Space>
                    <div className="ant-picker-calendar-mode-switch">
                      <Radio.Group
                        size="small"
                        onChange={(e) => onTypeChange(e.target.value)}
                        value={type}
                      >
                        <Radio.Button value="month">Month</Radio.Button>
                        <Radio.Button value="year">Year</Radio.Button>
                      </Radio.Group>
                    </div>
                  </Space>
                </div>
              )}
              value={
                selectedYear 
                  ? dayjs().year(selectedYear).month(selectedMonth ?? dayjs().month()) 
                  : undefined
              }
              cellRender={dateCellRender}
              onSelect={(date) => {
                const dateStr = date.format("YYYY-MM-DD");
                const holiday = filteredHolidays.find((h) => h.holidayDate === dateStr);
                if (holiday) {
                  setSelected(holiday);
                  setModalMode("edit");
                  setModalOpen(true);
                }
              }}
            />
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

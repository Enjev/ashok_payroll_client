import React, { useState } from "react";
import {
  Card, Table, Button, DatePicker, Row, Col, Typography, Space, Flex, Breadcrumb,
  Alert, Tag, Tooltip, Select, Segmented, Drawer, Descriptions, Grid,
} from "antd";
import {
  ArrowLeftOutlined, HomeOutlined, FilePdfOutlined, FileExcelOutlined,
  SearchOutlined, EyeOutlined,
} from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import toastService from "../../../utils/toastService";
import dayjs from "dayjs";
import { payrollCalculationService } from "../../../services/api.services";
import { downloadBlobResponse } from "../../../utils/downloadBlobResponse";

const { Title, Text } = Typography;
const { RangePicker } = DatePicker;
const { useBreakpoint } = Grid;

/**
 * ═══════════════════════════════════════════════════════════════════════════════════════════════
 *  ATTENDANCE REGISTER — every employee, every day, with punch times
 * ═══════════════════════════════════════════════════════════════════════════════════════════════
 *
 * The muster roll. For each day in the selected period it shows what the day WAS (present, absent,
 * week off, national holiday, leave, on duty) plus the first IN and last OUT punch of that day.
 *
 * WHY 28 / 29 / 30 / 31-DAY MONTHS ALL JUST WORK
 * ----------------------------------------------
 * The server returns `days` — the explicit list of calendar dates in the range — and every
 * employee's `cells` array is exactly the same length and order, including days with no record at
 * all. So the column count is derived from the data, never from month arithmetic. February 2028
 * renders 29 columns because the range genuinely holds 29 dates. There is no special case, which
 * means there is no special case to get wrong.
 *
 * "NO RECORD" IS NOT "ABSENT"
 * ---------------------------
 * A day with no attendance row is shown as "-", visually distinct from "A". An employee whose day
 * was never processed has not been judged absent, and collapsing the two would quietly turn an
 * unprocessed day into an unpaid one on a report people act on. This distinction is the single most
 * important thing on this screen.
 *
 * SCREEN VS PDF
 * -------------
 * On screen the grid runs wide (employees down, days across) and scrolls horizontally, which is
 * free here. The PDF now reproduces the company's paper muster: the same wide grid, one row per
 * employee, all employees continuous, on A4 landscape — it carries only a short code per day
 * (no punch times), which is what makes ~31 day-columns fit in 277mm. The CSV remains the long
 * form, one row per employee per day with the times, for pivoting.
 */

/** Colour per day code. Kept muted: this is a document, not a dashboard. */
const CODE_COLOR: Record<string, string> = {
  P: "green",
  HD: "gold",
  A: "red",
  WO: "default",
  NH: "blue",
  HW: "purple",
  L: "orange",
  OD: "cyan",
  // An anomaly BLOCKS salary until corrected, so it is coloured as an action item rather than as
  // another flavour of absence.
  AN: "volcano",
  "-": "default",
};

const AttendanceRegisterReport: React.FC = () => {
  const navigate = useNavigate();
  const screens = useBreakpoint();
  const isMobile = !screens.md;

  /** Defaults to the current month, which is what this report is asked for most of the time. */
  const [range, setRange] = useState<any>([dayjs().startOf("month"), dayjs().endOf("month")]);
  const [mode, setMode] = useState<string>("ALL");
  const [empNoInput, setEmpNoInput] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState<string | null>(null);
  const [data, setData] = useState<any>(null);
  const [searched, setSearched] = useState(false);
  const [detail, setDetail] = useState<any>(null);
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 25,
    total: 0,
  });

  /**
   * Collapse the two export buttons to icon-only when the Employee No(s) field is on screen.
   * With it present the button column is too narrow for three labelled buttons and the row wraps.
   */
  const compactExports = mode === "SELECTED";

  const from = () => (range?.[0] ? range[0].format("YYYY-MM-DD") : "");
  const to = () => (range?.[1] ? range[1].format("YYYY-MM-DD") : "");

  /** Comma/space separated employee numbers, or undefined for "everyone". */
  const empNos = (): string[] | undefined => {
    if (mode === "ALL") return undefined;
    const list = empNoInput.split(/[,\s]+/).map((s) => s.trim()).filter(Boolean);
    return list.length ? list : undefined;
  };

  const validate = (): boolean => {
    if (!from() || !to()) {
      toastService.error("Choose a date range first.");
      return false;
    }
    if (mode === "SELECTED" && !empNos()) {
      toastService.error("Enter at least one employee number, or switch to All Employees.");
      return false;
    }
    return true;
  };

  const load = async (page?: number, pageSize?: number) => {
    if (!validate()) return;
    const pageNum = typeof page === "number" ? page : pagination.current;
    const sizeNum = typeof pageSize === "number" ? pageSize : pagination.pageSize;
    setLoading(true);
    try {
      const res = await payrollCalculationService.getAttendanceRegister(from(), to(), empNos());
      const resData = res?.data ?? res;
      setData(resData);
      setPagination(prev => ({
        current: pageNum,
        pageSize: sizeNum,
        total: resData?.employees?.length ?? 0,
      }));
      setSearched(true);
    } catch (err: any) {
      toastService.error(typeof err === "string" ? err : "Failed to load the attendance register");
      setData(null);
      setSearched(true);
    } finally {
      setLoading(false);
    }
  };

  const download = async (format: "pdf" | "csv") => {
    if (!validate()) return;
    setDownloading(format);
    try {
      const response = await payrollCalculationService.downloadAttendanceRegister(
        from(), to(), empNos(), format,
      );
      const who = empNos()?.length === 1 ? empNos()![0] : "All";
      downloadBlobResponse(response, `Attendance-Register_${who}_${from()}_to_${to()}.${format}`);
      toastService.success(`Attendance register downloaded (${format.toUpperCase()})`);
    } catch (err: any) {
      toastService.error(typeof err === "string" ? err : `Failed to download the ${format.toUpperCase()}`);
    } finally {
      setDownloading(null);
    }
  };

  /**
   * The wide grid. Day columns are generated from the server's own day list, so the header, every
   * row's cells and the export all stay in lockstep by construction.
   */
  const columns = React.useMemo(() => {
    if (!data?.days?.length) return [];

    const cols: any[] = [
      {
        title: "Employee",
        fixed: "left" as const,
        width: 190,
        render: (r: any) => (
          <div>
            <Text strong>{r.empName || r.empNo}</Text>
            <br />
            <Text type="secondary" style={{ fontSize: 12 }}>
              {r.empNo}{r.department ? ` · ${r.department}` : ""}
            </Text>
          </div>
        ),
      },
    ];

    data.days.forEach((d: string, i: number) => {
      const label = data.dayLabels?.[i] ?? String(i + 1);
      const dow = data.dayOfWeek?.[i] ?? "";
      cols.push({
        title: (
          <div style={{ textAlign: "center", lineHeight: 1.2 }}>
            <div style={{ fontWeight: 600 }}>{label}</div>
            <div style={{ fontSize: 10, color: "#8c8c8c" }}>{dow}</div>
          </div>
        ),
        width: 74,
        align: "center" as const,
        render: (r: any) => {
          const c = r.cells?.[i];
          if (!c) return "-";
          const times = c.inTime || c.outTime
            ? `${c.inTime || "--:--"} → ${c.outTime || "--:--"}`
            : "no punches recorded";
          return (
            <Tooltip
              title={
                <div>
                  <div>{dayjs(c.date).format("ddd, DD MMM YYYY")}</div>
                  <div>{data.legend?.[c.code] || c.code}</div>
                  <div>{times}</div>
                  {c.workHours ? <div>{c.workHours} hrs</div> : null}
                </div>
              }
            >
              <div style={{ lineHeight: 1.25 }}>
                <Tag
                  color={CODE_COLOR[c.code] || "default"}
                  style={{ margin: 0, fontSize: 10, padding: "0 4px" }}
                >
                  {c.code}
                </Tag>
                {(c.inTime || c.outTime) && (
                  <div style={{ fontSize: 9, color: "#595959", marginTop: 2 }}>
                    {c.inTime || "--:--"}
                    <br />
                    {c.outTime || "--:--"}
                  </div>
                )}
              </div>
            </Tooltip>
          );
        },
      });
    });

    cols.push(
      {
        title: <Tooltip title="Days service was actually rendered: Present + (Half days x 0.5) + Holiday worked + On duty. NOT a pay figure — whether week offs, holidays and leave are paid depends on the employee's salary type, which attendance data does not know. Check the payslip for what was paid.">
          <span>Attended</span>
        </Tooltip>,
        fixed: "right" as const,
        width: 90,
        align: "center" as const,
        render: (r: any) => <Text strong>{r.attendedDays}</Text>,
      },
      {
        title: "Action",
        fixed: "right" as const,
        width: 70,
        align: "center" as const,
        render: (r: any) => (
          <Tooltip title="View Details">
            <Button
              type="text"
              icon={<EyeOutlined style={{ color: "#1890ff", fontSize: 16 }} />}
              onClick={() => setDetail(r)}
            />
          </Tooltip>
        ),
      },
    );
    return cols;
  }, [data]);

  /**
   * Numeric scroll width, for the same reason as on the Salary Abstract screen: antd mispositions
   * `fixed` columns when scroll.x is "max-content", letting the right-fixed columns paint over the
   * last day columns. Here the width also grows with the number of days, so it must be computed.
   */
  const scrollX = React.useMemo(
    () => columns.reduce((sum: number, c: any) => sum + (Number(c.width) || 74), 0),
    [columns],
  );

  const noDataCount = data?.employeesWithNoData?.length || 0;

  return (
    <div style={{ padding: isMobile ? 16 : 24 }}>
      <Row gutter={[16, 16]} align="middle" style={{ marginBottom: 24 }}>
        <Col span={24}>
          {isMobile ? (
            <Flex vertical gap="middle">
              <Flex justify="space-between" align="center">
                <span
                  onClick={() => navigate(-1)}
                  style={{ cursor: "pointer", color: "black", display: "flex", alignItems: "center", gap: "8px", fontSize: "16px", fontWeight: 500 }}
                >
                  <ArrowLeftOutlined /> Back
                </span>
              </Flex>
              <div>
                                <Title level={3} style={{ margin: 0 }}>
                  Attendance Register
                </Title>
                <Breadcrumb
                  style={{ marginTop: 4 }}
                  items={[
                    { title: <HomeOutlined />, onClick: () => navigate("/") },
                    { title: "Attendance", onClick: () => navigate("/attendance") },
                    { title: "Register" },
                  ]}
                />
              </div>
            </Flex>
          ) : (
            <Flex justify="space-between" align="center" wrap="wrap" gap="middle">
              <Flex align="center" gap="large">
                <span
                  onClick={() => navigate(-1)}
                  style={{ cursor: "pointer", color: "black", display: "flex", alignItems: "center", gap: "8px", fontSize: "16px", fontWeight: 500 }}
                >
                  <ArrowLeftOutlined /> Back
                </span>
                <div>
                  <Title level={2} style={{ margin: 0 }}>
                    Attendance Register
                  </Title>
                  <Breadcrumb
                    style={{ marginTop: 4 }}
                    items={[
                      { title: <HomeOutlined />, onClick: () => navigate("/") },
                      { title: "Attendance", onClick: () => navigate("/attendance") },
                      { title: "Register" },
                    ]}
                  />
                </div>
              </Flex>
            </Flex>
          )}
        </Col>
      </Row>

      <Card style={{ marginBottom: 16 }}>
        <Row gutter={[16, 16]} align="bottom">
          <Col xs={24} md={8}>
            <Text type="secondary">Period</Text>
            <RangePicker
              value={range}
              onChange={setRange}
              style={{ width: "100%" }}
              format="DD-MM-YYYY"
              allowClear={false}
              // Month shortcuts, since a whole month is what this is asked for nearly every time.
              presets={[
                { label: "This month", value: [dayjs().startOf("month"), dayjs().endOf("month")] },
                { label: "Last month", value: [dayjs().subtract(1, "month").startOf("month"), dayjs().subtract(1, "month").endOf("month")] },
                { label: "This year", value: [dayjs().startOf("year"), dayjs().endOf("year")] },
              ]}
            />
          </Col>
          <Col xs={24} md={6}>
            <Text type="secondary">Scope</Text>
            <br />
            <Segmented
              value={mode}
              onChange={(v) => setMode(String(v))}
              options={[
                { label: "All Employees", value: "ALL" },
                { label: "Selected", value: "SELECTED" },
              ]}
            />
          </Col>
          {mode === "SELECTED" && (
            <Col xs={24} md={4}>
              <Text type="secondary">Employee No(s)</Text>
              <Select
                mode="tags"
                value={empNoInput ? empNoInput.split(/[,\s]+/).filter(Boolean) : []}
                onChange={(v: string[]) => setEmpNoInput(v.join(","))}
                placeholder="e.g. 10063"
                style={{ width: "100%" }}
                tokenSeparators={[",", " "]}
                open={false}
              />
            </Col>
          )}
          <Col xs={24} md={mode === "SELECTED" ? 6 : 10}>
            {/* Choosing "Selected" adds the Employee No(s) field, which takes width away from this
                column and made the three labelled buttons wrap — "Excel (CSV)" dropped onto its own
                line under Generate/PDF.

                The two EXPORT buttons collapse to icon-only in that mode, while Generate keeps its
                label. That split is deliberate: Generate is the primary action and the one a
                first-time user has to find, whereas a PDF and a spreadsheet icon are conventional
                enough to stand alone. Both keep a Tooltip and an aria-label, so nothing is lost to
                a screen reader or to anyone unsure what the icon means.

                On xs the columns each take the full width, so there is no squeeze and the labels
                stay — hence keying off `mode` rather than the breakpoint. */}
            <Space wrap>
              <Button
                type="primary"
                icon={<SearchOutlined />}
                loading={loading}
                onClick={() => {
                  setPagination(prev => ({ ...prev, current: 1 }));
                  load(1, pagination.pageSize);
                }}
              >
                Generate
              </Button>
              <Tooltip title="Download as PDF — the paper muster grid, one row per employee">
                <Button
                  icon={<FilePdfOutlined />}
                  loading={downloading === "pdf"}
                  onClick={() => download("pdf")}
                  aria-label="Download the attendance register as PDF"
                >
                  {compactExports ? null : "PDF"}
                </Button>
              </Tooltip>
              <Tooltip title="Download as CSV for Excel — one row per employee per day">
                <Button
                  icon={<FileExcelOutlined />}
                  loading={downloading === "csv"}
                  onClick={() => download("csv")}
                  aria-label="Download the attendance register as CSV for Excel"
                >
                  {compactExports ? null : "Excel (CSV)"}
                </Button>
              </Tooltip>
            </Space>
          </Col>
        </Row>
        <Text type="secondary" style={{ fontSize: 12, display: "block", marginTop: 12 }}>
          The PDF prints the paper muster grid — one row per employee, days running across — which
          is the form for signing and filing. The CSV is one row per employee per day, ready to pivot.
        </Text>
      </Card>

      {/* Surfaced, not buried: an employee with no rows has NOT been judged absent, and someone
          running this report needs to notice the difference. */}
      {noDataCount > 0 && (
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 16 }}
          message={`${noDataCount} employee(s) have no attendance records in this period`}
          description={
            <>
              Their days show as “-”, which means the day was never processed by the attendance
              engine — <Text strong>not</Text> that the employee was absent. Absent days show as “A”.
              {noDataCount <= 25 && (
                <div style={{ marginTop: 6 }}>
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    {data.employeesWithNoData.join(", ")}
                  </Text>
                </div>
              )}
            </>
          }
        />
      )}

      <Card
        title={data ? `${data.companyName || "Attendance Register"} — ${data.periodLabel}` : "Attendance Register"}
        extra={
          data ? (
            <Space size={4} wrap>
              {Object.entries(data.legend || {}).map(([code, meaning]) => (
                <Tooltip key={code} title={String(meaning)}>
                  <Tag color={CODE_COLOR[code] || "default"} style={{ marginInlineEnd: 2 }}>{code}</Tag>
                </Tooltip>
              ))}
            </Space>
          ) : null
        }
      >
        <Table
          rowKey="empNo"
          loading={loading}
          columns={columns}
          dataSource={data?.employees || []}
          scroll={{ x: scrollX }}
          size="small"
          pagination={{
            current: pagination.current,
            pageSize: pagination.pageSize,
            total: data?.employees?.length ?? pagination.total,
            showSizeChanger: true,
            pageSizeOptions: ["10", "25", "50", "100"],
            showTotal: (total, range) => `${range[0]}-${range[1]} of ${total} employees`,
            onChange: (page, pageSize) => {
              setPagination(prev => ({ ...prev, current: page, pageSize }));
              load(page, pageSize);
            },
            onShowSizeChange: (_current, size) => {
              setPagination(prev => ({ ...prev, current: 1, pageSize: size }));
              load(1, size);
            },
          }}
          locale={{
            emptyText: searched
              ? "No attendance records for this period."
              : "Choose a period and press Generate.",
          }}
        />
      </Card>

      {/* Per-employee day list — the same shape the PDF prints, for checking one person quickly. */}
      <Drawer
        title={detail ? `${detail.empName || detail.empNo} · ${detail.empNo}` : ""}
        width={720}
        open={!!detail}
        onClose={() => setDetail(null)}
      >
        {detail && (
          <>
            <Descriptions bordered size="small" column={2} style={{ marginBottom: 16 }}>
              <Descriptions.Item label="Department">{detail.department || "-"}</Descriptions.Item>
              <Descriptions.Item label="Designation">{detail.designation || "-"}</Descriptions.Item>
              <Descriptions.Item label="Present">{detail.presentDays}</Descriptions.Item>
              <Descriptions.Item label="Half day">{detail.halfDays}</Descriptions.Item>
              <Descriptions.Item label="Absent">{detail.absentDays}</Descriptions.Item>
              <Descriptions.Item label="Week off">{detail.weekOffDays}</Descriptions.Item>
              <Descriptions.Item label="Holiday">{detail.holidayDays}</Descriptions.Item>
              <Descriptions.Item label="Holiday worked">{detail.holidayWorkedDays}</Descriptions.Item>
              <Descriptions.Item label="Leave">{detail.leaveDays}</Descriptions.Item>
              <Descriptions.Item label="On duty">{detail.onDutyDays}</Descriptions.Item>
              <Descriptions.Item label="Anomaly">
                <Text type={Number(detail.anomalyDays) > 0 ? "danger" : undefined}>
                  {detail.anomalyDays}
                </Text>
              </Descriptions.Item>
              <Descriptions.Item label="No record">{detail.noRecordDays}</Descriptions.Item>
              <Descriptions.Item label="Work hours">{detail.totalWorkHours}</Descriptions.Item>
              <Descriptions.Item label="Attended days">
                <Text strong>{detail.attendedDays}</Text>
              </Descriptions.Item>
            </Descriptions>

            <Table
              rowKey={(c: any) => c.date}
              size="small"
              pagination={false}
              dataSource={detail.cells || []}
              columns={[
                { title: "Date", render: (c: any) => dayjs(c.date).format("DD-MM-YYYY"), width: 110 },
                { title: "Day", render: (c: any) => dayjs(c.date).format("ddd"), width: 70 },
                {
                  title: "Status",
                  width: 80,
                  render: (c: any) => <Tag color={CODE_COLOR[c.code] || "default"}>{c.code}</Tag>,
                },
                { title: "In (first)", dataIndex: "inTime", width: 90 },
                { title: "Out (last)", dataIndex: "outTime", width: 90 },
                { title: "Hours", dataIndex: "workHours", width: 70, align: "right" },
                {
                  title: "Remark",
                  render: (c: any) => (
                    <Text type={c.noRecord ? "secondary" : undefined}>
                      {data?.legend?.[c.code] || c.code}
                    </Text>
                  ),
                },
              ]}
            />
          </>
        )}
      </Drawer>
    </div>
  );
};

export default AttendanceRegisterReport;

import React, { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Alert, Breadcrumb, Card, Col, DatePicker, Descriptions, Empty, Flex, Input, Row, Space, Spin, Table, Tag, Typography } from "antd";
import { HomeOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import { EmployeeMonthView, employeeMonthService } from "../../../../services/employeeMonth.service";

const { Title, Text } = Typography;

const money = (v?: number | null) =>
  v == null ? "-" : `₹ ${Number(v).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

type Tone = "green" | "gold" | "default" | "red";

/** The one-line state of each part of the month, so the gaps are visible before reading anything. */
const stages = (d: EmployeeMonthView): { label: string; state: string; tone: Tone }[] => {
  const a = d.attendance;
  const paid = d.payments.some((p) => p.status === "PAID");
  return [
    { label: "Attendance", state: !a ? "No summary" : a.status === "FINALIZED" ? "Finalized" : a.stale ? "Out of date" : "Draft",
      tone: !a ? "default" : a.status === "FINALIZED" ? "green" : "gold" },
    { label: "Overtime pay", state: !d.overtimePay ? "None" : d.overtimePay.saved ? "Saved" : "Not saved",
      tone: !d.overtimePay ? "default" : d.overtimePay.saved ? "green" : "gold" },
    { label: "Allowances & deductions", state: d.allowancesDeductions.length ? `${d.allowancesDeductions.length} line(s)` : "None",
      tone: d.allowancesDeductions.length ? "green" : "default" },
    { label: "EL", state: d.elGrant ? d.elGrant.status.toLowerCase() : "No grant", tone: d.elGrant ? "green" : "default" },
    { label: "Payroll", state: d.payrollRun ? d.payrollRun.runStatus.toLowerCase() : "Not run",
      tone: !d.payrollRun ? "default" : d.payrollRun.runStatus === "PUBLISHED" ? "green" : "gold" },
    { label: "Payslip", state: d.payslip ? d.payslip.status.toLowerCase() : "None", tone: d.payslip?.status === "PUBLISHED" ? "green" : "default" },
    { label: "Paid", state: paid ? "Yes" : "Not yet", tone: paid ? "green" : "default" },
  ];
};

const Section: React.FC<{ title: string; to: string; linkText?: string; children: React.ReactNode }> = ({ title, to, linkText, children }) => (
  <Card size="small" title={title} extra={<Link to={to}>{linkText || "Open page"}</Link>} style={{ marginBottom: 16 }}>
    {children}
  </Card>
);

const EmployeeMonthPage: React.FC = () => {
  const [params, setParams] = useSearchParams();
  const emp = params.get("emp") || "";
  const month = params.get("month") || dayjs().subtract(1, "month").format("YYYY-MM");
  const [typed, setTyped] = useState(emp);
  const [data, setData] = useState<EmployeeMonthView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (!emp) { setData(null); return; }
    setLoading(true); setError(null);
    try { setData(await employeeMonthService.get(emp, month)); }
    catch (e: any) { setData(null); setError(String(e)); }
    finally { setLoading(false); }
  }, [emp, month]);

  useEffect(() => { load(); }, [load]);

  const update = (next: { emp?: string; month?: string }) => {
    const p = new URLSearchParams(params);
    if (next.emp !== undefined) p.set("emp", next.emp);
    if (next.month !== undefined) p.set("month", next.month);
    setParams(p);
  };

  return (
    <div style={{ padding: 16 }}>
      <Breadcrumb style={{ marginBottom: 12 }} items={[{ title: <Link to="/"><HomeOutlined /></Link> }, { title: "Salary" }, { title: "Employee month" }]} />
      <Flex justify="space-between" align="center" wrap="wrap" gap={12} style={{ marginBottom: 16 }}>
        <Title level={3} style={{ margin: 0 }}>Employee month</Title>
        <Space wrap>
          <Input.Search allowClear placeholder="Employee number" style={{ width: 220 }} value={typed}
            onChange={(e) => setTyped(e.target.value)} onSearch={(v) => update({ emp: v.trim() })} enterButton="Show" />
          <DatePicker picker="month" allowClear={false} value={dayjs(month + "-01")}
            onChange={(d) => d && update({ month: d.format("YYYY-MM") })} />
        </Space>
      </Flex>

      {!emp && <Empty description="Enter an employee number to see their whole month: attendance, overtime, pay, payslip, bonus and payments." />}
      {error && <Alert type="error" showIcon message={error} />}
      {loading && <div style={{ padding: 48, textAlign: "center" }}><Spin /></div>}

      {data && !loading && (
        <>
          <Card size="small" style={{ marginBottom: 16 }}>
            <Flex justify="space-between" wrap="wrap" gap={8}>
              <div>
                <Title level={4} style={{ margin: 0 }}>{data.employee.empName} <Text type="secondary">({data.employee.empNo})</Text></Title>
                <Text type="secondary">{data.employee.salaryCategory || "-"} - {data.payMonth}{data.employee.status !== "ACTIVE" ? ` - ${data.employee.status}` : ""}</Text>
              </div>
              <Space wrap size={[4, 8]}>
                {stages(data).map((s) => <Tag key={s.label} color={s.tone === "default" ? undefined : s.tone}>{s.label}: {s.state}</Tag>)}
              </Space>
            </Flex>
          </Card>

          <Row gutter={16}>
            <Col xs={24} lg={12}>
              <Section title="Attendance" to="/attendance/monthly-summary">
                {data.attendance ? (
                  <Descriptions size="small" column={2}>
                    <Descriptions.Item label="Status"><Tag color={data.attendance.status === "FINALIZED" ? "green" : "gold"}>{data.attendance.status}</Tag>{data.attendance.stale && <Tag color="orange">Out of date</Tag>}</Descriptions.Item>
                    <Descriptions.Item label="Working days">{data.attendance.workingDays ?? "-"}</Descriptions.Item>
                    <Descriptions.Item label="Present">{data.attendance.presentDays ?? "-"}</Descriptions.Item>
                    <Descriptions.Item label="Absent">{data.attendance.absentDays ?? "-"}</Descriptions.Item>
                    <Descriptions.Item label="Leave">{data.attendance.leaveDays ?? "-"}</Descriptions.Item>
                    <Descriptions.Item label="Loss of pay">{data.attendance.lopDays ?? "-"}</Descriptions.Item>
                    {data.attendance.finalizedBy && <Descriptions.Item label="Finalized by" span={2}>{data.attendance.finalizedBy}</Descriptions.Item>}
                  </Descriptions>
                ) : <Text type="secondary">No monthly summary yet. Sync attendance first.</Text>}
              </Section>

              <Section title="Overtime" to="/overtime/payment">
                {data.overtimeRequests.length === 0 && !data.overtimePay ? <Text type="secondary">No overtime this month.</Text> : (
                  <>
                    {data.overtimeRequests.length > 0 && (
                      <Table size="small" pagination={false} rowKey="id" dataSource={data.overtimeRequests} style={{ marginBottom: 8 }}
                        columns={[
                          { title: "Date", dataIndex: "date" },
                          { title: "Minutes", dataIndex: "minutes" },
                          { title: "Request", dataIndex: "status", render: (s: string) => <Tag color={s === "APPROVED" ? "green" : s === "PENDING" ? "gold" : "default"}>{s}</Tag> },
                        ]} />
                    )}
                    {data.overtimePay && (
                      <Text>Pay: <b>{money(data.overtimePay.amount)}</b> for {data.overtimePay.hours} h - {data.overtimePay.saved ? "saved" : "not saved yet"}</Text>
                    )}
                  </>
                )}
              </Section>

              <Section title="Allowances and deductions" to="/salary/allowance-deduction">
                {data.allowancesDeductions.length === 0 ? <Text type="secondary">None saved for this month.</Text> : (
                  <Table size="small" pagination={false} rowKey={(r) => r.name + r.type} dataSource={data.allowancesDeductions}
                    columns={[
                      { title: "Item", dataIndex: "name" },
                      { title: "Type", dataIndex: "type", render: (t: string) => <Tag color={t === "INCENTIVE" ? "green" : "red"}>{t}</Tag> },
                      { title: "Amount", dataIndex: "amount", align: "right" as const, render: (v: number) => money(v) },
                    ]} />
                )}
              </Section>

              <Section title="Earned leave" to="/leave/earned-leave">
                {data.elGrant ? (
                  <Text>{data.elGrant.days} day(s) - <b>{money(data.elGrant.amount)}</b> - {data.elGrant.paymentMode === "SEPARATE" ? "paid separately" : "on the payslip"} - <Tag>{data.elGrant.status}</Tag></Text>
                ) : <Text type="secondary">No EL grant this month.</Text>}
              </Section>
            </Col>

            <Col xs={24} lg={12}>
              <Section title="Payroll" to="/salary/payroll-runs" linkText="Payroll history">
                {data.payrollRun ? (
                  <>
                    <Descriptions size="small" column={2} style={{ marginBottom: 8 }}>
                      <Descriptions.Item label="Run">#{data.payrollRun.runId} <Tag color={data.payrollRun.runStatus === "PUBLISHED" ? "green" : "gold"}>{data.payrollRun.runStatus}</Tag></Descriptions.Item>
                      <Descriptions.Item label="Paid days">{data.payrollRun.paidDays}</Descriptions.Item>
                      <Descriptions.Item label="Gross">{money(data.payrollRun.gross)}</Descriptions.Item>
                      <Descriptions.Item label="Deductions">{money(data.payrollRun.deductions)}</Descriptions.Item>
                      <Descriptions.Item label="Net pay" span={2}><b>{money(data.payrollRun.netPay)}</b></Descriptions.Item>
                    </Descriptions>
                    <Table size="small" pagination={false} rowKey={(r, i) => `${r.name}-${i}`} dataSource={data.payrollRun.lines}
                      columns={[
                        { title: "Line", dataIndex: "name" },
                        { title: "Type", dataIndex: "type", render: (t: string) => <Tag color={t === "EARNING" ? "green" : "red"}>{t}</Tag> },
                        { title: "Amount", dataIndex: "amount", align: "right" as const, render: (v: number) => money(v) },
                      ]} />
                  </>
                ) : <Text type="secondary">Payroll has not been run for this month. Discarded and reverted runs are not shown.</Text>}
              </Section>

              <Section title="Payslip" to="/salary/payslips">
                {data.payslip ? <Text>{data.payslip.status.toLowerCase()} - net <b>{money(data.payslip.netPay)}</b></Text>
                  : <Text type="secondary">No payslip yet.</Text>}
              </Section>

              <Section title={`Bonus (${data.payMonth.slice(0, 4)})`} to="/salary/bonus">
                {data.bonus ? (
                  <Descriptions size="small" column={2}>
                    <Descriptions.Item label="Bonus">{money(data.bonus.bonusAmount)}</Descriptions.Item>
                    <Descriptions.Item label="Ex-gratia">{money(data.bonus.exGratiaAmount)}</Descriptions.Item>
                    <Descriptions.Item label="Status"><Tag>{data.bonus.status}</Tag>{data.bonus.markedPaid && <Tag color="green">Payout marked</Tag>}</Descriptions.Item>
                  </Descriptions>
                ) : <Text type="secondary">No bonus calculated for this year.</Text>}
              </Section>

              <Section title="Payments made" to="/salary/payment-distribution">
                {data.payments.length === 0 ? <Text type="secondary">Nothing paid yet for this month.</Text> : (
                  <Table size="small" pagination={false} rowKey={(r, i) => `${r.type}-${r.period}-${i}`} dataSource={data.payments}
                    columns={[
                      { title: "Type", dataIndex: "type" },
                      { title: "Period", dataIndex: "period" },
                      { title: "Paid on", dataIndex: "paidDate", render: (v: string) => v || "-" },
                      { title: "Amount", dataIndex: "amount", align: "right" as const, render: (v: number) => money(v) },
                      { title: "Status", dataIndex: "status", render: (s: string) => <Tag color={s === "PAID" ? "green" : "gold"}>{s}</Tag> },
                    ]} />
                )}
              </Section>
            </Col>
          </Row>
        </>
      )}
    </div>
  );
};

export default EmployeeMonthPage;

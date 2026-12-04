import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert, Breadcrumb, Button, Card, DatePicker, Flex, InputNumber, Select, Space, Switch, Table, Tabs, Tag, Typography,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import { ArrowLeftOutlined, CheckCircleOutlined, FileExcelOutlined, FilePdfOutlined, HomeOutlined, ReloadOutlined } from "@ant-design/icons";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import dayjs, { Dayjs } from "dayjs";
import { superAdmin } from "../../../services/api.services";
import {
  BankRow, CashRow, DocumentFilters, DocumentIssue, DocumentKey, EsiRow, PayrollDocuments as Documents,
  payrollDocumentsService, PfRow,
} from "../../../services/payrollDocuments.service";
import toastService from "../../../utils/toastService";
import { usePermissions } from "../../../hooks/usePermission";
import { usePageTitle } from "../../../hooks/usePageTitle";
import { downloadBlobResponse } from "../../../utils/downloadBlobResponse";
import { formatMoney } from "../../../utils/formatMoney";
import MarkPaidModal, { unpaid } from "./MarkPaidModal";
import PaidPayments from "./PaidPayments";

const { Title, Text } = Typography;

interface DocumentLine {
  key: DocumentKey;
  name: string;
  summary: string;
  count: number;
  excel: boolean;
}

const bankColumns = (neft: boolean): ColumnsType<BankRow> => [
  { title: "S.No", dataIndex: "serialNo", width: 70 },
  { title: "E.No", dataIndex: "empNo", width: 90 },
  {
    title: "Receiver", dataIndex: "receiver",
    render: (v: string, r) => (
      <Space size={4}>{v}{r.draft && <Tag color="orange">Draft</Tag>}{r.paid && <Tag color="green">Paid</Tag>}</Space>
    ),
  },
  { title: "Account number", dataIndex: "accountNumber" },
  { title: "Payment", dataIndex: "payment", align: "right", render: (v: number) => formatMoney(v) },
  ...(neft ? [{ title: "IFSC", dataIndex: "ifscCode" }] : []),
  { title: "Bank", dataIndex: "bankName" },
];

const cashColumns: ColumnsType<CashRow> = [
  { title: "S.No", dataIndex: "serialNo", width: 70 },
  { title: "E.No", dataIndex: "empNo", width: 90 },
  {
    title: "Name", dataIndex: "empName",
    render: (v: string, r) => (
      <Space size={4}>
        <Link to={`/employee/view/${r.empNo}`}>{v}</Link>
        {r.draft && <Tag color="orange">Draft</Tag>}{r.paid && <Tag color="green">Paid</Tag>}
      </Space>
    ),
  },
  { title: "Amount", dataIndex: "amount", align: "right", render: (v: number) => formatMoney(v) },
  { title: "Why cash", dataIndex: "reason" },
];

const esiColumns: ColumnsType<EsiRow> = [
  { title: "S.No", dataIndex: "serialNo", width: 70 },
  { title: "ESI number", dataIndex: "esiNo" },
  { title: "Insured person", dataIndex: "insuredPerson" },
  { title: "Paid days", dataIndex: "paidDays", align: "right" },
  { title: "Total wages", dataIndex: "totalWages", align: "right", render: (v: number) => formatMoney(v) },
  { title: "Reason", dataIndex: "reason", align: "center" },
  { title: "Last working day", dataIndex: "lastWorkingDay" },
];

const pfColumns: ColumnsType<PfRow> = [
  { title: "UAN", dataIndex: "uan" },
  { title: "Member name", dataIndex: "memberName" },
  { title: "Gross wages", dataIndex: "grossWages", align: "right", render: (v: number) => formatMoney(v) },
  { title: "PF wages", dataIndex: "epfWages", align: "right", render: (v: number) => formatMoney(v) },
  { title: "Pension wages", dataIndex: "epsWages", align: "right", render: (v: number) => formatMoney(v) },
  { title: "Employee", dataIndex: "employeeContribution", align: "right", render: (v: number) => formatMoney(v) },
  { title: "Pension", dataIndex: "epsContribution", align: "right", render: (v: number) => formatMoney(v) },
  { title: "Employer", dataIndex: "epfDifference", align: "right", render: (v: number) => formatMoney(v) },
  { title: "NCP days", dataIndex: "ncpDays", align: "right" },
];

/** One row per employee: someone with neither a UAN nor an ESI number is one thing to fix, not two. */
interface CheckRow {
  id: string;
  empNo?: string | null;
  empName?: string | null;
  netPay?: number | null;
  pf?: number | null;
  esi?: number | null;
  types: string[];
  messages: string[];
}

const checkRows = (issues: DocumentIssue[]): CheckRow[] => {
  const rows = new Map<string, CheckRow>();
  issues.forEach((issue, index) => {
    // Issues about the month as a whole have no employee and stay on their own rows.
    const id = issue.empNo || `month-${index}`;
    const row = rows.get(id)
      || { id, empNo: issue.empNo, empName: issue.empName, types: [], messages: [] };
    if (issue.type === "NOTHING_TO_PAY") row.netPay = issue.amount;
    if (issue.type === "NO_UAN" || issue.type === "NO_PF_WAGES") row.pf = issue.amount;
    if (issue.type === "NO_ESI_NO") row.esi = issue.amount;
    row.types.push(issue.type);
    row.messages.push(issue.message);
    rows.set(id, row);
  });
  return Array.from(rows.values());
};

const checkText = (row: CheckRow): string => {
  const both = row.types.includes("NO_UAN") && row.types.includes("NO_ESI_NO");
  const rest = row.messages.filter((_, i) => !both || !["NO_UAN", "NO_ESI_NO"].includes(row.types[i]));
  return [...(both ? ["No UAN and no ESI number, so not in the PF or ESI upload files"] : []), ...rest].join("; ");
};

const amount = (v?: number | null) => (v == null ? "-" : formatMoney(v));

const checkColumns: ColumnsType<CheckRow> = [
  { title: "E.No", dataIndex: "empNo", width: 90, render: (v) => v || "-" },
  {
    title: "Name", dataIndex: "empName",
    render: (v, r) => (r.empNo ? <Link to={`/employee/view/${r.empNo}`}>{v}</Link> : "-"),
  },
  { title: "Net pay", dataIndex: "netPay", align: "right", width: 120, render: amount },
  { title: "PF deducted", dataIndex: "pf", align: "right", width: 130, render: amount },
  { title: "ESI deducted", dataIndex: "esi", align: "right", width: 130, render: amount },
  { title: "What to check", key: "check", render: (_, r) => checkText(r) },
];

/**
 * Payroll Documents: the bank, cash, ESI and PF files for a pay month, optionally narrowed to one payroll
 * run (batch) or branch. The server builds both the preview here and the downloaded files.
 */
const PayrollDocuments: React.FC = () => {
  usePageTitle("Payroll Documents");
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { hasPermission } = usePermissions();
  const canExport = hasPermission("REPORT_PAYROLL_DOCS:EXPORT");
  const canRecord = hasPermission("PAYMENT_DISTRIBUTION:CREATE");

  // Payroll Process links here with ?month=2026-11&runId=12.
  const [month, setMonth] = useState<Dayjs>(() => {
    const asked = params.get("month");
    return asked && /^\d{4}-\d{2}$/.test(asked) ? dayjs(`${asked}-01`) : dayjs().subtract(1, "month");
  });
  const [runId, setRunId] = useState<number | undefined>(() => Number(params.get("runId")) || undefined);
  const [branchId, setBranchId] = useState<number | undefined>();
  const [includeDraft, setIncludeDraft] = useState(false);
  const [salaryDays, setSalaryDays] = useState(26);
  // Unset until chosen: the server then picks the company account marked for salary.
  const [accountId, setAccountId] = useState<number | undefined>();
  const [marking, setMarking] = useState(false);
  const [branches, setBranches] = useState<{ label: string; value: number }[]>([]);
  const [data, setData] = useState<Documents | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState<string | null>(null);
  const latestRequest = useRef(0);

  const payMonth = month.format("YYYY-MM");
  const filters: DocumentFilters = {
    payMonth, runId, branchId, includeDraft, standardDays: salaryDays, companyBankAccountId: accountId,
  };

  useEffect(() => {
    superAdmin.getActiveBranches()
      .then((res: any) => {
        const list = Array.isArray(res?.data) ? res.data : res?.data?.content || [];
        setBranches(list.map((b: any) => ({ label: b.branchName || b.name, value: b.branchId ?? b.id })));
      })
      .catch(() => toastService.warning("Failed to load the branch filter"));
  }, []);

  const load = useCallback(async () => {
    const request = ++latestRequest.current;
    setLoading(true);
    setError(null);
    try {
      const result = await payrollDocumentsService.preview(
        { payMonth, runId, branchId, includeDraft, standardDays: salaryDays, companyBankAccountId: accountId });
      if (request === latestRequest.current) setData(result);
    } catch (err: any) {
      if (request === latestRequest.current) {
        setData(null);
        setError(typeof err === "string" ? err : "Failed to load the payroll documents");
      }
    } finally {
      if (request === latestRequest.current) setLoading(false);
    }
  }, [payMonth, runId, branchId, includeDraft, salaryDays, accountId]);

  useEffect(() => { load(); }, [load]);

  const download = async (key: DocumentKey, format: "pdf" | "xlsx") => {
    setDownloading(`${key}-${format}`);
    try {
      const response = await payrollDocumentsService.download(key, format, filters);
      downloadBlobResponse(response, `${key}_${payMonth}.${format}`);
    } catch (err: any) {
      toastService.error(typeof err === "string" ? err : "Download failed");
    } finally {
      setDownloading(null);
    }
  };

  const people = (n: number) => `${n} employee${n === 1 ? "" : "s"}`;
  const lines: DocumentLine[] = data ? [
    { key: "bank-neft", name: "Bank NEFT", excel: true, count: data.neft.rows.length,
      summary: `${people(data.neft.rows.length)} · ₹${formatMoney(data.neft.total)} to other banks` },
    { key: "bank-transfer", name: "Bank Transfer", excel: true, count: data.transfer.rows.length,
      summary: `${people(data.transfer.rows.length)} · ₹${formatMoney(data.transfer.total)} within ${data.transferIfscPrefix}` },
    { key: "cash-payment", name: "Cash Payment", excel: true, count: data.cash.rows.length,
      summary: `${people(data.cash.rows.length)} · ₹${formatMoney(data.cash.total)} without a usable primary account` },
    { key: "esi-upload", name: "ESI Upload", excel: true, count: data.esiRows.length,
      summary: people(data.esiRows.length) },
    { key: "pf-upload", name: "PF Upload (ECR)", excel: true, count: data.pfRows.length,
      summary: people(data.pfRows.length) },
    { key: "pf-esi-abstract", name: "PF & ESI Abstract", excel: false,
      count: data.pfAbstract.persons + data.esiAbstract.persons,
      summary: `PF ₹${formatMoney(data.pfAbstract.total)} · ESI ₹${formatMoney(data.esiAbstract.total)}` },
  ] : [];

  const documentColumns: ColumnsType<DocumentLine> = [
    { title: "Document", dataIndex: "name", render: (v) => <Text strong>{v}</Text> },
    { title: "Contents", dataIndex: "summary" },
    {
      title: "Download", key: "download", width: 220,
      render: (_, line) => (
        <Space>
          <Button icon={<FilePdfOutlined />} disabled={!canExport || !line.count || loading}
            loading={downloading === `${line.key}-pdf`} onClick={() => download(line.key, "pdf")}>PDF</Button>
          {line.excel && (
            <Button icon={<FileExcelOutlined />} disabled={!canExport || !line.count || loading}
              loading={downloading === `${line.key}-xlsx`} onClick={() => download(line.key, "xlsx")}>Excel</Button>
          )}
        </Space>
      ),
    },
  ];

  const preview = <T extends object>(rows: T[], columns: ColumnsType<T>, rowKey: string) => (
    <Table<T> size="small" rowKey={rowKey} columns={columns} dataSource={rows}
      pagination={{ pageSize: 25, showSizeChanger: false }} scroll={{ x: "max-content" }} />
  );

  const toCheck = checkRows(data?.issues || []);
  const account = data?.companyAccounts.find((a) => a.bankAccountId === (accountId ?? data.companyBankAccountId));
  const toRecord = data
    ? (["NEFT", "TRANSFER", "CASH"] as const).reduce((n, m) => n + unpaid(data, m).people, 0)
    : 0;
  // Why Mark as paid is unavailable, shown beside the button.
  const blocked = includeDraft ? "Switch off Include unpublished to mark salary as paid"
    : !account ? "Choose the company account you are paying from"
      : !toRecord ? (data?.paid.length ? "Everyone listed is already recorded as paid" : "Nothing to pay")
        : "";
  const nothing = !!data && lines.every((l) => !l.count);

  return (
    <div style={{ padding: 24 }}>
      <Flex align="center" gap="large" style={{ marginBottom: 24 }}>
        <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigate(-1)}>Back</Button>
        <div>
          <Title level={2} style={{ margin: 0 }}>Payroll Documents</Title>
          <Breadcrumb style={{ marginTop: 4 }} items={[
            { title: <Link to="/"><HomeOutlined /></Link> },
            { title: <Link to="/reports">Reports</Link> },
            { title: "Payroll Documents" },
          ]} />
        </div>
      </Flex>

      <Card style={{ marginBottom: 16 }} styles={{ body: { padding: 16 } }}>
        <Flex wrap="wrap" gap={16} align="end">
          <label>
            <div>Pay month</div>
            <DatePicker picker="month" format="MMMM YYYY" allowClear={false} value={month}
              onChange={(v) => { if (v) { setMonth(v); setRunId(undefined); } }} style={{ width: 180 }} />
          </label>
          <label>
            <div>Payroll batch (run)</div>
            <Select allowClear placeholder="All runs of the month" style={{ width: 280 }} value={runId} onChange={setRunId}
              options={(data?.runs || []).map((r) => ({
                value: r.runId,
                label: `Run #${r.runId} · ${r.status}${r.remarks ? ` · ${r.remarks}` : ""}`,
              }))} />
          </label>
          <label>
            <div>Branch</div>
            <Select allowClear showSearch optionFilterProp="label" placeholder="All branches" style={{ width: 200 }}
              value={branchId} onChange={setBranchId} options={branches} />
          </label>
          <label>
            <div>Paying from (company account)</div>
            <Select placeholder="Choose the account" style={{ width: 300 }}
              value={accountId ?? data?.companyBankAccountId ?? undefined} onChange={setAccountId}
              options={(data?.companyAccounts || []).map((a) => ({
                value: a.bankAccountId, label: `${a.bankName} · ${a.accountNumber}`,
              }))} />
          </label>
          <label>
            <div>Salary days (ESI / PF)</div>
            <InputNumber min={1} max={month.daysInMonth()} precision={0} value={salaryDays} style={{ width: 150 }}
              onChange={(v) => v && setSalaryDays(v)} />
          </label>
          <label>
            <div>Include unpublished</div>
            <Switch checked={includeDraft} onChange={setIncludeDraft} />
          </label>
          <Button icon={<ReloadOutlined />} onClick={load} loading={loading}>Refresh</Button>
        </Flex>
      </Card>

      {error && <Alert type="error" showIcon style={{ marginBottom: 16 }} message={error} />}
      {data?.hasDraft && (
        <Alert type="warning" showIcon style={{ marginBottom: 16 }}
          message="Sample: includes payroll that is not published"
          description="Do not send these files to the bank or upload them to ESI or PF. They are marked SAMPLE." />
      )}
      {nothing && (
        <Alert type="info" showIcon style={{ marginBottom: 16 }}
          message={`No published payroll for ${data?.payMonthLabel}`}
          description="Publish the payroll run first, or switch on Include unpublished to preview the figures." />
      )}
      {!!toCheck.length && (
        <Alert type="warning" showIcon style={{ marginBottom: 16 }}
          message={`${toCheck.length} to check before sending: see the Check these tab`} />
      )}

      <Card title={data ? `${data.companyName} — ${data.payMonthLabel}` : "Documents"} style={{ marginBottom: 16 }}
        extra={data && canRecord && (
          <Space>
            {blocked && <Text type="secondary">{blocked}</Text>}
            <Button type="primary" icon={<CheckCircleOutlined />} disabled={!!blocked || loading || !!error}
              onClick={() => setMarking(true)}>Mark as paid</Button>
          </Space>
        )}>
        <Table size="small" rowKey="key" loading={loading} columns={documentColumns} dataSource={lines}
          pagination={false} scroll={{ x: "max-content" }} />
        {!canExport && <Text type="secondary">You can view this page but not download the files.</Text>}
      </Card>

      {data && (
        <Card>
          <Tabs items={[
            { key: "neft", label: `NEFT (${data.neft.rows.length})`, children: preview(data.neft.rows, bankColumns(true), "empNo") },
            { key: "transfer", label: `Transfer (${data.transfer.rows.length})`, children: preview(data.transfer.rows, bankColumns(false), "empNo") },
            { key: "cash", label: `Cash (${data.cash.rows.length})`, children: preview(data.cash.rows, cashColumns, "empNo") },
            { key: "esi", label: `ESI (${data.esiRows.length})`, children: preview(data.esiRows, esiColumns, "empNo") },
            { key: "pf", label: `PF (${data.pfRows.length})`, children: preview(data.pfRows, pfColumns, "empNo") },
            {
              key: "issues", label: `Check these (${toCheck.length})`,
              children: preview(toCheck, checkColumns, "id"),
            },
            { key: "paid", label: `Paid (${data.paid.length})`, children: <PaidPayments rows={data.paid} /> },
          ]} />
        </Card>
      )}

      {data && (
        <MarkPaidModal open={marking} data={data} account={account} runId={runId} branchId={branchId}
          onClose={() => setMarking(false)} onDone={() => { setMarking(false); load(); }} />
      )}
    </div>
  );
};

export default PayrollDocuments;

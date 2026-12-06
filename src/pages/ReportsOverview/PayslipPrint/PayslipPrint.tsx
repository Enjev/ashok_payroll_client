import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert, Breadcrumb, Button, Card, Collapse, DatePicker, Flex, Input, Progress, Segmented, Select, Space, Table,
  Typography,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import { ArrowLeftOutlined, DownloadOutlined, HomeOutlined, ReloadOutlined } from "@ant-design/icons";
import { Link, useNavigate } from "react-router-dom";
import dayjs, { Dayjs } from "dayjs";
import { superAdmin } from "../../../services/api.services";
import {
  PayslipGrouping, PayslipPrintFilters, PayslipPrintJob, PayslipPrintPlan, PayslipPrintRow, payslipPrintService,
} from "../../../services/payslipPrint.service";
import toastService from "../../../utils/toastService";
import { usePermissions } from "../../../hooks/usePermission";
import { usePageTitle } from "../../../hooks/usePageTitle";
import { downloadBlobResponse } from "../../../utils/downloadBlobResponse";
import { formatMoney } from "../../../utils/formatMoney";

const { Title, Text } = Typography;

type Option = { label: string; value: number };

const POLL_MS = 2000;

const columns: ColumnsType<PayslipPrintRow> = [
  { title: "E.No", dataIndex: "empNo", width: 100 },
  { title: "Name", dataIndex: "empName" },
  { title: "Designation", dataIndex: "designation" },
  { title: "Paid days", dataIndex: "paidDays", align: "right", width: 100, render: (v) => v ?? "-" },
  { title: "Gross", dataIndex: "gross", align: "right", render: (v) => formatMoney(v) },
  { title: "Deductions", dataIndex: "deductions", align: "right", render: (v) => formatMoney(v) },
  { title: "Net pay", dataIndex: "net", align: "right", render: (v) => <Text strong>{formatMoney(v)}</Text> },
];

const lookupOptions = (res: any, label: (i: any) => string, value: (i: any) => number): Option[] => {
  const list = Array.isArray(res?.data) ? res.data : res?.data?.content || [];
  return list.map((i: any) => ({ label: label(i), value: value(i) }));
};

/**
 * Payslip Print: a month's wage slips grouped by division, salary category or accommodation, in
 * employee-number order, with one PDF of the lot: two slips on each A4 sheet, with a cut line
 * between them. The list shows exactly what the PDF will contain. The PDF is built in the background
 * because a whole month is far too long for one request, so this page starts the job and waits for it.
 */
const PayslipPrint: React.FC = () => {
  usePageTitle("Payslip Print");
  const navigate = useNavigate();
  const { hasAnyPermission } = usePermissions();
  const canDownload = hasAnyPermission(["PAYSLIP:EXPORT", "PAYSLIP:VIEW_ALL"]);

  const [month, setMonth] = useState<Dayjs>(() => dayjs().subtract(1, "month"));
  const [groupBy, setGroupBy] = useState<PayslipGrouping>("DIVISION");
  const [branchId, setBranchId] = useState<number | undefined>();
  const [divisionId, setDivisionId] = useState<number | undefined>();
  const [salaryCategoryId, setSalaryCategoryId] = useState<number | undefined>();
  const [accommodationId, setAccommodationId] = useState<number | undefined>();
  const [search, setSearch] = useState("");
  const [typed, setTyped] = useState("");

  const [branches, setBranches] = useState<Option[]>([]);
  const [divisions, setDivisions] = useState<Option[]>([]);
  const [categories, setCategories] = useState<Option[]>([]);
  const [accommodations, setAccommodations] = useState<Option[]>([]);

  const [plan, setPlan] = useState<PayslipPrintPlan | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [job, setJob] = useState<PayslipPrintJob | null>(null);
  // Which button started the running job: "all", or the name of one group.
  const [building, setBuilding] = useState<string | null>(null);
  const latestRequest = useRef(0);
  const unmounted = useRef(false);

  const filters: PayslipPrintFilters = {
    payMonth: month.format("YYYY-MM"), groupBy, branchId, divisionId, salaryCategoryId, accommodationId,
    search: search.trim() || undefined,
  };

  useEffect(() => () => { unmounted.current = true; }, []);

  useEffect(() => {
    Promise.all([
      superAdmin.getActiveBranches(),
      superAdmin.getCommonLookups("DIV"),
      superAdmin.getAllCategories(),
      superAdmin.getCommonLookups("ACCOMMODATION"),
    ]).then(([b, d, c, a]) => {
      setBranches(lookupOptions(b, (i) => i.branchName || i.name, (i) => i.branchId ?? i.id));
      setDivisions(lookupOptions(d, (i) => i.lookupValue || i.name, (i) => i.lookupId || i.id));
      setCategories(lookupOptions(c, (i) => i.categoryName || i.name, (i) => i.id));
      setAccommodations(lookupOptions(a, (i) => i.lookupValue || i.name, (i) => i.lookupId || i.id));
    }).catch(() => toastService.warning("Failed to load some filter options"));
  }, []);

  const load = useCallback(async () => {
    const request = ++latestRequest.current;
    setLoading(true);
    setError(null);
    try {
      const result = await payslipPrintService.preview({
        payMonth: month.format("YYYY-MM"), groupBy, branchId, divisionId, salaryCategoryId, accommodationId,
        search: search.trim() || undefined,
      });
      if (request === latestRequest.current) setPlan(result);
    } catch (err: any) {
      if (request === latestRequest.current) {
        setPlan(null);
        setError(typeof err === "string" ? err : "Failed to load the payslips");
      }
    } finally {
      if (request === latestRequest.current) setLoading(false);
    }
  }, [month, groupBy, branchId, divisionId, salaryCategoryId, accommodationId, search]);

  useEffect(() => { load(); }, [load]);

  /** Starts the PDF, waits for it, then saves it. `groups` limits it to those groups. */
  const buildPdf = async (key: string, groups?: string[]) => {
    setBuilding(key);
    setJob(null);
    try {
      let current = await payslipPrintService.start(filters, groups);
      setJob(current);
      while (current.status === "RUNNING") {
        await new Promise((resolve) => setTimeout(resolve, POLL_MS));
        if (unmounted.current) return;
        current = await payslipPrintService.status(current.jobId);
        setJob(current);
      }
      if (current.ready) {
        const response = await payslipPrintService.download(current.jobId);
        downloadBlobResponse(response, `Payslips_${filters.payMonth}.pdf`);
        if (!current.failed) toastService.success("Payslip PDF downloaded");
      }
    } catch (err: any) {
      toastService.error(typeof err === "string" ? err : "The payslip PDF could not be made");
    } finally {
      if (!unmounted.current) setBuilding(null);
    }
  };

  const sheets = (plan?.groups || []).reduce((n, g) => n + Math.ceil(g.count / 2), 0);
  const running = building !== null;
  const percent = job && job.total ? Math.round(((job.ok + job.failed) / job.total) * 100) : 0;

  return (
    <div style={{ padding: 24 }}>
      <Flex align="center" gap="large" style={{ marginBottom: 24 }}>
        <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigate(-1)}>Back</Button>
        <div>
          <Title level={2} style={{ margin: 0 }}>Payslip Print</Title>
          <Breadcrumb style={{ marginTop: 4 }} items={[
            { title: <Link to="/"><HomeOutlined /></Link> },
            { title: <Link to="/reports">Reports</Link> },
            { title: "Payslip Print" },
          ]} />
        </div>
      </Flex>

      <Card style={{ marginBottom: 16 }} styles={{ body: { padding: 16 } }}>
        <Flex wrap="wrap" gap={16} align="end">
          <label>
            <div>Pay month</div>
            <DatePicker picker="month" format="MMMM YYYY" allowClear={false} value={month}
              onChange={(v) => v && setMonth(v)} style={{ width: 180 }} disabled={running} />
          </label>
          <label>
            <div>Group by</div>
            <Segmented<PayslipGrouping> value={groupBy} onChange={setGroupBy} disabled={running} options={[
              { label: "Division", value: "DIVISION" },
              { label: "Salary category", value: "SALARY_CATEGORY" },
              { label: "Accommodation", value: "ACCOMMODATION" },
            ]} />
          </label>
          <label>
            <div>Branch</div>
            <Select allowClear showSearch optionFilterProp="label" placeholder="All branches" style={{ width: 170 }}
              value={branchId} onChange={setBranchId} options={branches} disabled={running} />
          </label>
          <label>
            <div>Division</div>
            <Select allowClear showSearch optionFilterProp="label" placeholder="All divisions" style={{ width: 170 }}
              value={divisionId} onChange={setDivisionId} options={divisions} disabled={running} />
          </label>
          <label>
            <div>Salary category</div>
            <Select allowClear showSearch optionFilterProp="label" placeholder="All categories" style={{ width: 170 }}
              value={salaryCategoryId} onChange={setSalaryCategoryId} options={categories} disabled={running} />
          </label>
          <label>
            <div>Accommodation</div>
            <Select allowClear showSearch optionFilterProp="label" placeholder="All" style={{ width: 170 }}
              value={accommodationId} onChange={setAccommodationId} options={accommodations} disabled={running} />
          </label>
          <label>
            <div>Employee</div>
            <Input.Search allowClear placeholder="Number or name" style={{ width: 200 }} value={typed}
              onChange={(e) => { setTyped(e.target.value); if (!e.target.value) setSearch(""); }}
              onSearch={setSearch} disabled={running} />
          </label>
          <Button icon={<ReloadOutlined />} onClick={load} loading={loading} disabled={running}>Refresh</Button>
        </Flex>
      </Card>

      {error && <Alert type="error" showIcon style={{ marginBottom: 16 }} message={error} />}
      {!!plan?.excluded && (
        <Alert type="warning" showIcon style={{ marginBottom: 16 }}
          message={`${plan.excluded} payslip${plan.excluded === 1 ? " is" : "s are"} not published and left out`}
          description="Payslips flagged for review, for example with a negative net pay, are not printed." />
      )}
      {plan && !plan.total && !error && (
        <Alert type="info" showIcon style={{ marginBottom: 16 }}
          message={`No published payslips for ${plan.payMonthLabel}`}
          description="Publish the payroll run first, or change the filters." />
      )}

      {job && (
        <Alert style={{ marginBottom: 16 }} showIcon
          type={job.status === "FAILED" ? "error" : job.failed ? "warning" : job.status === "COMPLETED" ? "success" : "info"}
          message={job.status === "RUNNING"
            ? `Making the PDF: ${job.ok + job.failed} of ${job.total} payslips`
            : job.status === "FAILED"
              ? "The PDF could not be made"
              : job.failed
                ? `PDF made, but ${job.failed} payslip${job.failed === 1 ? " is" : "s are"} missing from it`
                : `PDF made: ${job.ok} payslips`}
          description={(
            <>
              {job.status === "RUNNING" && <Progress percent={percent} status="active" />}
              {job.remarks && <div style={{ whiteSpace: "pre-line" }}>{job.remarks}</div>}
              {job.failed > 0 && job.status !== "RUNNING" && (
                <div>Print these separately from the Payslips page before handing out the rest.</div>
              )}
            </>
          )} />
      )}

      <Card
        title={plan ? `${plan.payMonthLabel}: ${plan.total} payslip${plan.total === 1 ? "" : "s"} on ${sheets} A4 sheet${sheets === 1 ? "" : "s"}` : "Payslips"}
        loading={loading && !plan}
        extra={plan && (
          <Space>
            <Text type="secondary">Two slips per sheet, cut in half · grouped by {plan.groupingLabel.toLowerCase()}</Text>
            <Button type="primary" icon={<DownloadOutlined />} disabled={!canDownload || !plan.total || running || loading}
              loading={building === "all"} onClick={() => buildPdf("all")}>
              Download PDF ({plan.total})
            </Button>
          </Space>
        )}>
        {plan && !!plan.total && (
          <Collapse key={plan.groupingLabel + plan.payMonth} defaultActiveKey={plan.groups.slice(0, 1).map((g) => g.name)}
            items={plan.groups.map((g) => ({
              key: g.name,
              label: (
                <Space>
                  <Text strong>{g.name}</Text>
                  <Text type="secondary">{g.count} payslip{g.count === 1 ? "" : "s"} · Net ₹{formatMoney(g.netTotal)}</Text>
                </Space>
              ),
              extra: canDownload && (
                <Button size="small" icon={<DownloadOutlined />} disabled={running}
                  loading={building === g.name}
                  onClick={(e) => { e.stopPropagation(); buildPdf(g.name, [g.name]); }}>
                  PDF
                </Button>
              ),
              children: (
                <Table<PayslipPrintRow> size="small" rowKey="payslipId" columns={columns} dataSource={g.rows}
                  pagination={{ pageSize: 50, showSizeChanger: false, hideOnSinglePage: true }}
                  scroll={{ x: "max-content" }} />
              ),
            }))} />
        )}
        {!canDownload && <Text type="secondary">You can view this page but not download the PDF.</Text>}
      </Card>
    </div>
  );
};

export default PayslipPrint;

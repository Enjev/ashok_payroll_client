import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert, Breadcrumb, Button, Card, DatePicker, Empty, Flex, Form, Input, Modal, Progress, Select, Space, Table,
  Tag, Tooltip, Typography,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import { HomeOutlined, PlusOutlined, ReloadOutlined, RightOutlined } from "@ant-design/icons";
import dayjs, { Dayjs } from "dayjs";
import { Link, useNavigate } from "react-router-dom";
import toastService from "../../../../utils/toastService";
import { usePermissions } from "../../../../hooks/usePermission";
import { useAutoSelectSingle } from "../../../../hooks/useAutoSelectSingle";
import { superAdmin } from "../../../../services/api.services";
import {
  BatchView, CreateBatchPayload, payrollProcessService, ProcessConfig,
} from "../../../../services/payrollProcess.service";
import { batchStatusTag, runStatusColor } from "./processUi";

const { Title, Text } = Typography;

interface Option { id: number; name: string }

const toOptions = (res: any): Option[] => {
  const raw = Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data
    : Array.isArray(res?.data?.content) ? res.data.content : [];
  return raw
    .map((x: any) => ({ id: x.lookupId ?? x.branchId ?? x.categoryId ?? x.id ?? x.value, name: x.lookupValue ?? x.branchName ?? x.categoryName ?? x.name ?? x.label }))
    .filter((x: Option) => x.id != null && x.name != null);
};

/**
 * Start page of the guided payroll process: the month's batches, any earlier runs that were paid
 * before the process existed (still shown, untouched), and the dialog that creates a batch.
 */
const PayrollProcessList: React.FC = () => {
  const navigate = useNavigate();
  const { hasPermission } = usePermissions();
  const canCreate = hasPermission("PAYROLL_RUN:CREATE");

  const [month, setMonth] = useState<Dayjs>(dayjs());
  const payMonth = month.format("YYYY-MM");
  const [batches, setBatches] = useState<BatchView[]>([]);
  const [legacyRuns, setLegacyRuns] = useState<any[]>([]);
  const [config, setConfig] = useState<ProcessConfig | null>(null);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [form] = Form.useForm();

  const [branches, setBranches] = useState<Option[]>([]);
  const [divisions, setDivisions] = useState<Option[]>([]);
  const [departments, setDepartments] = useState<Option[]>([]);
  const [categories, setCategories] = useState<Option[]>([]);
  const [empOptions, setEmpOptions] = useState<{ value: string; label: string }[]>([]);
  const [empSearching, setEmpSearching] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [b, r] = await Promise.allSettled([
        payrollProcessService.listBatches(payMonth),
        payrollProcessService.listAllRuns(),
      ]);
      const list = b.status === "fulfilled" ? b.value.data || [] : [];
      setBatches(list);
      if (b.status === "rejected") toastService.error(String(b.reason));
      if (r.status === "fulfilled") {
        const batchRunIds = new Set(list.map((x) => x.run?.id).filter(Boolean));
        // Runs of this month that no batch owns: paid before the process existed, or run from the old page.
        setLegacyRuns((r.value.data || []).filter((x: any) => x.payMonth === payMonth && !batchRunIds.has(x.id)));
      }
    } finally {
      setLoading(false);
    }
  }, [payMonth]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    payrollProcessService.getConfig().then((r) => setConfig(r.data)).catch(() => undefined);
    (async () => {
      const [b, d, p, c] = await Promise.allSettled([
        superAdmin.getActiveBranches(), superAdmin.getCommonLookups("DIV"), superAdmin.getCommonLookups("DEPT"),
        superAdmin.getAllCategories(),
      ]);
      if (b.status === "fulfilled") setBranches(toOptions(b.value));
      if (d.status === "fulfilled") setDivisions(toOptions(d.value));
      if (p.status === "fulfilled") setDepartments(toOptions(p.value));
      if (c.status === "fulfilled") setCategories(toOptions(c.value));
    })();
  }, []);

  const searchEmployees = async (q: string) => {
    if (!q || q.trim().length < 2) return;
    setEmpSearching(true);
    try {
      const res = await superAdmin.searchEmployeesQuick(q.trim(), null, null, null, 30);
      const rows = Array.isArray(res?.data) ? res.data : Array.isArray(res?.data?.content) ? res.data.content : [];
      setEmpOptions(rows.map((e: any) => {
        const no = e.empNo || e.employeeNo || e.id;
        return { value: String(no), label: `${no} - ${e.empName || e.name || ""}` };
      }));
    } catch {
      /* the picker just stays empty */
    } finally {
      setEmpSearching(false);
    }
  };

  // Where a list has only one choice (one branch, one salary category...), tick it for them.
  const asOptions = (list: Option[]) => list.map((o) => ({ value: o.id }));
  const autoSelectSingle = useAutoSelectSingle(form, [
    { name: "branchIds", options: asOptions(branches), multiple: true },
    { name: "divisionIds", options: asOptions(divisions), multiple: true },
    { name: "departmentIds", options: asOptions(departments), multiple: true },
    { name: "salaryCategoryIds", options: asOptions(categories), multiple: true },
  ], modalOpen);

  const openCreate = () => {
    form.resetFields();
    form.setFieldsValue({ name: `${month.format("MMM YYYY")} - ` });
    setModalOpen(true);
    setTimeout(() => autoSelectSingle(), 50); // the form mounts a moment after the modal opens
  };

  const submit = async () => {
    const v = await form.validateFields();
    const hasScope = (v.branchIds?.length || 0) + (v.divisionIds?.length || 0) + (v.departmentIds?.length || 0)
      + (v.salaryCategoryIds?.length || 0) + (v.empNos?.length || 0) > 0;
    if (!hasScope) {
      toastService.error("Pick at least one branch, division, department, salary category or employee.");
      return;
    }
    const describe = (label: string, ids: number[] | undefined, opts: Option[]) =>
      ids?.length ? `${label}: ${ids.map((i) => opts.find((o) => o.id === i)?.name ?? i).join(", ")}` : null;
    const scopeDesc = [
      describe("Branch", v.branchIds, branches), describe("Division", v.divisionIds, divisions),
      describe("Department", v.departmentIds, departments), describe("Salary category", v.salaryCategoryIds, categories),
      v.empNos?.length ? `${v.empNos.length} selected employee(s)` : null,
    ].filter(Boolean).join(" | ");
    const payload: CreateBatchPayload = {
      payMonth, name: v.name, scopeDesc, branchIds: v.branchIds, divisionIds: v.divisionIds,
      departmentIds: v.departmentIds, salaryCategoryIds: v.salaryCategoryIds, empNos: v.empNos,
    };
    setCreating(true);
    try {
      const res = await payrollProcessService.createBatch(payload);
      const r = res.data;
      const notes: string[] = [];
      if (r.alreadyInOtherBatch.length) notes.push(`${r.alreadyInOtherBatch.length} already in another batch`);
      if (r.notActive.length) notes.push(`${r.notActive.length} not active`);
      if (r.joinsAfterMonth.length) notes.push(`${r.joinsAfterMonth.length} join after this month`);
      toastService.success(`Batch created with ${r.added} employee(s)` + (notes.length ? ` (left out: ${notes.join(", ")})` : ""));
      setModalOpen(false);
      navigate(`/salary/process/${r.batchId}`);
    } catch (e: any) {
      toastService.error(String(e));
    } finally {
      setCreating(false);
    }
  };

  const columns: ColumnsType<BatchView> = useMemo(() => [
    {
      title: "Batch", dataIndex: "name", key: "name", width: 320,
      render: (_: any, b) => (
        <div>
          <Link to={`/salary/process/${b.id}`}><b>{b.name}</b></Link>
          <div><Text type="secondary" style={{ fontSize: 12 }}>{b.scopeDesc || b.scopeType}</Text></div>
        </div>
      ),
    },
    { title: "Employees", key: "members", width: 130, render: (_: any, b) => <>{b.memberCount}{b.heldCount ? <Tag style={{ marginLeft: 6 }}>{b.heldCount} held</Tag> : null}</> },
    {
      title: "Progress", key: "progress", width: 320,
      render: (_: any, b) => {
        const done = b.steps.filter((s) => s.status === "DONE" || s.status === "NOT_APPLICABLE").length;
        const next = b.steps.find((s) => s.status !== "DONE" && s.status !== "NOT_APPLICABLE");
        return (
          <div>
            <Progress percent={Math.round((done / b.steps.length) * 100)} size="small" />
            <Text type="secondary" style={{ fontSize: 12 }}>
              {b.status === "CLOSED" ? "Completed" : next ? `Next: step ${next.number} - ${next.title}` : "All steps done"}
            </Text>
          </div>
        );
      },
    },
    { title: "Status", key: "status", width: 120, render: (_: any, b) => batchStatusTag(b.status) },
    { title: "Run", key: "run", width: 150, render: (_: any, b) => b.run ? <Tag color={runStatusColor(b.run.status)}>#{b.run.id} {b.run.status}</Tag> : <Text type="secondary">-</Text> },
    { title: "", key: "open", width: 90, render: (_: any, b) => <Button type="link" onClick={() => navigate(`/salary/process/${b.id}`)}>Open <RightOutlined /></Button> },
  ], [navigate]);

  const beforeProcess = config && !batches.length && payMonth < config.enforceFrom;

  return (
    <div style={{ padding: 16 }}>
      <Breadcrumb
        items={[{ title: <Link to="/"><HomeOutlined /></Link> }, { title: "Salary" }, { title: "Payroll Process" }]}
        style={{ marginBottom: 12 }}
      />
      <Flex justify="space-between" align="center" wrap="wrap" gap={12} style={{ marginBottom: 16 }}>
        <div>
          <Title level={3} style={{ margin: 0 }}>Payroll Process</Title>
          <Text type="secondary">Take a group of employees through every payroll step, in order, without missing one.</Text>
        </div>
        <Space>
          <DatePicker picker="month" allowClear={false} value={month} onChange={(d) => d && setMonth(d)} />
          <Tooltip title="Refresh"><Button icon={<ReloadOutlined />} onClick={load} loading={loading} /></Tooltip>
          {canCreate && <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>New batch</Button>}
        </Space>
      </Flex>

      {beforeProcess && (
        <Alert type="info" showIcon style={{ marginBottom: 16 }}
          message={`${payMonth} was paid before the guided process started (from ${config!.enforceFrom}).`}
          description="Its runs are untouched and listed below and in Payroll History. You can still start a batch for it if the month has not been paid." />
      )}

      <Card title={`Batches for ${month.format("MMMM YYYY")}`} style={{ marginBottom: 16 }}>
        <Table<BatchView> rowKey="id" scroll={{ x: 1100 }} columns={columns} dataSource={batches} loading={loading} pagination={false}
          locale={{ emptyText: <Empty description="No batches yet. Create one to start the month's payroll." /> }} />
      </Card>

      {legacyRuns.length > 0 && (
        <Card title="Payroll runs for this month outside the guided process"
          extra={<Link to="/salary/payroll-runs">Open Payroll History</Link>}>
          <Table size="small" rowKey="id" pagination={false} dataSource={legacyRuns}
            columns={[
              { title: "Run", dataIndex: "id", render: (id: number) => `#${id}` },
              { title: "Type", dataIndex: "runType" },
              { title: "Status", dataIndex: "status", render: (s: string) => <Tag color={runStatusColor(s)}>{s}</Tag> },
              { title: "Attempt", dataIndex: "attemptNo" },
              { title: "Created by", dataIndex: "triggeredBy" },
              { title: "Remarks", dataIndex: "remarks", ellipsis: true },
            ]} />
        </Card>
      )}

      <Modal title="New payroll batch" open={modalOpen} onCancel={() => setModalOpen(false)} onOk={submit}
        okText="Create batch" confirmLoading={creating} destroyOnClose width={620}>
        <Alert type="info" showIcon style={{ marginBottom: 16 }}
          message="Branch, division, department and salary category narrow each other (Spinning AND Night shift). Employees you pick by name are added on top. Employees already in another batch this month are left out." />
        <Form form={form} layout="vertical">
          <Form.Item name="name" label="Batch name" rules={[{ required: true, message: "Give the batch a name" }]}>
            <Input maxLength={150} />
          </Form.Item>
          <Form.Item name="branchIds" label="Branches">
            <Select mode="multiple" allowClear showSearch optionFilterProp="label" placeholder="Any branch"
              options={branches.map((o) => ({ value: o.id, label: o.name }))} />
          </Form.Item>
          <Form.Item name="divisionIds" label="Divisions">
            <Select mode="multiple" allowClear showSearch optionFilterProp="label" placeholder="Any division"
              options={divisions.map((o) => ({ value: o.id, label: o.name }))} />
          </Form.Item>
          <Form.Item name="departmentIds" label="Departments">
            <Select mode="multiple" allowClear showSearch optionFilterProp="label" placeholder="Any department"
              options={departments.map((o) => ({ value: o.id, label: o.name }))} />
          </Form.Item>
          <Form.Item name="salaryCategoryIds" label="Salary categories">
            <Select mode="multiple" allowClear showSearch optionFilterProp="label" placeholder="Any salary category"
              options={categories.map((o) => ({ value: o.id, label: o.name }))} />
          </Form.Item>
          <Form.Item name="empNos" label="Individual employees (type 2+ characters to search)">
            <Select mode="multiple" allowClear showSearch filterOption={false} onSearch={searchEmployees}
              loading={empSearching} options={empOptions} placeholder="Search by number or name" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default PayrollProcessList;

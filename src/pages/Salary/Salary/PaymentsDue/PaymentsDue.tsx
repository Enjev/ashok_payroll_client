import React, { useCallback, useEffect, useState } from "react";
import { Alert, Breadcrumb, Button, Card, Col, Empty, Flex, Row, Statistic, Table, Tag, Typography } from "antd";
import type { ColumnsType } from "antd/es/table";
import { ExportOutlined, HomeOutlined, ReloadOutlined } from "@ant-design/icons";
import { Link } from "react-router-dom";
import toastService from "../../../../utils/toastService";
import {
  DueItem, paymentsDueService, TrackSummary,
} from "../../../../services/paymentsDue.service";

const { Title, Text } = Typography;

const TRACKS: { key: string; label: string; hint: string }[] = [
  { key: "SALARY", label: "Salary", hint: "Published payroll with no payment recorded" },
  { key: "BONUS", label: "Bonus", hint: "Calculated bonus with no payment recorded" },
  { key: "EL", label: "Earned Leave", hint: "EL set to be paid separately, not yet paid" },
  { key: "SETTLEMENT", label: "Settlement", hint: "Exit settlement not yet paid" },
];

const inr = (n: number) => `Rs ${Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

/**
 * Everything owed but not yet paid, per payment track. Reads the same "not yet distributed" data
 * Payment Distribution uses; nothing is stored here. Overdue = past the 10th of the following month.
 */
const PaymentsDue: React.FC = () => {
  const [summary, setSummary] = useState<TrackSummary[]>([]);
  const [selected, setSelected] = useState<string>("BONUS");
  const [items, setItems] = useState<DueItem[]>([]);
  const [loading, setLoading] = useState(false);

  const loadSummary = useCallback(async () => {
    try {
      const res = await paymentsDueService.summary();
      setSummary(res);
      // Open on the first track that has something overdue, else the first with anything due.
      const first = res.find((s) => s.overdueCount > 0) || res.find((s) => s.count > 0);
      if (first) setSelected((cur) => (res.find((s) => s.track === cur && s.count > 0) ? cur : first.track));
    } catch (e: any) {
      toastService.error(String(e));
    }
  }, []);

  const loadItems = useCallback(async (track: string) => {
    setLoading(true);
    try {
      setItems(await paymentsDueService.items(track));
    } catch (e: any) {
      toastService.error(String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadSummary(); }, [loadSummary]);
  useEffect(() => { loadItems(selected); }, [selected, loadItems]);

  const totalOverdue = summary.reduce((n, s) => n + s.overdueCount, 0);

  // Deep-link Payment Distribution to the selected track and its oldest due period, so the rows
  // listed here are on screen when it opens. Bonus is distributed per year, the rest per month.
  const oldestPeriod = items.map((i) => i.period).filter((p) => /^\d{4}-\d{2}$/.test(p)).sort()[0];
  const distributionLink = oldestPeriod
    ? `/salary/payment-distribution?type=${selected}&period=${selected === "BONUS" ? oldestPeriod.slice(0, 4) : oldestPeriod}`
    : `/salary/payment-distribution?type=${selected}`;

  const columns: ColumnsType<DueItem> = [
    { title: "Employee", key: "e", render: (_: any, r) => <><b>{r.empNo}</b> <Text type="secondary">{r.empName}</Text></> },
    { title: "Period", dataIndex: "period", width: 110 },
    { title: "Amount", dataIndex: "amount", align: "right", width: 130, render: (a: number) => inr(a) },
    { title: "Due by", dataIndex: "dueDate", width: 120, render: (d?: string) => d || "-" },
    {
      title: "Status", key: "s", width: 150,
      render: (_: any, r) => r.daysOverdue > 0
        ? <Tag color="red">{r.daysOverdue} day(s) overdue</Tag> : <Tag color="gold">Pending</Tag>,
    },
  ];

  return (
    <div style={{ padding: 16 }}>
      <Breadcrumb style={{ marginBottom: 12 }}
        items={[{ title: <Link to="/"><HomeOutlined /></Link> }, { title: "Salary" }, { title: "Payments Due" }]} />
      <Flex justify="space-between" align="center" wrap="wrap" gap={12} style={{ marginBottom: 16 }}>
        <div>
          <Title level={3} style={{ margin: 0 }}>Payments Due</Title>
          <Text type="secondary">Money calculated or approved but not yet paid. Overdue after the 10th of the following month.</Text>
        </div>
        <Button icon={<ReloadOutlined />} onClick={() => { loadSummary(); loadItems(selected); }}>Refresh</Button>
      </Flex>

      {totalOverdue > 0 && (
        <Alert type="error" showIcon style={{ marginBottom: 16 }}
          message={`${totalOverdue} payment(s) are overdue`}
          description="HR, admin and the MD get a reminder every morning until they are paid." />
      )}

      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        {TRACKS.map((t) => {
          const s = summary.find((x) => x.track === t.key);
          const active = selected === t.key;
          return (
            <Col xs={24} sm={12} lg={6} key={t.key}>
              <Card hoverable size="small" onClick={() => setSelected(t.key)}
                style={{ borderColor: active ? "#1677ff" : undefined, borderWidth: active ? 2 : 1 }}>
                <Statistic title={t.label} value={s?.count ?? 0} suffix="due" />
                <div style={{ marginTop: 4 }}><Text>{inr(s?.amount ?? 0)}</Text></div>
                <div style={{ marginTop: 4 }}>
                  {s && s.overdueCount > 0
                    ? <Tag color="red">{s.overdueCount} overdue, oldest {s.oldestDaysOverdue}d</Tag>
                    : <Text type="secondary" style={{ fontSize: 12 }}>{t.hint}</Text>}
                </div>
              </Card>
            </Col>
          );
        })}
      </Row>

      <Card title={TRACKS.find((t) => t.key === selected)?.label}
        extra={<Link to={distributionLink}><Button type="primary" icon={<ExportOutlined />}>Open Payment Distribution</Button></Link>}>
        <Table<DueItem> size="small" rowKey={(r) => `${r.empNo}-${r.period}`} columns={columns} dataSource={items}
          loading={loading} pagination={{ pageSize: 25, hideOnSinglePage: true }}
          locale={{ emptyText: <Empty description="Nothing is waiting to be paid in this track" /> }} />
      </Card>
    </div>
  );
};

export default PaymentsDue;

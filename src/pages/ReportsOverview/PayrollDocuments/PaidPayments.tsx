import React from "react";
import { Empty, Space, Table, Tag, Typography } from "antd";
import type { ColumnsType } from "antd/es/table";
import { Link } from "react-router-dom";
import dayjs from "dayjs";
import { PaidRow } from "../../../services/payrollDocuments.service";
import { formatMoney } from "../../../utils/formatMoney";

const { Text } = Typography;

export const modeLabel: Record<string, string> = { NEFT: "NEFT", TRANSFER: "Transfer", CASH: "Cash" };

/** Where the money came from: a company account, cash, or not noted on an older record. */
const source = (r: PaidRow) => {
  if (r.paymentMode === "CASH") return "Cash";
  if (!r.companyAccountNumber) return "Company account not recorded";
  return `${r.companyBankName} · ${r.companyAccountNumber}`;
};

interface Total {
  key: string;
  from: string;
  mode: string;
  people: number;
  amount: number;
}

const totals = (rows: PaidRow[]): Total[] => {
  const map = new Map<string, Total>();
  rows.filter((r) => r.status === "PAID").forEach((r) => {
    const mode = modeLabel[r.paymentMode] || "Not recorded";
    const key = `${source(r)}|${mode}`;
    const total = map.get(key) || { key, from: source(r), mode, people: 0, amount: 0 };
    total.people += 1;
    total.amount += Number(r.amount);
    map.set(key, total);
  });
  return Array.from(map.values()).sort((a, b) => a.key.localeCompare(b.key));
};

const totalColumns: ColumnsType<Total> = [
  { title: "Paid from", dataIndex: "from" },
  { title: "Payment type", dataIndex: "mode" },
  { title: "Employees", dataIndex: "people", align: "right" },
  { title: "Amount", dataIndex: "amount", align: "right", render: (v: number) => formatMoney(v) },
];

const columns: ColumnsType<PaidRow> = [
  { title: "E.No", dataIndex: "empNo", width: 90 },
  { title: "Name", dataIndex: "empName", render: (v, r) => <Link to={`/employee/view/${r.empNo}`}>{v}</Link> },
  { title: "Type", dataIndex: "paymentMode", render: (v: string) => modeLabel[v] || "-" },
  { title: "Amount", dataIndex: "amount", align: "right", render: (v: number) => formatMoney(v) },
  { title: "Paid on", dataIndex: "paidDate", render: (v: string) => dayjs(v).format("DD/MM/YYYY") },
  {
    title: "Paid to", key: "to",
    render: (_, r) => (r.accountNumber ? `${r.accountNumber} · ${r.ifscCode || "-"} · ${r.bankName || "-"}` : "-"),
  },
  { title: "Paid from", key: "from", render: (_, r) => source(r) },
  { title: "Status", dataIndex: "status", render: (v: string) => <Tag color={v === "PAID" ? "green" : "orange"}>{v}</Tag> },
];

/** The salary recorded as paid for a month, with totals for each company account. */
const PaidPayments: React.FC<{ rows: PaidRow[] }> = ({ rows }) => {
  if (!rows.length) {
    return <Empty description="No salary payment is recorded for this month yet. Use Mark as paid after sending the files." />;
  }
  return (
    <Space direction="vertical" size="middle" style={{ width: "100%" }}>
      <Table<Total> size="small" rowKey="key" columns={totalColumns} dataSource={totals(rows)} pagination={false}
        scroll={{ x: "max-content" }} />
      <Table<PaidRow> size="small" rowKey="empNo" columns={columns} dataSource={rows}
        pagination={{ pageSize: 25, showSizeChanger: false }} scroll={{ x: "max-content" }} />
      <Text type="secondary">
        To correct a record, delete it under History in <Link to="/salary/payment-distribution">Payment Distribution</Link>, then mark it again here.
      </Text>
    </Space>
  );
};

export default PaidPayments;

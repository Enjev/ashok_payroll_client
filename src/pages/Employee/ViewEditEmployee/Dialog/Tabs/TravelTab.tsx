import React, { useEffect, useState } from "react";
import { Card, Table, Typography } from "antd";
import type { ColumnsType } from "antd/es/table";
import { superAdmin } from "../../../../../services/api.services";
import toastService from "../../../../../utils/toastService";
import {
  formatTravelDate,
  travelPeriodTag,
  TravelPeriod,
} from "../../../../PayrollSettings/Salary/TravelDeduction/travelPeriod";

interface TravelRecord extends TravelPeriod {
  id: number;
  ruleName?: string;
  amountPerDay?: number;
}

const columns: ColumnsType<TravelRecord> = [
  { title: "BUS FEE RULE", dataIndex: "ruleName", render: (name?: string) => name || "—" },
  { title: "TRAVEL FROM", dataIndex: "effectiveFrom", render: formatTravelDate },
  {
    title: "TRAVEL TILL",
    dataIndex: "effectiveTo",
    render: (till?: string) => (till ? formatTravelDate(till) : "Continuing"),
  },
  {
    title: "AMOUNT / DAY",
    dataIndex: "amountPerDay",
    align: "right",
    render: (amount?: number) => (amount != null ? `₹${amount}` : "—"),
  },
  { title: "STATUS", key: "status", render: (_, record) => travelPeriodTag(record) },
];

/** Every bus travel period of one employee: when they joined, stopped and rejoined. */
const TravelTab: React.FC<{ empNo: string }> = ({ empNo }) => {
  const [records, setRecords] = useState<TravelRecord[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!empNo) return;
    setLoading(true);
    superAdmin
      .getEmployeeTravelHistory(empNo)
      .then((res: any) => setRecords(res?.data || []))
      .catch((error: any) => toastService.error(typeof error === "string" ? error : "Failed to load travel history"))
      .finally(() => setLoading(false));
  }, [empNo]);

  return (
    <Card>
      <Typography.Title level={5} style={{ marginTop: 0 }}>
        Bus Travel History
      </Typography.Title>
      <Table
        rowKey="id"
        columns={columns}
        dataSource={records}
        loading={loading}
        pagination={false}
        scroll={{ x: "max-content" }}
        locale={{ emptyText: "This employee has no bus travel records" }}
      />
    </Card>
  );
};

export default TravelTab;

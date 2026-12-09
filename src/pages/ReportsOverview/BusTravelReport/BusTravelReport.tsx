import React, { useEffect, useState } from "react";
import { Breadcrumb, Button, Card, DatePicker, Flex, Grid, Input, Select, Table, Typography } from "antd";
import { ArrowLeftOutlined, HomeOutlined, ReloadOutlined, SearchOutlined } from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import type { Dayjs } from "dayjs";
import { useNavigate } from "react-router-dom";
import { superAdmin } from "../../../services/api.services";
import toastService from "../../../utils/toastService";
import { usePageTitle } from "../../../hooks/usePageTitle";
import { formatTravelDate, travelPeriodTag } from "../../PayrollSettings/Salary/TravelDeduction/travelPeriod";

const { Title } = Typography;
const { useBreakpoint } = Grid;

interface TravelRow {
  id: number;
  empNo: string;
  empName: string;
  department?: string;
  branchName?: string;
  ruleName?: string;
  amountPerDay?: number;
  effectiveFrom?: string;
  effectiveTo?: string;
  status: string;
}

interface Filters {
  searchTerm: string;
  branchId?: number;
  departmentId?: number;
  status?: string;
  range: [Dayjs | null, Dayjs | null] | null;
}

const EMPTY_FILTERS: Filters = { searchTerm: "", range: null };

/** Every bus travel period of every employee: who travelled, from when, till when. */
const BusTravelReport: React.FC = () => {
  usePageTitle("Bus Travel Report");
  const navigate = useNavigate();
  const isMobile = !useBreakpoint().md;

  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [rows, setRows] = useState<TravelRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [pagination, setPagination] = useState({ current: 1, pageSize: 20, total: 0 });
  const [branches, setBranches] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);

  const load = async (page: number, size: number, f: Filters) => {
    setLoading(true);
    try {
      const res = await superAdmin.getBusTravelReport({
        page: page - 1,
        size,
        searchTerm: f.searchTerm.trim() || undefined,
        branchId: f.branchId,
        departmentId: f.departmentId,
        status: f.status,
        from: f.range?.[0]?.format("YYYY-MM-DD"),
        to: f.range?.[1]?.format("YYYY-MM-DD"),
      });
      const body = res?.data;
      setRows(body?.content || []);
      setPagination({ current: (body?.currentPage ?? 0) + 1, pageSize: body?.pageSize ?? size, total: body?.totalElements ?? 0 });
    } catch (error: any) {
      toastService.error(typeof error === "string" ? error : "Failed to load the bus travel report");
      setRows([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load(1, pagination.pageSize, EMPTY_FILTERS);
    Promise.all([superAdmin.getActiveBranches(), superAdmin.getCommonLookups("DEPT")])
      .then(([branchRes, deptRes]) => {
        setBranches(Array.isArray(branchRes?.data) ? branchRes.data : Array.isArray(branchRes) ? branchRes : []);
        setDepartments(Array.isArray(deptRes?.data) ? deptRes.data : Array.isArray(deptRes) ? deptRes : []);
      })
      .catch(() => toastService.error("Error fetching filters"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const reset = () => {
    setFilters(EMPTY_FILTERS);
    load(1, pagination.pageSize, EMPTY_FILTERS);
  };

  const columns: ColumnsType<TravelRow> = [
    { title: "EMP ID", dataIndex: "empNo", width: 110, render: (v: string) => <b style={{ color: "#0284c7" }}>{v}</b> },
    { title: "EMPLOYEE NAME", dataIndex: "empName" },
    { title: "DEPARTMENT", dataIndex: "department", render: (v?: string) => v || "—" },
    { title: "BRANCH", dataIndex: "branchName", render: (v?: string) => v || "—" },
    { title: "BUS FEE RULE", dataIndex: "ruleName", render: (v?: string) => v || "—" },
    { title: "AMOUNT / DAY", dataIndex: "amountPerDay", align: "right", render: (v?: number) => (v != null ? `₹${v}` : "—") },
    { title: "TRAVEL FROM", dataIndex: "effectiveFrom", width: 130, render: formatTravelDate },
    { title: "TRAVEL TILL", dataIndex: "effectiveTo", width: 130, render: (v?: string) => (v ? formatTravelDate(v) : "Continuing") },
    { title: "STATUS", key: "status", width: 110, render: (_, record) => travelPeriodTag(record) },
  ];

  return (
    <div style={{ padding: isMobile ? 16 : 24 }}>
      <Flex align="center" gap="large" style={{ marginBottom: 24 }}>
        <span
          onClick={() => navigate(-1)}
          style={{ cursor: "pointer", color: "black", display: "flex", alignItems: "center", gap: 8, fontSize: 16, fontWeight: 500 }}
        >
          <ArrowLeftOutlined /> Back
        </span>
        <div>
          <Title level={isMobile ? 3 : 2} style={{ margin: 0 }}>Bus Travel Report</Title>
          <Breadcrumb
            style={{ marginTop: 4 }}
            items={[
              { title: <HomeOutlined />, onClick: () => navigate("/") },
              { title: "Reports", onClick: () => navigate("/reports") },
              { title: "Bus Travel Report" },
            ]}
          />
        </div>
      </Flex>

      <Card style={{ marginBottom: 20 }}>
        <Flex wrap="wrap" gap="middle" align="center">
          <Input
            style={{ width: 260 }}
            placeholder="Search by Employee ID or Name"
            prefix={<SearchOutlined style={{ color: "#94a3b8" }} />}
            value={filters.searchTerm}
            onChange={(e) => setFilters({ ...filters, searchTerm: e.target.value })}
            onPressEnter={() => load(1, pagination.pageSize, filters)}
            allowClear
          />
          <Select
            style={{ width: 180 }}
            placeholder="All Branches"
            allowClear
            value={filters.branchId}
            onChange={(branchId) => setFilters({ ...filters, branchId })}
            options={branches.map((b) => ({ value: b.branchId || b.id, label: b.branchName || b.name }))}
          />
          <Select
            style={{ width: 200 }}
            placeholder="All Departments"
            allowClear
            showSearch
            optionFilterProp="label"
            value={filters.departmentId}
            onChange={(departmentId) => setFilters({ ...filters, departmentId })}
            options={departments.map((d) => ({ value: d.lookupId || d.id, label: d.lookupValue || d.name }))}
          />
          <Select
            style={{ width: 140 }}
            placeholder="Status"
            allowClear
            value={filters.status}
            onChange={(status) => setFilters({ ...filters, status })}
            options={[
              { value: "ACTIVE", label: "Active" },
              { value: "ENDED", label: "Ended" },
              { value: "INACTIVE", label: "Inactive" },
            ]}
          />
          <DatePicker.RangePicker
            format="DD/MM/YYYY"
            placeholder={["Travelling from", "Travelling till"]}
            value={filters.range as any}
            onChange={(range) => setFilters({ ...filters, range: range as Filters["range"] })}
          />
          <Button type="primary" icon={<SearchOutlined />} onClick={() => load(1, pagination.pageSize, filters)}>
            Search
          </Button>
          <Button icon={<ReloadOutlined />} onClick={reset}>
            Reset
          </Button>
        </Flex>
      </Card>

      <Card>
        <Table
          rowKey="id"
          columns={columns}
          dataSource={rows}
          loading={loading}
          scroll={{ x: "max-content" }}
          pagination={{
            ...pagination,
            showSizeChanger: true,
            pageSizeOptions: ["20", "50", "100"],
            showTotal: (total, range) => `${range[0]}-${range[1]} of ${total} travel periods`,
            onChange: (page, size) => load(page, size, filters),
          }}
        />
      </Card>
    </div>
  );
};

export default BusTravelReport;

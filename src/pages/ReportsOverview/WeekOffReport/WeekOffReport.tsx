import React, { useCallback, useEffect, useState } from "react";
import { Breadcrumb, Button, Card, Col, Flex, Grid, Input, Row, Select, Table, Tag, Typography } from "antd";
import {
  ArrowLeftOutlined,
  DownloadOutlined,
  FilePdfOutlined,
  HomeOutlined,
  ReloadOutlined,
  SearchOutlined,
} from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import { useNavigate } from "react-router-dom";
import dayjs from "dayjs";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import ExcelJS from "exceljs";
import { saveAs } from "file-saver";
import { superAdmin } from "../../../services/api.services";
import toastService from "../../../utils/toastService";
import { usePageTitle } from "../../../hooks/usePageTitle";
import { viewJsPdf } from "../../../utils/viewJsPdf";

const { Title, Text } = Typography;
const { useBreakpoint } = Grid;

interface DaySummary {
  day: string;
  count: number;
}

interface WeekOffRow {
  empNo: string;
  empName: string;
  branchName?: string;
  divisionName?: string;
  departmentName?: string;
  designationName?: string;
  /** Salary category */
  categoryName?: string;
  weekOff?: string;
  weekOffDays: string[];
}

interface WeekOffData {
  totalEmployees: number;
  notAssigned: number;
  summary: DaySummary[];
  employees: WeekOffRow[];
}

interface Filters {
  searchTerm: string;
  branchId?: number;
  divisionId?: number;
  departmentId?: number;
  salaryCategoryId?: number;
  day?: string;
}

const EMPTY_FILTERS: Filters = { searchTerm: "" };
const EMPTY_DATA: WeekOffData = { totalEmployees: 0, notAssigned: 0, summary: [], employees: [] };

const titleCase = (day: string) => day.charAt(0) + day.slice(1).toLowerCase();
const daysLabel = (row: WeekOffRow) => (row.weekOffDays.length ? row.weekOffDays.map(titleCase).join(", ") : "Not assigned");
const dash = (v?: string) => v || "-";
const asList = (res: any): any[] => (Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : []);

/** Active employees by the week off assigned on their employee detail page: head count per day, and who is on it. */
const WeekOffReport: React.FC = () => {
  usePageTitle("Week Off Report");
  const navigate = useNavigate();
  const isMobile = !useBreakpoint().md;

  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [data, setData] = useState<WeekOffData>(EMPTY_DATA);
  const [loading, setLoading] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [branches, setBranches] = useState<any[]>([]);
  const [divisions, setDivisions] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [categories, setCategories] = useState<{ id: number; name: string }[]>([]);

  const load = useCallback(async (f: Filters) => {
    setLoading(true);
    try {
      const res = await superAdmin.getWeekOffReport({
        branchId: f.branchId,
        divisionId: f.divisionId,
        departmentId: f.departmentId,
        salaryCategoryId: f.salaryCategoryId,
        day: f.day,
        searchTerm: f.searchTerm.trim() || undefined,
      });
      setData({ ...EMPTY_DATA, ...res });
    } catch (error: any) {
      toastService.error(typeof error === "string" ? error : "Failed to load the week off report");
      setData(EMPTY_DATA);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(EMPTY_FILTERS);
    Promise.all([superAdmin.getActiveBranches(), superAdmin.getCommonLookups("DIV"), superAdmin.getCommonLookups("DEPT"), superAdmin.getAllCategories()])
      .then(([branchRes, divRes, deptRes, catRes]) => {
        setBranches(asList(branchRes));
        setDivisions(asList(divRes));
        setDepartments(asList(deptRes));
        setCategories(
          asList(catRes)
            .map((c: any) => ({ id: c.id ?? c.lookupId, name: c.categoryName ?? c.name ?? c.lookupValue }))
            .filter((c) => c.id != null && c.name != null)
        );
      })
      .catch(() => toastService.error("Error fetching filters"));
  }, [load]);

  const apply = (next: Filters) => {
    setFilters(next);
    load(next);
  };

  const reset = () => apply(EMPTY_FILTERS);

  const filterSummary = () => {
    const parts: string[] = [];
    if (filters.day) parts.push(`Day: ${titleCase(filters.day)}`);
    const branch = branches.find((b) => (b.branchId || b.id) === filters.branchId);
    if (branch) parts.push(`Branch: ${branch.branchName || branch.name}`);
    const division = divisions.find((d) => (d.lookupId || d.id) === filters.divisionId);
    if (division) parts.push(`Division: ${division.lookupValue || division.name}`);
    const department = departments.find((d) => (d.lookupId || d.id) === filters.departmentId);
    if (department) parts.push(`Department: ${department.lookupValue || department.name}`);
    const category = categories.find((c) => c.id === filters.salaryCategoryId);
    if (category) parts.push(`Salary Category: ${category.name}`);
    return parts.join("  |  ");
  };

  const tableHead = ["S.No.", "Emp.No", "Employee Name", "Branch", "Division", "Department", "Designation", "Salary Category", "Week Off"];
  const tableBody = () =>
    data.employees.map((r, i) => [
      i + 1,
      r.empNo,
      r.empName,
      dash(r.branchName),
      dash(r.divisionName),
      dash(r.departmentName),
      dash(r.designationName),
      dash(r.categoryName),
      daysLabel(r),
    ]);

  const handleDownloadExcel = async () => {
    if (data.employees.length === 0) {
      toastService.warning("No data available to export.");
      return;
    }
    try {
      const workbook = new ExcelJS.Workbook();
      const sheet = workbook.addWorksheet("Week Off Report");
      sheet.addRow(["Ashok Textile Mills Pvt Ltd"]);
      sheet.addRow([`Week Off Report - active employees as on ${dayjs().format("DD/MM/YYYY")}`]);
      if (filterSummary()) sheet.addRow([`Filters: ${filterSummary()}`]);
      sheet.addRow([]);
      sheet.getRow(1).font = { bold: true, size: 14 };
      sheet.getRow(2).font = { bold: true, size: 11 };

      // Head count per day
      const summaryHeader = sheet.addRow(["Week Off Day", "No. of Employees"]);
      summaryHeader.font = { bold: true };
      data.summary.forEach((s) => sheet.addRow([titleCase(s.day), s.count]));
      sheet.addRow(["Not assigned", data.notAssigned]);
      sheet.addRow(["Total active employees", data.totalEmployees]).font = { bold: true };
      sheet.addRow([]);

      sheet.addRow(tableHead).font = { bold: true };
      tableBody().forEach((row) => sheet.addRow(row));

      sheet.columns = [{ width: 24 }, { width: 18 }, { width: 28 }, { width: 20 }, { width: 20 }, { width: 22 }, { width: 24 }, { width: 18 }, { width: 24 }];

      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
      saveAs(blob, `Week_Off_Report_${dayjs().format("YYYY_MM_DD")}.xlsx`);
      toastService.success("Excel report downloaded successfully");
    } catch (error) {
      console.error("Failed to generate Excel:", error);
      toastService.error("Failed to export Excel report");
    }
  };

  const handleDownloadPdf = () => {
    if (data.employees.length === 0) {
      toastService.warning("No data available to export.");
      return;
    }
    setExportingPdf(true);
    try {
      const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
      const pageWidth = doc.internal.pageSize.getWidth();

      doc.setFontSize(15);
      doc.setTextColor(24, 43, 73);
      doc.setFont("helvetica", "bold");
      doc.text("Ashok Textile Mills Pvt Ltd", pageWidth / 2, 14, { align: "center" });
      doc.setFontSize(11);
      doc.setTextColor(60, 60, 60);
      doc.text(`Week Off Report - active employees as on ${dayjs().format("DD/MM/YYYY")}`, pageWidth / 2, 21, { align: "center" });
      let startY = 27;
      if (filterSummary()) {
        doc.setFontSize(9);
        doc.setFont("helvetica", "normal");
        doc.text(filterSummary(), pageWidth / 2, 26, { align: "center" });
        startY = 30;
      }

      // Head count per day
      autoTable(doc, {
        startY,
        head: [["Week Off Day", "No. of Employees"]],
        body: [
          ...data.summary.map((s) => [titleCase(s.day), s.count]),
          ["Not assigned", data.notAssigned],
          ["Total active employees", data.totalEmployees],
        ],
        styles: { fontSize: 8.5, cellPadding: 2, lineColor: [200, 200, 200], lineWidth: 0.1 },
        headStyles: { fillColor: [30, 64, 175], textColor: [255, 255, 255], fontStyle: "bold" },
        columnStyles: { 0: { cellWidth: 50 }, 1: { halign: "right", cellWidth: 40 } },
        margin: { left: 10, right: 10 },
        tableWidth: 90,
      });

      // Who is on it
      autoTable(doc, {
        startY: ((doc as any).lastAutoTable?.finalY ?? startY) + 8,
        head: [tableHead],
        body: tableBody(),
        styles: { fontSize: 8.5, cellPadding: 2.5, lineColor: [200, 200, 200], lineWidth: 0.1 },
        headStyles: { fillColor: [30, 64, 175], textColor: [255, 255, 255], fontStyle: "bold", halign: "center" },
        columnStyles: { 0: { halign: "center", cellWidth: 14 }, 1: { halign: "center", cellWidth: 24 } },
        alternateRowStyles: { fillColor: [248, 250, 252] },
        margin: { left: 10, right: 10 },
      });

      viewJsPdf(doc, `Week_Off_Report_${dayjs().format("YYYY_MM_DD")}.pdf`);
      toastService.success("Report PDF ready");
    } catch (error) {
      console.error("Failed to generate PDF:", error);
      toastService.error("Failed to generate PDF");
    } finally {
      setExportingPdf(false);
    }
  };

  const columns: ColumnsType<WeekOffRow> = [
    { title: "S.NO.", key: "sno", width: 70, align: "center", render: (_, __, i) => i + 1 },
    { title: "EMP ID", dataIndex: "empNo", width: 110, render: (v: string) => <b style={{ color: "#0284c7" }}>{v}</b> },
    { title: "EMPLOYEE NAME", dataIndex: "empName" },
    { title: "BRANCH", dataIndex: "branchName", render: dash },
    { title: "DIVISION", dataIndex: "divisionName", render: dash },
    { title: "DEPARTMENT", dataIndex: "departmentName", render: dash },
    { title: "DESIGNATION", dataIndex: "designationName", render: dash },
    { title: "SALARY CATEGORY", dataIndex: "categoryName", render: dash },
    {
      title: "WEEK OFF",
      key: "weekOff",
      render: (_, r) =>
        r.weekOffDays.length ? r.weekOffDays.map((d) => <Tag key={d} color="blue">{titleCase(d)}</Tag>) : <Tag>Not assigned</Tag>,
    },
  ];

  const statCard = (key: string, label: string, count: number, active: boolean, onClick?: () => void) => (
    <Col key={key} xs={12} sm={8} md={6} lg={4} xl={3}>
      <Card
        hoverable={!!onClick}
        onClick={onClick}
        size="small"
        style={{ textAlign: "center", borderColor: active ? "#1677ff" : undefined, background: active ? "#e6f4ff" : undefined }}
      >
        <Text type="secondary" style={{ fontSize: 12 }}>{label}</Text>
        <div style={{ fontSize: 26, fontWeight: 600, lineHeight: 1.3 }}>{count}</div>
      </Card>
    </Col>
  );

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
          <Title level={isMobile ? 3 : 2} style={{ margin: 0 }}>Week Off Report</Title>
          <Breadcrumb
            style={{ marginTop: 4 }}
            items={[
              { title: <HomeOutlined />, onClick: () => navigate("/") },
              { title: "Reports", onClick: () => navigate("/reports") },
              { title: "Week Off Report" },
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
            onPressEnter={() => load(filters)}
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
            style={{ width: 180 }}
            placeholder="All Divisions"
            allowClear
            showSearch
            optionFilterProp="label"
            value={filters.divisionId}
            onChange={(divisionId) => setFilters({ ...filters, divisionId })}
            options={divisions.map((d) => ({ value: d.lookupId || d.id, label: d.lookupValue || d.name }))}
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
            style={{ width: 180 }}
            placeholder="All Salary Categories"
            allowClear
            showSearch
            optionFilterProp="label"
            value={filters.salaryCategoryId}
            onChange={(salaryCategoryId) => setFilters({ ...filters, salaryCategoryId })}
            options={categories.map((c) => ({ value: c.id, label: c.name }))}
          />
          <Button type="primary" icon={<SearchOutlined />} onClick={() => load(filters)}>
            Search
          </Button>
          <Button icon={<ReloadOutlined />} onClick={reset}>
            Reset
          </Button>
          <Button icon={<DownloadOutlined />} onClick={handleDownloadExcel} disabled={data.employees.length === 0}>
            Excel
          </Button>
          <Button icon={<FilePdfOutlined />} onClick={handleDownloadPdf} loading={exportingPdf} disabled={data.employees.length === 0}>
            PDF
          </Button>
        </Flex>
      </Card>

      <Row gutter={[12, 12]} style={{ marginBottom: 20 }}>
        {statCard("all", "Active Employees", data.totalEmployees, !filters.day, () => apply({ ...filters, day: undefined }))}
        {data.summary.map((s) =>
          statCard(s.day, titleCase(s.day), s.count, filters.day === s.day, () =>
            apply({ ...filters, day: filters.day === s.day ? undefined : s.day })
          )
        )}
        {statCard("none", "Not Assigned", data.notAssigned, false)}
      </Row>

      <Card>
        <Table
          rowKey="empNo"
          columns={columns}
          dataSource={data.employees}
          loading={loading}
          scroll={{ x: "max-content" }}
          pagination={{
            defaultPageSize: 50,
            showSizeChanger: true,
            pageSizeOptions: ["20", "50", "100"],
            showTotal: (total, range) => `${range[0]}-${range[1]} of ${total} employees`,
          }}
        />
      </Card>
    </div>
  );
};

export default WeekOffReport;

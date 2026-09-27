import React, { useState, useEffect, useMemo } from "react";
import {
  Card,
  Table,
  Button,
  DatePicker,
  Input,
  Select,
  Row,
  Col,
  Typography,
  Space,
  Tag,
  Drawer,
  Divider,
  Flex,
  Breadcrumb,
  Grid,
  Tooltip,
} from "antd";
import {
  SearchOutlined,
  PrinterOutlined,
  EyeOutlined,
  DownloadOutlined,
  ArrowLeftOutlined,
  HomeOutlined,
  ReloadOutlined
} from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import toastService from "../../../utils/toastService";
import dayjs from "dayjs";
import { superAdmin, api, payrollCalculationService } from "../../../services/api.services";
import { downloadBlobResponse } from "../../../utils/downloadBlobResponse";
import { usePermissions } from "../../../hooks/usePermission";
import { ENTITY, OP, perm } from "../../../constants/permissions";

const { Title, Text } = Typography;
const { useBreakpoint } = Grid;

const Payslips: React.FC = () => {
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  const navigate = useNavigate();
  const { hasAnyPermission } = usePermissions();
  // Wage-slip download is the PAYSLIP export action; VIEW_ALL/VIEW_OWN kept as legacy
  // fallbacks so employees and payroll viewers are not locked out during transition.
  const canDownloadPayslip = hasAnyPermission([
    perm(ENTITY.PAYSLIP, OP.EXPORT),
    perm(ENTITY.PAYSLIP, OP.VIEW_ALL),
    perm(ENTITY.PAYSLIP, OP.VIEW_OWN),
  ]);

  const [payslips, setPayslips] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [filterMonth, setFilterMonth] = useState<any>(dayjs());

  // Master Lookup Options
  const [branches, setBranches] = useState<{ id: number; name: string }[]>([]);
  const [divisions, setDivisions] = useState<{ id: number; name: string }[]>([]);
  const [departments, setDepartments] = useState<{ id: number; name: string; parentId?: number }[]>([]);
  const [designations, setDesignations] = useState<{ id: number; name: string }[]>([]);
  const [salaryCategories, setSalaryCategories] = useState<{ id: number; name: string }[]>([]);

  // Selected Filters
  const [selectedBranch, setSelectedBranch] = useState<number | null>(null);
  const [selectedDivision, setSelectedDivision] = useState<number | null>(null);
  const [selectedDept, setSelectedDept] = useState<number | null>(null);
  const [selectedDesig, setSelectedDesig] = useState<number | null>(null);
  const [selectedSalaryCategory, setSelectedSalaryCategory] = useState<number | null>(null);

  const [drawerVisible, setDrawerVisible] = useState(false);
  const [selectedPayslip, setSelectedPayslip] = useState<any>(null);
  /** Real company name, so the slip never says "COMPANY NAME" to an employee. */
  const [companyName, setCompanyName] = useState<string>("");
  const [downloading, setDownloading] = useState<string | null>(null);

  // Departments filtered by selected division (matching standard app behavior)
  const filteredDepartments = useMemo(() => {
    if (!selectedDivision) return departments;
    return departments.filter((d) => !d.parentId || d.parentId === selectedDivision);
  }, [departments, selectedDivision]);

  useEffect(() => {
    fetchLookups();
    fetchPayslips();
    fetchCompanyName();
  }, []);

  const fetchLookups = async () => {
    try {
      const results = await Promise.allSettled([
        superAdmin.getActiveBranches(),
        superAdmin.getCommonLookups("DIV"),
        superAdmin.getCommonLookups("DEPT"),
        superAdmin.getCommonLookups("DESG"),
        superAdmin.getAllCategories(),
      ]);

      const [branchRes, divRes, deptRes, desigRes, catRes] = results;

      const extractApiData = (response: any) => {
        if (!response) return [];
        if (Array.isArray(response)) return response;
        if (response.data !== undefined && Array.isArray(response.data)) return response.data;
        if (response.data !== undefined && response.data.content !== undefined && Array.isArray(response.data.content)) return response.data.content;
        return response;
      };

      const processLookup = (res: any) => {
        const raw = extractApiData(res);
        return raw.map((item: any) => ({
          id: item.lookupId ?? item.id ?? item.value,
          name: item.lookupValue ?? item.name ?? item.label ?? item.value,
          parentId: item.parentId || item.parentLookupId || item.divId || item.divisionId || item.parentLookup?.lookupId,
        })).filter((item: any) => item.id != null && item.name != null);
      };

      if (branchRes.status === "fulfilled") {
        const raw = extractApiData(branchRes.value);
        setBranches(raw.map((b: any) => ({ id: b.branchId || b.id, name: b.branchName || b.name })));
      }
      if (divRes.status === "fulfilled") {
        setDivisions(processLookup(divRes.value));
      }
      if (deptRes.status === "fulfilled") {
        setDepartments(processLookup(deptRes.value));
      }
      if (desigRes.status === "fulfilled") {
        setDesignations(processLookup(desigRes.value));
      }
      if (catRes.status === "fulfilled") {
        const rawCats = extractApiData(catRes.value);
        setSalaryCategories(
          rawCats.map((c: any) => ({
            id: c.categoryId || c.id,
            name: c.categoryName || c.name,
          })).filter((c: any) => c.id != null && c.name != null)
        );
      }
    } catch (err) {
      console.error("Failed to load lookups", err);
    }
  };

  /**
   * The header used to be the literal string "COMPANY NAME". It is master data, so it is read from
   * master/company — the same source the server-side wage slip uses, which keeps the on-screen
   * preview and the printed PDF from disagreeing.
   */
  const fetchCompanyName = async () => {
    try {
      const res = await superAdmin.getCompanies();
      const list = res?.data ?? res;
      const first = Array.isArray(list) ? list[0] : null;
      if (first?.companyName) setCompanyName(first.companyName);
    } catch {
      // A missing name must not break the page; the heading simply falls back below.
    }
  };

  const fetchPayslips = async (
    branch: number | null = selectedBranch,
    div: number | null = selectedDivision,
    dept: number | null = selectedDept,
    desig: number | null = selectedDesig,
    salaryCat: number | null = selectedSalaryCategory,
    m: any = filterMonth,
    search: string = searchText
  ) => {
    setLoading(true);
    try {
      const monthStr = m ? m.format("YYYY-MM") : undefined;
      const response = await api.get("salary/payslips", {
        params: {
          empNo: search ? search.trim() : undefined,
          month: monthStr,
          branchId: branch ?? undefined,
          divisionId: div ?? undefined,
          departmentId: dept ?? undefined,
          designationId: desig ?? undefined,
          salaryCategoryId: salaryCat ?? undefined,
          size: 100
        }
      });
      if (response.data && response.data.data && response.data.data.content) {
        setPayslips(response.data.data.content);
      } else {
        setPayslips([]);
      }
    } catch (_err: any) {
      toastService.error("Failed to load payslips");
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setSelectedBranch(null);
    setSelectedDivision(null);
    setSelectedDept(null);
    setSelectedDesig(null);
    setSelectedSalaryCategory(null);
    setSearchText("");
    setFilterMonth(dayjs());
    fetchPayslips(null, null, null, null, null, dayjs(), "");
  };

  const handleViewPayslip = async (record: any) => {
    try {
      const res = await api.get(`salary/payslips/${record.employee.empNo}/${record.payMonth}`);
      if (res.data && res.data.data) {
        setSelectedPayslip(res.data.data);
        setDrawerVisible(true);
      }
    } catch (err) {
      toastService.error("Failed to fetch payslip details");
    }
  };

  /**
   * Download the statutory wage slip for one payslip row.
   *
   * This page previously built its OWN PDF client-side with jsPDF — a blue/red two-table layout
   * with "COMPANY NAME" as the heading. That meant the app emitted two completely different
   * documents for the same payslip depending on which screen you downloaded it from, and only one
   * of them was the statutory form the business actually asked for.
   *
   * There is now a single source: the server-rendered Form 25-B wage slip, identical to the one
   * the Payroll Runs and Run Payroll screens produce. jsPDF is no longer used here.
   */
  const handleDownloadWageSlip = async (empNo?: string, payMonth?: string) => {
    if (!empNo || !payMonth) {
      toastService.error("This payslip is missing its employee or month, so it cannot be downloaded.");
      return;
    }
    const month = dayjs(payMonth).format("YYYY-MM");
    setDownloading(empNo);
    const toastId = toastService.loading("Generating wage slip...");
    try {
      const response = await payrollCalculationService.downloadPayslipPdf(empNo, month);
      downloadBlobResponse(response, `Wage-Slip_${empNo}_${month}.pdf`);
      toastService.resolve(toastId, "Wage slip downloaded");
    } catch (err: any) {
      toastService.reject(
        toastId,
        typeof err === "string" ? err : "Failed to download the wage slip",
      );
    } finally {
      setDownloading(null);
    }
  };

  const columns = [
    {
      title: "Employee",
      render: (record: any) => (
        <div>
          <Text strong>{record.employee?.firstName} {record.employee?.lastName}</Text>
          <br />
          <Text type="secondary" style={{ fontSize: 12 }}>{record.employee?.empNo}</Text>
        </div>
      )
    },
    {
      title: "Branch",
      render: (record: any) => record.employee?.branch || "-"
    },
    {
      title: "Department",
      render: (record: any) => record.employee?.department || "-"
    },
    {
      title: "Designation",
      render: (record: any) => record.employee?.designation || "-"
    },
    {
      title: "Salary Category",
      render: (record: any) => record.employee?.salaryCategory || "-"
    },
    {
      title: "Pay Month",
      dataIndex: "payMonth",
      render: (val: string) => <Tag color="blue">{dayjs(val).format("MMM YYYY")}</Tag>
    },
    {
      title: "Net Pay",
      render: (record: any) => (
        <Text strong style={{ color: "#52c41a" }}>
          ₹{record.netPay?.toLocaleString() || 0}
        </Text>
      )
    },
    {
      title: "Status",
      dataIndex: "status",
      render: (val: string) => {
        let color = "default";
        if (val === "PUBLISHED") color = "success";
        else if (val === "NEEDS_REVIEW") color = "warning";
        else if (val === "DRAFT") color = "processing";
        return <Tag color={color}>{val?.replace("_", " ")}</Tag>;
      }
    },
    {
      title: "Action",
      render: (record: any) => (
        <Space>
          <Tooltip title="View Payslip">
            <Button
              type="text"
              icon={<EyeOutlined style={{ color: '#1890ff', fontSize: 16 }} />}
              onClick={() => handleViewPayslip(record)}
            />
          </Tooltip>
          <Tooltip title="Download Payslip">
            {canDownloadPayslip && (
            <Button
              type="text"
              icon={<DownloadOutlined />}
              loading={downloading === record.employee?.empNo}
              onClick={() => handleDownloadWageSlip(record.employee?.empNo, record.payMonth)}
            />
            )}
          </Tooltip>
        </Space>
      )
    }
  ];

  return (
    <div style={{ padding: isMobile ? "16px" : "24px" }}>
      {/* ── Header ─────────────────────────────────── */}
      <Row gutter={[16, 16]} align="middle" style={{ marginBottom: 24 }}>
        <Col span={24}>
          {isMobile ? (
            <Flex vertical gap="middle">
              <Flex align="center" gap="large">
                <span
                  onClick={() => navigate(-1)}
                  style={{ cursor: "pointer", color: "black", display: "flex", alignItems: "center", gap: "8px", fontSize: "16px", fontWeight: 500 }}
                >
                  <ArrowLeftOutlined /> Back
                </span>
                <div>
                  <Title level={3} style={{ margin: 0 }}>
                    Payslips
                  </Title>
                  <Breadcrumb
                    style={{ marginTop: 4 }}
                    items={[
                      { title: <HomeOutlined />, onClick: () => navigate("/") },
                      {
                        title: "Salary",
                        onClick: () => navigate("/salary"),
                      },
                      { title: "Payslips" },
                    ]}
                  />
                </div>
              </Flex>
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
                    Payslips
                  </Title>
                  <Breadcrumb
                    style={{ marginTop: "4px" }}
                    items={[
                      { title: <HomeOutlined />, onClick: () => navigate("/") },
                      {
                        title: "Salary",
                        onClick: () => navigate("/salary"),
                      },
                      { title: "Payslips" },
                    ]}
                  />
                </div>
              </Flex>
            </Flex>
          )}
        </Col>
      </Row>

      {/* ── Filter Card ────────────────────────────── */}
      <Card
        variant="borderless"
        style={{ marginBottom: 24 }}
        styles={{ body: { padding: isMobile ? "16px" : "16px 24px" } }}
      >
        <div style={{ display: "flex", alignItems: "flex-end", gap: 16, flexWrap: "wrap" }}>
          {/* Pay Month */}
          <div style={{ width: isMobile ? "100%" : 160 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Pay Month</div>
            <DatePicker
              picker="month"
              format="MMMM YYYY"
              value={filterMonth}
              onChange={(val) => setFilterMonth(val)}
              style={{ width: "100%", height: "32px" }}
              allowClear
              placeholder="Pay Month"
            />
          </div>

          {/* Branch */}
          <div style={{ width: isMobile ? "100%" : 180 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Branch</div>
            <Select
              placeholder="All Branches"
              allowClear
              showSearch
              optionFilterProp="label"
              style={{ width: "100%" }}
              value={selectedBranch}
              onChange={(v) => setSelectedBranch(v ?? null)}
              options={branches.map((b) => ({ label: b.name, value: b.id }))}
            />
          </div>

          {/* Division */}
          <div style={{ width: isMobile ? "100%" : 180 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Division</div>
            <Select
              placeholder="All Divisions"
              allowClear
              showSearch
              optionFilterProp="label"
              style={{ width: "100%" }}
              value={selectedDivision}
              onChange={(v) => {
                setSelectedDivision(v ?? null);
                setSelectedDept(null);
              }}
              options={divisions.map((d) => ({ label: d.name, value: d.id }))}
            />
          </div>

          {/* Department */}
          <div style={{ width: isMobile ? "100%" : 180 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Department</div>
            <Select
              placeholder="All Departments"
              allowClear
              showSearch
              optionFilterProp="label"
              style={{ width: "100%" }}
              value={selectedDept}
              onChange={(v) => setSelectedDept(v ?? null)}
              options={filteredDepartments.map((d) => ({ label: d.name, value: d.id }))}
            />
          </div>

          {/* Designation */}
          <div style={{ width: isMobile ? "100%" : 180 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Designation</div>
            <Select
              placeholder="All Designations"
              allowClear
              showSearch
              optionFilterProp="label"
              style={{ width: "100%" }}
              value={selectedDesig}
              onChange={(v) => setSelectedDesig(v ?? null)}
              options={designations.map((d) => ({ label: d.name, value: d.id }))}
            />
          </div>

          {/* Search */}
          <div style={{ flex: 1, minWidth: isMobile ? "100%" : 200 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Search</div>
            <Input
              placeholder="Search employee name or ID..."
              prefix={<SearchOutlined style={{ color: "#bfbfbf" }} />}
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              onPressEnter={() => fetchPayslips()}
              allowClear
              style={{ width: "100%", height: "32px" }}
            />
          </div>

          {/* Salary Category */}
          <div style={{ width: isMobile ? "100%" : 180 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Salary Category</div>
            <Select
              placeholder="All Categories"
              allowClear
              showSearch
              optionFilterProp="label"
              style={{ width: "100%" }}
              value={selectedSalaryCategory}
              onChange={(v) => setSelectedSalaryCategory(v ?? null)}
              options={salaryCategories.map((c) => ({ label: c.name, value: c.id }))}
            />
          </div>

          {/* Actions */}
          <div>
            <Space>
              <Button
                type="primary"
                icon={<SearchOutlined />}
                onClick={() => fetchPayslips()}
                loading={loading}
                style={{ height: "32px" }}
                title="Apply"
              >
                {!isMobile && "Apply"}
              </Button>
              <Button
                icon={<ReloadOutlined />}
                onClick={handleReset}
                style={{ height: "32px" }}
              >
                {!isMobile && "Reset"}
              </Button>
            </Space>
          </div>
        </div>
      </Card>

      {/* ── Table Card ─────────────────────────────── */}
      <Card>
        <Table
          columns={columns}
          dataSource={payslips}
          rowKey="id"
          loading={loading}
          pagination={{ pageSize: 10 }}
        />
      </Card>

      {/* ── Payslip Detail Drawer ──────────────────── */}
      <Drawer
        title="Payslip Details"
        width={800}
        open={drawerVisible}
        onClose={() => setDrawerVisible(false)}
        extra={
          <Space>
            <Button icon={<PrinterOutlined />} onClick={() => window.print()}>Print</Button>
            {canDownloadPayslip && (
            <Button
              type="primary"
              icon={<DownloadOutlined />}
              loading={downloading === selectedPayslip?.employee?.empNo}
              onClick={() => handleDownloadWageSlip(selectedPayslip?.employee?.empNo, selectedPayslip?.payMonth)}
            >
              Download PDF
            </Button>
            )}
          </Space>
        }
      >
        {selectedPayslip && (
          <div style={{ padding: "10px 20px" }}>
            <div style={{ textAlign: "center", marginBottom: 30 }}>
              <Title level={3} style={{ margin: 0 }}>{companyName || "Payslip"}</Title>
              <Text>Payslip for the month of {dayjs(selectedPayslip.payMonth).format("MMMM YYYY")}</Text>
            </div>

            <Row gutter={[32, 16]} style={{ marginBottom: 24 }}>
              <Col span={12}>
                <div style={{ display: "flex", justifyContent: "space-between", borderBottom: "1px solid #f0f0f0", paddingBottom: 4 }}>
                  <Text type="secondary">Employee Name:</Text>
                  <Text strong>{selectedPayslip.employee?.firstName} {selectedPayslip.employee?.lastName}</Text>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", borderBottom: "1px solid #f0f0f0", paddingBottom: 4, marginTop: 8 }}>
                  <Text type="secondary">Employee ID:</Text>
                  <Text strong>{selectedPayslip.employee?.empNo}</Text>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", borderBottom: "1px solid #f0f0f0", paddingBottom: 4, marginTop: 8 }}>
                  <Text type="secondary">Branch:</Text>
                  <Text strong>{selectedPayslip.employee?.branch || "N/A"}</Text>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", borderBottom: "1px solid #f0f0f0", paddingBottom: 4, marginTop: 8 }}>
                  <Text type="secondary">Department:</Text>
                  <Text strong>{selectedPayslip.employee?.department || "N/A"}</Text>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", borderBottom: "1px solid #f0f0f0", paddingBottom: 4, marginTop: 8 }}>
                  <Text type="secondary">Designation:</Text>
                  <Text strong>{selectedPayslip.employee?.designation || "N/A"}</Text>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", borderBottom: "1px solid #f0f0f0", paddingBottom: 4, marginTop: 8 }}>
                  <Text type="secondary">Salary Category:</Text>
                  <Text strong>{selectedPayslip.employee?.salaryCategory || "N/A"}</Text>
                </div>
              </Col>
              <Col span={12}>
                <div style={{ display: "flex", justifyContent: "space-between", borderBottom: "1px solid #f0f0f0", paddingBottom: 4 }}>
                  <Text type="secondary">Total Working Days:</Text>
                  <Text strong>{selectedPayslip.workingDays}</Text>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", borderBottom: "1px solid #f0f0f0", paddingBottom: 4, marginTop: 8 }}>
                  <Text type="secondary">Paid Days:</Text>
                  <Text strong>{selectedPayslip.paidDays}</Text>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", borderBottom: "1px solid #f0f0f0", paddingBottom: 4, marginTop: 8 }}>
                  <Text type="secondary">LOP Days:</Text>
                  <Text strong type={selectedPayslip.lopDays > 0 ? "danger" : undefined}>{selectedPayslip.lopDays}</Text>
                </div>
              </Col>
            </Row>

            <Row gutter={32}>
              <Col span={12}>
                <Card size="small" title="EARNINGS" styles={{ header: { backgroundColor: "#fafafa" }, body: { padding: 0 } }}>
                  <Table
                    showHeader={false}
                    pagination={false}
                    dataSource={selectedPayslip.lines?.filter((l: any) => l.lineType === "EARNING")}
                    rowKey="id"
                    columns={[
                      { dataIndex: "variableName", key: "variableName" },
                      { dataIndex: "amount", key: "amount", align: "right", render: (val) => `₹${val.toLocaleString()}` }
                    ]}
                  />
                  <div style={{ padding: "12px 16px", backgroundColor: "#f0f2f5", display: "flex", justifyContent: "space-between", fontWeight: 600 }}>
                    <span>Total Earnings</span>
                    <span>₹{selectedPayslip.grossEarnings?.toLocaleString() || 0}</span>
                  </div>
                </Card>
              </Col>
              <Col span={12}>
                <Card size="small" title="DEDUCTIONS" styles={{ header: { backgroundColor: "#fafafa" }, body: { padding: 0 } }}>
                  <Table
                    showHeader={false}
                    pagination={false}
                    dataSource={selectedPayslip.lines?.filter((l: any) => l.lineType === "DEDUCTION")}
                    rowKey="id"
                    columns={[
                      { dataIndex: "variableName", key: "variableName" },
                      { dataIndex: "amount", key: "amount", align: "right", render: (val) => `₹${val.toLocaleString()}` }
                    ]}
                  />
                  <div style={{ padding: "12px 16px", backgroundColor: "#f0f2f5", display: "flex", justifyContent: "space-between", fontWeight: 600 }}>
                    <span>Total Deductions</span>
                    <span>₹{selectedPayslip.totalDeductions?.toLocaleString() || 0}</span>
                  </div>
                </Card>
              </Col>
            </Row>

            <div style={{ marginTop: 24, padding: "16px 24px", backgroundColor: "#f6ffed", border: "1px solid #b7eb8f", borderRadius: 8 }}>
              <Flex justify="space-between" align="center">
                <Title level={4} style={{ margin: 0, color: "#389e0d" }}>Net Pay</Title>
                <Title level={3} style={{ margin: 0, color: "#389e0d" }}>₹{selectedPayslip.netPay?.toLocaleString() || 0}</Title>
              </Flex>
            </div>
            
            <Divider />
            <div style={{ textAlign: "center" }}>
              <Text type="secondary" style={{ fontSize: 12 }}>This is a computer-generated payslip and does not require a signature.</Text>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
};

export default Payslips;

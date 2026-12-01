import React, { useState, useEffect, useMemo } from "react";
import { formatMoney } from "../../../utils/formatMoney";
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
  Form,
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
import { useAutoSelectSingle } from "../../../hooks/useAutoSelectSingle";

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
    "PAYSLIP:EXPORT",
    "PAYSLIP:VIEW_ALL",
    "PAYSLIP:VIEW_OWN",
  ]);

  const [payslips, setPayslips] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0,
  });
  const [filterForm] = Form.useForm();
  const [departments, setDepartments] = useState<any[]>([]);
  const [designations, setDesignations] = useState<any[]>([]);
  const [divisions, setDivisions] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [genders, setGenders] = useState<any[]>([]);
  const [accommodations, setAccommodations] = useState<any[]>([]);
  const [branchOptions, setBranchOptions] = useState<any[]>([]);

  const [drawerVisible, setDrawerVisible] = useState(false);
  const [selectedPayslip, setSelectedPayslip] = useState<any>(null);
  /** Real company name, so the slip never says "COMPANY NAME" to an employee. */
  const [companyName, setCompanyName] = useState<string>("");
  const [downloading, setDownloading] = useState<string | null>(null);

  useEffect(() => {
    fetchLookups();
    fetchPayslips();
    fetchCompanyName();
  }, []);

  const fetchLookups = async () => {
    try {
      const extractData = (res: any) => {
        if (!res) return [];
        if (Array.isArray(res)) return res;
        if (res.status && res.data) {
          return Array.isArray(res.data) ? res.data : (res.data.content || []);
        }
        if (res.data && Array.isArray(res.data)) return res.data;
        if (res.content && Array.isArray(res.content)) return res.content;
        return [];
      };

      const [deptRes, desigRes, branchRes, divRes, catRes, genderRes, accomRes] = await Promise.all([
        superAdmin.getCommonLookups("DEPT"),
        superAdmin.getCommonLookups("DESG"),
        superAdmin.getActiveBranches(),
        superAdmin.getCommonLookups("DIV"),
        superAdmin.getAllCategories(),
        superAdmin.getCommonLookups("GENDER"),
        superAdmin.getCommonLookups("ACCOMMODATION"),
      ]);

      setDepartments(extractData(deptRes));
      setDesignations(extractData(desigRes));
      setBranchOptions(
        extractData(branchRes).map((b: any) => ({
          label: b.branchName || b.name,
          value: b.branchId ?? b.id,
        }))
      );
      setDivisions(extractData(divRes));

      const categoriesData = extractData(catRes);
      const transformedCategories = categoriesData.map((cat: any) => ({
        ...cat,
        lookupValue: cat.categoryName || cat.name,
        lookupId: cat.categoryId || cat.id,
      }));
      setCategories(transformedCategories);

      const rawGender = extractData(genderRes);
      // Real lookup data only: no invented fallback list.
      setGenders(Array.isArray(rawGender) ? rawGender : []);

      setAccommodations(extractData(accomRes));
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

  const fetchPayslips = async (page?: number, pageSize?: number) => {
    const pageNum = typeof page === "number" ? page : pagination.current;
    const sizeNum = typeof pageSize === "number" ? pageSize : pagination.pageSize;
    setLoading(true);
    try {
      const values = filterForm.getFieldsValue();
      const response = await api.get("salary/payslips", {
        params: {
          empNo: values.searchTerm?.trim() || undefined,
          branchId: values.branchId || undefined,
          divisionId: values.divisionId || undefined,
          departmentId: values.departmentId || undefined,
          designationId: values.designationId || undefined,
          salaryCategoryId: values.salaryCategoryId || undefined,
          gender: values.gender || undefined,
          accommodation: values.accommodation || undefined,
          page: pageNum - 1,
          size: sizeNum,
        }
      });
      if (response.data && response.data.data && response.data.data.content) {
        setPayslips(response.data.data.content);
        setPagination({
          current: pageNum,
          pageSize: sizeNum,
          total: response.data.data.totalElements || response.data.data.content.length,
        });
      } else {
        setPayslips([]);
        setPagination(prev => ({ ...prev, current: 1, total: 0 }));
      }
    } catch (_err: any) {
      toastService.error("Failed to load payslips");
    } finally {
      setLoading(false);
    }
  };

  const handleApplyFilters = () => {
    setPagination(prev => ({ ...prev, current: 1 }));
    fetchPayslips(1, pagination.pageSize);
  };

  const handleReset = () => {
    filterForm.resetFields();
    setTimeout(() => autoSelectSingle(), 0);
    setPagination(prev => ({ ...prev, current: 1 }));
    fetchPayslips(1, pagination.pageSize);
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

  const mapOptions = (list: any[]) =>
    list.map((item) => ({
      label: item.lookupValue || item.name,
      value: item.lookupId || item.id,
    }));

  const departmentOptions = mapOptions(departments);
  const designationOptions = mapOptions(designations);
  const divisionOptions = mapOptions(divisions);
  const salaryCategoryOptions = categories.map((cat: any) => ({
    label: cat.categoryName || cat.lookupValue || cat.name,
    value: cat.categoryId || cat.lookupId || cat.id,
  }));
  const genderOptions = genders.map(g => ({ label: g.lookupValue || g.name, value: g.lookupValue || g.name }));
  const accommodationOptions = mapOptions(accommodations);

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
          ₹{formatMoney(record.netPay, "0.00")}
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


  // Where a filter has only one choice, pick it (no extra requests).
  const autoSelectSingle = useAutoSelectSingle(filterForm, [
    { name: "branchId", options: branchOptions },
    { name: "divisionId", options: divisionOptions },
    { name: "departmentId", options: departmentOptions },
    { name: "designationId", options: designationOptions },
    { name: "salaryCategoryId", options: salaryCategoryOptions },
    { name: "gender", options: genderOptions },
    { name: "accommodation", options: accommodationOptions },
  ]);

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

      {/* Filters Section */}
      <Card style={{ marginBottom: 24 }} styles={{ body: { padding: "16px" } }}>
        <Form form={filterForm} layout="vertical">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '16px' }}>
              <Form.Item name="branchId" label="Branch" style={{ marginBottom: 0 }}>
                <Select placeholder="Branch" allowClear showSearch optionFilterProp="label" options={branchOptions} style={{ width: "100%" }} />
              </Form.Item>
              <Form.Item name="searchTerm" label="Search Employee" style={{ marginBottom: 0 }}>
                <Input
                  placeholder="No or Name"
                  prefix={<SearchOutlined />}
                  onPressEnter={handleApplyFilters}
                  allowClear
                  autoComplete="off"
                  style={{ width: "100%", height: "32px" }}
                />
              </Form.Item>
              <Form.Item name="divisionId" label="Division" style={{ marginBottom: 0 }}>
                <Select placeholder="Division" allowClear showSearch optionFilterProp="label" options={divisionOptions} style={{ width: "100%" }} />
              </Form.Item>
              <Form.Item name="departmentId" label="Department" style={{ marginBottom: 0 }}>
                <Select placeholder="Department" allowClear showSearch optionFilterProp="label" options={departmentOptions} style={{ width: "100%" }} />
              </Form.Item>
              <Form.Item name="designationId" label="Designation" style={{ marginBottom: 0 }}>
                <Select placeholder="Designation" allowClear showSearch optionFilterProp="label" options={designationOptions} style={{ width: "100%" }} />
              </Form.Item>
              <Form.Item name="salaryCategoryId" label="Salary Category" style={{ marginBottom: 0 }}>
                <Select placeholder="Category" allowClear showSearch optionFilterProp="label" options={salaryCategoryOptions} style={{ width: "100%" }} />
              </Form.Item>
              <Form.Item name="gender" label="Gender" style={{ marginBottom: 0 }}>
                <Select placeholder="Gender" allowClear showSearch optionFilterProp="label" options={genderOptions} style={{ width: "100%" }} />
              </Form.Item>
              <Form.Item name="accommodation" label="Accommodation" style={{ marginBottom: 0 }}>
                <Select placeholder="Accommodation" allowClear showSearch optionFilterProp="label" options={accommodationOptions} style={{ width: "100%" }} />
              </Form.Item>
              <Form.Item label={<span style={{ visibility: "hidden" }}>Apply</span>} style={{ marginBottom: 0 }}>
                <Button type="primary" onClick={handleApplyFilters} icon={<SearchOutlined />} block loading={loading}>
                  Apply
                </Button>
              </Form.Item>
              <Form.Item label={<span style={{ visibility: "hidden" }}>Reset</span>} style={{ marginBottom: 0 }}>
                <Button onClick={handleReset} icon={<ReloadOutlined />} block>
                  Reset
                </Button>
              </Form.Item>
          </div>
        </Form>
      </Card>

      {/* ── Table Card ─────────────────────────────── */}
      <Card>
        <Table
          columns={columns}
          dataSource={payslips}
          rowKey="id"
          loading={loading}
          pagination={{
            current: pagination.current,
            pageSize: pagination.pageSize,
            total: pagination.total,
            showSizeChanger: true,
            pageSizeOptions: ["10", "20", "50", "100"],
            showTotal: (total, range) => `${range[0]}-${range[1]} of ${total} payslips`,
            onChange: (page, pageSize) => {
              fetchPayslips(page, pageSize);
            },
            onShowSizeChange: (_current, size) => {
              fetchPayslips(1, size);
            },
          }}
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
                    dataSource={selectedPayslip.lines?.filter((l: any) => l.lineType === "EARNING" || l.lineType === "ALLOWANCE")}
                    rowKey="id"
                    columns={[
                      { dataIndex: "variableName", key: "variableName" },
                      { dataIndex: "amount", key: "amount", align: "right", render: (val) => `₹${formatMoney(val, "0.00")}` }
                    ]}
                  />
                  <div style={{ padding: "12px 16px", backgroundColor: "#f0f2f5", display: "flex", justifyContent: "space-between", fontWeight: 600 }}>
                    <span>Total Earnings</span>
                    <span>₹{formatMoney(selectedPayslip.grossEarnings, "0.00")}</span>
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
                      { dataIndex: "amount", key: "amount", align: "right", render: (val) => `₹${formatMoney(val, "0.00")}` }
                    ]}
                  />
                  <div style={{ padding: "12px 16px", backgroundColor: "#f0f2f5", display: "flex", justifyContent: "space-between", fontWeight: 600 }}>
                    <span>Total Deductions</span>
                    <span>₹{formatMoney(selectedPayslip.totalDeductions, "0.00")}</span>
                  </div>
                </Card>
              </Col>
            </Row>

            <div style={{ marginTop: 24, padding: "16px 24px", backgroundColor: "#f6ffed", border: "1px solid #b7eb8f", borderRadius: 8 }}>
              <Flex justify="space-between" align="center">
                <Title level={4} style={{ margin: 0, color: "#389e0d" }}>Net Pay</Title>
                <Title level={3} style={{ margin: 0, color: "#389e0d" }}>₹{formatMoney(selectedPayslip.netPay, "0.00")}</Title>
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

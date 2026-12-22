import React, { useEffect, useState, useMemo } from "react";
import { useAutoSelectSingle } from "../../../../hooks/useAutoSelectSingle";
import {
  Table,
  Button,
  Card,
  Spin,
  Row,
  Col,
  Typography,
  Breadcrumb,
  Flex,
  Tag,
  Input,
  Select,
  Space,
  Tooltip,
  Popconfirm,
  Grid,
  Form,
} from "antd";
import {
  HomeOutlined,
  ArrowLeftOutlined,
  CalendarOutlined,
  SearchOutlined,
  ReloadOutlined,
  EyeOutlined,
  EditOutlined,
  SyncOutlined,
  CalculatorOutlined,
  UndoOutlined,
  InfoCircleOutlined,
} from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import { useNavigate } from "react-router-dom";
import { bonusCalculationService, superAdmin } from "../../../../services/api.services";
import toastService from "../../../../utils/toastService";
import { usePageTitle } from "../../../../hooks/usePageTitle";
import ViewBonusHistoryModal from "./Dialog/ViewBonusHistoryModal";
import EditOpeningSalaryModal from "./Dialog/EditOpeningSalaryModal";
import { useAuth } from "../../../../route/AppContext";
import { isFullSupport } from "../../../../utils/account";
import "./BonusCalculation.css";

const { Title, Text } = Typography;
const { Option } = Select;
const { useBreakpoint } = Grid;

export interface BonusCalculationRow {
  id: number;
  empNo: string;
  empName: string;
  dateOfJoining: string;
  department: string;
  designation: string;
  branchName: string;
  companyName: string;
  companyId: number;
  salaryCategoryName: string;
  calculationYear: number;
  fromMonth: string;
  toMonth: string;
  openingEarningSalary: number;
  totalEarningSalary: number;
  totalWorkedDays?: number;
  bonusPercentage: number;
  exGratiaPercentage: number;
  bonusAmount: number;
  exGratiaAmount: number;
  paidAmount: number;
  status: string;
  isPaid: boolean;
  calculationDate?: string;
  isManuallyEdited: boolean;
  remarks?: string;
  openingNotAllowed?: boolean;
  openingNotAllowedReason?: string;
}

const BonusCalculation: React.FC = () => {
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  usePageTitle("Bonus");
  const navigate = useNavigate();
  const { user } = useAuth();
  // An opening salary is entered once; only full support can correct it afterwards.
  // Nobody can add one for an employee who joined after the opening month.
  const isOpeningLocked = (record: BonusCalculationRow) =>
    !!record.openingNotAllowed ||
    (Number(record.openingEarningSalary || 0) > 0 && !isFullSupport(user));

  const currentYear = new Date().getFullYear();
  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  const [selectedCompany, setSelectedCompany] = useState<number | undefined>(undefined);

  const [loading, setLoading] = useState<boolean>(false);
  const [calculating, setCalculating] = useState<boolean>(false);
  const [resetting, setResetting] = useState<boolean>(false);
  const [records, setRecords] = useState<BonusCalculationRow[]>([]);
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);

  // Filters
  const [filterForm] = Form.useForm();

  // Lookups
  const [companies, setCompanies] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [divisions, setDivisions] = useState<{ id: number; name: string }[]>([]);
  const [departments, setDepartments] = useState<{ id: number; name: string; parentId?: number }[]>([]);
  const [designations, setDesignations] = useState<{ id: number; name: string }[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [genders, setGenders] = useState<any[]>([]);
  const [accommodations, setAccommodations] = useState<any[]>([]);

  // Pagination
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 50,
    total: 0,
  });

  // Modals
  const [viewModalOpen, setViewModalOpen] = useState(false);
  const [viewRecordId, setViewRecordId] = useState<number | null>(null);

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editRecord, setEditRecord] = useState<BonusCalculationRow | null>(null);

  useEffect(() => {
    loadLookups();
  }, []);

  useEffect(() => {
    if (selectedCompany != null) {
      setSelectedRowKeys([]);
      fetchBonusRecords(1, pagination.pageSize);
    }
  }, [selectedCompany, selectedYear]);

  const extractApiData = (response: any): any => {
    if (!response) return [];
    if (Array.isArray(response)) return response;
    if (Array.isArray(response?.content)) return response.content;
    if (Array.isArray(response?.data?.content)) return response.data.content;
    if (Array.isArray(response?.data?.data)) return response.data.data;
    if (Array.isArray(response?.data)) return response.data;
    if (response?.result !== undefined) return response.result;
    if (response?.data !== undefined) return response.data;
    return response;
  };

  const processLookup = (res: any): { id: number; name: string; parentId?: number }[] => {
    const raw = extractApiData(res);
    return Array.isArray(raw)
      ? raw
          .map((item: any) => ({
            id: item.lookupId ?? item.id ?? item.value,
            name: item.lookupValue ?? item.name ?? item.label ?? item.value,
            parentId: item.parentId || item.parentLookupId || item.divId || item.divisionId || item.parentLookup?.lookupId,
          }))
          .filter((item: any) => item.id != null && item.name != null)
      : [];
  };

  const loadLookups = async () => {
    try {
      const [compRes, branchRes, catRes, divRes, deptRes, desgRes, genderRes, accomRes] = await Promise.allSettled([
        superAdmin.getCompanies(),
        superAdmin.getActiveBranches(),
        superAdmin.getAllCategories(),
        superAdmin.getCommonLookups("DIV"),
        superAdmin.getCommonLookups("DEPT"),
        superAdmin.getCommonLookups("DESG"),
        superAdmin.getCommonLookups("GENDER"),
        superAdmin.getCommonLookups("ACCOMMODATION"),
      ]);

      if (compRes.status === "fulfilled") {
        const compList = extractApiData(compRes.value);
        setCompanies(compList);
        if (compList.length > 0 && selectedCompany === undefined) {
          setSelectedCompany(compList[0].companyId || compList[0].id);
        }
      }

      if (branchRes.status === "fulfilled") {
        setBranches(extractApiData(branchRes.value));
      }

      if (catRes.status === "fulfilled") {
        setCategories(extractApiData(catRes.value));
      }

      if (divRes.status === "fulfilled") {
        setDivisions(processLookup(divRes.value));
      }

      if (deptRes.status === "fulfilled") {
        setDepartments(processLookup(deptRes.value));
      }

      if (desgRes.status === "fulfilled") {
        setDesignations(processLookup(desgRes.value));
      }

      if (genderRes.status === "fulfilled") {
        const rawGender = extractApiData(genderRes.value);
        if (Array.isArray(rawGender) && rawGender.length > 0) {
          setGenders(rawGender);
        } else {
          setGenders([]); // lookup unavailable: show no gender filter rather than invented ids
        }
      } else {
        setGenders([]);
      }

      if (accomRes.status === "fulfilled") {
        setAccommodations(extractApiData(accomRes.value));
      }
    } catch (err) {
      console.error("Error loading lookups:", err);
    }
  };

  const fetchBonusRecords = async (
    page: number = 1,
    size: number = pagination.pageSize
  ) => {
    if (!selectedCompany) return;
    setLoading(true);
    try {
      const values = filterForm.getFieldsValue();
      const params: any = {
        companyId: selectedCompany,
        year: selectedYear,
        branchId: values.branchId,
        divisionId: values.divisionId,
        departmentId: values.departmentId,
        designationId: values.designationId,
        salaryCategoryId: values.salaryCategoryId,
        gender: values.gender,
        accommodationId: values.accommodation,
        searchTerm: values.searchTerm?.trim() || undefined,
        page: page - 1,
        size,
        sortBy: "id",
        sortDir: "asc",
      };

      const res = await bonusCalculationService.getBonusList(params);
      if (res?.status === "success" && res.data) {
        setRecords(res.data.content || []);
        setPagination({
          current: (res.data.currentPage || 0) + 1,
          pageSize: res.data.pageSize || size,
          total: res.data.totalElements || 0,
        });
      } else {
        setRecords([]);
        setPagination({ current: 1, pageSize: size, total: 0 });
      }
    } catch (err: any) {
      toastService.error(err || "Failed to load Bonus records");
      setRecords([]);
    } finally {
      setLoading(false);
    }
  };

  const handleApplyFilters = () => {
    fetchBonusRecords(1, pagination.pageSize);
  };

  const handleReset = () => {
    filterForm.resetFields();
    setTimeout(() => autoSelectSingle(), 0);
    fetchBonusRecords(1, pagination.pageSize);
  };

  const handleCalculateSelected = async () => {
    if (selectedRowKeys.length === 0 || !selectedCompany) {
      toastService.warning("Please select at least one employee to calculate");
      return;
    }

    setCalculating(true);
    try {
      const selectedEmpNos = records
        .filter((r) => selectedRowKeys.includes(r.id))
        .map((r) => r.empNo);

      await bonusCalculationService.calculatePayout({
        calculationYear: selectedYear,
        companyId: selectedCompany,
        empNos: selectedEmpNos,
      });

      toastService.success(`Successfully calculated bonus for ${selectedEmpNos.length} employee(s)`);
      setSelectedRowKeys([]);
      fetchBonusRecords(pagination.current, pagination.pageSize);
    } catch (err: any) {
      toastService.error(err || "Failed to calculate bonus");
    } finally {
      setCalculating(false);
    }
  };

  const handleResetPayoutSelected = async () => {
    if (selectedRowKeys.length === 0 || !selectedCompany) {
      toastService.warning("Please select at least one employee to reset");
      return;
    }

    setResetting(true);
    try {
      const selectedEmpNos = records
        .filter((r) => selectedRowKeys.includes(r.id))
        .map((r) => r.empNo);

      await bonusCalculationService.resetPayout({
        calculationYear: selectedYear,
        companyId: selectedCompany,
        empNos: selectedEmpNos,
      });

      toastService.success(`Reset bonus calculation for ${selectedEmpNos.length} employee(s). Paid amount set to ₹0.00.`);
      setSelectedRowKeys([]);
      fetchBonusRecords(pagination.current, pagination.pageSize);
    } catch (err: any) {
      toastService.error(err || "Failed to reset payout");
    } finally {
      setResetting(false);
    }
  };

  const handleSyncAll = async () => {
    if (!selectedCompany) return;
    setCalculating(true);
    try {
      const count = await bonusCalculationService.calculateBonus({
        companyId: selectedCompany,
        calculationYear: selectedYear,
      });
      toastService.success(`Bonus recalculated and synced for employees`);
      setSelectedRowKeys([]);
      fetchBonusRecords(pagination.current, pagination.pageSize);
    } catch (err: any) {
      toastService.error(err || "Failed to recalculate bonus");
    } finally {
      setCalculating(false);
    }
  };


  const columns: ColumnsType<BonusCalculationRow> = [
    {
      title: "EMP ID",
      dataIndex: "empNo",
      key: "empNo",
      width: 120,
    },
    {
      title: "NAME",
      dataIndex: "empName",
      key: "empName",
      width: 170,
    },
    {
      title: "DEPARTMENT",
      dataIndex: "department",
      key: "department",
      width: 140,
      render: (val: string) => (val && val !== "-" ? val : "-"),
    },
    {
      title: "DESIGNATION",
      dataIndex: "designation",
      key: "designation",
      width: 140,
      render: (val: string) => (val && val !== "-" ? val : "-"),
    },
    {
      title: "DATE OF JOINING",
      dataIndex: "dateOfJoining",
      key: "dateOfJoining",
      width: 130,
      render: (val) => val || "-",
    },
    {
      title: (
        <Space size={4} style={{ whiteSpace: "nowrap" }}>
          <span>WORKED DAYS</span>
          <Tooltip title="Total worked days (Present, On-Duty, and Holiday Worked) aggregated from payroll runs">
            <InfoCircleOutlined style={{ color: "#8c8c8c", cursor: "pointer", fontSize: 12 }} />
          </Tooltip>
        </Space>
      ),
      dataIndex: "totalWorkedDays",
      key: "totalWorkedDays",
      width: 130,
      render: (val) =>
        val != null && Number(val) > 0 ? `${Number(val).toFixed(1)} days` : "-",
    },
    {
      title: (
        <Space size={4} style={{ whiteSpace: "nowrap" }}>
          <span>TOTAL EARNING SALARY</span>
          <Tooltip title="Sum of monthly earnings for variables enabled for Bonus in Master Settings (Basic + DA)">
            <InfoCircleOutlined style={{ color: "#8c8c8c", cursor: "pointer", fontSize: 12 }} />
          </Tooltip>
        </Space>
      ),
      dataIndex: "totalEarningSalary",
      key: "totalEarningSalary",
      width: 190,
      render: (val) =>
        `₹${Number(val || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
    },
    {
      title: "BONUS %",
      dataIndex: "bonusPercentage",
      key: "bonusPercentage",
      width: 90,
      render: (val) => `${Number(val || 0).toFixed(2)}%`,
    },
    {
      title: "EX-GRATIA %",
      dataIndex: "exGratiaPercentage",
      key: "exGratiaPercentage",
      width: 100,
      render: (val) => `${Number(val || 0).toFixed(2)}%`,
    },
    {
      title: "STATUS",
      dataIndex: "status",
      key: "status",
      width: 110,
      render: (status, record) => {
        if (record.isPaid || status === "CALCULATED" || status === "PAID") {
          return <Tag color="green">CALCULATED</Tag>;
        }
        return <Tag color="orange">PENDING</Tag>;
      },
    },
    {
      title: "PAID AMOUNT",
      dataIndex: "paidAmount",
      key: "paidAmount",
      width: 130,
      render: (val) =>
        `₹${Number(val || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
    },
    {
      title: "ACTIONS",
      key: "actions",
      width: 90,
      render: (_: any, record) => (
        <Space size="small">
          <Tooltip title="View 12-Month Breakdown">
            <Button
              type="text"
              size="small"
              icon={<EyeOutlined />}
              onClick={() => {
                setViewRecordId(record.id);
                setViewModalOpen(true);
              }}
            />
          </Tooltip>
          <Tooltip
            title={
              record.openingNotAllowed
                ? record.openingNotAllowedReason
                : isOpeningLocked(record)
                ? "Opening salary is already saved. Contact support to correct it."
                : "Edit Opening Salary"
            }
          >
            <Button
              type="text"
              size="small"
              icon={<EditOutlined />}
              disabled={isOpeningLocked(record)}
              onClick={() => {
                setEditRecord(record);
                setEditModalOpen(true);
              }}
            />
          </Tooltip>
        </Space>
      ),
    },
  ];

  const rowSelection = {
    selectedRowKeys,
    onChange: (keys: React.Key[]) => setSelectedRowKeys(keys),
  };

  const yearOptions = [];
  for (let y = currentYear - 3; y <= currentYear + 1; y++) {
    yearOptions.push(y);
  }

  const mapOptions = (list: any[]) =>
    list.map((item) => ({
      label: item.lookupValue || item.name,
      value: item.lookupId || item.id,
    }));

  const branchOptions = branches.map((b: any) => ({
    label: b.branchName
      ? `${b.branchName}${b.branchCode ? ` (${b.branchCode})` : ""}`
      : b.name || b.branchName,
    value: b.branchId || b.id,
  }));
  const divisionOptions = mapOptions(divisions);
  const departmentOptions = mapOptions(departments);
  const designationOptions = mapOptions(designations);
  const salaryCategoryOptions = categories.map((c: any) => ({
    label: c.categoryName || c.name,
    value: c.categoryId || c.id,
  }));
  const genderOptions = genders.map(g => ({ label: g.lookupValue || g.name, value: g.lookupValue || g.name }));
  const accommodationOptions = mapOptions(accommodations);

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
    <div className="bonus-calc-container" style={{ padding: isMobile ? 16 : 24 }}>
      {/* ── Header ── */}
      <Row gutter={[16, 16]} align="middle" style={{ marginBottom: 24 }}>
        <Col span={24}>
          {isMobile ? (
            <Flex vertical gap="middle">
              <Flex justify="space-between" align="center" wrap="wrap" gap="small">
                <Flex align="center" gap="large">
                  <span
                    onClick={() => navigate(-1)}
                    style={{ cursor: "pointer", color: "black", display: "flex", alignItems: "center", gap: "8px", fontSize: "16px", fontWeight: 500 }}
                  >
                    <ArrowLeftOutlined /> Back
                  </span>
                  <div>
                    <Title level={3} style={{ margin: 0 }}>
                      Bonus
                    </Title>
                    <Breadcrumb
                      style={{ marginTop: 4 }}
                      items={[
                        { title: <HomeOutlined />, onClick: () => navigate("/") },
                        { title: "Salary", onClick: () => navigate("/salary") },
                        { title: "Bonus" },
                      ]}
                    />
                  </div>
                </Flex>
                <Space>
                  <Select
                    value={selectedYear}
                    onChange={(val) => {
                      setSelectedYear(val);
                    }}
                    style={{ width: 110, height: 32 }}
                    suffixIcon={<CalendarOutlined />}
                    options={yearOptions.map((y) => ({
                      label: `${y}`,
                      value: y,
                    }))}
                  />
                  <Button
                    type="primary"
                    icon={<SyncOutlined spin={calculating} />}
                    onClick={handleSyncAll}
                    loading={calculating}
                    size="small"
                  >
                    Sync &amp; Recalculate
                  </Button>
                </Space>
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
                    Bonus
                  </Title>
                  <Breadcrumb
                    style={{ marginTop: 4 }}
                    items={[
                      { title: <HomeOutlined />, onClick: () => navigate("/") },
                      { title: "Salary", onClick: () => navigate("/salary") },
                      { title: "Bonus" },
                    ]}
                  />
                </div>
              </Flex>
              <Space>
                <Select
                  value={selectedYear}
                  onChange={(val) => {
                    setSelectedYear(val);
                  }}
                  style={{ width: 110, height: 32 }}
                  suffixIcon={<CalendarOutlined />}
                  options={yearOptions.map((y) => ({
                    label: `${y}`,
                    value: y,
                  }))}
                />
                <Button
                  type="primary"
                  icon={<SyncOutlined spin={calculating} />}
                  onClick={handleSyncAll}
                  loading={calculating}
                  style={{ height: 32 }}
                >
                  Sync &amp; Recalculate
                </Button>
              </Space>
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

      {/* Table Card */}
      <Card>
        {/* Card Header / Toolbar */}
        <Flex
          justify="space-between"
          align="center"
          wrap="wrap"
          gap="middle"
          style={{ marginBottom: 16 }}
        >
          <Flex align="center" gap="small">
            <Text strong style={{ fontSize: 16 }}>
              Employee Bonus Register ({selectedYear})
            </Text>
            {selectedRowKeys.length > 0 && (
              <Tag color="blue" style={{ marginLeft: 8 }}>
                {selectedRowKeys.length} selected
              </Tag>
            )}
          </Flex>

          {/* Top-Right Calculate & Reset buttons */}
          <Space wrap>
            <Button
              type="primary"
              icon={<CalculatorOutlined />}
              loading={calculating}
              onClick={handleCalculateSelected}
            >
              Calculate {selectedRowKeys.length > 0 ? `(${selectedRowKeys.length})` : ""}
            </Button>

            {selectedRowKeys.length > 0 ? (
              <Popconfirm
                title="Reset Calculation"
                description={`Are you sure you want to reset bonus calculation for ${selectedRowKeys.length} selected employee(s)? Paid amount will be set back to ₹0.00.`}
                onConfirm={handleResetPayoutSelected}
                okText="Yes, Reset"
                cancelText="Cancel"
              >
                <Button
                  danger
                  icon={<UndoOutlined />}
                  loading={resetting}
                >
                  Reset ({selectedRowKeys.length})
                </Button>
              </Popconfirm>
            ) : (
              <Button
                icon={<UndoOutlined />}
                loading={resetting}
                onClick={() => toastService.warning("Please select at least one employee to reset")}
              >
                Reset
              </Button>
            )}
          </Space>
        </Flex>

        <Table
          rowKey="id"
          rowSelection={rowSelection}
          columns={columns}
          dataSource={records}
          loading={loading}
          pagination={{
            current: pagination.current,
            pageSize: pagination.pageSize,
            total: pagination.total,
            showSizeChanger: true,
            pageSizeOptions: ["10", "20", "50", "100"],
            showTotal: (total, range) => `${range[0]}-${range[1]} of ${total} records`,
            onChange: (page, pageSize) =>
              fetchBonusRecords(
                page,
                pageSize
              ),
          }}
          scroll={{ x: 1500 }}
        />
      </Card>

      {/* Modals */}
      <ViewBonusHistoryModal
        open={viewModalOpen}
        recordId={viewRecordId}
        onCancel={() => {
          setViewModalOpen(false);
          setViewRecordId(null);
        }}
      />

      <EditOpeningSalaryModal
        open={editModalOpen}
        record={editRecord}
        onCancel={() => {
          setEditModalOpen(false);
          setEditRecord(null);
        }}
        onSuccess={() => fetchBonusRecords(pagination.current, pagination.pageSize)}
      />
    </div>
  );
};

export default BonusCalculation;

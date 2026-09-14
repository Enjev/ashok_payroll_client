import React, { useState, useEffect, useMemo } from "react";
import {
  Row,
  Col,
  Card,
  Table,
  Button,
  DatePicker,
  Select,
  Input,
  Typography,
  Space,
  Tag,
  message,
  Popconfirm,
  Breadcrumb,
  Flex,
  Tooltip,
  Statistic,
  Grid,
} from "antd";
import {
  SyncOutlined,
  CheckCircleOutlined,
  UndoOutlined,
  HomeOutlined,
  ArrowLeftOutlined,
  CalculatorOutlined,
  TeamOutlined,
  ClockCircleOutlined,
  CheckOutlined,
  ReloadOutlined,
  SearchOutlined,
} from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import dayjs from "dayjs";
import { attendanceService, superAdmin } from "../../../services/api.services";
import "./MonthlySummary.css";

const { Title, Text } = Typography;
const { useBreakpoint } = Grid;

interface MonthlySummaryData {
  monthlySummaryId: number;
  empNo: string;
  empName: string;
  branchId?: number;
  branchName: string;
  divisionId?: number;
  divisionName?: string;
  departmentId?: number;
  departmentName?: string;
  designationId?: number;
  designationName?: string;
  salaryCategoryId?: number;
  salaryCategoryName?: string;
  gender?: string;
  accommodationId?: number;
  accommodationName?: string;
  totalWorkingDays: number;
  presentDays: number;
  absentDays: number;
  leaveDays: number;
  holidayDays: number;
  holidayWorkedDays?: number;
  weekOffDays?: number;
  onDutyDays?: number;
  halfDayCount?: number;
  totalWorkHours?: number;
  lopDays: number;
  status: string;
  unresolvedActionCount: number;
  finalizedAt?: string;
  finalizedBy?: string;
}

export const MonthlySummary: React.FC = () => {
  const navigate = useNavigate();
  const screens = useBreakpoint();
  const isMobile = !screens.md;

  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<MonthlySummaryData[]>([]);
  const [selectedMonth, setSelectedMonth] = useState<dayjs.Dayjs>(dayjs().subtract(1, 'month'));
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);

  // Lookup lists
  const [branches, setBranches] = useState<any[]>([]);
  const [divisions, setDivisions] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [designations, setDesignations] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [genders, setGenders] = useState<any[]>([]);
  const [accommodations, setAccommodations] = useState<any[]>([]);

  // Filter input states
  const [selectedBranch, setSelectedBranch] = useState<number | null>(null);
  const [selectedDivision, setSelectedDivision] = useState<number | null>(null);
  const [selectedDept, setSelectedDept] = useState<number | null>(null);
  const [selectedDesignation, setSelectedDesignation] = useState<number | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
  const [selectedGender, setSelectedGender] = useState<string | null>(null);
  const [selectedAccommodation, setSelectedAccommodation] = useState<number | null>(null);
  const [searchTerm, setSearchTerm] = useState<string>("");

  // Applied filters (updated on Apply/Reset)
  const [appliedFilters, setAppliedFilters] = useState<{
    branch: number | null;
    division: number | null;
    dept: number | null;
    designation: number | null;
    category: number | null;
    gender: string | null;
    accommodation: number | null;
    search: string;
  }>({
    branch: null,
    division: null,
    dept: null,
    designation: null,
    category: null,
    gender: null,
    accommodation: null,
    search: "",
  });

  // Cache of employee metadata keyed by empNo
  const [employeeMap, setEmployeeMap] = useState<Map<string, any>>(new Map());

  const processLookup = (res: any) => {
    const raw = (() => {
      if (!res) return [];
      if (Array.isArray(res)) return res;
      if (res.data !== undefined && Array.isArray(res.data)) return res.data;
      if (res.data?.content && Array.isArray(res.data.content)) return res.data.content;
      return [];
    })();
    return raw
      .map((item: any) => ({
        id: item.lookupId ?? item.id ?? item.value,
        name: item.lookupValue ?? item.name ?? item.label ?? item.value,
        parentId: item.parentId || item.parentLookupId || item.divId || item.divisionId || item.parentLookup?.lookupId,
      }))
      .filter((item: any) => item.id != null && item.name != null);
  };

  const loadLookups = async () => {
    try {
      const [branchRes, divRes, deptRes, desigRes, catRes, genderRes, accomRes, empRes] = await Promise.allSettled([
        superAdmin.getActiveBranches(),
        superAdmin.getCommonLookups("DIV"),
        superAdmin.getCommonLookups("DEPT"),
        superAdmin.getCommonLookups("DESIG"),
        superAdmin.getAllCategories(),
        superAdmin.getCommonLookups("GENDER"),
        superAdmin.getCommonLookups("ACCOMMODATION"),
        superAdmin.getAllEmployees({ gridProperties: { pageNumber: 1, pageSize: 5000 } }),
      ]);

      if (branchRes.status === "fulfilled" && branchRes.value) {
        const raw = (() => {
          const r = branchRes.value;
          if (Array.isArray(r)) return r;
          if (r?.data && Array.isArray(r.data)) return r.data;
          return [];
        })();
        setBranches(raw.map((b: any) => ({ id: b.branchId || b.id, name: b.branchName || b.name })));
      }

      if (divRes.status === "fulfilled") setDivisions(processLookup(divRes.value));
      if (deptRes.status === "fulfilled") setDepartments(processLookup(deptRes.value));
      if (desigRes.status === "fulfilled") setDesignations(processLookup(desigRes.value));

      if (catRes.status === "fulfilled" && catRes.value) {
        const raw = (() => {
          const r = catRes.value;
          if (Array.isArray(r)) return r;
          if (r?.data && Array.isArray(r.data)) return r.data;
          return [];
        })();
        setCategories(raw.map((c: any) => ({ id: c.id, name: c.categoryName })));
      }

      if (genderRes.status === "fulfilled") setGenders(processLookup(genderRes.value));
      if (accomRes.status === "fulfilled") setAccommodations(processLookup(accomRes.value));

      const mapping = new Map<string, any>();
      if (empRes.status === "fulfilled" && empRes.value) {
        const list = empRes.value.content || empRes.value.data?.content || [];
        list.forEach((e: any) => {
          if (e.empNo) {
            mapping.set(e.empNo.trim().toUpperCase(), e);
          }
        });
        setEmployeeMap(mapping);
      }

      fetchSummaries(selectedMonth, mapping);
    } catch (err) {
      console.error("Error loading lookups:", err);
    }
  };

  useEffect(() => {
    loadLookups();
  }, []);

  // Filter departments by selected division
  const filteredDepartments = useMemo(() => {
    if (!selectedDivision) return departments;
    return departments.filter((d) => d.parentId === selectedDivision);
  }, [departments, selectedDivision]);

  const fetchSummaries = async (month: dayjs.Dayjs, activeEmpMap?: Map<string, any>) => {
    setLoading(true);
    try {
      const year = month.year();
      const monthNum = month.month() + 1;
      const res = await attendanceService.getMonthlyAttendanceSummaries(year, monthNum);
      const rawList = (res && res.data) ? res.data : [];
      const mapToUse = activeEmpMap || employeeMap;

      const enriched = rawList.map((rec: MonthlySummaryData) => {
        const emp = mapToUse.get(rec.empNo?.trim().toUpperCase());
        return {
          ...rec,
          branchId: rec.branchId || emp?.branchId,
          divisionId: emp?.divisionId,
          departmentId: emp?.departmentId,
          designationId: emp?.designationId,
          salaryCategoryId: emp?.categoryId,
          gender: emp?.gender,
          accommodationId: emp?.accommodationId,
        };
      });

      setData(enriched);
    } catch (err: any) {
      message.error(err || "Failed to fetch summaries");
      setData([]);
    } finally {
      setLoading(false);
      setSelectedRowKeys([]);
    }
  };

  useEffect(() => {
    fetchSummaries(selectedMonth);
  }, [selectedMonth]);

  const handleApplyFilters = () => {
    setAppliedFilters({
      branch: selectedBranch,
      division: selectedDivision,
      dept: selectedDept,
      designation: selectedDesignation,
      category: selectedCategory,
      gender: selectedGender,
      accommodation: selectedAccommodation,
      search: searchTerm,
    });
  };

  const handleResetFilters = () => {
    setSelectedBranch(null);
    setSelectedDivision(null);
    setSelectedDept(null);
    setSelectedDesignation(null);
    setSelectedCategory(null);
    setSelectedGender(null);
    setSelectedAccommodation(null);
    setSearchTerm("");
    setAppliedFilters({
      branch: null,
      division: null,
      dept: null,
      designation: null,
      category: null,
      gender: null,
      accommodation: null,
      search: "",
    });
  };

  // Client-side filtering ensures instant accuracy if backend hasn't reloaded yet
  const displayedData = useMemo(() => {
    return data.filter((item) => {
      if (appliedFilters.branch && item.branchId && item.branchId !== appliedFilters.branch) {
        return false;
      }
      if (appliedFilters.division && item.divisionId && item.divisionId !== appliedFilters.division) {
        return false;
      }
      if (appliedFilters.dept && item.departmentId && item.departmentId !== appliedFilters.dept) {
        return false;
      }
      if (appliedFilters.designation && item.designationId && item.designationId !== appliedFilters.designation) {
        return false;
      }
      if (appliedFilters.category && item.salaryCategoryId && item.salaryCategoryId !== appliedFilters.category) {
        return false;
      }
      if (appliedFilters.gender && item.gender) {
        if (item.gender.toLowerCase() !== appliedFilters.gender.toLowerCase()) {
          return false;
        }
      }
      if (appliedFilters.accommodation && item.accommodationId && item.accommodationId !== appliedFilters.accommodation) {
        return false;
      }
      if (appliedFilters.search) {
        const q = appliedFilters.search.toLowerCase().trim();
        const matchEmpNo = item.empNo?.toLowerCase().includes(q);
        const matchName = item.empName?.toLowerCase().includes(q);
        if (!matchEmpNo && !matchName) return false;
      }
      return true;
    });
  }, [data, appliedFilters]);

  // Statistics derived from filtered records
  const totalCount = displayedData.length;
  const finalizedCount = displayedData.filter((d) => d.status === "FINALIZED").length;
  const draftCount = displayedData.filter((d) => d.status !== "FINALIZED").length;

  const handleConsolidateAll = async () => {
    setLoading(true);
    try {
      const year = selectedMonth.year();
      const monthNum = selectedMonth.month() + 1;
      const res = await attendanceService.consolidateMonthlySummariesAll(year, monthNum);
      if (res && res.status) {
        message.success(res.message || "Consolidation successful");
        fetchSummaries(selectedMonth);
      }
    } catch (err: any) {
      message.error(err || "Failed to consolidate attendance");
      setLoading(false);
    }
  };

  const handleConsolidateOne = async (empNo: string) => {
    setLoading(true);
    try {
      const year = selectedMonth.year();
      const monthNum = selectedMonth.month() + 1;
      const res = await attendanceService.consolidateMonthlySummaryOne(empNo, year, monthNum);
      if (res && res.status) {
        message.success(res.message || `Consolidated for ${empNo}`);
        fetchSummaries(selectedMonth);
      }
    } catch (err: any) {
      message.error(err || "Failed to consolidate employee");
      setLoading(false);
    }
  };

  const handleFinalizeAll = async () => {
    setLoading(true);
    try {
      const year = selectedMonth.year();
      const monthNum = selectedMonth.month() + 1;
      const res = await attendanceService.finalizeAllMonthlySummaries(year, monthNum);
      if (res && res.status) {
        if (res.data && res.data.length > 0) {
          message.warning(`Finalized successfully, but skipped ${res.data.length} employees due to unresolved anomalies.`);
        } else {
          message.success(res.message || "All DRAFT records finalized");
        }
        fetchSummaries(selectedMonth);
      }
    } catch (err: any) {
      message.error(err || "Failed to finalize attendance");
      setLoading(false);
    }
  };

  const handleFinalizeOne = async (id: number) => {
    setLoading(true);
    try {
      const res = await attendanceService.finalizeMonthlySummary(id);
      if (res && res.status) {
        message.success("Record finalized successfully");
        fetchSummaries(selectedMonth);
      }
    } catch (err: any) {
      message.error(err || "Failed to finalize record");
      setLoading(false);
    }
  };

  const handleUnfinalizeOne = async (id: number) => {
    setLoading(true);
    try {
      const res = await attendanceService.unfinalizeMonthlySummary(id);
      if (res && res.status) {
        message.success("Record reverted to DRAFT");
        fetchSummaries(selectedMonth);
      }
    } catch (err: any) {
      message.error(err || "Failed to unfinalize record");
      setLoading(false);
    }
  };

  const columns = [
    {
      title: "Emp No",
      dataIndex: "empNo",
      key: "empNo",
      width: 100,
      render: (text: string) => <strong>{text}</strong>,
    },
    {
      title: "Employee Name",
      dataIndex: "empName",
      key: "empName",
      width: 200,
    },
    {
      title: "Branch",
      dataIndex: "branchName",
      key: "branchName",
      width: 150,
    },
    {
      title: "Present",
      dataIndex: "presentDays",
      key: "presentDays",
      align: "center" as const,
      width: 90,
      render: (val: number) => <Tag color="green">{val}</Tag>,
    },
    {
      title: "Absent",
      dataIndex: "absentDays",
      key: "absentDays",
      align: "center" as const,
      width: 90,
      render: (val: number) => val > 0 ? <Tag color="red">{val}</Tag> : val,
    },
    {
      title: "Leave",
      dataIndex: "leaveDays",
      key: "leaveDays",
      align: "center" as const,
      width: 90,
      render: (val: number) => val > 0 ? <Tag color="blue">{val}</Tag> : val,
    },
    {
      title: "LOP",
      dataIndex: "lopDays",
      key: "lopDays",
      align: "center" as const,
      width: 90,
      render: (val: number) => val > 0 ? <Tag color="volcano">{val}</Tag> : val,
    },
    {
      title: "Status",
      dataIndex: "status",
      key: "status",
      align: "center" as const,
      width: 120,
      render: (status: string, record: MonthlySummaryData) => {
        if (status === "FINALIZED") return <Tag color="success">FINALIZED</Tag>;
        if (record.unresolvedActionCount > 0) return <Tag color="error">BLOCKED</Tag>;
        return <Tag color="default">DRAFT</Tag>;
      },
    },
    {
      title: "Action",
      key: "action",
      width: 200,
      render: (_: any, record: MonthlySummaryData) => (
        <Space>
          {record.status === "FINALIZED" ? (
            <Popconfirm
              title="Revert to DRAFT?"
              description="This allows re-consolidation. Will fail if payroll is already run."
              onConfirm={() => handleUnfinalizeOne(record.monthlySummaryId)}
            >
              <Button size="small" type="dashed" danger icon={<UndoOutlined />}>
                Unfinalize
              </Button>
            </Popconfirm>
          ) : (
            <>
              <Tooltip title="Re-aggregate from daily records">
                <Button 
                  size="small" 
                  icon={<SyncOutlined />} 
                  onClick={() => handleConsolidateOne(record.empNo)}
                />
              </Tooltip>
              <Popconfirm
                title="Finalize Record?"
                description="This locks the record for payroll."
                onConfirm={() => handleFinalizeOne(record.monthlySummaryId)}
                disabled={record.unresolvedActionCount > 0}
              >
                <Button 
                  size="small" 
                  type="primary" 
                  icon={<CheckCircleOutlined />}
                  disabled={record.unresolvedActionCount > 0}
                >
                  Finalize
                </Button>
              </Popconfirm>
            </>
          )}
        </Space>
      ),
    },
  ];

  return (
    <div className="monthly-summary-container">
      {/* Header Row */}
      <Row className="summary-header-row" align="middle" justify="space-between" gutter={[16, 16]}>
        <Col xs={24}>
          {isMobile ? (
            <Flex vertical gap="middle">
              <Flex justify="space-between" align="center" wrap="wrap" gap="small">
                <span onClick={() => navigate(-1)} className="summary-back-link">
                  <ArrowLeftOutlined /> Back
                </span>
                <Space size="middle" wrap>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, background: "#ffffff", padding: "4px 8px", borderRadius: 8, border: "1px solid #cbd5e1" }}>
                    <Text strong style={{ color: "#334155", fontSize: 12 }}>Month:</Text>
                    <DatePicker 
                      picker="month" 
                      value={selectedMonth} 
                      onChange={(val) => val && setSelectedMonth(val)} 
                      allowClear={false}
                      size="small"
                    />
                  </div>
                  <Button icon={<SyncOutlined />} onClick={() => fetchSummaries(selectedMonth)} size="small">
                    Refresh
                  </Button>
                </Space>
              </Flex>
              <div>
                <Title level={3} style={{ margin: 0 }}>Monthly Attendance Summary</Title>
                <Breadcrumb
                  style={{ marginTop: 4 }}
                  items={[
                    { title: <HomeOutlined />, onClick: () => navigate("/") },
                    { title: "Attendance", onClick: () => navigate("/attendance") },
                    { title: "Monthly Summary" },
                  ]}
                />
              </div>
              <Flex justify="flex-start" gap="small" wrap="wrap">
                <Popconfirm
                  title="Consolidate all employees?"
                  description="This aggregates daily records for all active employees. Takes a few seconds."
                  onConfirm={handleConsolidateAll}
                >
                  <Button type="default" icon={<CalculatorOutlined />} loading={loading} size="small">
                    Consolidate All
                  </Button>
                </Popconfirm>
                <Popconfirm
                  title="Finalize all DRAFT records?"
                  description="This locks all DRAFT records for payroll. Employees with unresolved anomalies will be skipped."
                  onConfirm={handleFinalizeAll}
                >
                  <Button type="primary" icon={<CheckCircleOutlined />} loading={loading} size="small">
                    Finalize All
                  </Button>
                </Popconfirm>
              </Flex>
            </Flex>
          ) : (
            <Flex justify="space-between" align="center" wrap="wrap" gap="middle">
              <Flex align="center" gap="large">
                <span onClick={() => navigate(-1)} className="summary-back-link-desktop">
                  <ArrowLeftOutlined /> Back
                </span>
                <div>
                  <Title level={2} style={{ margin: 0 }}>Monthly Attendance Summary</Title>
                  <Breadcrumb
                    style={{ marginTop: 4 }}
                    items={[
                      { title: <HomeOutlined />, onClick: () => navigate("/") },
                      { title: "Attendance", onClick: () => navigate("/attendance") },
                      { title: "Monthly Summary" },
                    ]}
                  />
                </div>
              </Flex>
              <Space size="middle">
                <div style={{ display: "flex", alignItems: "center", gap: 8, background: "#ffffff", padding: "6px 12px", borderRadius: 8, border: "1px solid #cbd5e1" }}>
                  <Text strong style={{ color: "#334155" }}>Month:</Text>
                  <DatePicker 
                    picker="month" 
                    value={selectedMonth} 
                    onChange={(val) => val && setSelectedMonth(val)} 
                    allowClear={false}
                  />
                </div>
                <Button icon={<SyncOutlined />} onClick={() => fetchSummaries(selectedMonth)}>
                  Refresh
                </Button>
                <Popconfirm
                  title="Consolidate all employees?"
                  description="This aggregates daily records for all active employees. Takes a few seconds."
                  onConfirm={handleConsolidateAll}
                >
                  <Button type="default" icon={<CalculatorOutlined />} loading={loading}>
                    Consolidate All
                  </Button>
                </Popconfirm>
                <Popconfirm
                  title="Finalize all DRAFT records?"
                  description="This locks all DRAFT records for payroll. Employees with unresolved anomalies will be skipped."
                  onConfirm={handleFinalizeAll}
                >
                  <Button type="primary" icon={<CheckCircleOutlined />} loading={loading}>
                    Finalize All
                  </Button>
                </Popconfirm>
              </Space>
            </Flex>
          )}
        </Col>
      </Row>

      {/* Stats Cards (AttendanceDecide style) */}
      <Row gutter={16} style={{ marginBottom: 24 }}>
        <Col xs={24} sm={8}>
          <Card className="stats-card">
            <Statistic
              title="Total Employees"
              value={totalCount}
              prefix={<TeamOutlined />}
            />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card className="stats-card">
            <Statistic
              title="Finalized"
              value={finalizedCount}
              valueStyle={{ color: "#059669" }}
              prefix={<CheckCircleOutlined />}
            />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card className="stats-card">
            <Statistic
              title="Draft / Pending"
              value={draftCount}
              valueStyle={{ color: "#2563eb" }}
              prefix={<ClockCircleOutlined />}
            />
          </Card>
        </Col>
      </Row>

      {/* Filter Bar — Exact order: Branch, Division, Department, Designation, Salary Category, Gender, Accommodation, Search */}
      <Card className="filter-card">
        <div className="filter-container">
          {/* 1. Branch */}
          <div className="filter-item-160">
            <div className="filter-label">Branch</div>
            <Select
              placeholder="All Branches"
              allowClear
              showSearch
              optionFilterProp="label"
              className="w-100"
              value={selectedBranch}
              onChange={(v) => setSelectedBranch(v ?? null)}
              options={branches.map((b) => ({ label: b.name, value: b.id }))}
            />
          </div>

          {/* 2. Division */}
          <div className="filter-item-160">
            <div className="filter-label">Division</div>
            <Select
              placeholder="All Divisions"
              allowClear
              showSearch
              optionFilterProp="label"
              className="w-100"
              value={selectedDivision}
              onChange={(v) => {
                setSelectedDivision(v ?? null);
                setSelectedDept(null);
              }}
              options={divisions.map((d) => ({ label: d.name, value: d.id }))}
            />
          </div>

          {/* 3. Department */}
          <div className="filter-item-160">
            <div className="filter-label">Department</div>
            <Select
              placeholder="All Departments"
              allowClear
              showSearch
              optionFilterProp="label"
              className="w-100"
              value={selectedDept}
              onChange={(v) => setSelectedDept(v ?? null)}
              options={filteredDepartments.map((d) => ({ label: d.name, value: d.id }))}
            />
          </div>

          {/* 4. Designation */}
          <div className="filter-item-160">
            <div className="filter-label">Designation</div>
            <Select
              placeholder="All Designations"
              allowClear
              showSearch
              optionFilterProp="label"
              className="w-100"
              value={selectedDesignation}
              onChange={(v) => setSelectedDesignation(v ?? null)}
              options={designations.map((d) => ({ label: d.name, value: d.id }))}
            />
          </div>

          {/* 5. Salary Category */}
          <div className="filter-item-160">
            <div className="filter-label">Salary Category</div>
            <Select
              placeholder="All Categories"
              allowClear
              showSearch
              optionFilterProp="label"
              className="w-100"
              value={selectedCategory}
              onChange={(v) => setSelectedCategory(v ?? null)}
              options={categories.map((c) => ({ label: c.name, value: c.id }))}
            />
          </div>

          {/* 6. Gender */}
          <div className="filter-item-140">
            <div className="filter-label">Gender</div>
            <Select
              placeholder="All Genders"
              allowClear
              showSearch
              optionFilterProp="label"
              className="w-100"
              value={selectedGender}
              onChange={(v) => setSelectedGender(v ?? null)}
              options={genders.map((g) => ({ label: g.name, value: g.name }))}
            />
          </div>

          {/* 7. Accommodation */}
          <div className="filter-item-160">
            <div className="filter-label">Accommodation</div>
            <Select
              placeholder="All"
              allowClear
              showSearch
              optionFilterProp="label"
              className="w-100"
              value={selectedAccommodation}
              onChange={(v) => setSelectedAccommodation(v ?? null)}
              options={accommodations.map((a) => ({ label: a.name, value: a.id }))}
            />
          </div>

          {/* 8. Search Bar */}
          <div className="filter-item-220">
            <div className="filter-label">Search</div>
            <Input
              placeholder="Search by Emp No or Name..."
              prefix={<SearchOutlined style={{ color: "#bfbfbf", fontSize: 14 }} />}
              allowClear
              className="w-100 h-32"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onPressEnter={handleApplyFilters}
            />
          </div>

          {/* Actions */}
          <div className="filter-actions">
            <Button icon={<CheckOutlined />} type="primary" onClick={handleApplyFilters}>
              Apply
            </Button>
            <Button icon={<ReloadOutlined />} onClick={handleResetFilters}>
              Reset
            </Button>
          </div>
        </div>
      </Card>

      {/* Main Table Card */}
      <Card className="table-card">
        <Table
          columns={columns}
          dataSource={displayedData}
          rowKey="monthlySummaryId"
          loading={loading}
          pagination={{ pageSize: 50, showSizeChanger: true }}
          size="middle"
          scroll={{ x: 1000 }}
        />
      </Card>
    </div>
  );
};

export default MonthlySummary;

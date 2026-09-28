import React, { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  Button,
  Card,
  Col,
  Breadcrumb,
  Flex,
  Grid,
  Input,
  Row,
  Space,
  Table,
  Tag,
  Typography,
  Select,
  Tooltip,
  Empty,
  AutoComplete,
} from "antd";
import {
  EyeOutlined,
  EditOutlined,
  SearchOutlined,
  HomeOutlined,
  ArrowLeftOutlined,
  ReloadOutlined,
} from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import dayjs from "dayjs";
import "./HelperList.css";
import { superAdmin } from "../../../services/api.services";
import toastService from "../../../utils/toastService";
import { usePermissions } from "../../../hooks/usePermission";
import { usePageTitle } from "../../../hooks/usePageTitle";
import { ViewCertificateModal } from "./Dialog/ViewCertificateModal";
import { EditCertificateModal } from "./Dialog/EditCertificateModal";

const { Title, Text } = Typography;
const { useBreakpoint } = Grid;

export interface HelperEmployeeRecord {
  empNo: string;
  empName: string;
  email?: string;
  mobileNo?: string;
  dob?: string;
  department?: string;
  departmentId?: number;
  division?: string;
  divisionId?: number;
  accommodation?: string;
  accommodationId?: number;
  branchName?: string;
  branchId?: number;
  designation?: string;
  designationId?: number;
  salaryCategory?: string;
  salaryCategoryId?: number;
  gender?: string;
  status?: string;
  age?: number | null;
  certificateNumber?: string;
  certificateUploadUrl?: string;
  certificateDate?: string;
  certificateValidityDays?: number;
  certificateExpiryDate?: string;
  certificateStatus?: string; // "Active" | "Inactive" | "Not Uploaded"
  certificateRenewalStatus?: string; // "Up to date" | "Renewal Due" | "Renewal Overdue" | "Pending"
  notes?: string;
}

export const HelperList: React.FC = () => {
  const navigate = useNavigate();
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  const { hasPermission, isLoading: permissionsLoading } = usePermissions();
  usePageTitle("Adolescent List - Under 18 Certificates");

  const [loading, setLoading] = useState(false);
  const [helpers, setHelpers] = useState<HelperEmployeeRecord[]>([]);
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0,
  });

  // Filter States
  const [searchText, setSearchText] = useState("");
  const [selectedBranch, setSelectedBranch] = useState<number | null>(null);
  const [selectedDivision, setSelectedDivision] = useState<number | null>(null);
  const [selectedDept, setSelectedDept] = useState<number | null>(null);
  const [selectedDesig, setSelectedDesig] = useState<number | null>(null);
  const [selectedSalaryCategory, setSelectedSalaryCategory] = useState<number | null>(null);
  const [selectedGender, setSelectedGender] = useState<string | null>(null);
  const [selectedAccommodation, setSelectedAccommodation] = useState<number | null>(null);
  const [selectedCertStatus, setSelectedCertStatus] = useState<string | null>(null);

  // Dropdown Lookups
  const [branches, setBranches] = useState<any[]>([]);
  const [divisions, setDivisions] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [designations, setDesignations] = useState<any[]>([]);
  const [salaryCategories, setSalaryCategories] = useState<any[]>([]);
  const [genders, setGenders] = useState<{ id: any; name: string }[]>([]);
  const [accommodations, setAccommodations] = useState<{ id: any; name: string }[]>([]);
  const [empOptions, setEmpOptions] = useState<{ value: string; label: string }[]>([]);

  // Modal States
  const [selectedEmployee, setSelectedEmployee] = useState<HelperEmployeeRecord | null>(null);
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  const handleEmpSearch = async (value: string) => {
    setSearchText(value);
    if (value && value.trim().length >= 2) {
      try {
        const res = await superAdmin.searchEmployeesQuickDebounced(
          value.trim(),
          selectedDept,
          selectedDesig,
          selectedBranch
        );
        const raw = res?.data || (Array.isArray(res) ? res : []);
        if (Array.isArray(raw)) {
          setEmpOptions(
            raw.map((e: any) => ({
              value: e.empNo || e.employeeNo || String(e.id),
              label: `${e.empNo || e.employeeNo || e.id} - ${e.empName || e.name || ""}`.trim(),
            }))
          );
        }
      } catch {
        setEmpOptions([]);
      }
    } else {
      setEmpOptions([]);
    }
  };

  // Initial Load
  useEffect(() => {
    if (!permissionsLoading && hasPermission("EMPLOYEE:VIEW_ALL")) {
      fetchLookups();
      fetchHelpers(1, 10);
    }
  }, [permissionsLoading]);

  const fetchLookups = async () => {
    try {
      const results = await Promise.allSettled([
        superAdmin.getCommonLookups("DEPT"),
        superAdmin.getActiveBranches(),
        superAdmin.getCommonLookups("DIV"),
        superAdmin.getCommonLookups("DESG"),
        superAdmin.getAllCategories(),
        superAdmin.getCommonLookups("GENDER"),
        superAdmin.getCommonLookups("ACCOMMODATION"),
      ]);

      const [
        deptResSettled,
        branchResSettled,
        divResSettled,
        desigResSettled,
        salaryCatResSettled,
        genderResSettled,
        accomResSettled,
      ] = results;

      const extractApiData = (response: any) => {
        if (!response) return [];
        if (Array.isArray(response)) return response;
        if (response.data !== undefined && Array.isArray(response.data)) return response.data;
        if (response.data !== undefined && response.data.content !== undefined && Array.isArray(response.data.content))
          return response.data.content;
        return response;
      };

      if (deptResSettled.status === "fulfilled" && deptResSettled.value?.status) {
        const raw = extractApiData(deptResSettled.value);
        setDepartments(
          raw.map((item: any) => ({
            id: item.lookupId ?? item.id ?? item.value,
            name: item.lookupValue ?? item.name ?? item.label ?? item.value,
            parentId: item.parentId || item.parentLookupId || item.divId || item.divisionId || item.parentLookup?.lookupId,
          }))
        );
      }

      if (branchResSettled.status === "fulfilled" && branchResSettled.value?.status) {
        const raw = extractApiData(branchResSettled.value);
        setBranches(
          raw.map((b: any) => ({
            id: b.branchId || b.id,
            name: b.branchName || b.name,
          }))
        );
      }

      if (divResSettled.status === "fulfilled" && divResSettled.value?.status) {
        const raw = extractApiData(divResSettled.value);
        setDivisions(
          raw.map((d: any) => ({
            id: d.lookupId ?? d.id ?? d.value,
            name: d.lookupValue ?? d.name ?? d.label ?? d.value,
          }))
        );
      }

      if (desigResSettled.status === "fulfilled" && desigResSettled.value?.status) {
        const raw = extractApiData(desigResSettled.value);
        setDesignations(
          raw.map((item: any) => ({
            id: item.lookupId ?? item.id ?? item.value,
            name: item.lookupValue ?? item.name ?? item.label ?? item.value,
          }))
        );
      }

      if (salaryCatResSettled.status === "fulfilled" && salaryCatResSettled.value?.status) {
        const raw = extractApiData(salaryCatResSettled.value);
        setSalaryCategories(
          raw.map((c: any) => ({
            id: c.categoryId ?? c.id,
            name: c.categoryName ?? c.name,
          }))
        );
      }

      if (genderResSettled.status === "fulfilled" && genderResSettled.value?.status) {
        const raw = extractApiData(genderResSettled.value);
        if (Array.isArray(raw) && raw.length > 0) {
          setGenders(
            raw.map((g: any) => ({
              id: g.lookupValue ?? g.name ?? g.lookupId ?? g.id,
              name: g.lookupValue ?? g.name ?? g.label ?? String(g),
            }))
          );
        } else {
          setGenders([
            { id: "Male", name: "Male" },
            { id: "Female", name: "Female" },
            { id: "Other", name: "Other" },
          ]);
        }
      } else {
        setGenders([
          { id: "Male", name: "Male" },
          { id: "Female", name: "Female" },
          { id: "Other", name: "Other" },
        ]);
      }

      if (accomResSettled.status === "fulfilled" && accomResSettled.value?.status) {
        const raw = extractApiData(accomResSettled.value);
        setAccommodations(
          raw.map((a: any) => ({
            id: a.lookupId ?? a.id ?? a.value,
            name: a.lookupValue ?? a.name ?? a.label ?? a.value,
          }))
        );
      }
    } catch (err) {
      toastService.error("Error fetching lookups for Helper List");
    }
  };

  // Filter departments based on selected division
  const filteredDepartments = useMemo(() => {
    if (!selectedDivision) return departments;
    return departments.filter((d) => !d.parentId || d.parentId === selectedDivision);
  }, [departments, selectedDivision]);

  // Fetch helpers directly from the backend API: GET /api/v1/helpers
  const fetchHelpers = async (
    page: number = pagination.current,
    pageSize: number = pagination.pageSize,
    overrideFilters?: {
      searchText?: string;
      selectedDept?: number | null;
      selectedBranch?: number | null;
      selectedDivision?: number | null;
      selectedDesig?: number | null;
      selectedSalaryCategory?: number | null;
      selectedGender?: string | null;
      selectedAccommodation?: number | null;
      selectedCertStatus?: string | null;
    }
  ) => {
    setLoading(true);
    try {
      const currentSearch = overrideFilters ? (overrideFilters.searchText ?? "") : searchText;
      const currentDept = overrideFilters ? overrideFilters.selectedDept : selectedDept;
      const currentBranch = overrideFilters ? overrideFilters.selectedBranch : selectedBranch;
      const currentDiv = overrideFilters ? overrideFilters.selectedDivision : selectedDivision;
      const currentDesig = overrideFilters ? overrideFilters.selectedDesig : selectedDesig;
      const currentSalaryCat = overrideFilters ? overrideFilters.selectedSalaryCategory : selectedSalaryCategory;
      const currentGender = overrideFilters ? overrideFilters.selectedGender : selectedGender;
      const currentAccom = overrideFilters ? overrideFilters.selectedAccommodation : selectedAccommodation;
      const currentCertStatus = overrideFilters ? overrideFilters.selectedCertStatus : selectedCertStatus;

      const params: any = {
        page: page - 1, // 0-based for backend
        size: pageSize,
      };
      if (currentSearch.trim()) params.searchTerm = currentSearch.trim();
      if (currentDept !== null && currentDept !== undefined) params.departmentId = currentDept;
      if (currentBranch !== null && currentBranch !== undefined) params.branchId = currentBranch;
      if (currentDiv !== null && currentDiv !== undefined) params.divisionId = currentDiv;
      if (currentDesig !== null && currentDesig !== undefined) params.designationId = currentDesig;
      if (currentSalaryCat !== null && currentSalaryCat !== undefined) params.salaryCategoryId = currentSalaryCat;
      if (currentGender !== null && currentGender !== undefined) params.gender = currentGender;
      if (currentAccom !== null && currentAccom !== undefined) params.accommodationId = currentAccom;
      if (currentCertStatus !== null && currentCertStatus !== undefined) params.certificateStatus = currentCertStatus;

      const response = await superAdmin.getUnder18Helpers(params);

      if (response?.status && response.data) {
        if (Array.isArray(response.data)) {
          setHelpers(response.data);
          setPagination({
            current: page,
            pageSize,
            total: response.data.length,
          });
        } else if (response.data.content && Array.isArray(response.data.content)) {
          setHelpers(response.data.content);
          setPagination({
            current: (response.data.page ?? (page - 1)) + 1,
            pageSize: response.data.size ?? pageSize,
            total: response.data.totalElements ?? 0,
          });
        } else {
          setHelpers([]);
          setPagination((prev) => ({ ...prev, current: 1, total: 0 }));
        }
      } else {
        setHelpers([]);
        setPagination((prev) => ({ ...prev, current: 1, total: 0 }));
      }
    } catch (error: any) {
      toastService.error(error?.message || "Failed to load adolescent list from backend");
      setHelpers([]);
      setPagination((prev) => ({ ...prev, current: 1, total: 0 }));
    } finally {
      setLoading(false);
    }
  };

  const handleOpenView = (record: HelperEmployeeRecord) => {
    setSelectedEmployee(record);
    setIsViewModalOpen(true);
  };

  const handleOpenEdit = (record: HelperEmployeeRecord) => {
    setSelectedEmployee(record);
    setIsEditModalOpen(true);
  };

  const handleResetFilters = () => {
    setSearchText("");
    setSelectedDept(null);
    setSelectedBranch(null);
    setSelectedDivision(null);
    setSelectedDesig(null);
    setSelectedSalaryCategory(null);
    setSelectedGender(null);
    setSelectedAccommodation(null);
    setSelectedCertStatus(null);
    setEmpOptions([]);
    fetchHelpers(1, pagination.pageSize, {
      searchText: "",
      selectedDept: null,
      selectedBranch: null,
      selectedDivision: null,
      selectedDesig: null,
      selectedSalaryCategory: null,
      selectedGender: null,
      selectedAccommodation: null,
      selectedCertStatus: null,
    });
  };

  // Calculate renewal days count (difference between expiry date and current date).
  // In case of negative value (expired) or if document is not uploaded, returns 0.
  const calculateRenewalDays = (expiryDate?: string, certNumber?: string): number => {
    if (!expiryDate || !certNumber) return 0;
    const today = dayjs().startOf("day");
    const exp = dayjs(expiryDate).startOf("day");
    const diff = exp.diff(today, "day");
    return diff > 0 ? diff : 0;
  };

  // Clean status tag rendering matching Employee page
  const renderExpiryStatus = (status?: string) => {
    if (status === "Active") {
      return <Tag color="success">Active</Tag>;
    }
    if (status === "Inactive") {
      return <Tag color="error">Inactive</Tag>;
    }
    return <Tag color="default">Not Issued</Tag>;
  };

  // Table Columns matching Employee design perfectly
  const columns: ColumnsType<HelperEmployeeRecord> = [
    {
      title: "EMP ID",
      dataIndex: "empNo",
      key: "empNo",
      width: 110,
      render: (text: string) => <span style={{ fontWeight: 500, color: "#1e293b" }}>{text}</span>,
    },
    {
      title: "EMPLOYEE NAME",
      dataIndex: "empName",
      key: "empName",
      width: 260,
      render: (name: string) => (
        <div
          style={{
            fontWeight: 500,
            color: "#0f172a",
            wordBreak: "break-word",
            whiteSpace: "normal",
            lineHeight: 1.4,
          }}
        >
          {name}
        </div>
      ),
    },
    {
      title: "DATE OF BIRTH",
      dataIndex: "dob",
      key: "dob",
      width: 150,
      render: (dob: string) => (
        <span style={{ color: "#334155", fontWeight: 500 }}>
          {dob ? dayjs(dob).format("DD/MM/YYYY") : "-"}
        </span>
      ),
    },
    {
      title: "ACCOMMODATION",
      dataIndex: "accommodation",
      key: "accommodation",
      width: 160,
      render: (acc: string) => acc || "-",
    },
    {
      title: "DEPARTMENT",
      dataIndex: "department",
      key: "department",
      width: 170,
      render: (dept: string) => dept || "-",
    },
    {
      title: "CERTIFICATE EXPIRY STATUS",
      key: "certificateExpiryStatus",
      width: 190,
      render: (_, record: HelperEmployeeRecord) => renderExpiryStatus(record.certificateStatus),
    },
    {
      title: "RENEWAL DAYS",
      key: "renewalDays",
      width: 150,
      align: "center",
      render: (_, record: HelperEmployeeRecord) => {
        const days = calculateRenewalDays(record.certificateExpiryDate, record.certificateNumber);
        return (
          <span
            style={{
              fontWeight: 600,
              color: days > 30 ? "#16a34a" : days > 0 ? "#d97706" : "#64748b",
            }}
          >
            {days}
          </span>
        );
      },
    },
    {
      title: "ACTIONS",
      key: "actions",
      width: 110,
      align: "center",
      render: (_, record: HelperEmployeeRecord) => (
        <Space size="middle">
          <Tooltip title="View Certificate Details">
            <Button
              type="text"
              icon={<EyeOutlined style={{ color: "#1890ff", fontSize: 16 }} />}
              onClick={() => handleOpenView(record)}
            />
          </Tooltip>
          {(hasPermission("EMPLOYEE:UPDATE") || hasPermission("EMPLOYEE:CREATE")) && (
            <Tooltip title="Edit Certificate">
              <Button
                type="text"
                icon={<EditOutlined style={{ color: "#fa8c16", fontSize: 16 }} />}
                onClick={() => handleOpenEdit(record)}
              />
            </Tooltip>
          )}
        </Space>
      ),
    },
  ];

  return (
    <div style={{ padding: isMobile ? 16 : 24 }}>
      {/* Top Header & Breadcrumb matching Employee page */}
      <Row gutter={[16, 16]} align="middle" style={{ marginBottom: 24 }}>
        <Col xs={24}>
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
                    Adolescent List
                  </Title>
                  <Breadcrumb
                    style={{ marginTop: 4 }}
                    items={[
                      { title: <HomeOutlined />, onClick: () => navigate("/") },
                      { title: "Employees", onClick: () => navigate("/employee") },
                      { title: "Adolescent List" },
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
                    Adolescent List
                  </Title>
                  <Breadcrumb
                    style={{ marginTop: 4 }}
                    items={[
                      { title: <HomeOutlined />, onClick: () => navigate("/") },
                      { title: "Employees", onClick: () => navigate("/employee") },
                      { title: "Adolescent List" },
                    ]}
                  />
                </div>
              </Flex>
            </Flex>
          )}
        </Col>
      </Row>

      {/* Filter Card matching Employee page exactly */}
      <Card
        style={{ marginBottom: 24, boxShadow: "0 1px 2px rgba(0, 0, 0, 0.03)" }}
        styles={{ body: { padding: isMobile ? 16 : 20 } }}
      >
        <div style={{ display: "flex", gap: 16, flexWrap: "wrap", alignItems: "flex-end" }}>
          {/* Branch Filter */}
          <div style={{ width: 180 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Branch</div>
            <Select
              placeholder="Select Branch"
              style={{ width: "100%" }}
              allowClear
              showSearch
              optionFilterProp="label"
              value={selectedBranch}
              onChange={(val) => setSelectedBranch(val ?? null)}
              options={branches.map((b) => ({ label: b.name, value: b.id }))}
            />
          </div>

          {/* Division Filter */}
          <div style={{ width: 180 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Division</div>
            <Select
              placeholder="Select Division"
              style={{ width: "100%" }}
              allowClear
              showSearch
              optionFilterProp="label"
              value={selectedDivision}
              onChange={(val) => {
                setSelectedDivision(val ?? null);
                if (val && selectedDept) {
                  const dept = departments.find((d) => d.id === selectedDept);
                  if (dept && dept.parentId && dept.parentId !== val) {
                    setSelectedDept(null);
                  }
                }
              }}
              options={divisions.map((d) => ({ label: d.name, value: d.id }))}
            />
          </div>

          {/* Department Filter */}
          <div style={{ width: 180 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Department</div>
            <Select
              placeholder="Select Department"
              style={{ width: "100%" }}
              allowClear
              showSearch
              optionFilterProp="label"
              value={selectedDept}
              onChange={(val) => setSelectedDept(val ?? null)}
              options={filteredDepartments.map((d) => ({ label: d.name, value: d.id }))}
            />
          </div>

          {/* Designation Filter */}
          <div style={{ width: 180 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Designation</div>
            <Select
              placeholder="Select Designation"
              style={{ width: "100%" }}
              allowClear
              showSearch
              optionFilterProp="label"
              value={selectedDesig}
              onChange={(val) => setSelectedDesig(val ?? null)}
              options={designations.map((d) => ({ label: d.name, value: d.id }))}
            />
          </div>

          {/* Salary Category Filter */}
          <div style={{ width: 180 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Salary Category</div>
            <Select
              placeholder="Select Salary Category"
              style={{ width: "100%" }}
              allowClear
              showSearch
              optionFilterProp="label"
              value={selectedSalaryCategory}
              onChange={(val) => setSelectedSalaryCategory(val ?? null)}
              options={salaryCategories.map((c) => ({ label: c.name, value: c.id }))}
            />
          </div>

          {/* Gender Filter */}
          <div style={{ width: 150 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Gender</div>
            <Select
              placeholder="Select Gender"
              style={{ width: "100%" }}
              allowClear
              showSearch
              optionFilterProp="label"
              value={selectedGender}
              onChange={(val) => setSelectedGender(val ?? null)}
              options={genders.map((g) => ({ label: g.name, value: g.id }))}
            />
          </div>

          {/* Accommodation Filter */}
          <div style={{ width: 180 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Accommodation</div>
            <Select
              placeholder="Select Accommodation"
              style={{ width: "100%" }}
              allowClear
              showSearch
              optionFilterProp="label"
              value={selectedAccommodation}
              onChange={(val) => setSelectedAccommodation(val ?? null)}
              options={accommodations.map((a) => ({ label: a.name, value: a.id }))}
            />
          </div>

          {/* Certificate Expiry Status Filter */}
          <div style={{ width: 180 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>
              Certificate Status
            </div>
            <Select
              placeholder="All Statuses"
              style={{ width: "100%" }}
              allowClear
              value={selectedCertStatus}
              onChange={(val) => setSelectedCertStatus(val ?? null)}
              options={[
                { label: "Active", value: "Active" },
                { label: "Inactive / Expired", value: "Inactive" },
                { label: "Not Issued", value: "Not Uploaded" },
              ]}
            />
          </div>

          {/* Search Employee Field */}
          <div style={{ width: 240 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>
              Search Employee
            </div>
            <AutoComplete
              options={empOptions}
              onSearch={handleEmpSearch}
              onSelect={(val: string) => {
                setSearchText(val);
                fetchHelpers(1, pagination.pageSize, { searchText: val });
              }}
              value={searchText}
              onChange={(val: string) => setSearchText(val)}
              style={{ width: "100%" }}
              popupMatchSelectWidth={false}
            >
              <Input
                placeholder="Search employee name or ID..."
                prefix={<SearchOutlined style={{ color: "#bfbfbf" }} />}
                onPressEnter={() => fetchHelpers(1, pagination.pageSize)}
                allowClear
                autoComplete="off"
                style={{ height: 32, width: "100%" }}
              />
            </AutoComplete>
          </div>

          {/* Action buttons */}
          <Space>
            <Button
              type="primary"
              icon={<SearchOutlined />}
              onClick={() => fetchHelpers(1, pagination.pageSize)}
              loading={loading}
              style={{ height: 32 }}
            >
              Apply
            </Button>
            <Button
              icon={<ReloadOutlined />}
              onClick={handleResetFilters}
              style={{ height: 32 }}
            >
              Reset
            </Button>
          </Space>
        </div>
      </Card>

      {/* Helpers Table matching Employee page layout */}
      <Table<HelperEmployeeRecord>
        className="helper-table"
        rowKey="empNo"
        columns={columns}
        dataSource={helpers}
        loading={loading}
        pagination={{
          current: pagination.current,
          pageSize: pagination.pageSize,
          total: pagination.total,
          showSizeChanger: true,
          pageSizeOptions: ["10", "20", "50", "100"],
          showTotal: (total, range) => `${range[0]}-${range[1]} of ${total} employees`,
          onChange: (page, pageSize) => {
            fetchHelpers(page, pageSize);
          },
          onShowSizeChange: (_current, size) => {
            fetchHelpers(1, size);
          },
        }}
        size="middle"
        scroll={{ x: "max-content" }}
        locale={{
          emptyText: (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description="No adolescent employees (< 18 years) found in the database matching the criteria."
            />
          ),
        }}
      />

      {/* View Certificate Modal */}
      <ViewCertificateModal
        open={isViewModalOpen}
        onCancel={() => setIsViewModalOpen(false)}
        onOpenEdit={() => setIsEditModalOpen(true)}
        employee={selectedEmployee}
      />

      {/* Edit Certificate Modal */}
      <EditCertificateModal
        open={isEditModalOpen}
        onCancel={() => setIsEditModalOpen(false)}
        onSuccess={() => fetchHelpers(pagination.current, pagination.pageSize)}
        employee={selectedEmployee}
      />
    </div>
  );
};

export default HelperList;

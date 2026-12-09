import React, { useState, useEffect } from "react";
import {
  Modal,
  Form,
  Input,
  Select,
  Button,
  Space,
  Switch,
  Table,
  DatePicker,
  Row,
  Col,
  Tag,
  Typography,
  Divider,
  Tooltip,
  Alert,
} from "antd";
import {
  SearchOutlined,
  UserAddOutlined,
  ReloadOutlined,
  CheckCircleOutlined,
} from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import dayjs, { Dayjs } from "dayjs";
import { superAdmin } from "../../../../../../services/api.services";
import toastService from "../../../../../../utils/toastService";

const { Text } = Typography;
const { Option } = Select;

interface AssignEmployeesModalProps {
  open: boolean;
  onCancel: () => void;
  onSuccess: () => void;
  ruleId: number;
  ruleTitle?: string;
  salaryCategoryId?: number;
  defaultAccommodationId?: number;
}

interface EmployeeRow {
  empNo: string;
  empName: string;
  department?: string;
  designation?: string;
  branchName?: string;
  accommodation?: string;
}

const AssignEmployeesModal: React.FC<AssignEmployeesModalProps> = ({
  open,
  onCancel,
  onSuccess,
  ruleId,
  ruleTitle,
  salaryCategoryId,
  defaultAccommodationId,
}) => {
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Filter Dropdowns
  const [branches, setBranches] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [accommodations, setAccommodations] = useState<any[]>([]);

  // Search & Filters
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedBranch, setSelectedBranch] = useState<number | undefined>(undefined);
  const [selectedDepartment, setSelectedDepartment] = useState<number | undefined>(undefined);
  const [selectedAccommodation, setSelectedAccommodation] = useState<number | undefined>(undefined);

  // Employee Selection Table (Always excluding already assigned employees across travel deductions)
  const [employees, setEmployees] = useState<EmployeeRow[]>([]);
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);
  const [alreadyAssignedEmpNos, setAlreadyAssignedEmpNos] = useState<string[]>([]);
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 8,
    total: 0,
  });

  // Settings
  const [effectiveFrom, setEffectiveFrom] = useState<Dayjs>(dayjs());
  const [isActive, setIsActive] = useState<boolean>(true);

  useEffect(() => {
    if (open) {
      loadLookups();
      setSelectedRowKeys([]);
      setSearchTerm("");
      setSelectedBranch(undefined);
      setSelectedDepartment(undefined);
      const initAccom = defaultAccommodationId && defaultAccommodationId > 0 ? defaultAccommodationId : undefined;
      setSelectedAccommodation(initAccom);
      setEffectiveFrom(dayjs());
      setIsActive(true);
      fetchEligibleEmployees(1, pagination.pageSize, {
        branchId: undefined,
        departmentId: undefined,
        accommodationId: initAccom,
        searchTerm: "",
      });
    }
  }, [open, ruleId, defaultAccommodationId]);

  const loadLookups = async () => {
    try {
      const [branchRes, deptRes, accomRes] = await Promise.all([
        superAdmin.getActiveBranches(),
        superAdmin.getCommonLookups("DEPT"),
        superAdmin.getCommonLookups("ACCOMMODATION"),
      ]);

      if (branchRes?.data && Array.isArray(branchRes.data)) {
        setBranches(branchRes.data);
      } else if (Array.isArray(branchRes)) {
        setBranches(branchRes);
      }

      if (deptRes?.data && Array.isArray(deptRes.data)) {
        setDepartments(deptRes.data);
      } else if (Array.isArray(deptRes)) {
        setDepartments(deptRes);
      }

      if (accomRes?.data && Array.isArray(accomRes.data)) {
        setAccommodations(accomRes.data);
      } else if (Array.isArray(accomRes)) {
        setAccommodations(accomRes);
      }
    } catch (err) {
      toastService.error("Error loading filters for assign modal");
    }
  };

  const fetchEligibleEmployees = async (
    page: number = 1,
    pageSize: number = 8,
    overrideFilters?: {
      branchId?: number;
      departmentId?: number;
      accommodationId?: number;
      searchTerm?: string;
    }
  ) => {
    setLoading(true);
    try {
      // 1. Fetch ALL already assigned employee numbers across Travel Deductions
      let assignedNos: string[] = [];
      try {
        const res = await superAdmin.getAllAssignedEmpNosForTravelDeduction();
        if (res?.status && Array.isArray(res.data)) {
          assignedNos = res.data.map((x: any) => String(x));
          setAlreadyAssignedEmpNos(assignedNos);
        } else {
          // Fallback to rule-specific assigned emp nos
          const fallbackRes = await superAdmin.getAssignedEmpNosForTravelDeduction(ruleId);
          if (fallbackRes?.status && Array.isArray(fallbackRes.data)) {
            assignedNos = fallbackRes.data.map((x: any) => String(x));
            setAlreadyAssignedEmpNos(assignedNos);
          }
        }
      } catch (err) {
        // Fallback gracefully if assigned nos cannot be fetched
      }

      const branch = overrideFilters && "branchId" in overrideFilters ? overrideFilters.branchId : selectedBranch;
      const dept = overrideFilters && "departmentId" in overrideFilters ? overrideFilters.departmentId : selectedDepartment;
      const accom = overrideFilters && "accommodationId" in overrideFilters ? overrideFilters.accommodationId : selectedAccommodation;
      const search = overrideFilters && "searchTerm" in overrideFilters ? overrideFilters.searchTerm : searchTerm;

      // 2. Fetch employees from backend with unassigned and accommodation filters
      const request: any = {
        gridProperties: { pageNumber: page, pageSize },
        search: { searchTerm: search?.trim() },
        branchId: branch,
        departmentId: dept,
        accommodationId: accom,
        unassignedTravelDeductionOnly: true,
        unassignedTravelDeductionRuleId: ruleId,
      };
      if (salaryCategoryId) {
        request.categoryId = salaryCategoryId;
      }

      const response = await superAdmin.getAllEmployees(request);
      if (response?.status && response.data) {
        const list: any[] = response.data.content || [];

        // Exclude employees who already exist in Travel Deduction assignment
        const unassignedList = list.filter((item: any) => {
          const empNo = String(item.empNo || item.employeeNo);
          return !assignedNos.includes(empNo);
        });

        const mapped: EmployeeRow[] = unassignedList.map((item: any) => ({
          empNo: String(item.empNo || item.employeeNo),
          empName: item.empName || item.employeeName || `${item.firstName || ""} ${item.lastName || ""}`.trim(),
          department: item.departmentName || item.department || item.deptName || "-",
          designation: item.designationName || item.designation || "-",
          branchName: item.branchName || item.branch || "-",
          accommodation: item.accommodation || item.accommodationName || "-",
        }));

        setEmployees(mapped);
        setPagination({
          current: (response.data.currentPage ?? 0) + 1,
          pageSize: response.data.pageSize ?? pageSize,
          total: response.data.totalElements ?? mapped.length,
        });
      } else {
        setEmployees([]);
      }
    } catch (error) {
      toastService.error("Failed to load eligible employees");
      setEmployees([]);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = () => {
    fetchEligibleEmployees(1, pagination.pageSize, {
      searchTerm: searchTerm.trim(),
    });
  };

  const handleResetFilters = () => {
    setSearchTerm("");
    setSelectedBranch(undefined);
    setSelectedDepartment(undefined);
    setSelectedAccommodation(undefined);
    fetchEligibleEmployees(1, pagination.pageSize, {
      branchId: undefined,
      departmentId: undefined,
      accommodationId: undefined,
      searchTerm: "",
    });
  };

  const handleSubmit = async () => {
    if (selectedRowKeys.length === 0) {
      toastService.warning("Please select at least one employee to assign");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        empNos: selectedRowKeys as string[],
        effectiveFrom: effectiveFrom ? effectiveFrom.format("YYYY-MM-DD") : undefined,
        status: isActive ? "ACTIVE" : "INACTIVE",
      };

      const res = await superAdmin.assignEmployeesToTravelDeduction(ruleId, payload);
      if (res?.status || res?.data) {
        toastService.success(
          `Successfully assigned ${selectedRowKeys.length} employee(s) to this travel deduction rule`
        );
        onSuccess();
        onCancel();
      } else {
        toastService.error(res?.message || "Failed to assign employees");
      }
    } catch (error: any) {
      toastService.error(
        typeof error === "string" ? error : error?.response?.data?.message || error?.message || "Failed to assign employees"
      );
    } finally {
      setSubmitting(false);
    }
  };

  const columns: ColumnsType<EmployeeRow> = [
    {
      title: "EMP ID",
      dataIndex: "empNo",
      key: "empNo",
      width: 100,
      render: (text) => (
        <span style={{ fontWeight: 600, color: "#0284c7" }}>
          {text}
        </span>
      ),
    },
    {
      title: "EMPLOYEE NAME",
      dataIndex: "empName",
      key: "empName",
      width: 220,
      render: (name: string) => (
        <span
          style={{
            fontWeight: 500,
            color: "#0f172a",
            wordBreak: "break-word",
            lineHeight: 1.4,
          }}
        >
          {name}
        </span>
      ),
    },
    {
      title: "DEPARTMENT",
      dataIndex: "department",
      key: "department",
      width: 160,
      render: (dept: string) => (
        <span style={{ color: "#334155", wordBreak: "break-word" }}>{dept || "-"}</span>
      ),
    },
    {
      title: "DESIGNATION",
      dataIndex: "designation",
      key: "designation",
      width: 160,
      render: (desig: string) => (
        <span style={{ color: "#475569", wordBreak: "break-word" }}>{desig || "-"}</span>
      ),
    },
    {
      title: "BRANCH",
      dataIndex: "branchName",
      key: "branchName",
      width: 120,
      render: (branch: string) => (
        <span style={{ color: "#64748b" }}>{branch || "-"}</span>
      ),
    },
    {
      title: "ACCOMMODATION",
      dataIndex: "accommodation",
      key: "accommodation",
      width: 130,
      render: (accom: string) =>
        accom && accom !== "-" ? (
          <Tag color="cyan" style={{ fontWeight: 500 }}>
            {accom}
          </Tag>
        ) : (
          <span style={{ color: "#94a3b8" }}>-</span>
        ),
    },
  ];

  const rowSelection = {
    selectedRowKeys,
    onChange: (keys: React.Key[]) => {
      setSelectedRowKeys(keys);
    },
    getCheckboxProps: (record: EmployeeRow) => ({
      disabled: alreadyAssignedEmpNos.includes(record.empNo),
    }),
  };

  return (
    <Modal
      title={
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <UserAddOutlined style={{ color: "#1677ff", fontSize: 20 }} />
          <span style={{ fontSize: 16, fontWeight: 600, color: "#0f172a" }}>
            Assign Employees to Travel Deduction
          </span>
          {ruleTitle && (
            <Tag color="blue" style={{ fontSize: 12, fontWeight: 500, margin: 0, borderRadius: 12 }}>
              {ruleTitle}
            </Tag>
          )}
        </div>
      }
      open={open}
      onCancel={onCancel}
      width={950}
      centered
      destroyOnHidden
      footer={[
        <Button key="cancel" onClick={onCancel}>
          Cancel
        </Button>,
        <Button
          key="submit"
          type="primary"
          loading={submitting}
          disabled={selectedRowKeys.length === 0}
          onClick={handleSubmit}
        >
          Assign {selectedRowKeys.length > 0 ? `(${selectedRowKeys.length})` : ""}
        </Button>,
      ]}
    >
      <Alert
        message={
          <span>
            <strong>NOTE:</strong> Employees currently travelling are not listed. To end someone's travel, use "Stop travel" in the assigned employees list.
          </span>
        }
        type="success"
        showIcon
        icon={<CheckCircleOutlined style={{ color: "#10b981" }} />}
        style={{
          marginBottom: 16,
          borderRadius: 8,
          background: "#ecfdf5",
          border: "1px solid #a7f3d0",
          fontSize: 13,
        }}
      />

      {ruleTitle && (
        <div
          style={{
            background: "#f0fdf4",
            border: "1px solid #bbf7d0",
            borderRadius: 6,
            padding: "8px 12px",
            marginBottom: 16,
            fontSize: 13,
            color: "#166534",
          }}
        >
          Selected Rule: <strong>{ruleTitle}</strong>
        </div>
      )}

      {/* Clean Filter Options with Accommodation filter */}
      <div
        style={{
          background: "#f8fafc",
          border: "1px solid #e2e8f0",
          borderRadius: 8,
          padding: 14,
          marginBottom: 16,
        }}
      >
        <Row gutter={[10, 10]} align="middle">
          <Col xs={24} sm={8}>
            <Input
              placeholder="Search by Employee ID or Name"
              prefix={<SearchOutlined style={{ color: "#94a3b8" }} />}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onPressEnter={handleSearch}
              allowClear
            />
          </Col>
          <Col xs={12} sm={5}>
            <Select
              placeholder="All Branches"
              value={selectedBranch}
              onChange={(val) => {
                setSelectedBranch(val);
                fetchEligibleEmployees(1, pagination.pageSize, { branchId: val });
              }}
              allowClear
              style={{ width: "100%" }}
            >
              {branches.map((b) => (
                <Option key={b.branchId || b.id} value={b.branchId || b.id}>
                  {b.branchName || b.name}
                </Option>
              ))}
            </Select>
          </Col>
          <Col xs={12} sm={5}>
            <Select
              placeholder="All Departments"
              value={selectedDepartment}
              onChange={(val) => {
                setSelectedDepartment(val);
                fetchEligibleEmployees(1, pagination.pageSize, { departmentId: val });
              }}
              allowClear
              style={{ width: "100%" }}
            >
              {departments.map((d) => (
                <Option key={d.lookupId || d.id} value={d.lookupId || d.id}>
                  {d.lookupValue || d.name}
                </Option>
              ))}
            </Select>
          </Col>
          <Col xs={12} sm={4}>
            <Select
              placeholder="All Accommodations"
              value={selectedAccommodation}
              onChange={(val) => {
                setSelectedAccommodation(val);
                fetchEligibleEmployees(1, pagination.pageSize, { accommodationId: val });
              }}
              allowClear
              style={{ width: "100%" }}
            >
              {accommodations.map((a) => (
                <Option key={a.lookupId || a.id} value={a.lookupId || a.id}>
                  {a.lookupValue || a.name}
                </Option>
              ))}
            </Select>
          </Col>
          <Col xs={12} sm={2} style={{ textAlign: "right" }}>
            <Tooltip title="Reset Filters">
              <Button icon={<ReloadOutlined />} onClick={handleResetFilters} />
            </Tooltip>
          </Col>
        </Row>
      </div>

      {/* Sub-bar: Selection Status */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 10,
          padding: "0 2px",
        }}
      >
        <span style={{ fontSize: 13, color: "#64748b" }}>
          Select unassigned employees to assign to this rule:
        </span>
        <Tag
          color={selectedRowKeys.length > 0 ? "processing" : "default"}
          style={{ fontSize: 12, padding: "2px 10px", borderRadius: 12 }}
        >
          <strong>{selectedRowKeys.length}</strong> employee(s) selected
        </Tag>
      </div>

      {/* Multi-Select Table with ample widths */}
      <Table
        size="small"
        rowKey="empNo"
        loading={loading}
        rowSelection={rowSelection}
        columns={columns}
        dataSource={employees}
        pagination={{
          current: pagination.current,
          pageSize: pagination.pageSize,
          total: pagination.total,
          showSizeChanger: false,
          onChange: (page, pageSize) => fetchEligibleEmployees(page, pageSize),
        }}
        scroll={{ x: 780, y: 260 }}
      />

      <Divider style={{ margin: "16px 0 14px" }} />

      {/* Assignment Configurations */}
      <Row gutter={[20, 16]} align="middle">
        <Col xs={24} sm={12}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <span style={{ fontWeight: 500, fontSize: 13, color: "#334155" }}>
              Travel From:
            </span>
            <DatePicker
              value={effectiveFrom}
              onChange={(date) => setEffectiveFrom(date || dayjs())}
              format="DD/MM/YYYY"
              allowClear={false}
              style={{ width: 170 }}
            />
          </div>
        </Col>
        <Col xs={24} sm={12} style={{ display: "flex", justifyContent: "flex-end" }}>
          <Space align="center" size="middle">
            <span style={{ fontWeight: 500, fontSize: 13, color: "#334155" }}>
              Status:
            </span>
            <Switch
              checked={isActive}
              onChange={setIsActive}
              checkedChildren="Active"
              unCheckedChildren="Inactive"
            />
          </Space>
        </Col>
      </Row>
    </Modal>
  );
};

export default AssignEmployeesModal;
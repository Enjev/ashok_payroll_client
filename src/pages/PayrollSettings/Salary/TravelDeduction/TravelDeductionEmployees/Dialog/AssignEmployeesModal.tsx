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
} from "antd";
import { SearchOutlined, UserAddOutlined } from "@ant-design/icons";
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
}

interface EmployeeRow {
  empNo: string;
  empName: string;
  department?: string;
  designation?: string;
  branchName?: string;
}

const AssignEmployeesModal: React.FC<AssignEmployeesModalProps> = ({
  open,
  onCancel,
  onSuccess,
  ruleId,
  ruleTitle,
  salaryCategoryId,
}) => {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Filter Dropdowns
  const [branches, setBranches] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);

  // Search & Filters
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedBranch, setSelectedBranch] = useState<number | undefined>(undefined);
  const [selectedDepartment, setSelectedDepartment] = useState<number | undefined>(undefined);

  // Employee Selection Table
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
      loadAssignedEmpNos();
      setSelectedRowKeys([]);
      setSearchTerm("");
      setSelectedBranch(undefined);
      setSelectedDepartment(undefined);
      setEffectiveFrom(dayjs());
      setIsActive(true);
    }
  }, [open, ruleId]);

  const loadLookups = async () => {
    try {
      const [branchRes, deptRes] = await Promise.all([
        superAdmin.getActiveBranches(),
        superAdmin.getCommonLookups("DEPT"),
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
    } catch (err) {
      console.error("Error loading filters for assign modal:", err);
    }
  };

  const loadAssignedEmpNos = async () => {
    try {
      const res = await superAdmin.getAssignedEmpNosForTravelDeduction(ruleId);
      if (res?.status && Array.isArray(res.data)) {
        setAlreadyAssignedEmpNos(res.data);
      }
    } catch (err) {
      console.error("Error loading assigned emp nos:", err);
    }
  };

  useEffect(() => {
    if (open) {
      fetchEligibleEmployees(1, pagination.pageSize);
    }
  }, [open, selectedBranch, selectedDepartment]);

  const fetchEligibleEmployees = async (page: number = 1, pageSize: number = 8) => {
    setLoading(true);
    try {
      const request: any = {
        gridProperties: { pageNumber: page, pageSize },
        search: { searchTerm: searchTerm.trim() },
        branchId: selectedBranch,
        departmentId: selectedDepartment,
      };
      if (salaryCategoryId) {
        request.categoryId = salaryCategoryId;
      }

      const response = await superAdmin.getAllEmployees(request);
      if (response?.status && response.data) {
        const list: any[] = response.data.content || [];
        const mapped: EmployeeRow[] = list.map((item: any) => ({
          empNo: item.empNo || item.employeeNo,
          empName: item.empName || item.employeeName || `${item.firstName || ""} ${item.lastName || ""}`.trim(),
          department: item.departmentName || item.department || item.deptName || "-",
          designation: item.designationName || item.designation || "-",
          branchName: item.branchName || item.branch || "-",
        }));

        setEmployees(mapped);
        setPagination({
          current: (response.data.currentPage || 0) + 1,
          pageSize: response.data.pageSize || pageSize,
          total: response.data.totalElements || mapped.length,
        });
      } else {
        setEmployees([]);
      }
    } catch (error) {
      console.error("Failed to load eligible employees:", error);
      setEmployees([]);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = () => {
    fetchEligibleEmployees(1, pagination.pageSize);
  };

  const handleResetFilters = () => {
    setSearchTerm("");
    setSelectedBranch(undefined);
    setSelectedDepartment(undefined);
    fetchEligibleEmployees(1, pagination.pageSize);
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
      toastService.error(error?.response?.data?.message || error?.message || "Failed to assign employees");
    } finally {
      setSubmitting(false);
    }
  };

  const columns: ColumnsType<EmployeeRow> = [
    {
      title: "EMP ID",
      dataIndex: "empNo",
      key: "empNo",
      width: 110,
      render: (text) => <Text strong style={{ color: "#0369a1" }}>{text}</Text>,
    },
    {
      title: "EMPLOYEE NAME",
      dataIndex: "empName",
      key: "empName",
      render: (name, record) => (
        <div>
          <span style={{ fontWeight: 500, color: "#0f172a" }}>{name}</span>
          {alreadyAssignedEmpNos.includes(record.empNo) && (
            <Tag color="orange" style={{ marginLeft: 8, fontSize: 11 }}>
              Already Assigned
            </Tag>
          )}
        </div>
      ),
    },
    {
      title: "DEPARTMENT",
      dataIndex: "department",
      key: "department",
      render: (dept) => dept || "-",
    },
    {
      title: "DESIGNATION",
      dataIndex: "designation",
      key: "designation",
      render: (desig) => desig || "-",
    },
    {
      title: "BRANCH",
      dataIndex: "branchName",
      key: "branchName",
      render: (branch) => branch || "-",
    },
  ];

  const rowSelection = {
    selectedRowKeys,
    onChange: (keys: React.Key[]) => {
      setSelectedRowKeys(keys);
    },
  };

  return (
    <Modal
      title={
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <UserAddOutlined style={{ color: "#1677ff", fontSize: 20 }} />
          <span>Assign Employees to Travel Deduction</span>
        </div>
      }
      open={open}
      onCancel={onCancel}
      width={780}
      centered
      destroyOnClose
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

      {/* Filter Options for Employee List */}
      <Row gutter={[12, 12]} style={{ marginBottom: 16 }}>
        <Col xs={24} sm={10}>
          <Input
            placeholder="Search by Employee ID or Name"
            prefix={<SearchOutlined style={{ color: "#94a3b8" }} />}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            onPressEnter={handleSearch}
            allowClear
          />
        </Col>
        <Col xs={12} sm={7}>
          <Select
            placeholder="Select Branch"
            value={selectedBranch}
            onChange={setSelectedBranch}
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
        <Col xs={12} sm={7}>
          <Select
            placeholder="Select Department"
            value={selectedDepartment}
            onChange={setSelectedDepartment}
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
      </Row>

      {/* Selection Status Banner */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 8,
        }}
      >
        <Text type="secondary" style={{ fontSize: 13 }}>
          Select employees to assign to this travel deduction:
        </Text>
        <Tag color={selectedRowKeys.length > 0 ? "processing" : "default"}>
          {selectedRowKeys.length} employee(s) selected
        </Tag>
      </div>

      {/* Multi-Select Table */}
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
        scroll={{ y: 240 }}
      />

      <Divider style={{ margin: "16px 0 12px" }} />

      {/* Assignment Date & Status Settings */}
      <Row gutter={16} align="middle">
        <Col xs={24} sm={12}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <span style={{ fontWeight: 500, fontSize: 13, color: "#334155" }}>
              Effective From:
            </span>
            <DatePicker
              value={effectiveFrom}
              onChange={(date) => setEffectiveFrom(date || dayjs())}
              format="DD/MM/YYYY"
              allowClear={false}
              style={{ flex: 1 }}
            />
          </div>
        </Col>
        <Col xs={24} sm={12}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, justifyContent: "flex-end" }}>
            <span style={{ fontWeight: 500, fontSize: 13, color: "#334155" }}>
              Status:
            </span>
            <Switch
              checked={isActive}
              onChange={setIsActive}
              checkedChildren="Active"
              unCheckedChildren="Inactive"
            />
          </div>
        </Col>
      </Row>
    </Modal>
  );
};

export default AssignEmployeesModal;

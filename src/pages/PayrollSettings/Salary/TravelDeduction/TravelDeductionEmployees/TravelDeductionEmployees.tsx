import React, { useEffect, useState } from "react";
import { useNavigate, useParams, useLocation } from "react-router-dom";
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
  Grid,
  Tag,
  Input,
  Select,
  Space,
  Popconfirm,
  Tooltip,
  Modal,
  DatePicker,
} from "antd";
import dayjs, { Dayjs } from "dayjs";
import {
  ArrowLeftOutlined,
  HomeOutlined,
  PlusOutlined,
  DeleteOutlined,
  SearchOutlined,
  ReloadOutlined,
  StopOutlined,
  EditOutlined,
} from "@ant-design/icons";
import { formatTravelDate, travelPeriodTag } from "../travelPeriod";
import type { ColumnsType } from "antd/es/table";
import { superAdmin } from "../../../../../services/api.services";
import toastService from "../../../../../utils/toastService";
import { usePageTitle } from "../../../../../hooks/usePageTitle";
import { usePermissions } from "../../../../../hooks/usePermission";
import AssignEmployeesModal from "./Dialog/AssignEmployeesModal";
import "./TravelDeductionEmployees.css";

const { Title, Text } = Typography;
const { useBreakpoint } = Grid;
const { Option } = Select;

export interface AssignedEmployeeRecord {
  id: number;
  travelDeductionId: number;
  empNo: string;
  empName: string;
  department?: string;
  departmentId?: number;
  designation?: string;
  branchName?: string;
  branchId?: number;
  accommodation?: string;
  effectiveFrom?: string;
  effectiveTo?: string;
  status: string;
}

const TravelDeductionEmployees: React.FC = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const screens = useBreakpoint();
  const isMobile = !screens.md;

  const ruleTitle = (location.state as any)?.ruleTitle || "Travel Deduction";
  const ruleRecord = (location.state as any)?.record || null;
  const [currentRule, setCurrentRule] = useState<any>(ruleRecord);

  const effectiveRule = currentRule || ruleRecord;
  const effectiveTitle = (location.state as any)?.ruleTitle || (effectiveRule ? `${effectiveRule.salaryCategoryName || "Travel Deduction"} - ${effectiveRule.variableName || "Rule"}` : ruleTitle);
  usePageTitle(`${effectiveTitle} - Assigned Employees`);

  const { hasPermission } = usePermissions();
  const canCreate = hasPermission("PAYROLL_SETTINGS:CREATE");
  const canDelete = hasPermission("PAYROLL_SETTINGS:DELETE");
  const canEnd = canDelete || hasPermission("PAYROLL_SETTINGS:UPDATE");

  // "Stop travel" dialog: the record being ended and its last travel date
  const [ending, setEnding] = useState<AssignedEmployeeRecord | null>(null);
  const [lastTravelDate, setLastTravelDate] = useState<Dayjs | null>(null);
  const [savingEnd, setSavingEnd] = useState(false);

  const [assignments, setAssignments] = useState<AssignedEmployeeRecord[]>([]);
  const [loading, setLoading] = useState(false);

  // Filters
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedBranch, setSelectedBranch] = useState<number | undefined>(undefined);
  const [selectedDept, setSelectedDept] = useState<number | undefined>(undefined);
  const [selectedStatus, setSelectedStatus] = useState<string | undefined>(undefined);

  // Lookups
  const [branches, setBranches] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);

  // Pagination
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0,
  });

  const [addModalOpen, setAddModalOpen] = useState(false);

  useEffect(() => {
    loadLookups();
  }, []);

  useEffect(() => {
    if (id) {
      fetchAssignments(1, pagination.pageSize);
      if (!currentRule) {
        superAdmin.getTravelDeductionById(Number(id)).then((res: any) => {
          if (res?.data) {
            setCurrentRule(res.data);
          }
        }).catch(() => {});
      }
    }
  }, [id]);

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
      toastService.error("Error fetching lookups");
    }
  };

  const fetchAssignments = async (page: number = 1, size: number = 10) => {
    if (!id) return;
    setLoading(true);
    try {
      const params: any = {
        page: page - 1,
        size,
        searchTerm: searchTerm.trim() || undefined,
        branchId: selectedBranch,
        departmentId: selectedDept,
        status: selectedStatus,
      };

      const response = await superAdmin.getTravelDeductionAssignments(Number(id), params);

      if (response?.status && response.data) {
        const list = response.data.content || [];
        setAssignments(list);
        setPagination({
          current: (response.data.currentPage || 0) + 1,
          pageSize: response.data.pageSize || size,
          total: response.data.totalElements || 0,
        });
      } else {
        setAssignments([]);
        setPagination({ current: 1, pageSize: size, total: 0 });
      }
    } catch (error: any) {
      toastService.error(error?.message || "Failed to fetch assigned employees");
      setAssignments([]);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = () => {
    fetchAssignments(1, pagination.pageSize);
  };

  const handleReset = () => {
    setSearchTerm("");
    setSelectedBranch(undefined);
    setSelectedDept(undefined);
    setSelectedStatus(undefined);
    if (!id) return;
    setLoading(true);
    superAdmin
      .getTravelDeductionAssignments(Number(id), { page: 0, size: pagination.pageSize })
      .then((response: any) => {
        if (response?.status && response.data) {
          setAssignments(response.data.content || []);
          setPagination({
            current: 1,
            pageSize: response.data.pageSize || pagination.pageSize,
            total: response.data.totalElements || 0,
          });
        }
      })
      .catch(() => { })
      .finally(() => setLoading(false));
  };

  const handleRemove = async (assignmentId: number) => {
    if (!id) return;
    try {
      await superAdmin.removeEmployeeFromTravelDeduction(Number(id), assignmentId);
      toastService.success("Travel entry deleted");
      fetchAssignments(pagination.current, pagination.pageSize);
    } catch (error: any) {
      toastService.error(typeof error === "string" ? error : "Failed to delete travel entry");
    }
  };

  const openEndDialog = (record: AssignedEmployeeRecord) => {
    setEnding(record);
    setLastTravelDate(record.effectiveTo ? dayjs(record.effectiveTo) : dayjs());
  };

  const handleEndTravel = async () => {
    if (!id || !ending || !lastTravelDate) return;
    setSavingEnd(true);
    try {
      await superAdmin.endTravelDeductionAssignment(Number(id), ending.id, lastTravelDate.format("YYYY-MM-DD"));
      toastService.success("Travel till date saved");
      setEnding(null);
      fetchAssignments(pagination.current, pagination.pageSize);
    } catch (error: any) {
      toastService.error(typeof error === "string" ? error : "Failed to save travel till date");
    } finally {
      setSavingEnd(false);
    }
  };

  const columns: ColumnsType<AssignedEmployeeRecord> = [
    {
      title: "EMP ID",
      dataIndex: "empNo",
      key: "empNo",
      width: 120,
      render: (empNo: string) => (
        <Text strong style={{ color: "#0284c7" }}>
          {empNo}
        </Text>
      ),
    },
    {
      title: "EMPLOYEE NAME",
      dataIndex: "empName",
      key: "empName",
      render: (name: string) => (
        <span style={{ fontWeight: 500, color: "#0f172a" }}>{name}</span>
      ),
    },
    {
      title: "DEPARTMENT",
      dataIndex: "department",
      key: "department",
      render: (dept: string) => dept || "—",
    },
    {
      title: "DESIGNATION",
      dataIndex: "designation",
      key: "designation",
      render: (desig: string) => desig || "—",
    },
    {
      title: "BRANCH",
      dataIndex: "branchName",
      key: "branchName",
      render: (branch: string) => branch || "—",
    },
    {
      title: "TRAVEL FROM",
      dataIndex: "effectiveFrom",
      key: "effectiveFrom",
      width: 130,
      render: formatTravelDate,
    },
    {
      title: "TRAVEL TILL",
      dataIndex: "effectiveTo",
      key: "effectiveTo",
      width: 130,
      render: (till?: string) => (till ? formatTravelDate(till) : "Continuing"),
    },
    {
      title: "STATUS",
      key: "status",
      width: 110,
      render: (_, record) => travelPeriodTag(record),
    },
    {
      title: "ACTION",
      key: "action",
      width: 100,
      align: "center",
      render: (_, record) => (
        <Space size={0}>
          {canEnd && (
            <Tooltip title={record.effectiveTo ? "Change travel till date" : "Stop travel"}>
              <Button
                type="text"
                icon={record.effectiveTo ? <EditOutlined /> : <StopOutlined />}
                onClick={() => openEndDialog(record)}
              />
            </Tooltip>
          )}
          {canDelete && (
            <Popconfirm
              title="Delete this entry?"
              description={
                <div style={{ maxWidth: 280 }}>
                  Use only for an entry added by mistake. {record.empName} will not be charged for it. If they
                  stopped using the bus, use "Stop travel" instead.
                </div>
              }
              onConfirm={() => handleRemove(record.id)}
              okText="Delete"
              cancelText="Cancel"
              okButtonProps={{ danger: true }}
            >
              <Tooltip title="Delete wrong entry">
                <Button type="text" danger icon={<DeleteOutlined style={{ fontSize: 16 }} />} />
              </Tooltip>
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  return (
    <div style={{ padding: isMobile ? "16px" : "24px" }}>
      {/* Top Header & Breadcrumb - Matching Image 2 */}
      <Row gutter={[16, 16]} align="middle" style={{ marginBottom: 24 }}>
        <Col span={24}>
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
                  {ruleTitle} - Assigned Employees
                </Title>
                <Breadcrumb
                  style={{ marginTop: "4px" }}
                  items={[
                    { title: <HomeOutlined />, onClick: () => navigate("/") },
                    {
                      title: "Master Setting",
                      onClick: () => navigate("/payrollsettings"),
                    },
                    {
                      title: "Travel Deduction",
                      onClick: () => navigate("/payrollsettings/travel-deduction"),
                    },
                    { title: "Assigned Employees" },
                  ]}
                />
              </div>
            </Flex>
            <Flex align="center" gap="middle">
              {canCreate && (
                <Button
                  type="primary"
                  icon={<PlusOutlined />}
                  onClick={() => setAddModalOpen(true)}
                >
                  Add Employee
                </Button>
              )}
            </Flex>
          </Flex>
        </Col>
      </Row>

      {/* Filter Card */}
      <Card style={{ marginBottom: 20, boxShadow: "0 1px 2px rgba(0, 0, 0, 0.03)" }}>
        <Row gutter={[16, 16]} align="middle">
          <Col xs={24} sm={12} md={7}>
            <Input
              placeholder="Search by Employee ID or Name"
              prefix={<SearchOutlined style={{ color: "#94a3b8" }} />}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onPressEnter={handleSearch}
              allowClear
            />
          </Col>
          <Col xs={12} sm={6} md={5}>
            <Select
              placeholder="All Branches"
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
          <Col xs={12} sm={6} md={5}>
            <Select
              placeholder="All Departments"
              value={selectedDept}
              onChange={setSelectedDept}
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
          <Col xs={12} sm={6} md={3}>
            <Select
              placeholder="Status"
              value={selectedStatus}
              onChange={setSelectedStatus}
              allowClear
              style={{ width: "100%" }}
            >
              <Option value="ACTIVE">Active</Option>
              <Option value="ENDED">Ended</Option>
              <Option value="INACTIVE">Inactive</Option>
            </Select>
          </Col>
          <Col xs={12} sm={6} md={4}>
            <Space>
              <Button type="primary" icon={<SearchOutlined />} onClick={handleSearch}>
                Search
              </Button>
              <Button icon={<ReloadOutlined />} onClick={handleReset}>
                Reset
              </Button>
            </Space>
          </Col>
        </Row>
      </Card>

      {/* Main Table - Matching Image 2 */}
      {loading ? (
        <div style={{ textAlign: "center", padding: "50px" }}>
          <Spin size="large" />
        </div>
      ) : (
        <Card style={{ boxShadow: "0 1px 2px rgba(0, 0, 0, 0.03)" }}>
          <Table
            rowKey="id"
            columns={columns}
            dataSource={assignments}
            pagination={{
              current: pagination.current,
              pageSize: pagination.pageSize,
              total: pagination.total,
              showSizeChanger: true,
              pageSizeOptions: ["10", "20", "50"],
              showTotal: (total, range) => `${range[0]}-${range[1]} of ${total} employees`,
              onChange: (page, pageSize) => fetchAssignments(page, pageSize),
            }}
            scroll={{ x: "max-content" }}
          />
        </Card>
      )}

      <Modal
        title="Stop bus travel"
        open={!!ending}
        onCancel={() => setEnding(null)}
        onOk={handleEndTravel}
        okText="Save"
        okButtonProps={{ disabled: !lastTravelDate }}
        confirmLoading={savingEnd}
        destroyOnHidden
      >
        {ending && (
          <>
            <p>
              {ending.empName} ({ending.empNo}), travelling from {formatTravelDate(ending.effectiveFrom)}
            </p>
            <Space>
              <Text strong>Travel till (last day on the bus):</Text>
              <DatePicker
                value={lastTravelDate}
                onChange={setLastTravelDate}
                format="DD/MM/YYYY"
                disabledDate={(d) => !!ending.effectiveFrom && d.isBefore(dayjs(ending.effectiveFrom), "day")}
              />
            </Space>
            <p style={{ marginTop: 12, color: "#64748b" }}>
              The bus fee is charged for worked days up to and including this date. Salary already processed is
              not changed.
            </p>
          </>
        )}
      </Modal>

      {/* Assign Employees Modal - Matching Image 3 */}
      <AssignEmployeesModal
        open={addModalOpen}
        ruleId={Number(id)}
        ruleTitle={effectiveTitle}
        salaryCategoryId={effectiveRule?.salaryCategoryId}
        defaultAccommodationId={effectiveRule?.accommodationProvided}
        onSuccess={() => fetchAssignments(pagination.current, pagination.pageSize)}
        onCancel={() => setAddModalOpen(false)}
      />
    </div>
  );
};

export default TravelDeductionEmployees;

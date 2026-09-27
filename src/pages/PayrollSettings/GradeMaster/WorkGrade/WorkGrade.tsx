import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Table,
  Button,
  Tag,
  Card,
  Typography,
  Breadcrumb,
  Flex,
  Input,
  Space,
  Grid,
  Row,
  Col,
  Switch,
} from "antd";
import {
  EditOutlined,
  SearchOutlined,
  ReloadOutlined,
  PlusOutlined,
  HomeOutlined,
  ArrowLeftOutlined,
  TableOutlined,
  AppstoreOutlined,
} from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import { usePageTitle } from "../../../../hooks/usePageTitle";
import { usePermissions } from "../../../../hooks/usePermission";
import { ENTITY, OP, perm } from "../../../../constants/permissions";
import { superAdmin } from "../../../../services/api.services";
import toastService from "../../../../utils/toastService";
import CreateWorkGrade, { WorkGradeData } from "./Dialog/CreateWorkGrade";
import "./WorkGrade.css";

const { Title } = Typography;
const { useBreakpoint } = Grid;

const WorkGrade: React.FC = () => {
  const navigate = useNavigate();
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  usePageTitle("Work Grade");
  const { hasPermission } = usePermissions();
  const canCreate = hasPermission(perm(ENTITY.WORK_GRADE, OP.CREATE));
  const canUpdate = hasPermission(perm(ENTITY.WORK_GRADE, OP.UPDATE));

  const [viewMode, setViewMode] = useState<"table" | "card">("table");
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [selectedWorkGrade, setSelectedWorkGrade] = useState<WorkGradeData | null>(null);

  const [workGrades, setWorkGrades] = useState<WorkGradeData[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchText, setSearchText] = useState("");

  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0,
  });

  const currentViewMode = isMobile ? "card" : viewMode;

  const fetchWorkGrades = async (page: number = 1, size: number = 10, search: string = "") => {
    setLoading(true);
    try {
      const response = await superAdmin.searchWorkGrade(search, page - 1, size);
      if (response && response.data && response.data.content) {
        const mappedWorkGrades = response.data.content.map((item: any) => ({
          ...item,
          id: item.workGradeId,
          status: item.isActive,
        }));
        setWorkGrades(mappedWorkGrades);
        setPagination({
          current: (response.data.page ?? 0) + 1,
          pageSize: response.data.size ?? size,
          total: response.data.totalElements || 0,
        });
      }
    } catch (error: any) {
      toastService.error(error);
      setWorkGrades([]);
    } finally {
      setLoading(false);
    }
  };

  const [divisions, setDivisions] = useState<{ id: number; name: string }[]>([]);
  const [departments, setDepartments] = useState<{ id: number; name: string }[]>([]);
  const [workCapacities, setWorkCapacities] = useState<{ id: number; name: string }[]>([]);
  const [jobDetails, setJobDetails] = useState<{ id: number; name: string }[]>([]);

  const extractArray = (res: any): any[] => {
    if (!res) return [];
    if (Array.isArray(res)) return res;
    if (Array.isArray(res.data)) return res.data;
    if (Array.isArray(res.data?.content)) return res.data.content;
    return [];
  };

  const fetchLookups = async () => {
    try {
      const [divRes, deptRes, wcRes, jdRes] = await Promise.allSettled([
        superAdmin.getCommonLookups("DIV"),
        superAdmin.getCommonLookups("DEPT"),
        superAdmin.getAllActiveWorkCapacities(),
        superAdmin.getAllActiveJobDetails()
      ]);

      if (divRes.status === "fulfilled") {
        setDivisions(extractArray(divRes.value).map(d => ({ id: d.lookupId, name: d.lookupValue })));
      }
      if (deptRes.status === "fulfilled") {
        setDepartments(extractArray(deptRes.value).map(d => ({ id: d.lookupId, name: d.lookupValue })));
      }
      if (wcRes.status === "fulfilled") {
        setWorkCapacities(extractArray(wcRes.value).map(wc => ({ id: wc.capacityId, name: wc.capacityName })));
      }
      if (jdRes.status === "fulfilled") {
        setJobDetails(extractArray(jdRes.value).map(jd => ({ id: jd.jobDetailId, name: jd.jobDetailName })));
      }
    } catch (error) {
      console.error(error);
    }
  };

  useEffect(() => {
    fetchWorkGrades(pagination.current, pagination.pageSize, searchText);
    fetchLookups();
  }, []);

  const handleSearch = () => {
    setPagination((prev) => ({ ...prev, current: 1 }));
    fetchWorkGrades(1, pagination.pageSize, searchText);
  };

  const handleReset = () => {
    setSearchText("");
    setPagination((prev) => ({ ...prev, current: 1 }));
    fetchWorkGrades(1, pagination.pageSize, "");
  };

  const handleAdd = () => {
    setSelectedWorkGrade(null);
    setAddModalOpen(true);
  };

  const handleEdit = (record: WorkGradeData) => {
    setSelectedWorkGrade(record);
    setEditModalOpen(true);
  };

  const handleModalClose = () => {
    setAddModalOpen(false);
    setEditModalOpen(false);
    setSelectedWorkGrade(null);
  };

  const handleAddSuccess = (data: WorkGradeData) => {
    fetchWorkGrades(pagination.current, pagination.pageSize, searchText);
    handleModalClose();
  };

  const handleEditSuccess = (data: WorkGradeData) => {
    fetchWorkGrades(pagination.current, pagination.pageSize, searchText);
    handleModalClose();
  };

  const handleTableChange = (page: number, pageSize: number) => {
    fetchWorkGrades(page, pageSize, searchText);
  };

  const columns: ColumnsType<WorkGradeData> = [
    {
      title: "GRADE",
      dataIndex: "grade",
      key: "grade",
      sorter: (a, b) => a.grade.localeCompare(b.grade),
    },
    {
      title: "DIVISION",
      dataIndex: "divisionName",
      key: "divisionName",
      render: (name) => name || "-",
    },
    {
      title: "DEPARTMENT",
      dataIndex: "departmentName",
      key: "departmentName",
      render: (name) => name || "-",
    },
    {
      title: "WORK CAPACITY",
      dataIndex: "workCapacityName",
      key: "workCapacityName",
      render: (name) => name || "-",
    },
    {
      title: "JOB DESCRIPTION",
      dataIndex: "jobDetailName",
      key: "jobDetailName",
      render: (name) => name || "-",
    },
    {
      title: "EFFICIENCY",
      dataIndex: "efficiency",
      key: "efficiency",
      render: (val) => val != null ? `${val}%` : "-",
    },
    {
      title: "SALARY",
      dataIndex: "salary",
      key: "salary",
    },
    {
      title: "STATUS",
      dataIndex: "status",
      key: "status",
      width: "10%",
      render: (status) => (
        <Tag color={status === 1 ? "success" : "error"}>
          {status === 1 ? "Active" : "Inactive"}
        </Tag>
      ),
      filters: [
        { text: "Active", value: 1 },
        { text: "Inactive", value: 0 },
      ],
      onFilter: (value, record) => record.status === value,
    },
    {
      title: "ACTION",
      key: "action",
      width: 80,
      render: (_, record) => (
        <Space>
          {canUpdate && (
            <Button type="link" onClick={() => handleEdit(record)}>
              <EditOutlined />
            </Button>
          )}
        </Space>
      ),
    },
  ];

  return (
    <div style={{ padding: isMobile ? "16px" : "24px" }}>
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
                  Work Grade
                </Title>
                <Breadcrumb
                  style={{ marginTop: "4px" }}
                  items={[
                    { title: <HomeOutlined />, onClick: () => navigate("/") },
                    {
                      title: "Master Setting",
                      onClick: () => navigate("/payrollsettings"),
                    },
                    { title: "Work Grade" },
                  ]}
                />
              </div>
            </Flex>
            <Flex align="center" gap="middle">
              {!isMobile && (
                <Space>
                  <TableOutlined />
                  <Switch
                    checked={viewMode === "table"}
                    onChange={(checked) =>
                      setViewMode(checked ? "table" : "card")
                    }
                    checkedChildren="Table"
                    unCheckedChildren="Card"
                  />
                  <AppstoreOutlined />
                </Space>
              )}
              {canCreate && (
                <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
                  Add Work Grade
                </Button>
              )}
            </Flex>
          </Flex>
        </Col>
      </Row>

      <Flex gap="small" style={{ marginBottom: 16 }}>
        <Input
          placeholder="Search"
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          onPressEnter={handleSearch}
          allowClear
          style={{ height: '32px' }}
        />
        <Button
          type="primary"
          icon={<SearchOutlined />}
          onClick={handleSearch}
          style={{ height: '32px' }}
        >
          {!isMobile && "Apply"}
        </Button>
        <Button icon={<ReloadOutlined />} onClick={handleReset} style={{ height: '32px' }}>
          {!isMobile && "Reset"}
        </Button>
      </Flex>

      {currentViewMode === "table" ? (
        <Table
          rowKey={(record: WorkGradeData) => record.id?.toString() || record.grade}
          columns={columns}
          dataSource={workGrades}
          loading={loading}
          pagination={{
            current: pagination.current,
            pageSize: pagination.pageSize,
            total: pagination.total,
            showSizeChanger: true,
            onChange: handleTableChange,
            onShowSizeChange: handleTableChange,
          }}
          scroll={{ x: isMobile ? 800 : undefined }}
        />
      ) : (
        <Row gutter={[16, 16]}>
          {workGrades.map((item) => (
            <Col xs={24} sm={12} md={8} lg={6} key={item.id?.toString() || item.grade}>
              <Card
                title={item.grade}
                size={isMobile ? "default" : "small"}
                extra={
                  canUpdate ? (
                    <Button
                      type="text"
                      icon={<EditOutlined />}
                      onClick={() => handleEdit(item)}
                    />
                  ) : null
                }
              >
                <Flex vertical gap="small">
                  <Flex justify="space-between">
                    <span style={{ color: "gray" }}>Division</span>
                    <span>{item.divisionName || "-"}</span>
                  </Flex>
                  <Flex justify="space-between">
                    <span style={{ color: "gray" }}>Department</span>
                    <span>{item.departmentName || "-"}</span>
                  </Flex>
                  <Flex justify="space-between">
                    <span style={{ color: "gray" }}>Efficiency</span>
                    <span>{item.efficiency != null ? `${item.efficiency}%` : "-"}</span>
                  </Flex>
                  <Flex justify="space-between">
                    <span style={{ color: "gray" }}>Salary</span>
                    <span>{item.salary != null ? item.salary : "-"}</span>
                  </Flex>
                  <Flex justify="space-between">
                    <span style={{ color: "gray" }}>Status</span>
                    <Tag color={item.status === 1 ? "success" : "error"}>
                      {item.status === 1 ? "Active" : "Inactive"}
                    </Tag>
                  </Flex>
                </Flex>
              </Card>
            </Col>
          ))}
        </Row>
      )}

      <CreateWorkGrade
        open={addModalOpen || editModalOpen}
        onCancel={handleModalClose}
        onSuccess={handleAddSuccess}
        editData={selectedWorkGrade}
      />
    </div>
  );
};

export default WorkGrade;

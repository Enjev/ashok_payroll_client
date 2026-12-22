import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Table,
  Button,
  Tag,
  Spin,
  Row,
  Col,
  Typography,
  Breadcrumb,
  Flex,
  Input,
  Space,
  Grid,
  Select,
} from "antd";
import {
  EditOutlined,
  SearchOutlined,
  ReloadOutlined,
  PlusOutlined,
  ArrowLeftOutlined,
  HomeOutlined,
} from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import toastService from "../../../../utils/toastService";
import AddEditTask, { TaskData } from "./Dialog/AddEditTask";
import { usePageTitle } from "../../../../hooks/usePageTitle";
import { usePermissions } from "../../../../hooks/usePermission";
import { superAdmin } from "../../../../services/api.services";

const { Title } = Typography;
const { useBreakpoint } = Grid;

const TaskPage: React.FC = () => {
  const navigate = useNavigate();
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  usePageTitle("Tasks");
  const { hasPermission } = usePermissions();
  const canCreate = hasPermission("TASK_MASTER:CREATE");
  const canUpdate = hasPermission("TASK_MASTER:UPDATE");

  const [dialogMode, setDialogMode] = useState<"add" | "edit" | null>(null);
  const [selectedTask, setSelectedTask] = useState<TaskData | null>(null);
  const [tasks, setTasks] = useState<TaskData[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [divisions, setDivisions] = useState<{ id: number; name: string }[]>([]);
  const [departments, setDepartments] = useState<{ id: number; name: string }[]>([]);
  const [divisionId, setDivisionId] = useState<number | undefined>();
  const [departmentId, setDepartmentId] = useState<number | undefined>();
  const [pagination, setPagination] = useState({ current: 1, pageSize: 10, total: 0 });

  useEffect(() => {
    fetchTasks();
    const toLookup = (res: any) =>
      (res?.data ?? res ?? [])
        .map((i: any) => ({ id: i.lookupId ?? i.id, name: i.lookupValue ?? i.name }))
        .filter((i: any) => i.id != null && i.name != null);
    Promise.all([superAdmin.getCommonLookups("DIV"), superAdmin.getCommonLookups("DEPT")])
      .then(([d, dep]) => {
        setDivisions(toLookup(d));
        setDepartments(toLookup(dep));
      })
      .catch(() => toastService.error("Failed to load divisions and departments"));
  }, []);

  const fetchTasks = async (
    page: number = 1,
    size: number = 10,
    search: string = "",
    div: number | undefined = divisionId,
    dept: number | undefined = departmentId
  ) => {
    setLoading(true);
    try {
      const response = await superAdmin.searchTask(search, page - 1, size, div, dept);
      if (response && response.data) {
        setTasks(response.data.content || []);
        setPagination({ current: page, pageSize: size, total: response.data.totalElements || 0 });
      } else {
        setTasks([]);
      }
    } catch (error: any) {
      toastService.error(typeof error === "string" ? error : error?.message || "Failed to fetch tasks");
      setTasks([]);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = () => {
    fetchTasks(1, pagination.pageSize, searchText.trim());
  };

  const handleReset = () => {
    setSearchText("");
    setDivisionId(undefined);
    setDepartmentId(undefined);
    fetchTasks(1, pagination.pageSize, "", undefined, undefined);
  };

  const handleTableChange = (page: number, pageSize?: number) => {
    fetchTasks(page, pageSize ?? pagination.pageSize, searchText.trim());
  };

  const columns: ColumnsType<TaskData> = [
    { title: "Task Name", dataIndex: "taskName", key: "taskName" },
    { title: "Division", dataIndex: "divisionName", key: "divisionName", render: (v?: string) => v || "-" },
    { title: "Department", dataIndex: "departmentName", key: "departmentName", render: (v?: string) => v || "-" },
    { title: "Min Persons", dataIndex: "minPersons", key: "minPersons", align: "center" },
    { title: "Max Persons", dataIndex: "maxPersons", key: "maxPersons", align: "center" },
    {
      title: "Status",
      dataIndex: "isActive",
      key: "isActive",
      render: (status: number) => (
        <Tag color={status === 1 ? "success" : "error"}>{status === 1 ? "Active" : "Inactive"}</Tag>
      ),
    },
    {
      title: "Action",
      key: "action",
      render: (_, record) => (
        <Space>
          {canUpdate && (
            <Button
              type="link"
              onClick={() => {
                setSelectedTask(record);
                setDialogMode("edit");
              }}
            >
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
                  Tasks
                </Title>
                <Breadcrumb
                  style={{ marginTop: "4px" }}
                  items={[
                    { title: <HomeOutlined />, onClick: () => navigate("/") },
                    { title: "Master Setting", onClick: () => navigate("/payrollsettings") },
                    { title: "Tasks" },
                  ]}
                />
              </div>
            </Flex>
            {canCreate && (
              <Button
                type="primary"
                icon={<PlusOutlined />}
                onClick={() => {
                  setSelectedTask(null);
                  setDialogMode("add");
                }}
              >
                Add Task
              </Button>
            )}
          </Flex>
        </Col>
      </Row>

      <Flex gap="small" style={{ marginBottom: 24, width: "100%" }}>
        <Input
          placeholder="Search by task, division or department"
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          onPressEnter={handleSearch}
          allowClear
          style={{ height: "32px", flex: 1 }}
        />
        <Select
          allowClear
          showSearch
          optionFilterProp="label"
          placeholder="Division"
          value={divisionId}
          onChange={setDivisionId}
          options={divisions.map((d) => ({ label: d.name, value: d.id }))}
          style={{ width: isMobile ? 120 : 200 }}
        />
        <Select
          allowClear
          showSearch
          optionFilterProp="label"
          placeholder="Department"
          value={departmentId}
          onChange={setDepartmentId}
          options={departments.map((d) => ({ label: d.name, value: d.id }))}
          style={{ width: isMobile ? 120 : 200 }}
        />
        <Button type="primary" icon={<SearchOutlined />} onClick={handleSearch} style={{ height: "32px" }}>
          {!isMobile && "Apply"}
        </Button>
        <Button icon={<ReloadOutlined />} onClick={handleReset} style={{ height: "32px" }}>
          {!isMobile && "Reset"}
        </Button>
      </Flex>

      {loading ? (
        <div style={{ textAlign: "center", padding: "50px" }}>
          <Spin size="large" />
        </div>
      ) : (
        <Table
          rowKey="taskId"
          columns={columns}
          dataSource={tasks}
          scroll={{ x: "max-content" }}
          pagination={{
            current: pagination.current,
            pageSize: pagination.pageSize,
            total: pagination.total,
            showSizeChanger: true,
            onChange: handleTableChange,
            onShowSizeChange: handleTableChange,
          }}
        />
      )}

      <AddEditTask
        open={dialogMode !== null}
        mode={dialogMode ?? "add"}
        taskData={selectedTask}
        onSave={() => fetchTasks(pagination.current, pagination.pageSize, searchText.trim())}
        onCancel={() => setDialogMode(null)}
      />
    </div>
  );
};

export default TaskPage;

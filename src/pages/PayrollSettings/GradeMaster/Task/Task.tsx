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
  const [pagination, setPagination] = useState({ current: 1, pageSize: 10, total: 0 });

  useEffect(() => {
    fetchTasks();
  }, []);

  const fetchTasks = async (page: number = 1, size: number = 10, search: string = "") => {
    setLoading(true);
    try {
      const response = await superAdmin.searchTask(search, page - 1, size);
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
    const trimmed = searchText.trim();
    if (!trimmed) {
      toastService.error("Enter at least one character");
      return;
    }
    fetchTasks(1, pagination.pageSize, trimmed);
  };

  const handleReset = () => {
    setSearchText("");
    fetchTasks(1, pagination.pageSize);
  };

  const handleTableChange = (page: number, pageSize?: number) => {
    fetchTasks(page, pageSize ?? pagination.pageSize, searchText.trim());
  };

  const columns: ColumnsType<TaskData> = [
    { title: "Task Name", dataIndex: "taskName", key: "taskName" },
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
          placeholder="Search"
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          onPressEnter={handleSearch}
          allowClear
          style={{ height: "32px", flex: 1 }}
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

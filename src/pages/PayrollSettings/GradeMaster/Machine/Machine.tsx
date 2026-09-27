import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Table,
  Button,
  Tag,
  Card,
  Spin,
  Row,
  Col,
  Typography,
  Breadcrumb,
  Flex,
  Input,
  Space,
  Grid,
  Switch,
} from "antd";
import {
  EditOutlined,
  SearchOutlined,
  ReloadOutlined,
  PlusOutlined,
  ArrowLeftOutlined,
  HomeOutlined,
  TableOutlined,
  AppstoreOutlined,
} from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import toastService from "../../../../utils/toastService";
import AddEditMachine, { MachineData } from "./Dialog/AddEditMachine";
import { usePageTitle } from "../../../../hooks/usePageTitle";
import { usePermissions } from "../../../../hooks/usePermission";
import { ENTITY, OP, perm } from "../../../../constants/permissions";
import { superAdmin } from "../../../../services/api.services";
import "./Machine.css";

const { Title } = Typography;
const { useBreakpoint } = Grid;

const MachinePage: React.FC = () => {
  const navigate = useNavigate();
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  usePageTitle("Machines");
  const { hasPermission } = usePermissions();
  const canCreate = hasPermission(perm(ENTITY.MACHINE, OP.CREATE));
  const canUpdate = hasPermission(perm(ENTITY.MACHINE, OP.UPDATE));

  const [viewMode, setViewMode] = useState<"table" | "card">("table");
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [selectedMachine, setSelectedMachine] = useState<MachineData | null>(null);
  const [machines, setMachines] = useState<MachineData[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchText, setSearchText] = useState("");

  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0,
  });

  const currentViewMode = isMobile ? "card" : viewMode;

  useEffect(() => {
    fetchMachines();
  }, []);

  const fetchMachines = async (
    page: number = 1,
    size: number = 10,
    search: string = ""
  ) => {
    setLoading(true);
    try {
      const response = await superAdmin.searchMachine(search, page - 1, size);
      if (response && response.data) {
        setMachines(response.data.content || []);
        setPagination({
          current: page,
          pageSize: size,
          total: response.data.totalElements || 0,
        });
      } else {
        setMachines([]);
      }
    } catch (error: any) {
      const msg = typeof error === "string" ? error : (error?.message || "Failed to fetch machines");
      toastService.error(msg);
      setMachines([]);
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
    fetchMachines(1, pagination.pageSize, trimmed);
  };

  const handleReset = () => {
    setSearchText("");
    fetchMachines(1, pagination.pageSize);
  };

  const handleTableChange = (page: number, pageSize?: number) => {
    const size = pageSize ?? pagination.pageSize;
    fetchMachines(page, size, searchText.trim());
  };

  const handleAdd = () => {
    setSelectedMachine(null);
    setAddModalOpen(true);
  };

  const handleEdit = (record: MachineData) => {
    setSelectedMachine(record);
    setEditModalOpen(true);
  };

  const handleModalSave = () => {
    fetchMachines(pagination.current, pagination.pageSize, searchText.trim());
  };

  const columns: ColumnsType<MachineData> = [
    {
      title: "Machine Name",
      dataIndex: "machineName",
      key: "machineName",
    },
    {
      title: "Division",
      dataIndex: "divisionName",
      key: "divisionName",
    },
    {
      title: "Department",
      dataIndex: "departmentName",
      key: "departmentName",
    },
    {
      title: "Status",
      dataIndex: "isActive",
      key: "isActive",
      render: (status: number) => (
        <Tag color={status === 1 ? "success" : "error"}>
          {status === 1 ? "Active" : "Inactive"}
        </Tag>
      ),
    },
    {
      title: "Action",
      key: "action",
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
                  Machines
                </Title>
                <Breadcrumb
                  style={{ marginTop: "4px" }}
                  items={[
                    { title: <HomeOutlined />, onClick: () => navigate("/") },
                    {
                      title: "Master Setting",
                      onClick: () => navigate("/payrollsettings"),
                    },
                    { title: "Machines" },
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
                  Add Machine
                </Button>
              )}
            </Flex>
          </Flex>
        </Col>
      </Row>

      <Flex gap="small" style={{ marginBottom: 24, width: '100%' }}>
        <Input
          placeholder="Search"
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          onPressEnter={handleSearch}
          allowClear
          style={{ height: '32px', flex: 1 }}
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

      {loading ? (
        <div style={{ textAlign: "center", padding: "50px" }}>
          <Spin size="large" />
        </div>
      ) : currentViewMode === "table" ? (
        <Table
          rowKey="machineId"
          columns={columns}
          dataSource={machines}
          pagination={{
            current: pagination.current,
            pageSize: pagination.pageSize,
            total: pagination.total,
            showSizeChanger: true,
            onChange: handleTableChange,
            onShowSizeChange: handleTableChange,
          }}
        />
      ) : (
        <Row gutter={[16, 16]}>
          {machines.map((item) => (
            <Col xs={24} sm={12} md={8} lg={6} key={item.machineId}>
              <Card
                title={item.machineName}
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
                    <span>Division:</span>
                    <span>{item.divisionName}</span>
                  </Flex>
                  <Flex justify="space-between">
                    <span>Department:</span>
                    <span>{item.departmentName}</span>
                  </Flex>
                  <Flex justify="space-between">
                    <span>Status:</span>
                    <Tag color={item.isActive === 1 ? "success" : "error"}>
                      {item.isActive === 1 ? "Active" : "Inactive"}
                    </Tag>
                  </Flex>
                </Flex>
              </Card>
            </Col>
          ))}
        </Row>
      )}
      <AddEditMachine
        open={addModalOpen}
        machineData={selectedMachine}
        mode="add"
        onSave={handleModalSave}
        onCancel={() => setAddModalOpen(false)}
      />
      <AddEditMachine
        open={editModalOpen}
        machineData={selectedMachine}
        mode="edit"
        onSave={handleModalSave}
        onCancel={() => setEditModalOpen(false)}
      />
    </div>
  );
};

export default MachinePage;

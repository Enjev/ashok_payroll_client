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
import AddEditRequiredManPower, { RequiredManPowerData } from "./Dialog/AddEditRequiredManPower";

import "./RequiredManPower.css";

const { Title } = Typography;
const { useBreakpoint } = Grid;

const RequiredManPowerPage: React.FC = () => {
  const navigate = useNavigate();
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  usePageTitle("Required Man Power");
  const { hasPermission } = usePermissions();
  const canCreate = hasPermission(perm(ENTITY.REQUIRED_MANPOWER, OP.CREATE));
  const canUpdate = hasPermission(perm(ENTITY.REQUIRED_MANPOWER, OP.UPDATE));

  const [viewMode, setViewMode] = useState<"table" | "card">("table");
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState<RequiredManPowerData | null>(null);

  const [dataList, setDataList] = useState<RequiredManPowerData[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchText, setSearchText] = useState("");

  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0,
  });

  const currentViewMode = isMobile ? "card" : viewMode;

  const fetchData = async (page: number = 1, size: number = 10, search: string = "") => {
    setLoading(true);
    try {
      const res = await superAdmin.searchRequiredManPower({
        search: search.trim() || undefined,
        page: page - 1,
        size: size,
      });

      const pagedData = res?.data;
      const list = Array.isArray(pagedData?.content)
        ? pagedData.content
        : Array.isArray(res?.data)
        ? res.data
        : [];

      setDataList(list);
      setPagination({
        current: page,
        pageSize: size,
        total: pagedData?.totalElements ?? list.length,
      });
    } catch (error: any) {
      const errMsg = error?.response?.data?.message || error?.message || "Failed to fetch data";
      toastService.error(errMsg);
      setDataList([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData(pagination.current, pagination.pageSize, searchText);
  }, []);

  const handleSearch = () => {
    setPagination((prev) => ({ ...prev, current: 1 }));
    fetchData(1, pagination.pageSize, searchText);
  };

  const handleReset = () => {
    setSearchText("");
    setPagination((prev) => ({ ...prev, current: 1 }));
    fetchData(1, pagination.pageSize, "");
  };

  const handleAdd = () => {
    setSelectedRecord(null);
    setAddModalOpen(true);
  };

  const handleEdit = (record: RequiredManPowerData) => {
    setSelectedRecord(record);
    setEditModalOpen(true);
  };

  const handleModalClose = () => {
    setAddModalOpen(false);
    setEditModalOpen(false);
    setSelectedRecord(null);
  };

  const handleSuccess = () => {
    fetchData(pagination.current, pagination.pageSize, searchText);
    handleModalClose();
  };

  const handleTableChange = (page: number, pageSize: number) => {
    setPagination((prev) => ({ ...prev, current: page, pageSize }));
    fetchData(page, pageSize, searchText);
  };

  const columns: ColumnsType<RequiredManPowerData> = [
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
      title: "SHIFT",
      dataIndex: "shiftName",
      key: "shiftName",
      render: (name) => name || "-",
    },
    {
      title: "MAN POWER NEEDED",
      dataIndex: "manPowerNeeded",
      key: "manPowerNeeded",
      render: (val) => val ?? "-",
    },
    {
      title: "WEEKOFF MAN POWER",
      dataIndex: "weekoffManPower",
      key: "weekoffManPower",
      render: (val) => val || "-",
    },
    {
      title: "ABSENTEES",
      dataIndex: "absentees",
      key: "absentees",
      render: (val) => val ?? "-",
    },
    {
      title: "STATUS",
      dataIndex: "isActive",
      key: "isActive",
      width: "10%",
      render: (isActive, record) => {
        const active = isActive !== undefined ? isActive : record.status === 1;
        return (
          <Tag color={active ? "success" : "error"}>
            {active ? "Active" : "Inactive"}
          </Tag>
        );
      },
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
                  Required Man Power
                </Title>
                <Breadcrumb
                  style={{ marginTop: "4px" }}
                  items={[
                    { title: <HomeOutlined />, onClick: () => navigate("/") },
                    {
                      title: "Master Setting",
                      onClick: () => navigate("/payrollsettings"),
                    },
                    { title: "Required Man Power" },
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
                  Add Man Power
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
          rowKey={(record: RequiredManPowerData) => record.id?.toString() || Math.random().toString()}
          columns={columns}
          dataSource={dataList}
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
          {dataList.map((item) => (
            <Col xs={24} sm={12} md={8} lg={6} key={item.id?.toString()}>
              <Card
                title={item.divisionName}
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
                    <span style={{ color: "gray" }}>Department</span>
                    <span>{item.departmentName || "-"}</span>
                  </Flex>
                  <Flex justify="space-between">
                    <span style={{ color: "gray" }}>Shift</span>
                    <span>{item.shiftName || "-"}</span>
                  </Flex>
                  <Flex justify="space-between">
                    <span style={{ color: "gray" }}>Needed</span>
                    <span>{item.manPowerNeeded ?? "-"}</span>
                  </Flex>
                  <Flex justify="space-between">
                    <span style={{ color: "gray" }}>Weekoff</span>
                    <span>{item.weekoffManPower || "-"}</span>
                  </Flex>
                  <Flex justify="space-between">
                    <span style={{ color: "gray" }}>Absentees</span>
                    <span>{item.absentees ?? "-"}</span>
                  </Flex>
                  <Flex justify="space-between">
                    <span style={{ color: "gray" }}>Status</span>
                    {(() => {
                      const active = item.isActive !== undefined ? item.isActive : item.status === 1;
                      return (
                        <Tag color={active ? "success" : "error"}>
                          {active ? "Active" : "Inactive"}
                        </Tag>
                      );
                    })()}
                  </Flex>
                </Flex>
              </Card>
            </Col>
          ))}
        </Row>
      )}

      <AddEditRequiredManPower
        open={addModalOpen || editModalOpen}
        onCancel={handleModalClose}
        onSuccess={handleSuccess}
        editData={selectedRecord}
        existingRecords={dataList}
      />
    </div>
  );
};

export default RequiredManPowerPage;

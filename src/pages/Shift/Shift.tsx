import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AppstoreOutlined,
  ArrowLeftOutlined,
  EditOutlined,
  HomeOutlined,
  PlusOutlined,
  TableOutlined,
  SearchOutlined,
  ReloadOutlined,
  SyncOutlined,
  WarningOutlined,
  CheckCircleOutlined,
} from "@ant-design/icons";
import {
  Breadcrumb,
  Button,
  Card,
  Col,
  Flex,
  Grid,
  Input,
  Pagination,
  Row,
  Space,
  Spin,
  Switch,
  Table,
  Tag,
  Typography,
  Select,
  Alert,
  Modal,
  Tooltip,
  List,
} from "antd";
import { useAuth } from "../../route/AppContext";
import toastService from "../../utils/toastService";
import { superAdmin, shiftRotationService } from "../../services/api.services";
import { usePermissions } from "../../hooks/usePermission";
import AddEditShiftModal, { ShiftRow } from "./Dialogs/AddEditShiftModal";
import './Shift.css';
import dayjs from "dayjs";
import customParseFormat from "dayjs/plugin/customParseFormat";
dayjs.extend(customParseFormat);

const { Title } = Typography;
const { useBreakpoint } = Grid;

const Shift: React.FC = () => {
  const navigate = useNavigate();
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  const { user } = useAuth();
  const { hasPermission } = usePermissions();
  // Get orgId from the first shift data if available, otherwise use a default
  const [orgId, setOrgId] = useState<number>(0);

  const [viewMode, setViewMode] = useState<"table" | "card">("table");
  const [rows, setRows] = useState<ShiftRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [pagination, setPagination] = useState({ current: 1, pageSize: 10, total: 0 });
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"add" | "edit">("add");
  const [selected, setSelected] = useState<ShiftRow | null>(null);
  const [searchText, setSearchText] = useState("");
  const [selectedStatus, setSelectedStatus] = useState<boolean | null>(null);

  // Rotation loop health. Kept beside the list rather than on a separate page because the thing
  // that breaks a loop is always a shift row, and this is where those rows are edited.
  const [rotation, setRotation] = useState<any>(null);
  const [rotationBusy, setRotationBusy] = useState(false);

  const fetchRotationStatus = async () => {
    try {
      const resp = await shiftRotationService.getStatus();
      setRotation(resp?.data ?? resp ?? null);
    } catch {
      setRotation(null); // A missing status must never block the shift list itself.
    }
  };

  const handlePreviewRotation = async () => {
    setRotationBusy(true);
    try {
      const resp = await shiftRotationService.preview(undefined, true);
      const result = resp?.data ?? resp;
      const moves = result?.moved ?? [];

      Modal.confirm({
        title: `Rotation preview for ${result?.asOf ?? "today"}`,
        width: 620,
        okText: moves.length ? `Run rotation for ${moves.length} employees` : "Close",
        okButtonProps: { disabled: !moves.length },
        cancelText: "Cancel",
        content: (
          <div>
            <Typography.Paragraph type="secondary" style={{ marginBottom: 12 }}>
              {result?.message}
            </Typography.Paragraph>
            {moves.length > 0 && (
              <List
                size="small"
                bordered
                style={{ maxHeight: 260, overflowY: "auto" }}
                dataSource={moves.slice(0, 100)}
                renderItem={(m: any) => (
                  <List.Item>
                    <span style={{ fontSize: 13 }}>
                      <strong>{m.empName}</strong> ({m.empNo}){" "}
                      <Tag color="default" style={{ marginInline: 6 }}>{m.fromShiftName}</Tag>
                      →
                      <Tag color="blue" style={{ marginLeft: 6 }}>{m.toShiftName}</Tag>
                    </span>
                  </List.Item>
                )}
              />
            )}
            {(result?.skipped ?? []).length > 0 && (
              <Typography.Paragraph type="secondary" style={{ fontSize: 12, marginTop: 12, marginBottom: 0 }}>
                Skipped: {result.skipped.map((k: any) => `${k.empName} (${k.reason})`).join("; ")}
              </Typography.Paragraph>
            )}
          </div>
        ),
        onOk: async () => {
          if (!moves.length) return;
          try {
            // force=true so an admin can run the handover on a day that isn't the configured
            // weekday — the confirmation they just read is the authorisation for that.
            const runResp = await shiftRotationService.run(undefined, true);
            const runResult = runResp?.data ?? runResp;
            toastService.success(runResult?.message || "Rotation complete");
            fetchRotationStatus();
          } catch (e: any) {
            toastService.error(typeof e === "string" ? e : e?.message || "Rotation failed");
          }
        },
      });
    } catch (e: any) {
      toastService.error(typeof e === "string" ? e : e?.message || "Could not preview the rotation");
    } finally {
      setRotationBusy(false);
    }
  };

  const fetchData = async (page = 1, size = 10, search = "", isActive: boolean | null = null) => {
    setLoading(true);
    try {
      // Use search API for both listing and searching (supports pagination)
      const resp = await superAdmin.searchShifts(search, page - 1, size, isActive);

      if (resp && resp.data) {
        // Handle response structure { content, totalElements, ... }
        const resultData = resp.data.content || [];
        const total = resp.data.totalElements || 0;
        const currentPage = (resp.data.currentPage || 0) + 1; // Convert 0-based to 1-based
        const pageSize = resp.data.pageSize || size;

        // Filter and clean the data
        const validRows = resultData.map((row: ShiftRow, index: number) => ({
          ...row,
          key: row.shiftId || index, // Use shiftId as key
          shiftName: row.shiftName || `Shift ${index + 1}`,
          shiftCode: row.shiftCode || `CODE-${index + 1}`
        }));

        setRows(validRows);
        setPagination({
          current: currentPage,
          pageSize: pageSize,
          total: total
        });

      } else {
        toastService.error(resp?.message || "Failed to fetch shifts");
        setRows([]);
        setPagination({ ...pagination, total: 0 });
      }
    } catch (e: any) {
      toastService.error(e.message || "Failed to fetch shifts");
      setRows([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData(1, pagination.pageSize, "", null);
    fetchRotationStatus();
  }, []);

  const handleSearchClick = () => {
    fetchData(1, pagination.pageSize, searchText.trim(), selectedStatus);
  };

  const handleResetClick = () => {
    setSearchText("");
    setSelectedStatus(null);
    fetchData(1, pagination.pageSize, "", null);
  };

  const handleTableChange = (page: number, pageSize?: number) => {
    fetchData(page, pageSize || pagination.pageSize, searchText.trim(), selectedStatus);
  };

  const columns = [
    {
      title: "Shift Code",
      dataIndex: "shiftCode",
      width: 120,
      render: (code: string) => <Tag color="blue">{code}</Tag>
    },
    { title: "Shift Name", dataIndex: "shiftName" },
    {
      title: "Timing",
      key: "timing",
      render: (_: any, record: ShiftRow) => {
        const formatTime = (time?: string) => time ? dayjs(time, "HH:mm").format("hh:mm A") : '';
        return (
          <span>
            {formatTime(record.startTime)} - {formatTime(record.endTime)} 
            {record.isNextDay && <Tag color="purple" style={{marginLeft: 8, fontSize: '10px'}}>+1 Day</Tag>}
          </span>
        );
      }
    },
    {
      title: "Grace In",
      dataIndex: "graceInTime",
      render: (time: string) => time ? dayjs(time, "HH:mm").format("hh:mm A") : '-'
    },
    {
      title: "Grace Out",
      dataIndex: "graceOutTime",
      render: (time: string) => time ? dayjs(time, "HH:mm").format("hh:mm A") : '-'
    },
    {
      title: "Work (min)",
      dataIndex: "workDurationMins",
      render: (mins: number) => mins ? `${mins} min` : '-'
    },
    {
      title: "Break (min)",
      dataIndex: "breakDurationMins",
      render: (mins: number) => mins || 0
    },
    {
      title: "Early In (min)",
      dataIndex: "earlyInMins",
      render: (mins: number) => mins != null ? `${mins} min` : '-'
    },
    {
      title: "Late Out (min)",
      dataIndex: "lateOutMins",
      render: (mins: number) => mins != null ? `${mins} min` : '-'
    },
    {
      title: "Rotation",
      key: "rotation",
      width: 180,
      render: (_: any, record: ShiftRow) => {
        if (!record.isRotational) {
          return <Tag>Fixed</Tag>;
        }
        const day = record.rotationWeekday
          ? record.rotationWeekday.charAt(0) + record.rotationWeekday.slice(1).toLowerCase()
          : null;
        return (
          <Space direction="vertical" size={2}>
            <span style={{ fontSize: 12 }}>
              <SyncOutlined style={{ marginRight: 4 }} />
              {record.passesOnToShiftName
                ? <>→ <strong>{record.passesOnToShiftName}</strong></>
                : <Typography.Text type="warning">no pass-on shift</Typography.Text>}
            </span>
            <Typography.Text type="secondary" style={{ fontSize: 11 }}>
              {day ? `every ${day}` : "no rotation day"}
            </Typography.Text>
          </Space>
        );
      }
    },
    {
      title: "Status",
      dataIndex: "isActive",
      render: (isActive: boolean) => (
        <Tag color={isActive ? "success" : "error"}>
          {isActive ? "Active" : "Inactive"}
        </Tag>
      )
    },
    {
      title: "Action",
      key: "action",
      width: 100,
      render: (_: any, record: ShiftRow) => (
        <Space>
          {hasPermission("SHIFT:UPDATE") && (
            <Button
              type="text"
              icon={<EditOutlined />}
              onClick={() => {
                setSelected(record);
                setModalMode("edit");
                setModalOpen(true);
              }}
            />
          )}
        </Space>
      ),
    },
  ];

  // Use rows directly since server handles pagination
  const paginatedRows = rows;

  return (
    <div className={isMobile ? "shift-page-container-mobile" : "shift-page-container"}>
      <Row gutter={[16, 16]} align="middle" className="shift-header-row">
        <Col xs={24}>
          {isMobile ? (
            <Flex vertical gap="middle">
              <Flex justify="space-between" align="center">
                {hasPermission("SHIFT:CREATE") && (
                  <Button type="primary" icon={<PlusOutlined />} onClick={() => {
                    setModalMode("add");
                    setSelected(null);
                    setModalOpen(true);
                  }} size="small">Add Shift</Button>
                )}
              </Flex>
              <div className="shift-header-center">
                <Title level={3} className="shift-title">Shift</Title>
                <Breadcrumb className="shift-breadcrumb-center" items={[{ title: <HomeOutlined />, onClick: () => navigate("/") }, { title: "Shift Definitions" }]} />
              </div>
            </Flex>
          ) : (
            <Flex justify="space-between" align="center" wrap="wrap" gap="middle">
              <Flex align="center" gap="large">
                <div>
                  <Title level={2} className="shift-title">Shift</Title>
                  <Breadcrumb className="shift-breadcrumb-pointer" items={[{ title: <HomeOutlined />, onClick: () => navigate("/") }, { title: "Shift Definitions" }]} />
                </div>
              </Flex>
              <Flex gap="middle" align="center" wrap="wrap">
                <Space>
                  <TableOutlined />
                  <Switch checked={viewMode === "table"} onChange={(c) => setViewMode(c ? "table" : "card")} checkedChildren="Table" unCheckedChildren="Card" />
                  <AppstoreOutlined />
                </Space>
                {hasPermission("SHIFT:CREATE") && (
                  <Button type="primary" icon={<PlusOutlined />} onClick={() => {
                    setModalMode("add");
                    setSelected(null);
                    setModalOpen(true);
                  }}>Add Shift</Button>
                )}
              </Flex>
            </Flex>
          )}
        </Col>
      </Row>

      {rotation && rotation.state !== "NO_ROTATION" && (
        <Alert
          style={{ marginBottom: 16 }}
          type={rotation.valid ? "success" : "warning"}
          showIcon
          icon={rotation.valid ? <CheckCircleOutlined /> : <WarningOutlined />}
          message={rotation.message}
          description={
            rotation.valid ? (
              <Space wrap size={4} style={{ marginTop: 4 }}>
                {(rotation.loop ?? []).map((step: any, i: number) => (
                  <span key={step.shiftId}>
                    <Tag color="blue" style={{ marginRight: 4 }}>
                      {step.shiftName}
                      {typeof step.employeeCount === "number" && (
                        <Typography.Text type="secondary" style={{ fontSize: 11, marginLeft: 6 }}>
                          {step.employeeCount}
                        </Typography.Text>
                      )}
                    </Tag>
                    <span style={{ marginRight: 4, opacity: 0.6 }}>→</span>
                    {i === (rotation.loop.length - 1) && (
                      <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                        back to {rotation.loop[0].shiftName}
                      </Typography.Text>
                    )}
                  </span>
                ))}
              </Space>
            ) : (
              <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>
                {(rotation.problems ?? []).map((problem: string, i: number) => (
                  <li key={i} style={{ fontSize: 13 }}>{problem}</li>
                ))}
              </ul>
            )
          }
          action={
            rotation.valid && hasPermission("SHIFT:CREATE") ? (
              <Tooltip title="Show who would move, before writing anything">
                <Button size="small" icon={<SyncOutlined />} loading={rotationBusy} onClick={handlePreviewRotation}>
                  Run rotation
                </Button>
              </Tooltip>
            ) : undefined
          }
        />
      )}

      {/* Search bar section mirroring Employee.tsx and ShiftRoster.tsx pattern */}
      <Card variant="borderless" className="shift-search-card" styles={{ body: { padding: "16px 24px" } }}>
        <div className="shift-filter-row">
          <div className={isMobile ? "shift-filter-col-full" : "shift-filter-col-flex"}>
            <div className="shift-filter-label">Search Shift</div>
            <Input
              placeholder="Search name or code..."
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              onPressEnter={handleSearchClick}
              prefix={<SearchOutlined style={{ color: '#bfbfbf' }} />}
              allowClear
              className="shift-filter-input"
            />
          </div>

          <div className={isMobile ? "shift-filter-col-full" : "shift-filter-col-fixed"}>
            <div className="shift-filter-label">Status</div>
            <Select
              placeholder="Select Status"
              value={selectedStatus}
              onChange={(val: boolean | null) => setSelectedStatus(val)}
              className="shift-filter-select"
              allowClear
            >
              <Select.Option value={true}>Active</Select.Option>
              <Select.Option value={false}>Inactive</Select.Option>
            </Select>
          </div>

          <div className="shift-filter-actions">
            <Button
              type="primary"
              icon={<SearchOutlined />}
              onClick={handleSearchClick}
            >
              {!isMobile && "Apply"}
            </Button>
            <Button
              icon={<ReloadOutlined />}
              onClick={handleResetClick}
            >
              {!isMobile && "Reset"}
            </Button>
          </div>
        </div>
      </Card>

      {loading ? (
        <div className="shift-loading-container">
          <Spin size="large" />
        </div>
      ) : (
        <>
          {viewMode === "table" ? (
            <div className="shift-table-container">
              <Table
                columns={columns}
                dataSource={rows}
                rowKey="shiftId"
                pagination={false}
                size="small"
              />
              <Flex justify="flex-end" className="shift-pagination">
                <Pagination
                  current={pagination.current}
                  pageSize={pagination.pageSize}
                  total={pagination.total}
                  onChange={handleTableChange}
                  showSizeChanger
                  showQuickJumper
                  showTotal={(total, range) => `${range[0]}-${range[1]} of ${total} items`}
                />
              </Flex>
            </div>
          ) : (
            <div className="shift-card-view-container">
              <Row gutter={[16, 16]}>
                {rows.map((row) => (
                  <Col xs={24} sm={12} md={8} lg={6} key={row.shiftId}>
                    <Card
                      size="small"
                      title={row.shiftName}
                      extra={
                        <Space>
                          <Tag color={row.isActive ? "success" : "error"}>
                            {row.isActive ? "Active" : "Inactive"}
                          </Tag>
                          {hasPermission("SHIFT:UPDATE") && (
                            <Button
                              type="text"
                              icon={<EditOutlined />}
                              size="small"
                              onClick={() => {
                                setSelected(row);
                                setModalMode("edit");
                                setModalOpen(true);
                              }}
                            />
                          )}
                        </Space>
                      }
                    >
                      <div className="shift-card-detail">
                        <div><strong>Start:</strong> {dayjs(row.startTime, "HH:mm").format("hh:mm A")}</div>
                        <div>
                          <strong>End:</strong> {dayjs(row.endTime, "HH:mm").format("hh:mm A")}
                          {row.isNextDay && <Tag color="purple" style={{marginLeft: 8, fontSize: '10px'}}>+1 Day</Tag>}
                        </div>
                        <div><strong>Duration:</strong> {row.workDurationMins} min</div>
                      </div>
                    </Card>
                  </Col>
                ))}
              </Row>
              <Flex justify="flex-end" className="shift-pagination">
                <Pagination
                  current={pagination.current}
                  pageSize={pagination.pageSize}
                  total={pagination.total}
                  onChange={handleTableChange}
                  showSizeChanger
                  showQuickJumper
                  showTotal={(total, range) => `${range[0]}-${range[1]} of ${total} items`}
                />
              </Flex>
            </div>
          )}
        </>
      )}

      <AddEditShiftModal
        open={modalOpen}
        mode={modalMode}
        data={selected}
        orgId={orgId}
        onCancel={() => setModalOpen(false)}
        onSave={() => { fetchData(pagination.current, pagination.pageSize, searchText); fetchRotationStatus(); }}
      />
    </div>
  );
};

export default Shift;

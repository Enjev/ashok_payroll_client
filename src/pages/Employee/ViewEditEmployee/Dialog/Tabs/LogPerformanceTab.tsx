import React, { useEffect, useState, useMemo } from "react";
import {
  Card,
  Spin,
  Empty,
  Typography,
  Descriptions,
  Tag,
  Space,
  Flex,
  Button,
  Pagination,
  Segmented,
  Tooltip,
} from "antd";
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  FileTextOutlined,
} from "@ant-design/icons";
import { performanceLogService } from "../../../../../services/api.services";
import toastService from "../../../../../utils/toastService";
import RefreshableImg from "../../../../../components/RefreshableImg";
import WarningDialog from "../../../../../components/WarningDialog";
import AddLogModal from "../../../LogPerformance/AddLogModal";
import dayjs from "dayjs";

const { Title, Text } = Typography;

interface LogPerformanceTabProps {
  empNo: string;
}

const LogPerformanceTab: React.FC<LogPerformanceTabProps> = ({ empNo }) => {
  const [loading, setLoading] = useState(true);
  const [logs, setLogs] = useState<any[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalElements, setTotalElements] = useState(0);

  // Filter: 'ALL' | 'MERIT' | 'DEMERIT'
  const [filterType, setFilterType] = useState<string>("ALL");

  // Modals
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editData, setEditData] = useState<any>(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [logToDelete, setLogToDelete] = useState<number | null>(null);

  useEffect(() => {
    if (empNo) {
      fetchLogs(page, pageSize);
    }
  }, [empNo, page, pageSize]);

  const fetchLogs = async (currentPage = 1, size = 10) => {
    try {
      setLoading(true);
      const res = await performanceLogService.getLogsByEmployee(empNo, currentPage - 1, size);
      const data = res?.data || res;
      if (data?.content && Array.isArray(data.content)) {
        setLogs(data.content);
        setTotalElements(data.totalElements || 0);
      } else if (Array.isArray(data)) {
        setLogs(data);
        setTotalElements(data.length);
      } else {
        setLogs([]);
        setTotalElements(0);
      }
    } catch (err: any) {
      toastService.error(err?.toString() || "Failed to fetch performance logs");
      setLogs([]);
      setTotalElements(0);
    } finally {
      setLoading(false);
    }
  };

  const meritsCount = useMemo(
    () => logs.filter((l) => l.logType === "MERIT").length,
    [logs]
  );
  const demeritsCount = useMemo(
    () => logs.filter((l) => l.logType === "DEMERIT").length,
    [logs]
  );

  const filteredLogs = useMemo(() => {
    if (filterType === "ALL") return logs;
    return logs.filter((l) => l.logType === filterType);
  }, [logs, filterType]);

  const handleAdd = () => {
    setEditData({ empNo });
    setIsAddModalOpen(true);
  };

  const handleEdit = (item: any) => {
    setEditData(item);
    setIsAddModalOpen(true);
  };

  const handleDeleteClick = (id: number) => {
    setLogToDelete(id);
    setDeleteConfirmOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (logToDelete !== null) {
      try {
        setLoading(true);
        await performanceLogService.deleteLog(logToDelete);
        toastService.success("Performance log deleted successfully");
        setDeleteConfirmOpen(false);
        setLogToDelete(null);
        fetchLogs(page, pageSize);
      } catch (err: any) {
        toastService.error(err?.toString() || "Failed to delete log");
        setLoading(false);
      }
    }
  };

  return (
    <div style={{ padding: "8px 0" }}>
      {/* Tab Header: Summary Metrics, Filter & Add Action */}
      <Flex
        justify="space-between"
        align="center"
        wrap="wrap"
        gap="middle"
        style={{
          marginBottom: 20,
          background: "#fafafa",
          padding: "16px 20px",
          borderRadius: 8,
          border: "1px solid #f0f0f0",
        }}
      >
        <Flex align="center" gap="large" wrap="wrap">
          <Title level={4} style={{ margin: 0, display: "flex", alignItems: "center", gap: 8 }}>
            <FileTextOutlined style={{ color: "#000000" }} />
            <span>Log Performance</span>
          </Title>
          <Space size="middle">
            <Tag color="default" style={{ fontSize: "13px", padding: "3px 10px", borderRadius: 12 }}>
              Total: <strong>{totalElements}</strong>
            </Tag>
            <Tag color="success" style={{ fontSize: "13px", padding: "3px 10px", borderRadius: 12 }}>
              <CheckCircleOutlined style={{ marginRight: 4 }} />
              Merits: <strong>{meritsCount}</strong>
            </Tag>
            <Tag color="error" style={{ fontSize: "13px", padding: "3px 10px", borderRadius: 12 }}>
              <CloseCircleOutlined style={{ marginRight: 4 }} />
              Demerits: <strong>{demeritsCount}</strong>
            </Tag>
          </Space>
        </Flex>

        <Flex align="center" gap="middle" wrap="wrap">
          <Segmented
            value={filterType}
            onChange={(val) => setFilterType(val as string)}
            options={[
              { label: "All", value: "ALL" },
              { label: "Merits", value: "MERIT" },
              { label: "Demerits", value: "DEMERIT" },
            ]}
          />
          <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
            Add Log
          </Button>
        </Flex>
      </Flex>

      {/* Content Area */}
      {loading && logs.length === 0 ? (
        <div style={{ textAlign: "center", padding: "60px 0" }}>
          <Spin size="large" />
        </div>
      ) : filteredLogs.length === 0 ? (
        <Empty
          description={
            filterType === "ALL"
              ? "No performance logs recorded for this employee."
              : `No ${filterType.toLowerCase()} logs found.`
          }
          style={{ padding: "50px 0" }}
        />
      ) : (
        <div className="performance-logs-list">
          {filteredLogs.map((item) => (
            <Card
              key={item.id}
              title={
                <span style={{ fontWeight: 600, fontSize: "15px", color: "#1f1f1f" }}>
                  {item.title || "Performance Log"}
                </span>
              }
              style={{
                marginBottom: 20,
                borderRadius: 8,
                boxShadow: "0 1px 4px rgba(0, 0, 0, 0.04)",
                border: "1px solid #e8e8e8",
                overflow: "hidden",
              }}
              bodyStyle={{ padding: 0 }}
              extra={
                <Space size="small">
                  <Tooltip title="Edit">
                    <Button
                      type="text"
                      icon={<EditOutlined style={{ color: "#000000" }} />}
                      onClick={() => handleEdit(item)}
                    />
                  </Tooltip>
                  <Tooltip title="Delete">
                    <Button
                      type="text"
                      danger
                      icon={<DeleteOutlined />}
                      onClick={() => handleDeleteClick(item.id)}
                    />
                  </Tooltip>
                </Space>
              }
            >
              <Descriptions
                bordered
                column={1}
                size="small"
                labelStyle={{
                  width: "200px",
                  background: "#fafafa",
                  fontWeight: 600,
                  fontSize: "13px",
                  color: "#595959",
                  textTransform: "uppercase",
                  letterSpacing: "0.02em",
                  padding: "12px 16px",
                  borderRight: "1px solid #f0f0f0",
                }}
                contentStyle={{
                  padding: "12px 16px",
                  fontSize: "14px",
                  color: "#262626",
                  background: "#fff",
                }}
              >
                <Descriptions.Item label="EMPLOYEE">
                  <strong>{item.empNo}</strong>
                  {item.empName ? ` - ${item.empName}` : ""}
                </Descriptions.Item>
                <Descriptions.Item label="DATE OF INCIDENT">
                  {item.logDate ? dayjs(item.logDate).format("DD MMM YYYY") : "-"}
                </Descriptions.Item>
                <Descriptions.Item label="LOG TYPE">
                  <Tag
                    color={item.logType === "MERIT" ? "success" : "error"}
                    style={{
                      fontWeight: 600,
                      fontSize: "12px",
                      padding: "2px 12px",
                      borderRadius: 4,
                    }}
                  >
                    {item.logType}
                  </Tag>
                </Descriptions.Item>
                <Descriptions.Item label="DESCRIPTION">
                  <div style={{ whiteSpace: "pre-wrap", lineHeight: 1.6 }}>
                    {item.description || "-"}
                  </div>
                </Descriptions.Item>
                {item.imageUrl && (
                  <Descriptions.Item label="ATTACHED PROOF">
                    <div style={{ marginTop: 4 }}>
                      <RefreshableImg
                        src={item.imageUrl}
                        alt="Performance Proof"
                        style={{
                          maxWidth: "100%",
                          maxHeight: "300px",
                          objectFit: "contain",
                          border: "1px solid #d9d9d9",
                          borderRadius: "8px",
                          boxShadow: "0 2px 6px rgba(0,0,0,0.05)",
                        }}
                      />
                    </div>
                  </Descriptions.Item>
                )}
              </Descriptions>
            </Card>
          ))}

          {/* Pagination Controls */}
          {totalElements > pageSize && (
            <Flex justify="center" style={{ marginTop: 24, marginBottom: 16 }}>
              <Pagination
                current={page}
                pageSize={pageSize}
                total={totalElements}
                showSizeChanger
                pageSizeOptions={["5", "10", "20", "50"]}
                showTotal={(total, range) => `${range[0]}-${range[1]} of ${total} logs`}
                onChange={(p, s) => {
                  setPage(p);
                  setPageSize(s);
                }}
              />
            </Flex>
          )}
        </div>
      )}

      {/* Add / Edit Log Modal */}
      <AddLogModal
        visible={isAddModalOpen}
        onCancel={() => {
          setIsAddModalOpen(false);
          setEditData(null);
        }}
        editData={editData}
        onSuccess={() => {
          setIsAddModalOpen(false);
          setEditData(null);
          fetchLogs(page, pageSize);
        }}
      />

      {/* Delete Confirmation Modal */}
      <WarningDialog
        open={deleteConfirmOpen}
        title="Confirm Delete"
        content="Are you sure you want to delete this performance log?"
        cancelButtonLabel="Cancel"
        proceedButtonLabel="Delete"
        onCancel={() => {
          setDeleteConfirmOpen(false);
          setLogToDelete(null);
        }}
        onProceed={handleConfirmDelete}
      />
    </div>
  );
};

export default LogPerformanceTab;

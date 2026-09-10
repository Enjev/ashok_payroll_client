import React, { useState, useEffect } from "react";
import {
  Card,
  Table,
  Button,
  DatePicker,
  Typography,
  Space,
  Tag,
  message,
  Popconfirm,
  Breadcrumb,
  Flex,
  Tooltip,
} from "antd";
import {
  SyncOutlined,
  CheckCircleOutlined,
  UndoOutlined,
  HomeOutlined,
  ArrowLeftOutlined,
  CalculatorOutlined,
} from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import dayjs from "dayjs";
import { attendanceService } from "../../../services/api.services";
import "./MonthlySummary.css";

const { Title } = Typography;

interface MonthlySummaryData {
  monthlySummaryId: number;
  empNo: string;
  empName: string;
  branchName: string;
  totalWorkingDays: number;
  presentDays: number;
  absentDays: number;
  leaveDays: number;
  holidayDays: number;
  lopDays: number;
  status: string;
  unresolvedActionCount: number;
  finalizedAt?: string;
  finalizedBy?: string;
}

export const MonthlySummary: React.FC = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<MonthlySummaryData[]>([]);
  const [selectedMonth, setSelectedMonth] = useState<dayjs.Dayjs>(dayjs().subtract(1, 'month'));
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);

  const fetchSummaries = async (month: dayjs.Dayjs) => {
    setLoading(true);
    try {
      const year = month.year();
      const monthNum = month.month() + 1;
      const res = await attendanceService.getMonthlyAttendanceSummaries(year, monthNum);
      if (res && res.data) {
        setData(res.data);
      } else {
        setData([]);
      }
    } catch (err: any) {
      message.error(err || "Failed to fetch summaries");
      setData([]);
    } finally {
      setLoading(false);
      setSelectedRowKeys([]);
    }
  };

  useEffect(() => {
    fetchSummaries(selectedMonth);
  }, [selectedMonth]);

  const handleConsolidateAll = async () => {
    setLoading(true);
    try {
      const year = selectedMonth.year();
      const monthNum = selectedMonth.month() + 1;
      const res = await attendanceService.consolidateMonthlySummariesAll(year, monthNum);
      if (res && res.status) {
        message.success(res.message || "Consolidation successful");
        fetchSummaries(selectedMonth);
      }
    } catch (err: any) {
      message.error(err || "Failed to consolidate attendance");
      setLoading(false);
    }
  };

  const handleConsolidateOne = async (empNo: string) => {
    setLoading(true);
    try {
      const year = selectedMonth.year();
      const monthNum = selectedMonth.month() + 1;
      const res = await attendanceService.consolidateMonthlySummaryOne(empNo, year, monthNum);
      if (res && res.status) {
        message.success(res.message || `Consolidated for ${empNo}`);
        fetchSummaries(selectedMonth);
      }
    } catch (err: any) {
      message.error(err || "Failed to consolidate employee");
      setLoading(false);
    }
  };

  const handleFinalizeAll = async () => {
    setLoading(true);
    try {
      const year = selectedMonth.year();
      const monthNum = selectedMonth.month() + 1;
      const res = await attendanceService.finalizeAllMonthlySummaries(year, monthNum);
      if (res && res.status) {
        if (res.data && res.data.length > 0) {
          message.warning(`Finalized successfully, but skipped ${res.data.length} employees due to unresolved anomalies.`);
        } else {
          message.success(res.message || "All DRAFT records finalized");
        }
        fetchSummaries(selectedMonth);
      }
    } catch (err: any) {
      message.error(err || "Failed to finalize attendance");
      setLoading(false);
    }
  };

  const handleFinalizeOne = async (id: number) => {
    setLoading(true);
    try {
      const res = await attendanceService.finalizeMonthlySummary(id);
      if (res && res.status) {
        message.success("Record finalized successfully");
        fetchSummaries(selectedMonth);
      }
    } catch (err: any) {
      message.error(err || "Failed to finalize record");
      setLoading(false);
    }
  };

  const handleUnfinalizeOne = async (id: number) => {
    setLoading(true);
    try {
      const res = await attendanceService.unfinalizeMonthlySummary(id);
      if (res && res.status) {
        message.success("Record reverted to DRAFT");
        fetchSummaries(selectedMonth);
      }
    } catch (err: any) {
      message.error(err || "Failed to unfinalize record");
      setLoading(false);
    }
  };

  const columns = [
    {
      title: "Emp No",
      dataIndex: "empNo",
      key: "empNo",
      width: 100,
      render: (text: string) => <strong>{text}</strong>,
    },
    {
      title: "Employee Name",
      dataIndex: "empName",
      key: "empName",
      width: 200,
    },
    {
      title: "Branch",
      dataIndex: "branchName",
      key: "branchName",
      width: 150,
    },
    {
      title: "Present",
      dataIndex: "presentDays",
      key: "presentDays",
      align: "center" as const,
      width: 90,
      render: (val: number) => <Tag color="green">{val}</Tag>,
    },
    {
      title: "Absent",
      dataIndex: "absentDays",
      key: "absentDays",
      align: "center" as const,
      width: 90,
      render: (val: number) => val > 0 ? <Tag color="red">{val}</Tag> : val,
    },
    {
      title: "Leave",
      dataIndex: "leaveDays",
      key: "leaveDays",
      align: "center" as const,
      width: 90,
      render: (val: number) => val > 0 ? <Tag color="blue">{val}</Tag> : val,
    },
    {
      title: "LOP",
      dataIndex: "lopDays",
      key: "lopDays",
      align: "center" as const,
      width: 90,
      render: (val: number) => val > 0 ? <Tag color="volcano">{val}</Tag> : val,
    },
    {
      title: "Status",
      dataIndex: "status",
      key: "status",
      align: "center" as const,
      width: 120,
      render: (status: string, record: MonthlySummaryData) => {
        if (status === "FINALIZED") return <Tag color="success">FINALIZED</Tag>;
        if (record.unresolvedActionCount > 0) return <Tag color="error">BLOCKED</Tag>;
        return <Tag color="default">DRAFT</Tag>;
      },
    },
    {
      title: "Action",
      key: "action",
      width: 200,
      render: (_: any, record: MonthlySummaryData) => (
        <Space>
          {record.status === "FINALIZED" ? (
            <Popconfirm
              title="Revert to DRAFT?"
              description="This allows re-consolidation. Will fail if payroll is already run."
              onConfirm={() => handleUnfinalizeOne(record.monthlySummaryId)}
            >
              <Button size="small" type="dashed" danger icon={<UndoOutlined />}>
                Unfinalize
              </Button>
            </Popconfirm>
          ) : (
            <>
              <Tooltip title="Re-aggregate from daily records">
                <Button 
                  size="small" 
                  icon={<SyncOutlined />} 
                  onClick={() => handleConsolidateOne(record.empNo)}
                />
              </Tooltip>
              <Popconfirm
                title="Finalize Record?"
                description="This locks the record for payroll."
                onConfirm={() => handleFinalizeOne(record.monthlySummaryId)}
                disabled={record.unresolvedActionCount > 0}
              >
                <Button 
                  size="small" 
                  type="primary" 
                  icon={<CheckCircleOutlined />}
                  disabled={record.unresolvedActionCount > 0}
                >
                  Finalize
                </Button>
              </Popconfirm>
            </>
          )}
        </Space>
      ),
    },
  ];

  return (
    <div style={{ padding: 24 }} className="monthly-summary-page">
      <Flex justify="space-between" align="center" wrap="wrap" gap="middle" style={{ marginBottom: 24 }}>
        <Flex align="center" gap="large">
          <span onClick={() => navigate(-1)} style={{ cursor: 'pointer', color: '#1890ff', fontWeight: 500 }}>
            <ArrowLeftOutlined /> Back
          </span>
          <div>
            <Title level={3} style={{ margin: 0 }}>Monthly Attendance Summary</Title>
            <Breadcrumb
              style={{ marginTop: "4px" }}
              items={[
                { title: <HomeOutlined />, onClick: () => navigate("/") },
                { title: "Attendance", onClick: () => navigate("/attendance") },
                { title: "Monthly Summary" },
              ]}
            />
          </div>
        </Flex>
      </Flex>

      <Card>
        <Flex justify="space-between" align="center" style={{ marginBottom: 16 }}>
          <Space>
            <DatePicker 
              picker="month" 
              value={selectedMonth} 
              onChange={(val) => val && setSelectedMonth(val)} 
              allowClear={false}
            />
            <Button icon={<SyncOutlined />} onClick={() => fetchSummaries(selectedMonth)}>
              Refresh
            </Button>
          </Space>
          <Space>
            <Popconfirm
              title="Consolidate all employees?"
              description="This aggregates daily records for all active employees. Takes a few seconds."
              onConfirm={handleConsolidateAll}
            >
              <Button type="default" icon={<CalculatorOutlined />} loading={loading}>
                Consolidate All
              </Button>
            </Popconfirm>
            <Popconfirm
              title="Finalize all DRAFT records?"
              description="This locks all DRAFT records for payroll. Employees with unresolved anomalies will be skipped."
              onConfirm={handleFinalizeAll}
            >
              <Button type="primary" icon={<CheckCircleOutlined />} loading={loading}>
                Finalize All
              </Button>
            </Popconfirm>
          </Space>
        </Flex>

        <Table
          columns={columns}
          dataSource={data}
          rowKey="monthlySummaryId"
          loading={loading}
          pagination={{ pageSize: 50, showSizeChanger: true }}
          size="middle"
          scroll={{ x: 1000 }}
        />
      </Card>
    </div>
  );
};

export default MonthlySummary;

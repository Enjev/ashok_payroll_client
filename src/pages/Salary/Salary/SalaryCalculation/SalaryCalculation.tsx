import React, { useState } from "react";
import {
  Breadcrumb,
  Button,
  Card,
  Col,
  DatePicker,
  Flex,
  Form,
  Input,
  Row,
  Select,
  Space,
  Statistic,
  Table,
  Tag,
  Typography,
  Drawer,
  Divider,
  Switch,
  Checkbox,
  Modal,
  Alert,
  Spin,
} from "antd";
import {
  HomeOutlined,
  SearchOutlined,
  ReloadOutlined,
  CalculatorOutlined,
  EyeOutlined,
  DownloadOutlined,
  CheckCircleOutlined,
  TeamOutlined,
  BankOutlined,
  FileTextOutlined,
  ArrowLeftOutlined,
  TableOutlined,
  AppstoreOutlined,
  UnorderedListOutlined,
  LoadingOutlined,
} from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import dayjs from "dayjs";
import "./SalaryCalculation.css";
import { payrollCalculationService, superAdmin } from "../../../../services/api.services";
import { message } from "antd";

const { Title, Text } = Typography;

interface PayrollEmployee {
  key: string;
  empNo: string;
  empName: string;
  department: string;
  paidDays: number;
  lopDays: number;
  grossSalary: number;
  deductions: number;
  netSalary: number;
  overtimeHours?: number;
  totalDays?: number;
  lopDetails?: { date: string; reason: string }[];
  breakdown?: any;
  isProcessed?: boolean;
}

const SalaryCalculation: React.FC = () => {
  const navigate = useNavigate();
  const [filterForm] = Form.useForm();
  const [employees, setEmployees] = useState<PayrollEmployee[]>([]);
  const [loadingEmployees, setLoadingEmployees] = useState(false);
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);
  const [calculating, setCalculating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [calculated, setCalculated] = useState(false);
  const [drawerVisible, setDrawerVisible] = useState(false);
  const [selectedEmp, setSelectedEmp] = useState<PayrollEmployee | null>(null);
  const [viewMode, setViewMode] = useState<"table" | "card">("table");
  const [searchText, setSearchText] = useState("");
  const [payrollMonth, setPayrollMonth] = useState<any>(dayjs());
  const [lopModalVisible, setLopModalVisible] = useState(false);
  const [processedEmpIds, setProcessedEmpIds] = useState<string[]>([]);
  // Payroll Run state
  const [runResult, setRunResult] = useState<{ id: number; status: string; payMonth: string } | null>(null);
  const [pollingRunId, setPollingRunId] = useState<number | null>(null);
  // Interval ref so polling can be cleared on unmount and on terminal status
  const pollIntervalRef = React.useRef<ReturnType<typeof setInterval> | null>(null);

  // Clear polling interval when the component unmounts
  React.useEffect(() => {
    return () => {
      if (pollIntervalRef.current !== null) {
        clearInterval(pollIntervalRef.current);
        pollIntervalRef.current = null;
      }
    };
  }, []);

  // Filter state — mirrors Employee.tsx pattern
  const [branches, setBranches] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [selectedBranch, setSelectedBranch] = useState<number | null>(null);
  const [selectedDept, setSelectedDept] = useState<number | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);

  React.useEffect(() => {
    fetchLookups();
  }, []);

  const fetchLookups = async () => {
    try {
      const results = await Promise.allSettled([
        superAdmin.getActiveBranches(),
        superAdmin.getCommonLookups("DEPT"),
        superAdmin.getAllCategories(),
      ]);

      const [branchResSettled, deptResSettled, catResSettled] = results;

      // Shared helpers — same as Employee.tsx
      const extractApiData = (response: any) => {
        if (!response) return [];
        if (Array.isArray(response)) return response;
        if (response.data !== undefined && Array.isArray(response.data)) return response.data;
        if (response.data !== undefined && response.data.content !== undefined && Array.isArray(response.data.content)) return response.data.content;
        return response;
      };

      const processLookup = (res: any) => {
        const raw = extractApiData(res);
        return raw
          .map((item: any) => ({
            id: item.lookupId ?? item.id ?? item.value,
            name: item.lookupValue ?? item.name ?? item.label ?? item.value,
          }))
          .filter((item: any) => item.id != null && item.name != null);
      };

      // Branches
      if (branchResSettled.status === "fulfilled") {
        const res = branchResSettled.value;
        if (res.status) {
          setBranches(
            extractApiData(res).map((b: any) => ({
              id: b.branchId || b.id,
              name: b.branchName || b.name,
            }))
          );
        }
      }

      // Departments
      if (deptResSettled.status === "fulfilled") {
        const res = deptResSettled.value;
        if (res.status) setDepartments(processLookup(res));
      }

      // Salary Categories
      if (catResSettled.status === "fulfilled") {
        const res = catResSettled.value;
        if (res.status || Array.isArray(res.data) || Array.isArray(res)) {
          const raw = extractApiData(res);
          setCategories(
            raw
              .map((c: any) => ({ id: c.id, name: c.categoryName || c.name }))
              .filter((c: any) => c.id && c.name)
          );
        }
      }
    } catch (_err) {
      // Silently fail - filters will be empty
    }
  };

  const fetchProcessedStatus = async () => {
    try {
      const monthStr = payrollMonth ? payrollMonth.format("YYYY-MM") : dayjs().format("YYYY-MM");
      const res = await payrollCalculationService.getProcessedEmployees(monthStr);
      if (res?.data) {
        setProcessedEmpIds(res.data);
      } else {
        setProcessedEmpIds([]);
      }
    } catch (_err) {
      setProcessedEmpIds([]);
    }
  };

  React.useEffect(() => {
    fetchProcessedStatus();
  }, [payrollMonth]);

  const fetchEmployees = async () => {
    setLoadingEmployees(true);
    try {
      const request = {
        gridProperties: { pageNumber: 1, pageSize: 1000 },
        search: { searchTerm: searchText.trim() || undefined },
        branchId: selectedBranch || undefined,
        departmentId: selectedDept || undefined,
        categoryId: selectedCategory || undefined,
      };
      const res = await superAdmin.getAllEmployees(request);
      if (res?.data?.content) {
        const formatted = res.data.content.map((emp: any) => ({
          key: emp.empNo,
          empNo: emp.empNo,
          empName: emp.empName || `${emp.firstName || ""} ${emp.lastName || ""}`.trim(),
          department: emp.department || "N/A",
          paidDays: 0,
          lopDays: 0,
          totalDays: 0,
          grossSalary: 0,
          deductions: 0,
          netSalary: 0,
        }));
        setEmployees(formatted);
      } else {
        setEmployees([]);
      }
      setSelectedRowKeys([]);
      setCalculated(false);
      await fetchProcessedStatus();
    } catch (_error) {
      message.error("Failed to load employees");
    } finally {
      setLoadingEmployees(false);
    }
  };

  const handleReset = () => {
    setSearchText("");
    setSelectedBranch(null);
    setSelectedDept(null);
    setSelectedCategory(null);
    setEmployees([]);
    setCalculated(false);
    setSelectedRowKeys([]);
  };


  const handleCalculate = async () => {
    setCalculating(true);
    try {
      const monthStr = payrollMonth ? payrollMonth.format("YYYY-MM") : dayjs().format("YYYY-MM");
      const res = await payrollCalculationService.calculatePreview(selectedRowKeys as string[], monthStr);
      if (res && res.data) {
        const updatedEmployees = employees.map(emp => {
          const calculatedData = res.data.find((c: any) => c.empNo === emp.empNo);
          if (calculatedData) {
            return {
              ...emp,
              // Backend returns BigDecimal which JSON-serialises as number
              paidDays: Number(calculatedData.paidDays) || 0,
              lopDays: Number(calculatedData.lopDays) || 0,
              totalDays: calculatedData.totalDays || 0,
              overtimeHours: Number(calculatedData.overtimeHours) || 0,
              lopDetails: calculatedData.lopDetails || [],
              grossSalary: Number(calculatedData.grossSalary) || 0,
              deductions: Number(calculatedData.deductions) || 0,
              netSalary: Number(calculatedData.netSalary) || 0,
              breakdown: calculatedData.breakdown
                ? {
                    basic: Number(calculatedData.breakdown.basic) || 0,
                    hra: Number(calculatedData.breakdown.hra) || 0,
                    specialAllowance: Number(calculatedData.breakdown.specialAllowance) || 0,
                    pfEmployee: Number(calculatedData.breakdown.pfEmployee) || 0,
                    esiEmployee: Number(calculatedData.breakdown.esiEmployee) || 0,
                    pfEmployer: Number(calculatedData.breakdown.pfEmployer) || 0,
                    esiEmployer: Number(calculatedData.breakdown.esiEmployer) || 0,
                    overtimePay: Number(calculatedData.breakdown.overtimePay) || 0,
                    lopDeduction: Number(calculatedData.breakdown.lopDeduction) || 0,
                    customAllowances: Number(calculatedData.breakdown.customAllowances) || 0,
                    customDeductions: Number(calculatedData.breakdown.customDeductions) || 0,
                  }
                : undefined,
            };
          }
          return emp;
        });
        setEmployees(updatedEmployees);
        setCalculated(true);
        message.success("Calculation preview updated for " + res.data.length + " employee(s)");
      }
    } catch (err: any) {
      message.error(err.toString() || "Calculation failed");
    } finally {
      setCalculating(false);
    }
  };

  const handleSaveAndProcess = async () => {
    setSaving(true);
    setRunResult(null);
    try {
      const monthStr = payrollMonth ? payrollMonth.format("YYYY-MM") : dayjs().format("YYYY-MM");
      const res = await payrollCalculationService.createRun(monthStr, "FULL_RUN", selectedRowKeys as string[]);
      if (res?.data) {
        const run = res.data as { id: number; status: string; payMonth: string };
        setRunResult({ id: run.id, status: "COMPUTING", payMonth: run.payMonth ?? monthStr });
        setPollingRunId(run.id);

        // Clear any pre-existing poll before starting a new one
        if (pollIntervalRef.current !== null) {
          clearInterval(pollIntervalRef.current);
          pollIntervalRef.current = null;
        }

        let attempts = 0;
        const MAX_ATTEMPTS = 100; // cap at ~5 minutes (100 × 3s)

        // Poll stored in ref; cleared on terminal status, max-attempts, or unmount
        pollIntervalRef.current = setInterval(async () => {
          attempts++;
          if (attempts > MAX_ATTEMPTS) {
            clearInterval(pollIntervalRef.current!);
            pollIntervalRef.current = null;
            setPollingRunId(null);
            message.warning(
              `Payroll run #${run.id} is still processing after 5 minutes. ` +
              `Check 'View Payroll Runs' for the latest status.`
            );
            return;
          }
          try {
            const pollRes = await payrollCalculationService.getRunById(run.id);
            if (pollRes?.data) {
              const updatedRun = pollRes.data as { id: number; status: string; payMonth: string };
              setRunResult({ id: updatedRun.id, status: updatedRun.status, payMonth: updatedRun.payMonth });
              const TERMINAL = ["COMPUTED", "APPROVED", "PUBLISHED", "REVERTED", "FAILED"];
              if (TERMINAL.includes(updatedRun.status)) {
                clearInterval(pollIntervalRef.current!);
                pollIntervalRef.current = null;
                setPollingRunId(null);
                if (updatedRun.status === "COMPUTED") {
                  message.success(`Payroll run #${run.id} computed successfully! Ready for approval.`);
                  fetchProcessedStatus();
                } else if (updatedRun.status === "FAILED") {
                  message.error(
                    `Payroll run #${run.id} failed during computation. ` +
                    `Check remarks in 'View Payroll Runs' for details.`
                  );
                }
              }
            }
          } catch {
            clearInterval(pollIntervalRef.current!);
            pollIntervalRef.current = null;
            setPollingRunId(null);
          }
        }, 3000);

        setSelectedRowKeys([]);
        setCalculated(false);
        message.info(`Payroll run #${run.id} created. Computing salaries in background...`);
      } else {
        message.error(res?.message || "Failed to create payroll run");
      }
    } catch (err: any) {
      message.error(err.toString() || "Processing failed");
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitWithConfirm = () => {
    const empCount = selectedRowKeys.length;
    const totalNet = employees
      .filter((r) => selectedRowKeys.includes(r.empNo))
      .reduce((sum, r) => sum + (Number(r.netSalary) || 0), 0);
    const monthLabel = payrollMonth ? payrollMonth.format("MMM YYYY") : "selected month";

    Modal.confirm({
      title: "Confirm Payroll Run",
      icon: null,
      width: 440,
      content: (
        <div style={{ paddingTop: 8 }}>
          <p style={{ marginBottom: 12 }}>
            You are about to submit a payroll run for <strong>{monthLabel}</strong>.
            Please verify the numbers below before proceeding.
          </p>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
            <tbody>
              <tr>
                <td style={{ padding: "6px 0", color: "#555" }}>Employees selected</td>
                <td style={{ padding: "6px 0", fontWeight: 600, textAlign: "right" }}>{empCount}</td>
              </tr>
              <tr style={{ borderTop: "1px solid #f0f0f0" }}>
                <td style={{ padding: "6px 0", color: "#555" }}>Total estimated net pay</td>
                <td style={{ padding: "6px 0", fontWeight: 600, textAlign: "right" }}>
                  ₹{totalNet.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </td>
              </tr>
            </tbody>
          </table>
          <p style={{ marginTop: 12, color: "#faad14", fontSize: 13 }}>
            ⚠ This will create a payroll run that requires approval before payslips are published.
          </p>
        </div>
      ),
      okText: "Yes, Submit Run",
      okType: "primary",
      cancelText: "Cancel",
      onOk: handleSaveAndProcess,
    });
  };

  const showDetails = (record: PayrollEmployee) => {
    setSelectedEmp(record);
    setDrawerVisible(true);
  };

  const columns = [
    { title: "Employee", render: (record: PayrollEmployee) => (<div><Text strong>{record.empName}</Text> {processedEmpIds.includes(record.empNo) && <Tag color="success" style={{ marginLeft: 8 }}>Processed</Tag>}<br/><Text type="secondary" style={{ fontSize: 12 }}>{record.empNo}</Text></div>) },
    { title: "Department", dataIndex: "department" },
    { title: "Days (Paid/LOP)", render: (record: PayrollEmployee) => (<Space><Tag color="blue">{record.paidDays} Paid</Tag>{record.lopDays > 0 && <Tag color="red">{record.lopDays} LOP</Tag>}</Space>) },
    { title: "Gross", render: (record: PayrollEmployee) => calculated && record.grossSalary ? `₹${record.grossSalary.toLocaleString()}` : "-" },
    { title: "Deductions", render: (record: PayrollEmployee) => calculated && record.deductions ? `₹${record.deductions.toLocaleString()}` : "-" },
    { title: "Net Salary", render: (record: PayrollEmployee) => calculated && record.netSalary ? <Text strong style={{ color: '#52c41a' }}>₹{record.netSalary.toLocaleString()}</Text> : "-" },
    { title: "Action", render: (record: PayrollEmployee) => calculated && record.grossSalary ? (<Button type="text" icon={<EyeOutlined style={{ color: '#1890ff' }}/>} onClick={() => showDetails(record)}>Details</Button>) : null },
  ];

  const renderCardView = (data: PayrollEmployee[]) => {
    return (
      <Row gutter={[16, 16]}>
        {data.map((record) => (
          <Col xs={24} sm={12} md={8} lg={6} key={record.key}>
            <Card
              hoverable
              size="small"
              title={<span style={{ fontWeight: 600 }}>{record.empName} {processedEmpIds.includes(record.empNo) && <Tag color="success" style={{ marginLeft: 8, fontSize: 10 }}>Processed</Tag>}</span>}
              extra={<Checkbox disabled={processedEmpIds.includes(record.empNo)} checked={selectedRowKeys.includes(record.key)} onChange={(e) => {
                 if (e.target.checked) setSelectedRowKeys([...selectedRowKeys, record.key]);
                 else setSelectedRowKeys(selectedRowKeys.filter(k => k !== record.key));
              }} />}
              style={{ borderRadius: 8, border: '1px solid #f0f0f0' }}
              actions={calculated ? [
                <Button key="details" type="text" size="small" icon={<EyeOutlined style={{ color: '#1890ff' }}/>} onClick={() => showDetails(record)}>Details</Button>
              ] : undefined}
            >
              <div style={{ fontSize: "13px", lineHeight: "1.9" }}>
                <div><span style={{ color: '#8c8c8c' }}>ID:</span> <span style={{ fontWeight: 500 }}>{record.empNo}</span></div>
                <div><span style={{ color: '#8c8c8c' }}>Dept:</span> {record.department}</div>
                <div><span style={{ color: '#8c8c8c' }}>Days:</span> <Tag color="blue" style={{marginLeft: 4, marginRight: 0}}>{record.paidDays} Paid</Tag>{record.lopDays > 0 && <Tag color="red" style={{marginLeft: 4}}>{record.lopDays} LOP</Tag>}</div>
                <div style={{ marginTop: 6, paddingTop: 6, borderTop: '1px dashed #f0f0f0' }}>
                  <span style={{ color: '#8c8c8c' }}>Gross:</span> <Typography.Text strong>{calculated && record.grossSalary ? `₹${record.grossSalary.toLocaleString()}` : "-"}</Typography.Text>
                </div>
                <div>
                  <span style={{ color: '#8c8c8c' }}>Net Pay:</span> <Typography.Text strong style={calculated && record.netSalary ? { color: '#52c41a' } : {}}>{calculated && record.netSalary ? `₹${record.netSalary.toLocaleString()}` : "-"}</Typography.Text>
                </div>
              </div>
            </Card>
          </Col>
        ))}
      </Row>
    );
  };

  return (
    <div style={{ padding: 24 }}>
      <Flex justify="space-between" align="center" style={{ marginBottom: 24 }}>
        <Flex align="center" gap="large">
          <span 
            onClick={() => navigate("/salary")} 
            style={{ cursor: "pointer", color: "black", display: "flex", alignItems: "center", gap: "8px", fontSize: "16px", fontWeight: 500 }}
          >
            <ArrowLeftOutlined /> Back
          </span>
          <div>
            <Title level={2} style={{ margin: 0 }}>Run Payroll</Title>
            <Breadcrumb style={{ marginTop: 4 }} items={[
              { title: <HomeOutlined />, onClick: () => navigate("/") },
              { title: "Salary", onClick: () => navigate("/salary") },
              { title: "Salary Calculation" },
            ]} />
          </div>
        </Flex>
        <Space>
          <Button
            icon={<UnorderedListOutlined />}
            onClick={() => navigate("/salary/payroll-runs")}
          >
            View Payroll Runs
          </Button>
          <TableOutlined />
          <Switch
            checked={viewMode === "table"}
            onChange={(checked) => setViewMode(checked ? "table" : "card")}
            checkedChildren="Table"
            unCheckedChildren="Card"
          />
          <AppstoreOutlined />
        </Space>
      </Flex>

      {/* Payroll Run status banner */}
      {runResult && (
        <Alert
          style={{ marginBottom: 16 }}
              type={runResult.status === "COMPUTED" ? "success" : runResult.status === "REVERTED" ? "warning" : runResult.status === "FAILED" ? "error" : "info"}
          showIcon
          icon={pollingRunId ? <Spin indicator={<LoadingOutlined spin />} size="small" /> : undefined}
          message={
            <span>
              <strong>Payroll Run #{runResult.id}</strong> — {runResult.payMonth} &nbsp;
              <Tag color={
                runResult.status === "COMPUTED" ? "success" :
                runResult.status === "APPROVED" ? "blue" :
                runResult.status === "PUBLISHED" ? "green" :
                runResult.status === "REVERTED" ? "warning" :
                runResult.status === "FAILED" ? "error" : "processing"
              }>{runResult.status === "COMPUTING" ? "COMPUTING…" : runResult.status}</Tag>
            </span>
          }
          description={
            runResult.status === "COMPUTING"
              ? "Salary computation is running in the background. This usually takes a few seconds."
              : runResult.status === "COMPUTED"
              ? "Run is ready for approval. Go to 'View Payroll Runs' to approve and publish."
              : runResult.status === "FAILED"
              ? "Computation failed. Check the remarks on this run in 'View Payroll Runs' for the error details and create a new run after fixing the configuration."
              : `Status: ${runResult.status}. Use 'View Payroll Runs' to manage this run.`
          }
          action={
            <Button size="small" icon={<UnorderedListOutlined />} onClick={() => navigate("/salary/payroll-runs")}>
              View Runs
            </Button>
          }
          closable
          onClose={() => setRunResult(null)}
        />
      )}

      <Card style={{ marginBottom: 24 }} styles={{ body: { padding: "16px 24px" } }}>
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 16, flexWrap: 'wrap' }}>
          <div style={{ width: 200 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Branch</div>
            <Select
              placeholder="Select Branch"
              style={{ width: '100%' }}
              allowClear
              showSearch
              optionFilterProp="label"
              value={selectedBranch}
              onChange={(val) => setSelectedBranch(val ?? null)}
              options={branches.map(b => ({ label: b.name, value: b.id }))}
            />
          </div>
          <div style={{ width: 200 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Department</div>
            <Select
              placeholder="Select Department"
              style={{ width: '100%' }}
              allowClear
              showSearch
              optionFilterProp="label"
              value={selectedDept}
              onChange={(val) => setSelectedDept(val ?? null)}
              options={departments.map(d => ({ label: d.name, value: d.id }))}
            />
          </div>
          <div style={{ width: 200 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Salary Category</div>
            <Select
              placeholder="Select Category"
              style={{ width: '100%' }}
              allowClear
              showSearch
              optionFilterProp="label"
              value={selectedCategory}
              onChange={(val) => setSelectedCategory(val ?? null)}
              options={categories.map(c => ({ label: c.name, value: c.id }))}
            />
          </div>
          <div style={{ flex: 1, minWidth: 180 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Search Employee</div>
            <Input
              placeholder="Emp No or Name..."
              prefix={<SearchOutlined style={{ color: '#bfbfbf' }} />}
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              onPressEnter={fetchEmployees}
              allowClear
              style={{ height: '32px' }}
            />
          </div>
          <div style={{ width: 180 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Payroll Month</div>
            <DatePicker
              picker="month"
              format="MMMM YYYY"
              value={payrollMonth}
              onChange={(val) => setPayrollMonth(val)}
              style={{ width: '100%', height: '32px' }}
              allowClear={false}
            />
          </div>
          <div>
            <Button type="primary" icon={<SearchOutlined />} onClick={fetchEmployees} loading={loadingEmployees} style={{ height: '32px' }}>Apply</Button>
          </div>
          <div>
            <Button icon={<ReloadOutlined />} onClick={handleReset} style={{ height: '32px' }}>Reset</Button>
          </div>
        </div>
      </Card>


      <Card>
        {viewMode === "table" ? (
          <Table
            rowSelection={{ 
              selectedRowKeys, 
              onChange: setSelectedRowKeys,
              getCheckboxProps: (record: PayrollEmployee) => ({
                disabled: processedEmpIds.includes(record.empNo),
              })
            }}
            columns={columns}
            dataSource={employees}
            pagination={false}
            loading={loadingEmployees}
          />
        ) : (
          renderCardView(employees)
        )}
      </Card>

      <Card style={{ marginTop: 24 }}>
        <Flex justify="end" gap="small">
          <Button type="primary" size="large" icon={<CalculatorOutlined />} onClick={handleCalculate} loading={calculating} disabled={selectedRowKeys.length === 0}>
            Calculate Selected ({selectedRowKeys.length})
          </Button>
          {calculated && (
            <Button
              type="primary"
              size="large"
              style={{ background: '#52c41a' }}
              icon={saving ? <LoadingOutlined /> : <CheckCircleOutlined />}
              loading={saving}
            onClick={handleSubmitWithConfirm}
              disabled={!!pollingRunId}
            >
              {saving ? "Creating Run…" : "Submit Payroll Run"}
            </Button>
          )}
        </Flex>
      </Card>

      <Drawer title="Salary Breakdown" width={800} open={drawerVisible} onClose={() => setDrawerVisible(false)}>
        {selectedEmp && (
          <div>
            <div className="details-drawer-header">
              <Title level={4} style={{ margin: 0 }}>{selectedEmp.empName}</Title>
              <Text type="secondary">{selectedEmp.empNo} | {selectedEmp.department}</Text>
            </div>
            
            <Row gutter={16} align="stretch">
              <Col span={8}>
                <Card title={<Space><FileTextOutlined /> Attendance</Space>} className="pillar-card" size="small" style={{ height: '100%', display: 'flex', flexDirection: 'column' }} styles={{ body: { flex: 1, display: 'flex', flexDirection: 'column' } }}>
                  <div style={{ flex: 1 }}>
                    <Flex justify="space-between" style={{ marginBottom: 8 }}><Text type="secondary">Total Days</Text><Text strong>{selectedEmp.totalDays || 0}</Text></Flex>
                    <Flex justify="space-between" style={{ marginBottom: 8 }}><Text type="secondary">Paid Days</Text><Text strong>{selectedEmp.paidDays}</Text></Flex>
                    <Flex justify="space-between" style={{ marginBottom: 8 }}><Text type="secondary">LOP Days</Text><Text strong type={selectedEmp.lopDays > 0 ? "danger" : undefined}>{selectedEmp.lopDays}</Text></Flex>
                    
                    {selectedEmp.lopDetails && selectedEmp.lopDetails.length > 0 && (
                      <Flex justify="end" style={{ marginBottom: 8 }}>
                        <Button type="link" size="small" onClick={() => setLopModalVisible(true)} style={{ padding: 0, fontSize: 12 }}>View Details</Button>
                      </Flex>
                    )}
                  </div>

                  <Divider style={{ margin: '12px 0' }} />
                  <Flex justify="space-between"><Text type="secondary">Overtime</Text><Text strong>{selectedEmp.overtimeHours || 0} hrs</Text></Flex>
                </Card>
              </Col>
              <Col span={8}>
                <Card title={<Space><BankOutlined /> Earnings</Space>} className="pillar-card" size="small" style={{ height: '100%', display: 'flex', flexDirection: 'column' }} styles={{ body: { flex: 1, display: 'flex', flexDirection: 'column' } }}>
                  <div style={{ flex: 1 }}>
                    <Flex justify="space-between" style={{ marginBottom: 8 }}><Text type="secondary">Basic</Text><Text strong>₹{selectedEmp.breakdown?.basic?.toLocaleString() || 0}</Text></Flex>
                    <Flex justify="space-between" style={{ marginBottom: 8 }}><Text type="secondary">HRA</Text><Text strong>₹{selectedEmp.breakdown?.hra?.toLocaleString() || 0}</Text></Flex>
                    <Flex justify="space-between" style={{ marginBottom: 8 }}><Text type="secondary">Special Allow.</Text><Text strong>₹{selectedEmp.breakdown?.specialAllowance?.toLocaleString() || 0}</Text></Flex>
                    {selectedEmp.breakdown?.overtimePay > 0 && (
                      <Flex justify="space-between" style={{ marginBottom: 8 }}><Text type="secondary">Overtime Pay</Text><Text strong>₹{selectedEmp.breakdown.overtimePay.toLocaleString()}</Text></Flex>
                    )}
                    {selectedEmp.breakdown?.customAllowances > 0 && (
                      <Flex justify="space-between" style={{ marginBottom: 8 }}><Text type="secondary">Other Allowances</Text><Text strong>₹{selectedEmp.breakdown.customAllowances.toLocaleString()}</Text></Flex>
                    )}
                  </div>
                  <Divider style={{ margin: '12px 0' }} />
                  <Flex justify="space-between"><Text strong>Total Gross</Text><Text strong>₹{selectedEmp.grossSalary?.toLocaleString() || 0}</Text></Flex>
                </Card>
              </Col>
              <Col span={8}>
                <Card title={<Space><CalculatorOutlined /> Deductions</Space>} className="pillar-card" size="small" style={{ height: '100%', display: 'flex', flexDirection: 'column' }} styles={{ body: { flex: 1, display: 'flex', flexDirection: 'column' } }}>
                  <div style={{ flex: 1 }}>
                    <Flex justify="space-between" style={{ marginBottom: 8 }}><Text type="secondary">PF</Text><Text strong>₹{selectedEmp.breakdown?.pfEmployee?.toLocaleString() || 0}</Text></Flex>
                    <Flex justify="space-between" style={{ marginBottom: 8 }}><Text type="secondary">ESI</Text><Text strong>₹{selectedEmp.breakdown?.esiEmployee?.toLocaleString() || 0}</Text></Flex>
                    {/* Tax / PT removed as per requirements */}
                    {selectedEmp.lopDays > 0 && selectedEmp.breakdown?.lopDeduction > 0 && (
                      <Flex justify="space-between" style={{ marginBottom: 8 }}><Text type="secondary">LOP Deduction</Text><Text strong type="danger">₹{selectedEmp.breakdown.lopDeduction.toLocaleString()}</Text></Flex>
                    )}
                    {selectedEmp.breakdown?.customDeductions > 0 && (
                      <Flex justify="space-between" style={{ marginBottom: 8 }}><Text type="secondary">Other Deductions</Text><Text strong type="danger">₹{selectedEmp.breakdown.customDeductions.toLocaleString()}</Text></Flex>
                    )}
                  </div>
                  <Divider style={{ margin: '12px 0' }} />
                  <Flex justify="space-between"><Text strong>Total Deductions</Text><Text strong>₹{selectedEmp.deductions?.toLocaleString() || 0}</Text></Flex>
                </Card>
              </Col>
            </Row>

            <div className="summary-banner">
              <Row>
                <Col span={8}><Text type="secondary">Monthly Cost</Text><br/><Text className="summary-value">₹{((selectedEmp.grossSalary || 0) + (selectedEmp.breakdown?.pfEmployer || 0) + (selectedEmp.breakdown?.esiEmployer || 0)).toLocaleString()}</Text></Col>
                <Col span={8}><Text type="secondary">Gross Payable</Text><br/><Text className="summary-value">₹{selectedEmp.grossSalary?.toLocaleString() || 0}</Text></Col>
                <Col span={8}><Text type="secondary">Net Salary</Text><br/><Text className="net-pay-value">₹{selectedEmp.netSalary?.toLocaleString() || 0}</Text></Col>
              </Row>
            </div>
          </div>
        )}
      </Drawer>

      <Modal
        title="LOP Details"
        open={lopModalVisible}
        onCancel={() => setLopModalVisible(false)}
        footer={null}
        width={400}
      >
        {selectedEmp?.lopDetails && (
          <Table 
            dataSource={selectedEmp.lopDetails} 
            pagination={false} 
            size="small"
            rowKey={(record: { date: string; reason: string }, index?: number) => String(index)}
            columns={[
              { title: 'Date', dataIndex: 'date', render: (val) => dayjs(val).format('MMM D, YYYY') },
              { title: 'Reason', dataIndex: 'reason', render: (val) => <Tag color="error">{val}</Tag> }
            ]}
          />
        )}
      </Modal>
    </div>
  );
};

export default SalaryCalculation;

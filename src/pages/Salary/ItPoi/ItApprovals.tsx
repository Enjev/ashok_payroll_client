import React, { useEffect, useState } from "react";
import { Table, Tabs, Button, Card, Typography, Select, Tag, Space, Popconfirm, Breadcrumb, Row, Col, Flex, Input, Tooltip, Switch, Grid } from "antd";
import toastService from "../../../utils/toastService";
import { employeeTabsService, superAdmin } from "../../../services/api.services";
import { CheckOutlined, CloseOutlined, ArrowLeftOutlined, HomeOutlined, SearchOutlined, ReloadOutlined, AppstoreOutlined, BarsOutlined, TableOutlined, EyeOutlined } from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import "./ItApprovals.css";

const { Title, Text } = Typography;
const { Option } = Select;
const { useBreakpoint } = Grid;

const ItApprovals: React.FC = () => {
  const navigate = useNavigate();
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  const [fy, setFy] = useState<string>(() => {
    const date = new Date();
    const year = date.getFullYear();
    return date.getMonth() < 3 ? `${year - 1}-${year}` : `${year}-${year + 1}`;
  });

  const [declarations, setDeclarations] = useState<any[]>([]);
  const [poiList, setPoiList] = useState<any[]>([]);
  const [loadingDec, setLoadingDec] = useState(false);
  const [loadingPoi, setLoadingPoi] = useState(false);
  
  const [viewType, setViewType] = useState<"table" | "card">("table");
  const [searchInput, setSearchInput] = useState("");
  const [activeSearch, setActiveSearch] = useState("");

  const [employees, setEmployees] = useState<{ label: string, value: string }[]>([]);
  const [branches, setBranches] = useState<{ id: number; name: string }[]>([]);
  const [selectedBranch, setSelectedBranch] = useState<number | null>(null);
  const [departments, setDepartments] = useState<any[]>([]);
  const [selectedDept, setSelectedDept] = useState<number | null>(null);
  const [designations, setDesignations] = useState<any[]>([]);
  const [selectedDesig, setSelectedDesig] = useState<number | null>(null);
  const [selectedEmployeeNo, setSelectedEmployeeNo] = useState<string | undefined>(undefined);

  useEffect(() => {
    fetchDeclarations();
    fetchPoi();
    fetchBranches();
    fetchDepartments();
    fetchDesignations();
    fetchSubordinates();
  }, [fy]);

  const fetchSubordinates = async () => {
      try {
          const resp = await superAdmin.getSubordinates();
          const raw = resp?.data && Array.isArray(resp.data) ? resp.data : Array.isArray(resp) ? resp : [];
          const subordinatesList = raw.map((emp: any) => ({
              label: `${emp.empName} (${emp.empNo})`,
              value: emp.empNo,
          }));
          setEmployees(subordinatesList);
      } catch (e: any) {
          console.error("Error fetching subordinates:", e);
      }
  };

  const fetchBranches = async () => {
      try {
          const resp = await superAdmin.getActiveBranches();
          const raw = resp?.data && Array.isArray(resp.data) ? resp.data : Array.isArray(resp) ? resp : [];
          const branchList = raw.map((b: any) => ({
              id: b.branchId || b.id,
              name: b.branchName || b.name,
          }));
          setBranches(branchList);
      } catch (e: any) {
          console.error("Error fetching branches:", e);
      }
  };

  const fetchDepartments = async () => {
      try {
          const resp = await superAdmin.getCommonLookups("DEPT");
          const raw = resp?.data && Array.isArray(resp.data) ? resp.data : [];
          const deptList = raw.map((item: any) => ({
              id: item.lookupId ?? item.id,
              name: item.lookupValue ?? item.name
          })).filter((item: any) => item.id != null && item.name != null);
          setDepartments(deptList);
      } catch (e: any) {
          console.error("Error fetching departments:", e);
      }
  };

  const fetchDesignations = async () => {
      try {
          const resp = await superAdmin.getCommonLookups("DESG");
          const raw = resp?.data && Array.isArray(resp.data) ? resp.data : [];
          const desigList = raw.map((item: any) => ({
              id: item.lookupId ?? item.id,
              name: item.lookupValue ?? item.name
          })).filter((item: any) => item.id != null && item.name != null);
          setDesignations(desigList);
      } catch (e: any) {
          console.error("Error fetching designations:", e);
      }
  };

  const fetchDeclarations = async () => {
    setLoadingDec(true);
    try {
      const res = await employeeTabsService.getAllItDeclarations(fy);
      const data = res?.data || res || [];
      setDeclarations(Array.isArray(data) ? data : []);
    } catch (err) {
      toastService.error("Failed to load IT Declarations");
    } finally {
      setLoadingDec(false);
    }
  };

  const fetchPoi = async () => {
    setLoadingPoi(true);
    try {
      const res = await employeeTabsService.getAllPoi(fy);
      const data = res?.data || res || [];
      setPoiList(Array.isArray(data) ? data : []);
    } catch (err) {
      toastService.error("Failed to load POI documents");
    } finally {
      setLoadingPoi(false);
    }
  };

  const handleApproveDec = async (id: number) => {
    try {
      await employeeTabsService.approveItDeclaration(id);
      toastService.success("Declaration approved!");
      fetchDeclarations();
    } catch (err: any) {
      toastService.error(err || "Failed to approve");
    }
  };

  const handleRejectDec = async (id: number) => {
    try {
      await employeeTabsService.rejectItDeclaration(id);
      toastService.success("Declaration rejected and unlocked!");
      fetchDeclarations();
    } catch (err: any) {
      toastService.error(err || "Failed to reject");
    }
  };

  const handleVerifyPoi = async (id: number) => {
    try {
      await employeeTabsService.verifyPoi(id);
      toastService.success("POI verified!");
      fetchPoi();
    } catch (err: any) {
      toastService.error(err || "Failed to verify");
    }
  };

  const handleRejectPoi = async (id: number) => {
    try {
      await employeeTabsService.rejectPoi(id);
      toastService.success("POI rejected!");
      fetchPoi();
    } catch (err: any) {
      toastService.error(err || "Failed to reject");
    }
  };

  const decColumns = [
    { title: "Emp No", dataIndex: "empNo", key: "empNo" },
    { title: "Name", dataIndex: "empName", key: "empName" },
    {
      title: "Total Declared", key: "total", render: (_: any, record: any) => {
        const total = (record.section80c || 0) + (record.section80d || 0) + (record.hraRentMonthly || 0) + (record.homeLoanInterest || 0) + (record.nps80ccd || 0) + (record.otherDeductions || 0);
        return `₹${total.toLocaleString()}`;
      }
    },
    {
      title: "Status", dataIndex: "status", key: "status", render: (status: string) => {
        const colors: any = { DRAFT: "default", SUBMITTED: "processing", APPROVED: "success", REJECTED: "error" };
        return <Tag color={colors[status] || "default"}>{status}</Tag>;
      }
    },
    {
      title: "Actions",
      key: "actions",
      render: (_: any, record: any) => (
        <Space>
          <Button className="btn-approve" icon={<CheckOutlined />} disabled={record.status !== "SUBMITTED"} onClick={() => handleApproveDec(record.id)}>Approve</Button>
          <Popconfirm title="Reject & Unlock this declaration?" onConfirm={() => handleRejectDec(record.id)}>
            <Button className="btn-reject" icon={<CloseOutlined />} disabled={record.status === "DRAFT"}>Reject</Button>
          </Popconfirm>
        </Space>
      )
    }
  ];

  const poiColumns = [
    { title: "Emp No", dataIndex: "empNo", key: "empNo" },
    { title: "Name", dataIndex: "empName", key: "empName" },
    { title: "Section", dataIndex: "section", key: "section" },
    { title: "Amount", dataIndex: "amountClaimed", key: "amountClaimed", render: (v: number) => `₹${v?.toLocaleString() || 0}` },
    {
      title: "Status", dataIndex: "status", key: "status", render: (status: string) => {
        const colors: any = { PENDING: "processing", VERIFIED: "success", REJECTED: "error" };
        return <Tag color={colors[status] || "default"}>{status}</Tag>;
      }
    },
    {
      title: "Actions",
      key: "actions",
      render: (_: any, record: any) => (
        <Space>
          <Tooltip title="View Document">
            <Button
              type="text"
              icon={<EyeOutlined style={{ color: "#1890ff", fontSize: 16 }} />}
              onClick={() => window.open(`http://localhost:8080/api/v1/salary/poi/files/${record.fileName}`, '_blank')}
            />
          </Tooltip>
          <Button className="btn-approve" icon={<CheckOutlined />} disabled={record.status === "VERIFIED"} onClick={() => handleVerifyPoi(record.id)}>Verify</Button>
          <Popconfirm title="Reject this proof?" onConfirm={() => handleRejectPoi(record.id)}>
            <Button className="btn-reject" icon={<CloseOutlined />} disabled={record.status === "REJECTED"}>Reject</Button>
          </Popconfirm>
        </Space>
      )
    }
  ];

  const handleApplySearch = () => {
    setActiveSearch(selectedEmployeeNo || searchInput || "");
  };

  const handleResetSearch = () => {
    setSearchInput("");
    setSelectedEmployeeNo(undefined);
    setSelectedBranch(null);
    setSelectedDept(null);
    setSelectedDesig(null);
    setActiveSearch("");
  };

  const filteredDeclarations = declarations.filter((d: any) => 
    !activeSearch || 
    (d.empName && d.empName.toLowerCase().includes(activeSearch.toLowerCase())) ||
    (d.empNo && d.empNo.toLowerCase().includes(activeSearch.toLowerCase()))
  );

  const filteredPoiList = poiList.filter((p: any) => 
    !activeSearch || 
    (p.empName && p.empName.toLowerCase().includes(activeSearch.toLowerCase())) ||
    (p.empNo && p.empNo.toLowerCase().includes(activeSearch.toLowerCase()))
  );

  const renderCardView = (data: any[], columns: any[], type: "dec" | "poi") => (
    <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
      {data.map((record: any) => (
        <Col xs={24} sm={12} md={8} lg={6} key={record.id}>
          <Card size="small" hoverable style={{ height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
                <Text strong>{record.empName}</Text>
                <Text type="secondary">({record.empNo})</Text>
              </div>
              {type === "dec" ? (
                <>
                  <div style={{ marginBottom: 4 }}>Total: ₹{((record.section80c || 0) + (record.section80d || 0) + (record.hraRentMonthly || 0) + (record.homeLoanInterest || 0) + (record.nps80ccd || 0) + (record.otherDeductions || 0)).toLocaleString()}</div>
                  <div style={{ marginBottom: 12 }}>
                    Status: <Tag color={record.status === "APPROVED" ? "success" : record.status === "REJECTED" ? "error" : record.status === "SUBMITTED" ? "processing" : "default"}>{record.status}</Tag>
                  </div>
                </>
              ) : (
                <>
                  <div style={{ marginBottom: 4 }}>Section: {record.section}</div>
                  <div style={{ marginBottom: 4 }}>Amount: ₹{record.amountClaimed?.toLocaleString() || 0}</div>
                  <div style={{ marginBottom: 12 }}>
                    Status: <Tag color={record.status === "VERIFIED" ? "success" : record.status === "REJECTED" ? "error" : "processing"}>{record.status}</Tag>
                  </div>
                </>
              )}
            </div>
            <div style={{ borderTop: "1px solid #f0f0f0", paddingTop: 8 }}>
              {type === "dec" ? (
                <Space>
                  <Button size="small" type="primary" icon={<CheckOutlined />} disabled={record.status !== "SUBMITTED"} onClick={() => handleApproveDec(record.id)}>Approve</Button>
                  <Popconfirm title="Reject & Unlock this declaration?" onConfirm={() => handleRejectDec(record.id)}>
                    <Button size="small" danger icon={<CloseOutlined />} disabled={record.status === "DRAFT"}>Reject</Button>
                  </Popconfirm>
                </Space>
              ) : (
                <Space>
                  <Tooltip title="View Document">
                    <Button
                      size="small"
                      type="text"
                      icon={<EyeOutlined style={{ color: "#1890ff", fontSize: 16 }} />}
                      onClick={() => window.open(`http://localhost:8080/api/v1/salary/poi/files/${record.fileName}`, '_blank')}
                    />
                  </Tooltip>
                  <Button size="small" type="primary" icon={<CheckOutlined />} disabled={record.status === "VERIFIED"} onClick={() => handleVerifyPoi(record.id)}>Verify</Button>
                  <Popconfirm title="Reject this proof?" onConfirm={() => handleRejectPoi(record.id)}>
                    <Button size="small" danger icon={<CloseOutlined />} disabled={record.status === "REJECTED"}>Reject</Button>
                  </Popconfirm>
                </Space>
              )}
            </div>
          </Card>
        </Col>
      ))}
    </Row>
  );

  return (
    <div style={{ padding: "24px" }} className="it-approvals-page">
      <Row gutter={[16, 16]} align="middle" style={{ marginBottom: 24 }}>
        <Col span={24}>
          {isMobile ? (
            <Flex vertical gap="middle">
              <Flex justify="space-between" align="center" wrap="wrap" gap="small">
                <Flex align="center" gap="large">
                  <span
                    onClick={() => navigate(-1)}
                    style={{ cursor: "pointer", color: "black", display: "flex", alignItems: "center", gap: "8px", fontSize: "16px", fontWeight: 500 }}
                  >
                    <ArrowLeftOutlined /> Back
                  </span>
                  <div>
                    <Title level={3} style={{ margin: 0 }}>
                      IT & POI Approvals
                    </Title>
                    <Breadcrumb
                      style={{ marginTop: 4 }}
                      items={[
                        { title: <HomeOutlined />, onClick: () => navigate("/") },
                        { title: <a onClick={() => navigate("/salary")}>Salary</a> },
                        { title: "IT & POI Approvals" },
                      ]}
                    />
                  </div>
                </Flex>
                <Space>
                  <TableOutlined />
                  <Switch
                    checked={viewType === "table"}
                    onChange={(checked) => setViewType(checked ? "table" : "card")}
                    checkedChildren="Table"
                    unCheckedChildren="Card"
                  />
                  <AppstoreOutlined />
                </Space>
              </Flex>
            </Flex>
          ) : (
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
                    IT & POI Approvals
                  </Title>
                  <Breadcrumb
                    style={{ marginTop: 4 }}
                    items={[
                      { title: <HomeOutlined />, onClick: () => navigate("/") },
                      { title: <a onClick={() => navigate("/salary")}>Salary</a> },
                      { title: "IT & POI Approvals" },
                    ]}
                  />
                </div>
              </Flex>
              <Space>
                <TableOutlined />
                <Switch
                  checked={viewType === "table"}
                  onChange={(checked) => setViewType(checked ? "table" : "card")}
                  checkedChildren="Table"
                  unCheckedChildren="Card"
                />
                <AppstoreOutlined />
              </Space>
            </Flex>
          )}
        </Col>
      </Row>

      <Card bordered={false} style={{ marginBottom: 24 }} bodyStyle={{ padding: "16px 24px" }}>
        <div style={{ display: "flex", alignItems: "flex-end", gap: 20, flexWrap: "wrap" }}>
          <div style={{ width: 120 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Financial Year</div>
            <Select value={fy} onChange={setFy} style={{ width: '100%' }}>
                <Option value="2025-2026">2025-2026</Option>
                <Option value="2026-2027">2026-2027</Option>
                <Option value="2027-2028">2027-2028</Option>
            </Select>
          </div>

          <div style={{ width: 180 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Branch</div>
            <Select
                placeholder="Select Branch"
                value={selectedBranch}
                onChange={(value) => setSelectedBranch(value)}
                allowClear
                showSearch
                optionFilterProp="label"
                style={{ width: "100%" }}
                options={branches.map(b => ({ label: b.name, value: b.id }))}
            />
          </div>

          <div style={{ flex: 1, minWidth: '120px' }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Employee</div>
            <Select
                placeholder="Select employee..."
                value={selectedEmployeeNo}
                onChange={(value) => setSelectedEmployeeNo(value)}
                allowClear
                showSearch
                style={{ width: "100%" }}
                filterOption={(input, option) =>
                    (option?.label ?? "").toLowerCase().includes(input.toLowerCase())
                }
                options={employees}
            />
          </div>

          <div style={{ width: 160 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Department</div>
            <Select
                placeholder="Select Department"
                value={selectedDept}
                onChange={(value) => setSelectedDept(value)}
                allowClear
                showSearch
                optionFilterProp="label"
                style={{ width: "100%" }}
                options={departments.map(d => ({ label: d.name, value: d.id }))}
            />
          </div>

          <div style={{ width: 160 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Designation</div>
            <Select
                placeholder="Select Designation"
                value={selectedDesig}
                onChange={(value) => setSelectedDesig(value)}
                allowClear
                showSearch
                optionFilterProp="label"
                style={{ width: "100%" }}
                options={designations.map(d => ({ label: d.name, value: d.id }))}
            />
          </div>

          <Button
              type="primary"
              className="apply-btn"
              icon={<SearchOutlined />}
              onClick={handleApplySearch}
              style={{ height: '32px' }}
          >
              Apply
          </Button>

          <Button
              className="reset-btn"
              icon={<ReloadOutlined />}
              onClick={handleResetSearch}
              style={{ height: '32px' }}
          >
              Reset
          </Button>
        </div>
      </Card>

      <Card>
        <Tabs defaultActiveKey="1">
          <Tabs.TabPane tab="IT Declarations" key="1">
            {viewType === "table" ? (
              <Table
                dataSource={filteredDeclarations}
                columns={decColumns}
                rowKey="id"
                loading={loadingDec}
                pagination={{ pageSize: 10 }}
              />
            ) : (
              renderCardView(filteredDeclarations, decColumns, "dec")
            )}
          </Tabs.TabPane>
          <Tabs.TabPane tab="Proof of Investments" key="2">
            {viewType === "table" ? (
              <Table
                dataSource={filteredPoiList}
                columns={poiColumns}
                rowKey="id"
                loading={loadingPoi}
                pagination={{ pageSize: 10 }}
              />
            ) : (
              renderCardView(filteredPoiList, poiColumns, "poi")
            )}
          </Tabs.TabPane>
        </Tabs>
      </Card>
    </div>
  );
};

export default ItApprovals;

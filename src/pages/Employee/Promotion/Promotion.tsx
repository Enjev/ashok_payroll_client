import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  Card,
  Col,
  Row,
  Form,
  Select,
  DatePicker,
  Radio,
  Button,
  Typography,
  Breadcrumb,
  Flex,
  Divider,
  Descriptions,
  Avatar,
  Space,
  Tag,
  Grid,
} from "antd";
import {
  HomeOutlined,
  UserOutlined,
  ArrowRightOutlined,
  SaveOutlined,
  TeamOutlined,
  ArrowLeftOutlined,
  SearchOutlined,
  ReloadOutlined,
} from "@ant-design/icons";
import { AddEditReportingTo } from "../AddEmployee/Dialog/ReportingtoModal/AddEditReportingTo";
import { superAdmin } from "../../../services/api.services";
import toastService from "../../../utils/toastService";
import { usePageTitle } from "../../../hooks/usePageTitle";
import PendingPromotions from "./PendingPromotions";
import dayjs from "dayjs";
import "../../Shift/Shift.css";
import { getErrorMessage } from '../../../utils/errorMessage';

const { Title, Text } = Typography;
const { Option } = Select;
const { useBreakpoint } = Grid;

const Promotion: React.FC = () => {
  usePageTitle("Employee Promotion");
  const navigate = useNavigate();
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  const [form] = Form.useForm();

  const [employees, setEmployees] = useState<any[]>([]);
  const [selectedEmployee, setSelectedEmployee] = useState<any>(null);
  const [promotionType, setPromotionType] = useState<"WITHOUT_SALARY" | "WITH_SALARY">("WITHOUT_SALARY");

  const [branches, setBranches] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [designations, setDesignations] = useState<any[]>([]);
  const [divisions, setDivisions] = useState<any[]>([]);
  const [salaryCategories, setSalaryCategories] = useState<any[]>([]);
  const [managerPickerModalOpen, setManagerPickerModalOpen] = useState(false);
  const [managerLabelMap, setManagerLabelMap] = useState<Record<string, string>>({});
  const [currentManagerEmpNo, setCurrentManagerEmpNo] = useState<string | null>(null);
  const [currentManager, setCurrentManager] = useState<string>("-");

  const [loading, setLoading] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchBranchId, setSearchBranchId] = useState<number | undefined>();
  const [searchDivisionId, setSearchDivisionId] = useState<number | undefined>();
  const [searchDepartmentId, setSearchDepartmentId] = useState<number | undefined>();
  const [searchDesignationId, setSearchDesignationId] = useState<number | undefined>();
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [searchError, setSearchError] = useState<string>("");
  const [dropdownOpen, setDropdownOpen] = useState(false);

  // Watch newReportingManager for tag display
  const selectedManagerNos: string[] = Form.useWatch("newReportingManager", form) || [];

  useEffect(() => {
    fetchLookups();
  }, []);

  const fetchLookups = async () => {
    try {
      // Fetch common lookups using the same approach as other pages
      const [deptRes, desigRes, divRes, catRes, branchRes] = await Promise.allSettled([
        superAdmin.getCommonLookups("DEPT"),
        superAdmin.getCommonLookups("DESG"),
        superAdmin.getCommonLookups("DIV"),
        superAdmin.getAllCategories(),
        superAdmin.getActiveBranches(),
      ]);

      const processLookup = (res: any) => {
        if (!res) return [];
        const raw = res.data || res.content || res;
        if (!Array.isArray(raw)) return [];
        return raw.map((item: any) => ({
          value: item.lookupId ?? item.branchId ?? item.id ?? item.categoryId ?? item.value,
          label: item.lookupValue ?? item.branchName ?? item.name ?? item.categoryName ?? item.label ?? item.value
        })).filter((item: any) => item.value != null && item.label != null);
      };

      if (deptRes.status === "fulfilled") setDepartments(processLookup(deptRes.value));
      if (desigRes.status === "fulfilled") setDesignations(processLookup(desigRes.value));
      if (divRes.status === "fulfilled") setDivisions(processLookup(divRes.value));
      if (catRes.status === "fulfilled") setSalaryCategories(processLookup(catRes.value));
      if (branchRes.status === "fulfilled") setBranches(processLookup(branchRes.value));
    } catch (error) {
      console.error("Error fetching lookups:", error);
    }
  };

  const fetchFilteredEmployees = async (searchValue: string = searchTerm) => {
    setSearchLoading(true);
    try {
      const request: any = {
        gridProperties: { pageNumber: 1, pageSize: 20 },
        search: { searchTerm: searchValue },
        status: "ACTIVE"
      };
      if (searchBranchId) request.branchId = searchBranchId;
      if (searchDivisionId) request.divisionId = searchDivisionId;
      if (searchDepartmentId) request.departmentId = searchDepartmentId;
      if (searchDesignationId) request.designationId = searchDesignationId;

      const response = await superAdmin.getAllEmployees(request);
      if (response.status && response.data) {
        const empList = response.data.content || [];
        setEmployees(empList.map((emp: any) => {
          const branchText = emp.branchName ? ` - ${emp.branchName}` : '';
          return {
            value: emp.empNo,
            label: `${emp.empName} (${emp.empNo})${branchText}`,
            ...emp
          };
        }));
        // Auto-open dropdown if we have results
        if (empList.length > 0) {
          setDropdownOpen(true);
        } else {
          toastService.info("No employees found for the selected filters.");
        }
      } else {
        setEmployees([]);
        toastService.info("No employees found for the selected filters.");
      }
    } catch (error) {
      console.error("Error searching employees:", error);
    } finally {
      setSearchLoading(false);
    }
  };

  const handleEmployeeSearch = (value: string) => {
    setSearchTerm(value);
    if (searchError) setSearchError("");
    if (value && value.length >= 3) {
      fetchFilteredEmployees(value);
    } else if (!value && !searchDepartmentId && !searchDesignationId && !searchBranchId && !searchDivisionId) {
      setEmployees([]);
    }
  };

  const handleApply = () => {
    if (!searchTerm || !searchTerm.trim()) {
      setSearchError("Please enter employee name or ID");
      toastService.warning("Search Employee is required. Please enter name or ID.");
      return;
    }
    setSearchError("");
    fetchFilteredEmployees(searchTerm.trim());
  };

  const handleReset = () => {
    setSearchBranchId(undefined);
    setSearchDivisionId(undefined);
    setSearchDepartmentId(undefined);
    setSearchDesignationId(undefined);
    setSearchTerm("");
    setEmployees([]);
    setSelectedEmployee(null);
    setDropdownOpen(false);
    setCurrentManager("-");
    setCurrentManagerEmpNo(null);
    setSearchError("");
    form.resetFields();
  };

  const handleEmployeeSelect = async (value: string, option: any) => {
    setSelectedEmployee(option);
    setSearchError("");

    // Reset form for new promotion entry first
    form.resetFields();
    setPromotionType("WITHOUT_SALARY");

    // Fetch Current Manager Info and pre-fill the reporting manager field
    setCurrentManager("Loading...");
    setCurrentManagerEmpNo(null);
    try {
      const approverInfo = await superAdmin.getReportingManager(option.empNo);
      const approverEmpNo = approverInfo.data?.approverEmpNo;
      const approverName =
        approverInfo.data?.approverName ||
        approverInfo.data?.name ||
        approverInfo.data?.approverEmpName ||
        approverInfo.data?.approver?.empName ||
        "-";

      setCurrentManager(approverName);
      if (approverEmpNo) {
        setCurrentManagerEmpNo(approverEmpNo);
        // Pre-fill the newReportingManager field with the existing manager
        form.setFieldValue("newReportingManager", [approverEmpNo]);
        // Store name in label map for tag display
        if (approverName && approverName !== "-") {
          setManagerLabelMap((prev) => ({ ...prev, [approverEmpNo]: approverName }));
        }
      } else {
        form.setFieldValue("newReportingManager", []);
      }
    } catch (err) {
      setCurrentManager("-");
      setCurrentManagerEmpNo(null);
      form.setFieldValue("newReportingManager", []);
    }
  };

  const onFinish = async (values: any) => {
    if (!selectedEmployee) {
      toastService.error("Please select an employee first");
      return;
    }

    if (!values.effectiveDate) {
      toastService.error("Please select effective date");
      return;
    }

    setLoading(true);
    try {
      // TODO: Replace with actual backend API call for saving promotion
      const isWithSalary = values.promotionType === "WITH_SALARY";
      const promotionData = {
        empNo: selectedEmployee.empNo,
        effectiveDate: values.effectiveDate.format("YYYY-MM-DD"),
        newDepartment: values.newDepartment,
        newDesignation: values.newDesignation,
        newDivision: values.newDivision,
        newReportingManager: values.newReportingManager || null,
        promotionType: values.promotionType,
        newSalaryCategory: isWithSalary ? (values.newSalaryCategory || null) : null
      };

      // Call backend API when available
      const response = await superAdmin.createPromotion(promotionData);

      toastService.success("Promotion submitted for HOD approval");

      if (values.promotionType === "WITH_SALARY") {
        navigate("/salary/assignment/increment", {
          state: {
            fromPromotion: true,
            employeeNo: selectedEmployee.empNo,
            employeeName: selectedEmployee.empName,
            newSalaryCategoryId: values.newSalaryCategory,
            effectiveDate: values.effectiveDate.format("YYYY-MM-DD"),
            branchId: selectedEmployee.branchId,
          }
        });
      } else {
        // Go back to Employee list
        navigate("/employee");
      }
    } catch (error: any) {
      toastService.error(getErrorMessage(error, "Failed to save promotion"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={isMobile ? "shift-page-container-mobile" : "shift-page-container"}>
      <Row gutter={[16, 16]} align="middle" className="shift-header-row">
        <Col xs={24}>
          {isMobile ? (
            <Flex vertical gap="middle">
              <Flex align="center" gap="large">
                <span
                  onClick={() => navigate(-1)}
                  style={{ cursor: "pointer", color: "black", display: "flex", alignItems: "center", gap: "8px", fontSize: "16px", fontWeight: 500 }}
                >
                  <ArrowLeftOutlined /> Back
                </span>
                <div>
                  <Title level={3} className="shift-title">
                    Employee Promotion
                  </Title>
                  <Breadcrumb
                    className="shift-breadcrumb-pointer"
                    items={[
                      { title: <HomeOutlined />, onClick: () => navigate("/") },
                      { title: "Employee", onClick: () => navigate("/employee") },
                      { title: "Promotion" },
                    ]}
                  />
                </div>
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
                  <Title level={2} className="shift-title">
                    Employee Promotion
                  </Title>
                  <Breadcrumb
                    className="shift-breadcrumb-pointer"
                    items={[
                      { title: <HomeOutlined />, onClick: () => navigate("/") },
                      { title: "Employee", onClick: () => navigate("/employee") },
                      { title: "Promotion" },
                    ]}
                  />
                </div>
              </Flex>
            </Flex>
          )}
        </Col>
      </Row>

      <Row gutter={[24, 24]}>
        <Col xs={24} lg={8}>
          <Card title="Current Details" variant="borderless" style={{ height: "100%", boxShadow: "0 4px 12px rgba(0,0,0,0.05)" }}>
            <div style={{ marginBottom: 24 }}>
              <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
                <Col span={12}>
                  <div style={{ marginBottom: 8, fontSize: 13, fontWeight: 500, color: '#595959' }}>
                    Branch
                  </div>
                  <Select
                    placeholder="Select Branch"
                    allowClear
                    showSearch
                    optionFilterProp="label"
                    style={{ width: "100%" }}
                    options={branches}
                    value={searchBranchId}
                    onChange={(val) => setSearchBranchId(val)}
                  />
                </Col>
                <Col span={12}>
                  <div style={{ marginBottom: 8, fontSize: 13, fontWeight: 500, color: '#595959' }}>
                    Division
                  </div>
                  <Select
                    placeholder="Select Division"
                    allowClear
                    showSearch
                    optionFilterProp="label"
                    style={{ width: "100%" }}
                    options={divisions}
                    value={searchDivisionId}
                    onChange={(val) => setSearchDivisionId(val)}
                  />
                </Col>
              </Row>
              <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
                <Col span={12}>
                  <div style={{ marginBottom: 8, fontSize: 13, fontWeight: 500, color: '#595959' }}>
                    Department
                  </div>
                  <Select
                    placeholder="Select Department"
                    allowClear
                    showSearch
                    optionFilterProp="label"
                    style={{ width: "100%" }}
                    options={departments}
                    value={searchDepartmentId}
                    onChange={(val) => setSearchDepartmentId(val)}
                  />
                </Col>
                <Col span={12}>
                  <div style={{ marginBottom: 8, fontSize: 13, fontWeight: 500, color: '#595959' }}>
                    Designation
                  </div>
                  <Select
                    placeholder="Select Designation"
                    allowClear
                    showSearch
                    optionFilterProp="label"
                    style={{ width: "100%" }}
                    options={designations}
                    value={searchDesignationId}
                    onChange={(val) => setSearchDesignationId(val)}
                  />
                </Col>
              </Row>
              <Row gutter={[16, 16]}>
                <Col span={24}>
                  <div style={{ marginBottom: 8, fontSize: 13, fontWeight: 500, color: '#595959' }}>
                    <span style={{ color: '#ff4d4f', marginRight: 4 }}>*</span>Employee
                  </div>
                  <Flex gap={8} wrap="wrap" align="center">
                    <div style={{ flex: "1 1 200px", minWidth: 160 }}>
                      <Select
                        showSearch
                        open={dropdownOpen}
                        onDropdownVisibleChange={(open) => setDropdownOpen(open)}
                        placeholder="Search by name or ID"
                        style={{ width: "100%" }}
                        status={searchError ? "error" : undefined}
                        loading={searchLoading}
                        value={selectedEmployee ? selectedEmployee.value : (searchTerm || undefined)}
                        onSearch={handleEmployeeSearch}
                        onChange={handleEmployeeSelect}
                        onInputKeyDown={(e) => {
                          if (e.key === "Enter") {
                            handleApply();
                          }
                        }}
                        options={employees}
                        filterOption={false}
                        notFoundContent={searchLoading ? "Searching..." : "No results found"}
                        allowClear
                        onClear={() => {
                          setSelectedEmployee(null);
                          setSearchTerm("");
                        }}
                      />
                    </div>
                    <Flex gap={8} style={{ flexShrink: 0 }}>
                      <Button 
                        type="primary" 
                        icon={<SearchOutlined />} 
                        loading={searchLoading} 
                        onClick={handleApply}
                      >
                        Apply
                      </Button>
                      <Button 
                        icon={<ReloadOutlined />} 
                        onClick={handleReset}
                      >
                        Reset
                      </Button>
                    </Flex>
                  </Flex>
                  {searchError && (
                    <div style={{ color: "#ff4d4f", fontSize: 12, marginTop: 4 }}>
                      {searchError}
                    </div>
                  )}
                </Col>
              </Row>
            </div>

            {selectedEmployee ? (
              <Flex vertical align="center" style={{ marginTop: 16 }}>
                <Avatar size={80} icon={<UserOutlined />} src={selectedEmployee.photo} style={{ marginBottom: 16 }} />
                <Title level={4} style={{ margin: 0 }}>{selectedEmployee.empName}</Title>
                <Text type="secondary">{selectedEmployee.empNo}</Text>

                <Divider />

                <Descriptions column={1} size="small" labelStyle={{ color: '#8c8c8c' }} style={{ width: '100%' }}>
                  <Descriptions.Item label="Date of Joining">
                    {selectedEmployee.dateOfJoining ? dayjs(selectedEmployee.dateOfJoining).format("DD-MMM-YYYY") : "-"}
                  </Descriptions.Item>
                  <Descriptions.Item label="Division">
                    {selectedEmployee.division || selectedEmployee.divisionName || "-"}
                  </Descriptions.Item>
                  <Descriptions.Item label="Department">
                    {selectedEmployee.department || "-"}
                  </Descriptions.Item>
                  <Descriptions.Item label="Designation">
                    {selectedEmployee.designation || "-"}
                  </Descriptions.Item>
                  <Descriptions.Item label="Branch">
                    {selectedEmployee.branchName || "-"}
                  </Descriptions.Item>
                  <Descriptions.Item label="Salary Category">
                    {selectedEmployee.salaryCategoryName || "-"}
                  </Descriptions.Item>
                  <Descriptions.Item label="Reporting Manager">
                    {currentManager}
                  </Descriptions.Item>
                </Descriptions>
              </Flex>
            ) : (
              <Flex justify="center" align="center" style={{ height: 200, color: '#bfbfbf' }}>
                <Space direction="vertical" align="center">
                  <UserOutlined style={{ fontSize: 48 }} />
                  <Text type="secondary">Search and select an employee</Text>
                </Space>
              </Flex>
            )}
          </Card>
        </Col>

        <Col xs={24} lg={16}>
          <Card title="New Promotion Details" variant="borderless" style={{ boxShadow: "0 4px 12px rgba(0,0,0,0.05)" }}>
            <Form
              form={form}
              layout="vertical"
              onFinish={onFinish}
              disabled={!selectedEmployee}
              initialValues={{
                promotionType: "WITHOUT_SALARY"
              }}
            >
              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item
                    name="effectiveDate"
                    label="Effective Date"
                    rules={[{ required: true, message: "Please select effective date" }]}
                  >
                    <DatePicker style={{ width: "100%" }} format="DD-MMM-YYYY" />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item
                    name="newDepartment"
                    label="New Department"
                    rules={[{ required: true, message: "Please select department" }]}
                  >
                    <Select options={departments} placeholder="Select Department" showSearch optionFilterProp="label" />
                  </Form.Item>
                </Col>
              </Row>

              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item
                    name="newDesignation"
                    label="New Designation"
                    rules={[{ required: true, message: "Please select designation" }]}
                  >
                    <Select options={designations} placeholder="Select Designation" showSearch optionFilterProp="label" />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item
                    name="newDivision"
                    label="New Division"
                    rules={[{ required: true, message: "Please select division" }]}
                  >
                    <Select options={divisions} placeholder="Select Division" showSearch optionFilterProp="label" />
                  </Form.Item>
                </Col>
              </Row>

              <Row gutter={16}>
                <Col span={24}>
                  {/* Hidden form field to store the array of selected manager empNos */}
                  <Form.Item
                    label="New Reporting Manager (Max 5)"
                    required={false}
                  >
                    <Form.Item
                      name="newReportingManager"
                      noStyle
                      rules={[
                        {
                          validator: (_, value) => {
                            if (value && value.length > 5) {
                              return Promise.reject(new Error("Maximum 5 reporting managers allowed"));
                            }
                            return Promise.resolve();
                          },
                        },
                      ]}
                    >
                      <input type="hidden" />
                    </Form.Item>

                    <Button
                      icon={<TeamOutlined />}
                      onClick={() => setManagerPickerModalOpen(true)}
                      style={{ width: "100%" }}
                      disabled={!selectedEmployee}
                    >
                      Select Reporting Managers
                    </Button>

                    {/* Selected manager tags */}
                    <div style={{ marginTop: 10 }}>
                      {selectedManagerNos.length > 0 ? (
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                          {selectedManagerNos.map((empNo) => {
                            const displayName = managerLabelMap[empNo] || empNo;
                            return (
                              <Tag
                                key={empNo}
                                closable
                                style={{
                                  padding: "4px 10px",
                                  fontSize: 13,
                                  borderRadius: 999,
                                  lineHeight: "20px",
                                  marginInlineEnd: 0,
                                }}
                                onClose={(e) => {
                                  e.preventDefault();
                                  const current = (form.getFieldValue("newReportingManager") || []) as string[];
                                  form.setFieldValue(
                                    "newReportingManager",
                                    current.filter((x) => x !== empNo)
                                  );
                                }}
                                title={`${displayName} (${empNo})`}
                              >
                                {displayName}
                              </Tag>
                            );
                          })}
                        </div>
                      ) : (
                        <div style={{ fontSize: 12, color: "#64748b" }}>No managers selected</div>
                      )}
                    </div>
                  </Form.Item>
                </Col>
              </Row>

              <Divider style={{ margin: "16px 0" }} />

              <Form.Item
                name="promotionType"
                label="Promotion Type"
                rules={[{ required: true }]}
              >
                <Radio.Group
                  onChange={(e) => {
                    const val = e.target.value;
                    setPromotionType(val);
                    if (val === "WITHOUT_SALARY") {
                      form.setFieldValue("newSalaryCategory", undefined);
                    }
                  }}
                  style={{ width: "100%" }}
                >
                  <Row gutter={16}>
                    <Col span={12}>
                      <Card size="small" hoverable style={{ borderColor: promotionType === "WITHOUT_SALARY" ? "#1890ff" : undefined }}>
                        <Radio value="WITHOUT_SALARY">
                          <strong>Without Salary Change</strong>
                          <div style={{ fontSize: 12, color: "#8c8c8c", marginTop: 4 }}>
                            Role updates without changing the pay scale
                          </div>
                        </Radio>
                      </Card>
                    </Col>
                    <Col span={12}>
                      <Card size="small" hoverable style={{ borderColor: promotionType === "WITH_SALARY" ? "#1890ff" : undefined }}>
                        <Radio value="WITH_SALARY">
                          <strong>With Salary Increment</strong>
                          <div style={{ fontSize: 12, color: "#8c8c8c", marginTop: 4 }}>
                            Role updates followed by salary assignment
                          </div>
                        </Radio>
                      </Card>
                    </Col>
                  </Row>
                </Radio.Group>
              </Form.Item>

              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item
                    name="newSalaryCategory"
                    label="New Salary Category"
                    rules={[{ required: promotionType === "WITH_SALARY", message: "Please select salary category" }]}
                  >
                    <Select
                      options={salaryCategories}
                      placeholder="Select Salary Category"
                      disabled={promotionType === "WITHOUT_SALARY"}
                      showSearch optionFilterProp="label"
                    />
                  </Form.Item>
                </Col>
              </Row>

              <Flex justify="flex-end" style={{ marginTop: 24 }}>
                <Button
                  type="primary"
                  htmlType="submit"
                  size="large"
                  loading={loading}
                  icon={promotionType === "WITH_SALARY" ? <ArrowRightOutlined /> : <SaveOutlined />}
                  style={{ minWidth: 200 }}
                >
                  {promotionType === "WITH_SALARY" ? "Save & Proceed to Increment" : "Save Promotion"}
                </Button>
              </Flex>
            </Form>
          </Card>
        </Col>
      </Row>

      <PendingPromotions />

      {/* Reusable Reporting Manager Picker Modal */}
      <AddEditReportingTo
        isOpen={managerPickerModalOpen}
        selectedManagers={form.getFieldValue("newReportingManager") || []}
        onApply={(managers, labelMap) => {
          form.setFieldValue("newReportingManager", managers);
          if (labelMap) {
            setManagerLabelMap((prev) => ({ ...prev, ...labelMap }));
          }
          setManagerPickerModalOpen(false);
        }}
        onCancel={() => setManagerPickerModalOpen(false)}
      />
    </div>
  );
};

export default Promotion;

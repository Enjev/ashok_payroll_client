import React, { useState, useEffect } from 'react';
import { Table, Tag, Button, Space, Typography, Card, Input, Modal, Form, Spin, Select, DatePicker, Tabs, Grid, Row, Col, Breadcrumb, Switch, Flex, Pagination } from 'antd';
import { EyeOutlined, CheckOutlined, CloseOutlined, SearchOutlined, ReloadOutlined, HomeOutlined, TableOutlined, AppstoreOutlined, ArrowLeftOutlined, DollarOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import './ResignationApprovals.css';
import { superAdmin } from '../../../../services/api.services';
import toastService from '../../../../utils/toastService';
import dayjs, { Dayjs } from 'dayjs';
import quarterOfYear from 'dayjs/plugin/quarterOfYear';
import weekOfYear from 'dayjs/plugin/weekOfYear';
import { getErrorMessage } from '../../../../utils/errorMessage';

dayjs.extend(quarterOfYear);
dayjs.extend(weekOfYear);

const { Title } = Typography;
const { RangePicker } = DatePicker;
const { useBreakpoint } = Grid;

type ViewMode = "daily" | "weekly" | "monthly" | "quarterly" | "custom";

interface ResignationData {
  id: number;
  empNo: string;
  employeeName: string;
  designation: string;
  department: string;
  lastWorkingDay: string;
  reasonForExit: string;
  status: string;
  approverEmpNo?: string;
  approverRemarks?: string;
  approvalDate?: string;
  branch?: string;
  division?: string;
  salaryCategory?: string;
  salaryCategoryId?: number;
  gender?: string;
  accommodation?: string;
  accommodationId?: number;
  createdAt: string;
}

const ResignationApprovals: React.FC = () => {
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  const navigate = useNavigate();

  const [searchText, setSearchText] = useState('');
  const [resignations, setResignations] = useState<ResignationData[]>([]);
  const [historyResignations, setHistoryResignations] = useState<ResignationData[]>([]);
  const [loading, setLoading] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [pendingPagination, setPendingPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0,
  });
  const [historyPagination, setHistoryPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0,
  });
  const [approvalModalVisible, setApprovalModalVisible] = useState(false);
  const [rejectionModalVisible, setRejectionModalVisible] = useState(false);
  const [selectedResignation, setSelectedResignation] = useState<ResignationData | null>(null);
  const [approvalForm] = Form.useForm();
  const [rejectionForm] = Form.useForm();
  const [approvalLoading, setApprovalLoading] = useState(false);

  // Filter states
  const [displayMode, setDisplayMode] = useState<ViewMode>("custom");
  const [selectedDate, setSelectedDate] = useState<Dayjs>(dayjs());
  const [dateRange, setDateRange] = useState<[Dayjs | null, Dayjs | null]>([null, null]);
  const [selectedEmployeeNo, setSelectedEmployeeNo] = useState<string | undefined>(undefined);
  const [activeTab, setActiveTab] = useState<string>("pending");
  const [employees, setEmployees] = useState<{ label: string, value: string }[]>([]);
  const [branches, setBranches] = useState<{ id: number; name: string }[]>([]);
  const [selectedBranch, setSelectedBranch] = useState<number | null>(null);
  const [departments, setDepartments] = useState<any[]>([]);
  const [selectedDept, setSelectedDept] = useState<number | null>(null);
  const [viewMode, setViewMode] = useState<"table" | "card">("table");
  const [designations, setDesignations] = useState<{ id: number; name: string }[]>([]);
  const [selectedDesignation, setSelectedDesignation] = useState<number | null>(null);
  const [divisions, setDivisions] = useState<{ id: number; name: string }[]>([]);
  const [selectedDivision, setSelectedDivision] = useState<number | null>(null);
  const [salaryCategories, setSalaryCategories] = useState<{ id: any; name: string }[]>([]);
  const [selectedSalaryCategory, setSelectedSalaryCategory] = useState<number | null>(null);
  const [genders, setGenders] = useState<{ id: any; name: string }[]>([]);
  const [selectedGender, setSelectedGender] = useState<string | null>(null);
  const [accommodations, setAccommodations] = useState<{ id: any; name: string }[]>([]);
  const [selectedAccommodation, setSelectedAccommodation] = useState<number | null>(null);

  // Helper: derive start/end dates from view mode selection
  const getDateRange = (
    mode: ViewMode,
    selectedDate: Dayjs,
    dateRange: [Dayjs | null, Dayjs | null] | null
  ): { startDate: string | null; endDate: string | null } => {
    const fmt = "YYYY-MM-DD";
    switch (mode) {
      case "daily":
        return { startDate: selectedDate.format(fmt), endDate: selectedDate.format(fmt) };
      case "weekly":
        return {
          startDate: selectedDate.startOf("week").format(fmt),
          endDate: selectedDate.endOf("week").format(fmt),
        };
      case "monthly":
        return {
          startDate: selectedDate.startOf("month").format(fmt),
          endDate: selectedDate.endOf("month").format(fmt),
        };
      case "quarterly":
        return {
          startDate: selectedDate.startOf("quarter").format(fmt),
          endDate: selectedDate.endOf("quarter").format(fmt),
        };
      case "custom":
        if (!dateRange || !dateRange[0] || !dateRange[1]) {
          return { startDate: null, endDate: null };
        }
        return {
          startDate: dateRange[0].format(fmt),
          endDate: dateRange[1].format(fmt),
        };
      default:
        return {
          startDate: selectedDate.format(fmt),
          endDate: selectedDate.format(fmt),
        };
    }
  };

  // Get current logged-in manager's empNo
  const getApproverEmpNo = (): string | null => {
    let empNo = localStorage.getItem('empNo');
    
    if (!empNo) {
      const userData = localStorage.getItem('user');
      if (userData) {
        try {
          const userObj = JSON.parse(userData);
          empNo = userObj?.empNo || (userObj?.userType === 'SUPPORT' ? userObj?.username : null);
        } catch (e) {
          console.error('Failed to parse user data:', e);
        }
      }
    }
    
    return empNo;
  };

  const approverEmpNo = getApproverEmpNo();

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
      setEmployees([]);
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
      setBranches([]);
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
      setDepartments([]);
    }
  };

  const fetchDesignations = async () => {
    try {
      const resp = await superAdmin.getCommonLookups("DESG");
      const raw = resp?.data && Array.isArray(resp.data) ? resp.data : [];
      const list = raw.map((item: any) => ({
        id: item.lookupId ?? item.id,
        name: item.lookupValue ?? item.name
      })).filter((item: any) => item.id != null && item.name != null);
      setDesignations(list);
    } catch (e: any) {
      console.error("Error fetching designations:", e);
      setDesignations([]);
    }
  };

  const fetchDivisions = async () => {
    try {
      const resp = await superAdmin.getDivisions();
      const raw = resp?.data && Array.isArray(resp.data) ? resp.data
        : Array.isArray(resp) ? resp : [];
      const list = raw.map((item: any) => ({
        id: item.lookupId ?? item.divisionId ?? item.id,
        name: item.lookupValue ?? item.divisionName ?? item.name,
      })).filter((item: any) => item.id != null && item.name != null);
      setDivisions(list);
    } catch (e: any) {
      console.error("Error fetching divisions:", e);
      setDivisions([]);
    }
  };

  const fetchSalaryCategories = async () => {
    try {
      const resp = await superAdmin.getAllCategories();
      const raw = resp?.data && Array.isArray(resp.data) ? resp.data
        : resp?.data?.content && Array.isArray(resp.data.content) ? resp.data.content
        : Array.isArray(resp) ? resp : [];
      const list = raw.map((c: any) => ({
        id: c.categoryId ?? c.id,
        name: c.categoryName ?? c.name,
      })).filter((item: any) => item.id != null && item.name != null);
      setSalaryCategories(list);
    } catch (e: any) {
      console.error("Error fetching salary categories:", e);
      setSalaryCategories([]);
    }
  };

  const fetchGenders = async () => {
    try {
      const resp = await superAdmin.getCommonLookups("GENDER");
      const raw = resp?.data && Array.isArray(resp.data) ? resp.data : Array.isArray(resp) ? resp : [];
      if (raw.length > 0) {
        setGenders(
          raw.map((g: any) => ({
            id: g.lookupValue ?? g.name ?? g.lookupId ?? g.id,
            name: g.lookupValue ?? g.name ?? g.label ?? String(g),
          }))
        );
      } else {
        setGenders([
          { id: "Male", name: "Male" },
          { id: "Female", name: "Female" },
          { id: "Other", name: "Other" },
        ]);
      }
    } catch (e) {
      setGenders([
        { id: "Male", name: "Male" },
        { id: "Female", name: "Female" },
        { id: "Other", name: "Other" },
      ]);
    }
  };

  const fetchAccommodations = async () => {
    try {
      const resp = await superAdmin.getCommonLookups("ACCOMMODATION");
      const raw = resp?.data && Array.isArray(resp.data) ? resp.data : Array.isArray(resp) ? resp : [];
      const list = raw.map((a: any) => ({
        id: a.lookupId ?? a.id ?? a.value,
        name: a.lookupValue ?? a.name ?? a.label ?? a.value,
      })).filter((item: any) => item.id != null && item.name != null);
      setAccommodations(list);
    } catch (e) {
      setAccommodations([]);
    }
  };

  const getDatePicker = () => {
    switch (displayMode) {
      case "daily":
        return (
          <DatePicker
            value={selectedDate}
            onChange={(d) => setSelectedDate(d || dayjs())}
            allowClear={false}
            style={{ width: 220 }}
          />
        );
      case "weekly":
        return (
          <DatePicker
            picker="week"
            value={selectedDate}
            onChange={(d) => setSelectedDate(d || dayjs())}
            allowClear={false}
            style={{ width: 220 }}
          />
        );
      case "monthly":
        return (
          <DatePicker
            picker="month"
            value={selectedDate}
            onChange={(d) => setSelectedDate(d || dayjs())}
            allowClear={false}
            style={{ width: 220 }}
          />
        );
      case "quarterly":
        return (
          <DatePicker
            picker="quarter"
            value={selectedDate}
            onChange={(d) => setSelectedDate(d || dayjs())}
            allowClear={false}
            style={{ width: 220 }}
          />
        );
      case "custom":
        return (
          <RangePicker
            value={dateRange && dateRange[0] && dateRange[1] ? (dateRange as [Dayjs, Dayjs]) : null}
            onChange={(dates) => setDateRange(dates ? (dates as [Dayjs, Dayjs]) : [null, null])}
            style={{ width: 260 }}
          />
        );
      default:
        return null;
    }
  };

  const handleReset = () => {
    setSelectedEmployeeNo(undefined);
    setSelectedBranch(null);
    setSelectedDept(null);
    setSelectedDesignation(null);
    setSelectedDivision(null);
    setSelectedSalaryCategory(null);
    setSelectedGender(null);
    setSelectedAccommodation(null);
    setDisplayMode("custom");
    setSelectedDate(dayjs());
    setDateRange([null, null]);
    setSearchText('');
    setPendingPagination(prev => ({ ...prev, current: 1 }));
    setHistoryPagination(prev => ({ ...prev, current: 1 }));
    fetchPendingResignations(1, pendingPagination.pageSize);
    fetchResignationHistory(1, historyPagination.pageSize);
  };

  useEffect(() => {
    fetchPendingResignations();
    fetchResignationHistory();
    fetchSubordinates();
    fetchBranches();
    fetchDepartments();
    fetchDesignations();
    fetchDivisions();
    fetchSalaryCategories();
    fetchGenders();
    fetchAccommodations();
  }, []);

  const fetchPendingResignations = async (page?: number, pageSize?: number) => {
    try {
      setLoading(true);
      console.log('Fetching all pending resignations');
      const response = await superAdmin.getResignationsByStatus('PENDING_APPROVAL');
      const data = response?.data || response?.result || response || [];
      const list = Array.isArray(data) ? data : [];
      setResignations(list);
      setPendingPagination(prev => ({
        current: page ?? prev.current,
        pageSize: pageSize ?? prev.pageSize,
        total: list.length,
      }));
    } catch (error: any) {
      console.error('Error fetching resignations:', error);
      toastService.error(getErrorMessage(error, 'Failed to fetch pending resignations'));
      setResignations([]);
      setPendingPagination(prev => ({ ...prev, current: 1, total: 0 }));
    } finally {
      setLoading(false);
    }
  };

  const fetchResignationHistory = async (page?: number, pageSize?: number) => {
    try {
      setHistoryLoading(true);
      const [approvedRes, rejectedRes] = await Promise.allSettled([
        superAdmin.getResignationsByStatus('APPROVED'),
        superAdmin.getResignationsByStatus('REJECTED'),
      ]);
      const approved = approvedRes.status === 'fulfilled'
        ? (approvedRes.value?.data || approvedRes.value?.result || approvedRes.value || [])
        : [];
      const rejected = rejectedRes.status === 'fulfilled'
        ? (rejectedRes.value?.data || rejectedRes.value?.result || rejectedRes.value || [])
        : [];
      const combined = [...(Array.isArray(approved) ? approved : []), ...(Array.isArray(rejected) ? rejected : [])];
      setHistoryResignations(combined);
      setHistoryPagination(prev => ({
        current: page ?? prev.current,
        pageSize: pageSize ?? prev.pageSize,
        total: combined.length,
      }));
    } catch (error: any) {
      console.error('Error fetching resignation history:', error);
      setHistoryResignations([]);
      setHistoryPagination(prev => ({ ...prev, current: 1, total: 0 }));
    } finally {
      setHistoryLoading(false);
    }
  };

  const getFilteredData = (data: ResignationData[]): ResignationData[] => {
    let filtered = data;

    // Apply search text filter
    if (searchText) {
      filtered = filtered.filter(item =>
        item.employeeName.toLowerCase().includes(searchText.toLowerCase()) ||
        item.empNo.toLowerCase().includes(searchText.toLowerCase())
      );
    }

    // Apply employee filter
    if (selectedEmployeeNo) {
      filtered = filtered.filter(item => item.empNo === selectedEmployeeNo);
    }

    // Apply date range filter based on view mode
    const { startDate, endDate } = getDateRange(displayMode, selectedDate, dateRange);
    if (startDate && endDate) {
      filtered = filtered.filter(item => {
        const itemDate = dayjs(item.createdAt).format("YYYY-MM-DD");
        return itemDate >= startDate && itemDate <= endDate;
      });
    }

    // Apply designation filter
    if (selectedDesignation) {
      filtered = filtered.filter(item =>
        item.designation && item.designation.toLowerCase() ===
          (designations.find(d => d.id === selectedDesignation)?.name || '').toLowerCase()
      );
    }

    // Apply department filter
    if (selectedDept) {
      filtered = filtered.filter(item =>
        item.department && item.department.toLowerCase() ===
          (departments.find(d => d.id === selectedDept)?.name || '').toLowerCase()
      );
    }

    // Apply branch filter
    if (selectedBranch) {
      filtered = filtered.filter(item =>
        item.branch && item.branch.toLowerCase() ===
          (branches.find(b => b.id === selectedBranch)?.name || '').toLowerCase()
      );
    }

    // Apply division filter
    if (selectedDivision) {
      filtered = filtered.filter(item =>
        item.division && item.division.toLowerCase() ===
          (divisions.find(d => d.id === selectedDivision)?.name || '').toLowerCase()
      );
    }

    // Apply salary category filter
    if (selectedSalaryCategory) {
      const catName = salaryCategories.find(c => c.id === selectedSalaryCategory)?.name?.toLowerCase();
      filtered = filtered.filter(item =>
        (item.salaryCategory && item.salaryCategory.toLowerCase() === catName) ||
        (item.salaryCategoryId === selectedSalaryCategory)
      );
    }

    // Apply gender filter
    if (selectedGender) {
      filtered = filtered.filter(item =>
        item.gender && item.gender.toLowerCase() === selectedGender.toLowerCase()
      );
    }

    // Apply accommodation filter
    if (selectedAccommodation) {
      const accName = accommodations.find(a => a.id === selectedAccommodation)?.name?.toLowerCase();
      filtered = filtered.filter(item =>
        (item.accommodation && item.accommodation.toLowerCase() === accName) ||
        (item.accommodationId === selectedAccommodation)
      );
    }

    return filtered;
  };

  const renderCardView = (data: ResignationData[]) => {
    if (data.length === 0) {
      return (
        <div style={{ textAlign: "center", padding: 48, color: "#8c8c8c" }}>
          No records found matching your filters.
        </div>
      );
    }

    return (
      <Row gutter={[16, 16]} style={{ marginTop: 8 }}>
        {data.map((record) => (
          <Col xs={24} sm={12} md={8} lg={6} key={record.id}>
            <Card
              hoverable
              size="small"
              className="approval-card"
              title={
                <span style={{ fontWeight: 600 }}>{record.employeeName}</span>
              }
              extra={<Tag color={record.status === 'PENDING_APPROVAL' ? 'orange' : record.status === 'APPROVED' ? 'green' : 'red'}>{record.status === 'PENDING_APPROVAL' ? 'Pending' : record.status.toUpperCase()}</Tag>}
              style={{ borderRadius: 8, border: '1px solid #f0f0f0' }}
              actions={
                record.status === 'PENDING_APPROVAL' ? [
                  <Button
                    key="view"
                    type="text"
                    className="btn-view-details"
                    icon={<EyeOutlined />}
                    onClick={() => handleViewDetails(record)}
                    style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                  />,
                  <Button
                    key="approve"
                    className="btn-approve"
                    icon={<CheckOutlined />}
                    onClick={() => handleApproveClick(record)}
                    style={{ padding: isMobile ? 0 : undefined }}
                  >
                    {!isMobile && "Approve"}
                  </Button>,
                  <Button
                    key="reject"
                    className="btn-reject"
                    icon={<CloseOutlined />}
                    onClick={() => handleRejectClick(record)}
                    style={{ padding: isMobile ? 0 : undefined }}
                  >
                    {!isMobile && "Reject"}
                  </Button>,
                ] : [
                  <Button
                    key="view"
                    type="text"
                    size="small"
                    icon={<EyeOutlined />}
                    onClick={() => handleViewDetails(record)}
                  >
                    View
                  </Button>
                ]
              }
            >
              <div style={{ fontSize: "13px", lineHeight: "1.9" }}>
                <div><span style={{ color: '#8c8c8c' }}>Applied:</span> {dayjs(record.createdAt).format("DD MMM YYYY")}</div>
                <div><span style={{ color: '#8c8c8c' }}>Last Working:</span> <Tag style={{ marginInlineEnd: 0 }}>{dayjs(record.lastWorkingDay).format("DD MMM YYYY")}</Tag></div>
                <div><span style={{ color: '#8c8c8c' }}>Department:</span> {record.department}</div>
                {record.reasonForExit && (
                  <div style={{ marginTop: 6, paddingTop: 6, borderTop: '1px dashed #f0f0f0', color: '#595959', fontSize: 12 }}>
                    <strong>Reason:</strong> <span style={{ textTransform: 'capitalize' }}>{record.reasonForExit.replace(/_/g, ' ')}</span>
                  </div>
                )}
              </div>
            </Card>
          </Col>
        ))}
      </Row>
    );
  };

  const handleApproveClick = (record: ResignationData) => {
    setSelectedResignation(record);
    approvalForm.resetFields();
    setApprovalModalVisible(true);
  };

  const handleRejectClick = (record: ResignationData) => {
    setSelectedResignation(record);
    rejectionForm.resetFields();
    setRejectionModalVisible(true);
  };

  const handleApprove = async (values: any) => {
    try {
      setApprovalLoading(true);
      if (!selectedResignation) return;

      const approvalData = {
        approverEmpNo: approverEmpNo,
        approverRemarks: values.remarks || null,
      };

      await superAdmin.approveResignation(selectedResignation.id, approvalData);
      toastService.success('Resignation approved successfully');
      setApprovalModalVisible(false);
      // Refresh both pending list and history after approval
      fetchPendingResignations();
      fetchResignationHistory();
    } catch (error: any) {
      console.error('Error approving resignation:', error);
      toastService.error(getErrorMessage(error, 'Failed to approve resignation'));
    } finally {
      setApprovalLoading(false);
    }
  };

  const handleReject = async (values: any) => {
    try {
      setApprovalLoading(true);
      if (!selectedResignation) return;

      const rejectionData = {
        approverEmpNo: approverEmpNo,
        approverRemarks: values.remarks || null,
      };

      await superAdmin.rejectResignation(selectedResignation.id, rejectionData);
      toastService.success('Resignation rejected successfully');
      setRejectionModalVisible(false);
      // Refresh both pending list and history after rejection
      fetchPendingResignations();
      fetchResignationHistory();
    } catch (error: any) {
      console.error('Error rejecting resignation:', error);
      toastService.error(getErrorMessage(error, 'Failed to reject resignation'));
    } finally {
      setApprovalLoading(false);
    }
  };

  const handleViewDetails = (record: ResignationData) => {
    Modal.info({
      title: `Resignation Details - ${record.employeeName}`,
      width: 700,
      content: (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
          <div><strong>Employee ID:</strong> {record.empNo}</div>
          <div><strong>Name:</strong> {record.employeeName}</div>
          <div><strong>Designation:</strong> {record.designation}</div>
          <div><strong>Department:</strong> {record.department}</div>
          <div><strong>Applied On:</strong> {dayjs(record.createdAt).format('DD/MM/YYYY hh:mm A')}</div>
          <div><strong>Last Working Day:</strong> {dayjs(record.lastWorkingDay).format('DD/MM/YYYY')}</div>
          <div style={{ gridColumn: '1 / -1' }}>
            <strong>Reason for Exit:</strong> <span style={{ textTransform: 'capitalize' }}>{record.reasonForExit ? record.reasonForExit.replace(/_/g, ' ') : ''}</span>
          </div>
        </div>
      ),
      okText: 'Close',
    });
  };

  const columns = [
    {
      title: 'EMP ID',
      dataIndex: 'empNo',
      key: 'empNo',
      width: 110,
    },
    {
      title: 'NAME',
      dataIndex: 'employeeName',
      key: 'employeeName',
      width: 200,
    },
    {
      title: 'Designation',
      dataIndex: 'designation',
      key: 'designation',
      width: 120,
    },
    {
      title: 'Applied On',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 150,
      render: (createdAt: string) => dayjs(createdAt).format('DD/MM/YYYY'),
    },
    {
      title: 'Last Working Day',
      dataIndex: 'lastWorkingDay',
      key: 'lastWorkingDay',
      width: 150,
      render: (lastWorkingDay: string) => dayjs(lastWorkingDay).format('DD/MM/YYYY'),
    },
    {
      title: 'Reason',
      dataIndex: 'reasonForExit',
      key: 'reasonForExit',
      width: 120,
      ellipsis: true,
      render: (text: string) => (
        <span style={{ textTransform: 'capitalize' }}>
          {text ? text.replace(/_/g, ' ') : ''}
        </span>
      ),
    },
    {
      title: 'Status',
      key: 'status',
      dataIndex: 'status',
      width: 100,
      render: (status: string) => {
        let color = status === 'PENDING_APPROVAL' ? 'orange' : status === 'APPROVED' ? 'green' : 'red';
        let displayStatus = status === 'PENDING_APPROVAL' ? 'Pending' : status;
        return <Tag color={color}>{displayStatus.toUpperCase()}</Tag>;
      },
    },
    {
      title: 'Action',
      key: 'action',
      width: 220,
      fixed: 'right' as const,
      render: (_: any, record: ResignationData) => (
        <Space size={12}>
          <Button
            type="text"
            className="btn-view-details"
            icon={<EyeOutlined />}
            onClick={() => handleViewDetails(record)}
            style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
          />
          {record.status === 'PENDING_APPROVAL' && (
            <Button
              className="btn-approve"
              icon={<CheckOutlined />}
              onClick={() => handleApproveClick(record)}
              style={{ padding: isMobile ? 0 : undefined }}
            >
              {!isMobile && "Approve"}
            </Button>
          )}
          {record.status === 'PENDING_APPROVAL' && (
            <Button
              className="btn-reject"
              icon={<CloseOutlined />}
              onClick={() => handleRejectClick(record)}
              style={{ padding: isMobile ? 0 : undefined }}
            >
              {!isMobile && "Reject"}
            </Button>
          )}
          {record.status === 'APPROVED' && (
            <Button
              className="btn-settle"
              icon={<DollarOutlined />}
              onClick={() => navigate(`/employee/${record.empNo}/exit-process/${record.id}/settlement`)}
              style={{ padding: isMobile ? 0 : undefined, background: '#1890ff', color: 'white', borderColor: '#1890ff' }}
            >
              {!isMobile && "Process Settlement"}
            </Button>
          )}
        </Space>
      ),
    },
  ];

  return (
    <div className="resignation-approvals-container" style={{ padding: "24px" }}>
      {/* ── Header ─────────────────────────────── */}
      <Row className="header-row" style={{ marginBottom: 24 }}>
        <Col span={24}>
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
                  <Title level={3} style={{ margin: 0, fontWeight: 600 }}>
                    Resignation Approvals
                  </Title>
                  <Breadcrumb
                    style={{ marginTop: 4 }}
                    items={[
                      { title: <a onClick={() => navigate("/")}><HomeOutlined /></a> },
                      { title: <a onClick={() => navigate("/employee")}>Employees</a> },
                      { title: 'Resignation Approvals' },
                    ]}
                  />
                </div>
              </Flex>
              <Space>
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
                  <Title level={2} style={{ margin: 0, fontWeight: 600 }}>
                    Resignation Approvals
                  </Title>
                  <Breadcrumb
                    style={{ marginTop: 4 }}
                    items={[
                      { title: <a onClick={() => navigate("/")}><HomeOutlined /></a> },
                      { title: <a onClick={() => navigate("/employee")}>Employees</a> },
                      { title: 'Resignation Approvals' },
                    ]}
                  />
                </div>
              </Flex>
              <Space>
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
          )}
        </Col>
      </Row>

      {/* ── Filter Card ─────────────────────────────────── */}
      <Card variant="borderless" style={{ marginBottom: 24 }} styles={{ body: { padding: "16px 24px" } }}>
        <div style={{ display: "flex", alignItems: "flex-end", gap: 16, flexWrap: "wrap" }}>
          {/* 1. View Mode */}
          <div style={{ width: 120 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>View Mode</div>
            <Select
              value={displayMode}
              onChange={(value) => setDisplayMode(value as ViewMode)}
              style={{ width: '100%' }}
              options={[
                { label: 'Daily', value: 'daily' },
                { label: 'Weekly', value: 'weekly' },
                { label: 'Monthly', value: 'monthly' },
                { label: '3 Months', value: 'quarterly' },
                { label: 'Custom', value: 'custom' },
              ]}
            />
          </div>

          {/* 2. Period */}
          <div style={{ width: 260 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Period</div>
            {getDatePicker()}
          </div>

          {/* 3. Branch */}
          <div style={{ width: 160 }}>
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

          {/* 4. Division */}
          <div style={{ width: 160 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Division</div>
            <Select
              placeholder="Select Division"
              value={selectedDivision}
              onChange={(value) => setSelectedDivision(value)}
              allowClear
              showSearch
              optionFilterProp="label"
              style={{ width: "100%" }}
              options={divisions.map(d => ({ label: d.name, value: d.id }))}
            />
          </div>

          {/* 5. Department */}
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

          {/* 6. Designation (Extra Filter) */}
          <div style={{ width: 160 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Designation</div>
            <Select
              placeholder="Select Designation"
              value={selectedDesignation}
              onChange={(value) => setSelectedDesignation(value)}
              allowClear
              showSearch
              optionFilterProp="label"
              style={{ width: "100%" }}
              options={designations.map(d => ({ label: d.name, value: d.id }))}
            />
          </div>

          {/* 7. Salary Category */}
          <div style={{ width: 160 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Salary Category</div>
            <Select
              placeholder="Select Category"
              value={selectedSalaryCategory}
              onChange={(value) => setSelectedSalaryCategory(value)}
              allowClear
              showSearch
              optionFilterProp="label"
              style={{ width: "100%" }}
              options={salaryCategories.map(c => ({ label: c.name, value: c.id }))}
            />
          </div>

          {/* 8. Gender */}
          <div style={{ width: 140 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Gender</div>
            <Select
              placeholder="Select Gender"
              value={selectedGender}
              onChange={(value) => setSelectedGender(value)}
              allowClear
              showSearch
              optionFilterProp="label"
              style={{ width: "100%" }}
              options={genders.map(g => ({ label: g.name, value: g.name }))}
            />
          </div>

          {/* 9. Accommodation */}
          <div style={{ width: 160 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Accommodation</div>
            <Select
              placeholder="Select Accommodation"
              value={selectedAccommodation}
              onChange={(value) => setSelectedAccommodation(value)}
              allowClear
              showSearch
              optionFilterProp="label"
              style={{ width: "100%" }}
              options={accommodations.map(a => ({ label: a.name, value: a.id }))}
            />
          </div>

          {/* 10. Search Employee */}
          <div style={{ width: 180 }}>
            <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>Search Employee</div>
            <Input
              placeholder="Search employee name or ID..."
              prefix={<SearchOutlined style={{ color: "#bfbfbf" }} />}
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              onPressEnter={() => {
                fetchPendingResignations();
                fetchResignationHistory();
              }}
              allowClear
              autoComplete="off"
              style={{ height: "32px", width: "100%" }}
            />
          </div>

          {/* Action buttons */}
          <Space>
            <Button
              type="primary"
              icon={<SearchOutlined />}
              onClick={() => {
                setPendingPagination(prev => ({ ...prev, current: 1 }));
                setHistoryPagination(prev => ({ ...prev, current: 1 }));
                fetchPendingResignations(1, pendingPagination.pageSize);
                fetchResignationHistory(1, historyPagination.pageSize);
              }}
              style={{ height: '32px', padding: isMobile ? 0 : undefined }}
            >
              {!isMobile && "Apply"}
            </Button>

            <Button
              icon={<ReloadOutlined />}
              onClick={handleReset}
              style={{ height: '32px', padding: isMobile ? 0 : undefined }}
            >
              {!isMobile && "Reset"}
            </Button>
          </Space>
        </div>
      </Card>

      {/* ── Tabs ────────────────────────────────────── */}
      <Card variant="borderless">
        <Tabs
          activeKey={activeTab}
          onChange={(key) => setActiveTab(key)}
          items={[
            {
              key: "pending",
              label: <span>Approvals</span>,
              children: (
                loading ? (
                  <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '400px' }}>
                    <Spin tip="Loading resignations..." />
                  </div>
                ) : viewMode === "table" ? (
                  <Table 
                    columns={columns} 
                    dataSource={getFilteredData(resignations).map(r => ({ ...r, key: r.id }))} 
                    pagination={{
                      current: pendingPagination.current,
                      pageSize: pendingPagination.pageSize,
                      total: getFilteredData(resignations).length,
                      showSizeChanger: true,
                      pageSizeOptions: ["10", "20", "50", "100"],
                      showTotal: (total, range) => `${range[0]}-${range[1]} of ${total} resignations`,
                      onChange: (page, pageSize) => {
                        setPendingPagination(prev => ({ ...prev, current: page, pageSize }));
                        fetchPendingResignations(page, pageSize);
                      },
                      onShowSizeChange: (_current, size) => {
                        setPendingPagination(prev => ({ ...prev, current: 1, pageSize: size }));
                        fetchPendingResignations(1, size);
                      },
                    }}
                    scroll={{ x: 1200 }}
                  />
                ) : (
                  <>
                    {renderCardView(getFilteredData(resignations))}
                    <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16 }}>
                      <Pagination
                        current={pendingPagination.current}
                        pageSize={pendingPagination.pageSize}
                        total={getFilteredData(resignations).length}
                        showSizeChanger
                        pageSizeOptions={["10", "20", "50", "100"]}
                        showTotal={(total, range) => `${range[0]}-${range[1]} of ${total} resignations`}
                        onChange={(page, pageSize) => {
                          setPendingPagination(prev => ({ ...prev, current: page, pageSize }));
                          fetchPendingResignations(page, pageSize);
                        }}
                        onShowSizeChange={(_current, size) => {
                          setPendingPagination(prev => ({ ...prev, current: 1, pageSize: size }));
                          fetchPendingResignations(1, size);
                        }}
                      />
                    </div>
                  </>
                )
              ),
            },
            {
              key: "history",
              label: <span>History</span>,
              children: (
                historyLoading ? (
                  <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '400px' }}>
                    <Spin tip="Loading history..." />
                  </div>
                ) : viewMode === "table" ? (
                  <Table 
                    columns={columns} 
                    dataSource={getFilteredData(historyResignations).map(r => ({ ...r, key: r.id }))} 
                    pagination={{
                      current: historyPagination.current,
                      pageSize: historyPagination.pageSize,
                      total: getFilteredData(historyResignations).length,
                      showSizeChanger: true,
                      pageSizeOptions: ["10", "20", "50", "100"],
                      showTotal: (total, range) => `${range[0]}-${range[1]} of ${total} resignations`,
                      onChange: (page, pageSize) => {
                        setHistoryPagination(prev => ({ ...prev, current: page, pageSize }));
                        fetchResignationHistory(page, pageSize);
                      },
                      onShowSizeChange: (_current, size) => {
                        setHistoryPagination(prev => ({ ...prev, current: 1, pageSize: size }));
                        fetchResignationHistory(1, size);
                      },
                    }}
                    scroll={{ x: 1200 }}
                  />
                ) : (
                  <>
                    {renderCardView(getFilteredData(historyResignations))}
                    <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16 }}>
                      <Pagination
                        current={historyPagination.current}
                        pageSize={historyPagination.pageSize}
                        total={getFilteredData(historyResignations).length}
                        showSizeChanger
                        pageSizeOptions={["10", "20", "50", "100"]}
                        showTotal={(total, range) => `${range[0]}-${range[1]} of ${total} resignations`}
                        onChange={(page, pageSize) => {
                          setHistoryPagination(prev => ({ ...prev, current: page, pageSize }));
                          fetchResignationHistory(page, pageSize);
                        }}
                        onShowSizeChange={(_current, size) => {
                          setHistoryPagination(prev => ({ ...prev, current: 1, pageSize: size }));
                          fetchResignationHistory(1, size);
                        }}
                      />
                    </div>
                  </>
                )
              ),
            },
          ]}
        />
      </Card>

      {/* Approval Modal — uses approvalForm (Fix 1) */}
      <Modal
        title="Approve Resignation"
        open={approvalModalVisible}
        onCancel={() => setApprovalModalVisible(false)}
        onOk={() => approvalForm.submit()}
        confirmLoading={approvalLoading}
        okText="Approve"
        okButtonProps={{ style: { background: '#52c41a', borderColor: '#52c41a' } }}
      >
        <div style={{ marginBottom: '16px' }}>
          <strong>Employee:</strong> {selectedResignation?.employeeName} ({selectedResignation?.empNo})
        </div>
        <Form form={approvalForm} layout="vertical" onFinish={handleApprove}>
          <Form.Item
            name="remarks"
            label="Approval Remarks"
            rules={[
              { max: 500, message: 'Remarks must not exceed 500 characters' }
            ]}
          >
            <Input.TextArea rows={4} placeholder="Enter approval remarks (optional)" />
          </Form.Item>
        </Form>
      </Modal>

      {/* Rejection Modal — uses rejectionForm (Fix 1) */}
      <Modal
        title="Reject Resignation"
        open={rejectionModalVisible}
        onCancel={() => setRejectionModalVisible(false)}
        onOk={() => rejectionForm.submit()}
        confirmLoading={approvalLoading}
        okText="Reject"
        okButtonProps={{ danger: true }}
      >
        <div style={{ marginBottom: '16px' }}>
          <strong>Employee:</strong> {selectedResignation?.employeeName} ({selectedResignation?.empNo})
        </div>
        <Form form={rejectionForm} layout="vertical" onFinish={handleReject}>
          <Form.Item
            name="remarks"
            label="Rejection Remarks"
            rules={[
              { required: true, message: 'Please provide rejection remarks' },
              { max: 500, message: 'Remarks must not exceed 500 characters' }
            ]}
          >
            <Input.TextArea rows={4} placeholder="Enter reason for rejection" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default ResignationApprovals;

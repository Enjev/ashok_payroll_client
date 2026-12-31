import React, { useState, useEffect } from 'react';
import { Button, Card, Col, Flex, Input, Row, Radio, Table, Tag, Typography, Modal, Form, Select, InputNumber, Breadcrumb, Tabs, DatePicker, Space, Statistic, Grid } from 'antd';
import { MachineIcon, LabourerIcon } from './workModeIcons';
import { TeamOutlined, SearchOutlined, ReloadOutlined, PlusOutlined, EditOutlined, DeleteOutlined, HomeOutlined, ArrowLeftOutlined, CheckOutlined, UserOutlined, CheckCircleOutlined, ExclamationCircleOutlined, FormOutlined } from '@ant-design/icons';
import { useNavigate } from "react-router-dom";
import toastService from '../../../utils/toastService';
import dayjs from 'dayjs';
import { superAdmin } from '../../../services/api.services';
import { usePermissions } from '../../../hooks/usePermission';
import TaskWorkPanel from './TaskWork/TaskWorkPanel';
import './MachineAssignment.css';
import { getErrorMessage } from '../../../utils/errorMessage';

const { Title } = Typography;
const { Option } = Select;
const { useBreakpoint } = Grid;

interface MachineAssignmentData {
  id: string;
  division: string;
  department: string;
  empNo: string;
  empName: string;
  skill: string;
  grade: string;
  displayWorkCapacity: string;
  displayJobDesc: string;
  displayEfficiency: string;
  punchInTime?: string;
  shiftId?: number;
  
  // Assigned values
  shiftName?: string;
  assignedDepartment?: string;
  machineNo?: string;
  workCapacity?: string[];
  jobDescription?: string[];
  workCapacityIds?: number[];
  jobDetailIds?: number[];

  // Performance values
  efficiencyText?: string;
  workHours?: string;
  performance?: string;
  remarks?: string;

  // Grade Tracking
  workGradeId?: number;
  workGradeName?: string;
  availableGrades?: GradeOption[];
}

// A work grade with the division, department, work capacities and job descriptions that go with it.
interface GradeOption {
  id: number;
  grade: string;
  divisionId?: number | null;
  divisionName?: string | null;
  departmentId?: number | null;
  departmentName?: string | null;
  workCapacityIds?: number[];
  workCapacityNames?: string[];
  jobDetailIds?: number[];
  jobDetailNames?: string[];
}

// State Data initialization
const INITIAL_EMPLOYEES: MachineAssignmentData[] = [];

const extractData = (res: any): any[] => {
  if (!res) return [];
  if (Array.isArray(res)) return res;
  if (Array.isArray(res.data)) return res.data;
  if (res.data?.content && Array.isArray(res.data.content)) return res.data.content;
  return [];
};


const MachineAssignment: React.FC = () => {
  const navigate = useNavigate();
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  // MACHINE_ASSIGNMENT operations gate the edit controls on this page; entering
  // the page itself is gated by WORK_MANAGEMENT:VIEW_* at the route level.
  const { hasPermission, hasAnyPermission } = usePermissions();
  const canAssign = hasAnyPermission(['MACHINE_ASSIGNMENT:CREATE', 'MACHINE_ASSIGNMENT:UPDATE']);
  const canUpdate = hasPermission('MACHINE_ASSIGNMENT:UPDATE');
  const canDelete = hasPermission('MACHINE_ASSIGNMENT:DELETE');
  // Task Work (cleaning / gardening / maintenance teams) shares this page's filters and employee pool.
  const canViewTask = hasAnyPermission(['TASK_MANAGEMENT:VIEW_ALL', 'TASK_MANAGEMENT:VIEW_OWN']);
  const [workMode, setWorkMode] = useState<'machine' | 'task'>('machine');
  const [applyTick, setApplyTick] = useState(0);
  // Counts reported by the (always mounted) Task Work panel, for the summary cards.
  const [taskStats, setTaskStats] = useState({ available: 0, started: 0, completed: 0, persons: 0 });
  const [activeTab, setActiveTab] = useState("allotment");
  const [unassignedEmployees, setUnassignedEmployees] = useState<MachineAssignmentData[]>(INITIAL_EMPLOYEES);
  const [pendingAssignedEmployees, setPendingAssignedEmployees] = useState<MachineAssignmentData[]>([]);
  const [completedAssignedEmployees, setCompletedAssignedEmployees] = useState<MachineAssignmentData[]>([]);
  
  // UI filter states (what user is currently selecting — not applied yet)
  const [searchText, setSearchText] = useState("");
  const [selectedBranch, setSelectedBranch] = useState<number | null>(null);
  const [selectedDept, setSelectedDept] = useState<number | null>(null);
  const [selectedDate, setSelectedDate] = useState<dayjs.Dayjs>(dayjs());
  const [selectedDiv, setSelectedDiv] = useState<number | null>(null);
  const [selectedShift, setSelectedShift] = useState<number | null>(null);
  const [selectedStatus, setSelectedStatus] = useState<string | null>(null);
  const [totalCompanyEmployees, setTotalCompanyEmployees] = useState<number>(0);
  const [allotmentPagination, setAllotmentPagination] = useState({ current: 1, pageSize: 10, total: 0 });
  const [performancePagination, setPerformancePagination] = useState({ current: 1, pageSize: 10, total: 0 });
  const [completedPagination, setCompletedPagination] = useState({ current: 1, pageSize: 10, total: 0 });

  // Applied filter states (only updated when user clicks Apply)
  const [appliedDate, setAppliedDate] = useState<dayjs.Dayjs>(dayjs());
  const [appliedBranch, setAppliedBranch] = useState<number | null>(null);
  const [appliedSearchText, setAppliedSearchText] = useState("");
  const [appliedDept, setAppliedDept] = useState<number | null>(null);
  const [appliedDiv, setAppliedDiv] = useState<number | null>(null);
  const [appliedShift, setAppliedShift] = useState<number | null>(null);
  const [appliedStatus, setAppliedStatus] = useState<string | null>(null);

  // Dropdown data states
  const [branches, setBranches] = useState<any[]>([]);
  const [deptList, setDeptList] = useState<any[]>([]);
  const [divList, setDivList] = useState<any[]>([]);
  const [shifts, setShifts] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [machines, setMachines] = useState<any[]>([]);
  // Every active machine, kept apart from `machines` (which the assign dialog narrows to the free ones),
  // so the dialog can tell "none set up for this department" from "all taken for this shift".
  const [allActiveMachines, setAllActiveMachines] = useState<any[]>([]);
  const [machinesLoading, setMachinesLoading] = useState(false);
  const [performances, setPerformances] = useState<any[]>([]);

  useEffect(() => {
    fetchFilterData();
  }, []);

  // Data is only loaded on mount (initial load with today's date)
  useEffect(() => {
    fetchInitialData();
  }, []);

  const fetchFilterData = async () => {
    try {
      const branchesResp = await superAdmin.getActiveBranches();
      const rawB = branchesResp?.data && Array.isArray(branchesResp.data) ? branchesResp.data : Array.isArray(branchesResp) ? branchesResp : [];
      setBranches(rawB.map((b: any) => ({ id: b.branchId || b.id, name: b.branchName || b.name })));
    } catch (e) {
      console.error("Error fetching branches", e);
    }
    try {
      const deptResp = await superAdmin.getCommonLookups("DEPT");
      const rawD = deptResp?.data && Array.isArray(deptResp.data) ? deptResp.data : [];
      setDeptList(rawD.map((item: any) => ({ id: item.lookupId ?? item.id, name: item.lookupValue ?? item.name })).filter((item: any) => item.id != null && item.name != null));
    } catch (e) {
      console.error("Error fetching departments", e);
    }
    try {
      const divResp = await superAdmin.getCommonLookups("DIV");
      const rawDiv = divResp?.data && Array.isArray(divResp.data) ? divResp.data : [];
      setDivList(rawDiv.map((item: any) => ({ id: item.lookupId ?? item.id, name: item.lookupValue ?? item.name })).filter((item: any) => item.id != null && item.name != null));
    } catch (e) {
      console.error("Error fetching divisions", e);
    }
    try {
      const shiftResp = await superAdmin.getAllShifts();
      const rawS = shiftResp?.data && Array.isArray(shiftResp.data) ? shiftResp.data : Array.isArray(shiftResp) ? shiftResp : [];
      setShifts(rawS.map((s: any) => ({ id: s.shiftId || s.id, name: s.shiftName || s.name })).filter((item: any) => item.id != null && item.name != null));
    } catch (e) {
      console.error("Error fetching shifts", e);
    }
  };

  // Uses APPLIED filter values only — not the live UI values
  const getFilteredData = (data: MachineAssignmentData[]) => {
    if (!Array.isArray(data)) return [];
    let filtered = [...data];
    
    if (appliedDept) {
      const deptName = deptList.find(d => d.id === appliedDept)?.name;
      if (deptName) {
        filtered = filtered.filter(item => item.department === deptName);
      }
    }
    
    if (appliedDiv) {
      const divName = divList.find(d => d.id === appliedDiv)?.name;
      if (divName) {
        filtered = filtered.filter(item => item.division === divName);
      }
    }

    if (appliedShift) {
      filtered = filtered.filter(item => item.shiftId === appliedShift || (item.shiftName && shifts.find(s => s.id === appliedShift)?.name === item.shiftName));
    }

    if (appliedSearchText) {
      const lower = appliedSearchText.toLowerCase();
      filtered = filtered.filter(item => 
        (item.empNo && item.empNo.toLowerCase().includes(lower)) || 
        (item.empName && item.empName.toLowerCase().includes(lower))
      );
    }

    if (appliedStatus) {
      filtered = filtered.filter(item => (item as any).status === appliedStatus);
    }
    
    return filtered;
  };

  const filteredUnassigned = getFilteredData(unassignedEmployees);
  const pendingPerformance = getFilteredData(pendingAssignedEmployees);
  const completedPerformance = getFilteredData(completedAssignedEmployees);

  const [allotmentLoading, setAllotmentLoading] = useState(false);
  const [performanceLoading, setPerformanceLoading] = useState(false);
  const [completedLoading, setCompletedLoading] = useState(false);

  const getFilterParams = (branch = appliedBranch, dept = appliedDept, shift = appliedShift) => {
    const params: any = {};
    if (branch) params.branchId = branch;
    if (dept) params.departmentId = dept;
    if (shift) params.shiftId = shift;
    return params;
  };

  const fetchUnassigned = async (
    page?: number,
    pageSize?: number,
    date = appliedDate,
    branch = appliedBranch,
    dept = appliedDept,
    shift = appliedShift
  ) => {
    try {
      setAllotmentLoading(true);
      const dateStr = date.format('YYYY-MM-DD');
      const params = getFilterParams(branch, dept, shift);
      const res = await superAdmin.getUnassignedEmployeesForMachine(dateStr, params);
      const list = extractData(res);
      setUnassignedEmployees(list);
      setAllotmentPagination(prev => ({
        current: page ?? prev.current,
        pageSize: pageSize ?? prev.pageSize,
        total: list.length,
      }));
    } catch (e) {
      console.error("Error fetching unassigned employees", e);
      toastService.error("Failed to load unassigned employees");
      setUnassignedEmployees([]);
      setAllotmentPagination(prev => ({ ...prev, current: 1, total: 0 }));
    } finally {
      setAllotmentLoading(false);
    }
  };

  const fetchPendingPerformance = async (
    page?: number,
    pageSize?: number,
    date = appliedDate,
    branch = appliedBranch,
    dept = appliedDept,
    shift = appliedShift
  ) => {
    try {
      setPerformanceLoading(true);
      const dateStr = date.format('YYYY-MM-DD');
      const params = getFilterParams(branch, dept, shift);
      const res = await superAdmin.getPendingPerformanceForMachine(dateStr, params);
      const list = extractData(res);
      setPendingAssignedEmployees(list);
      setPerformancePagination(prev => ({
        current: page ?? prev.current,
        pageSize: pageSize ?? prev.pageSize,
        total: list.length,
      }));
    } catch (e) {
      console.error("Error fetching pending performance", e);
      toastService.error("Failed to load pending performance assignments");
      setPendingAssignedEmployees([]);
      setPerformancePagination(prev => ({ ...prev, current: 1, total: 0 }));
    } finally {
      setPerformanceLoading(false);
    }
  };

  const fetchCompletedAssignments = async (
    page?: number,
    pageSize?: number,
    date = appliedDate,
    branch = appliedBranch,
    dept = appliedDept,
    shift = appliedShift
  ) => {
    try {
      setCompletedLoading(true);
      const dateStr = date.format('YYYY-MM-DD');
      const params = getFilterParams(branch, dept, shift);
      const res = await superAdmin.getCompletedAssignmentsForMachine(dateStr, params);
      const list = extractData(res);
      setCompletedAssignedEmployees(list);
      setCompletedPagination(prev => ({
        current: page ?? prev.current,
        pageSize: pageSize ?? prev.pageSize,
        total: list.length,
      }));
    } catch (e) {
      console.error("Error fetching completed assignments", e);
      toastService.error("Failed to load completed assignments");
      setCompletedAssignedEmployees([]);
      setCompletedPagination(prev => ({ ...prev, current: 1, total: 0 }));
    } finally {
      setCompletedLoading(false);
    }
  };

  const fetchInitialData = async () => {
    try {
      const machRes = await superAdmin.getAllActiveMachines();
      setMachines(extractData(machRes));
      setAllActiveMachines(extractData(machRes));

      const allEmpResp = await superAdmin.getAllEmployees({ gridProperties: { pageNumber: 1, pageSize: 1 } });
      const total = typeof allEmpResp?.totalElements === 'number'
        ? allEmpResp.totalElements
        : (allEmpResp?.data?.totalElements || (Array.isArray(allEmpResp) ? allEmpResp.length : (Array.isArray(allEmpResp?.data) ? allEmpResp.data.length : 0)));
      setTotalCompanyEmployees(total);

      await Promise.allSettled([
        fetchUnassigned(1, allotmentPagination.pageSize, appliedDate, appliedBranch, appliedDept, appliedShift),
        fetchPendingPerformance(1, performancePagination.pageSize, appliedDate, appliedBranch, appliedDept, appliedShift),
        fetchCompletedAssignments(1, completedPagination.pageSize, appliedDate, appliedBranch, appliedDept, appliedShift),
      ]);
    } catch (error) {
      toastService.error("Failed to load initial data");
    }
  };

  // Modal States
  const [isPerformanceModalOpen, setIsPerformanceModalOpen] = useState(false);
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [selectedEmp, setSelectedEmp] = useState<MachineAssignmentData | null>(null);
  
  const [performanceForm] = Form.useForm();
  const [assignForm] = Form.useForm();

  // Everything else in the assign dialog follows from the working grade picked here.
  const selectedAssignGradeId = Form.useWatch('workGradeId', assignForm);
  const selectedAssignGrade = selectedEmp?.availableGrades?.find(g => g.id === selectedAssignGradeId);
  const safeMachines = Array.isArray(machines) ? machines : [];
  // Only the machines of the grade's department (its division when the grade has no department).
  const filteredModalMachines = selectedAssignGrade?.departmentId
    ? safeMachines.filter(m => m.departmentId === selectedAssignGrade.departmentId)
    : selectedAssignGrade?.divisionId
      ? safeMachines.filter(m => m.divisionId === selectedAssignGrade.divisionId)
      : safeMachines;
  // Why the machine list is empty: none exist for the grade's department, or all are taken for this shift.
  const machineScopeName = selectedAssignGrade?.departmentId
    ? selectedAssignGrade.departmentName || 'this department'
    : selectedAssignGrade?.divisionName || 'this division';
  const activeMachinesInScope = Array.isArray(allActiveMachines)
    ? allActiveMachines.filter(m => selectedAssignGrade?.departmentId
        ? m.departmentId === selectedAssignGrade.departmentId
        : selectedAssignGrade?.divisionId
          ? m.divisionId === selectedAssignGrade.divisionId
          : true)
    : [];
  const noMachinesMessage = machinesLoading
    ? 'Loading machines...'
    : activeMachinesInScope.length === 0
      ? `No machines are set up for ${machineScopeName}`
      : `All ${activeMachinesInScope.length} machines in ${machineScopeName} are already assigned for this shift`;
  const joinNames = (names?: string[]) => (names && names.length ? names.join(', ') : '-');


  const handlePerformanceClick = (record: MachineAssignmentData) => {
    setSelectedEmp(record);
    performanceForm.resetFields();
    if (record.efficiencyText || record.workHours || record.performance) {
      performanceForm.setFieldsValue({
        efficiencyText: record.efficiencyText,
        // Older entries may hold free text; those are typed again.
        workHours: Number(record.workHours) > 0 ? Number(record.workHours) : undefined,
        performance: record.performance,
        remarks: record.remarks
      });
    }
    setIsPerformanceModalOpen(true);
  };

  const handleAssignClick = async (record: MachineAssignmentData) => {
    if (!record.shiftId) {
      toastService.error("Cannot assign machine: employee has no shift assigned for today.");
      return;
    }

    setSelectedEmp(record);
    setMachines([]); // clear stale machines before fetching fresh available list
    assignForm.resetFields();
    if (record.availableGrades && record.availableGrades.length === 1) {
      assignForm.setFieldValue('workGradeId', record.availableGrades[0].id);
    }
    setIsAssignModalOpen(true);

    try {
      setMachinesLoading(true);
      const dateStr = appliedDate.format('YYYY-MM-DD');
      const availableMachines = await superAdmin.getAvailableMachinesForShift(dateStr, record.shiftId);
      setMachines(extractData(availableMachines));
    } catch (e) {
      console.error("Failed to fetch available machines", e);
      toastService.error("Failed to load available machines for this shift.");
    } finally {
      setMachinesLoading(false);
    }
  };

  const handleSaveAssign = async () => {
    try {
      const values = await assignForm.validateFields();
      if (selectedEmp) {
        // Work capacity and job description are not picked by hand: they come from the grade.
        const grade = selectedEmp.availableGrades?.find(g => g.id === values.workGradeId);
        await superAdmin.assignMachine({
          empNo: selectedEmp.empNo,
          machineIds: values.machineIds,
          shiftId: selectedEmp.shiftId,
          workGradeId: values.workGradeId,
          workCapacityIds: grade?.workCapacityIds ?? [],
          jobDetailIds: grade?.jobDetailIds ?? [],
          date: appliedDate.format('YYYY-MM-DD')
        });
        toastService.success("Machine assigned successfully");
        setIsAssignModalOpen(false);
        fetchInitialData();
      }
    } catch (e: any) {
      if (typeof e === 'string') toastService.error(e);
    }
  };

  const handleSavePerformance = async () => {
    try {
      const values = await performanceForm.validateFields();
      if (selectedEmp) {
        await superAdmin.updateMachinePerformance(selectedEmp.id, {
          efficiencyText: values.efficiencyText,
          workHours: String(values.workHours),
          performance: values.performance,
          remarks: values.remarks
        });
        toastService.success("Performance recorded successfully");
        setIsPerformanceModalOpen(false);
        fetchInitialData();
      }
    } catch (e: any) {
      // antd validateFields rejects with errorFields; show nothing for those (the form marks the fields)
      if (!e?.errorFields) {
        toastService.error(getErrorMessage(e, "Failed to record performance"));
      }
    }
  };

  const handleDeleteAssignment = (record: MachineAssignmentData) => {
    Modal.confirm({
      title: 'Are you sure you want to delete this assignment?',
      content: 'This will remove the machine assignment and any logged performance.',
      okText: 'Yes, Delete',
      okType: 'danger',
      cancelText: 'Cancel',
      onOk: async () => {
        try {
          await superAdmin.deleteMachineAssignment(record.id);
          toastService.success("Assignment deleted successfully");
          fetchInitialData();
        } catch (e: any) {
          if (typeof e === 'string') toastService.error(e);
          else toastService.error("Failed to delete assignment");
        }
      }
    });
  };

  const handleDeletePerformance = (record: MachineAssignmentData) => {
    Modal.confirm({
      title: 'Are you sure you want to delete this performance log?',
      content: 'This will remove the performance metrics, but keep the machine assigned.',
      okText: 'Yes, Delete',
      okType: 'danger',
      cancelText: 'Cancel',
      onOk: async () => {
        try {
          await superAdmin.updateMachinePerformance(record.id, {
            efficiencyText: null,
            workHours: null,
            performance: null,
            remarks: null
          });
          toastService.success("Performance log deleted successfully");
          fetchInitialData();
        } catch (e: any) {
          if (typeof e === 'string') toastService.error(e);
          else toastService.error("Failed to delete performance log");
        }
      }
    });
  };

  const allotmentColumns = [
    { title: 'Division', dataIndex: 'division', key: 'division' },
    { title: 'Department', dataIndex: 'department', key: 'department' },
    { title: 'Employee ID', dataIndex: 'empNo', key: 'empNo' },
    { title: 'Employee Name', dataIndex: 'empName', key: 'empName' },
    { title: 'Shift Name', dataIndex: 'shiftName', key: 'shiftName' },
    {
      title: 'Punch-In Time',
      dataIndex: 'punchInTime',
      key: 'punchInTime',
      render: (val: string) => val ? <Tag color="green">{val}</Tag> : <Tag color="orange">Not Punched</Tag>
    },
    {
      title: 'Action',
      key: 'action',
      render: (_: any, record: MachineAssignmentData) => (
        canAssign ? (
          <Button 
            type="text" 
            icon={<EditOutlined style={{ color: '#1890ff' }} />}
            onClick={() => handleAssignClick(record)}
          />
        ) : null
      ),
    },
  ];

  const performanceColumns = [
    { title: 'Division', dataIndex: 'division', key: 'division' },
    { title: 'Department', dataIndex: 'department', key: 'department' },
    { title: 'Employee ID', dataIndex: 'empNo', key: 'empNo' },
    { title: 'Employee Name', dataIndex: 'empName', key: 'empName' },
    { title: 'Shift Name', dataIndex: 'shiftName', key: 'shiftName' },
    { title: 'Machine Name', dataIndex: 'machineNo', key: 'machineNo' },
    { 
      title: 'Working Grade', 
      dataIndex: 'workGradeName', 
      key: 'workGradeName', 
      render: (val: string, record: MachineAssignmentData) => val || record.grade || '-' 
    },
    { 
        title: 'Status', 
        key: 'isLogged',
        render: (_: any, record: MachineAssignmentData) => (
          <Tag color="warning">Pending</Tag>
        )
    },
    {
      title: 'Action',
      key: 'action',
      render: (_: any, record: MachineAssignmentData) => (
        <Space size="small">
          {canUpdate && (
            <Button 
              type="text" 
              icon={<FormOutlined style={{ color: '#1890ff', fontSize: '18px' }} />}
              onClick={() => handlePerformanceClick(record)}
            />
          )}
          {canDelete && (
            <Button 
              type="text" 
              danger
              icon={<DeleteOutlined style={{ fontSize: '18px' }} />}
              onClick={() => handleDeleteAssignment(record)}
            />
          )}
        </Space>
      ),
    },
  ];

  const completedColumns = [
    { title: 'Division', dataIndex: 'division', key: 'division' },
    { title: 'Department', dataIndex: 'department', key: 'department' },
    { title: 'Employee ID', dataIndex: 'empNo', key: 'empNo' },
    { title: 'Employee Name', dataIndex: 'empName', key: 'empName' },
    { title: 'Shift Name', dataIndex: 'shiftName', key: 'shiftName' },
    { title: 'Machine Name', dataIndex: 'machineNo', key: 'machineNo' },
    { 
      title: 'Working Grade', 
      dataIndex: 'workGradeName', 
      key: 'workGradeName', 
      render: (val: string, record: MachineAssignmentData) => val || record.grade || '-' 
    },
    { title: 'Work Hours', dataIndex: 'workHours', key: 'workHours' },
    { title: 'Efficiency', dataIndex: 'efficiencyText', key: 'efficiencyText' },
    { title: 'Remarks', dataIndex: 'remarks', key: 'remarks', width: 220, ellipsis: true, render: (val: string) => val || '-' },
    { 
        title: 'Performance', 
        key: 'performance',
        render: (_: any, record: MachineAssignmentData) => (
          <Tag color="success">
            {record.performance}
          </Tag>
        )
    },
    {
      title: 'Action',
      key: 'action',
      render: (_: any, record: MachineAssignmentData) => (
        <Space size="small">
          {canDelete && (
            <Button 
              type="text" 
              danger
              icon={<DeleteOutlined style={{ fontSize: '18px' }} />}
              onClick={() => handleDeletePerformance(record)}
            />
          )}
        </Space>
      ),
    },
  ];

  return (
    <div className="machine-assignment-container">
      <Row className="header-row">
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
                  <Title level={3} style={{ margin: 0 }}>
                    Work Management
                  </Title>
                  <Breadcrumb
                    style={{ marginTop: 4 }}
                    items={[
                      { title: <a onClick={() => navigate("/")}><HomeOutlined /></a> },
                      { title: "Work Management" },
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
                  <Title level={2} style={{ margin: 0 }}>
                    Work Management
                  </Title>
                  <Breadcrumb
                    className="breadcrumb-nav"
                    items={[
                      { title: <a onClick={() => navigate("/")}><HomeOutlined /></a> },
                      { title: "Work Management" },
                    ]}
                  />
                </div>
              </Flex>
            </Flex>
          )}
        </Col>
      </Row>

      {canViewTask && (
        <Radio.Group
          style={{ marginBottom: 16 }}
          buttonStyle="solid"
          value={workMode}
          onChange={(e) => {
            const mode = e.target.value as 'machine' | 'task';
            setWorkMode(mode);
            setApplyTick(t => t + 1);
            if (mode === 'machine') {
              // Task teams change who is free for machine work, so reload the machine lists.
              fetchUnassigned(allotmentPagination.current, allotmentPagination.pageSize);
              fetchPendingPerformance(performancePagination.current, performancePagination.pageSize);
              fetchCompletedAssignments(completedPagination.current, completedPagination.pageSize);
            }
          }}
        >
          <Radio.Button value="machine">
            <MachineIcon /> Machine Work
          </Radio.Button>
          <Radio.Button value="task">
            <LabourerIcon /> Task Work
          </Radio.Button>
        </Radio.Group>
      )}

      {/* Metrics Section */}
      {workMode === 'machine' && (
      <Row gutter={[16, 16]} className="metrics-section">
        <Col xs={24} sm={12} md={4}>
          <Card variant="borderless" className="metric-card-total">
            <Statistic 
              title={<span className="metric-title-total">Total Employees</span>} 
              value={totalCompanyEmployees} 
              prefix={<UserOutlined />} 
              valueStyle={{ color: '#1d39c4', fontWeight: 600 }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={5}>
          <Card variant="borderless" className="metric-card-total" style={{ background: 'linear-gradient(135deg, #e6f4ff 0%, #bae0ff 100%)' }}>
            <Statistic 
              title={<span className="metric-title-total">Punched In</span>} 
              value={filteredUnassigned.length + pendingPerformance.length + completedPerformance.length + taskStats.persons} 
              prefix={<CheckOutlined />} 
              valueStyle={{ color: '#0958d9', fontWeight: 600 }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={5}>
          <Card variant="borderless" className="metric-card-unassigned">
            <Statistic 
              title={<span className="metric-title-unassigned">Unassigned</span>} 
              value={filteredUnassigned.length} 
              prefix={<ExclamationCircleOutlined />} 
              valueStyle={{ color: '#d4380d', fontWeight: 600 }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={5}>
          <Card variant="borderless" className="metric-card-assigned">
            <Statistic 
              title={<span className="metric-title-assigned">Pending Performance</span>} 
              value={pendingPerformance.length} 
              prefix={<ExclamationCircleOutlined style={{ color: '#faad14' }} />} 
              valueStyle={{ color: '#d48806', fontWeight: 600 }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={5}>
          <Card variant="borderless" className="metric-card-assigned" style={{ background: 'linear-gradient(135deg, #f6ffed 0%, #d9f7be 100%)' }}>
            <Statistic 
              title={<span className="metric-title-assigned">Shift Completed</span>} 
              value={completedPerformance.length} 
              prefix={<CheckCircleOutlined />} 
              valueStyle={{ color: '#389e0d', fontWeight: 600 }}
            />
          </Card>
        </Col>
      </Row>
      )}

      {workMode === 'task' && (
      <Row gutter={[16, 16]} className="metrics-section">
        <Col xs={24} sm={12} md={6}>
          <Card variant="borderless" className="metric-card-total">
            <Statistic
              title={<span className="metric-title-total">Total Employees</span>}
              value={totalCompanyEmployees}
              prefix={<UserOutlined />}
              valueStyle={{ color: '#1d39c4', fontWeight: 600 }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card variant="borderless" className="metric-card-total" style={{ background: 'linear-gradient(135deg, #e6f4ff 0%, #bae0ff 100%)' }}>
            <Statistic
              title={<span className="metric-title-total">Punched In</span>}
              value={filteredUnassigned.length + pendingPerformance.length + completedPerformance.length + taskStats.persons}
              prefix={<CheckOutlined />}
              valueStyle={{ color: '#0958d9', fontWeight: 600 }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={4}>
          <Card variant="borderless" className="metric-card-unassigned">
            <Statistic
              title={<span className="metric-title-unassigned">Unassigned</span>}
              value={taskStats.available}
              prefix={<ExclamationCircleOutlined />}
              valueStyle={{ color: '#d4380d', fontWeight: 600 }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={4}>
          <Card variant="borderless" className="metric-card-assigned">
            <Statistic
              title={<span className="metric-title-assigned">Task In Progress</span>}
              value={taskStats.started}
              prefix={<TeamOutlined style={{ color: '#faad14' }} />}
              valueStyle={{ color: '#d48806', fontWeight: 600 }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={4}>
          <Card variant="borderless" className="metric-card-assigned" style={{ background: 'linear-gradient(135deg, #f6ffed 0%, #d9f7be 100%)' }}>
            <Statistic
              title={<span className="metric-title-assigned">Task Completed</span>}
              value={taskStats.completed}
              prefix={<CheckCircleOutlined />}
              valueStyle={{ color: '#389e0d', fontWeight: 600 }}
            />
          </Card>
        </Col>
      </Row>
      )}

      {/* Search bar section */}
      <Card variant="borderless" className="filter-card">
        <div className="filter-container">
          
          <div className="filter-item-200">
            <div className="filter-label">Date</div>
            <DatePicker 
              style={{ width: '100%' }} 
              value={selectedDate}
              onChange={(date) => {
                if (date) setSelectedDate(date);
              }}
              allowClear={false}
            />
          </div>

          <div className="filter-item-200">
            <div className="filter-label">Branch</div>
            <Select
              placeholder="Select Branch"
              className="w-100"
              allowClear
              showSearch
              optionFilterProp="label"
              value={selectedBranch}
              onChange={(val) => setSelectedBranch(val ?? null)}
              options={branches.map(b => ({ label: b.name, value: b.id }))}
            />
          </div>

          <div className="filter-item-200">
            <div className="filter-label">Department</div>
            <Select
              placeholder="Select Department"
              className="w-100"
              allowClear
              showSearch
              optionFilterProp="label"
              value={selectedDept}
              onChange={(val) => setSelectedDept(val ?? null)}
              options={deptList.map(d => ({ label: d.name, value: d.id }))}
            />
          </div>

          <div className="filter-item-200">
            <div className="filter-label">Division</div>
            <Select
              placeholder="Select Division"
              className="w-100"
              allowClear
              showSearch
              optionFilterProp="label"
              value={selectedDiv}
              onChange={(val) => setSelectedDiv(val ?? null)}
              options={divList.map(d => ({ label: d.name, value: d.id }))}
            />
          </div>

          <div className="filter-item-200">
            <div className="filter-label">Shift</div>
            <Select
              placeholder="Select Shift"
              className="w-100"
              allowClear
              showSearch
              optionFilterProp="label"
              value={selectedShift}
              onChange={(val) => setSelectedShift(val ?? null)}
              options={shifts.map(s => ({ label: s.name, value: s.id }))}
            />
          </div>

          <div className="filter-item-flex">
            <div className="filter-label">Search</div>
            <Input
              placeholder="Search by Emp No or Name..."
              prefix={<SearchOutlined style={{ color: '#bfbfbf' }} />}
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              allowClear
              className="w-100 h-32"
            />
          </div>

          <div className="filter-item-160">
            <div className="filter-label">Status</div>
            <Select
              placeholder="Select Status"
              className="w-100"
              allowClear
              value={selectedStatus}
              onChange={(val) => setSelectedStatus(val ?? null)}
              options={[
                { label: "Active", value: "ACTIVE" },
                { label: "Inactive", value: "INACTIVE" }
              ]}
            />
          </div>

          <div className="filter-actions">
            <Button 
              type="primary" 
              icon={<SearchOutlined />} 
              className="h-32"
              onClick={() => {
                // Snapshot all UI filter values into applied state
                setAppliedDate(selectedDate);
                setAppliedBranch(selectedBranch);
                setAppliedDept(selectedDept);
                setAppliedDiv(selectedDiv);
                setAppliedShift(selectedShift);
                setAppliedSearchText(searchText);
                setAppliedStatus(selectedStatus);
                setApplyTick(t => t + 1);

                setAllotmentPagination(prev => ({ ...prev, current: 1 }));
                setPerformancePagination(prev => ({ ...prev, current: 1 }));
                setCompletedPagination(prev => ({ ...prev, current: 1 }));

                fetchUnassigned(1, allotmentPagination.pageSize, selectedDate, selectedBranch, selectedDept, selectedShift);
                fetchPendingPerformance(1, performancePagination.pageSize, selectedDate, selectedBranch, selectedDept, selectedShift);
                fetchCompletedAssignments(1, completedPagination.pageSize, selectedDate, selectedBranch, selectedDept, selectedShift);
              }}
            >
              Apply
            </Button>
            <Button 
              icon={<ReloadOutlined />} 
              className="h-32"
              onClick={() => {
                const today = dayjs();
                // Clear both UI and applied filter states
                setSelectedDate(today);
                setSelectedBranch(null);
                setSelectedDept(null);
                setSelectedDiv(null);
                setSelectedShift(null);
                setSearchText("");
                setSelectedStatus(null);

                setAppliedDate(today);
                setAppliedBranch(null);
                setAppliedDept(null);
                setAppliedDiv(null);
                setAppliedShift(null);
                setAppliedSearchText("");
                setAppliedStatus(null);
                setApplyTick(t => t + 1);

                setAllotmentPagination(prev => ({ ...prev, current: 1 }));
                setPerformancePagination(prev => ({ ...prev, current: 1 }));
                setCompletedPagination(prev => ({ ...prev, current: 1 }));

                fetchUnassigned(1, allotmentPagination.pageSize, today, null, null, null);
                fetchPendingPerformance(1, performancePagination.pageSize, today, null, null, null);
                fetchCompletedAssignments(1, completedPagination.pageSize, today, null, null, null);
              }}
            >
              Reset
            </Button>
          </div>
        </div>
      </Card>

      {canViewTask && (
        <div style={{ display: workMode === 'task' ? 'block' : 'none' }}>
        <TaskWorkPanel
          date={appliedDate}
          branchId={appliedBranch}
          divisionId={appliedDiv}
          departmentId={appliedDept}
          searchText={appliedSearchText}
          refreshKey={applyTick}
          onStats={setTaskStats}
        />
        </div>
      )}

      {workMode === 'machine' && (
      <Card variant="borderless" className="tabs-card">
        <Tabs 
          activeKey={activeTab} 
          onChange={(key) => {
            setActiveTab(key);
            if (key === 'allotment') {
              fetchUnassigned(allotmentPagination.current, allotmentPagination.pageSize);
            } else if (key === 'performance') {
              fetchPendingPerformance(performancePagination.current, performancePagination.pageSize);
            } else if (key === 'completed') {
              fetchCompletedAssignments(completedPagination.current, completedPagination.pageSize);
            }
          }}
          items={[
            {
              key: 'allotment',
              label: `Machine Assign (Shift Starting)`,
              children: (
                <Table
                  rowKey="empNo"
                  columns={allotmentColumns}
                  dataSource={filteredUnassigned}
                  loading={allotmentLoading}
                  pagination={{
                    current: allotmentPagination.current,
                    pageSize: allotmentPagination.pageSize,
                    total: filteredUnassigned.length,
                    showSizeChanger: true,
                    pageSizeOptions: ['10', '20', '50', '100'],
                    showTotal: (total, range) => `${range[0]}-${range[1]} of ${total} employees`,
                    onChange: (page, pageSize) => {
                      // Paging is done on the client over the list already loaded; refetching here
                      // re-ran the whole server query on every page click.
                      setAllotmentPagination(prev => ({ ...prev, current: page, pageSize }));
                    },
                    onShowSizeChange: (_current, size) => {
                      setAllotmentPagination(prev => ({ ...prev, current: 1, pageSize: size }));
                    },
                  }}
                  scroll={{ x: 'max-content' }}
                />
              )
            },
            {
              key: 'performance',
              label: `Work Performance (Shift Ending)`,
              children: (
                <Table
                  rowKey="empNo"
                  columns={performanceColumns}
                  dataSource={pendingPerformance}
                  loading={performanceLoading}
                  pagination={{
                    current: performancePagination.current,
                    pageSize: performancePagination.pageSize,
                    total: pendingPerformance.length,
                    showSizeChanger: true,
                    pageSizeOptions: ['10', '20', '50', '100'],
                    showTotal: (total, range) => `${range[0]}-${range[1]} of ${total} assignments`,
                    onChange: (page, pageSize) => {
                      // Paging is done on the client over the list already loaded; refetching here
                      // re-ran the whole server query on every page click.
                      setPerformancePagination(prev => ({ ...prev, current: page, pageSize }));
                    },
                    onShowSizeChange: (_current, size) => {
                      setPerformancePagination(prev => ({ ...prev, current: 1, pageSize: size }));
                    },
                  }}
                  scroll={{ x: 'max-content' }}
                />
              )
            },
            {
              key: 'completed',
              label: `Shift Complete`,
              children: (
                <Table
                  rowKey="empNo"
                  columns={completedColumns}
                  dataSource={completedPerformance}
                  loading={completedLoading}
                  pagination={{
                    current: completedPagination.current,
                    pageSize: completedPagination.pageSize,
                    total: completedPerformance.length,
                    showSizeChanger: true,
                    pageSizeOptions: ['10', '20', '50', '100'],
                    showTotal: (total, range) => `${range[0]}-${range[1]} of ${total} records`,
                    onChange: (page, pageSize) => {
                      // Paging is done on the client over the list already loaded; refetching here
                      // re-ran the whole server query on every page click.
                      setCompletedPagination(prev => ({ ...prev, current: page, pageSize }));
                    },
                    onShowSizeChange: (_current, size) => {
                      setCompletedPagination(prev => ({ ...prev, current: 1, pageSize: size }));
                    },
                  }}
                  scroll={{ x: 'max-content' }}
                />
              )
            }
          ]}
        />
      </Card>
      )}


      {/* Performance Modal */}
      <Modal
        title={`Log Performance for ${selectedEmp?.empName}`}
        open={isPerformanceModalOpen}
        onCancel={() => setIsPerformanceModalOpen(false)}
        onOk={handleSavePerformance}
        destroyOnHidden
      >
        <div style={{ marginBottom: 16 }}>
          <p><strong>Machine:</strong> {selectedEmp?.machineNo || '-'}</p>
          <p><strong>Working Grade:</strong> {selectedEmp?.workGradeName || selectedEmp?.grade || '-'}</p>
          <p><strong>Efficiency:</strong> {selectedEmp?.displayEfficiency || '-'}</p>
          <p><strong>Work Capacity:</strong> {selectedEmp?.displayWorkCapacity || '-'}</p>
          <p><strong>Job Description:</strong> {selectedEmp?.displayJobDesc || '-'}</p>
        </div>
        <Form form={performanceForm} layout="vertical">
            <Form.Item name="efficiencyText" label="Efficiency (Text)" rules={[{ required: true }]}>
                <Input placeholder="Enter Efficiency" />
            </Form.Item>
            <Form.Item name="workHours" label="Work Hours" rules={[{ required: true }]}
                extra="Hours worked, for example 8.5. Time beyond the shift is sent for approval as extra.">
                <InputNumber min={0.25} max={23.75} step={0.25} precision={2} style={{ width: "100%" }} />
            </Form.Item>
            <Form.Item name="performance" label="Performance Metrics" rules={[{ required: true }]}>
                <Select placeholder="Select Performance">
                    <Option value="Bad">Bad</Option>
                    <Option value="Good">Good</Option>
                    <Option value="Better">Better</Option>
                </Select>
            </Form.Item>
            <Form.Item name="remarks" label="Remarks" rules={[{ max: 500, message: 'Remarks must be at most 500 characters' }]}>
                <Input.TextArea placeholder="Enter remarks (optional)" rows={3} maxLength={500} showCount />
            </Form.Item>
        </Form>
      </Modal>

      {/* Assign Modal */}
      <Modal
        title={`Assign Machine for ${selectedEmp?.empName}`}
        open={isAssignModalOpen}
        onCancel={() => setIsAssignModalOpen(false)}
        onOk={handleSaveAssign}
        destroyOnHidden
      >
        <div style={{ marginBottom: 16 }}>
          <p><strong>Primary Grade:</strong> {selectedEmp?.grade || '-'}</p>
          <p><strong>Efficiency:</strong> {selectedEmp?.displayEfficiency || '-'}</p>
        </div>
        <Form form={assignForm} layout="vertical">
            <Form.Item name="workGradeId" label="Working Grade" rules={[{ required: true, message: 'Please select a working grade' }]}>
                <Select
                    placeholder="Select Working Grade"
                    showSearch
                    optionFilterProp="label"
                    onChange={() => assignForm.setFieldValue('machineIds', [])}
                >
                    {selectedEmp?.availableGrades?.map(g => <Option key={g.id} value={g.id} label={g.grade}>{g.grade}</Option>)}
                </Select>
            </Form.Item>
            {/* Read-only: these follow from the selected working grade. */}
            <div style={{ marginBottom: 16 }}>
              <p><strong>Division:</strong> {selectedAssignGrade?.divisionName || '-'}</p>
              <p><strong>Department:</strong> {selectedAssignGrade?.departmentName || '-'}</p>
              <p><strong>Work Capacity:</strong> {joinNames(selectedAssignGrade?.workCapacityNames)}</p>
              <p><strong>Job Description:</strong> {joinNames(selectedAssignGrade?.jobDetailNames)}</p>
            </div>
            <Form.Item name="machineIds" label="Machine(s)" rules={[{ required: true, message: 'Please select at least one machine' }]}>
                <Select
                    placeholder={selectedAssignGrade ? 'Select Machine' : 'Select a working grade first'}
                    mode="multiple"
                    showSearch
                    optionFilterProp="label"
                    disabled={!selectedAssignGrade}
                    loading={machinesLoading}
                    notFoundContent={noMachinesMessage}
                >
                    {filteredModalMachines.map(m => <Option key={m.machineId} value={m.machineId} label={m.machineName}>{m.machineName}</Option>)}
                </Select>
            </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default MachineAssignment;

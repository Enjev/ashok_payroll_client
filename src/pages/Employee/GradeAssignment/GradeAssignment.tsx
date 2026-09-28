import React, { useEffect, useState, useMemo } from 'react';
import { Button, Card, Col, Flex, Input, Row, Table, Tag, Typography, Modal, Form, Select, DatePicker, Breadcrumb, Tabs, Statistic, Grid, AutoComplete } from 'antd';
import { SearchOutlined, ReloadOutlined, PlusOutlined, EditOutlined, DeleteOutlined, FileTextOutlined, HomeOutlined, ArrowLeftOutlined, UserOutlined, CheckCircleOutlined, ExclamationCircleOutlined, CheckOutlined, CloseOutlined } from '@ant-design/icons';
import { superAdmin } from '../../../services/api.services';
import dayjs from 'dayjs';
import { useNavigate } from "react-router-dom";
import toastService from '../../../utils/toastService';
import './GradeAssignment.css';
import { usePermissions } from '../../../hooks/usePermission';

const { Title } = Typography;
const { useBreakpoint } = Grid;

interface GradeAssignmentData {
  id: number;
  empNo: string;
  empName: string;
  workGradeId: number;
  gradeName: string;
  effectiveDate: string;
  status: string;
  skill?: string;
  additionalWorkGradeIds?: number[];
  additionalGradeNames?: string[];
  incrementSalary?: number;
  totalSalary?: number;
}

const GradeAssignment: React.FC = () => {
  const navigate = useNavigate();
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  const { hasPermission } = usePermissions();
  const [assignments, setAssignments] = useState<GradeAssignmentData[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [pagination, setPagination] = useState({ current: 1, pageSize: 10, total: 0 });
  const [unassignedEmployees, setUnassignedEmployees] = useState<any[]>([]);
  const [unassignedPagination, setUnassignedPagination] = useState({ current: 1, pageSize: 10, total: 0 });
  
  const [pendingAssignments, setPendingAssignments] = useState<GradeAssignmentData[]>([]);
  const [pendingPagination, setPendingPagination] = useState({ current: 1, pageSize: 10, total: 0 });
  const [selectedPendingRowKeys, setSelectedPendingRowKeys] = useState<React.Key[]>([]);

  const [totalCount, setTotalCount] = useState(0);
  const [assignedCount, setAssignedCount] = useState(0);
  const [pendingCount, setPendingCount] = useState(0);
  const [activeTab, setActiveTab] = useState("assigned");
  const [workerCategoryId, setWorkerCategoryId] = useState<number | null>(null);
  const [unassignedWorkersCount, setUnassignedWorkersCount] = useState<number | null>(null);

  // Dialog state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editData, setEditData] = useState<GradeAssignmentData | null>(null);
  const [modalMode, setModalMode] = useState<'assign' | 'edit' | 'approve'>('assign');
  const [form] = Form.useForm();
  const [selectedBranch, setSelectedBranch] = useState<number | null>(null);
  const [selectedGrade, setSelectedGrade] = useState<number | null>(null);
  const [selectedDept, setSelectedDept] = useState<number | null>(null);
  const [selectedDiv, setSelectedDiv] = useState<number | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
  const [selectedGender, setSelectedGender] = useState<string | null>(null);
  const [selectedAccommodation, setSelectedAccommodation] = useState<number | null>(null);
  const [selectedStatus, setSelectedStatus] = useState<string | null>(null);

  // Lookups
  const [categories, setCategories] = useState<any[]>([]);
  const [genders, setGenders] = useState<{ id: any; name: string }[]>([]);
  const [accommodations, setAccommodations] = useState<{ id: any; name: string }[]>([]);
  const [empOptions, setEmpOptions] = useState<{ value: string; label: string }[]>([]);

  const handleEmpSearch = async (val: string) => {
    setSearchText(val);
    if (!val || val.trim().length < 2) {
      setEmpOptions([]);
      return;
    }
    try {
      const res = await superAdmin.searchEmployeesQuickDebounced(
        val.trim(),
        selectedDept,
        null,
        selectedBranch
      );
      const raw = res?.data || (Array.isArray(res) ? res : []);
      if (Array.isArray(raw)) {
        setEmpOptions(
          raw.map((e: any) => ({
            value: e.empNo || e.employeeNo || String(e.id),
            label: `${e.empNo || e.employeeNo || e.id} - ${e.empName || e.name || ""}`.trim(),
          }))
        );
      }
    } catch {
      setEmpOptions([]);
    }
  };

  // Lookups
  const [employees, setEmployees] = useState<any[]>([]);
  const [workGrades, setWorkGrades] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [divisions, setDivisions] = useState<any[]>([]);
  const [loadingLookups, setLoadingLookups] = useState(false);
  const [loadingDropdownEmployees, setLoadingDropdownEmployees] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const selectedEmpNos = Form.useWatch('empNo', form);
  const selectedGrades = Form.useWatch('workGradeId', form);
  const selectedSkill = Form.useWatch('skill', form);
  const incrementSalary = Form.useWatch('incrementSalary', form);

  const isMultipleGrades = Array.isArray(selectedGrades) && selectedGrades.length > 1;
  const hasAdditionalGrades = Array.isArray(selectedGrades) && selectedGrades.length >= 2;
  const canHaveMultipleGrades = selectedSkill === 'Multiskill';

  const calculateTotalSalary = () => {
    if (!hasAdditionalGrades || !selectedSkill || selectedSkill !== 'Multiskill') return 0;
    const firstGradeId = selectedGrades[0];
    const firstGrade = workGrades.find(g => g.workGradeId === firstGradeId);
    if (!firstGrade) return 0;
    const base = firstGrade.salary || 0;
    const inc = parseFloat(incrementSalary) || 0;
    return base + inc;
  };

  const fetchAssignments = async (
    status: string,
    page = 1,
    size = status === 'ACTIVE' ? pagination.pageSize : pendingPagination.pageSize,
    search = searchText,
    filtersOverride?: { branchId?: number | null; departmentId?: number | null; divisionId?: number | null; workGradeId?: number | null; categoryId?: number | null; gender?: string | null; accommodationId?: number | null }
  ) => {
    setLoading(true);
    try {
      const branchId = filtersOverride && 'branchId' in filtersOverride ? filtersOverride.branchId : selectedBranch;
      const departmentId = filtersOverride && 'departmentId' in filtersOverride ? filtersOverride.departmentId : selectedDept;
      const divisionId = filtersOverride && 'divisionId' in filtersOverride ? filtersOverride.divisionId : selectedDiv;
      const workGradeId = filtersOverride && 'workGradeId' in filtersOverride ? filtersOverride.workGradeId : selectedGrade;
      const categoryId = filtersOverride && 'categoryId' in filtersOverride ? filtersOverride.categoryId : selectedCategory;
      const gender = filtersOverride && 'gender' in filtersOverride ? filtersOverride.gender : selectedGender;
      const accommodationId = filtersOverride && 'accommodationId' in filtersOverride ? filtersOverride.accommodationId : selectedAccommodation;

      const filters: any = {};
      if (branchId) filters.branchId = branchId;
      if (departmentId) filters.departmentId = departmentId;
      if (divisionId) filters.divisionId = divisionId;
      if (workGradeId) filters.workGradeId = workGradeId;
      if (categoryId) filters.salaryCategoryId = categoryId;
      if (gender) filters.gender = gender;
      if (accommodationId) filters.accommodationId = accommodationId;

      const response = await superAdmin.searchGradeAssignments(search, status, page - 1, size, filters);
      if (response && response.data && response.data.content) {
        if (status === 'ACTIVE') {
          setAssignments(response.data.content);
          setPagination({
            current: (response.data.page ?? 0) + 1,
            pageSize: response.data.size ?? size,
            total: response.data.totalElements ?? 0,
          });
        } else {
          setPendingAssignments(response.data.content);
          setPendingPagination({
            current: (response.data.page ?? 0) + 1,
            pageSize: response.data.size ?? size,
            total: response.data.totalElements ?? 0,
          });
        }
      } else {
        if (status === 'ACTIVE') {
          setAssignments([]);
          setPagination({ current: 1, pageSize: 10, total: 0 });
        } else {
          setPendingAssignments([]);
          setPendingPagination({ current: 1, pageSize: 10, total: 0 });
        }
      }
    } catch (error) {
      console.error('Failed to fetch grade assignments:', error);
      toastService.error('Failed to load grade assignments');
      if (status === 'ACTIVE') setAssignments([]);
      else setPendingAssignments([]);
    } finally {
      setLoading(false);
    }
  };

  const extractApiData = (res: any) => {
    if (!res) return [];
    if (Array.isArray(res)) return res;
    if (res.data !== undefined && Array.isArray(res.data)) return res.data;
    if (res.data !== undefined && res.data.content !== undefined && Array.isArray(res.data.content)) return res.data.content;
    return res;
  };

  const getWorkerCategoryId = async (): Promise<number> => {
    if (workerCategoryId) return workerCategoryId;
    try {
      const catRes = await superAdmin.getAllCategories();
      const rawCats = extractApiData(catRes);
      const workerCat = rawCats.find((c: any) => 
        (c.categoryName || c.name || "").trim().toLowerCase() === "worker"
      );
      const resolvedId = workerCat?.id ?? workerCat?.lookupId ?? 2;
      setWorkerCategoryId(resolvedId);
      return resolvedId;
    } catch {
      return 2;
    }
  };

  const fetchUnassignedEmployees = async (
    page = 1,
    size = unassignedPagination.pageSize,
    search = searchText,
    filtersOverride?: { branchId?: number | null; departmentId?: number | null; divisionId?: number | null }
  ) => {
    setLoading(true);
    try {
      const branchId = filtersOverride && 'branchId' in filtersOverride ? filtersOverride.branchId : selectedBranch;
      const departmentId = filtersOverride && 'departmentId' in filtersOverride ? filtersOverride.departmentId : selectedDept;
      const divisionId = filtersOverride && 'divisionId' in filtersOverride ? filtersOverride.divisionId : selectedDiv;

      const catId = await getWorkerCategoryId();

      const queryParams: any = { 
        search: { searchTerm: search }, 
        gridProperties: { pageNumber: page, pageSize: size }, 
        unassignedGradeOnly: true,
        categoryId: catId,
      };
      if (branchId) queryParams.branchId = branchId;
      if (departmentId) queryParams.departmentId = departmentId;
      if (divisionId) queryParams.divisionId = divisionId;
      if (selectedStatus) queryParams.status = selectedStatus;

      const response = await superAdmin.getAllEmployees(queryParams);
      const resData = response?.data || response;
      if (resData && resData.content) {
        setUnassignedEmployees(resData.content);
        setUnassignedPagination({
          current: (resData.page ?? 0) + 1,
          pageSize: resData.size ?? size,
          total: resData.totalElements ?? 0,
        });
        setUnassignedWorkersCount(resData.totalElements ?? 0);
      } else {
        setUnassignedEmployees([]);
        setUnassignedPagination({ current: 1, pageSize: 10, total: 0 });
      }
    } catch (error) {
      console.error('Failed to fetch unassigned employees:', error);
      toastService.error('Failed to load unassigned employees');
      setUnassignedEmployees([]);
    } finally {
      setLoading(false);
    }
  };

  const fetchLookups = async () => {
    setLoadingLookups(true);
    try {
      const resolvedWorkerCatId = await getWorkerCategoryId();

      const [empRes, gradeRes, branchRes, deptRes, divRes, assignmentsRes, pendingRes, catRes, genderRes, accomRes] = await Promise.allSettled([
        superAdmin.getAllEmployees({ gridProperties: { pageNumber: 1, pageSize: 1 }, categoryId: resolvedWorkerCatId }), // Total Worker Employees count
        superAdmin.searchWorkGrade("", 0, 1000),
        superAdmin.getActiveBranches(),
        superAdmin.getCommonLookups("DEPT"),
        superAdmin.getDivisions(),
        superAdmin.searchGradeAssignments("", "ACTIVE", 0, 1),
        superAdmin.searchGradeAssignments("", "PENDING_APPROVAL", 0, 1),
        superAdmin.getAllCategories(),
        superAdmin.getCommonLookups("GENDER"),
        superAdmin.getCommonLookups("ACCOMMODATION"),
      ]);

      if (empRes.status === "fulfilled" && empRes.value) {
        const total = empRes.value.totalElements ?? empRes.value.data?.totalElements ?? 0;
        setTotalCount(total);
      }

      if (gradeRes.status === "fulfilled") {
        setWorkGrades(extractApiData(gradeRes.value));
      }

      if (branchRes.status === "fulfilled") {
         setBranches(extractApiData(branchRes.value).map((b: any) => ({ id: b.branchId || b.id, name: b.branchName || b.name })));
      }
      if (deptRes.status === "fulfilled") {
         setDepartments(extractApiData(deptRes.value).map((d: any) => ({ id: d.lookupId || d.id, name: d.lookupValue || d.name })));
      }
      if (divRes.status === "fulfilled") {
         setDivisions(extractApiData(divRes.value).map((d: any) => ({ id: d.lookupId || d.id, name: d.lookupValue || d.name })));
      }
      if (assignmentsRes.status === "fulfilled" && assignmentsRes.value?.data) {
         setAssignedCount(assignmentsRes.value.data.totalElements || 0);
      }
      if (pendingRes.status === "fulfilled" && pendingRes.value?.data) {
         setPendingCount(pendingRes.value.data.totalElements || 0);
      }
      if (catRes.status === "fulfilled") {
        const rawCats = extractApiData(catRes.value);
        setCategories(rawCats.map((c: any) => ({ id: c.id, name: c.categoryName || c.name })));
      }
      if (genderRes.status === "fulfilled") {
        const rawGenders = extractApiData(genderRes.value);
        const mapped = Array.isArray(rawGenders) ? rawGenders.map((g: any) => ({
          id: g.lookupValue || g.id || g.name,
          name: g.lookupValue || g.name
        })).filter((g: any) => g.name) : [];
        setGenders(mapped.length > 0 ? mapped : [
          { id: 'Male', name: 'Male' },
          { id: 'Female', name: 'Female' },
          { id: 'Other', name: 'Other' },
        ]);
      }
      if (accomRes.status === "fulfilled") {
        const rawAccom = extractApiData(accomRes.value);
        setAccommodations(Array.isArray(rawAccom) ? rawAccom.map((a: any) => ({
          id: a.lookupId || a.id,
          name: a.lookupValue || a.name
        })).filter((a: any) => a.id != null && a.name) : []);
      }
    } catch (error) {
      console.error("Failed to load lookups", error);
    } finally {
      setLoadingLookups(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'assigned') {
      fetchAssignments('ACTIVE');
    } else if (activeTab === 'pending') {
      fetchAssignments('PENDING_APPROVAL');
    } else {
      fetchUnassignedEmployees();
    }
    fetchLookups();
  }, [activeTab]);

  const handleGradeChange = (val: number | null) => {
    setSelectedGrade(val ?? null);
    if (val != null) {
      const grade = workGrades.find((g: any) => (g.workGradeId || g.id) === val);
      if (grade) {
        const deptId = grade.departmentId ?? grade.department?.lookupId ?? grade.department?.id;
        const deptName = grade.departmentName ?? grade.department?.lookupValue ?? grade.department?.name;
        const divId = grade.divisionId ?? grade.division?.lookupId ?? grade.division?.id;
        const divName = grade.divisionName ?? grade.division?.lookupValue ?? grade.division?.name;

        if (deptId != null) {
          const numDeptId = Number(deptId);
          if (deptName && !departments.some(d => Number(d.id) === numDeptId)) {
            setDepartments(prev => [...prev, { id: numDeptId, name: deptName }]);
          }
          setSelectedDept(numDeptId);
        } else {
          setSelectedDept(null);
        }

        if (divId != null) {
          const numDivId = Number(divId);
          if (divName && !divisions.some(d => Number(d.id) === numDivId)) {
            setDivisions(prev => [...prev, { id: numDivId, name: divName }]);
          }
          setSelectedDiv(numDivId);
        } else {
          setSelectedDiv(null);
        }
      }
    } else {
      setSelectedDept(null);
      setSelectedDiv(null);
    }
  };

  const departmentOptions = useMemo(() => {
    if (!selectedGrade) return departments;
    const grade = workGrades.find((g: any) => (g.workGradeId || g.id) === selectedGrade);
    const deptId = grade?.departmentId ?? grade?.department?.lookupId ?? grade?.department?.id;
    const deptName = grade?.departmentName ?? grade?.department?.lookupValue ?? grade?.department?.name;
    if (deptId != null) {
      const matching = departments.filter(d => Number(d.id) === Number(deptId));
      if (matching.length > 0) return matching;
      if (deptName) return [{ id: Number(deptId), name: deptName }];
    }
    return departments;
  }, [selectedGrade, workGrades, departments]);

  const divisionOptions = useMemo(() => {
    if (!selectedGrade) return divisions;
    const grade = workGrades.find((g: any) => (g.workGradeId || g.id) === selectedGrade);
    const divId = grade?.divisionId ?? grade?.division?.lookupId ?? grade?.division?.id;
    const divName = grade?.divisionName ?? grade?.division?.lookupValue ?? grade?.division?.name;
    if (divId != null) {
      const matching = divisions.filter(d => Number(d.id) === Number(divId));
      if (matching.length > 0) return matching;
      if (divName) return [{ id: Number(divId), name: divName }];
    }
    return divisions;
  }, [selectedGrade, workGrades, divisions]);

  const handleSearch = () => {
    if (activeTab === 'assigned') fetchAssignments('ACTIVE', 1, pagination.pageSize, searchText);
    else if (activeTab === 'pending') fetchAssignments('PENDING_APPROVAL', 1, pendingPagination.pageSize, searchText);
    else fetchUnassignedEmployees(1, unassignedPagination.pageSize, searchText);
  };

  const handleReset = () => {
    setSearchText("");
    setEmpOptions([]);
    setSelectedBranch(null);
    setSelectedGrade(null);
    setSelectedDept(null);
    setSelectedDiv(null);
    setSelectedCategory(null);
    setSelectedGender(null);
    setSelectedAccommodation(null);
    setSelectedStatus(null);
    const resetFilters = { branchId: null, departmentId: null, divisionId: null, workGradeId: null, categoryId: null, gender: null, accommodationId: null };
    if (activeTab === 'assigned') fetchAssignments('ACTIVE', 1, pagination.pageSize, "", resetFilters);
    else if (activeTab === 'pending') fetchAssignments('PENDING_APPROVAL', 1, pendingPagination.pageSize, "", resetFilters);
    else fetchUnassignedEmployees(1, unassignedPagination.pageSize, "", resetFilters);
  };

  const handleTableChange = (page: number, pageSize: number) => {
    fetchAssignments('ACTIVE', page, pageSize, searchText);
  };

  const handlePendingTableChange = (page: number, pageSize: number) => {
    fetchAssignments('PENDING_APPROVAL', page, pageSize, searchText);
  };

  const handleUnassignedTableChange = (page: number, pageSize: number) => {
    fetchUnassignedEmployees(page, pageSize, searchText);
  };

  const fetchDropdownEmployees = async () => {
    setLoadingDropdownEmployees(true);
    try {
      const catId = await getWorkerCategoryId();
      const res = await superAdmin.getAllEmployees({ gridProperties: { pageNumber: 1, pageSize: 1000 }, categoryId: catId, unassignedGradeOnly: true });
      const content = res?.data?.content ?? res?.content ?? [];
      setEmployees(content);
    } catch (e) {
      console.error(e);
      setEmployees([]);
    } finally {
      setLoadingDropdownEmployees(false);
    }
  };

  const handleAdd = (preselectedEmpNo?: string) => {
    setEditData(null);
    setModalMode('assign');
    form.resetFields();
    form.setFieldsValue({ 
       status: 'ACTIVE', 
       effectiveDate: dayjs(),
       ...(preselectedEmpNo && { empNo: [preselectedEmpNo] })
    });
    fetchDropdownEmployees();
    setIsModalOpen(true);
  };

  const handleEdit = (record: GradeAssignmentData, mode: 'edit' | 'approve' = 'edit') => {
    setEditData(record);
    setModalMode(mode);
    form.setFieldsValue({
      empNo: [record.empNo],
      workGradeId: record.additionalWorkGradeIds && record.additionalWorkGradeIds.length > 0 ? [record.workGradeId, ...record.additionalWorkGradeIds] : [record.workGradeId],
      effectiveDate: dayjs(record.effectiveDate),
      status: record.status,
      skill: record.skill,
      incrementSalary: record.incrementSalary,
    });
    fetchDropdownEmployees();
    setIsModalOpen(true);
  };

  const handleDelete = (id: number) => {
    Modal.confirm({
      title: 'Are you sure you want to delete this assignment?',
      okText: 'Yes',
      okType: 'danger',
      cancelText: 'No',
      onOk: async () => {
        try {
          await superAdmin.deleteGradeAssignment(id);
          toastService.success('Assignment deleted successfully');
          if (activeTab === 'assigned') fetchAssignments('ACTIVE', pagination.current);
          else if (activeTab === 'pending') fetchAssignments('PENDING_APPROVAL', pendingPagination.current);
          else fetchUnassignedEmployees(unassignedPagination.current);
          fetchLookups();
        } catch (error: any) {
          toastService.error(error.message || 'Failed to delete assignment');
        }
      },
    });
  };

  const handleBulkStatusUpdate = (status: 'ACTIVE' | 'REJECTED') => {
    if (selectedPendingRowKeys.length === 0) return;
    Modal.confirm({
      title: `Are you sure you want to ${status === 'ACTIVE' ? 'approve' : 'reject'} the selected assignments?`,
      okText: 'Yes',
      okType: status === 'ACTIVE' ? 'primary' : 'danger',
      cancelText: 'No',
      onOk: async () => {
        try {
          await superAdmin.bulkUpdateGradeAssignmentsStatus(selectedPendingRowKeys as number[], status);
          toastService.success(`Assignments ${status === 'ACTIVE' ? 'approved' : 'rejected'} successfully`);
          setSelectedPendingRowKeys([]);
          fetchAssignments('PENDING_APPROVAL', pendingPagination.current);
          fetchLookups();
        } catch (error: any) {
          toastService.error(error.message || 'Failed to update assignments');
        }
      },
    });
  };

  const handleSingleStatusUpdate = (id: number, status: 'ACTIVE' | 'REJECTED') => {
    Modal.confirm({
      title: `Are you sure you want to ${status === 'ACTIVE' ? 'approve' : 'reject'} this assignment?`,
      okText: 'Yes',
      okType: status === 'ACTIVE' ? 'primary' : 'danger',
      cancelText: 'No',
      onOk: async () => {
        try {
          await superAdmin.bulkUpdateGradeAssignmentsStatus([id], status);
          toastService.success(`Assignment ${status === 'ACTIVE' ? 'approved' : 'rejected'} successfully`);
          fetchAssignments('PENDING_APPROVAL', pendingPagination.current);
          fetchLookups();
        } catch (error: any) {
          toastService.error(error.message || 'Failed to update assignment');
        }
      },
    });
  };

  const handleModalSubmit = async (values: any) => {
    setSubmitting(true);
    try {
      const singleEmpNo = Array.isArray(values.empNo) ? values.empNo[0] : values.empNo;
      const gradeIds = Array.isArray(values.workGradeId) ? values.workGradeId : [values.workGradeId];
      
      const payload = {
        empNo: singleEmpNo,
        workGradeId: gradeIds[0],
        additionalWorkGradeIds: gradeIds.length > 1 ? gradeIds.slice(1) : [],
        incrementSalary: values.incrementSalary,
        effectiveDate: values.effectiveDate.format('YYYY-MM-DD'),
        status: editData && activeTab === 'pending' ? 'ACTIVE' : (editData ? values.status : 'PENDING_APPROVAL'), // Auto-approve if editing in pending tab
        skill: values.skill,
      };

      if (editData && editData.id) {
        await superAdmin.updateGradeAssignment(editData.id, payload);
        toastService.success(activeTab === 'pending' ? 'Assignment edited and approved' : 'Assignment updated successfully');
      } else {
        await superAdmin.createGradeAssignment(payload);
        toastService.success('Assignment submitted for approval');
      }

      setIsModalOpen(false);
      if (activeTab === 'assigned') fetchAssignments('ACTIVE', pagination.current);
      else if (activeTab === 'pending') fetchAssignments('PENDING_APPROVAL', pendingPagination.current);
      else fetchUnassignedEmployees(unassignedPagination.current);
      
      fetchLookups(); // Refresh metrics after save
    } catch (error: any) {
      toastService.error(typeof error === 'string' ? error : 'Failed to save assignment');
    } finally {
      setSubmitting(false);
    }
  };

  const unassignedCount = unassignedWorkersCount !== null ? unassignedWorkersCount : Math.max(0, totalCount - assignedCount);

  const columns = [
    {
      title: 'Employee No',
      dataIndex: 'empNo',
      key: 'empNo',
    },
    {
      title: 'Employee Name',
      dataIndex: 'empName',
      key: 'empName',
    },
    {
      title: 'Skill',
      dataIndex: 'skill',
      key: 'skill',
      render: (text: string) => {
        if (!text) return '-';
        const colorMap: Record<string, string> = {
          'Skilled': 'cyan',
          'Semiskilled': 'orange',
          'Multiskill': 'magenta'
        };
        return <Tag color={colorMap[text] || 'purple'}>{text}</Tag>;
      }
    },
    {
      title: 'Work Grade',
      key: 'gradeName',
      render: (_: any, record: GradeAssignmentData) => {
        const grades = [record.workGradeId, ...(record.additionalWorkGradeIds || [])].filter(Boolean);
        if (grades.length === 0) return '-';
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            {grades.map((gId, i) => {
              const gName = i === 0 ? record.gradeName : (record.additionalGradeNames?.[i - 1] || '');
              return <Tag color="blue" key={gId} style={{ margin: 0, width: 'fit-content', height: '22px', display: 'flex', alignItems: 'center' }}>{gName || 'Unknown'}</Tag>;
            })}
          </div>
        );
      }
    },
    {
      title: 'Capacity',
      key: 'capacity',
      render: (_: any, record: GradeAssignmentData) => {
        const grades = [record.workGradeId, ...(record.additionalWorkGradeIds || [])].filter(Boolean);
        if (grades.length === 0) return '-';
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            {grades.map(gId => {
              const gradeObj = workGrades.find(wg => (wg.workGradeId || wg.id) === gId);
              return <span key={gId} style={{ height: '22px', display: 'flex', alignItems: 'center', fontSize: '13px' }}>{gradeObj?.workCapacityName || 'Standard'}</span>;
            })}
          </div>
        );
      }
    },
    {
      title: 'Efficiency',
      key: 'efficiency',
      render: (_: any, record: GradeAssignmentData) => {
        const grades = [record.workGradeId, ...(record.additionalWorkGradeIds || [])].filter(Boolean);
        if (grades.length === 0) return '-';
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            {grades.map(gId => {
              const gradeObj = workGrades.find(wg => (wg.workGradeId || wg.id) === gId);
              return <span key={gId} style={{ height: '22px', display: 'flex', alignItems: 'center', fontSize: '13px' }}>{gradeObj?.efficiency ? `${gradeObj.efficiency}%` : '90%'}</span>;
            })}
          </div>
        );
      }
    },
    {
      title: 'Total Salary',
      dataIndex: 'totalSalary',
      key: 'totalSalary',
      render: (text: number) => text != null ? `₹${text}` : '-'
    },
    {
      title: 'Effective Date',
      dataIndex: 'effectiveDate',
      key: 'effectiveDate',
      render: (date: string) => dayjs(date).format('DD-MMM-YYYY')
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => (
        <Tag color={status === 'ACTIVE' ? 'success' : 'error'}>{status}</Tag>
      ),
    },
    {
      title: 'Action',
      key: 'action',
      render: (_: any, record: GradeAssignmentData) => (
        <Flex gap="small">
          <Button
            type="text"
            icon={<EditOutlined className="edit-icon" />}
            onClick={() => handleEdit(record)}
          />
          <Button
            type="text"
            icon={<DeleteOutlined className="delete-icon" />}
            onClick={() => handleDelete(record.id)}
          />
        </Flex>
      ),
    },
  ];

  const unassignedColumns = [
    {
      title: 'Employee No',
      dataIndex: 'empNo',
      key: 'empNo',
    },
    {
      title: 'Employee Name',
      key: 'empName',
      render: (_: any, record: any) => record.empName || record.employeeName || ''
    },
    {
      title: 'Gender',
      dataIndex: 'gender',
      key: 'gender',
    },
    {
      title: 'Action',
      key: 'action',
      render: (_: any, record: any) => (
        <Button 
          type="primary" 
          className="assign-grade-table-btn"
          icon={<PlusOutlined />}
          onClick={() => handleAdd(record.empNo)}
        >
          Assign Grade
        </Button>
      ),
    },
  ];

  const pendingColumns = [
    { title: 'Employee No', dataIndex: 'empNo', key: 'empNo' },
    { title: 'Employee Name', dataIndex: 'empName', key: 'empName' },
    {
      title: 'Skill', dataIndex: 'skill', key: 'skill', render: (text: string) => {
        if (!text) return '-';
        const colorMap: Record<string, string> = { 'Skilled': 'cyan', 'Semiskilled': 'orange', 'Multiskill': 'magenta' };
        return <Tag color={colorMap[text] || 'purple'}>{text}</Tag>;
      }
    },
    {
      title: 'Work Grade', key: 'gradeName', render: (_: any, record: GradeAssignmentData) => {
        const grades = [record.workGradeId, ...(record.additionalWorkGradeIds || [])].filter(Boolean);
        if (grades.length === 0) return '-';
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            {grades.map((gId, i) => {
              const gName = i === 0 ? record.gradeName : (record.additionalGradeNames?.[i - 1] || '');
              return <Tag color="blue" key={gId} style={{ margin: 0, width: 'fit-content', height: '22px', display: 'flex', alignItems: 'center' }}>{gName || 'Unknown'}</Tag>;
            })}
          </div>
        );
      }
    },
    {
      title: 'Capacity', key: 'capacity', render: (_: any, record: GradeAssignmentData) => {
        const grades = [record.workGradeId, ...(record.additionalWorkGradeIds || [])].filter(Boolean);
        if (grades.length === 0) return '-';
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            {grades.map(gId => {
              const gradeObj = workGrades.find(wg => (wg.workGradeId || wg.id) === gId);
              return <span key={gId} style={{ height: '22px', display: 'flex', alignItems: 'center', fontSize: '13px' }}>{gradeObj?.workCapacityName || 'Standard'}</span>;
            })}
          </div>
        );
      }
    },
    {
      title: 'Efficiency', key: 'efficiency', render: (_: any, record: GradeAssignmentData) => {
        const grades = [record.workGradeId, ...(record.additionalWorkGradeIds || [])].filter(Boolean);
        if (grades.length === 0) return '-';
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            {grades.map(gId => {
              const gradeObj = workGrades.find(wg => (wg.workGradeId || wg.id) === gId);
              return <span key={gId} style={{ height: '22px', display: 'flex', alignItems: 'center', fontSize: '13px' }}>{gradeObj?.efficiency ? `${gradeObj.efficiency}%` : '90%'}</span>;
            })}
          </div>
        );
      }
    },
    { title: 'Total Salary', dataIndex: 'totalSalary', key: 'totalSalary', render: (text: number) => text != null ? `₹${text}` : '-' },
    { title: 'Effective Date', dataIndex: 'effectiveDate', key: 'effectiveDate', render: (date: string) => dayjs(date).format('DD-MMM-YYYY') },
    {
      title: 'Action',
      key: 'action',
      render: (_: any, record: GradeAssignmentData) => (
        <Flex gap="small">
          <Button 
            type="text" 
            icon={<EditOutlined style={{ color: '#1890ff' }} />} 
            onClick={() => handleEdit(record)} 
            title="Edit & Approve"
          />
          <Button 
            type="text" 
            icon={<CheckOutlined style={{ color: '#52c41a' }} />} 
            onClick={() => handleEdit(record, 'approve')} 
            title="Approve"
          />
          <Button 
            type="text" 
            danger 
            icon={<CloseOutlined />} 
            onClick={() => handleSingleStatusUpdate(record.id, 'REJECTED')} 
            title="Reject"
          />
        </Flex>
      ),
    },
  ];

  return (
    <div className="grade-assignment-container">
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
                    Grade Assignment
                  </Title>
                  <Breadcrumb
                    style={{ marginTop: 4 }}
                    items={[
                      { title: <a onClick={() => navigate("/")}><HomeOutlined /></a> },
                      { title: <a onClick={() => navigate("/employee")}>Employees</a> },
                      { title: "Grade Assignment" },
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
                    Grade Assignment
                  </Title>
                  <Breadcrumb
                    className="breadcrumb-nav"
                    items={[
                      { title: <a onClick={() => navigate("/")}><HomeOutlined /></a> },
                      { title: <a onClick={() => navigate("/employee")}>Employees</a> },
                      { title: "Grade Assignment" },
                    ]}
                  />
                </div>
              </Flex>
            </Flex>
          )}
        </Col>
      </Row>

      {/* Metrics Section */}
      <Row gutter={[16, 16]} className="metrics-section">
        <Col xs={24} sm={8}>
          <Card bordered={false} className="metric-card-total">
            <Statistic 
              title={<span className="metric-title-total">Total Employees (Worker)</span>} 
              value={totalCount} 
              prefix={<UserOutlined />} 
              valueStyle={{ color: '#1d39c4', fontWeight: 600 }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card bordered={false} className="metric-card-assigned">
            <Statistic 
              title={<span className="metric-title-assigned">Assigned Grades</span>} 
              value={assignedCount} 
              prefix={<CheckCircleOutlined />} 
              valueStyle={{ color: '#389e0d', fontWeight: 600 }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card bordered={false} className="metric-card-unassigned">
            <Statistic 
              title={<span className="metric-title-unassigned">Unassigned Grades</span>} 
              value={unassignedCount} 
              prefix={<ExclamationCircleOutlined />} 
              valueStyle={{ color: '#d4380d', fontWeight: 600 }}
            />
          </Card>
        </Col>
      </Row>

      {/* Search bar section */}
      <Card variant="borderless" className="filter-card">
        <div className="filter-container">
          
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
            <div className="filter-label">Division</div>
            <Select
              placeholder="Select Division"
              className="w-100"
              allowClear
              showSearch
              optionFilterProp="label"
              value={selectedDiv}
              onChange={(val) => setSelectedDiv(val ?? null)}
              options={divisionOptions.map(d => ({ label: d.name, value: d.id }))}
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
              options={departmentOptions.map(d => ({ label: d.name, value: d.id }))}
            />
          </div>

          <div className="filter-item-200">
            <div className="filter-label">Grade</div>
            <Select
              placeholder="Select Grade"
              className="w-100"
              allowClear
              showSearch
              optionFilterProp="label"
              value={selectedGrade}
              onChange={handleGradeChange}
              options={workGrades.map((g: any) => ({
                label: g.grade || g.gradeName,
                value: g.workGradeId || g.id,
              }))}
            />
          </div>

          <div className="filter-item-200">
            <div className="filter-label">Salary Category</div>
            <Select
              placeholder="Select Category"
              className="w-100"
              allowClear
              showSearch
              optionFilterProp="label"
              value={selectedCategory}
              onChange={(val) => setSelectedCategory(val ?? null)}
              options={categories.map(c => ({ label: c.name, value: c.id }))}
            />
          </div>

          <div className="filter-item-200" style={{ width: 130 }}>
            <div className="filter-label">Gender</div>
            <Select
              placeholder="Select Gender"
              className="w-100"
              allowClear
              showSearch
              optionFilterProp="label"
              value={selectedGender}
              onChange={(val) => setSelectedGender(val ?? null)}
              options={genders.map(g => ({ label: g.name, value: g.id || g.name }))}
            />
          </div>

          <div className="filter-item-200">
            <div className="filter-label">Accommodation</div>
            <Select
              placeholder="Select Accommodation"
              className="w-100"
              allowClear
              showSearch
              optionFilterProp="label"
              value={selectedAccommodation}
              onChange={(val) => setSelectedAccommodation(val ?? null)}
              options={accommodations.map(a => ({ label: a.name, value: a.id }))}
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

          <div className="filter-item-flex" style={{ minWidth: 200 }}>
            <div className="filter-label">Search Employee</div>
            <AutoComplete
              options={empOptions}
              onSearch={handleEmpSearch}
              onSelect={(val: string) => {
                setSearchText(val);
              }}
              value={searchText}
              onChange={(val: string) => setSearchText(val)}
              style={{ width: "100%" }}
              popupMatchSelectWidth={false}
            >
              <Input
                placeholder="Search by Emp No or Grade..."
                prefix={<SearchOutlined style={{ color: '#bfbfbf' }} />}
                onPressEnter={handleSearch}
                allowClear
                className="w-100 h-32"
              />
            </AutoComplete>
          </div>

          <div className="filter-actions">
            <Button 
              type="primary" 
              icon={<SearchOutlined />} 
              onClick={handleSearch}
              loading={loading}
              className="h-32"
            >
              Apply
            </Button>
            <Button 
              icon={<ReloadOutlined />} 
              onClick={handleReset}
              className="h-32"
            >
              Reset
            </Button>
          </div>
        </div>
      </Card>

      <Card variant="borderless">
        <Tabs 
          activeKey={activeTab} 
          onChange={setActiveTab}
          items={[
            {
              key: 'assigned',
              label: `Assigned Employees (${pagination.total})`,
              children: (
                <Table
                  rowKey="id"
                  columns={columns}
                  dataSource={assignments}
                  loading={loading}
                  pagination={{
                    current: pagination.current,
                    pageSize: pagination.pageSize,
                    total: pagination.total,
                    showSizeChanger: true,
                    onChange: handleTableChange,
                    onShowSizeChange: handleTableChange,
                  }}
                />
              )
            },
            {
              key: 'unassigned',
              label: `Unassigned Employees (${unassignedCount})`,
              children: (
                <Table
                  rowKey="empNo"
                  columns={unassignedColumns}
                  dataSource={unassignedEmployees}
                  loading={loading}
                  pagination={{
                    current: unassignedPagination.current,
                    pageSize: unassignedPagination.pageSize,
                    total: unassignedPagination.total,
                    showSizeChanger: true,
                    onChange: handleUnassignedTableChange,
                    onShowSizeChange: handleUnassignedTableChange,
                  }}
                />
              )
            },
            ...(hasPermission('EMPLOYEE:APPROVE') ? [{
              key: 'pending',
              label: `Pending Approvals (${pendingCount})`,
              children: (
                <div>
                  <Flex gap="small" justify="flex-end" style={{ marginTop: 16, marginBottom: 16 }}>
                    <Button 
                      type="primary" 
                      disabled={selectedPendingRowKeys.length === 0}
                      onClick={() => handleBulkStatusUpdate('ACTIVE')}
                    >
                      Approve
                    </Button>
                    <Button 
                      danger 
                      disabled={selectedPendingRowKeys.length === 0}
                      onClick={() => handleBulkStatusUpdate('REJECTED')}
                    >
                      Reject
                    </Button>
                  </Flex>
                  <Table
                    rowKey="id"
                    rowSelection={{
                      selectedRowKeys: selectedPendingRowKeys,
                      onChange: (newSelectedRowKeys: React.Key[]) => {
                        setSelectedPendingRowKeys(newSelectedRowKeys);
                      }
                    }}
                    columns={pendingColumns}
                    dataSource={pendingAssignments}
                    loading={loading}
                    pagination={{
                      current: pendingPagination.current,
                      pageSize: pendingPagination.pageSize,
                      total: pendingPagination.total,
                      showSizeChanger: true,
                      onChange: handlePendingTableChange,
                      onShowSizeChange: handlePendingTableChange,
                    }}
                  />
                </div>
              )
            }] : [])
          ]}
        />

      <Modal
        title={modalMode === 'approve' ? "Approve Assignment" : (editData ? "Edit Grade Assignment" : "Assign Grade")}
        open={isModalOpen}
        onCancel={() => setIsModalOpen(false)}
        footer={null}
        destroyOnClose
      >
        <Form form={form} layout="vertical" onFinish={handleModalSubmit}>
          <Form.Item
            label="Employee"
            name="empNo"
            rules={[{ required: true, message: 'Please select an employee' }]}
          >
            <Select 
              showSearch
              placeholder="Select Employee" 
              loading={loadingDropdownEmployees}
              disabled={!!editData}
              optionFilterProp="children"
            >
              {employees.map((emp) => (
                <Select.Option key={emp.empNo} value={emp.empNo} label={`${emp.empNo} - ${emp.empName || emp.employeeName || ''}`}>
                  {emp.empNo} - {emp.empName || emp.employeeName || ''}
                </Select.Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item
            label="Skill"
            name="skill"
            rules={[{ required: true, message: 'Please select a skill' }]}
          >
            <Select placeholder="Select Skill">
              <Select.Option value="Trainee">Trainee</Select.Option>
              <Select.Option value="Semiskilled">Semiskilled</Select.Option>
              <Select.Option value="Skilled">Skilled</Select.Option>
              <Select.Option value="Multiskill">Multiskill</Select.Option>
            </Select>
          </Form.Item>

          <Form.Item
            label="Work Grade"
            name="workGradeId"
            rules={[{ required: true, message: 'Please select a grade' }]}
          >
            <Select 
              mode={canHaveMultipleGrades ? "multiple" : undefined}
              maxTagCount={2}
              placeholder="Select Grade(s)" 
              loading={loadingLookups}
            >
              {workGrades.map((grade) => (
                <Select.Option 
                  key={grade.workGradeId} 
                  value={grade.workGradeId}
                >
                  {grade.grade} (Eff: {grade.efficiency}%, Sal: {grade.salary})
                </Select.Option>
              ))}
            </Select>
          </Form.Item>

          {canHaveMultipleGrades && hasAdditionalGrades && (
            <Row gutter={16}>
              <Col span={12}>
                <Form.Item
                  label="Increment Salary"
                  name="incrementSalary"
                  rules={[{ required: true, message: 'Please enter increment salary' }]}
                >
                  <Input type="number" prefix="₹" placeholder="Enter amount" />
                </Form.Item>
              </Col>
              <Col span={12}>
                <Form.Item
                  label="Total Salary (Auto-calculated)"
                >
                  <Input 
                    readOnly 
                    prefix="₹" 
                    value={calculateTotalSalary()}
                    style={{ backgroundColor: '#f5f5f5' }}
                  />
                </Form.Item>
              </Col>
            </Row>
          )}

          <Form.Item
            label="Effective Date"
            name="effectiveDate"
            rules={[{ required: true, message: 'Please select effective date' }]}
          >
            <DatePicker className="w-100" format="DD-MM-YYYY" />
          </Form.Item>

          <Form.Item
            label="Status"
            name="status"
            rules={[{ required: true, message: 'Please select status' }]}
          >
            <Select>
              <Select.Option value="ACTIVE">Active</Select.Option>
              <Select.Option value="INACTIVE">Inactive</Select.Option>
            </Select>
          </Form.Item>

          <Form.Item className="modal-footer">
            <Button onClick={() => setIsModalOpen(false)} className="modal-cancel-btn">
              Cancel
            </Button>
            <Button type="primary" htmlType="submit" loading={submitting}>
              {modalMode === 'approve' ? 'Approve' : (editData ? 'Update' : 'Save')}
            </Button>
          </Form.Item>
        </Form>
      </Modal>
    </Card>
    </div>
  );
};

export default GradeAssignment;

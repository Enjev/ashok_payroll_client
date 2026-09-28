import React, { useState, useEffect, useMemo } from 'react';
import { Table, Button, Input, Tag, Space, Tooltip, Row, Col, Typography, Breadcrumb, Flex, Grid, Card, Select, DatePicker, Modal, Descriptions, Switch, Pagination, Empty, Spin, AutoComplete } from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, HomeOutlined, SearchOutlined, ReloadOutlined, ArrowLeftOutlined, EyeOutlined, UserOutlined, TableOutlined, AppstoreOutlined } from '@ant-design/icons';
import { performanceLogService, superAdmin } from '../../../services/api.services';
import toastService from '../../../utils/toastService';
import AddLogModal from './Dialog/AddLogModal';
import RefreshableImg from '../../../components/RefreshableImg';
import { useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';
import WarningDialog from '../../../components/WarningDialog';
import { usePermissions } from '../../../hooks/usePermission';
import './LogPerformance.css';
import '../../Shift/Shift.css';

const { Title } = Typography;
const { useBreakpoint } = Grid;
const { RangePicker } = DatePicker;

type ViewMode = "daily" | "weekly" | "monthly" | "quarterly" | "custom";

const getDateRange = (
  mode: ViewMode,
  selectedDate: dayjs.Dayjs,
  dateRange: [dayjs.Dayjs | null, dayjs.Dayjs | null]
): { startDate: string; endDate: string } => {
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
        startDate: selectedDate.subtract(2, "month").startOf("month").format(fmt),
        endDate: selectedDate.endOf("month").format(fmt),
      };
    case "custom":
      if (dateRange[0] && dateRange[1]) {
        return { startDate: dateRange[0].format(fmt), endDate: dateRange[1].format(fmt) };
      }
      return { startDate: dayjs().format(fmt), endDate: dayjs().format(fmt) };
    default:
      return { startDate: dayjs().format(fmt), endDate: dayjs().format(fmt) };
  }
};

const LogPerformance: React.FC = () => {
  const navigate = useNavigate();
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  const { hasPermission } = usePermissions();
  const canCreate = hasPermission('EMPLOYEE:CREATE') || hasPermission('EMPLOYEE:UPDATE') || hasPermission('WORKER:APPLY');
  const canUpdate = hasPermission('EMPLOYEE:UPDATE') || hasPermission('WORKER:APPLY');
  const canDelete = hasPermission('EMPLOYEE:DELETE') || hasPermission('WORKER:APPLY');
  const [tableCardMode, setTableCardMode] = useState<"table" | "card">("table");
  const currentViewMode = isMobile ? "card" : tableCardMode;

  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [selectedEmployee, setSelectedEmployee] = useState<string | null>(null);
  const [employeeSearchText, setEmployeeSearchText] = useState('');
  const [employees, setEmployees] = useState<any[]>([]);
  const [loadingEmployees, setLoadingEmployees] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalElements, setTotalElements] = useState(0);

  // Filter States (mirroring AttendanceDecide.tsx)
  const [viewMode, setViewMode] = useState<ViewMode>("monthly");
  const [selectedDate, setSelectedDate] = useState<dayjs.Dayjs>(dayjs());
  const [dateRange, setDateRange] = useState<[dayjs.Dayjs | null, dayjs.Dayjs | null]>([
    dayjs().startOf("month"),
    dayjs().endOf("month"),
  ]);
  const [branches, setBranches] = useState<any[]>([]);
  const [divisions, setDivisions] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [designations, setDesignations] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [genders, setGenders] = useState<{ id: any; name: string }[]>([]);
  const [accommodations, setAccommodations] = useState<{ id: any; name: string }[]>([]);
  const [empOptions, setEmpOptions] = useState<{ value: string; label: string }[]>([]);

  const [selectedBranch, setSelectedBranch] = useState<number | null>(null);
  const [selectedDivision, setSelectedDivision] = useState<number | null>(null);
  const [selectedDepartment, setSelectedDepartment] = useState<number | null>(null);
  const [selectedDesignation, setSelectedDesignation] = useState<number | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
  const [selectedGender, setSelectedGender] = useState<string | null>(null);
  const [selectedAccommodation, setSelectedAccommodation] = useState<number | null>(null);

  const handleEmpSearch = async (val: string) => {
    setSearchText(val);
    if (!val || val.trim().length < 2) {
      setEmpOptions([]);
      return;
    }
    try {
      const res = await superAdmin.searchEmployeesQuickDebounced(
        val.trim(),
        selectedDepartment,
        selectedDesignation,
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

  const [isModalVisible, setIsModalVisible] = useState(false);
  const [editData, setEditData] = useState<any>(null);
  const [isViewModalVisible, setIsViewModalVisible] = useState(false);
  const [viewingLog, setViewingLog] = useState<any>(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [logToDelete, setLogToDelete] = useState<number | null>(null);

  // Fetch lookups (branches, divisions, depts, desigs, categories, employees) on mount
  useEffect(() => {
    const fetchLookups = async () => {
      try {
        const [branchesRes, divsRes, deptsRes, desigsRes, catsRes, genderRes, accomRes] = await Promise.allSettled([
          superAdmin.getActiveBranches(),
          superAdmin.getCommonLookups("DIV"),
          superAdmin.getCommonLookups("DEPT"),
          superAdmin.getCommonLookups("DESG"),
          superAdmin.getAllCategories(),
          superAdmin.getCommonLookups("GENDER"),
          superAdmin.getCommonLookups("ACCOMMODATION"),
        ]);

        const extractApiData = (response: any) => {
          if (!response) return [];
          if (Array.isArray(response)) return response;
          if (response.data !== undefined && Array.isArray(response.data)) return response.data;
          if (response.data !== undefined && response.data.content !== undefined && Array.isArray(response.data.content)) return response.data.content;
          return response;
        };

        const processLookup = (res: any) => {
          const raw = extractApiData(res);
          return raw.map((item: any) => ({
            id: item.lookupId ?? item.id ?? item.value,
            name: item.lookupValue ?? item.name ?? item.label ?? item.value,
            parentId: item.parentId || item.parentLookupId || item.divId || item.divisionId || item.parentLookup?.lookupId,
          })).filter((item: any) => item.id != null && item.name != null);
        };

        if (branchesRes.status === "fulfilled" && branchesRes.value?.status) {
          const rawBranches = extractApiData(branchesRes.value);
          setBranches(rawBranches.map((b: any) => ({ id: b.branchId || b.id, name: b.branchName || b.name })));
        }
        if (divsRes.status === "fulfilled" && divsRes.value?.status) {
          setDivisions(processLookup(divsRes.value));
        }
        if (deptsRes.status === "fulfilled" && deptsRes.value?.status) {
          setDepartments(processLookup(deptsRes.value));
        }
        if (desigsRes.status === "fulfilled" && desigsRes.value?.status) {
          setDesignations(processLookup(desigsRes.value));
        }
        if (catsRes.status === "fulfilled" && catsRes.value?.status) {
          const rawCats = extractApiData(catsRes.value);
          setCategories(rawCats.map((c: any) => ({ id: c.id, name: c.categoryName })));
        }
        if (genderRes.status === "fulfilled") {
          const list = processLookup(genderRes.value);
          setGenders(list.length > 0 ? list : [
            { id: "Male", name: "Male" },
            { id: "Female", name: "Female" },
            { id: "Other", name: "Other" },
          ]);
        }
        if (accomRes.status === "fulfilled") {
          setAccommodations(processLookup(accomRes.value));
        }

        // Fetch initial employees for dropdown
        try {
          setLoadingEmployees(true);
          const searchRes = await superAdmin.searchEmployeesQuick('', null, null, null, 50);
          const searchData = extractApiData(searchRes);
          if (Array.isArray(searchData)) setEmployees(searchData);
        } catch {
          // ignore error
        } finally {
          setLoadingEmployees(false);
        }
      } catch (error) {
        toastService.error("Failed to fetch lookups");
      }
    };
    fetchLookups();
  }, []);

  // Merge any employees present in loaded logs into options
  useEffect(() => {
    if (logs && logs.length > 0) {
      setEmployees((prev) => {
        const map = new Map<string, any>();
        prev.forEach((e) => {
          const id = e.empNo || e.employeeNo || e.id;
          if (id) map.set(String(id), e);
        });
        logs.forEach((log) => {
          if (log.empNo && !map.has(String(log.empNo))) {
            map.set(String(log.empNo), {
              empNo: log.empNo,
              empName: log.empName,
              branchId: log.branchId,
              departmentId: log.departmentId,
            });
          }
        });
        return Array.from(map.values());
      });
    }
  }, [logs]);

  // Autocomplete remote search handler
  const handleEmployeeSearch = async (val: string) => {
    setEmployeeSearchText(val);
    if (!val || val.trim().length < 2) return;
    try {
      setLoadingEmployees(true);
      const res = await superAdmin.searchEmployeesQuick(
        val.trim(),
        selectedDepartment,
        selectedDesignation,
        selectedBranch,
        50
      );
      const newEmployees = res?.data || (Array.isArray(res) ? res : []);
      if (Array.isArray(newEmployees) && newEmployees.length > 0) {
        setEmployees((prev) => {
          const map = new Map<string, any>();
          prev.forEach((e) => {
            const id = e.empNo || e.employeeNo || e.id;
            if (id) map.set(String(id), e);
          });
          newEmployees.forEach((e: any) => {
            const id = e.empNo || e.employeeNo || e.id;
            if (id) map.set(String(id), e);
          });
          return Array.from(map.values());
        });
      }
    } catch {
      // ignore search error
    } finally {
      setLoadingEmployees(false);
    }
  };

  const employeeOptions = useMemo(() => {
    let list = employees;
    if (selectedBranch) {
      const branchMatches = list.filter((e) => !e.branchId || e.branchId === selectedBranch);
      if (branchMatches.length > 0) {
        list = branchMatches;
      }
    }
    return list.map((emp) => {
      const empNo = emp.empNo || emp.employeeNo || String(emp.id);
      const name = emp.empName || (emp.firstName ? `${emp.firstName} ${emp.lastName || ''}`.trim() : '') || emp.name || '';
      const label = name ? `${empNo} - ${name}` : empNo;
      return {
        value: empNo,
        label: label,
      };
    });
  }, [employees, selectedBranch]);

  const filteredDepartments = useMemo(() => {
    if (!selectedDivision) return departments;
    return departments.filter((d) => d.parentId === selectedDivision);
  }, [departments, selectedDivision]);

  useEffect(() => {
    fetchLogs(page, pageSize);
  }, [page, pageSize]);

  const fetchLogs = async (
    currentPage: number,
    size: number,
    search: string = selectedEmployee || employeeSearchText || searchText,
    mode: ViewMode = viewMode,
    date: dayjs.Dayjs = selectedDate,
    range: [dayjs.Dayjs | null, dayjs.Dayjs | null] = dateRange,
    branch: number | null = selectedBranch,
    division: number | null = selectedDivision,
    department: number | null = selectedDepartment,
    designation: number | null = selectedDesignation,
    category: number | null = selectedCategory,
    gender: string | null = selectedGender,
    accommodation: number | null = selectedAccommodation
  ) => {
    try {
      setLoading(true);
      const { startDate, endDate } = getDateRange(mode, date, range);
      const params: any = {
        page: currentPage - 1,
        size,
        startDate,
        endDate,
      };
      if (search) params.search = search;
      if (branch) params.branchId = branch;
      if (division) params.divisionId = division;
      if (department) params.departmentId = department;
      if (designation) params.designationId = designation;
      if (category) params.categoryId = category;
      if (gender) params.gender = gender;
      if (accommodation) params.accommodationId = accommodation;

      const res = await performanceLogService.getLogs(params);
      if (res?.data) {
        setLogs(res.data.content);
        setTotalElements(res.data.totalElements);
      }
    } catch (error: any) {
      toastService.error(error.toString() || 'Failed to fetch logs');
      setLogs([]);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = () => {
    setPage(1);
    const searchVal = selectedEmployee || employeeSearchText || searchText || '';
    fetchLogs(
      1,
      pageSize,
      searchVal,
      viewMode,
      selectedDate,
      dateRange,
      selectedBranch,
      selectedDivision,
      selectedDepartment,
      selectedDesignation,
      selectedCategory,
      selectedGender,
      selectedAccommodation
    );
  };

  const handleReset = () => {
    setSelectedEmployee(null);
    setEmployeeSearchText('');
    setSearchText('');
    setEmpOptions([]);
    setViewMode('monthly');
    setSelectedDate(dayjs());
    setDateRange([dayjs().startOf('month'), dayjs().endOf('month')]);
    setSelectedBranch(null);
    setSelectedDivision(null);
    setSelectedDepartment(null);
    setSelectedDesignation(null);
    setSelectedCategory(null);
    setSelectedGender(null);
    setSelectedAccommodation(null);
    setPage(1);
    fetchLogs(
      1,
      pageSize,
      '',
      'monthly',
      dayjs(),
      [dayjs().startOf('month'), dayjs().endOf('month')],
      null,
      null,
      null,
      null,
      null,
      null,
      null
    );
  };

  const handleDelete = async (id: number) => {
    try {
      setLoading(true);
      await performanceLogService.deleteLog(id);
      toastService.success('Log deleted successfully');
      fetchLogs(page, pageSize);
    } catch (error: any) {
      toastService.error(error.toString() || 'Failed to delete log');
      setLoading(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (logToDelete !== null) {
      const id = logToDelete;
      setDeleteConfirmOpen(false);
      setLogToDelete(null);
      await handleDelete(id);
    }
  };

  const getDatePicker = () => {
    switch (viewMode) {
      case "daily":
        return (
          <DatePicker
            value={selectedDate}
            onChange={(d) => setSelectedDate(d || dayjs())}
            allowClear={false}
            style={{ width: "100%" }}
            className="h-32"
          />
        );
      case "weekly":
        return (
          <DatePicker
            picker="week"
            value={selectedDate}
            onChange={(d) => setSelectedDate(d || dayjs())}
            allowClear={false}
            style={{ width: "100%" }}
            className="h-32"
          />
        );
      case "monthly":
        return (
          <DatePicker
            picker="month"
            value={selectedDate}
            onChange={(d) => setSelectedDate(d || dayjs())}
            allowClear={false}
            style={{ width: "100%" }}
            className="h-32"
          />
        );
      case "quarterly":
        return (
          <DatePicker
            picker="quarter"
            value={selectedDate}
            onChange={(d) => setSelectedDate(d || dayjs())}
            allowClear={false}
            style={{ width: "100%" }}
            className="h-32"
          />
        );
      case "custom":
        return (
          <RangePicker
            value={dateRange as any}
            onChange={(dates) => {
              if (dates && dates[0] && dates[1]) {
                setDateRange([dates[0], dates[1]]);
              }
            }}
            style={{ width: "100%" }}
            className="h-32"
          />
        );
    }
  };

  const renderColumnTitle = (title: string) => (
    <span style={{ fontWeight: 600, color: '#262626' }}>{title}</span>
  );

  const columns = [
    {
      title: renderColumnTitle('DATE'),
      dataIndex: 'logDate',
      key: 'logDate',
      render: (text: string) => text ? dayjs(text).format('DD MMM YYYY') : '-',
    },
    {
      title: renderColumnTitle('EMP ID'),
      dataIndex: 'empNo',
      key: 'empNo',
      render: (text: string) => text || '-',
    },
    {
      title: renderColumnTitle('NAME'),
      dataIndex: 'empName',
      key: 'empName',
      render: (text: string) => (
        <span style={{ fontWeight: 500 }}>
          {text || '-'}
        </span>
      ),
    },
    {
      title: renderColumnTitle('TITLE'),
      dataIndex: 'title',
      key: 'title',
      render: (text: string) => text || '-',
    },
    {
      title: renderColumnTitle('TYPE'),
      dataIndex: 'logType',
      key: 'logType',
      render: (type: string) => {
        let color = type === 'MERIT' ? 'success' : 'error';
        return <Tag color={color}>{type}</Tag>;
      },
    },
    {
      title: renderColumnTitle('ACTION'),
      key: 'action',
      render: (record: any) => (
        <Space size="middle">
          <Tooltip title="View">
            <Button
              type="text"
              icon={<EyeOutlined style={{ color: '#000000' }} />}
              onClick={() => {
                setViewingLog(record);
                setIsViewModalVisible(true);
              }}
            />
          </Tooltip>
          {canUpdate && (
            <Tooltip title="Edit">
              <Button
                type="text"
                icon={<EditOutlined style={{ color: '#000000' }} />}
                onClick={() => {
                  setEditData(record);
                  setIsModalVisible(true);
                }}
              />
            </Tooltip>
          )}
          {canDelete && (
            <Tooltip title="Delete">
              <Button
                type="text"
                danger
                icon={<DeleteOutlined />}
                onClick={() => {
                  setLogToDelete(record.id);
                  setDeleteConfirmOpen(true);
                }}
              />
            </Tooltip>
          )}
        </Space>
      ),
    },
  ];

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
                    Log Performance
                  </Title>
                  <Breadcrumb
                    className="shift-breadcrumb-pointer"
                    items={[
                      { title: <HomeOutlined />, onClick: () => navigate('/') },
                      { title: 'Employee', onClick: () => navigate('/employee') },
                      { title: 'Log Performance' },
                    ]}
                  />
                </div>
              </Flex>
              {canCreate && (
                <div>
                  <Button
                    type="primary"
                    icon={<PlusOutlined />}
                    size="small"
                    onClick={() => {
                      setEditData(null);
                      setIsModalVisible(true);
                    }}
                  >
                    Add Log
                  </Button>
                </div>
              )}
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
                    Log Performance
                  </Title>
                  <Breadcrumb
                    className="shift-breadcrumb-pointer"
                    items={[
                      { title: <HomeOutlined />, onClick: () => navigate('/') },
                      { title: 'Employee', onClick: () => navigate('/employee') },
                      { title: 'Log Performance' },
                    ]}
                  />
                </div>
              </Flex>
              <Flex gap="middle" align="center">
                <Space>
                  <TableOutlined />
                  <Switch
                    checked={tableCardMode === "table"}
                    onChange={(checked) =>
                      setTableCardMode(checked ? "table" : "card")
                    }
                    checkedChildren="Table"
                    unCheckedChildren="Card"
                  />
                  <AppstoreOutlined />
                </Space>
                {canCreate && (
                  <Button
                    type="primary"
                    icon={<PlusOutlined />}
                    onClick={() => {
                      setEditData(null);
                      setIsModalVisible(true);
                    }}
                  >
                    Add Log
                  </Button>
                )}
              </Flex>
            </Flex>
          )}
        </Col>
      </Row>

      {/* Filter Card (styles & placement matching AttendanceDecide.tsx) */}
      <Card className="filter-card">
        <div className="filter-container">
          <div className="filter-item-120">
            <div className="filter-label">View Mode</div>
            <Select
              value={viewMode}
              onChange={(value) => setViewMode(value)}
              className="w-100 h-32"
              options={[
                { value: "daily", label: "Daily" },
                { value: "weekly", label: "Weekly" },
                { value: "monthly", label: "Monthly" },
                { value: "quarterly", label: "3 Months" },
                { value: "custom", label: "Custom" },
              ]}
            />
          </div>
          <div className="filter-item-220">
            <div className="filter-label">Select Period</div>
            {getDatePicker()}
          </div>
          <div className="filter-item-160">
            <div className="filter-label">Branch</div>
            <Select
              placeholder="All Branches"
              allowClear
              showSearch
              optionFilterProp="label"
              className="w-100 h-32"
              value={selectedBranch}
              onChange={(v) => setSelectedBranch(v ?? null)}
              options={branches.map((b) => ({ label: b.name, value: b.id }))}
            />
          </div>
          <div className="filter-item-160">
            <div className="filter-label">Division</div>
            <Select
              placeholder="All Divisions"
              allowClear
              showSearch
              optionFilterProp="label"
              className="w-100 h-32"
              value={selectedDivision}
              onChange={(v) => {
                setSelectedDivision(v ?? null);
                setSelectedDepartment(null);
              }}
              options={divisions.map((d) => ({ label: d.name, value: d.id }))}
            />
          </div>
          <div className="filter-item-160">
            <div className="filter-label">Department</div>
            <Select
              placeholder="All Departments"
              allowClear
              showSearch
              optionFilterProp="label"
              className="w-100 h-32"
              value={selectedDepartment}
              onChange={(v) => setSelectedDepartment(v ?? null)}
              options={filteredDepartments.map((d) => ({ label: d.name, value: d.id }))}
            />
          </div>
          <div className="filter-item-160">
            <div className="filter-label">Designation</div>
            <Select
              placeholder="All Designations"
              allowClear
              showSearch
              optionFilterProp="label"
              className="w-100 h-32"
              value={selectedDesignation}
              onChange={(v) => setSelectedDesignation(v ?? null)}
              options={designations.map((d) => ({ label: d.name, value: d.id }))}
            />
          </div>
          <div className="filter-item-160">
            <div className="filter-label">Salary Category</div>
            <Select
              placeholder="All Categories"
              allowClear
              showSearch
              optionFilterProp="label"
              className="w-100 h-32"
              value={selectedCategory}
              onChange={(v) => setSelectedCategory(v ?? null)}
              options={categories.map((c) => ({ label: c.name, value: c.id }))}
            />
          </div>
          <div className="filter-item-160" style={{ width: 130 }}>
            <div className="filter-label">Gender</div>
            <Select
              placeholder="Select Gender"
              allowClear
              showSearch
              optionFilterProp="label"
              className="w-100 h-32"
              value={selectedGender}
              onChange={(v) => setSelectedGender(v ?? null)}
              options={genders.map((g) => ({ label: g.name, value: g.id || g.name }))}
            />
          </div>
          <div className="filter-item-160">
            <div className="filter-label">Accommodation</div>
            <Select
              placeholder="Select Accommodation"
              allowClear
              showSearch
              optionFilterProp="label"
              className="w-100 h-32"
              value={selectedAccommodation}
              onChange={(v) => setSelectedAccommodation(v ?? null)}
              options={accommodations.map((a) => ({ label: a.name, value: a.id }))}
            />
          </div>
          <div className="filter-item-flex" style={{ minWidth: 200 }}>
            <div className="filter-label">Search Employee</div>
            <AutoComplete
              options={empOptions}
              onSearch={handleEmpSearch}
              onSelect={(val: string) => {
                setSearchText(val);
                setSelectedEmployee(val);
              }}
              value={searchText}
              onChange={(val: string) => {
                setSearchText(val);
                if (!val) setSelectedEmployee(null);
              }}
              style={{ width: "100%" }}
              popupMatchSelectWidth={false}
            >
              <Input
                placeholder="Search employee name or ID..."
                allowClear
                autoComplete="off"
                className="w-100 h-32"
                onPressEnter={handleSearch}
                prefix={<SearchOutlined style={{ color: '#bfbfbf' }} />}
              />
            </AutoComplete>
          </div>
          <div className="filter-actions">
            <Button type="primary" onClick={handleSearch} className="h-32">
              Apply
            </Button>
            <Button icon={<ReloadOutlined />} onClick={handleReset} className="h-32">
              Reset
            </Button>
          </div>
        </div>
      </Card>

      {currentViewMode === "table" ? (
        <Table
          columns={columns}
          dataSource={logs}
          rowKey="id"
          pagination={{
            current: page,
            pageSize: pageSize,
            total: totalElements,
            showSizeChanger: true,
            pageSizeOptions: ['10', '20', '50', '100'],
            showTotal: (total, range) => `${range[0]}-${range[1]} of ${total} employees`,
            onChange: (p, s) => {
              setPage(p);
              setPageSize(s);
            }
          }}
          loading={loading}
        />
      ) : loading ? (
        <div style={{ textAlign: "center", padding: "50px" }}>
          <Spin size="large" />
        </div>
      ) : logs.length === 0 ? (
        <Empty description="No performance logs found" style={{ padding: '40px 0' }} />
      ) : (
        <>
          <Row gutter={[16, 16]}>
            {logs.map((item) => (
              <Col xs={24} sm={12} md={8} lg={6} key={item.id}>
                <Card
                  title={
                    <Tooltip title={item.title || "Performance Log"}>
                      <span style={{ fontWeight: 600, fontSize: '14px' }}>
                        {item.title || "Performance Log"}
                      </span>
                    </Tooltip>
                  }
                  size={isMobile ? "default" : "small"}
                  extra={
                    <Space size="small">
                      <Tooltip title="View">
                        <Button
                          type="text"
                          icon={<EyeOutlined style={{ color: '#000000' }} />}
                          onClick={() => {
                            setViewingLog(item);
                            setIsViewModalVisible(true);
                          }}
                        />
                      </Tooltip>
                      {canUpdate && (
                        <Tooltip title="Edit">
                          <Button
                            type="text"
                            icon={<EditOutlined style={{ color: '#000000' }} />}
                            onClick={() => {
                              setEditData(item);
                              setIsModalVisible(true);
                            }}
                          />
                        </Tooltip>
                      )}
                      {canDelete && (
                        <Tooltip title="Delete">
                          <Button
                            type="text"
                            danger
                            icon={<DeleteOutlined />}
                            onClick={() => {
                              setLogToDelete(item.id);
                              setDeleteConfirmOpen(true);
                            }}
                          />
                        </Tooltip>
                      )}
                    </Space>
                  }
                >
                  <Flex vertical gap="small">
                    <Flex justify="space-between">
                      <span style={{ color: "gray" }}>Date</span>
                      <span>{item.logDate ? dayjs(item.logDate).format('DD MMM YYYY') : '-'}</span>
                    </Flex>
                    <Flex justify="space-between">
                      <span style={{ color: "gray" }}>Emp ID</span>
                      <span>{item.empNo || '-'}</span>
                    </Flex>
                    <Flex justify="space-between">
                      <span style={{ color: "gray" }}>Name</span>
                      <span style={{ fontWeight: 500 }}>{item.empName || '-'}</span>
                    </Flex>
                    <Flex justify="space-between">
                      <span style={{ color: "gray" }}>Type</span>
                      <Tag color={item.logType === 'MERIT' ? 'success' : 'error'}>
                        {item.logType}
                      </Tag>
                    </Flex>
                    {item.description && (
                      <div
                        style={{
                          fontSize: '12px',
                          color: '#595959',
                          marginTop: 4,
                          display: '-webkit-box',
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: 'vertical',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {item.description}
                      </div>
                    )}
                  </Flex>
                </Card>
              </Col>
            ))}
          </Row>
          <Flex justify="center" style={{ marginTop: "24px" }}>
            <Pagination
              current={page}
              pageSize={pageSize}
              total={totalElements}
              showSizeChanger={!isMobile}
              pageSizeOptions={['10', '20', '50', '100']}
              showTotal={(total, range) =>
                `${range[0]}-${range[1]} of ${total} logs`
              }
              onChange={(p, s) => {
                setPage(p);
                setPageSize(s);
              }}
              size={isMobile ? "small" : "default"}
            />
          </Flex>
        </>
      )}

      <AddLogModal
        visible={isModalVisible}
        onCancel={() => setIsModalVisible(false)}
        editData={editData}
        onSuccess={() => {
          setIsModalVisible(false);
          fetchLogs(page, pageSize);
        }}
      />

      {/* View Performance Log Modal */}
      <Modal
        title={
          <Space>
            <EyeOutlined style={{ color: '#000000' }} />
            <span>Performance Log Details</span>
          </Space>
        }
        open={isViewModalVisible}
        onCancel={() => {
          setIsViewModalVisible(false);
          setViewingLog(null);
        }}
        footer={[
          <Button
            key="employeeProfile"
            icon={<UserOutlined />}
            onClick={() => {
              if (viewingLog?.empNo) {
                navigate(`/employee/view/${viewingLog.empNo}`);
              }
            }}
          >
            View Employee Profile
          </Button>,
          <Button
            key="close"
            onClick={() => {
              setIsViewModalVisible(false);
              setViewingLog(null);
            }}
          >
            Close
          </Button>,
          ...(canUpdate ? [
            <Button
              key="edit"
              type="primary"
              icon={<EditOutlined />}
              onClick={() => {
                const currentLog = viewingLog;
                setIsViewModalVisible(false);
                setViewingLog(null);
                setEditData(currentLog);
                setIsModalVisible(true);
              }}
            >
              Edit
            </Button>
          ] : []),
        ]}
        width={650}
        destroyOnClose
      >
        {viewingLog && (
          <div style={{ marginTop: 16 }}>
            <Descriptions bordered column={1} size="small">
              <Descriptions.Item label="Employee">
                <strong>{viewingLog.empNo}</strong> - {viewingLog.empName || '-'}
              </Descriptions.Item>
              <Descriptions.Item label="Date of Incident">
                {viewingLog.logDate ? dayjs(viewingLog.logDate).format('DD MMM YYYY') : '-'}
              </Descriptions.Item>
              <Descriptions.Item label="Log Type">
                <Tag color={viewingLog.logType === 'MERIT' ? 'success' : 'error'}>
                  {viewingLog.logType}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label="Title">
                {viewingLog.title || '-'}
              </Descriptions.Item>
              <Descriptions.Item label="Description">
                <div style={{ whiteSpace: 'pre-wrap', maxHeight: 200, overflowY: 'auto' }}>
                  {viewingLog.description || '-'}
                </div>
              </Descriptions.Item>
              {viewingLog.imageUrl && (
                <Descriptions.Item label="Attached Proof">
                  <div style={{ marginTop: 8 }}>
                    <RefreshableImg
                      src={viewingLog.imageUrl}
                      alt="Performance Proof"
                      style={{ maxWidth: '100%', maxHeight: '220px', objectFit: 'contain', border: '1px solid #d9d9d9', borderRadius: '8px' }}
                    />
                  </div>
                </Descriptions.Item>
              )}
            </Descriptions>
          </div>
        )}
      </Modal>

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

export default LogPerformance;

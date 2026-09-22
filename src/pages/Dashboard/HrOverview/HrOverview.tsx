import React, { useState, useEffect } from "react";
import {
  Card, Row, Col, Typography, Table, Select, Button, Space, Input, AutoComplete,
  Tag, Empty, DatePicker, Breadcrumb, Grid, Flex
} from "antd";
import { useNavigate } from "react-router-dom";
import {
  SearchOutlined, FilterOutlined, EyeOutlined, DownloadOutlined,
  PhoneOutlined, ReloadOutlined, HomeOutlined, ArrowLeftOutlined
} from "@ant-design/icons";
import dayjs, { Dayjs } from "dayjs";
import quarterOfYear from "dayjs/plugin/quarterOfYear";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { usePageTitle } from "../../../hooks/usePageTitle";
import { superAdmin } from "../../../services/api.services";
import toastService from "../../../utils/toastService";

dayjs.extend(quarterOfYear);

const { Title, Text } = Typography;
const { RangePicker } = DatePicker;

type ViewMode = "daily" | "weekly" | "monthly" | "quarterly" | "custom";

const getDateRange = (
  mode: ViewMode,
  selectedDate: Dayjs,
  dateRange: [Dayjs | null, Dayjs | null]
): { startDate: string; endDate: string } => {
  const fmt = "YYYY-MM-DD";
  switch (mode) {
    case "daily":
      return { startDate: selectedDate.format(fmt), endDate: selectedDate.format(fmt) };
    case "weekly":
      return { startDate: selectedDate.startOf("week").format(fmt), endDate: selectedDate.endOf("week").format(fmt) };
    case "monthly":
      return { startDate: selectedDate.startOf("month").format(fmt), endDate: selectedDate.endOf("month").format(fmt) };
    case "quarterly":
      return { startDate: selectedDate.startOf("quarter").format(fmt), endDate: selectedDate.endOf("quarter").format(fmt) };
    case "custom":
      return {
        startDate: dateRange[0]?.format(fmt) || dayjs().subtract(7, "d").format(fmt),
        endDate: dateRange[1]?.format(fmt) || dayjs().format(fmt),
      };
    default:
      return { startDate: selectedDate.format(fmt), endDate: selectedDate.format(fmt) };
  }
};

const HrOverview: React.FC = () => {
  usePageTitle("HR Operations Overview");
  const navigate = useNavigate();
  const screens = Grid.useBreakpoint();

  // ─── Filter State ────────────────────────────────────────────────────────────
  const [viewMode, setViewMode] = useState<ViewMode>("daily");
  const [selectedDate, setSelectedDate] = useState<Dayjs>(dayjs());
  const [dateRange, setDateRange] = useState<[Dayjs | null, Dayjs | null]>([dayjs().subtract(7, "d"), dayjs()]);

  const [selectedCountry, setSelectedCountry] = useState<number | null>(null);
  const [selectedState, setSelectedState] = useState<number | null>(null);
  const [selectedDistrict, setSelectedDistrict] = useState<number | null>(null);
  const [selectedBranch, setSelectedBranch] = useState<number | null>(null);
  const [selectedDepartment, setSelectedDepartment] = useState<number | null>(null);
  const [selectedDesignation, setSelectedDesignation] = useState<number | null>(null);
  const [selectedDivision, setSelectedDivision] = useState<number | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
  const [selectedGender, setSelectedGender] = useState<string | null>(null);
  const [selectedStatus, setSelectedStatus] = useState<string | null>(null);
  const [selectedAccommodation, setSelectedAccommodation] = useState<number | null>(null);
  const [selectedShift, setSelectedShift] = useState<number | null>(null);
  const [searchText, setSearchText] = useState<string>("");
  const [downloadFormat, setDownloadFormat] = useState<string>("excel");
  const [empOptions, setEmpOptions] = useState<{ value: string; label: string }[]>([]);

  const handleEmpSearch = async (value: string) => {
    setSearchText(value);
    if (value.length >= 3) {
      try {
        const res = await superAdmin.searchEmployeesQuickDebounced(value);
        if (res && res.data) {
          setEmpOptions(res.data.map((e: any) => ({ value: e.empNo, label: `${e.empName} (${e.empNo})` })));
        }
      } catch {}
    } else {
      setEmpOptions([]);
    }
  };

  // ─── Dropdown Options (from API) ─────────────────────────────────────────────
  const [countries, setCountries] = useState<{ id: number; name: string }[]>([]);
  const [states, setStates] = useState<{ id: number; name: string }[]>([]);
  const [districts, setDistricts] = useState<{ id: number; name: string }[]>([]);
  const [branches, setBranches] = useState<{ id: number; name: string }[]>([]);
  const [departments, setDepartments] = useState<{ id: number; name: string }[]>([]);
  const [designations, setDesignations] = useState<{ id: number; name: string }[]>([]);
  const [divisions, setDivisions] = useState<{ id: number; name: string }[]>([]);
  const [categories, setCategories] = useState<{ id: number; name: string }[]>([]);
  const [accommodations, setAccommodations] = useState<{ id: number; name: string }[]>([]);
  const [shifts, setShifts] = useState<{ id: number; name: string }[]>([]);
  const [lookupsLoading, setLookupsLoading] = useState(false);
  const [statesLoading, setStatesLoading] = useState(false);
  const [districtsLoading, setDistrictsLoading] = useState(false);

  // ─── Table State ──────────────────────────────────────────────────────────────
  const [employees, setEmployees] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [pagination, setPagination] = useState({ current: 1, pageSize: 10, total: 0 });

  // ─── Helpers ──────────────────────────────────────────────────────────────────
  const extractArray = (res: any): any[] => {
    if (!res) return [];
    if (Array.isArray(res)) return res;
    if (Array.isArray(res.data)) return res.data;
    if (Array.isArray(res.data?.content)) return res.data.content;
    return [];
  };

  const toLookup = (res: any) =>
    extractArray(res)
      .map((item: any) => ({ id: item.lookupId ?? item.id ?? item.categoryId ?? null, name: item.lookupValue ?? item.name ?? item.label ?? item.categoryName ?? null }))
      .filter((x: any) => x.id != null && x.name != null);

  // ─── Load Dropdowns on Mount ──────────────────────────────────────────────────
  useEffect(() => {
    fetchLookups();
  }, []); // only load dropdowns on mount — employees load on Apply

  // ─── Load States when Country changes ───────────────────────────────────────
  useEffect(() => {
    setSelectedState(null);
    setSelectedDistrict(null);
    setStates([]);
    setDistricts([]);
    if (!selectedCountry) return;
    setStatesLoading(true);
    superAdmin
      .getGeoTree("STATE", selectedCountry)
      .then((res: any) => {
        const data = extractArray(res);
        setStates(data.map((s: any) => ({ id: s.geoId ?? s.id, name: s.nodeName ?? s.name })));
      })
      .catch(() => {})
      .finally(() => setStatesLoading(false));
  }, [selectedCountry]); // run when country changes

  // ─── Load Districts when State changes ───────────────────────────────────────
  useEffect(() => {
    setSelectedDistrict(null);
    setDistricts([]);
    if (!selectedState) return;
    setDistrictsLoading(true);
    superAdmin
      .getGeoTree("DISTRICT", selectedState)
      .then((res: any) => {
        const data = extractArray(res);
        setDistricts(data.map((d: any) => ({ id: d.geoId ?? d.id, name: d.nodeName ?? d.name })));
      })
      .catch(() => {})
      .finally(() => setDistrictsLoading(false));
  }, [selectedState]); // run when state changes

  const fetchLookups = async () => {
    setLookupsLoading(true);
    try {
      const [branchRes, deptRes, desigRes, divRes, catRes, accomRes, shiftRes, countryRes] = await Promise.allSettled([
        superAdmin.getActiveBranches(),
        superAdmin.getCommonLookups("DEPT"),
        superAdmin.getCommonLookups("DESG"),
        superAdmin.getDivisions(),
        superAdmin.getAllCategories(),
        superAdmin.getCommonLookups("ACCOMMODATION"),   // correct code from AddEmployee
        superAdmin.getAllShifts(),
        superAdmin.getGeoTree("COUNTRY"),
      ]);

      if (branchRes.status === "fulfilled") {
        const data = extractArray(branchRes.value);
        setBranches(data.map((b: any) => ({ id: b.branchId ?? b.id, name: b.branchName ?? b.name })));
      }
      if (deptRes.status === "fulfilled") setDepartments(toLookup(deptRes.value));
      if (desigRes.status === "fulfilled") setDesignations(toLookup(desigRes.value));
      if (divRes.status === "fulfilled") {
        const data = extractArray(divRes.value);
        setDivisions(data.map((d: any) => ({ id: d.lookupId ?? d.id, name: d.lookupValue ?? d.name })).filter((d: any) => d.id != null && d.name));
      }
      if (catRes.status === "fulfilled") setCategories(toLookup(catRes.value));
      if (accomRes.status === "fulfilled") setAccommodations(toLookup(accomRes.value));
      if (shiftRes.status === "fulfilled") {
        const data = extractArray(shiftRes.value);
        setShifts(data.map((s: any) => ({ id: s.shiftId ?? s.id, name: s.shiftName ?? s.name })).filter((s: any) => s.id != null && s.name));
      }
      if (countryRes.status === "fulfilled") {
        const data = extractArray(countryRes.value);
        setCountries(data.map((c: any) => ({ id: c.geoId ?? c.id, name: c.nodeName ?? c.name })));
      }
    } catch (err) {
      console.error("Failed to load lookups:", err);
    } finally {
      setLookupsLoading(false);
    }
  };

  // ─── Fetch Employees (server-side for supported params) ───────────────────────
  const fetchEmployees = async (
    page: number, size: number,
    branchId: number | null, deptId: number | null, desigId: number | null,
    divisionId: number | null, categoryId: number | null,
    gender: string | null, status: string | null, search: string,
    countryId: number | null, stateId: number | null, districtId: number | null, accommodationId: number | null,
    shiftId: number | null
  ) => {
    const trimmed = search.trim();
    if (trimmed.length > 0 && trimmed.length < 3) return;
    setLoading(true);
    try {
      const request = {
        gridProperties: { pageNumber: page, pageSize: size },
        search: { searchTerm: trimmed || undefined },
        branchId: branchId || undefined,
        departmentId: deptId || undefined,
        designationId: desigId || undefined,
        divisionId: divisionId || undefined,
        categoryId: categoryId || undefined,
        gender: gender || undefined,
        status: status || undefined,
        countryId: countryId || undefined,
        stateId: stateId || undefined,
        districtId: districtId || undefined,
        accommodationId: accommodationId || undefined,
        shiftId: shiftId || undefined,
      };
      const response = await superAdmin.getAllEmployees(request);
      if (response.status && response.data) {
        setEmployees(response.data.content || []);
        setPagination({
          current: (response.data.currentPage ?? 0) + 1,
          pageSize: response.data.pageSize ?? size,
          total: response.data.totalElements ?? 0,
        });
      } else {
        toastService.error(response.errmessage || "Failed to fetch employees");
      }
    } catch (err: any) {
      toastService.error(err || "Failed to fetch employees");
    } finally {
      setLoading(false);
    }
  };

  // ─── Handlers ─────────────────────────────────────────────────────────────────
  const handleApply = () => {
    fetchEmployees(
      1, pagination.pageSize,
      selectedBranch, selectedDepartment, selectedDesignation,
      selectedDivision, selectedCategory, selectedGender, selectedStatus, searchText,
      selectedCountry, selectedState, selectedDistrict, selectedAccommodation,
      selectedShift
    );
  };

  const handleReset = () => {
    setSelectedCountry(null);
    setSelectedState(null);
    setSelectedDistrict(null);
    setSelectedBranch(null);
    setSelectedDepartment(null);
    setSelectedDesignation(null);
    setSelectedDivision(null);
    setSelectedCategory(null);
    setSelectedGender(null);
    setSelectedStatus(null);
    setSelectedAccommodation(null);
    setSelectedShift(null);
    setSearchText("");
    setEmployees([]);
    setPagination({ current: 1, pageSize: 10, total: 0 });
  };

  const handleTableChange = (page: number, pageSize?: number) => {
    fetchEmployees(
      page, pageSize || pagination.pageSize,
      selectedBranch, selectedDepartment, selectedDesignation,
      selectedDivision, selectedCategory, selectedGender, selectedStatus, searchText,
      selectedCountry, selectedState, selectedDistrict, selectedAccommodation,
      selectedShift
    );
  };

  const handleDownload = () => {
    if (employees.length === 0) {
      toastService.warning("No data to download. Please apply filters first.");
      return;
    }

    const getStatusText = (status?: string) => {
      if (status === "DRAFT") return "Draft";
      if (status === "INACTIVE") return "Inactive";
      if (status === "RESIGNED" || status === "EXITED") return "Resigned";
      if (status === "APPROVAL PENDING" || status === "PENDING") return "Pending";
      return "Active";
    };

    if (downloadFormat === "excel") {
      // ── CSV Download ──────────────────────────────────────────────────────────
      const headers = ["S.No", "Emp ID", "Employee Name", "Department", "Designation", "Branch", "Division", "Gender", "Contact", "Status"];
      const rows = employees.map((e, index) => [
        String(index + 1),
        e.empNo || "",
        e.empName || "",
        e.department || "",
        e.designation || "",
        e.branchName || "",
        e.division || "",
        e.gender || "",
        e.mobileNo || "",
        getStatusText(e.status),
      ]);
      const csv = [headers.join(","), ...rows.map((r) => r.map((c) => `"${c}"`).join(","))].join("\n");
      const el = document.createElement("a");
      el.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
      el.download = `Custom_HR_Report_${dayjs().format("YYYY-MM-DD")}.csv`;
      document.body.appendChild(el);
      el.click();
      document.body.removeChild(el);
      toastService.success("Excel (CSV) report downloaded!");
    } else {
      // ── PDF Download via jspdf (Performance Dashboard style) ───────────────────
      const doc = new jsPDF({ orientation: "landscape" });
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();

      // Header Banner
      doc.setFontSize(20);
      doc.setTextColor(24, 43, 73);
      doc.setFont("helvetica", "bold");
      doc.text("Ashok Textile Mills Pvt Ltd", 14, 18);

      doc.setFontSize(14);
      doc.setTextColor(71, 85, 105);
      doc.setFont("helvetica", "normal");
      doc.text("Custom HR Operations Report", 14, 26);

      doc.setFontSize(9);
      doc.setTextColor(100, 116, 139);
      doc.text(
        `Generated: ${dayjs().format("DD MMM YYYY, hh:mm A")}   |   Total Employees: ${pagination.total || employees.length}`,
        14,
        33
      );

      // Active filters line
      const activeFilterList: string[] = [];
      if (selectedBranch) {
        const br = branches.find((b) => b.id === selectedBranch)?.name;
        if (br) activeFilterList.push(`Branch: ${br}`);
      }
      if (selectedShift) {
        const sh = shifts.find((s) => s.id === selectedShift)?.name;
        if (sh) activeFilterList.push(`Shift: ${sh}`);
      }
      if (selectedDivision) {
        const dv = divisions.find((d) => d.id === selectedDivision)?.name;
        if (dv) activeFilterList.push(`Division: ${dv}`);
      }
      if (selectedDepartment) {
        const dp = departments.find((d) => d.id === selectedDepartment)?.name;
        if (dp) activeFilterList.push(`Department: ${dp}`);
      }
      if (selectedDesignation) {
        const dg = designations.find((d) => d.id === selectedDesignation)?.name;
        if (dg) activeFilterList.push(`Designation: ${dg}`);
      }
      if (selectedCategory) {
        const cat = categories.find((c) => c.id === selectedCategory)?.name;
        if (cat) activeFilterList.push(`Category: ${cat}`);
      }
      if (selectedStatus) activeFilterList.push(`Status: ${selectedStatus}`);
      if (selectedGender) activeFilterList.push(`Gender: ${selectedGender}`);
      if (selectedCountry) {
        const co = countries.find((c) => c.id === selectedCountry)?.name;
        if (co) activeFilterList.push(`Country: ${co}`);
      }
      if (selectedState) {
        const st = states.find((s) => s.id === selectedState)?.name;
        if (st) activeFilterList.push(`State: ${st}`);
      }
      if (selectedDistrict) {
        const ds = districts.find((d) => d.id === selectedDistrict)?.name;
        if (ds) activeFilterList.push(`District: ${ds}`);
      }
      if (searchText) activeFilterList.push(`Search: "${searchText}"`);

      let startY = 38;
      if (activeFilterList.length > 0) {
        doc.text(`Filters Applied: ${activeFilterList.join(" | ")}`, 14, 38);
        startY = 44;
      }

      const rows = employees.map((e, index) => [
        String(index + 1),
        e.empNo || "-",
        e.empName || "-",
        e.department || "-",
        e.designation || "-",
        e.branchName || "-",
        e.gender || "-",
        e.mobileNo || "-",
        getStatusText(e.status),
      ]);

      autoTable(doc, {
        startY: startY,
        head: [["S.No", "Emp ID", "Employee Name", "Department", "Designation", "Branch", "Gender", "Contact", "Status"]],
        body: rows,
        styles: {
          fontSize: 8,
          cellPadding: 2.5,
          textColor: [30, 41, 59],
          lineColor: [226, 232, 240],
          lineWidth: 0.2,
        },
        headStyles: {
          fillColor: [24, 43, 73],
          textColor: [255, 255, 255],
          fontStyle: "bold",
          fontSize: 8.5,
        },
        bodyStyles: {
          textColor: [71, 85, 105],
        },
        alternateRowStyles: {
          fillColor: [248, 250, 252],
        },
        didParseCell: (data) => {
          if (data.section === "body") {
            if (data.column.index === 8) {
              const val = String(data.cell.raw || "");
              if (val === "Active") {
                data.cell.styles.textColor = [56, 158, 13];
                data.cell.styles.fontStyle = "bold";
              } else if (val === "Draft" || val === "Pending") {
                data.cell.styles.textColor = [250, 140, 22];
                data.cell.styles.fontStyle = "bold";
              } else if (val === "Inactive" || val === "Resigned") {
                data.cell.styles.textColor = [207, 19, 34];
                data.cell.styles.fontStyle = "bold";
              }
            }
          }
        },
        didDrawPage: (data) => {
          doc.setFontSize(8);
          doc.setTextColor(148, 163, 184);
          doc.text(`Page ${data.pageNumber}`, pageWidth - 28, pageHeight - 8);
          doc.text("Custom HR Operations Report - Confidential", 14, pageHeight - 8);
        },
      });

      let finalY = (doc as any).lastAutoTable.finalY || 40;
      if (finalY + 50 > pageHeight) {
          doc.addPage();
          finalY = 40;
      } else {
          finalY += 40;
      }

      doc.setFontSize(10);
      doc.setTextColor(24, 43, 73);
      doc.setFont("helvetica", "bold");
      
      const lineY = finalY - 8;
      doc.setDrawColor(100);
      doc.setLineWidth(0.5);
      
      // Supervisor (Left)
      doc.text("Supervisor", 40, finalY, { align: "center" });
      doc.line(20, lineY, 60, lineY);
      
      // Manager (Center)
      doc.text("Manager", pageWidth / 2, finalY, { align: "center" });
      doc.line(pageWidth / 2 - 25, lineY, pageWidth / 2 + 25, lineY);
      
      // General Manager (Right)
      doc.text("General Manager", pageWidth - 40, finalY, { align: "center" });
      doc.line(pageWidth - 65, lineY, pageWidth - 15, lineY);

      doc.save(`Custom_HR_Report_${dayjs().format("YYYY-MM-DD_HHmm")}.pdf`);
      toastService.success("PDF report downloaded successfully!");
    }
  };

  // ─── Date Picker by View Mode ─────────────────────────────────────────────────
  const renderDatePicker = () => {
    switch (viewMode) {
      case "daily":
        return <DatePicker value={selectedDate} onChange={(d) => setSelectedDate(d || dayjs())} allowClear={false} style={{ width: "100%" }} size="large" />;
      case "weekly":
        return <DatePicker picker="week" value={selectedDate} onChange={(d) => setSelectedDate(d || dayjs())} allowClear={false} style={{ width: "100%" }} size="large" />;
      case "monthly":
        return <DatePicker picker="month" value={selectedDate} onChange={(d) => setSelectedDate(d || dayjs())} allowClear={false} style={{ width: "100%" }} size="large" />;
      case "quarterly":
        return <DatePicker picker="quarter" value={selectedDate} onChange={(d) => setSelectedDate(d || dayjs())} allowClear={false} style={{ width: "100%" }} size="large" />;
      case "custom":
        return <RangePicker value={dateRange} onChange={(dates) => setDateRange(dates as any)} style={{ width: "100%" }} size="large" />;
      default:
        return null;
    }
  };

  const getStatusTag = (status: string) => {
    if (status === "DRAFT") return <Tag color="warning">Draft</Tag>;
    if (status === "INACTIVE") return <Tag color="default">Inactive</Tag>;
    if (status === "RESIGNED" || status === "EXITED") return <Tag color="error">Resigned</Tag>;
    if (status === "APPROVAL PENDING" || status === "PENDING") return <Tag color="processing">Pending</Tag>;
    return <Tag color="success">Active</Tag>;
  };

  // ─── Table Columns ────────────────────────────────────────────────────────────
  const columns = [
    { title: "Emp ID", dataIndex: "empNo", key: "empNo", width: 100, render: (v: string) => <span style={{ fontWeight: 600 }}>{v || "-"}</span> },
    { title: "Employee Name", dataIndex: "empName", key: "empName", width: 160, render: (v: string) => <b>{v || "-"}</b> },
    { title: "Department", dataIndex: "department", key: "department", width: 130, render: (v: string) => v ? <Tag color="blue" style={{ borderRadius: "6px" }}>{v}</Tag> : "-" },
    { title: "Designation", dataIndex: "designation", key: "designation", width: 130, render: (v: string) => v || "-" },
    { title: "Branch", dataIndex: "branchName", key: "branchName", width: 140, render: (v: string) => v || "-" },
    { title: "Gender", dataIndex: "gender", key: "gender", width: 90, render: (v: string) => v || "-" },
    {
      title: "Contact", dataIndex: "mobileNo", key: "mobileNo", width: 150,
      render: (v: string) => (
        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
          <PhoneOutlined style={{ color: "#6366f1" }} /><span>{v || "-"}</span>
        </div>
      ),
    },
    { title: "Status", dataIndex: "status", key: "status", width: 100, render: (v: string) => getStatusTag(v) },
    {
      title: "Actions", key: "action", width: 90,
      render: (_: any, record: any) => (
        <Button type="link" size="small" icon={<EyeOutlined />} onClick={() => navigate(`/employee/view/${record.empNo}`)} style={{ color: "#6366f1", padding: "4px 0" }}>
          View
        </Button>
      ),
    },
  ];

  const FL = ({ text }: { text: React.ReactNode }) => (
    <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: '#595959' }}>{text}</div>
  );

  // ─── Render ───────────────────────────────────────────────────────────────────
  return (
    <div style={{ backgroundColor: "#ffffff", minHeight: "100vh", padding: "24px" }}>
      {/* Header */}
      <div style={{ marginBottom: "32px", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "16px" }}>
        <Flex align="center" gap="large">
          <span
            onClick={() => navigate(-1)}
            style={{
              cursor: "pointer",
              color: "black",
              display: "flex",
              alignItems: "center",
              gap: "8px",
              fontSize: "16px",
              fontWeight: 500,
            }}
          >
            <ArrowLeftOutlined /> Back
          </span>
          <div>
            <Title level={2} style={{ margin: 0, color: "#0f172a" }}>
              Custom Reports
            </Title>
            <Breadcrumb
              style={{ marginTop: "4px" }}
              items={[
                { title: <HomeOutlined style={{ cursor: "pointer" }} />, onClick: () => navigate("/") },
                { title: <a onClick={() => navigate("/reports")}>Reports</a> },
                { title: "Custom Reports" },
              ]}
            />
          </div>
        </Flex>
        <Space>
          <Select 
            style={{ width: "110px" }} 
            value={downloadFormat} 
            onChange={setDownloadFormat} 
            size="middle"
            options={[{ label: "Excel", value: "excel" }, { label: "PDF", value: "pdf" }]}
          />
          <Button 
            onClick={handleDownload} 
            type="primary" 
            icon={<DownloadOutlined />} 
            size="middle" 
            style={{ borderRadius: "6px" }}
          >
            Download
          </Button>
        </Space>
      </div>

      {/* Filters */}
      <Card variant="borderless" style={{ marginBottom: 24 }} styles={{ body: { padding: "16px 24px" } }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 16, alignItems: "flex-end" }}>
          
          <div style={{ width: "100%" }}>
            <FL text="Branch" />
            <Select
              value={selectedBranch} onChange={setSelectedBranch} style={{ width: "100%" }}
              placeholder="Select Branch" allowClear showSearch optionFilterProp="label" loading={lookupsLoading}
              options={branches.map((b) => ({ label: b.name, value: b.id }))}
            />
          </div>

          <div style={{ width: "100%" }}>
            <FL text="Shift" />
            <Select
              value={selectedShift} onChange={setSelectedShift} style={{ width: "100%" }}
              placeholder="Select Shift" allowClear showSearch optionFilterProp="label" loading={lookupsLoading}
              options={shifts.map((s) => ({ label: s.name, value: s.id }))}
            />
          </div>

          <div style={{ width: "100%" }}>
            <FL text="Division" />
            <Select
              value={selectedDivision} onChange={setSelectedDivision} style={{ width: "100%" }}
              placeholder="Select Division" allowClear showSearch optionFilterProp="label" loading={lookupsLoading}
              options={divisions.map((d) => ({ label: d.name, value: d.id }))}
            />
          </div>

          <div style={{ width: "100%" }}>
            <FL text="Department" />
            <Select
              value={selectedDepartment} onChange={setSelectedDepartment} style={{ width: "100%" }}
              placeholder="Select Department" allowClear showSearch optionFilterProp="label" loading={lookupsLoading}
              options={departments.map((d) => ({ label: d.name, value: d.id }))}
            />
          </div>

          <div style={{ width: "100%" }}>
            <FL text="Designation" />
            <Select
              value={selectedDesignation} onChange={setSelectedDesignation} style={{ width: "100%" }}
              placeholder="Select Designation" allowClear showSearch optionFilterProp="label" loading={lookupsLoading}
              options={designations.map((d) => ({ label: d.name, value: d.id }))}
            />
          </div>

          <div style={{ width: "100%" }}>
            <FL text="Search" />
            <AutoComplete
              options={empOptions}
              onSearch={handleEmpSearch}
              onSelect={(val) => { setSearchText(val); }}
              value={searchText}
              onChange={(val) => setSearchText(val)}
              style={{ width: "100%" }}
              placeholder="Search employee name"
              allowClear
              prefix={<SearchOutlined />}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleApply();
              }}
            />
          </div>

          <div style={{ width: "100%" }}>
            <FL text="Status" />
            <Select
              value={selectedStatus} onChange={setSelectedStatus} style={{ width: "100%" }}
              placeholder="Select Status" allowClear
              options={[
                { label: "Active", value: "ACTIVE" },
                { label: "Inactive", value: "INACTIVE" },
                { label: "Draft", value: "DRAFT" },
                { label: "Resigned", value: "RESIGNED" },
              ]}
            />
          </div>

          <div style={{ width: "100%" }}>
            <FL text="Salary Category" />
            <Select
              value={selectedCategory} onChange={setSelectedCategory} style={{ width: "100%" }}
              placeholder="Select Category" allowClear showSearch optionFilterProp="label" loading={lookupsLoading}
              options={categories.map((c) => ({ label: c.name, value: c.id }))}
            />
          </div>

          <div style={{ width: "100%" }}>
            <FL text="Gender" />
            <Select
              value={selectedGender} onChange={setSelectedGender} style={{ width: "100%" }}
              placeholder="Select Gender" allowClear showSearch optionFilterProp="label"
              options={[{ label: "Male", value: "Male" }, { label: "Female", value: "Female" }, { label: "Other", value: "Other" }]}
            />
          </div>

          <div style={{ width: "100%" }}>
            <FL text="Country" />
            <Select
              value={selectedCountry} onChange={setSelectedCountry} style={{ width: "100%" }}
              placeholder="Select Country" allowClear showSearch optionFilterProp="label" loading={lookupsLoading}
              options={countries.map((c) => ({ label: c.name, value: c.id }))}
            />
          </div>

          <div style={{ width: "100%" }}>
            <FL text="State" />
            <Select
              value={selectedState} onChange={setSelectedState} style={{ width: "100%" }}
              placeholder="Select State" allowClear showSearch optionFilterProp="label" 
              loading={statesLoading} disabled={!selectedCountry}
              options={states.map((s) => ({ label: s.name, value: s.id }))}
            />
          </div>

          <div style={{ width: "100%" }}>
            <FL text="District" />
            <Select
              value={selectedDistrict} onChange={setSelectedDistrict} style={{ width: "100%" }}
              placeholder="Select District" allowClear showSearch optionFilterProp="label"
              loading={districtsLoading} disabled={!selectedState}
              options={districts.map((d) => ({ label: d.name, value: d.id }))}
            />
          </div>

          <div style={{ width: "100%" }}>
            <FL text="Accommodation" />
            <Select
              value={selectedAccommodation} onChange={setSelectedAccommodation} style={{ width: "100%" }}
              placeholder="Select Accom" allowClear showSearch optionFilterProp="label" loading={lookupsLoading}
              options={accommodations.map((a) => ({ label: a.name, value: a.id }))}
            />
          </div>

          <div style={{ display: "flex", gap: "8px" }}>
            <Button type="primary" icon={<SearchOutlined />} onClick={handleApply} loading={loading}>
              Apply
            </Button>
            <Button type="default" icon={<ReloadOutlined />} onClick={handleReset}>
              Reset
            </Button>
          </div>
        </div>
      </Card>

      {/* Employee Table */}
      <Card
        bordered={false}
        title={
          <span style={{ fontSize: "16px", fontWeight: 600, color: "#0f172a" }}>
            Employee Directory
            {pagination.total > 0 && (
              <Text type="secondary" style={{ fontSize: "13px", fontWeight: 400, marginLeft: "10px" }}>
                ({pagination.total} employees)
              </Text>
            )}
          </span>
        }
        style={{ borderRadius: "12px", boxShadow: "0 1px 3px rgba(0,0,0,0.1)" }}
      >
        {employees.length > 0 || loading ? (
          <Table
            rowKey={(r) => r.empNo || Math.random().toString()}
            columns={columns}
            dataSource={employees}
            loading={loading}
            pagination={{
              current: pagination.current,
              pageSize: pagination.pageSize,
              total: pagination.total,
              showSizeChanger: true,
              showTotal: (total, range) => `${range[0]}-${range[1]} of ${total} employees`,
              onChange: handleTableChange,
              onShowSizeChange: handleTableChange,
            }}
            scroll={{ x: 1100 }}
            size="middle"
          />
        ) : (
          <Empty
            description="Use the filters above and click Apply to search for employees"
            style={{ padding: "48px 0" }}
          />
        )}
      </Card>
    </div>
  );
};

export default HrOverview;

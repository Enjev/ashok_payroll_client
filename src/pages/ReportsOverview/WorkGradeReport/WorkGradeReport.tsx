import React, { useState, useEffect } from 'react';
import { Typography, Breadcrumb, Flex, Input, Button, Select, Table, Tag, Grid } from 'antd';
import { HomeOutlined, SearchOutlined, FilePdfOutlined, ReloadOutlined, ArrowLeftOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { superAdmin } from '../../../services/api.services';
import toastService from '../../../utils/toastService';
import { usePermissions } from '../../../hooks/usePermission';
import { fetchAllPages } from '../../../utils/fetchAllPages';
import { viewJsPdf } from '../../../utils/viewJsPdf';

const { Title } = Typography;
const { useBreakpoint } = Grid;
const { Option } = Select;

const WorkGradeReport: React.FC = () => {
    const navigate = useNavigate();
    const screens = useBreakpoint();
    const isMobile = !screens.md;
    const { hasAnyPermission } = usePermissions();
    const canExport = hasAnyPermission([
        "REPORT_WORK_VALIDATION:EXPORT",
        "REPORT_WORK_VALIDATION:VIEW_ALL",
        "ATTENDANCE:VIEW_ALL",
        "SUPER_ADMIN"
    ]);

    const [loading, setLoading] = useState<boolean>(false);
    const [allData, setAllData] = useState<any[]>([]); // Store all fetched data
    const [data, setData] = useState<any[]>([]);       // Store filtered data
    const [searchTerm, setSearchTerm] = useState<string>('');
    
    const [exportingPdf, setExportingPdf] = useState(false);
    const [selectedReportType, setSelectedReportType] = useState<'overall' | 'division_dept' | 'grade'>('overall');
    
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [totalRecords, setTotalRecords] = useState(0);

    // Filters state
    const [branches, setBranches] = useState<{ id: number, name: string }[]>([]);
    const [divisions, setDivisions] = useState<{ id: number, name: string }[]>([]);
    const [departments, setDepartments] = useState<{ id: number, name: string }[]>([]);
    const [skills, setSkills] = useState<{ id: number, name: string }[]>([]);
    const [grades, setGrades] = useState<string[]>([]);

    const [selectedBranch, setSelectedBranch] = useState<number | undefined>();
    const [selectedDivision, setSelectedDivision] = useState<number | undefined>();
    const [selectedDepartment, setSelectedDepartment] = useState<number | undefined>();
    const [selectedSkill, setSelectedSkill] = useState<number | undefined>();
    const [selectedGrade, setSelectedGrade] = useState<string | undefined>();

    const extractData = (res: any) => {
        if (!res) return [];
        if (Array.isArray(res)) return res;
        if (res.data && Array.isArray(res.data)) return res.data;
        if (res.content && Array.isArray(res.content)) return res.content;
        if (res.data && res.data.content && Array.isArray(res.data.content)) return res.data.content;
        return [];
    };

    const fetchLookups = async () => {
        try {
            const branchRes = await superAdmin.getBranches();
            setBranches(extractData(branchRes).map((b: any) => ({ id: b.branchId ?? b.id, name: b.branchName ?? b.name })));

            const divRes = await superAdmin.getDivisions();
            setDivisions(extractData(divRes).map((d: any) => ({ id: d.lookupId ?? d.id, name: d.lookupValue ?? d.name })));

            const deptRes = await superAdmin.getDepartments();
            setDepartments(extractData(deptRes).map((d: any) => ({ id: d.lookupId ?? d.id, name: d.lookupValue ?? d.name })));

            try {
                const skillRes = await superAdmin.searchSkills("", 0, 200);
                setSkills(extractData(skillRes).map((s: any) => ({ id: s.lookupId ?? s.id, name: s.lookupValue ?? s.name })));
            } catch (e) {
                // searchSkills might not be accessible or fails
            }
        } catch (error) {
            console.error("Failed to load lookups", error);
        }
    };

    const fetchReportData = async () => {
        setLoading(true);
        try {
            const response = await fetchAllPages((p, s) => superAdmin.searchWorkGrade("", p, s)); // all pages (API caps a page at 200)
            if (response && response.data && response.data.content) {
                const mappedWorkGrades = response.data.content.map((item: any) => ({
                    ...item,
                    id: item.workGradeId,
                    status: item.isActive,
                }));
                setAllData(mappedWorkGrades);
                
                // Extract unique grades for filter
                const uniqueGrades = Array.from(new Set(mappedWorkGrades.map((item: any) => item.grade))).filter(Boolean) as string[];
                setGrades(uniqueGrades);
                
                applyFilters(mappedWorkGrades);
            } else {
                setAllData([]);
                setData([]);
                setTotalRecords(0);
            }
        } catch (error) {
            console.error("Error fetching work grade report data", error);
            toastService.error("Failed to fetch work grade report data.");
            setAllData([]);
            setData([]);
            setTotalRecords(0);
        } finally {
            setLoading(false);
        }
    };

    const applyFilters = (sourceData: any[] = allData) => {
        let filtered = [...sourceData];

        if (searchTerm) {
            const lowerSearch = searchTerm.toLowerCase();
            filtered = filtered.filter(item => 
                (item.grade && item.grade.toLowerCase().includes(lowerSearch)) ||
                (item.divisionName && item.divisionName.toLowerCase().includes(lowerSearch)) ||
                (item.departmentName && item.departmentName.toLowerCase().includes(lowerSearch)) ||
                (item.workCapacityName && item.workCapacityName.toLowerCase().includes(lowerSearch)) ||
                (item.jobDetailName && item.jobDetailName.toLowerCase().includes(lowerSearch))
            );
        }

        // Frontend filtering logic. Note: `branch` and `skill` properties are not typically present in WorkGradeData, 
        // so we filter by them conditionally only if the data holds them.
        if (selectedBranch) {
            filtered = filtered.filter(item => item.branchId === selectedBranch);
        }
        if (selectedDivision) {
            filtered = filtered.filter(item => item.divisionId === selectedDivision || item.divisionName === divisions.find(d => d.id === selectedDivision)?.name);
        }
        if (selectedDepartment) {
            filtered = filtered.filter(item => item.departmentId === selectedDepartment || item.departmentName === departments.find(d => d.id === selectedDepartment)?.name);
        }
        if (selectedSkill) {
            filtered = filtered.filter(item => item.skillId === selectedSkill || item.skillName === skills.find(s => s.id === selectedSkill)?.name);
        }
        if (selectedGrade) {
            filtered = filtered.filter(item => item.grade === selectedGrade);
        }

        setData(filtered);
        setTotalRecords(filtered.length);
        setCurrentPage(1);
    };

    useEffect(() => {
        fetchLookups();
        fetchReportData();
    }, []);

    const handleApply = () => {
        applyFilters();
    };

    const handleReset = () => {
        setSearchTerm('');
        setSelectedBranch(undefined);
        setSelectedDivision(undefined);
        setSelectedDepartment(undefined);
        setSelectedSkill(undefined);
        setSelectedGrade(undefined);
        
        // Reset directly with allData
        setData(allData);
        setTotalRecords(allData.length);
        setCurrentPage(1);
    };

    // Calculate paginated data
    const paginatedData = data.slice((currentPage - 1) * pageSize, currentPage * pageSize);

    const columns = [
        {
            title: 'S.No',
            key: 'sno',
            width: 70,
            render: (_text: any, _record: any, index: number) => (currentPage - 1) * pageSize + index + 1,
        },
        {
            title: "GRADE",
            dataIndex: "grade",
            key: "grade",
            width: 120,
            sorter: (a: any, b: any) => (a.grade || '').localeCompare(b.grade || ''),
        },
        {
            title: "DIVISION",
            dataIndex: "divisionName",
            key: "divisionName",
            width: 150,
            render: (name: string) => name || "-",
        },
        {
            title: "DEPARTMENT",
            dataIndex: "departmentName",
            key: "departmentName",
            width: 150,
            render: (name: string) => name || "-",
        },
        {
            title: "WORK CAPACITY",
            dataIndex: "workCapacityName",
            key: "workCapacityName",
            width: 250,
            render: (name: string) => name || "-",
        },
        {
            title: "JOB DESCRIPTION",
            dataIndex: "jobDetailName",
            key: "jobDetailName",
            width: 250,
            render: (name: string) => name || "-",
        },
        {
            title: "EFFICIENCY",
            dataIndex: "efficiency",
            key: "efficiency",
            width: 120,
            render: (val: number) => val != null ? `${val}%` : "-",
        },
        {
            title: "SALARY",
            dataIndex: "salary",
            key: "salary",
            width: 100,
        },
        {
            title: "STATUS",
            dataIndex: "status",
            key: "status",
            width: 100,
            render: (status: number) => (
                <Tag color={status === 1 ? "success" : "error"}>
                    {status === 1 ? "Active" : "Inactive"}
                </Tag>
            ),
        }
    ];

    const handleDownloadPDF = async (reportType: 'overall' | 'division_dept' | 'grade' = 'overall') => {
        try {
            setExportingPdf(true);
            
            let exportData = data.map((item: any) => ({
                ...item,
                statusText: item.isActive === 1 ? 'Active' : 'Inactive'
            }));

            if (!exportData || exportData.length === 0) {
                toastService.warning("No data available to export.");
                setExportingPdf(false);
                return;
            }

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
            doc.text("Company Grade Report", 14, 26);

            doc.setFontSize(9);
            doc.setTextColor(100, 116, 139);
            const dateStr = dayjs().format('DD-MMM-YYYY HH:mm');
            doc.text(`Exported On: ${dateStr}`, 14, 32);

            // Grouping Logic
            let dataToProcess = [...exportData];

            const groupedData = dataToProcess.reduce((acc, curr) => {
                let groupKey = "All Grades";
                
                if (reportType === 'division_dept') {
                    const div = curr.divisionName || "Unknown Division";
                    const dept = curr.departmentName || "Unknown Department";
                    groupKey = `${div} - ${dept}`;
                } else if (reportType === 'grade') {
                    groupKey = curr.grade || "Unknown Grade";
                }

                if (!acc[groupKey]) {
                    acc[groupKey] = [];
                }
                acc[groupKey].push(curr);
                return acc;
            }, {} as Record<string, any[]>);

            let currentY = 45;

            const tableColumns = [
                { header: "S.No", dataKey: "sno" },
                { header: "Grade", dataKey: "grade" },
                { header: "Division", dataKey: "divisionName" },
                { header: "Department", dataKey: "departmentName" },
                { header: "Work Capacity", dataKey: "workCapacityName" },
                { header: "Job Description", dataKey: "jobDetailName" },
                { header: "Efficiency", dataKey: "efficiency" },
                { header: "Salary", dataKey: "salary" },
                { header: "Status", dataKey: "statusText" },
            ];

            Object.entries(groupedData).forEach(([groupName, groupRecords], index) => {
                if (index > 0) {
                    currentY += 15;
                    if (currentY > pageHeight - 30) {
                        doc.addPage();
                        currentY = 20;
                    }
                }

                doc.setFontSize(12);
                doc.setTextColor(24, 43, 73);
                doc.setFont("helvetica", "bold");
                
                let labelPrefix = "";
                if (reportType === 'division_dept') labelPrefix = "Division & Dept: ";
                else if (reportType === 'grade') labelPrefix = "Grade: ";

                if (reportType === 'overall') {
                    doc.text("Overall Report", 14, currentY);
                } else {
                    doc.text(`${labelPrefix}${groupName}`, 14, currentY);
                }
                currentY += 5;

                autoTable(doc, {
                    startY: currentY,
                    head: [tableColumns.map(c => c.header)],
                    body: (groupRecords as any[]).map((r: any, i: number) => [
                        i + 1, r.grade, r.divisionName || "-", r.departmentName || "-", r.workCapacityName || "-", 
                        r.jobDetailName || "-", r.efficiency != null ? `${r.efficiency}%` : "-", r.salary || "-", r.statusText
                    ]),
                    styles: { fontSize: 9, cellPadding: 3 },
                    headStyles: { fillColor: [41, 128, 185], textColor: 255 },
                    alternateRowStyles: { fillColor: [245, 247, 250] },
                    margin: { left: 14, right: 14 },
                    didDrawPage: (data) => {
                        currentY = data.cursor ? data.cursor.y : currentY;
                    }
                });
            });

            // Footer
            const pageCount = (doc as any).internal.getNumberOfPages();
            for (let i = 1; i <= pageCount; i++) {
                doc.setPage(i);
                doc.setFontSize(8);
                doc.setTextColor(150);
                doc.text(
                    `Page ${i} of ${pageCount}`,
                    pageWidth / 2,
                    pageHeight - 10,
                    { align: 'center' }
                );
            }

            viewJsPdf(doc, `Company_Grade_Report_${dayjs().format('YYYYMMDD_HHmm')}.pdf`);
            toastService.success("Report ready");
        } catch (error) {
            console.error("Failed to generate PDF:", error);
            toastService.error("Failed to generate PDF");
        } finally {
            setExportingPdf(false);
        }
    };

    return (
        <div className="reports-overview-container">
            <div style={{ marginBottom: 24, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '16px' }}>
                <Flex align="center" gap="large">
                    <span
                        onClick={() => navigate(-1)}
                        style={{ cursor: "pointer", color: "black", display: "flex", alignItems: "center", gap: "8px", fontSize: "16px", fontWeight: 500 }}
                    >
                        <ArrowLeftOutlined /> Back
                    </span>
                    <div>
                        <Title level={2} style={{ margin: 0 }}>Work Grade Report</Title>
                        <Breadcrumb
                            style={{ marginTop: 8 }}
                            items={[
                                { title: <HomeOutlined />, onClick: () => navigate('/') },
                                { title: <span style={{ cursor: 'pointer' }} onClick={() => navigate('/reports')}>Reports</span> },
                                { title: 'Work Grade Report' },
                            ]}
                        />
                    </div>
                </Flex>
                <Flex gap="small" align="center">
                    <Select
                        value={selectedReportType}
                        onChange={(value: 'overall' | 'division_dept' | 'grade') => setSelectedReportType(value)}
                        style={{ width: 250 }}
                        options={[
                            { value: "overall", label: "Overall" },
                            { value: "division_dept", label: "Group by Division & Department" },
                            { value: "grade", label: "Group by Grade" }
                        ]}
                    />
                    <Button
                        type="primary"
                        ghost
                        icon={<FilePdfOutlined />}
                        onClick={() => handleDownloadPDF(selectedReportType)}
                        loading={exportingPdf}
                    >
                        View / Print PDF
                    </Button>
                </Flex>
            </div>

            <div style={{ background: "#fff", borderRadius: 12, border: "1px solid rgba(144,144,144,0.08)", boxShadow: "0 4px 20px rgba(0,0,0,0.02)", padding: "16px 20px", marginBottom: 24 }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px', alignItems: 'flex-end' }}>
                    <div style={{ minWidth: 150, flex: 1 }}>
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Branch</div>
                        <Select
                            placeholder="All Branches"
                            allowClear
                            value={selectedBranch}
                            onChange={setSelectedBranch}
                            style={{ width: "100%", height: 32 }}
                            options={branches.map(b => ({ value: b.id, label: b.name }))}
                        />
                    </div>
                    <div style={{ minWidth: 150, flex: 1 }}>
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Division</div>
                        <Select
                            placeholder="All Divisions"
                            allowClear
                            value={selectedDivision}
                            onChange={setSelectedDivision}
                            style={{ width: "100%", height: 32 }}
                            options={divisions.map(d => ({ value: d.id, label: d.name }))}
                        />
                    </div>
                    <div style={{ minWidth: 150, flex: 1 }}>
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Department</div>
                        <Select
                            placeholder="All Departments"
                            allowClear
                            value={selectedDepartment}
                            onChange={setSelectedDepartment}
                            style={{ width: "100%", height: 32 }}
                            options={departments.map(d => ({ value: d.id, label: d.name }))}
                        />
                    </div>
                    <div style={{ minWidth: 150, flex: 1 }}>
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Skill</div>
                        <Select
                            placeholder="All Skills"
                            allowClear
                            value={selectedSkill}
                            onChange={setSelectedSkill}
                            style={{ width: "100%", height: 32 }}
                            options={skills.map(s => ({ value: s.id, label: s.name }))}
                        />
                    </div>
                    <div style={{ minWidth: 150, flex: 1 }}>
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Grade</div>
                        <Select
                            placeholder="All Grades"
                            allowClear
                            value={selectedGrade}
                            onChange={setSelectedGrade}
                            style={{ width: "100%", height: 32 }}
                            options={grades.map(g => ({ value: g, label: g }))}
                        />
                    </div>
                    <div style={{ minWidth: 150, flex: 1 }}>
                        <div style={{ marginBottom: 4, fontSize: 12, fontWeight: 500, color: "#595959" }}>Search</div>
                        <Input
                            placeholder="Search by grade..."
                            allowClear
                            autoComplete="off"
                            prefix={<SearchOutlined style={{ color: "#bfbfbf" }} />}
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            onPressEnter={handleApply}
                            style={{ width: "100%", height: 32 }}
                        />
                    </div>
                    <div style={{ display: 'flex', gap: '8px' }}>
                        <Button
                            type="primary"
                            icon={<SearchOutlined />}
                            onClick={handleApply}
                            style={{ height: 32 }}
                        >
                            Apply
                        </Button>
                        <Button
                            icon={<ReloadOutlined />}
                            onClick={handleReset}
                            style={{ height: 32 }}
                        >
                            Reset
                        </Button>
                    </div>
                </div>
            </div>

            <div style={{ background: "#fff", borderRadius: 12, border: "1px solid rgba(144,144,144,0.08)", boxShadow: "0 4px 20px rgba(0,0,0,0.02)", padding: "16px 20px" }}>
                <div style={{ marginBottom: 16 }}>
                    <Title level={4} style={{ margin: 0 }}>Grade Records {totalRecords > 0 ? `(${totalRecords})` : ''}</Title>
                </div>

                <Table
                    columns={columns}
                    dataSource={paginatedData}
                    rowKey={(record) => record.id?.toString() || record.grade}
                    loading={loading}
                    scroll={{ x: 1000 }}
                    pagination={{
                        current: currentPage,
                        pageSize: pageSize,
                        total: totalRecords,
                        showSizeChanger: true,
                        pageSizeOptions: ['10', '20', '50', '100'],
                        onChange: (page, size) => {
                            setCurrentPage(page);
                            if (size) {
                                setPageSize(size);
                            }
                        }
                    }}
                />
            </div>
        </div>
    );
};

export default WorkGradeReport;

import React from "react";
import { createBrowserRouter, Navigate, RouterProvider } from "react-router-dom";
import { HomeScreen } from "../pages/Home/Home";
import NotFound from "../pages/NotFound/NotFound";
import ForgotPassword from "../pages/Auth/ForgotPassword/ForgotPassword";
import ResetPassword from "../pages/Auth/ResetPassword/ResetPassword";
import { LoginGuard } from "./LoginGuard";
import Unauthorized from "../pages/Unauthorized/Unauthorized";
import Layout from "../layout/Layout/Layout";
import Dashboard from "../pages/Dashboard/Dashboard";
import DashboardSectionFullPage from "../pages/Dashboard/DashboardSectionFullPage";
import HrOverview from "../pages/Dashboard/HrOverview/HrOverview";
import PerformanceDashboard from "../pages/Dashboard/PerformanceDashboard/PerformanceDashboard";
import Profile from "../pages/Profile/Profile";
import ChangePassword from "../pages/Auth/ChangePassword/ChangePassword";
import Employee from "../pages/Employee/Employee";
import HelperList from "../pages/Employee/HelperList/HelperList";
import AddEmployeeModal from "../pages/Employee/AddEmployee/AddEmployee";
import LogPerformance from "../pages/Employee/LogPerformance/LogPerformance";
import ViewEmployee from "../pages/Employee/ViewEditEmployee/ViewEmployee";
import { ExitProcess } from "../pages/Employee/ExitProcess/ExitProcess";
import ApplyResignation from "../pages/Employee/ExitProcess/ApplyResignation/ApplyResignation";
import ResignationApprovals from "../pages/Employee/ExitProcess/ResignationApprovals/ResignationApprovals";
import { Settlement } from "../pages/Employee/ExitProcess/Settlement/Settlement";
import Promotion from "../pages/Employee/Promotion/Promotion";
import GradeAssignment from "../pages/Employee/GradeAssignment/GradeAssignment";
import WorkerGradePromotion from "../pages/Employee/WorkerGradePromotion/WorkerGradePromotion";
import InitiateWorkerPromotion from "../pages/Employee/WorkerGradePromotion/InitiateWorkerPromotion";
import WorkerPromotionDossier from "../pages/Employee/WorkerGradePromotion/WorkerPromotionDossier";
import WorkerPromotionAuditHistory from "../pages/Employee/WorkerGradePromotion/WorkerPromotionAuditHistory";
import MachineAssignment from "../pages/Employee/MachineAssignment/MachineAssignment";
import VariablePage from "../pages/PayrollSettings/Salary/Variable/Variable";
import Shift from "../pages/Shift/Shift";
import SalaryDashboard from "../pages/Salary/Salary/SalaryDashboard";
import SalaryAssignment from "../pages/Salary/Salary/ViewSalaryAssignment/SalaryAssignment";
import Loans from "../pages/Salary/Loans/Loans";
import RecordLoan from "../pages/Salary/Loans/RecordLoan";
import ManageLoanTypes from "../pages/Salary/Loans/ManageLoanTypes";
import RecordManualPayment from "../pages/Salary/Loans/RecordManualPayment";
import Payslips from "../pages/Salary/Salary/Payslips";
import SalaryAbstract from "../pages/Salary/Salary/SalaryAbstract/SalaryAbstract";
import AllowanceAndDeduction from "../pages/Salary/AllowanceAndDeductions/AllowanceAndDeduction";
import AssignAllowanceAndDeduction from "../pages/Salary/AllowanceAndDeductions/AssignAllowanceAndDeduction/AssignAllowanceAndDeduction";
import AddSalaryAssignment from "../pages/Salary/Salary/CreateSalaryAssignment/AddSalaryAssignment";
import AddSalaryIncrement from "../pages/Salary/Salary/SalaryIncrement/AddSalaryIncrement";
import SalaryAuditLogs from "../pages/Salary/Salary/SalaryAudit/SalaryAuditLogs";
import SalaryAssignmentApprovals from "../pages/Salary/Salary/SalaryApproval/SalaryAssignmentApprovals";
import SalaryCalculation from "../pages/Salary/Salary/SalaryCalculation/SalaryCalculation";
import PayrollRuns from "../pages/Salary/Salary/PayrollRuns/PayrollRuns";
import ItApprovals from "../pages/Salary/ItPoi/ItApprovals";

import Overtime from "../pages/Overtime/Overtime";
import OvertimeApprovals from "../pages/Overtime/ApprovalOvertime/OvertimeApprovals";
import OvertimeReport from "../pages/Overtime/OvertimeReport/OvertimeReport";
import OvertimePayment from "../pages/Overtime/OvertimePayment/OvertimePayment";
import PayrollSettings from "../pages/PayrollSettings/Settings/PayrollSettings";
import SalaryCategoryPage from "../pages/PayrollSettings/Salary/SalaryCategory/SalaryCategory";
import RateMultiplierPage from "../pages/PayrollSettings/Salary/RateMultiplier/RateMultiplier";
import AttendanceRewardPage from "../pages/PayrollSettings/Salary/AttendanceReward/AttendanceReward";
import FoodDeductionPage from "../pages/PayrollSettings/Salary/FoodDeduction/FoodDeduction";
import TravelDeductionPage from "../pages/PayrollSettings/Salary/TravelDeduction/TravelDeduction";
import TravelDeductionEmployeesPage from "../pages/PayrollSettings/Salary/TravelDeduction/TravelDeductionEmployees/TravelDeductionEmployees";
import BonusMasterPage from "../pages/PayrollSettings/Salary/BonusMaster/BonusMaster";
import DepartmentPage from "../pages/PayrollSettings/General/Department/Department";
import LanguagePage from "../pages/PayrollSettings/General/Language/Language";
import SkillsPage from "../pages/PayrollSettings/General/Skills/Skills";
import NationalityPage from "../pages/PayrollSettings/General/Nationality/Nationality";
import BloodGroupPage from "../pages/PayrollSettings/General/BloodGroup/BloodGroup";
import WorkCapacityPage from "../pages/PayrollSettings/GradeMaster/WorkCapacity/WorkCapacity";
import DesignationPage from "../pages/PayrollSettings/General/Designation/Designation";
import DivisionPage from "../pages/PayrollSettings/General/Division/Division";
import EducationalInstitutionPage from "../pages/PayrollSettings/General/Universities/EducationalInstitution/EducationalInstitution";
import UniversitiesPage from "../pages/PayrollSettings/General/Universities/University/Universities";
import KycCategoryPage from "../pages/PayrollSettings/General/KycCategory/KycCategory";
import MachinePage from "../pages/PayrollSettings/GradeMaster/Machine/Machine";
import BankListingPage from "../pages/PayrollSettings/General/Bank/BankListing";
import BankBranchPage from "../pages/PayrollSettings/General/Bank/BankBranch/BankBranch";
import CompanyPage from "../pages/PayrollSettings/Organization/Company/Company";
import CompanyBankAccountPage from "../pages/PayrollSettings/Organization/Company/BankAccount/CompanyBankAccount";
import BranchPage from "../pages/PayrollSettings/Organization/Branch/Branch";
import AccommodationPage from "../pages/PayrollSettings/General/Accommodation/Accommodation";
import BenefitsNormsPage from "../pages/PayrollSettings/Salary/BenefitsNorms/BenefitsNorms";
import JobDetail from "../pages/PayrollSettings/GradeMaster/JobDetail/JobDetail";
import WorkGrade from "../pages/PayrollSettings/GradeMaster/WorkGrade/WorkGrade";
import RequiredManPowerPage from "../pages/PayrollSettings/GradeMaster/RequiredManPower/RequiredManPower";
import CountryPage from "../pages/PayrollSettings/General/Location/Country/CountryPage";
import StatePage from "../pages/PayrollSettings/General/Location/State/StatePage";
import DistrictPage from "../pages/PayrollSettings/General/Location/District/DistrictPage";
import PreviousEmployerPage from "../pages/PayrollSettings/General/PreviousEmployer/PreviousEmployer";
import ReligionPage from "../pages/PayrollSettings/General/Religion/Religion";
import RecommendationPage from "../pages/PayrollSettings/General/Recommendation/Recommendation";

// Leave Management
import LeaveApply from "../pages/Leave/LeaveApply/LeaveApply";
import LeaveBalances from "../pages/Leave/LeaveBalance/LeaveBalance";
import LeaveCalendar from "../pages/Leave/LeaveCalendar/LeaveCalendar";
import HolidayCalendar from "../pages/Leave/Holiday/Holidays";
import LeaveSettings from "../pages/Leave/LeaveTypes/LeaveTypes";
import EarnedLeave from "../pages/Leave/EarnedLeave/EarnedLeave";
import Attendance from "../pages/Attendance/Attendance";
import AttendanceRegister from "../pages/Attendance/AttendanceRegister";
import MonthlySummary from "../pages/Attendance/MonthlySummary/MonthlySummary";
import { AttendanceDecide } from "../pages/Attendance/AttendanceDecide";
import ShiftRoster from "../pages/Shift/ShiftRoster";
import BulkAssignShift from "../pages/Shift/BulkAssignShift";
import LeaveReport from "../pages/Leave/LeaveReport/LeaveReport";
import LeaveApprovalsPage from "../pages/Leave/LeaveApprovals/LeaveApprovals";
import EmployeeAttendanceDetails from "../pages/Attendance/EmployeeAttendanceDetails";
import ManualPunchAdmin from "../pages/Attendance/ManualPunchAdmin";
import BulkManualPunchAdmin from "../pages/Attendance/BulkManualPunchAdmin";
import ManualPunchApproval from "../pages/Attendance/ManualPunchApproval/ManualPunchApproval";
import UnregisteredPunches from "../pages/Attendance/UnregisteredPunches/UnregisteredPunches";
import DeviceManagement from "../pages/DeviceManagement/DeviceManagement";

// Permission/On-Duty
import PermissionManagement from "../pages/Permission/PermissionManagement";
import PermissionApprovals from "../pages/Permission/PermissionApproval/PermissionApprovals";
import PermissionReport from "../pages/Permission/PermissionReport/PermissionReport";
import PermissionSettings from "../pages/Permission/PermissionSettings/PermissionSettings";
import SalaryCalculationSettings from "../pages/Salary/SalaryCalculationSettings/SalaryCalculationSettings";
import BonusCalculation from "../pages/Salary/Salary/Bonus/BonusCalculation";
import PaymentDistribution from "../pages/Salary/PaymentDistribution/PaymentDistribution";
import ReportsOverview from "../pages/ReportsOverview/Reports";
import WorkValidationReport from "../pages/ReportsOverview/WorkValidationReport/WorkValidationReport";
import AutomaticReport from "../pages/ReportsOverview/AutomaticReport/AutomaticReport";
import AbsenteeismReport from "../pages/ReportsOverview/AbsenteeismReport/AbsenteeismReport";
import ManualAttendanceReport from "../pages/ReportsOverview/ManualAttendanceReport/ManualAttendanceReport";
import CurrentSalaryReport from "../pages/ReportsOverview/CurrentSalaryReport/CurrentSalaryReport";
import AllowanceDeductionReport from "../pages/ReportsOverview/AllowanceDeductionReport/AllowanceDeductionReport";

import { LoginScreen } from "../pages/Auth/Login/Login";
import { ProtectedRoute } from "./ProtectedRoute";
import { PermissionRoute } from "./PermissionRoute";
import { ENTITY, OP, perm, EMPLOYEE_VIEW_SCOPES } from "../constants/permissions";

// Superadmin
import WebsiteSettings from "../pages/superadmin/WebsiteSettings/WebsiteSettings";
import Roles from "../pages/superadmin/Roles/Roles";
import EntityOperationSetup from "../pages/superadmin/EntityOperationSetup/EntityOperationSetup";
import RolePermission from "../pages/superadmin/RolePermission1/RolePermission";
import AccessRoles from "../pages/superadmin/AccessRoles/AccessRoles";
import CronJobs from "../pages/superadmin/CronJobs/CronJobs";


export function AppRoutes() {
  const router = createBrowserRouter([
    {
      element: <LoginGuard />,
      children: [
        { path: "login", element: <LoginScreen /> },
        { path: "forgot-password", element: <ForgotPassword /> },
        { path: "reset-password", element: <ResetPassword /> },
      ],
    },
    { path: "home", element: <HomeScreen /> },
    { path: "unauthorized", element: <Unauthorized /> },
    {
      element: <ProtectedRoute />,
      children: [
        {
          element: <Layout />,
          children: [
            {
              path: "",
              element: (
                <PermissionRoute permission={perm(ENTITY.DASHBOARD, OP.VIEW_ALL)}>
                  <Dashboard />
                </PermissionRoute>
              ),
            },
            {
              path: "dashboard/:sectionKey",
              element: (
                <PermissionRoute permission={perm(ENTITY.DASHBOARD, OP.VIEW_ALL)}>
                  <DashboardSectionFullPage />
                </PermissionRoute>
              ),
            },
            {
              path: "hr-overview",
              element: (
                <PermissionRoute permission={perm(ENTITY.HR_OVERVIEW, OP.VIEW_ALL)}>
                  <HrOverview />
                </PermissionRoute>
              ),
            },
            {
              path: "performance-dashboard",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.PERFORMANCE_DASHBOARD, OP.VIEW_ALL), perm(ENTITY.DASHBOARD, OP.VIEW_ALL), "WORKER:VIEW_ALL"]}>
                  <PerformanceDashboard />
                </PermissionRoute>
              ),
            },
            { path: "profile", element: <Profile /> },
            { path: "change-password", element: <ChangePassword /> },
            {
              path: "reports",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.REPORT_AUTOMATIC, OP.VIEW_ALL), perm(ENTITY.REPORT_ABSENTEEISM, OP.VIEW_ALL), perm(ENTITY.REPORT_WORK_VALIDATION, OP.VIEW_ALL), perm(ENTITY.REPORT_MANUAL_ATTENDANCE, OP.VIEW_ALL), perm(ENTITY.REPORT_CURRENT_SALARY, OP.VIEW_ALL), perm(ENTITY.REPORT_ALLOWANCE_DEDUCTION, OP.VIEW_ALL), perm(ENTITY.ATTENDANCE, OP.VIEW_ALL), perm(ENTITY.OVERTIME, OP.VIEW_ALL), perm(ENTITY.LEAVE, OP.VIEW_ALL), perm(ENTITY.ON_DUTY, OP.VIEW_ALL), perm(ENTITY.DASHBOARD, OP.VIEW_ALL), perm(ENTITY.HR_OVERVIEW, OP.VIEW_ALL), "WORKER:VIEW_ALL"]}>
                  <ReportsOverview />
                </PermissionRoute>
              ),
            },
            {
              path: "reports/work-validation",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.REPORT_WORK_VALIDATION, OP.VIEW_ALL), perm(ENTITY.ATTENDANCE, OP.VIEW_ALL), perm(ENTITY.DASHBOARD, OP.VIEW_ALL), perm(ENTITY.HR_OVERVIEW, OP.VIEW_ALL), "WORKER:VIEW_ALL"]}>
                  <WorkValidationReport />
                </PermissionRoute>
              ),
            },
            {
              path: "reports/automatic-report",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.REPORT_AUTOMATIC, OP.VIEW_ALL), perm(ENTITY.ATTENDANCE, OP.VIEW_ALL), perm(ENTITY.DASHBOARD, OP.VIEW_ALL), perm(ENTITY.HR_OVERVIEW, OP.VIEW_ALL)]}>
                  <AutomaticReport />
                </PermissionRoute>
              ),
            },
            {
              path: "reports/absenteeism-report",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.REPORT_ABSENTEEISM, OP.VIEW_ALL), perm(ENTITY.ATTENDANCE, OP.VIEW_ALL), perm(ENTITY.DASHBOARD, OP.VIEW_ALL), perm(ENTITY.HR_OVERVIEW, OP.VIEW_ALL)]}>
                  <AbsenteeismReport />
                </PermissionRoute>
              ),
            },
            {
              path: "reports/manual-attendance-report",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.REPORT_MANUAL_ATTENDANCE, OP.VIEW_ALL), perm(ENTITY.ATTENDANCE, OP.VIEW_ALL), perm(ENTITY.DASHBOARD, OP.VIEW_ALL), perm(ENTITY.HR_OVERVIEW, OP.VIEW_ALL)]}>
                  <ManualAttendanceReport />
                </PermissionRoute>
              ),
            },
            {
              path: "reports/current-salary-detail-report",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.REPORT_CURRENT_SALARY, OP.VIEW_ALL), perm(ENTITY.SALARY, OP.VIEW_ALL), perm(ENTITY.ATTENDANCE, OP.VIEW_ALL), perm(ENTITY.DASHBOARD, OP.VIEW_ALL), perm(ENTITY.HR_OVERVIEW, OP.VIEW_ALL)]}>
                  <CurrentSalaryReport />
                </PermissionRoute>
              ),
            },
            {
              path: "reports/allowance-deduction-report",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.REPORT_ALLOWANCE_DEDUCTION, OP.VIEW_ALL), perm(ENTITY.SALARY, OP.VIEW_ALL), perm(ENTITY.ALLOWANCE_DEDUCTION, OP.VIEW_ALL), perm(ENTITY.ATTENDANCE, OP.VIEW_ALL), perm(ENTITY.DASHBOARD, OP.VIEW_ALL), perm(ENTITY.HR_OVERVIEW, OP.VIEW_ALL)]}>
                  <AllowanceDeductionReport />
                </PermissionRoute>
              ),
            },
            {
              path: "employee",
              element: (
                <PermissionRoute permissionsAny={EMPLOYEE_VIEW_SCOPES}>
                  <Employee />
                </PermissionRoute>
              ),
            },
            {
              path: "employee/helper-list",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.HELPER, OP.VIEW_ALL), ...EMPLOYEE_VIEW_SCOPES]}>
                  <HelperList />
                </PermissionRoute>
              ),
            },
            {
              path: "employee/add",
              element: (
                <PermissionRoute permission={perm(ENTITY.EMPLOYEE, OP.CREATE)}>
                  <AddEmployeeModal />
                </PermissionRoute>
              ),
            },
            {
              path: "employee/log-performance",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.PERFORMANCE_LOG, OP.CREATE), "WORKER:APPLY"]}>
                  <LogPerformance />
                </PermissionRoute>
              ),
            },
            {
              path: "employee/view/:empNo",
              element: (
                <PermissionRoute permissionsAny={EMPLOYEE_VIEW_SCOPES}>
                  <ViewEmployee />
                </PermissionRoute>
              ),
            },
            {
              path: "employee/:employeeId/exit-process",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.EXIT_PROCESS, OP.VIEW_ALL), ...EMPLOYEE_VIEW_SCOPES]}>
                  <ExitProcess />
                </PermissionRoute>
              ),
            },
            {
              path: "employee/:employeeId/exit-process/:exitId/settlement",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.EXIT_PROCESS, OP.VIEW_ALL), ...EMPLOYEE_VIEW_SCOPES]}>
                  <Settlement />
                </PermissionRoute>
              ),
            },
            {
              path: "employee/exitprocess/apply-resignation",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.EXIT_PROCESS, OP.APPLY), perm(ENTITY.EMPLOYEE, OP.UPDATE_OWN)]}>
                  <ApplyResignation />
                </PermissionRoute>
              ),
            },
            {
              path: "employee/exitprocess/resignation-approvals",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.EXIT_PROCESS, OP.APPROVE), perm(ENTITY.EMPLOYEE, OP.APPROVE)]}>
                  <ResignationApprovals />
                </PermissionRoute>
              ),
            },
            {
              path: "employee/promotion",
              element: (
                <PermissionRoute permission={perm(ENTITY.EMPLOYEE, OP.UPDATE)}>
                  <Promotion />
                </PermissionRoute>
              ),
            },
            {
              path: "employee/grade-assignment",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.GRADE_ASSIGNMENT, OP.VIEW_ALL), perm(ENTITY.EMPLOYEE, OP.VIEW_ALL)]}>
                  <GradeAssignment />
                </PermissionRoute>
              ),
            },
            {
              path: "employee/worker-promotion",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.WORKER_PROMOTION, OP.VIEW), perm(ENTITY.WORKER_PROMOTION, OP.VIEW_ALL), perm(ENTITY.WORKER_PROMOTION, OP.APPROVE), perm(ENTITY.WORKER_PROMOTION, OP.REVIEW), perm(ENTITY.WORKER_PROMOTION, OP.CREATE), perm(ENTITY.WEBSITE_SETTINGS, OP.VIEW_ALL)]}>
                  <WorkerGradePromotion />
                </PermissionRoute>
              ),
            },
            {
              path: "worker-promotion",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.WORKER_PROMOTION, OP.VIEW), perm(ENTITY.WORKER_PROMOTION, OP.VIEW_ALL), perm(ENTITY.WORKER_PROMOTION, OP.APPROVE), perm(ENTITY.WORKER_PROMOTION, OP.REVIEW), perm(ENTITY.WORKER_PROMOTION, OP.CREATE), perm(ENTITY.WEBSITE_SETTINGS, OP.VIEW_ALL)]}>
                  <WorkerGradePromotion />
                </PermissionRoute>
              ),
            },
            {
              path: "employee/worker-promotion/initiate",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.WORKER_PROMOTION, OP.CREATE), perm(ENTITY.WORKER_PROMOTION, OP.APPROVE), perm(ENTITY.WORKER_PROMOTION, OP.VIEW_ALL), perm(ENTITY.WEBSITE_SETTINGS, OP.VIEW_ALL)]}>
                  <InitiateWorkerPromotion />
                </PermissionRoute>
              ),
            },
            {
              path: "employee/worker-promotion/dossier/:id",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.WORKER_PROMOTION, OP.VIEW), perm(ENTITY.WORKER_PROMOTION, OP.APPROVE), perm(ENTITY.WORKER_PROMOTION, OP.VIEW_ALL), perm(ENTITY.WORKER_PROMOTION, OP.REVIEW), perm(ENTITY.WEBSITE_SETTINGS, OP.VIEW_ALL)]}>
                  <WorkerPromotionDossier />
                </PermissionRoute>
              ),
            },
            {
              path: "employee/worker-promotion/audit-history",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.WORKER_PROMOTION, OP.VIEW), perm(ENTITY.WORKER_PROMOTION, OP.VIEW_ALL), perm(ENTITY.WEBSITE_SETTINGS, OP.VIEW_ALL), perm(ENTITY.EMPLOYEE, OP.VIEW_ALL)]}>
                  <WorkerPromotionAuditHistory />
                </PermissionRoute>
              ),
            },
            {
              path: "attendance/work-management",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.MACHINE_ASSIGNMENT, OP.VIEW_ALL), "WORK_MANAGEMENT:VIEW_ALL", "WORK_MANAGEMENT:VIEW_OWN", "WORK_MANAGEMENT:CREATE", "WORK_MANAGEMENT:UPDATE", "WORK_MANAGEMENT:DELETE", "WORK_MANAGEMENT:APPROVE", "WORK_MANAGEMENT:ADMIN", perm(ENTITY.WEBSITE_SETTINGS, OP.VIEW_ALL)]}>
                  <MachineAssignment />
                </PermissionRoute>
              ),
            },
            {
              path: "work-management",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.MACHINE_ASSIGNMENT, OP.VIEW_ALL), "WORK_MANAGEMENT:VIEW_ALL", "WORK_MANAGEMENT:VIEW_OWN", "WORK_MANAGEMENT:CREATE", "WORK_MANAGEMENT:UPDATE", "WORK_MANAGEMENT:DELETE", "WORK_MANAGEMENT:APPROVE", "WORK_MANAGEMENT:ADMIN", perm(ENTITY.WEBSITE_SETTINGS, OP.VIEW_ALL)]}>
                  <MachineAssignment />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings",
              element: (
                <PermissionRoute permission={perm(ENTITY.PAYROLL_SETTINGS, OP.VIEW_ALL)}>
                  <PayrollSettings />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/job-detail",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.JOB_DETAIL, OP.VIEW_ALL), perm(ENTITY.PAYROLL_SETTINGS, OP.VIEW_ALL)]}>
                  <JobDetail />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/work-grade",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.WORK_GRADE, OP.VIEW_ALL), perm(ENTITY.PAYROLL_SETTINGS, OP.VIEW_ALL)]}>
                  <WorkGrade />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/required-man-power",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.REQUIRED_MANPOWER, OP.VIEW_ALL), perm(ENTITY.PAYROLL_SETTINGS, OP.VIEW_ALL)]}>
                  <RequiredManPowerPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/division",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.DIVISION, OP.VIEW_ALL), perm(ENTITY.PAYROLL_SETTINGS, OP.VIEW_ALL)]}>
                  <DivisionPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/department",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.DEPARTMENT, OP.VIEW_ALL), perm(ENTITY.PAYROLL_SETTINGS, OP.VIEW_ALL)]}>
                  <DepartmentPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/language",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.LANGUAGE, OP.VIEW_ALL), perm(ENTITY.PAYROLL_SETTINGS, OP.VIEW_ALL)]}>
                  <LanguagePage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/skills",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.SKILL, OP.VIEW_ALL), perm(ENTITY.PAYROLL_SETTINGS, OP.VIEW_ALL)]}>
                  <SkillsPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/recommendation",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.RECOMMENDATION, OP.VIEW_ALL), perm(ENTITY.PAYROLL_SETTINGS, OP.VIEW_ALL)]}>
                  <RecommendationPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/religion",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.RELIGION, OP.VIEW_ALL), perm(ENTITY.PAYROLL_SETTINGS, OP.VIEW_ALL)]}>
                  <ReligionPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/nationality",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.NATIONALITY, OP.VIEW_ALL), perm(ENTITY.PAYROLL_SETTINGS, OP.VIEW_ALL)]}>
                  <NationalityPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/bloodgroup",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.BLOOD_GROUP, OP.VIEW_ALL), perm(ENTITY.PAYROLL_SETTINGS, OP.VIEW_ALL)]}>
                  <BloodGroupPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/work-capacity",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.WORK_CAPACITY, OP.VIEW_ALL), perm(ENTITY.PAYROLL_SETTINGS, OP.VIEW_ALL)]}>
                  <WorkCapacityPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/designation",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.DESIGNATION, OP.VIEW_ALL), perm(ENTITY.PAYROLL_SETTINGS, OP.VIEW_ALL)]}>
                  <DesignationPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/variable",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.SALARY_VARIABLE, OP.VIEW_ALL), perm(ENTITY.PAYROLL_SETTINGS, OP.VIEW_ALL)]}>
                  <VariablePage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/shift",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.SHIFT, OP.VIEW_ALL), perm(ENTITY.PAYROLL_SETTINGS, OP.VIEW_ALL), perm(ENTITY.SHIFT, OP.ADMIN)]}>
                  <Shift />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/salarycategory",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.SALARY_CATEGORY, OP.VIEW_ALL), perm(ENTITY.PAYROLL_SETTINGS, OP.VIEW_ALL)]}>
                  <SalaryCategoryPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/rate-multiplier",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.RATE_MULTIPLIER, OP.VIEW_ALL), perm(ENTITY.PAYROLL_SETTINGS, OP.VIEW_ALL)]}>
                  <RateMultiplierPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/attendance-reward",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.ATTENDANCE_REWARD, OP.VIEW_ALL), perm(ENTITY.PAYROLL_SETTINGS, OP.VIEW_ALL)]}>
                  <AttendanceRewardPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/food-deduction",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.FOOD_DEDUCTION, OP.VIEW_ALL), perm(ENTITY.PAYROLL_SETTINGS, OP.VIEW_ALL)]}>
                  <FoodDeductionPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/travel-deduction",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.TRAVEL_DEDUCTION, OP.VIEW_ALL), perm(ENTITY.PAYROLL_SETTINGS, OP.VIEW_ALL)]}>
                  <TravelDeductionPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/travel-deduction/:id/employees",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.TRAVEL_DEDUCTION, OP.VIEW_ALL), perm(ENTITY.PAYROLL_SETTINGS, OP.VIEW_ALL)]}>
                  <TravelDeductionEmployeesPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/bonus-master",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.BONUS_MASTER, OP.VIEW_ALL), perm(ENTITY.PAYROLL_SETTINGS, OP.VIEW_ALL)]}>
                  <BonusMasterPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/educational-institutions",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.EDUCATIONAL_INSTITUTION, OP.VIEW_ALL), perm(ENTITY.PAYROLL_SETTINGS, OP.VIEW_ALL)]}>
                  <EducationalInstitutionPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/universities",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.UNIVERSITY, OP.VIEW_ALL), perm(ENTITY.PAYROLL_SETTINGS, OP.VIEW_ALL)]}>
                  <UniversitiesPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/universities/:universityId/institutions",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.EDUCATIONAL_INSTITUTION, OP.VIEW_ALL), perm(ENTITY.PAYROLL_SETTINGS, OP.VIEW_ALL)]}>
                  <EducationalInstitutionPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/kyc-category",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.KYC_CATEGORY, OP.VIEW_ALL), perm(ENTITY.PAYROLL_SETTINGS, OP.VIEW_ALL)]}>
                  <KycCategoryPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/machine",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.MACHINE, OP.VIEW_ALL), perm(ENTITY.PAYROLL_SETTINGS, OP.VIEW_ALL)]}>
                  <MachinePage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/banklisting",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.BANK, OP.VIEW_ALL), perm(ENTITY.PAYROLL_SETTINGS, OP.VIEW_ALL)]}>
                  <BankListingPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/banks/:bankId/branches",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.BANK_BRANCH, OP.VIEW_ALL), perm(ENTITY.PAYROLL_SETTINGS, OP.VIEW_ALL)]}>
                  <BankBranchPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/company",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.COMPANY, OP.VIEW_ALL), perm(ENTITY.PAYROLL_SETTINGS, OP.VIEW_ALL)]}>
                  <CompanyPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/company/:companyId/bank-accounts",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.COMPANY_BANK_ACCOUNT, OP.VIEW_ALL), perm(ENTITY.PAYROLL_SETTINGS, OP.VIEW_ALL)]}>
                  <CompanyBankAccountPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/location/countries",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.COUNTRY, OP.VIEW_ALL), perm(ENTITY.PAYROLL_SETTINGS, OP.VIEW_ALL)]}>
                  <CountryPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/location/countries/:countryId/states",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.STATE, OP.VIEW_ALL), perm(ENTITY.PAYROLL_SETTINGS, OP.VIEW_ALL)]}>
                  <StatePage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/location/countries/:countryId/states/:stateId/districts",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.DISTRICT, OP.VIEW_ALL), perm(ENTITY.PAYROLL_SETTINGS, OP.VIEW_ALL)]}>
                  <DistrictPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/previous-employers",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.PREVIOUS_EMPLOYER, OP.VIEW_ALL), perm(ENTITY.PAYROLL_SETTINGS, OP.VIEW_ALL)]}>
                  <PreviousEmployerPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/branch",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.BRANCH, OP.VIEW_ALL), perm(ENTITY.PAYROLL_SETTINGS, OP.VIEW_ALL)]}>
                  <BranchPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/accommodation",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.ACCOMMODATION, OP.VIEW_ALL), perm(ENTITY.PAYROLL_SETTINGS, OP.VIEW_ALL)]}>
                  <AccommodationPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/benefits-norms",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.BENEFITS_NORM, OP.VIEW_ALL), perm(ENTITY.PAYROLL_SETTINGS, OP.VIEW_ALL)]}>
                  <BenefitsNormsPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/devices",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.ATTENDANCE_DEVICE, OP.VIEW), perm(ENTITY.PAYROLL_SETTINGS, OP.VIEW_ALL)]}>
                  <DeviceManagement />
                </PermissionRoute>
              ),
            },
            {
              path: "salary",
              element: (
                <PermissionRoute permissionsAny={[
                  perm(ENTITY.SALARY, OP.VIEW_ALL),
                  perm(ENTITY.SALARY_ASSIGNMENT, OP.VIEW_ALL),
                  perm(ENTITY.SALARY_ASSIGNMENT, OP.VIEW_OWN),
                  perm(ENTITY.PAYROLL_RUN, OP.VIEW_ALL),
                  perm(ENTITY.PAYROLL_RUN, OP.CREATE),
                  perm(ENTITY.PAYSLIP, OP.VIEW_ALL),
                  perm(ENTITY.PAYSLIP, OP.VIEW_OWN),
                  perm(ENTITY.BONUS, OP.VIEW_ALL),
                  perm(ENTITY.BONUS, OP.CREATE),
                  perm(ENTITY.LOAN, OP.VIEW_ALL),
                  perm(ENTITY.LOAN, OP.VIEW_OWN),
                  perm(ENTITY.ALLOWANCE_DEDUCTION, OP.VIEW_ALL),
                  perm(ENTITY.ALLOWANCE_DEDUCTION, OP.CREATE),
                  perm(ENTITY.IT_DECLARATION, OP.VIEW_ALL),
                  perm(ENTITY.IT_DECLARATION, OP.APPROVE),
                  perm(ENTITY.SALARY_ABSTRACT, OP.VIEW_ALL),
                  perm(ENTITY.PAYMENT_DISTRIBUTION, OP.VIEW_ALL),
                ]}>
                  <SalaryDashboard />
                </PermissionRoute>
              ),
            },
            {
              path: "salary/payment-distribution",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.PAYMENT_DISTRIBUTION, OP.VIEW_ALL), perm(ENTITY.PAYMENT_DISTRIBUTION, OP.CREATE)]}>
                  <PaymentDistribution />
                </PermissionRoute>
              ),
            },
            {
              path: "salary/bonus",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.BONUS, OP.VIEW_ALL), perm(ENTITY.BONUS, OP.CREATE)]}>
                  <BonusCalculation />
                </PermissionRoute>
              ),
            },
            {
              path: "salary/assignment",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.SALARY_ASSIGNMENT, OP.VIEW_ALL), perm(ENTITY.SALARY_ASSIGNMENT, OP.VIEW_OWN)]}>
                  <SalaryAssignment />
                </PermissionRoute>
              ),
            },
            {
              path: "salary/assignment/add",
              element: (
                <PermissionRoute permission={perm(ENTITY.SALARY_ASSIGNMENT, OP.CREATE)}>
                  <AddSalaryAssignment />
                </PermissionRoute>
              ),
            },
            {
              path: "salary/assignment/increment",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.SALARY_INCREMENT, OP.CREATE), perm(ENTITY.SALARY_ASSIGNMENT, OP.CREATE)]}>
                  <AddSalaryIncrement />
                </PermissionRoute>
              ),
            },
            {
              path: "salary/assignment/audit",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.SALARY_AUDIT, OP.VIEW_ALL), perm(ENTITY.SALARY_ASSIGNMENT, OP.VIEW_ALL), perm(ENTITY.SALARY_ASSIGNMENT, OP.VIEW_OWN)]}>
                  <SalaryAuditLogs />
                </PermissionRoute>
              ),
            },
            {
              path: "salary/assignment/approvals",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.SALARY_ASSIGNMENT, OP.APPROVE), perm(ENTITY.SALARY_ASSIGNMENT, OP.VIEW_ALL)]}>
                  <SalaryAssignmentApprovals />
                </PermissionRoute>
              ),
            },
            {
              path: "salary/it-declaration-approvals",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.IT_DECLARATION, OP.APPROVE), perm(ENTITY.IT_DECLARATION, OP.VIEW_ALL), perm(ENTITY.SALARY_ASSIGNMENT, OP.APPROVE), perm(ENTITY.SALARY_ASSIGNMENT, OP.VIEW_ALL)]}>
                  <ItApprovals />
                </PermissionRoute>
              ),
            },
            {
              path: "salary/calculation",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.PAYROLL_RUN, OP.VIEW_ALL), perm(ENTITY.PAYROLL_RUN, OP.CREATE)]}>
                  <SalaryCalculation />
                </PermissionRoute>
              ),
            },
            {
              path: "salary/payroll-runs",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.PAYROLL_RUN, OP.VIEW_ALL), perm(ENTITY.PAYROLL_RUN, OP.CREATE)]}>
                  <PayrollRuns />
                </PermissionRoute>
              ),
            },
            {
              path: "salary/loans",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.LOAN, OP.VIEW_ALL), perm(ENTITY.LOAN, OP.VIEW_OWN), perm(ENTITY.LOAN, OP.CREATE)]}>
                  <Loans />
                </PermissionRoute>
              ),
            },
            {
              path: "salary/loans/record",
              element: (
                <PermissionRoute permission={perm(ENTITY.LOAN, OP.CREATE)}>
                  <RecordLoan />
                </PermissionRoute>
              ),
            },
            {
              path: "salary/loans/types",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.LOAN, OP.VIEW_ALL), perm(ENTITY.LOAN, OP.VIEW_OWN)]}>
                  <ManageLoanTypes />
                </PermissionRoute>
              ),
            },
            {
              path: "salary/loans/record-payment/:id",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.LOAN, OP.CREATE), perm(ENTITY.LOAN, OP.VIEW_ALL)]}>
                  <RecordManualPayment />
                </PermissionRoute>
              ),
            },
            {
              // The month's wage bill grouped by department / division / branch / category.
              // Gated on the same authorities as payslip viewing: it is aggregate pay data.
              path: "salary/abstract",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.SALARY_ABSTRACT, OP.VIEW_ALL), perm(ENTITY.PAYSLIP, OP.VIEW_ALL), "PROCESS_PAYROLL", "APPROVE_PAYROLL"]}>
                  <SalaryAbstract />
                </PermissionRoute>
              ),
            },
            {
              path: "salary/payslips",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.PAYSLIP, OP.VIEW_ALL), perm(ENTITY.PAYSLIP, OP.VIEW_OWN)]}>
                  <Payslips />
                </PermissionRoute>
              ),
            },
            {
              path: "salary/allowance-deduction",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.ALLOWANCE_DEDUCTION, OP.VIEW_ALL), perm(ENTITY.ALLOWANCE_DEDUCTION, OP.CREATE)]}>
                  <AllowanceAndDeduction />
                </PermissionRoute>
              ),
            },
            {
              path: "salary/allowance-deduction/add-assign",
              element: (
                <PermissionRoute permission={perm(ENTITY.ALLOWANCE_DEDUCTION, OP.CREATE)}>
                  <AssignAllowanceAndDeduction />
                </PermissionRoute>
              ),
            },


            {
              path: "overtime",
              element: (
                <PermissionRoute permission={perm(ENTITY.OVERTIME, OP.VIEW_OWN)}>
                  <Overtime />
                </PermissionRoute>
              ),
            },
            {
              path: "overtime/approvals",
              element: (
                <PermissionRoute permission={perm(ENTITY.OVERTIME, OP.VIEW_ALL)}>
                  <OvertimeApprovals />
                </PermissionRoute>
              ),
            },
            {
              path: "overtime/report",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.OVERTIME_REPORT, OP.VIEW_ALL), perm(ENTITY.OVERTIME, OP.VIEW_ALL)]}>
                  <OvertimeReport />
                </PermissionRoute>
              ),
            },
            {
              path: "overtime/payment",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.OVERTIME_PAYMENT, OP.VIEW_ALL), perm(ENTITY.OVERTIME_PAYMENT, OP.CREATE), perm(ENTITY.OVERTIME, OP.VIEW_ALL), perm(ENTITY.OVERTIME, OP.APPROVE), perm(ENTITY.SALARY_ASSIGNMENT, OP.VIEW_ALL), "PAYROLL:VIEW_ALL"]}>
                  <OvertimePayment />
                </PermissionRoute>
              ),
            },
            {
              path: "leave/apply",
              element: (
                <PermissionRoute permission={perm(ENTITY.LEAVE, OP.APPLY)}>
                  <LeaveApply />
                </PermissionRoute>
              ),
            },
            {
              path: "leave/balances",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.LEAVE_BALANCE, OP.VIEW_OWN), perm(ENTITY.LEAVE_BALANCE, OP.VIEW_ALL), perm(ENTITY.LEAVE, OP.VIEW_OWN)]}>
                  <LeaveBalances />
                </PermissionRoute>
              ),
            },
            {
              path: "leave/approvals",
              element: (
                <PermissionRoute permission={perm(ENTITY.LEAVE, OP.APPROVE)}>
                  <LeaveApprovalsPage />
                </PermissionRoute>
              ),
            },
            {
              path: "leave/calendar",
              element: (
                <PermissionRoute permission={perm(ENTITY.LEAVE, OP.VIEW_OWN)}>
                  <LeaveCalendar />
                </PermissionRoute>
              ),
            },
            {
              path: "leave/holidays",
              element: (
                <PermissionRoute permission={perm(ENTITY.HOLIDAY, OP.VIEW_ALL)}>
                  <HolidayCalendar />
                </PermissionRoute>
              ),
            },
            {
              path: "leave/earned-leave",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.EARNED_LEAVE, OP.VIEW_ALL), perm(ENTITY.LEAVE, OP.VIEW_ALL), perm(ENTITY.LEAVE, OP.VIEW_OWN), perm(ENTITY.LEAVE, OP.APPLY), "PAYROLL:VIEW_ALL"]}>
                  <EarnedLeave />
                </PermissionRoute>
              ),
            },
            {
              path: "leave/settings",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.LEAVE_TYPE, OP.CREATE), perm(ENTITY.LEAVE_TYPE, OP.VIEW_ALL)]}>
                  <LeaveSettings />
                </PermissionRoute>
              ),
            },
            {
              path: "leave/report",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.LEAVE_REPORT, OP.VIEW_ALL), perm(ENTITY.LEAVE, OP.VIEW_OWN), perm(ENTITY.LEAVE, OP.VIEW_ALL)]}>
                  <LeaveReport />
                </PermissionRoute>
              ),
            },
            {
              path: "attendance",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.ATTENDANCE, OP.VIEW_OWN), perm(ENTITY.ATTENDANCE, OP.VIEW_ALL)]}>
                  <Attendance />
                </PermissionRoute>
              ),
            },
            {
              path: "attendance/register",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.ATTENDANCE_REGISTER, OP.VIEW_ALL), perm(ENTITY.ATTENDANCE, OP.ADMIN)]}>
                  <AttendanceRegister />
                </PermissionRoute>
              ),
            },
            {
              path: "attendance/monthly-summary",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.MONTHLY_SUMMARY, OP.VIEW_ALL), perm(ENTITY.ATTENDANCE, OP.ADMIN)]}>
                  <MonthlySummary />
                </PermissionRoute>
              ),
            },
            {
              path: "attendance/decide",
              element: (
                <PermissionRoute permission={perm(ENTITY.ATTENDANCE, OP.ADMIN)}>
                  <AttendanceDecide />
                </PermissionRoute>
              ),
            },
            {
              path: "attendance/details/:empId",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.ATTENDANCE, OP.VIEW_ALL), perm(ENTITY.ATTENDANCE, OP.ADMIN)]}>
                  <EmployeeAttendanceDetails />
                </PermissionRoute>
              ),
            },
            {
              path: "attendance/manual-punch",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.MANUAL_PUNCH, OP.CREATE), perm(ENTITY.MANUAL_PUNCH, OP.VIEW), perm(ENTITY.ATTENDANCE, OP.ADMIN)]}>
                  <ManualPunchAdmin />
                </PermissionRoute>
              ),
            },
            {
              path: "attendance/manual-punch/bulk",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.MANUAL_PUNCH, OP.CREATE), perm(ENTITY.ATTENDANCE, OP.ADMIN)]}>
                  <BulkManualPunchAdmin />
                </PermissionRoute>
              ),
            },
            {
              path: "attendance/manual-punch/approvals",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.MANUAL_PUNCH, OP.APPROVE), perm(ENTITY.MANUAL_PUNCH, OP.VIEW), perm(ENTITY.ATTENDANCE, OP.ADMIN)]}>
                  <ManualPunchApproval />
                </PermissionRoute>
              ),
            },
            {
              path: "attendance/unregistered-punches",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.UNREGISTERED_PUNCH, OP.VIEW_ALL), perm(ENTITY.ATTENDANCE, OP.VIEW_ALL), perm(ENTITY.ATTENDANCE, OP.ADMIN), perm(ENTITY.ATTENDANCE_DEVICE, OP.VIEW), perm(ENTITY.WEBSITE_SETTINGS, OP.VIEW_ALL)]}>
                  <UnregisteredPunches />
                </PermissionRoute>
              ),
            },
            {
              path: "permission",
              element: (
                <PermissionRoute permission={perm(ENTITY.ON_DUTY, OP.APPLY)}>
                  <PermissionManagement />
                </PermissionRoute>
              ),
            },
            {
              path: "permission/approvals",
              element: (
                <PermissionRoute permission={perm(ENTITY.ON_DUTY, OP.APPROVE)}>
                  <PermissionApprovals />
                </PermissionRoute>
              ),
            },
            {
              path: "permission/report",
              element: (
                <PermissionRoute permission={perm(ENTITY.ON_DUTY, OP.VIEW_ALL)}>
                  <PermissionReport />
                </PermissionRoute>
              ),
            },
            {
              path: "permission/settings",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.PERMISSION_SETTINGS, OP.VIEW_ALL), perm(ENTITY.PAYROLL_SETTINGS, OP.VIEW_ALL)]}>
                  <PermissionSettings />
                </PermissionRoute>
              ),
            },
            {
              path: "salary/calculation-settings",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.SALARY_CALCULATION_SETTINGS, OP.VIEW_ALL), perm(ENTITY.PAYROLL_SETTINGS, OP.VIEW_ALL)]}>
                  <SalaryCalculationSettings />
                </PermissionRoute>
              ),
            },
            {
              path: "shift/roster",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.SHIFT_ROSTER, OP.VIEW_ALL), perm(ENTITY.SHIFT, OP.VIEW_ALL)]}>
                  <ShiftRoster />
                </PermissionRoute>
              ),
            },
            {
              path: "attendance/devices",
              element: (
                <PermissionRoute permission={perm(ENTITY.ATTENDANCE_DEVICE, OP.VIEW)}>
                  <DeviceManagement />
                </PermissionRoute>
              ),
            },
            {
              path: "shift/bulk-assign",
              element: (
                <PermissionRoute permissionsAny={[perm(ENTITY.SHIFT, OP.CREATE), perm(ENTITY.SHIFT, OP.ASSIGN)]}>
                  <BulkAssignShift />
                </PermissionRoute>
              ),
            },
            // Superadmin Routes
            {
              path: "superadmin/website-settings",
              element: (
                <PermissionRoute permission={perm(ENTITY.WEBSITE_SETTINGS, OP.VIEW_ALL)}>
                  <WebsiteSettings />
                </PermissionRoute>
              ),
            },
            {
              path: "superadmin/roles",
              element: (
                <PermissionRoute permission={perm(ENTITY.WEBSITE_SETTINGS, OP.VIEW_ALL)}>
                  <Roles />
                </PermissionRoute>
              ),
            },
            {
              path: "superadmin/entity",
              element: <Navigate to="/superadmin/entity-operation-setup?step=1" replace />,
            },
            {
              path: "superadmin/operation",
              element: <Navigate to="/superadmin/entity-operation-setup?step=2" replace />,
            },
            {
              path: "superadmin/entity-and-operation",
              element: <Navigate to="/superadmin/entity-operation-setup?step=3" replace />,
            },
            {
              path: "superadmin/entity-operation-setup",
              element: (
                <PermissionRoute permission={perm(ENTITY.WEBSITE_SETTINGS, OP.VIEW_ALL)}>
                  <EntityOperationSetup />
                </PermissionRoute>
              ),
            },
            {
              path: "superadmin/access-roles",
              element: (
                <PermissionRoute permission={perm(ENTITY.WEBSITE_SETTINGS, OP.VIEW_ALL)}>
                  <AccessRoles />
                </PermissionRoute>
              ),
            },
            {
              path: "superadmin/role-permissions-again",
              element: (
                <PermissionRoute permission={perm(ENTITY.WEBSITE_SETTINGS, OP.VIEW_ALL)}>
                  <RolePermission />
                </PermissionRoute>
              ),
            },
            {
              path: "superadmin/cron-jobs",
              element: (
                <PermissionRoute permission={perm(ENTITY.WEBSITE_SETTINGS, OP.VIEW_ALL)}>
                  <CronJobs />
                </PermissionRoute>
              ),
            },
          ],
        },

      ],
    },
    { path: "*", element: <NotFound /> },
  ]);

  return <RouterProvider router={router} />;
};

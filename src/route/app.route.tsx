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
import PendingPromotions from "../pages/Employee/Promotion/PendingPromotions";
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
import PaymentsDue from "../pages/Salary/Salary/PaymentsDue/PaymentsDue";
import EmployeeMonthPage from "../pages/Salary/Salary/EmployeeMonth/EmployeeMonthPage";
import HelpPage from "../pages/Help/HelpPage";
import PayrollProcessList from "../pages/Salary/Salary/PayrollProcess/PayrollProcessList";
import PayrollProcessBatch from "../pages/Salary/Salary/PayrollProcess/PayrollProcessBatch";
import ItApprovals from "../pages/Salary/ItPoi/ItApprovals";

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
import TaskPage from "../pages/PayrollSettings/GradeMaster/Task/Task";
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
import MachineControl from "../pages/DeviceManagement/MachineControl/MachineControl";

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
import TaskWorkReport from "../pages/ReportsOverview/TaskWorkReport/TaskWorkReport";
import AutomaticReport from "../pages/ReportsOverview/AutomaticReport/AutomaticReport";
import AbsenteeismReport from "../pages/ReportsOverview/AbsenteeismReport/AbsenteeismReport";
import ManualAttendanceReport from "../pages/ReportsOverview/ManualAttendanceReport/ManualAttendanceReport";
import CurrentSalaryReport from "../pages/ReportsOverview/CurrentSalaryReport/CurrentSalaryReport";
import AllowanceDeductionReport from "../pages/ReportsOverview/AllowanceDeductionReport/AllowanceDeductionReport";
import WorkGradeReport from "../pages/ReportsOverview/WorkGradeReport/WorkGradeReport";
import WeekOffReport from "../pages/ReportsOverview/WeekOffReport/WeekOffReport";
import BusTravelReport from "../pages/ReportsOverview/BusTravelReport/BusTravelReport";
import SalaryReport from "../pages/ReportsOverview/SalaryReport/SalaryReport";
import PayrollDocuments from "../pages/ReportsOverview/PayrollDocuments/PayrollDocuments";
import PayslipPrint from "../pages/ReportsOverview/PayslipPrint/PayslipPrint";

import { LoginScreen } from "../pages/Auth/Login/Login";
import { ProtectedRoute } from "./ProtectedRoute";
import { PermissionRoute } from "./PermissionRoute";
import { HomeRoute } from "./HomeRoute";

// Superadmin
import WebsiteSettings from "../pages/superadmin/WebsiteSettings/WebsiteSettings";
import Roles from "../pages/superadmin/Roles/Roles";
import EntityOperationSetup from "../pages/superadmin/EntityOperationSetup/EntityOperationSetup";
import RolePermission from "../pages/superadmin/RolePermission1/RolePermission";
import AccessRoles from "../pages/superadmin/AccessRoles/AccessRoles";
import CronJobs from "../pages/superadmin/CronJobs/CronJobs";
import ChangeHistory from "../pages/superadmin/ChangeHistory/ChangeHistory";
import SupportAccounts from "../pages/superadmin/SupportAccounts/SupportAccounts";
import LockedSignIns from "../pages/superadmin/LockedSignIns/LockedSignIns";
import { AccountRoute } from "./AccountRoute";
import { canViewChangeHistory, isFullSupport, isSupport } from "../utils/account";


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
                <HomeRoute>
                  <Dashboard />
                </HomeRoute>
              ),
            },
            {
              path: "dashboard/:sectionKey",
              element: (
                <PermissionRoute page="dashboard/:sectionKey">
                  <DashboardSectionFullPage />
                </PermissionRoute>
              ),
            },
            {
              path: "hr-overview",
              element: (
                <PermissionRoute page="hr-overview">
                  <HrOverview />
                </PermissionRoute>
              ),
            },
            {
              path: "reports/work-performance",
              element: (
                <PermissionRoute page="reports/work-performance">
                  <PerformanceDashboard />
                </PermissionRoute>
              ),
            },
            // The report's earlier address, kept for bookmarks.
            { path: "performance-dashboard", element: <Navigate to="/reports/work-performance" replace /> },
            {
              path: "profile",
              element: (
                <AccountRoute allow={(user) => !isSupport(user)}>
                  <Profile />
                </AccountRoute>
              ),
            },
            {
              path: "superadmin/change-history",
              element: (
                <AccountRoute allow={canViewChangeHistory}>
                  <ChangeHistory />
                </AccountRoute>
              ),
            },
            {
              path: "superadmin/support-accounts",
              element: (
                <AccountRoute allow={isFullSupport}>
                  <SupportAccounts />
                </AccountRoute>
              ),
            },
            {
              path: "superadmin/locked-sign-ins",
              element: (
                <PermissionRoute page="superadmin/locked-sign-ins">
                  <LockedSignIns />
                </PermissionRoute>
              ),
            },
            { path: "change-password", element: <ChangePassword /> },
            {
              path: "reports",
              element: (
                <PermissionRoute page="reports">
                  <ReportsOverview />
                </PermissionRoute>
              ),
            },
            {
              path: "reports/task-work",
              element: (
                <PermissionRoute page="reports/task-work">
                  <TaskWorkReport />
                </PermissionRoute>
              ),
            },
            {
              path: "reports/work-validation",
              element: (
                <PermissionRoute page="reports/work-validation">
                  <WorkValidationReport />
                </PermissionRoute>
              ),
            },
            {
              path: "reports/automatic-report",
              element: (
                <PermissionRoute page="reports/automatic-report">
                  <AutomaticReport />
                </PermissionRoute>
              ),
            },
            {
              path: "reports/absenteeism-report",
              element: (
                <PermissionRoute page="reports/absenteeism-report">
                  <AbsenteeismReport />
                </PermissionRoute>
              ),
            },
            {
              path: "reports/manual-attendance-report",
              element: (
                <PermissionRoute page="reports/manual-attendance-report">
                  <ManualAttendanceReport />
                </PermissionRoute>
              ),
            },
            {
              path: "reports/current-salary-detail-report",
              element: (
                <PermissionRoute page="reports/current-salary-detail-report">
                  <CurrentSalaryReport />
                </PermissionRoute>
              ),
            },
            {
              path: "reports/allowance-deduction-report",
              element: (
                <PermissionRoute page="reports/allowance-deduction-report">
                  <AllowanceDeductionReport />
                </PermissionRoute>
              ),
            },
            {
              path: "reports/week-off-report",
              element: (
                <PermissionRoute page="reports/week-off-report">
                  <WeekOffReport />
                </PermissionRoute>
              ),
            },
            {
              path: "reports/bus-travel-report",
              element: (
                <PermissionRoute page="reports/bus-travel-report">
                  <BusTravelReport />
                </PermissionRoute>
              ),
            },
            {
              path: "reports/work-grade-report",
              element: (
                <PermissionRoute page="reports/work-grade-report">
                  <WorkGradeReport />
                </PermissionRoute>
              ),
            },
            {
              path: "reports/payroll-documents",
              element: (
                <PermissionRoute page="reports/payroll-documents">
                  <PayrollDocuments />
                </PermissionRoute>
              ),
            },
            {
              path: "reports/payslip-print",
              element: (
                <PermissionRoute page="reports/payslip-print">
                  <PayslipPrint />
                </PermissionRoute>
              ),
            },
            {
              path: "reports/salary-report",
              element: (
                <PermissionRoute page="reports/salary-report">
                  <SalaryReport />
                </PermissionRoute>
              ),
            },
            {
              path: "employee",
              element: (
                <PermissionRoute page="employee">
                  <Employee />
                </PermissionRoute>
              ),
            },
            {
              path: "employee/helper-list",
              element: (
                <PermissionRoute page="employee/helper-list">
                  <HelperList />
                </PermissionRoute>
              ),
            },
            {
              path: "employee/add",
              element: (
                <PermissionRoute page="employee/add">
                  <AddEmployeeModal />
                </PermissionRoute>
              ),
            },
            {
              path: "employee/log-performance",
              element: (
                <PermissionRoute page="employee/log-performance">
                  <LogPerformance />
                </PermissionRoute>
              ),
            },
            {
              path: "employee/view/:empNo",
              element: (
                <PermissionRoute page="employee/view/:empNo">
                  <ViewEmployee />
                </PermissionRoute>
              ),
            },
            {
              path: "employee/:employeeId/exit-process",
              element: (
                <PermissionRoute page="employee/:employeeId/exit-process">
                  <ExitProcess />
                </PermissionRoute>
              ),
            },
            {
              path: "employee/:employeeId/exit-process/:exitId/settlement",
              element: (
                <PermissionRoute page="employee/:employeeId/exit-process/:exitId/settlement">
                  <Settlement />
                </PermissionRoute>
              ),
            },
            {
              path: "employee/exitprocess/apply-resignation",
              element: (
                <PermissionRoute page="employee/exitprocess/apply-resignation">
                  <ApplyResignation />
                </PermissionRoute>
              ),
            },
            {
              path: "employee/exitprocess/resignation-approvals",
              element: (
                <PermissionRoute page="employee/exitprocess/resignation-approvals">
                  <ResignationApprovals />
                </PermissionRoute>
              ),
            },
            {
              path: "employee/promotion",
              element: (
                <PermissionRoute page="employee/promotion">
                  <Promotion />
                </PermissionRoute>
              ),
            },
            {
              path: "employee/promotion-approvals",
              element: (
                <PermissionRoute page="employee/promotion-approvals">
                  <PendingPromotions />
                </PermissionRoute>
              ),
            },
            {
              path: "employee/grade-assignment",
              element: (
                <PermissionRoute page="employee/grade-assignment">
                  <GradeAssignment />
                </PermissionRoute>
              ),
            },
            {
              path: "employee/worker-promotion",
              element: (
                <PermissionRoute page="employee/worker-promotion">
                  <WorkerGradePromotion />
                </PermissionRoute>
              ),
            },
            {
              path: "worker-promotion",
              element: (
                <PermissionRoute page="worker-promotion">
                  <WorkerGradePromotion />
                </PermissionRoute>
              ),
            },
            {
              path: "employee/worker-promotion/initiate",
              element: (
                <PermissionRoute page="employee/worker-promotion/initiate">
                  <InitiateWorkerPromotion />
                </PermissionRoute>
              ),
            },
            {
              path: "employee/worker-promotion/dossier/:id",
              element: (
                <PermissionRoute page="employee/worker-promotion/dossier/:id">
                  <WorkerPromotionDossier />
                </PermissionRoute>
              ),
            },
            {
              path: "employee/worker-promotion/audit-history",
              element: (
                <PermissionRoute page="employee/worker-promotion/audit-history">
                  <WorkerPromotionAuditHistory />
                </PermissionRoute>
              ),
            },
            {
              path: "attendance/work-management",
              element: (
                <PermissionRoute page="attendance/work-management">
                  <MachineAssignment />
                </PermissionRoute>
              ),
            },
            {
              path: "work-management",
              element: (
                <PermissionRoute page="work-management">
                  <MachineAssignment />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings",
              element: (
                <PermissionRoute page="payrollsettings">
                  <PayrollSettings />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/job-detail",
              element: (
                <PermissionRoute page="payrollsettings/job-detail">
                  <JobDetail />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/work-grade",
              element: (
                <PermissionRoute page="payrollsettings/work-grade">
                  <WorkGrade />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/required-man-power",
              element: (
                <PermissionRoute page="payrollsettings/required-man-power">
                  <RequiredManPowerPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/division",
              element: (
                <PermissionRoute page="payrollsettings/division">
                  <DivisionPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/department",
              element: (
                <PermissionRoute page="payrollsettings/department">
                  <DepartmentPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/language",
              element: (
                <PermissionRoute page="payrollsettings/language">
                  <LanguagePage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/skills",
              element: (
                <PermissionRoute page="payrollsettings/skills">
                  <SkillsPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/recommendation",
              element: (
                <PermissionRoute page="payrollsettings/recommendation">
                  <RecommendationPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/religion",
              element: (
                <PermissionRoute page="payrollsettings/religion">
                  <ReligionPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/nationality",
              element: (
                <PermissionRoute page="payrollsettings/nationality">
                  <NationalityPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/bloodgroup",
              element: (
                <PermissionRoute page="payrollsettings/bloodgroup">
                  <BloodGroupPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/work-capacity",
              element: (
                <PermissionRoute page="payrollsettings/work-capacity">
                  <WorkCapacityPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/designation",
              element: (
                <PermissionRoute page="payrollsettings/designation">
                  <DesignationPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/variable",
              element: (
                <PermissionRoute page="payrollsettings/variable">
                  <VariablePage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/shift",
              element: (
                <PermissionRoute page="payrollsettings/shift">
                  <Shift />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/salarycategory",
              element: (
                <PermissionRoute page="payrollsettings/salarycategory">
                  <SalaryCategoryPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/rate-multiplier",
              element: (
                <PermissionRoute page="payrollsettings/rate-multiplier">
                  <RateMultiplierPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/attendance-reward",
              element: (
                <PermissionRoute page="payrollsettings/attendance-reward">
                  <AttendanceRewardPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/food-deduction",
              element: (
                <PermissionRoute page="payrollsettings/food-deduction">
                  <FoodDeductionPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/travel-deduction",
              element: (
                <PermissionRoute page="payrollsettings/travel-deduction">
                  <TravelDeductionPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/travel-deduction/:id/employees",
              element: (
                <PermissionRoute page="payrollsettings/travel-deduction/:id/employees">
                  <TravelDeductionEmployeesPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/bonus-master",
              element: (
                <PermissionRoute page="payrollsettings/bonus-master">
                  <BonusMasterPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/educational-institutions",
              element: (
                <PermissionRoute page="payrollsettings/educational-institutions">
                  <EducationalInstitutionPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/universities",
              element: (
                <PermissionRoute page="payrollsettings/universities">
                  <UniversitiesPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/universities/:universityId/institutions",
              element: (
                <PermissionRoute page="payrollsettings/universities/:universityId/institutions">
                  <EducationalInstitutionPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/kyc-category",
              element: (
                <PermissionRoute page="payrollsettings/kyc-category">
                  <KycCategoryPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/machine",
              element: (
                <PermissionRoute page="payrollsettings/machine">
                  <MachinePage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/task",
              element: (
                <PermissionRoute page="payrollsettings/task">
                  <TaskPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/banklisting",
              element: (
                <PermissionRoute page="payrollsettings/banklisting">
                  <BankListingPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/banks/:bankId/branches",
              element: (
                <PermissionRoute page="payrollsettings/banks/:bankId/branches">
                  <BankBranchPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/company",
              element: (
                <PermissionRoute page="payrollsettings/company">
                  <CompanyPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/company/:companyId/bank-accounts",
              element: (
                <PermissionRoute page="payrollsettings/company/:companyId/bank-accounts">
                  <CompanyBankAccountPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/location/countries",
              element: (
                <PermissionRoute page="payrollsettings/location/countries">
                  <CountryPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/location/countries/:countryId/states",
              element: (
                <PermissionRoute page="payrollsettings/location/countries/:countryId/states">
                  <StatePage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/location/countries/:countryId/states/:stateId/districts",
              element: (
                <PermissionRoute page="payrollsettings/location/countries/:countryId/states/:stateId/districts">
                  <DistrictPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/previous-employers",
              element: (
                <PermissionRoute page="payrollsettings/previous-employers">
                  <PreviousEmployerPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/branch",
              element: (
                <PermissionRoute page="payrollsettings/branch">
                  <BranchPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/accommodation",
              element: (
                <PermissionRoute page="payrollsettings/accommodation">
                  <AccommodationPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/benefits-norms",
              element: (
                <PermissionRoute page="payrollsettings/benefits-norms">
                  <BenefitsNormsPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/devices",
              element: (
                <PermissionRoute page="payrollsettings/devices">
                  <DeviceManagement />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/devices/:deviceId",
              element: (
                <PermissionRoute page="payrollsettings/devices">
                  <MachineControl />
                </PermissionRoute>
              ),
            },
            {
              path: "salary",
              element: (
                <PermissionRoute page="salary">
                  <SalaryDashboard />
                </PermissionRoute>
              ),
            },
            {
              path: "salary/payment-distribution",
              element: (
                <PermissionRoute page="salary/payment-distribution">
                  <PaymentDistribution />
                </PermissionRoute>
              ),
            },
            {
              path: "salary/bonus",
              element: (
                <PermissionRoute page="salary/bonus">
                  <BonusCalculation />
                </PermissionRoute>
              ),
            },
            {
              path: "salary/assignment",
              element: (
                <PermissionRoute page="salary/assignment">
                  <SalaryAssignment />
                </PermissionRoute>
              ),
            },
            {
              path: "salary/assignment/add",
              element: (
                <PermissionRoute page="salary/assignment/add">
                  <AddSalaryAssignment />
                </PermissionRoute>
              ),
            },
            {
              path: "salary/assignment/increment",
              element: (
                <PermissionRoute page="salary/assignment/increment">
                  <AddSalaryIncrement />
                </PermissionRoute>
              ),
            },
            {
              path: "salary/assignment/audit",
              element: (
                <PermissionRoute page="salary/assignment/audit">
                  <SalaryAuditLogs />
                </PermissionRoute>
              ),
            },
            {
              path: "salary/assignment/approvals",
              element: (
                <PermissionRoute page="salary/assignment/approvals">
                  <SalaryAssignmentApprovals />
                </PermissionRoute>
              ),
            },
            {
              path: "salary/it-declaration-approvals",
              element: (
                <PermissionRoute page="salary/it-declaration-approvals">
                  <ItApprovals />
                </PermissionRoute>
              ),
            },
            {
              path: "salary/calculation",
              element: (
                <PermissionRoute page="salary/calculation">
                  <SalaryCalculation />
                </PermissionRoute>
              ),
            },
            {
              path: "salary/payments-due",
              element: (
                <PermissionRoute page="salary/payments-due">
                  <PaymentsDue />
                </PermissionRoute>
              ),
            },
            // The guide is open to every signed-in user, so it is not behind a permission.
            { path: "help", element: <HelpPage /> },
            { path: "help/:topic", element: <HelpPage /> },
            {
              path: "salary/process",
              element: (
                <PermissionRoute page="salary/process">
                  <PayrollProcessList />
                </PermissionRoute>
              ),
            },
            {
              path: "salary/employee-month",
              element: (
                <PermissionRoute page="salary/employee-month">
                  <EmployeeMonthPage />
                </PermissionRoute>
              ),
            },
            {
              path: "salary/process/:batchId",
              element: (
                <PermissionRoute page="salary/process/:batchId">
                  <PayrollProcessBatch />
                </PermissionRoute>
              ),
            },
            {
              path: "salary/payroll-runs",
              element: (
                <PermissionRoute page="salary/payroll-runs">
                  <PayrollRuns />
                </PermissionRoute>
              ),
            },
            {
              path: "salary/loans",
              element: (
                <PermissionRoute page="salary/loans">
                  <Loans />
                </PermissionRoute>
              ),
            },
            {
              path: "salary/loans/record",
              element: (
                <PermissionRoute page="salary/loans/record">
                  <RecordLoan />
                </PermissionRoute>
              ),
            },
            {
              path: "salary/loans/types",
              element: (
                <PermissionRoute page="salary/loans/types">
                  <ManageLoanTypes />
                </PermissionRoute>
              ),
            },
            {
              path: "salary/loans/record-payment/:id",
              element: (
                <PermissionRoute page="salary/loans/record-payment/:id">
                  <RecordManualPayment />
                </PermissionRoute>
              ),
            },
            {
              // The month's wage bill grouped by department / division / branch / category.
              // Gated on the same authorities as payslip viewing: it is aggregate pay data.
              path: "salary/abstract",
              element: (
                <PermissionRoute page="salary/abstract">
                  <SalaryAbstract />
                </PermissionRoute>
              ),
            },
            {
              path: "salary/payslips",
              element: (
                <PermissionRoute page="salary/payslips">
                  <Payslips />
                </PermissionRoute>
              ),
            },
            {
              path: "salary/allowance-deduction",
              element: (
                <PermissionRoute page="salary/allowance-deduction">
                  <AllowanceAndDeduction />
                </PermissionRoute>
              ),
            },
            {
              path: "salary/allowance-deduction/add-assign",
              element: (
                <PermissionRoute page="salary/allowance-deduction/add-assign">
                  <AssignAllowanceAndDeduction />
                </PermissionRoute>
              ),
            },


            {
              // "My Overtime" was removed: overtime now comes from attendance correction / manual
              // attendance. Keep the old URL working for bookmarks.
              path: "overtime",
              element: <Navigate to="/overtime/approvals" replace />,
            },
            {
              path: "overtime/approvals",
              element: (
                <PermissionRoute page="overtime/approvals">
                  <OvertimeApprovals />
                </PermissionRoute>
              ),
            },
            {
              path: "overtime/report",
              element: (
                <PermissionRoute page="overtime/report">
                  <OvertimeReport />
                </PermissionRoute>
              ),
            },
            {
              path: "overtime/payment",
              element: (
                <PermissionRoute page="overtime/payment">
                  <OvertimePayment />
                </PermissionRoute>
              ),
            },
            {
              path: "leave/apply",
              element: (
                <PermissionRoute page="leave/apply">
                  <LeaveApply />
                </PermissionRoute>
              ),
            },
            {
              path: "leave/balances",
              element: (
                <PermissionRoute page="leave/balances">
                  <LeaveBalances />
                </PermissionRoute>
              ),
            },
            {
              path: "leave/approvals",
              element: (
                <PermissionRoute page="leave/approvals">
                  <LeaveApprovalsPage />
                </PermissionRoute>
              ),
            },
            {
              path: "leave/calendar",
              element: (
                <PermissionRoute page="leave/calendar">
                  <LeaveCalendar />
                </PermissionRoute>
              ),
            },
            {
              path: "leave/holidays",
              element: (
                <PermissionRoute page="leave/holidays">
                  <HolidayCalendar />
                </PermissionRoute>
              ),
            },
            {
              path: "leave/earned-leave",
              element: (
                <PermissionRoute page="leave/earned-leave">
                  <EarnedLeave />
                </PermissionRoute>
              ),
            },
            {
              path: "leave/settings",
              element: (
                <PermissionRoute page="leave/settings">
                  <LeaveSettings />
                </PermissionRoute>
              ),
            },
            {
              path: "leave/report",
              element: (
                <PermissionRoute page="leave/report">
                  <LeaveReport />
                </PermissionRoute>
              ),
            },
            {
              path: "attendance",
              element: (
                // The "Attendance" breadcrumb on every attendance page points here, so someone
                // without their own attendance view goes on to the register (which has its own guard).
                <PermissionRoute page="attendance" redirectTo="/attendance/register">
                  <Attendance />
                </PermissionRoute>
              ),
            },
            {
              path: "attendance/register",
              element: (
                <PermissionRoute page="attendance/register">
                  <AttendanceRegister />
                </PermissionRoute>
              ),
            },
            {
              path: "attendance/monthly-summary",
              element: (
                <PermissionRoute page="attendance/monthly-summary">
                  <MonthlySummary />
                </PermissionRoute>
              ),
            },
            {
              path: "attendance/decide",
              element: (
                <PermissionRoute page="attendance/decide">
                  <AttendanceDecide />
                </PermissionRoute>
              ),
            },
            {
              path: "attendance/details/:empId",
              element: (
                <PermissionRoute page="attendance/details/:empId">
                  <EmployeeAttendanceDetails />
                </PermissionRoute>
              ),
            },
            {
              path: "attendance/manual-punch",
              element: (
                <PermissionRoute page="attendance/manual-punch">
                  <ManualPunchAdmin />
                </PermissionRoute>
              ),
            },
            {
              path: "attendance/manual-punch/bulk",
              element: (
                <PermissionRoute page="attendance/manual-punch/bulk">
                  <BulkManualPunchAdmin />
                </PermissionRoute>
              ),
            },
            {
              path: "attendance/manual-punch/approvals",
              element: (
                <PermissionRoute page="attendance/manual-punch/approvals">
                  <ManualPunchApproval />
                </PermissionRoute>
              ),
            },
            {
              path: "attendance/unregistered-punches",
              element: (
                <PermissionRoute page="attendance/unregistered-punches">
                  <UnregisteredPunches />
                </PermissionRoute>
              ),
            },
            {
              path: "permission",
              element: (
                <PermissionRoute page="permission">
                  <PermissionManagement />
                </PermissionRoute>
              ),
            },
            {
              path: "permission/approvals",
              element: (
                <PermissionRoute page="permission/approvals">
                  <PermissionApprovals />
                </PermissionRoute>
              ),
            },
            {
              path: "permission/report",
              element: (
                <PermissionRoute page="permission/report">
                  <PermissionReport />
                </PermissionRoute>
              ),
            },
            {
              path: "permission/settings",
              element: (
                <PermissionRoute page="permission/settings">
                  <PermissionSettings />
                </PermissionRoute>
              ),
            },
            {
              path: "salary/calculation-settings",
              element: (
                <PermissionRoute page="salary/calculation-settings">
                  <SalaryCalculationSettings />
                </PermissionRoute>
              ),
            },
            {
              path: "shift/roster",
              element: (
                <PermissionRoute page="shift/roster">
                  <ShiftRoster />
                </PermissionRoute>
              ),
            },
            {
              path: "attendance/devices",
              element: (
                <PermissionRoute page="attendance/devices">
                  <DeviceManagement />
                </PermissionRoute>
              ),
            },
            {
              path: "attendance/devices/:deviceId",
              element: (
                <PermissionRoute page="attendance/devices">
                  <MachineControl />
                </PermissionRoute>
              ),
            },
            {
              path: "shift/bulk-assign",
              element: (
                <PermissionRoute page="shift/bulk-assign">
                  <BulkAssignShift />
                </PermissionRoute>
              ),
            },
            // Superadmin Routes
            {
              path: "superadmin/website-settings",
              element: (
                <PermissionRoute page="superadmin/website-settings">
                  <WebsiteSettings />
                </PermissionRoute>
              ),
            },
            {
              path: "superadmin/roles",
              element: (
                <PermissionRoute page="superadmin/roles">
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
                <PermissionRoute page="superadmin/entity-operation-setup">
                  <EntityOperationSetup />
                </PermissionRoute>
              ),
            },
            {
              path: "superadmin/access-roles",
              element: (
                <PermissionRoute page="superadmin/access-roles">
                  <AccessRoles />
                </PermissionRoute>
              ),
            },
            {
              path: "superadmin/role-permissions-again",
              element: (
                <PermissionRoute page="superadmin/role-permissions-again">
                  <RolePermission />
                </PermissionRoute>
              ),
            },
            {
              path: "superadmin/cron-jobs",
              element: (
                <PermissionRoute page="superadmin/cron-jobs">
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

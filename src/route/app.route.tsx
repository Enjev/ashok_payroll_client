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
import { HomeRoute } from "./HomeRoute";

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
                <HomeRoute>
                  <Dashboard />
                </HomeRoute>
              ),
            },
            {
              path: "dashboard/:sectionKey",
              element: (
                <PermissionRoute permission={"DASHBOARD:VIEW_ALL"}>
                  <DashboardSectionFullPage />
                </PermissionRoute>
              ),
            },
            {
              path: "hr-overview",
              element: (
                <PermissionRoute permission={"HR_OVERVIEW:VIEW_ALL"}>
                  <HrOverview />
                </PermissionRoute>
              ),
            },
            {
              path: "performance-dashboard",
              element: (
                <PermissionRoute permissionsAny={["PERFORMANCE_DASHBOARD:VIEW_ALL", "DASHBOARD:VIEW_ALL", "WORKER:VIEW_ALL"]}>
                  <PerformanceDashboard />
                </PermissionRoute>
              ),
            },
            { path: "profile", element: <Profile /> },
            { path: "change-password", element: <ChangePassword /> },
            {
              path: "reports",
              element: (
                <PermissionRoute permissionsAny={["REPORT_AUTOMATIC:VIEW_ALL", "REPORT_ABSENTEEISM:VIEW_ALL", "REPORT_WORK_VALIDATION:VIEW_ALL", "REPORT_MANUAL_ATTENDANCE:VIEW_ALL", "REPORT_CURRENT_SALARY:VIEW_ALL", "REPORT_ALLOWANCE_DEDUCTION:VIEW_ALL", "ATTENDANCE:VIEW_ALL", "OVERTIME:VIEW_ALL", "LEAVE:VIEW_ALL", "ON_DUTY:VIEW_ALL", "DASHBOARD:VIEW_ALL", "HR_OVERVIEW:VIEW_ALL", "WORKER:VIEW_ALL"]}>
                  <ReportsOverview />
                </PermissionRoute>
              ),
            },
            {
              path: "reports/work-validation",
              element: (
                <PermissionRoute permissionsAny={["REPORT_WORK_VALIDATION:VIEW_ALL", "ATTENDANCE:VIEW_ALL", "DASHBOARD:VIEW_ALL", "HR_OVERVIEW:VIEW_ALL", "WORKER:VIEW_ALL"]}>
                  <WorkValidationReport />
                </PermissionRoute>
              ),
            },
            {
              path: "reports/automatic-report",
              element: (
                <PermissionRoute permissionsAny={["REPORT_AUTOMATIC:VIEW_ALL", "ATTENDANCE:VIEW_ALL", "DASHBOARD:VIEW_ALL", "HR_OVERVIEW:VIEW_ALL"]}>
                  <AutomaticReport />
                </PermissionRoute>
              ),
            },
            {
              path: "reports/absenteeism-report",
              element: (
                <PermissionRoute permissionsAny={["REPORT_ABSENTEEISM:VIEW_ALL", "ATTENDANCE:VIEW_ALL", "DASHBOARD:VIEW_ALL", "HR_OVERVIEW:VIEW_ALL"]}>
                  <AbsenteeismReport />
                </PermissionRoute>
              ),
            },
            {
              path: "reports/manual-attendance-report",
              element: (
                <PermissionRoute permissionsAny={["REPORT_MANUAL_ATTENDANCE:VIEW_ALL", "ATTENDANCE:VIEW_ALL", "DASHBOARD:VIEW_ALL", "HR_OVERVIEW:VIEW_ALL"]}>
                  <ManualAttendanceReport />
                </PermissionRoute>
              ),
            },
            {
              path: "reports/current-salary-detail-report",
              element: (
                <PermissionRoute permissionsAny={["REPORT_CURRENT_SALARY:VIEW_ALL", "SALARY:VIEW_ALL", "ATTENDANCE:VIEW_ALL", "DASHBOARD:VIEW_ALL", "HR_OVERVIEW:VIEW_ALL"]}>
                  <CurrentSalaryReport />
                </PermissionRoute>
              ),
            },
            {
              path: "reports/allowance-deduction-report",
              element: (
                <PermissionRoute permissionsAny={["REPORT_ALLOWANCE_DEDUCTION:VIEW_ALL", "SALARY:VIEW_ALL", "ALLOWANCE_DEDUCTION:VIEW_ALL", "ATTENDANCE:VIEW_ALL", "DASHBOARD:VIEW_ALL", "HR_OVERVIEW:VIEW_ALL"]}>
                  <AllowanceDeductionReport />
                </PermissionRoute>
              ),
            },
            {
              path: "employee",
              element: (
                <PermissionRoute permissionsAny={["EMPLOYEE:VIEW_ALL", "EMPLOYEE:VIEW_BRANCHWISE", "EMPLOYEE:VIEW_DIVISIONWISE", "EMPLOYEE:VIEW_DEPARTMENTWISE", "EMPLOYEE:VIEW_OWN"]}>
                  <Employee />
                </PermissionRoute>
              ),
            },
            {
              path: "employee/helper-list",
              element: (
                <PermissionRoute permissionsAny={["HELPER:VIEW_ALL", "EMPLOYEE:VIEW_ALL", "EMPLOYEE:VIEW_BRANCHWISE", "EMPLOYEE:VIEW_DIVISIONWISE", "EMPLOYEE:VIEW_DEPARTMENTWISE", "EMPLOYEE:VIEW_OWN"]}>
                  <HelperList />
                </PermissionRoute>
              ),
            },
            {
              path: "employee/add",
              element: (
                <PermissionRoute permission={"EMPLOYEE:CREATE"}>
                  <AddEmployeeModal />
                </PermissionRoute>
              ),
            },
            {
              path: "employee/log-performance",
              element: (
                <PermissionRoute permissionsAny={["PERFORMANCE_LOG:CREATE", "WORKER:APPLY"]}>
                  <LogPerformance />
                </PermissionRoute>
              ),
            },
            {
              path: "employee/view/:empNo",
              element: (
                <PermissionRoute permission={"EMPLOYEE:VIEW_DETAIL"}>
                  <ViewEmployee />
                </PermissionRoute>
              ),
            },
            {
              path: "employee/:employeeId/exit-process",
              element: (
                <PermissionRoute permissionsAny={["EXIT_PROCESS:VIEW_ALL", "EMPLOYEE:VIEW_ALL", "EMPLOYEE:VIEW_BRANCHWISE", "EMPLOYEE:VIEW_DIVISIONWISE", "EMPLOYEE:VIEW_DEPARTMENTWISE", "EMPLOYEE:VIEW_OWN"]}>
                  <ExitProcess />
                </PermissionRoute>
              ),
            },
            {
              path: "employee/:employeeId/exit-process/:exitId/settlement",
              element: (
                <PermissionRoute permissionsAny={["EXIT_PROCESS:VIEW_ALL", "EMPLOYEE:VIEW_ALL", "EMPLOYEE:VIEW_BRANCHWISE", "EMPLOYEE:VIEW_DIVISIONWISE", "EMPLOYEE:VIEW_DEPARTMENTWISE", "EMPLOYEE:VIEW_OWN"]}>
                  <Settlement />
                </PermissionRoute>
              ),
            },
            {
              path: "employee/exitprocess/apply-resignation",
              element: (
                <PermissionRoute permissionsAny={["EXIT_PROCESS:APPLY", "EMPLOYEE:UPDATE_OWN"]}>
                  <ApplyResignation />
                </PermissionRoute>
              ),
            },
            {
              path: "employee/exitprocess/resignation-approvals",
              element: (
                <PermissionRoute permissionsAny={["EXIT_PROCESS:APPROVE", "EMPLOYEE:APPROVE"]}>
                  <ResignationApprovals />
                </PermissionRoute>
              ),
            },
            {
              path: "employee/promotion",
              element: (
                <PermissionRoute permission={"EMPLOYEE:UPDATE"}>
                  <Promotion />
                </PermissionRoute>
              ),
            },
            {
              path: "employee/grade-assignment",
              element: (
                <PermissionRoute permissionsAny={["GRADE_ASSIGNMENT:VIEW_ALL", "EMPLOYEE:VIEW_ALL"]}>
                  <GradeAssignment />
                </PermissionRoute>
              ),
            },
            {
              path: "employee/worker-promotion",
              element: (
                <PermissionRoute permissionsAny={["WORKER_PROMOTION:VIEW", "WORKER_PROMOTION:VIEW_ALL", "WORKER_PROMOTION:APPROVE", "WORKER_PROMOTION:REVIEW", "WORKER_PROMOTION:CREATE", "WEBSITE_SETTINGS:VIEW_ALL"]}>
                  <WorkerGradePromotion />
                </PermissionRoute>
              ),
            },
            {
              path: "worker-promotion",
              element: (
                <PermissionRoute permissionsAny={["WORKER_PROMOTION:VIEW", "WORKER_PROMOTION:VIEW_ALL", "WORKER_PROMOTION:APPROVE", "WORKER_PROMOTION:REVIEW", "WORKER_PROMOTION:CREATE", "WEBSITE_SETTINGS:VIEW_ALL"]}>
                  <WorkerGradePromotion />
                </PermissionRoute>
              ),
            },
            {
              path: "employee/worker-promotion/initiate",
              element: (
                <PermissionRoute permissionsAny={["WORKER_PROMOTION:CREATE", "WORKER_PROMOTION:APPROVE", "WORKER_PROMOTION:VIEW_ALL", "WEBSITE_SETTINGS:VIEW_ALL"]}>
                  <InitiateWorkerPromotion />
                </PermissionRoute>
              ),
            },
            {
              path: "employee/worker-promotion/dossier/:id",
              element: (
                <PermissionRoute permissionsAny={["WORKER_PROMOTION:VIEW", "WORKER_PROMOTION:APPROVE", "WORKER_PROMOTION:VIEW_ALL", "WORKER_PROMOTION:REVIEW", "WEBSITE_SETTINGS:VIEW_ALL"]}>
                  <WorkerPromotionDossier />
                </PermissionRoute>
              ),
            },
            {
              path: "employee/worker-promotion/audit-history",
              element: (
                <PermissionRoute permissionsAny={["WORKER_PROMOTION:VIEW", "WORKER_PROMOTION:VIEW_ALL", "WEBSITE_SETTINGS:VIEW_ALL", "EMPLOYEE:VIEW_ALL"]}>
                  <WorkerPromotionAuditHistory />
                </PermissionRoute>
              ),
            },
            {
              path: "attendance/work-management",
              element: (
                <PermissionRoute permissionsAny={["WORK_MANAGEMENT:VIEW_ALL", "WORK_MANAGEMENT:VIEW_OWN"]}>
                  <MachineAssignment />
                </PermissionRoute>
              ),
            },
            {
              path: "work-management",
              element: (
                <PermissionRoute permissionsAny={["WORK_MANAGEMENT:VIEW_ALL", "WORK_MANAGEMENT:VIEW_OWN"]}>
                  <MachineAssignment />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings",
              element: (
                <PermissionRoute permission={"PAYROLL_SETTINGS:VIEW_ALL"}>
                  <PayrollSettings />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/job-detail",
              element: (
                <PermissionRoute permissionsAny={["JOB_DETAIL:VIEW_ALL", "PAYROLL_SETTINGS:VIEW_ALL"]}>
                  <JobDetail />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/work-grade",
              element: (
                <PermissionRoute permissionsAny={["WORK_GRADE:VIEW_ALL", "PAYROLL_SETTINGS:VIEW_ALL"]}>
                  <WorkGrade />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/required-man-power",
              element: (
                <PermissionRoute permissionsAny={["REQUIRED_MANPOWER:VIEW_ALL", "PAYROLL_SETTINGS:VIEW_ALL"]}>
                  <RequiredManPowerPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/division",
              element: (
                <PermissionRoute permissionsAny={["DIVISION:VIEW_ALL", "PAYROLL_SETTINGS:VIEW_ALL"]}>
                  <DivisionPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/department",
              element: (
                <PermissionRoute permissionsAny={["DEPARTMENT:VIEW_ALL", "PAYROLL_SETTINGS:VIEW_ALL"]}>
                  <DepartmentPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/language",
              element: (
                <PermissionRoute permissionsAny={["LANGUAGE:VIEW_ALL", "PAYROLL_SETTINGS:VIEW_ALL"]}>
                  <LanguagePage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/skills",
              element: (
                <PermissionRoute permissionsAny={["SKILL:VIEW_ALL", "PAYROLL_SETTINGS:VIEW_ALL"]}>
                  <SkillsPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/recommendation",
              element: (
                <PermissionRoute permissionsAny={["RECOMMENDATION:VIEW_ALL", "PAYROLL_SETTINGS:VIEW_ALL"]}>
                  <RecommendationPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/religion",
              element: (
                <PermissionRoute permissionsAny={["RELIGION:VIEW_ALL", "PAYROLL_SETTINGS:VIEW_ALL"]}>
                  <ReligionPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/nationality",
              element: (
                <PermissionRoute permissionsAny={["NATIONALITY:VIEW_ALL", "PAYROLL_SETTINGS:VIEW_ALL"]}>
                  <NationalityPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/bloodgroup",
              element: (
                <PermissionRoute permissionsAny={["BLOOD_GROUP:VIEW_ALL", "PAYROLL_SETTINGS:VIEW_ALL"]}>
                  <BloodGroupPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/work-capacity",
              element: (
                <PermissionRoute permissionsAny={["WORK_CAPACITY:VIEW_ALL", "PAYROLL_SETTINGS:VIEW_ALL"]}>
                  <WorkCapacityPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/designation",
              element: (
                <PermissionRoute permissionsAny={["DESIGNATION:VIEW_ALL", "PAYROLL_SETTINGS:VIEW_ALL"]}>
                  <DesignationPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/variable",
              element: (
                <PermissionRoute permissionsAny={["SALARY_VARIABLE:VIEW_ALL", "PAYROLL_SETTINGS:VIEW_ALL"]}>
                  <VariablePage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/shift",
              element: (
                <PermissionRoute permissionsAny={["SHIFT:VIEW_ALL", "PAYROLL_SETTINGS:VIEW_ALL", "SHIFT:ADMIN"]}>
                  <Shift />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/salarycategory",
              element: (
                <PermissionRoute permissionsAny={["SALARY_CATEGORY:VIEW_ALL", "PAYROLL_SETTINGS:VIEW_ALL"]}>
                  <SalaryCategoryPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/rate-multiplier",
              element: (
                <PermissionRoute permissionsAny={["RATE_MULTIPLIER:VIEW_ALL", "PAYROLL_SETTINGS:VIEW_ALL"]}>
                  <RateMultiplierPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/attendance-reward",
              element: (
                <PermissionRoute permissionsAny={["ATTENDANCE_REWARD:VIEW_ALL", "PAYROLL_SETTINGS:VIEW_ALL"]}>
                  <AttendanceRewardPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/food-deduction",
              element: (
                <PermissionRoute permissionsAny={["FOOD_DEDUCTION:VIEW_ALL", "PAYROLL_SETTINGS:VIEW_ALL"]}>
                  <FoodDeductionPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/travel-deduction",
              element: (
                <PermissionRoute permissionsAny={["TRAVEL_DEDUCTION:VIEW_ALL", "PAYROLL_SETTINGS:VIEW_ALL"]}>
                  <TravelDeductionPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/travel-deduction/:id/employees",
              element: (
                <PermissionRoute permissionsAny={["TRAVEL_DEDUCTION:VIEW_ALL", "PAYROLL_SETTINGS:VIEW_ALL"]}>
                  <TravelDeductionEmployeesPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/bonus-master",
              element: (
                <PermissionRoute permissionsAny={["BONUS_MASTER:VIEW_ALL", "PAYROLL_SETTINGS:VIEW_ALL"]}>
                  <BonusMasterPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/educational-institutions",
              element: (
                <PermissionRoute permissionsAny={["EDUCATIONAL_INSTITUTION:VIEW_ALL", "PAYROLL_SETTINGS:VIEW_ALL"]}>
                  <EducationalInstitutionPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/universities",
              element: (
                <PermissionRoute permissionsAny={["UNIVERSITY:VIEW_ALL", "PAYROLL_SETTINGS:VIEW_ALL"]}>
                  <UniversitiesPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/universities/:universityId/institutions",
              element: (
                <PermissionRoute permissionsAny={["EDUCATIONAL_INSTITUTION:VIEW_ALL", "PAYROLL_SETTINGS:VIEW_ALL"]}>
                  <EducationalInstitutionPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/kyc-category",
              element: (
                <PermissionRoute permissionsAny={["KYC_CATEGORY:VIEW_ALL", "PAYROLL_SETTINGS:VIEW_ALL"]}>
                  <KycCategoryPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/machine",
              element: (
                <PermissionRoute permissionsAny={["MACHINE:VIEW_ALL", "PAYROLL_SETTINGS:VIEW_ALL"]}>
                  <MachinePage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/banklisting",
              element: (
                <PermissionRoute permissionsAny={["BANK:VIEW_ALL", "PAYROLL_SETTINGS:VIEW_ALL"]}>
                  <BankListingPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/banks/:bankId/branches",
              element: (
                <PermissionRoute permissionsAny={["BANK_BRANCH:VIEW_ALL", "PAYROLL_SETTINGS:VIEW_ALL"]}>
                  <BankBranchPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/company",
              element: (
                <PermissionRoute permissionsAny={["COMPANY:VIEW_ALL", "PAYROLL_SETTINGS:VIEW_ALL"]}>
                  <CompanyPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/company/:companyId/bank-accounts",
              element: (
                <PermissionRoute permissionsAny={["COMPANY_BANK_ACCOUNT:VIEW_ALL", "PAYROLL_SETTINGS:VIEW_ALL"]}>
                  <CompanyBankAccountPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/location/countries",
              element: (
                <PermissionRoute permissionsAny={["COUNTRY:VIEW_ALL", "PAYROLL_SETTINGS:VIEW_ALL"]}>
                  <CountryPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/location/countries/:countryId/states",
              element: (
                <PermissionRoute permissionsAny={["STATE:VIEW_ALL", "PAYROLL_SETTINGS:VIEW_ALL"]}>
                  <StatePage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/location/countries/:countryId/states/:stateId/districts",
              element: (
                <PermissionRoute permissionsAny={["DISTRICT:VIEW_ALL", "PAYROLL_SETTINGS:VIEW_ALL"]}>
                  <DistrictPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/previous-employers",
              element: (
                <PermissionRoute permissionsAny={["PREVIOUS_EMPLOYER:VIEW_ALL", "PAYROLL_SETTINGS:VIEW_ALL"]}>
                  <PreviousEmployerPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/branch",
              element: (
                <PermissionRoute permissionsAny={["BRANCH:VIEW_ALL", "PAYROLL_SETTINGS:VIEW_ALL"]}>
                  <BranchPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/accommodation",
              element: (
                <PermissionRoute permissionsAny={["ACCOMMODATION:VIEW_ALL", "PAYROLL_SETTINGS:VIEW_ALL"]}>
                  <AccommodationPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/benefits-norms",
              element: (
                <PermissionRoute permissionsAny={["BENEFITS_NORM:VIEW_ALL", "PAYROLL_SETTINGS:VIEW_ALL"]}>
                  <BenefitsNormsPage />
                </PermissionRoute>
              ),
            },
            {
              path: "payrollsettings/devices",
              element: (
                <PermissionRoute permissionsAny={["ATTENDANCE_DEVICE:VIEW", "PAYROLL_SETTINGS:VIEW_ALL"]}>
                  <DeviceManagement />
                </PermissionRoute>
              ),
            },
            {
              path: "salary",
              element: (
                <PermissionRoute permissionsAny={[
                  "SALARY:VIEW_ALL",
                  "SALARY_ASSIGNMENT:VIEW_ALL",
                  "SALARY_ASSIGNMENT:VIEW_OWN",
                  "PAYROLL_RUN:VIEW_ALL",
                  "PAYROLL_RUN:CREATE",
                  "PAYSLIP:VIEW_ALL",
                  "PAYSLIP:VIEW_OWN",
                  "BONUS:VIEW_ALL",
                  "BONUS:CREATE",
                  "LOAN:VIEW_ALL",
                  "LOAN:VIEW_OWN",
                  "ALLOWANCE_DEDUCTION:VIEW_ALL",
                  "ALLOWANCE_DEDUCTION:CREATE",
                  "IT_DECLARATION:VIEW_ALL",
                  "IT_DECLARATION:APPROVE",
                  "SALARY_ABSTRACT:VIEW_ALL",
                  "PAYMENT_DISTRIBUTION:VIEW_ALL",
                ]}>
                  <SalaryDashboard />
                </PermissionRoute>
              ),
            },
            {
              path: "salary/payment-distribution",
              element: (
                <PermissionRoute permissionsAny={["PAYMENT_DISTRIBUTION:VIEW_ALL", "PAYMENT_DISTRIBUTION:CREATE"]}>
                  <PaymentDistribution />
                </PermissionRoute>
              ),
            },
            {
              path: "salary/bonus",
              element: (
                <PermissionRoute permissionsAny={["BONUS:VIEW_ALL", "BONUS:CREATE"]}>
                  <BonusCalculation />
                </PermissionRoute>
              ),
            },
            {
              path: "salary/assignment",
              element: (
                <PermissionRoute permissionsAny={["SALARY_ASSIGNMENT:VIEW_ALL", "SALARY_ASSIGNMENT:VIEW_OWN"]}>
                  <SalaryAssignment />
                </PermissionRoute>
              ),
            },
            {
              path: "salary/assignment/add",
              element: (
                <PermissionRoute permission={"SALARY_ASSIGNMENT:CREATE"}>
                  <AddSalaryAssignment />
                </PermissionRoute>
              ),
            },
            {
              path: "salary/assignment/increment",
              element: (
                <PermissionRoute permissionsAny={["SALARY_INCREMENT:CREATE", "SALARY_ASSIGNMENT:CREATE"]}>
                  <AddSalaryIncrement />
                </PermissionRoute>
              ),
            },
            {
              path: "salary/assignment/audit",
              element: (
                <PermissionRoute permissionsAny={["SALARY_AUDIT:VIEW_ALL", "SALARY_ASSIGNMENT:VIEW_ALL", "SALARY_ASSIGNMENT:VIEW_OWN"]}>
                  <SalaryAuditLogs />
                </PermissionRoute>
              ),
            },
            {
              path: "salary/assignment/approvals",
              element: (
                <PermissionRoute permissionsAny={["SALARY_ASSIGNMENT:APPROVE", "SALARY_ASSIGNMENT:VIEW_ALL"]}>
                  <SalaryAssignmentApprovals />
                </PermissionRoute>
              ),
            },
            {
              path: "salary/it-declaration-approvals",
              element: (
                <PermissionRoute permissionsAny={["IT_DECLARATION:APPROVE", "IT_DECLARATION:VIEW_ALL", "SALARY_ASSIGNMENT:APPROVE", "SALARY_ASSIGNMENT:VIEW_ALL"]}>
                  <ItApprovals />
                </PermissionRoute>
              ),
            },
            {
              path: "salary/calculation",
              element: (
                <PermissionRoute permissionsAny={["PAYROLL_RUN:VIEW_ALL", "PAYROLL_RUN:CREATE"]}>
                  <SalaryCalculation />
                </PermissionRoute>
              ),
            },
            {
              path: "salary/payroll-runs",
              element: (
                <PermissionRoute permissionsAny={["PAYROLL_RUN:VIEW_ALL", "PAYROLL_RUN:CREATE"]}>
                  <PayrollRuns />
                </PermissionRoute>
              ),
            },
            {
              path: "salary/loans",
              element: (
                <PermissionRoute permissionsAny={["LOAN:VIEW_ALL", "LOAN:VIEW_OWN", "LOAN:CREATE"]}>
                  <Loans />
                </PermissionRoute>
              ),
            },
            {
              path: "salary/loans/record",
              element: (
                <PermissionRoute permission={"LOAN:CREATE"}>
                  <RecordLoan />
                </PermissionRoute>
              ),
            },
            {
              path: "salary/loans/types",
              element: (
                <PermissionRoute permissionsAny={["LOAN:VIEW_ALL", "LOAN:VIEW_OWN"]}>
                  <ManageLoanTypes />
                </PermissionRoute>
              ),
            },
            {
              path: "salary/loans/record-payment/:id",
              element: (
                <PermissionRoute permissionsAny={["LOAN:CREATE", "LOAN:VIEW_ALL"]}>
                  <RecordManualPayment />
                </PermissionRoute>
              ),
            },
            {
              // The month's wage bill grouped by department / division / branch / category.
              // Gated on the same authorities as payslip viewing: it is aggregate pay data.
              path: "salary/abstract",
              element: (
                <PermissionRoute permissionsAny={["SALARY_ABSTRACT:VIEW_ALL", "PAYSLIP:VIEW_ALL", "PROCESS_PAYROLL", "APPROVE_PAYROLL"]}>
                  <SalaryAbstract />
                </PermissionRoute>
              ),
            },
            {
              path: "salary/payslips",
              element: (
                <PermissionRoute permissionsAny={["PAYSLIP:VIEW_ALL", "PAYSLIP:VIEW_OWN"]}>
                  <Payslips />
                </PermissionRoute>
              ),
            },
            {
              path: "salary/allowance-deduction",
              element: (
                <PermissionRoute permissionsAny={["ALLOWANCE_DEDUCTION:VIEW_ALL", "ALLOWANCE_DEDUCTION:CREATE"]}>
                  <AllowanceAndDeduction />
                </PermissionRoute>
              ),
            },
            {
              path: "salary/allowance-deduction/add-assign",
              element: (
                <PermissionRoute permission={"ALLOWANCE_DEDUCTION:CREATE"}>
                  <AssignAllowanceAndDeduction />
                </PermissionRoute>
              ),
            },


            {
              path: "overtime",
              element: (
                <PermissionRoute permission={"OVERTIME:VIEW_OWN"}>
                  <Overtime />
                </PermissionRoute>
              ),
            },
            {
              path: "overtime/approvals",
              element: (
                <PermissionRoute permission={"OVERTIME:VIEW_ALL"}>
                  <OvertimeApprovals />
                </PermissionRoute>
              ),
            },
            {
              path: "overtime/report",
              element: (
                <PermissionRoute permissionsAny={["OVERTIME_REPORT:VIEW_ALL", "OVERTIME:VIEW_ALL"]}>
                  <OvertimeReport />
                </PermissionRoute>
              ),
            },
            {
              path: "overtime/payment",
              element: (
                <PermissionRoute permissionsAny={["OVERTIME_PAYMENT:VIEW_ALL", "OVERTIME_PAYMENT:CREATE", "OVERTIME:VIEW_ALL", "OVERTIME:APPROVE", "SALARY_ASSIGNMENT:VIEW_ALL", "PAYROLL:VIEW_ALL"]}>
                  <OvertimePayment />
                </PermissionRoute>
              ),
            },
            {
              path: "leave/apply",
              element: (
                <PermissionRoute permission={"LEAVE:APPLY"}>
                  <LeaveApply />
                </PermissionRoute>
              ),
            },
            {
              path: "leave/balances",
              element: (
                <PermissionRoute permissionsAny={["LEAVE_BALANCE:VIEW_OWN", "LEAVE_BALANCE:VIEW_ALL", "LEAVE:VIEW_OWN"]}>
                  <LeaveBalances />
                </PermissionRoute>
              ),
            },
            {
              path: "leave/approvals",
              element: (
                <PermissionRoute permission={"LEAVE:APPROVE"}>
                  <LeaveApprovalsPage />
                </PermissionRoute>
              ),
            },
            {
              path: "leave/calendar",
              element: (
                <PermissionRoute permission={"LEAVE:VIEW_OWN"}>
                  <LeaveCalendar />
                </PermissionRoute>
              ),
            },
            {
              path: "leave/holidays",
              element: (
                <PermissionRoute permission={"HOLIDAY:VIEW_ALL"}>
                  <HolidayCalendar />
                </PermissionRoute>
              ),
            },
            {
              path: "leave/earned-leave",
              element: (
                <PermissionRoute permissionsAny={["EARNED_LEAVE:VIEW_ALL", "LEAVE:VIEW_ALL", "LEAVE:VIEW_OWN", "LEAVE:APPLY", "PAYROLL:VIEW_ALL"]}>
                  <EarnedLeave />
                </PermissionRoute>
              ),
            },
            {
              path: "leave/settings",
              element: (
                <PermissionRoute permissionsAny={["LEAVE_TYPE:CREATE", "LEAVE_TYPE:VIEW_ALL"]}>
                  <LeaveSettings />
                </PermissionRoute>
              ),
            },
            {
              path: "leave/report",
              element: (
                <PermissionRoute permissionsAny={["LEAVE_REPORT:VIEW_ALL", "LEAVE:VIEW_OWN", "LEAVE:VIEW_ALL"]}>
                  <LeaveReport />
                </PermissionRoute>
              ),
            },
            {
              path: "attendance",
              element: (
                <PermissionRoute permissionsAny={["ATTENDANCE:VIEW_OWN", "ATTENDANCE:VIEW_ALL"]}>
                  <Attendance />
                </PermissionRoute>
              ),
            },
            {
              path: "attendance/register",
              element: (
                <PermissionRoute permissionsAny={["ATTENDANCE_REGISTER:VIEW_ALL", "ATTENDANCE:ADMIN"]}>
                  <AttendanceRegister />
                </PermissionRoute>
              ),
            },
            {
              path: "attendance/monthly-summary",
              element: (
                <PermissionRoute permissionsAny={["MONTHLY_SUMMARY:VIEW_ALL", "ATTENDANCE:ADMIN"]}>
                  <MonthlySummary />
                </PermissionRoute>
              ),
            },
            {
              path: "attendance/decide",
              element: (
                <PermissionRoute permission={"ATTENDANCE:ADMIN"}>
                  <AttendanceDecide />
                </PermissionRoute>
              ),
            },
            {
              path: "attendance/details/:empId",
              element: (
                <PermissionRoute permissionsAny={["ATTENDANCE:VIEW_ALL", "ATTENDANCE:ADMIN"]}>
                  <EmployeeAttendanceDetails />
                </PermissionRoute>
              ),
            },
            {
              path: "attendance/manual-punch",
              element: (
                <PermissionRoute permissionsAny={["MANUAL_PUNCH:CREATE", "MANUAL_PUNCH:VIEW", "ATTENDANCE:ADMIN"]}>
                  <ManualPunchAdmin />
                </PermissionRoute>
              ),
            },
            {
              path: "attendance/manual-punch/bulk",
              element: (
                <PermissionRoute permissionsAny={["MANUAL_PUNCH:CREATE", "ATTENDANCE:ADMIN"]}>
                  <BulkManualPunchAdmin />
                </PermissionRoute>
              ),
            },
            {
              path: "attendance/manual-punch/approvals",
              element: (
                <PermissionRoute permissionsAny={["MANUAL_PUNCH:APPROVE", "MANUAL_PUNCH:VIEW", "ATTENDANCE:ADMIN"]}>
                  <ManualPunchApproval />
                </PermissionRoute>
              ),
            },
            {
              path: "attendance/unregistered-punches",
              element: (
                <PermissionRoute permissionsAny={["UNREGISTERED_PUNCH:VIEW_ALL", "ATTENDANCE:VIEW_ALL", "ATTENDANCE:ADMIN", "ATTENDANCE_DEVICE:VIEW", "WEBSITE_SETTINGS:VIEW_ALL"]}>
                  <UnregisteredPunches />
                </PermissionRoute>
              ),
            },
            {
              path: "permission",
              element: (
                <PermissionRoute permission={"ON_DUTY:APPLY"}>
                  <PermissionManagement />
                </PermissionRoute>
              ),
            },
            {
              path: "permission/approvals",
              element: (
                <PermissionRoute permission={"ON_DUTY:APPROVE"}>
                  <PermissionApprovals />
                </PermissionRoute>
              ),
            },
            {
              path: "permission/report",
              element: (
                <PermissionRoute permission={"ON_DUTY:VIEW_ALL"}>
                  <PermissionReport />
                </PermissionRoute>
              ),
            },
            {
              path: "permission/settings",
              element: (
                <PermissionRoute permissionsAny={["PERMISSION_SETTINGS:VIEW_ALL", "PAYROLL_SETTINGS:VIEW_ALL"]}>
                  <PermissionSettings />
                </PermissionRoute>
              ),
            },
            {
              path: "salary/calculation-settings",
              element: (
                <PermissionRoute permissionsAny={["SALARY_CALCULATION_SETTINGS:VIEW_ALL", "PAYROLL_SETTINGS:VIEW_ALL"]}>
                  <SalaryCalculationSettings />
                </PermissionRoute>
              ),
            },
            {
              path: "shift/roster",
              element: (
                <PermissionRoute permissionsAny={["SHIFT_ROSTER:VIEW_ALL", "SHIFT:VIEW_ALL"]}>
                  <ShiftRoster />
                </PermissionRoute>
              ),
            },
            {
              path: "attendance/devices",
              element: (
                <PermissionRoute permission={"ATTENDANCE_DEVICE:VIEW"}>
                  <DeviceManagement />
                </PermissionRoute>
              ),
            },
            {
              path: "shift/bulk-assign",
              element: (
                <PermissionRoute permissionsAny={["SHIFT:CREATE", "SHIFT:ASSIGN"]}>
                  <BulkAssignShift />
                </PermissionRoute>
              ),
            },
            // Superadmin Routes
            {
              path: "superadmin/website-settings",
              element: (
                <PermissionRoute permission={"WEBSITE_SETTINGS:VIEW_ALL"}>
                  <WebsiteSettings />
                </PermissionRoute>
              ),
            },
            {
              path: "superadmin/roles",
              element: (
                <PermissionRoute permission={"WEBSITE_SETTINGS:VIEW_ALL"}>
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
                <PermissionRoute permission={"WEBSITE_SETTINGS:VIEW_ALL"}>
                  <EntityOperationSetup />
                </PermissionRoute>
              ),
            },
            {
              path: "superadmin/access-roles",
              element: (
                <PermissionRoute permission={"WEBSITE_SETTINGS:VIEW_ALL"}>
                  <AccessRoles />
                </PermissionRoute>
              ),
            },
            {
              path: "superadmin/role-permissions-again",
              element: (
                <PermissionRoute permission={"WEBSITE_SETTINGS:VIEW_ALL"}>
                  <RolePermission />
                </PermissionRoute>
              ),
            },
            {
              path: "superadmin/cron-jobs",
              element: (
                <PermissionRoute permission={"WEBSITE_SETTINGS:VIEW_ALL"}>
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

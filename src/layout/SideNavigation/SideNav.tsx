import React, { useState, useEffect } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { usePermissions } from "../../hooks/usePermission"; // Import usePermissions
import { ENTITY, OP, perm, EMPLOYEE_VIEW_SCOPES } from "../../constants/permissions";
import { Layout, Menu, Button, Badge } from "antd";
import { useApprovalBadges } from "../../contexts/ApprovalBadgeContext";
import {
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  DashboardOutlined,
  UserOutlined,
  SettingOutlined,
  ScheduleOutlined,
  DollarOutlined,
  CalendarOutlined,
  ClockCircleOutlined,
  FieldTimeOutlined,
  CarryOutOutlined,
  BarChartOutlined,
  LayoutOutlined,
  CustomerServiceOutlined,
  AppstoreOutlined,
  RiseOutlined,
} from "@ant-design/icons";
import "./SideNav.css"; // Import styles
import logo from "../../assets/logo/ashok_logo_landscape.png";
const { Sider } = Layout;

interface SideNavProps {
  collapsed: boolean;
  onToggle: () => void;
  isMobile?: boolean;
  onNavigate?: () => void;
}
const SideNav: React.FC<SideNavProps> = ({ collapsed, onToggle, isMobile, onNavigate }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const [showLogo, setShowLogo] = useState(!collapsed);
  const [logoVisible, setLogoVisible] = useState(!collapsed);
  const [openKeys, setOpenKeys] = useState<string[]>([]);

  const { hasAnyPermission, hasPermission } = usePermissions();
  const { leaveCount, permissionCount } = useApprovalBadges();

  const getMenuItems = () => {
    const baseItems = [];

    // Dashboard - Requires DASHBOARD:VIEW_ALL permission
    if (hasPermission(perm(ENTITY.DASHBOARD, OP.VIEW_ALL))) {
      baseItems.push({
        key: "/",
        icon: <DashboardOutlined />,
        label: "Dashboard",
        path: "/",
      });
    }

    // Shift Management
    const shiftChildren = [];
    if (hasAnyPermission([perm(ENTITY.SHIFT, OP.VIEW_ALL), perm(ENTITY.PAYROLL_SETTINGS, OP.VIEW_ALL), perm(ENTITY.SHIFT, OP.ADMIN)])) {
      shiftChildren.push({ key: "/payrollsettings/shift", label: "Shift Definitions", path: "/payrollsettings/shift" });
    }
    if (hasAnyPermission([perm(ENTITY.SHIFT_ROSTER, OP.VIEW_ALL), perm(ENTITY.SHIFT, OP.VIEW_ALL)])) {
      shiftChildren.push({ key: "/shift/roster", label: "Shift Roster", path: "/shift/roster" });
    }
    if (hasAnyPermission([perm(ENTITY.SHIFT, OP.CREATE), perm(ENTITY.SHIFT, OP.ASSIGN)])) {
      shiftChildren.push({ key: "/shift/bulk-assign", label: "Shift Assign", path: "/shift/bulk-assign" });
    }

    if (shiftChildren.length > 0) {
      baseItems.push({
        key: "/shift",
        icon: <CarryOutOutlined />,
        label: "Shift Management",
        children: shiftChildren,
      });
    }

    // Employee Module
    const employeeChildren = [];
    if (hasAnyPermission(EMPLOYEE_VIEW_SCOPES)) {
      employeeChildren.push({ key: "/employee", label: "Employee List", path: "/employee" });
      employeeChildren.push({ key: "/employee/helper-list", label: "Adolescent List", path: "/employee/helper-list" });
    }

    if (hasAnyPermission([perm(ENTITY.EXIT_PROCESS, OP.APPROVE), perm(ENTITY.EMPLOYEE, OP.APPROVE)])) {
      employeeChildren.push({ key: "/employee/exitprocess/resignation-approvals", label: "Resignation Approvals", path: "/employee/exitprocess/resignation-approvals" });
    }

    if (hasAnyPermission([perm(ENTITY.GRADE_ASSIGNMENT, OP.VIEW_ALL), perm(ENTITY.EMPLOYEE, OP.VIEW_ALL), perm(ENTITY.EMPLOYEE, OP.CREATE), perm(ENTITY.EMPLOYEE, OP.UPDATE)])) {
      employeeChildren.push({ key: "/employee/grade-assignment", label: "Grade Assignment", path: "/employee/grade-assignment" });
    }

    if (hasAnyPermission([perm(ENTITY.PERFORMANCE_LOG, OP.CREATE), 'WORKER:APPLY'])) {
      employeeChildren.push({ key: "/employee/log-performance", label: "Log Performance", path: "/employee/log-performance" });
    }

    if (employeeChildren.length > 0) {
      if (employeeChildren.length === 1 && employeeChildren[0].key === '/employee') {
        baseItems.push({
          key: "/employee",
          icon: <UserOutlined />,
          label: "Employee",
          path: "/employee",
        });
      } else {
        baseItems.push({
          key: "/employee-module",
          icon: <UserOutlined />,
          label: "Employee",
          children: employeeChildren,
        });
      }
    }

    // Worker Promotion Module
    if (hasAnyPermission([perm(ENTITY.WORKER_PROMOTION, OP.VIEW), perm(ENTITY.WORKER_PROMOTION, OP.VIEW_ALL), perm(ENTITY.WORKER_PROMOTION, OP.APPROVE), perm(ENTITY.WORKER_PROMOTION, OP.REVIEW), perm(ENTITY.WORKER_PROMOTION, OP.CREATE), perm(ENTITY.WEBSITE_SETTINGS, OP.VIEW_ALL)])) {
      baseItems.push({
        key: "/employee/worker-promotion",
        icon: <RiseOutlined />,
        label: "Worker Promotion",
        path: "/employee/worker-promotion",
      });
    }

    // Attendance Module
    // My Attendance → ATTENDANCE:VIEW_OWN (Employee)
    // Attendance Register → ATTENDANCE:VIEW_ALL (HR/Admin/higher)
    // Manual Attendance → ATTENDANCE:ADMIN (HR/Admin/higher)
    // Manual Punch Approvals → MANUAL_PUNCH:APPROVE / VIEW
    const attendanceChildren = [];
    if (hasPermission(perm(ENTITY.ATTENDANCE, OP.VIEW_OWN))) {
      attendanceChildren.push({ key: "/attendance", label: "My Attendance", path: "/attendance" });
    }
    if (hasAnyPermission([perm(ENTITY.ATTENDANCE_REGISTER, OP.VIEW_ALL), perm(ENTITY.ATTENDANCE, OP.ADMIN)])) {
      attendanceChildren.push({ key: "/attendance/register", label: "Attendance Register", path: "/attendance/register" });
    }
    if (hasPermission(perm(ENTITY.ATTENDANCE, OP.ADMIN))) {
      attendanceChildren.push({ key: "/attendance/decide", label: "Attendance Correction", path: "/attendance/decide" });
    }
    if (hasAnyPermission([perm(ENTITY.MONTHLY_SUMMARY, OP.VIEW_ALL), perm(ENTITY.ATTENDANCE, OP.ADMIN)])) {
      attendanceChildren.push({ key: "/attendance/monthly-summary", label: "Monthly Summary", path: "/attendance/monthly-summary" });
    }
    if (hasAnyPermission([perm(ENTITY.MANUAL_PUNCH, OP.CREATE), perm(ENTITY.MANUAL_PUNCH, OP.VIEW), perm(ENTITY.ATTENDANCE, OP.ADMIN)])) {
      attendanceChildren.push({ key: "/attendance/manual-punch", label: "Manual Attendance", path: "/attendance/manual-punch" });
    }
    if (hasAnyPermission([perm(ENTITY.MANUAL_PUNCH, OP.APPROVE), perm(ENTITY.MANUAL_PUNCH, OP.VIEW), perm(ENTITY.ATTENDANCE, OP.ADMIN)])) {
      attendanceChildren.push({ key: "/attendance/manual-punch/approvals", label: "Manual Punch Approvals", path: "/attendance/manual-punch/approvals" });
    }

    if (attendanceChildren.length > 0) {
      baseItems.push({
        key: "/attendance-module",
        icon: <ScheduleOutlined />,
        label: "Attendance",
        children: attendanceChildren,
      });
    }

    // Work Management Module
    if (hasAnyPermission([perm(ENTITY.MACHINE_ASSIGNMENT, OP.VIEW_ALL), 'WORK_MANAGEMENT:VIEW_ALL', 'WORK_MANAGEMENT:VIEW_OWN', 'WORK_MANAGEMENT:CREATE', 'WORK_MANAGEMENT:UPDATE', 'WORK_MANAGEMENT:DELETE', 'WORK_MANAGEMENT:APPROVE', 'WORK_MANAGEMENT:ADMIN', perm(ENTITY.WEBSITE_SETTINGS, OP.VIEW_ALL)])) {
      baseItems.push({
        key: "/attendance/work-management",
        icon: <AppstoreOutlined />,
        label: "Work Management",
        path: "/attendance/work-management",
      });
    }

    // Overtime Module
    const overtimeChildren = [];
    if (hasAnyPermission([perm(ENTITY.OVERTIME, OP.VIEW_OWN), perm(ENTITY.OVERTIME, OP.APPLY), perm(ENTITY.OVERTIME, OP.VIEW_ALL)])) {
      overtimeChildren.push({ key: "/overtime", label: "My Overtime", path: "/overtime" });
    }
    if (hasPermission(perm(ENTITY.OVERTIME, OP.APPROVE))) {
      // No pending-count badge here. The count came from a context that fetched once on mount and
      // was never refreshed after an approve/reject, so it sat on the last number it happened to
      // see — showing "1" against an empty queue.
      overtimeChildren.push({
        key: "/overtime/approvals",
        label: "Overtime Approvals",
        path: "/overtime/approvals"
      });
    }
    if (hasAnyPermission([perm(ENTITY.OVERTIME_PAYMENT, OP.VIEW_ALL), perm(ENTITY.OVERTIME_PAYMENT, OP.CREATE), perm(ENTITY.OVERTIME, OP.VIEW_ALL), perm(ENTITY.OVERTIME, OP.APPROVE), perm(ENTITY.SALARY_ASSIGNMENT, OP.VIEW_ALL), 'PAYROLL:VIEW_ALL', 'ROLE_ADMIN'])) {
      overtimeChildren.push({
        key: "/overtime/payment",
        label: "Overtime Payment",
        path: "/overtime/payment",
      });
    }


    if (overtimeChildren.length > 0) {
      baseItems.push({
        key: "/overtime-module",
        icon: <ClockCircleOutlined />,
        label: "Overtime",
        children: overtimeChildren,
      });
    }

    // Leave Module
    // Validation: Any leave related permission
    const leaveChildren = [];
    if (hasPermission(perm(ENTITY.LEAVE, OP.APPLY))) {
      leaveChildren.push({ key: "/leave/apply", label: "Leave Apply", path: "/leave/apply" });
    }
    if (hasPermission(perm(ENTITY.LEAVE, OP.APPROVE))) {
      leaveChildren.push({
        key: "/leave/approvals",
        label: leaveCount > 0 ? (
          <div style={{ display: 'flex', alignItems: 'center', width: '100%' }}>
            <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginRight: 8 }} title="Leave Approvals">Leave Approvals</span>
            <Badge count={leaveCount} style={{ backgroundColor: '#faad14', flexShrink: 0, transform: 'scale(1.15)', transformOrigin: 'right center' }} />
          </div>
        ) : "Leave Approvals",
        path: "/leave/approvals"
      });
    }
    if (hasPermission(perm(ENTITY.LEAVE, OP.VIEW_OWN))) {
      // Calendar usually requires viewing own data
      leaveChildren.push({ key: "/leave/calendar", label: "Leave Calendar", path: "/leave/calendar" });
    }
    if (hasPermission(perm(ENTITY.HOLIDAY, OP.VIEW_ALL))) {
      leaveChildren.push({ key: "/leave/holidays", label: "Holiday Calendar", path: "/leave/holidays" });
    }
    if (hasAnyPermission([perm(ENTITY.EARNED_LEAVE, OP.VIEW_ALL), perm(ENTITY.LEAVE, OP.VIEW_ALL), perm(ENTITY.LEAVE, OP.VIEW_OWN), perm(ENTITY.LEAVE, OP.APPLY), perm(ENTITY.LEAVE, OP.APPROVE), 'PAYROLL:VIEW_ALL'])) {
      leaveChildren.push({ key: "/leave/earned-leave", label: "Earned Leave", path: "/leave/earned-leave" });
    }
    // Leave Settings moved to PayrollSettings (Configuration Settings)

    if (leaveChildren.length > 0) {
      baseItems.push({
        key: "/leave",
        icon: <CalendarOutlined />,
        label: leaveCount > 0 && !openKeys.includes("/leave") ? (
          <div style={{ display: 'flex', alignItems: 'center', width: '100%' }}>
            <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginRight: 8 }} title="Leave">Leave</span>
            <Badge count={leaveCount} style={{ backgroundColor: '#faad14', flexShrink: 0, transform: 'scale(1.15)', transformOrigin: 'right center' }} />
          </div>
        ) : "Leave",
        children: leaveChildren,
      });
    }

    // Permission / OD Module
    const permissionChildren = [];
    if (hasAnyPermission([perm(ENTITY.ON_DUTY, OP.VIEW_OWN), perm(ENTITY.ON_DUTY, OP.APPLY), perm(ENTITY.ON_DUTY, OP.VIEW_ALL)])) {
      permissionChildren.push({ key: "/permission", label: "My Permission / OD", path: "/permission" });
    }
    if (hasPermission(perm(ENTITY.ON_DUTY, OP.APPROVE))) {
      permissionChildren.push({
        key: "/permission/approvals",
        label: permissionCount > 0 ? (
          <div style={{ display: 'flex', alignItems: 'center', width: '100%' }}>
            <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginRight: 8 }} title="Permission & OD Approvals">Permission & OD Approvals</span>
            <Badge count={permissionCount} style={{ backgroundColor: '#faad14', flexShrink: 0, transform: 'scale(1.15)', transformOrigin: 'right center' }} />
          </div>
        ) : "Permission & OD Approvals",
        path: "/permission/approvals"
      });
    }
    // Permission Settings moved to PayrollSettings (Master Setting)

    if (permissionChildren.length > 0) {
      if (permissionChildren.length === 1) {
        baseItems.push({
          key: permissionChildren[0].key,
          icon: <ClockCircleOutlined />,
          label: permissionCount > 0 ? (
            <div style={{ display: 'flex', alignItems: 'center', width: '100%' }}>
              <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginRight: 8 }} title="Permission / On-Duty">Permission / On-Duty</span>
              <Badge count={permissionCount} style={{ backgroundColor: '#faad14', flexShrink: 0, transform: 'scale(1.15)', transformOrigin: 'right center' }} />
            </div>
          ) : "Permission / On-Duty",
          path: permissionChildren[0].path,
        });
      } else {
        baseItems.push({
          key: "/permission-module",
          icon: <ClockCircleOutlined />,
          label: permissionCount > 0 && !openKeys.includes("/permission-module") ? (
            <div style={{ display: 'flex', alignItems: 'center', width: '100%' }}>
              <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginRight: 8 }} title="Permission / On-Duty">Permission / On-Duty</span>
              <Badge count={permissionCount} style={{ backgroundColor: '#faad14', flexShrink: 0, transform: 'scale(1.15)', transformOrigin: 'right center' }} />
            </div>
          ) : "Permission / On-Duty",
          children: permissionChildren,
        });
      }
    }

    // Salary Module
    const hasSalaryModuleAccess = hasAnyPermission([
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
      perm(ENTITY.PAYMENT_DISTRIBUTION, OP.VIEW_ALL),
      perm(ENTITY.IT_DECLARATION, OP.VIEW_ALL),
      perm(ENTITY.SALARY_ABSTRACT, OP.VIEW_ALL),
    ]);

    // Salary menu, ordered by what people actually come here to do.
    const salaryChildren = [];
    if (hasAnyPermission([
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
      perm(ENTITY.PAYMENT_DISTRIBUTION, OP.VIEW_ALL),
      perm(ENTITY.IT_DECLARATION, OP.VIEW_ALL),
      perm(ENTITY.SALARY_ABSTRACT, OP.VIEW_ALL),
    ])) {
      salaryChildren.push({ key: "/salary", label: "Overview", path: "/salary" });
    }
    if (hasAnyPermission([perm(ENTITY.PAYROLL_RUN, OP.VIEW_ALL), perm(ENTITY.PAYROLL_RUN, OP.CREATE)])) {
      salaryChildren.push({ key: "/salary/calculation", label: "Run Payroll", path: "/salary/calculation" });
      salaryChildren.push({ key: "/salary/payroll-runs", label: "Payroll History", path: "/salary/payroll-runs" });
    }
    if (hasAnyPermission([perm(ENTITY.PAYMENT_DISTRIBUTION, OP.VIEW_ALL), perm(ENTITY.PAYMENT_DISTRIBUTION, OP.CREATE)])) {
      salaryChildren.push({ key: "/salary/payment-distribution", label: "Payment Distribution", path: "/salary/payment-distribution" });
    }
    if (hasAnyPermission([perm(ENTITY.BONUS, OP.VIEW_ALL), perm(ENTITY.BONUS, OP.CREATE)])) {
      salaryChildren.push({ key: "/salary/bonus", label: "Bonus", path: "/salary/bonus" });
    }
    if (hasAnyPermission([perm(ENTITY.SALARY_ASSIGNMENT, OP.VIEW_ALL), perm(ENTITY.SALARY_ASSIGNMENT, OP.VIEW_OWN)])) {
      salaryChildren.push({ key: "/salary/assignment", label: "View Salary Assignment", path: "/salary/assignment" });
    }
    if (hasAnyPermission([perm(ENTITY.SALARY_ASSIGNMENT, OP.APPROVE), perm(ENTITY.SALARY_ASSIGNMENT, OP.VIEW_ALL)])) {
      salaryChildren.push({ key: "/salary/assignment/approvals", label: "Assignment Approvals", path: "/salary/assignment/approvals" });
    }
    if (hasAnyPermission([perm(ENTITY.PAYSLIP, OP.VIEW_ALL), perm(ENTITY.PAYSLIP, OP.VIEW_OWN)])) {
      salaryChildren.push({ key: "/salary/payslips", label: "Payslips", path: "/salary/payslips" });
    }
    if (hasAnyPermission([perm(ENTITY.ALLOWANCE_DEDUCTION, OP.VIEW_ALL), perm(ENTITY.ALLOWANCE_DEDUCTION, OP.CREATE)])) {
      salaryChildren.push({ key: "/salary/allowance-deduction", label: "Allowance & Deductions", path: "/salary/allowance-deduction" });
    }

    if (hasSalaryModuleAccess && salaryChildren.length > 0) {
      baseItems.push({
        key: "/salary-module",
        icon: <DollarOutlined />,
        label: "Salary",
        children: salaryChildren,
      });
    }

    // Reports Module
    if (hasAnyPermission([perm(ENTITY.REPORT_AUTOMATIC, OP.VIEW_ALL), perm(ENTITY.REPORT_ABSENTEEISM, OP.VIEW_ALL), perm(ENTITY.REPORT_WORK_VALIDATION, OP.VIEW_ALL), perm(ENTITY.REPORT_MANUAL_ATTENDANCE, OP.VIEW_ALL), perm(ENTITY.REPORT_CURRENT_SALARY, OP.VIEW_ALL), perm(ENTITY.REPORT_ALLOWANCE_DEDUCTION, OP.VIEW_ALL), perm(ENTITY.ATTENDANCE, OP.VIEW_ALL), perm(ENTITY.OVERTIME, OP.VIEW_ALL), perm(ENTITY.LEAVE, OP.VIEW_ALL), perm(ENTITY.ON_DUTY, OP.VIEW_ALL), perm(ENTITY.DASHBOARD, OP.VIEW_ALL), perm(ENTITY.HR_OVERVIEW, OP.VIEW_ALL), 'WORKER:VIEW_ALL'])) {
      baseItems.push({
        key: "/reports",
        icon: <BarChartOutlined />,
        label: "Reports",
        path: "/reports",
      });
    }

    // Master Setting
    if (hasPermission(perm(ENTITY.PAYROLL_SETTINGS, OP.VIEW_ALL))) {
      baseItems.push({
        key: "/payrollsettings",
        icon: <SettingOutlined />,
        label: "Master Setting",
        path: "/payrollsettings",
      });
    }

    // Web Settings
    if (hasPermission(perm(ENTITY.WEBSITE_SETTINGS, OP.VIEW_ALL))) {
      baseItems.push({
        key: "/superadmin/website-settings",
        icon: <LayoutOutlined />,
        label: "Web Settings",
        path: "/superadmin/website-settings",
      });
    }

    return baseItems;
  };

  const menuItems = getMenuItems();
  return (
    <>
      {isMobile ? (
        <div
          className="mobile-nav-container"
          style={{
            height: "100%",
            background: "#ffffff",
            display: "flex",
            flexDirection: "column",
          }}
        >
          <Menu
            theme="light"
            mode="inline"
            onOpenChange={(keys) => setOpenKeys(keys)}
            selectedKeys={[location.pathname]}
            items={menuItems.map(item => {
              if (item.children) {
                return {
                  key: item.key,
                  icon: item.icon,
                  label: item.label,
                  children: item.children.map(child => ({
                    key: child.key,
                    label: (
                      <NavLink
                        to={child.path}
                        onClick={() => {
                          if (isMobile && onNavigate) {
                            onNavigate();
                          }
                        }}
                      >
                        {child.label}
                      </NavLink>
                    ),
                  })),
                };
              }
              return {
                key: item.key,
                icon: item.icon,
                label: (
                  <NavLink
                    to={item.path}
                    onClick={() => {
                      if (isMobile && onNavigate) {
                        onNavigate();
                      }
                    }}
                  >
                    {item.label}
                  </NavLink>
                ),
              };
            })}
            style={{
              borderRight: 0,
              background: "#ffffff",
              flex: 1,
              overflowY: "auto",
              paddingBottom: "20px",
            }}
          />
        </div>
      ) : (
        <Sider
          trigger={null}
          collapsible
          collapsed={collapsed}
          className="site-layout-background"
          width={250}
          collapsedWidth={80}
          style={{
            overflow: "hidden",
            height: "100vh",
            position: "fixed",
            left: 0,
            top: 0,
            zIndex: 900,
            background: "#ffffff",
            borderRight: "1px solid #e2e8f0",
          }}
        >
          <div className="sidebar-header">
            <div className="logo">
              <div className="logo-container">
                {showLogo && (
                  <div className={`header-logo ${logoVisible ? 'fade-in' : 'fade-out'}`}>
                    Pay<span style={{ color: '#f59e0b' }}>roll</span>
                  </div>
                )}
              </div>
            </div>
            <Button
              type="text"
              icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
              onClick={onToggle}
              className="trigger"
            />
          </div>
          <Menu
            theme="light"
            mode="inline"
            onOpenChange={(keys) => setOpenKeys(keys)}
            selectedKeys={[location.pathname]}
            items={menuItems.map(item => {
              if (item.children) {
                return {
                  key: item.key,
                  icon: item.icon,
                  label: item.label,
                  children: item.children.map(child => ({
                    key: child.key,
                    label: (
                      <NavLink
                        to={child.path}
                        onClick={() => {
                          if (isMobile && onNavigate) {
                            onNavigate();
                          }
                        }}
                      >
                        {child.label}
                      </NavLink>
                    ),
                  })),
                };
              }
              return {
                key: item.key,
                icon: item.icon,
                label: (
                  <NavLink
                    to={item.path}
                    onClick={() => {
                      if (isMobile && onNavigate) {
                        onNavigate();
                      }
                    }}
                  >
                    {item.label}
                  </NavLink>
                ),
              };
            })}
            style={{
              borderRight: 0,
              background: "#ffffff",
              overflowY: "auto",
              height: "calc(100vh - 145px)", // Adjusted to make room for support widget
              paddingBottom: "20px",
            }}
          />

          {!collapsed && (
            <div className="support-widget">
              <div className="support-icon-wrapper">
                <CustomerServiceOutlined className="support-icon" />
              </div>
              <div className="support-text">
                <span className="support-title">Call for Support</span>
                <span className="support-phone">+91  9080871340</span>
              </div>
            </div>
          )}
        </Sider>
      )}
    </>
  );
};

export default SideNav;
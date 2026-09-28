import React, { useState, useEffect } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { usePermissions } from "../../hooks/usePermission"; // Import usePermissions
import { ENTITY, OP, perm } from "../../constants/permissions";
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
    if (hasPermission('DASHBOARD:VIEW_ALL')) {
      baseItems.push({
        key: "/",
        icon: <DashboardOutlined />,
        label: "Dashboard",
        path: "/",
      });
    }

    // Shift Management
    if (hasAnyPermission(['SHIFT:VIEW_ALL'])) {
      const shiftChildren = [
        { key: "/payrollsettings/shift", label: "Shift Definitions", path: "/payrollsettings/shift" },
        { key: "/shift/roster", label: "Shift Roster", path: "/shift/roster" }
      ];

      baseItems.push({
        key: "/shift",
        icon: <CarryOutOutlined />,
        label: "Shift Management",
        children: shiftChildren,
      });
    }

    // Employee Module
    const employeeChildren = [];
    if (hasAnyPermission(['EMPLOYEE:VIEW_ALL'])) {
      employeeChildren.push({ key: "/employee", label: "Employee List", path: "/employee" });
      employeeChildren.push({ key: "/employee/helper-list", label: "Adolescent List", path: "/employee/helper-list" });
    }

    if (hasAnyPermission(['EMPLOYEE:APPROVE'])) {
      employeeChildren.push({ key: "/employee/exitprocess/resignation-approvals", label: "Resignation Approvals", path: "/employee/exitprocess/resignation-approvals" });
    }

    if (hasAnyPermission(['EMPLOYEE:VIEW_ALL', 'EMPLOYEE:CREATE', 'EMPLOYEE:UPDATE'])) {
      employeeChildren.push({ key: "/employee/grade-assignment", label: "Grade Assignment", path: "/employee/grade-assignment" });
      employeeChildren.push({ key: "/employee/worker-promotion", label: "Worker Promotion", path: "/employee/worker-promotion" });
    }

    if (hasAnyPermission(['EMPLOYEE:VIEW_ALL'])) {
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

    // Attendance Module
    // My Attendance → ATTENDANCE:VIEW_OWN (Employee)
    // Attendance Register → ATTENDANCE:VIEW_ALL (HR/Admin/higher)
    // Manual Attendance → ATTENDANCE:ADMIN (HR/Admin/higher)
    const attendanceChildren = [];
    if (hasPermission('ATTENDANCE:VIEW_OWN')) {
      attendanceChildren.push({ key: "/attendance", label: "My Attendance", path: "/attendance" });
    }
    if (hasAnyPermission(['ATTENDANCE:VIEW_ALL', 'ATTENDANCE:ADMIN'])) {
      attendanceChildren.push({ key: "/attendance/register", label: "Attendance Register", path: "/attendance/register" });
      attendanceChildren.push({ key: "/attendance/decide", label: "Attendance Correction", path: "/attendance/decide" });
      attendanceChildren.push({ key: "/attendance/work-management", label: "Work Management", path: "/attendance/work-management" });
    }
    if (hasPermission('ATTENDANCE:ADMIN')) {
      attendanceChildren.push({ key: "/attendance/monthly-summary", label: "Monthly Summary", path: "/attendance/monthly-summary" });
      attendanceChildren.push({ key: "/attendance/manual-punch", label: "Manual Attendance", path: "/attendance/manual-punch" });
    }

    if (attendanceChildren.length > 0) {
      baseItems.push({
        key: "/attendance-module",
        icon: <ScheduleOutlined />,
        label: "Attendance",
        children: attendanceChildren,
      });
    }

    // Overtime Module
    const overtimeChildren = [];
    if (hasAnyPermission(['OVERTIME:VIEW_OWN', 'OVERTIME:APPLY', 'OVERTIME:VIEW_ALL'])) {
      overtimeChildren.push({ key: "/overtime", label: "My Overtime", path: "/overtime" });
    }
    if (hasPermission('OVERTIME:APPROVE')) {
      // No pending-count badge here. The count came from a context that fetched once on mount and
      // was never refreshed after an approve/reject, so it sat on the last number it happened to
      // see — showing "1" against an empty queue.
      overtimeChildren.push({
        key: "/overtime/approvals",
        label: "Overtime Approvals",
        path: "/overtime/approvals"
      });
    }
    if (hasAnyPermission(['OVERTIME:VIEW_ALL', 'OVERTIME:APPROVE', 'SALARY_ASSIGNMENT:VIEW_ALL', 'PAYROLL:VIEW_ALL', 'ROLE_ADMIN'])) {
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
    if (hasPermission('LEAVE:APPLY')) {
      leaveChildren.push({ key: "/leave/apply", label: "Leave Apply", path: "/leave/apply" });
    }
    if (hasPermission('LEAVE:APPROVE')) {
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
    if (hasPermission('LEAVE:VIEW_OWN')) {
      // Calendar usually requires viewing own data
      leaveChildren.push({ key: "/leave/calendar", label: "Leave Calendar", path: "/leave/calendar" });
    }
    if (hasPermission('HOLIDAY:VIEW_ALL')) {
      leaveChildren.push({ key: "/leave/holidays", label: "Holiday Calendar", path: "/leave/holidays" });
    }
    if (hasAnyPermission(['LEAVE:VIEW_ALL', 'LEAVE:VIEW_OWN', 'LEAVE:APPLY', 'LEAVE:APPROVE', 'PAYROLL:VIEW_ALL'])) {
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
    if (hasAnyPermission(['ON_DUTY:VIEW_OWN', 'ON_DUTY:APPLY', 'ON_DUTY:VIEW_ALL'])) {
      permissionChildren.push({ key: "/permission", label: "My Permission / OD", path: "/permission" });
    }
    if (hasPermission('ON_DUTY:APPROVE')) {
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
    //
    // Two naming problems fixed here:
    //  1. "Apply" meant "apply a salary structure to an employee" — it read as a filter button, not
    //     a page. It is now "Salary Assignment", which is what it is.
    //  2. Running payroll had NO menu entry at all: /salary/calculation was only reachable by
    //     finding a card on the Overview dashboard, even though it is the single most important
    //     action in the module. It is now a first-class item, named for the action.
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
    if (hasAnyPermission(['SALARY_ASSIGNMENT:VIEW_ALL', 'SALARY_ASSIGNMENT:CREATE', 'PROCESS_PAYROLL'])) {
      salaryChildren.push({ key: "/salary/calculation", label: "Run Payroll", path: "/salary/calculation" });
      salaryChildren.push({ key: "/salary/payroll-runs", label: "Payroll History", path: "/salary/payroll-runs" });
    }
    if (hasAnyPermission(['SALARY_ASSIGNMENT:VIEW_ALL', 'SALARY_ASSIGNMENT:VIEW_OWN', 'PAYROLL:VIEW_ALL', 'PROCESS_PAYROLL'])) {
      salaryChildren.push({ key: "/salary/payment-distribution", label: "Payment Distribution", path: "/salary/payment-distribution" });
    }
    if (hasAnyPermission(['SALARY_ASSIGNMENT:VIEW_ALL', 'SALARY_ASSIGNMENT:VIEW_OWN', 'PAYROLL:VIEW_ALL'])) {
      salaryChildren.push({ key: "/salary/bonus", label: "Bonus", path: "/salary/bonus" });
    }
    if (hasAnyPermission(['SALARY_ASSIGNMENT:VIEW_ALL', 'SALARY_ASSIGNMENT:VIEW_OWN'])) {
      salaryChildren.push({ key: "/salary/assignment", label: "View Salary Assignment", path: "/salary/assignment" });
    }
    if (hasAnyPermission(['SALARY_ASSIGNMENT:APPROVE', 'SALARY_ASSIGNMENT:VIEW_ALL'])) {
      salaryChildren.push({ key: "/salary/assignment/approvals", label: "Assignment Approvals", path: "/salary/assignment/approvals" });
    }
    if (hasAnyPermission(['PAYSLIP:VIEW_ALL', 'PAYSLIP:VIEW_OWN'])) {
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
    if (hasAnyPermission(['ATTENDANCE:VIEW_ALL', 'OVERTIME:VIEW_ALL', 'LEAVE:VIEW_ALL', 'ON_DUTY:VIEW_ALL', 'DASHBOARD:VIEW_ALL', 'HR_OVERVIEW:VIEW_ALL'])) {
      baseItems.push({
        key: "/reports",
        icon: <BarChartOutlined />,
        label: "Reports",
        path: "/reports",
      });
    }

    // Master Setting
    if (hasPermission('PAYROLL_SETTINGS:VIEW_ALL')) {
      baseItems.push({
        key: "/payrollsettings",
        icon: <SettingOutlined />,
        label: "Master Setting",
        path: "/payrollsettings",
      });
    }

    // Web Settings
    if (hasPermission('WEBSITE_SETTINGS:VIEW_ALL')) {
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
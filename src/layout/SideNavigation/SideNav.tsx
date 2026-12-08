import React, { useState, useEffect } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { usePermissions } from "../../hooks/usePermission"; // Import usePermissions
import { canOpenPage } from "../../constants/pageAccess";
import { useAuth } from "../../route/AppContext";
import { isSupport } from "../../utils/account";
import { Layout, Menu, Button, Badge } from "antd";
import { useApprovalBadges } from "../../contexts/ApprovalBadgeContext";
import { usePayrollProcessConfig } from "../../hooks/usePayrollProcessConfig";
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
  QuestionCircleOutlined,
} from "@ant-design/icons";
import { navSelection } from "./navSelection";
import "./SideNav.css"; // Import styles
import logo from "../../assets/logo/ashok_logo_landscape.png";
const { Sider } = Layout;

interface SideNavProps {
  collapsed: boolean;
  onToggle: () => void;
  isMobile?: boolean;
  onNavigate?: () => void;
}
/**
 * Menu order. Items are added to the menu by permission checks, so the order they are DISCOVERED in
 * is an accident of the code; these lists are the order people see. Keys missing from a list sort
 * last, in the order they were added, so a new page still appears (just at the end) until it is
 * placed here.
 */
const orderBy = <T extends { key: string }>(items: T[], order: string[]): T[] => {
  const rank = (key: string) => {
    const i = order.indexOf(key);
    return i === -1 ? order.length : i;
  };
  return items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => rank(a.item.key) - rank(b.item.key) || a.index - b.index)
    .map(({ item }) => item);
};

/** Top level: identity and people first, then the working day, then money, then reports and setup. */
const TOP_ORDER = [
  "/", "/employee", "/employee-module",
  "/attendance-module", "/shift", "/attendance/work-management", "/overtime-module",
  "/leave", "/permission-module", "/permission", "/permission/approvals",
  "/salary-module", "/reports", "/payrollsettings", "/superadmin/website-settings", "/help",
];

/** Employee: the list, then records about people, then approvals. */
const EMPLOYEE_ORDER = [
  "/employee", "/employee/helper-list", "/employee/grade-assignment", "/employee/log-performance",
  "/employee/worker-promotion", "/employee/promotion-approvals", "/employee/exitprocess/resignation-approvals",
];

/** Attendance: my own, the register and summary, manual entry, then corrections. */
const ATTENDANCE_ORDER = [
  "/attendance", "/attendance/register", "/attendance/monthly-summary",
  "/attendance/manual-punch", "/attendance/manual-punch/approvals", "/attendance/decide",
  "/attendance/unregistered-punches",
];

/** Salary: set up pay, run it, then what comes out of a run (payslips, payment, bonus). */
const SALARY_ORDER = [
  "/salary", "/salary/process", "/salary/assignment", "/salary/assignment/approvals", "/salary/allowance-deduction",
  "/salary/loans", "/salary/it-declaration-approvals",
  "/salary/calculation", "/salary/payroll-runs", "/salary/employee-month", "/salary/payslips",
  "/salary/payment-distribution", "/salary/payments-due", "/salary/bonus",
];

const SideNav: React.FC<SideNavProps> = ({ collapsed, onToggle, isMobile, onNavigate }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const [showLogo, setShowLogo] = useState(!collapsed);
  const [logoVisible, setLogoVisible] = useState(!collapsed);
  const [openKeys, setOpenKeys] = useState<string[]>([]);

  const { hasPermission } = usePermissions();
  // One registry (constants/pageAccess.ts) decides both the menu link and the route guard.
  const { user } = useAuth();
  const can = (path: string) => canOpenPage(path, hasPermission, isSupport(user));
  const { leaveCount, permissionCount } = useApprovalBadges();
  const processConfig = usePayrollProcessConfig();

  const getMenuItems = () => {
    const baseItems = [];

    // Dashboard
    if (can("dashboard/:sectionKey")) {
      baseItems.push({
        key: "/",
        icon: <DashboardOutlined />,
        label: "Dashboard",
        path: "/",
      });
    }

    // Shift Management
    const shiftChildren = [];
    if (can("payrollsettings/shift")) {
      shiftChildren.push({ key: "/payrollsettings/shift", label: "Shift Definitions", path: "/payrollsettings/shift" });
    }
    if (can("shift/roster")) {
      shiftChildren.push({ key: "/shift/roster", label: "Shift Roster", path: "/shift/roster" });
    }
    if (can("shift/bulk-assign")) {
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
    if (can("employee")) {
      employeeChildren.push({ key: "/employee", label: "Employee List", path: "/employee" });
    }
    if (can("employee/helper-list")) {
      employeeChildren.push({ key: "/employee/helper-list", label: "Adolescent List", path: "/employee/helper-list" });
    }

    if (can("employee/exitprocess/resignation-approvals")) {
      employeeChildren.push({ key: "/employee/exitprocess/resignation-approvals", label: "Resignation Approvals", path: "/employee/exitprocess/resignation-approvals" });
    }

    if (can("employee/promotion-approvals")) {
      employeeChildren.push({ key: "/employee/promotion-approvals", label: "Promotion Approvals", path: "/employee/promotion-approvals" });
    }

    if (can("employee/grade-assignment")) {
      employeeChildren.push({ key: "/employee/grade-assignment", label: "Grade Assignment", path: "/employee/grade-assignment" });
    }

    if (can("employee/log-performance")) {
      employeeChildren.push({ key: "/employee/log-performance", label: "Log Performance", path: "/employee/log-performance" });
    }

    if (can("employee/worker-promotion")) {
      employeeChildren.push({ key: "/employee/worker-promotion", label: "Worker Promotion", path: "/employee/worker-promotion" });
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
          children: orderBy(employeeChildren, EMPLOYEE_ORDER),
        });
      }
    }

    // Attendance Module — every link is decided by constants/pageAccess.ts
    const attendanceChildren = [];
    if (can("attendance")) {
      attendanceChildren.push({ key: "/attendance", label: "My Attendance", path: "/attendance" });
    }
    if (can("attendance/register")) {
      attendanceChildren.push({ key: "/attendance/register", label: "Attendance Register", path: "/attendance/register" });
    }
    if (can("attendance/decide")) {
      attendanceChildren.push({ key: "/attendance/decide", label: "Attendance Correction", path: "/attendance/decide" });
    }
    if (can("attendance/monthly-summary")) {
      attendanceChildren.push({ key: "/attendance/monthly-summary", label: "Monthly Summary", path: "/attendance/monthly-summary" });
    }
    if (can("attendance/manual-punch")) {
      attendanceChildren.push({ key: "/attendance/manual-punch", label: "Manual Attendance", path: "/attendance/manual-punch" });
    }
    if (can("attendance/manual-punch/approvals")) {
      attendanceChildren.push({ key: "/attendance/manual-punch/approvals", label: "Manual Punch Approvals", path: "/attendance/manual-punch/approvals" });
    }

    if (can("attendance/unregistered-punches")) {
      attendanceChildren.push({ key: "/attendance/unregistered-punches", label: "Unregistered Punches", path: "/attendance/unregistered-punches" });
    }

    if (attendanceChildren.length > 0) {
      baseItems.push({
        key: "/attendance-module",
        icon: <ScheduleOutlined />,
        label: "Attendance",
        children: orderBy(attendanceChildren, ATTENDANCE_ORDER),
      });
    }

    // Work Management Module — entry needs only the WORK_MANAGEMENT view permission;
    // MACHINE_ASSIGNMENT operations gate the edit controls inside the page.
    if (can("attendance/work-management")) {
      baseItems.push({
        key: "/attendance/work-management",
        icon: <AppstoreOutlined />,
        label: "Work Management",
        path: "/attendance/work-management",
      });
    }

    // Overtime Module
    const overtimeChildren = [];
    if (can("overtime/approvals")) {
      // No pending-count badge here. The count came from a context that fetched once on mount and
      // was never refreshed after an approve/reject, so it sat on the last number it happened to
      // see — showing "1" against an empty queue.
      overtimeChildren.push({
        key: "/overtime/approvals",
        label: "Overtime Approvals",
        path: "/overtime/approvals"
      });
    }
    if (can("overtime/payment")) {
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
    if (can("leave/apply")) {
      leaveChildren.push({ key: "/leave/apply", label: "Leave Apply", path: "/leave/apply" });
    }
    if (can("leave/balances")) {
      leaveChildren.push({ key: "/leave/balances", label: "Leave Balances", path: "/leave/balances" });
    }
    if (can("leave/approvals")) {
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
    if (can("leave/calendar")) {
      // Calendar usually requires viewing own data
      leaveChildren.push({ key: "/leave/calendar", label: "Leave Calendar", path: "/leave/calendar" });
    }
    if (can("leave/holidays")) {
      leaveChildren.push({ key: "/leave/holidays", label: "Holiday Calendar", path: "/leave/holidays" });
    }
    if (can("leave/earned-leave")) {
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
    if (can("permission")) {
      permissionChildren.push({ key: "/permission", label: "My Permission / OD", path: "/permission" });
    }
    if (can("permission/approvals")) {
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
    // Order is applied by SALARY_ORDER when the menu is assembled.
    const salaryChildren = [];
    if (can("salary")) {
      salaryChildren.push({ key: "/salary", label: "Overview", path: "/salary" });
    }
    if (can("salary/process")) {
      salaryChildren.push({ key: "/salary/process", label: "Payroll Process", path: "/salary/process" });
    }
    if (can("salary/calculation")) {
      // The stand-alone Run Payroll page is superseded by Payroll Process. It still works (and obeys the
      // same locks); the server's legacy-pages-visible switch decides whether it is listed. Payroll
      // History is never hidden: it is where every earlier month stays visible.
      if (processConfig?.legacyPagesVisible) {
        salaryChildren.push({ key: "/salary/calculation", label: "Run Payroll", path: "/salary/calculation" });
      }
      salaryChildren.push({ key: "/salary/payroll-runs", label: "Payroll History", path: "/salary/payroll-runs" });
    }
    if (can("salary/employee-month")) {
      salaryChildren.push({ key: "/salary/employee-month", label: "Employee Month", path: "/salary/employee-month" });
    }
    if (can("salary/payment-distribution")) {
      salaryChildren.push({ key: "/salary/payment-distribution", label: "Payment Distribution", path: "/salary/payment-distribution" });
    }
    if (can("salary/payments-due")) {
      salaryChildren.push({ key: "/salary/payments-due", label: "Payments Due", path: "/salary/payments-due" });
    }
    if (can("salary/bonus")) {
      salaryChildren.push({ key: "/salary/bonus", label: "Bonus", path: "/salary/bonus" });
    }
    if (can("salary/assignment")) {
      salaryChildren.push({ key: "/salary/assignment", label: "Salary Assignments", path: "/salary/assignment" });
    }
    if (can("salary/assignment/approvals")) {
      salaryChildren.push({ key: "/salary/assignment/approvals", label: "Assignment Approvals", path: "/salary/assignment/approvals" });
    }
    if (can("salary/payslips")) {
      salaryChildren.push({ key: "/salary/payslips", label: "Payslips", path: "/salary/payslips" });
    }
    if (can("salary/allowance-deduction")) {
      salaryChildren.push({ key: "/salary/allowance-deduction", label: "Allowance & Deductions", path: "/salary/allowance-deduction" });
    }

    if (can("salary/loans")) {
      salaryChildren.push({ key: "/salary/loans", label: "Loans & Advances", path: "/salary/loans" });
    }
    if (can("salary/it-declaration-approvals")) {
      salaryChildren.push({ key: "/salary/it-declaration-approvals", label: "IT & POI Approvals", path: "/salary/it-declaration-approvals" });
    }

    if (salaryChildren.length > 0) {
      baseItems.push({
        key: "/salary-module",
        icon: <DollarOutlined />,
        label: "Salary",
        children: orderBy(salaryChildren, SALARY_ORDER),
      });
    }

    // Reports Module
    if (can("reports")) {
      baseItems.push({
        key: "/reports",
        icon: <BarChartOutlined />,
        label: "Reports",
        path: "/reports",
      });
    }

    // Master Setting
    if (can("payrollsettings")) {
      baseItems.push({
        key: "/payrollsettings",
        icon: <SettingOutlined />,
        label: "Master Setting",
        path: "/payrollsettings",
      });
    }

    // Web Settings
    if (can("superadmin/website-settings")) {
      baseItems.push({
        key: "/superadmin/website-settings",
        icon: <LayoutOutlined />,
        label: "Web Settings",
        path: "/superadmin/website-settings",
      });
    }

    // Help: the guide is for everyone who can sign in.
    baseItems.push({
      key: "/help",
      icon: <QuestionCircleOutlined />,
      label: "Guide",
      path: "/help",
    });

    return orderBy(baseItems, TOP_ORDER);
  };

  const menuItems = getMenuItems();
  const { selected, parent } = navSelection(location.pathname, menuItems);
  const selectedKeys = selected ? [selected] : [];

  // Open the current page's section on load and on navigation; other open sections stay as they are.
  useEffect(() => {
    if (parent) {
      setOpenKeys((keys) => (keys.includes(parent) ? keys : [...keys, parent]));
    }
  }, [location.pathname, parent]);

  // A collapsed sidebar shows sections as hover pop-ups, which must not start out open.
  const isIconOnly = collapsed && !isMobile;
  const [popupKeys, setPopupKeys] = useState<string[]>([]);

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
            openKeys={openKeys}
            onOpenChange={(keys) => setOpenKeys(keys)}
            selectedKeys={selectedKeys}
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
            openKeys={isIconOnly ? popupKeys : openKeys}
            onOpenChange={(keys) => (isIconOnly ? setPopupKeys(keys) : setOpenKeys(keys))}
            selectedKeys={selectedKeys}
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
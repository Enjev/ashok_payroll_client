import React, { useState, useEffect } from "react";
import {
  Layout,
  Dropdown,
  Badge,
  Button,
  Space,
  Typography,
  Modal,
  Form,
  Input,
  Tag,
} from "antd";
import {
  BellOutlined,
  UserOutlined,
  LogoutOutlined,
  MenuOutlined,
} from "@ant-design/icons";
import { authService } from "../../services/api.services";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../../route/AppContext";
import { isSupport } from "../../utils/account";
import "./Header.css";
import WarningDialog from "../../components/WarningDialog";
import logo from "../../assets/logo/ashok_logo_landscape.png";
import toastService from "../../utils/toastService";
import NotificationDrawer from "../../components/Notification/NotificationDrawer";
import { useNotifications } from "../../contexts/NotificationContext";
import RefreshableAvatar from "../../components/RefreshableAvatar";

const { Header: AntHeader } = Layout;
const { Text } = Typography;

interface HeaderProps {
  collapsed: boolean;
  isMobile?: boolean;
  onMenuToggle?: () => void;
}

const Header: React.FC<HeaderProps> = ({
  collapsed,
  isMobile,
  onMenuToggle,
}) => {
  const { user, logout, hasPermission } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [notificationDrawerOpen, setNotificationDrawerOpen] = useState(false);
  const [form] = Form.useForm();

  const { unreadCount, fetchNotifications } = useNotifications();

  // Fetch notifications on mount whenever the logged-in empNo is available
  // TEMPORARILY DISABLED — re-enable when needed
  // useEffect(() => {
  //   if (user?.empNo) {
  //     const hasApprovePermission = hasPermission("PERMISSION:APPROVE");
  //     fetchNotifications(user.empNo, hasApprovePermission);
  //   }
  // }, [user?.empNo, fetchNotifications, hasPermission]);

  // Function to get page title based on current route
  const getPageTitle = () => {
    const path = location.pathname;
    switch (path) {
      case "/":
        return "Dashboard";
      case "/employee":
        return "Employee Management";
      case "/profile":
        return "My Profile";
      case "/settings":
        return "Settings";
      case "/purchase":
        return "Purchase Management";
      case "/finance":
        return "Finance";
      case "/hr":
        return "Human Resources";
      case "/canteen":
        return "Canteen Management";
      case "/stores":
        return "Stores & Inventory";
      case "/rmc-bills":
        return "RMC Bills";
      case "/payrollsettings":
        return "Master Setting";
      case "/payrollsettings/categories":
        return "Categories";
      case "/payrollsettings/division-department":
        return "Departments & Divisions";
      default:
        return "Dashboard";
    }
  };

  const handleNotificationClick = () => {
    setNotificationDrawerOpen(true);
  };

  const handleDrawerClose = () => {
    setNotificationDrawerOpen(false);
  };

  const handleLogout = async () => {
    setIsDialogOpen(true);
  };

  const handleCancel = () => {
    setIsDialogOpen(false);
  };

  const handleProceed = async () => {
    setIsDialogOpen(false);
    await logout();
    navigate("/login");
  };

  const support = isSupport(user);

  const userMenuItems = [
    {
      key: "profile",
      icon: <UserOutlined />,
      label: (
        <Link to={support ? "/change-password" : "/profile"} className="header-dropdown-link">
          {support ? "Change Password" : "My Profile"}
        </Link>
      ),
    },
    {
      type: "divider" as const,
    },
    {
      key: "logout",
      icon: <LogoutOutlined />,
      label: "Logout",
      onClick: handleLogout,
      danger: true,
    },
  ];

  return (
    <>
      <AntHeader
        className={`site-layout-header ${collapsed ? "collapsed" : ""}`}
      >
        {/* Left Side: Mobile Menu Button + Logo */}
        <div className="header-content">
          {isMobile && (
            <Button
              type="text"
              icon={<MenuOutlined />}
              onClick={onMenuToggle}
              className="mobile-menu-btn"
              size="large"
            />
          )}

          <div className="header-title-section">
            <Typography.Title level={4} className="page-title">
              <Link to="/" className="header-logo-link">
                <img
                  src={logo}
                  alt="Company Logo"
                  className="header-logo-img"
                />
              </Link>
            </Typography.Title>
          </div>
        </div>

        {/* Right Side: Notifications & User Profile */}
        <Space size="large">
          {/* Bell icon — badge count is dynamic from NotificationContext */}
          <Badge count={unreadCount} size="small">
            <Button
              type="text"
              icon={<BellOutlined style={{ fontSize: 22 }} />}
              size="large"
              className="header-notification-btn"
              onClick={handleNotificationClick}
            />
          </Badge>

          {/* User Profile Dropdown */}
          <Dropdown
            menu={{
              items: userMenuItems,
              onClick: ({ key }) => {
                if (key === "logout") {
                  handleLogout();
                }
              },
            }}
            placement="bottomRight"
            trigger={["click"]}
            overlayClassName="header-user-dropdown"
          >
            <Button type="text" className="header-user-profile">
              <RefreshableAvatar
                size="small"
                icon={<UserOutlined />}
                src={user?.employeePhotoId || undefined}
                className="header-user-avatar"
              />
              {!isMobile && (
                <Text className="header-user-text">
                  {support ? user?.fullName || user?.username : `${user?.first_name ?? ""} ${user?.last_name ?? ""}`}
                </Text>
              )}
              {support && <Tag color="purple">Support</Tag>}
            </Button>
          </Dropdown>
        </Space>
      </AntHeader>

      {/* Dynamic Notification Drawer */}
      <NotificationDrawer
        open={notificationDrawerOpen}
        onClose={handleDrawerClose}
      />

      <WarningDialog
        open={isDialogOpen}
        title="Confirm Logout"
        content="Are you sure you want to logout?"
        cancelButtonLabel="Cancel"
        proceedButtonLabel="Logout"
        onCancel={handleCancel}
        onProceed={handleProceed}
      />
    </>
  );
};

export default Header;

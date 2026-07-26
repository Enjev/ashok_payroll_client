import React, { useState, useEffect } from "react";
import { Outlet } from "react-router-dom";
import { Layout as AntLayout, Drawer, Button } from "antd";
import SideNav from "../SideNavigation/SideNav";
import "./Layout.css";
import Header from "../Header/Header";

const { Content } = AntLayout;

const Layout: React.FC = () => {
  const [collapsed, setCollapsed] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  // Check for mobile screen size
  useEffect(() => {
    const handleResize = () => {
      const mobile = window.innerWidth <= 768;
      setIsMobile(mobile);
      if (!mobile) {
        setMobileDrawerOpen(false); // Close mobile drawer on desktop
      }
    };

    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const toggleCollapsed = () => {
    if (isMobile) {
      setMobileDrawerOpen(!mobileDrawerOpen);
    } else {
      setCollapsed(!collapsed);
    }
  };

  const closeMobileDrawer = () => {
    setMobileDrawerOpen(false);
  };

  return (
    <AntLayout className="layout-root">
      {/* Desktop Sidebar */}
      {!isMobile && (
        <SideNav collapsed={collapsed} onToggle={toggleCollapsed} />
      )}

      {/* Mobile Drawer */}
      {isMobile && (
        <Drawer
          title={null}
          placement="left"
          onClose={closeMobileDrawer}
          open={mobileDrawerOpen}
          width={250}
          className="mobile-nav-drawer"
          closable={false}
        >
          {/* Custom Header with Close Button */}
          <div className="mobile-drawer-header">
            <span className="mobile-drawer-title">
              Payroll
            </span>
            <Button
              onClick={closeMobileDrawer}
              className="mobile-drawer-close-btn"
              title="Close navigation"
            >
              ✕
            </Button>
          </div>

          <SideNav
            collapsed={false}
            onToggle={closeMobileDrawer}
            isMobile={true}
            onNavigate={closeMobileDrawer}
          />
        </Drawer>
      )}

      {/* Main Layout with Header and Content */}
      <AntLayout
        className={`main-layout-transition ${collapsed ? 'main-layout-collapsed' : 'main-layout-expanded'} ${isMobile ? 'main-layout-mobile' : ''}`}
      >
        {/* Fixed Header */}
        <Header
          collapsed={collapsed}
          isMobile={isMobile}
          onMenuToggle={toggleCollapsed}
        />

        {/* Scrollable Main Content */}
        <Content className="main-content-area">
          <Outlet />
        </Content>
      </AntLayout>
    </AntLayout>
  );
};

export default Layout;

import React, { useState } from "react";
import "../Login/Login.css"; // Reuse login styles
import logo from "../../../assets/logo/jeevan-tech-logo.svg";
import logoFull from "../../../assets/logo/logo.png";
import { Form, Input, Button, Typography } from "antd";
import {
  MailOutlined,
  DollarOutlined,
  TeamOutlined,
  BarChartOutlined,
  SafetyCertificateOutlined,
  ArrowLeftOutlined
} from "@ant-design/icons";


import { useNavigate } from "react-router-dom";
import toastService from "../../../utils/toastService";
import { authService } from "../../../services/api.services";
import { usePageTitle } from "../../../hooks/usePageTitle";

const ForgotPassword: React.FC = () => {
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  usePageTitle("Forgot Password");

  const handleFinish = async (values: { email: string }) => {
    setSubmitting(true);
    try {
      await authService.requestPasswordReset(values.email);
      toastService.success(
        "If the account exists, a reset link has been sent to the provided email."
      );
      navigate("/login");
    } catch (error: any) {
      const message =
        typeof error === "string"
          ? error
          : error?.message || "Unable to process reset request.";
      toastService.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="login-page">
      <div className="login-page__backdrop" aria-hidden />
      <section className="login-modal" role="region" aria-label="Forgot password">

        {/* Left Side - Brand & Info */}
        <div className="login-brand-section">
          <div className="brand-content">
            <div className="brand-logo-container">
              <img src={logo} alt="JeevanTech Payroll" className="brand-logo" />
            </div>
            <Typography.Title level={1} className="brand-heading" style={{ color: "white", marginBottom: 24 }}>
              Smart Payroll Management
            </Typography.Title>
            <Typography.Paragraph className="brand-subtext" style={{ color: "rgba(255,255,255,0.9)", fontSize: 16 }}>
              Streamline your HR operations, automate salary processing, and manage employee data efficiently with our comprehensive solution.
            </Typography.Paragraph>

            <div className="feature-grid">
              <div className="feature-item">
                <div className="feature-icon"><DollarOutlined /></div>
                <span>Salary Automation</span>
              </div>
              <div className="feature-item">
                <div className="feature-icon"><TeamOutlined /></div>
                <span>Employee Management</span>
              </div>
              <div className="feature-item">
                <div className="feature-icon"><BarChartOutlined /></div>
                <span>Smart Reports</span>
              </div>
              <div className="feature-item">
                <div className="feature-icon"><SafetyCertificateOutlined /></div>
                <span>Secure Data</span>
              </div>
            </div>
          </div>
          <div className="brand-pattern"></div>
        </div>

        {/* Right Side - Form Section */}
        <div className="login-form-section">
          <div className="form-container">
            <div className="mobile-logo">
              <img src={logo} alt="Payroll" />
            </div>

            <div className="form-header">
              <Typography.Title level={2} style={{ marginBottom: 8, color: "var(--text-primary)" }}>
                Forgot Password
              </Typography.Title>
              <Typography.Text type="secondary" style={{ fontSize: 16 }}>
                Enter your email address to receive a password reset link.
              </Typography.Text>
            </div>

            <Form 
              layout="vertical" 
              onFinish={handleFinish} 
              onFinishFailed={() => toastService.warning("Please check the form for errors and try again.")}
              className="login-form"
            >
              <Form.Item
                name="email"
                rules={[
                  { required: true, message: "Please enter your email address" },
                  { type: "email", message: "Please enter a valid email address" }
                ]}
              >
                <Input
                  size="large"
                  placeholder="Enter your email address"
                  prefix={<MailOutlined />}
                  style={{ borderRadius: 12 }}
                />
              </Form.Item>

              <Button
                type="primary"
                htmlType="submit"
                className="login-btn"
                block
                loading={submitting}
                disabled={submitting}
                style={{ marginTop: 24 }}
              >
                Send reset link
              </Button>
            </Form>

            <div style={{ marginTop: 24, textAlign: 'center' }}>
              <Button
                type="link"
                icon={<ArrowLeftOutlined />}
                onClick={() => navigate("/login")}
                style={{ color: "var(--button-bg)", fontWeight: 500 }}
              >
                Back to Login
              </Button>
            </div>

          </div>
        </div>

        <div className="login-modal__veil" aria-hidden="true">
          <svg className="login-modal__arc" viewBox="0 0 120 120">
            <circle cx="60" cy="60" r="50" />
          </svg>
          <img
            src={logoFull}
            alt="Jeevan Tech logo animation"
            className="login-modal__overlayLogo"
          />
        </div>
      </section>
      <footer className="login-page__footer">
        <Typography.Text type="secondary">
          © 2025, <a href="https://jeevantech.in/" target="_blank" rel="noopener noreferrer" style={{ color: "inherit", textDecoration: "underline" }}>Jeevan Tech Digital Innovations</a>. All Rights Reserved.
        </Typography.Text>
      </footer>
    </main>
  );
};

export default ForgotPassword;


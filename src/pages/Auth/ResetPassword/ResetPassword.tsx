import React, { useState, useEffect } from "react";
import "../Login/Login.css"; // Reuse login styles
import logo from "../../../assets/logo/jeevan-tech-logo.svg";
import logoFull from "../../../assets/logo/logo.png";
import { Form, Input, Button, Typography, Alert } from "antd";
import {
  LockOutlined,
  DollarOutlined,
  TeamOutlined,
  BarChartOutlined,
  SafetyCertificateOutlined,
  ArrowLeftOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined
} from "@ant-design/icons";

import { useNavigate, useSearchParams } from "react-router-dom";
import toastService from "../../../utils/toastService";
import { authService } from "../../../services/api.services";
import { usePageTitle } from "../../../hooks/usePageTitle";

const ResetPassword: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [submitting, setSubmitting] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [tokenError, setTokenError] = useState<string>("");
  const DEFAULT_EXPIRY_SECONDS = 15 * 60; // fallback only — ideally driven by backend
  const [timeLeft, setTimeLeft] = useState<number>(DEFAULT_EXPIRY_SECONDS);
  const [isTokenExpired, setIsTokenExpired] = useState<boolean>(false);

  usePageTitle("Reset Password");

  useEffect(() => {
    const tokenFromUrl = searchParams.get("token");
    if (!tokenFromUrl) {
      setTokenError("Invalid or missing reset token. Please request a new password reset.");
    } else {
      setToken(tokenFromUrl);
      // Ask the backend for the actual remaining seconds so the countdown
      // is driven by the token's real issuance time, not the page mount time.
      authService.validateResetToken?.(tokenFromUrl)
        .then((res: any) => {
          // Handle the backend response structure: { success, message, data: ValidateResetTokenResponse }
          const tokenData = res?.data;
          
          if (!tokenData) {
            // Fallback to default timer if no response data
            return;
          }

          // Check if token is invalid or used
          if (tokenData.isUsed === true) {
            setTokenError("This reset token has already been used. Please request a new password reset.");
            return;
          }

          // Check if token is expired
          if (tokenData.isExpired === true || tokenData.remainingSeconds <= 0) {
            setIsTokenExpired(true);
            setTimeLeft(0);
            return;
          }

          // Token is valid - set the actual remaining time from backend
          if (typeof tokenData.remainingSeconds === "number" && tokenData.remainingSeconds > 0) {
            setTimeLeft(tokenData.remainingSeconds);
          }
        })
        .catch((error: any) => {
          // If the token is invalid or not found, show error
          const errorMessage = error?.message || error;
          if (errorMessage && typeof errorMessage === "string") {
            setTokenError(errorMessage);
          }
          // If endpoint not available or other errors, silently use fallback timer
        });
    }
  }, [searchParams]);


  // Countdown timer — starts when a valid token is present
  useEffect(() => {
    if (!token || isTokenExpired) return;

    if (timeLeft <= 0) {
      setIsTokenExpired(true);
      return;
    }

    const timerId = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timerId);
          setIsTokenExpired(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timerId);
  }, [token, timeLeft, isTokenExpired]);

  const formatTime = (seconds: number): string => {
    const m = Math.floor(seconds / 60).toString().padStart(2, "0");
    const s = (seconds % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
  };

  const handleFinish = async (values: { newPassword: string; confirmPassword: string }) => {
    if (!token) {
      toastService.error("Invalid reset token");
      return;
    }

    if (values.newPassword !== values.confirmPassword) {
      toastService.error("Passwords do not match");
      return;
    }

    setSubmitting(true);
    try {
      await authService.resetPassword(token, values.newPassword);
      toastService.success("Password reset successfully! You can now login with your new password.");
      navigate("/login");
    } catch (error: any) {
      const message =
        typeof error === "string"
          ? error
          : error?.message || "Failed to reset password. The token may be invalid or expired.";
      toastService.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  if (tokenError) {
    return (
      <main className="login-page">
        <div className="login-page__backdrop" aria-hidden />
        <section className="login-modal" role="region" aria-label="Reset password error">
          <div className="login-brand-section">
            <div className="brand-content">
              <div className="brand-logo-container">
                <img src={logo} alt="JeevanTech Payroll" className="brand-logo" />
              </div>
              <Typography.Title level={1} className="brand-heading" style={{ color: "white", marginBottom: 24 }}>
                Smart Payroll Management
              </Typography.Title>
            </div>
            <div className="brand-pattern"></div>
          </div>

          <div className="login-form-section">
            <div className="form-container">
              <div className="mobile-logo">
                <img src={logo} alt="Payroll" />
              </div>

              <Alert
                message="Invalid Reset Link"
                description={tokenError}
                type="error"
                showIcon
                style={{ marginBottom: 24 }}
              />

              <Button
                type="primary"
                block
                onClick={() => navigate("/forgot-password")}
                style={{ marginBottom: 16 }}
              >
                Request New Reset Link
              </Button>

              <Button
                type="link"
                icon={<ArrowLeftOutlined />}
                onClick={() => navigate("/login")}
                style={{ color: "var(--button-bg)", fontWeight: 500 }}
                block
              >
                Back to Login
              </Button>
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
  }

  return (
    <main className="login-page">
      <div className="login-page__backdrop" aria-hidden />
      <section className="login-modal" role="region" aria-label="Reset password">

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
                Reset Your Password
              </Typography.Title>
              <Typography.Text type="secondary" style={{ fontSize: 16 }}>
                Enter your new password below.
              </Typography.Text>
            </div>

            <Form
              layout="vertical"
              onFinish={handleFinish}
              onFinishFailed={() => toastService.warning("Please check the form for errors and try again.")}
              className="login-form"
            >
              <Form.Item
                name="newPassword"
                label="New Password"
                rules={[
                  { required: true, message: "Please enter your new password" },
                  { min: 8, message: "Password must be at least 8 characters" },
                  {
                    pattern: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&].*$/,
                    message: "Password must contain uppercase, lowercase, digit, and special character"
                  }
                ]}
              >
                <Input.Password
                  size="large"
                  placeholder="Enter new password"
                  prefix={<LockOutlined />}
                  style={{ borderRadius: 12 }}
                />
              </Form.Item>

              <Form.Item
                name="confirmPassword"
                label="Confirm Password"
                dependencies={['newPassword']}
                rules={[
                  { required: true, message: "Please confirm your password" },
                  ({ getFieldValue }) => ({
                    validator(_, value) {
                      if (!value || getFieldValue('newPassword') === value) {
                        return Promise.resolve();
                      }
                      return Promise.reject(new Error('Passwords do not match'));
                    },
                  }),
                ]}
              >
                <Input.Password
                  size="large"
                  placeholder="Confirm new password"
                  prefix={<LockOutlined />}
                  style={{ borderRadius: 12 }}
                />
              </Form.Item>

              {isTokenExpired ? (
                <Alert
                  message="Reset Link Expired"
                  description={
                    <span>
                      Your reset link has expired. Please{" "}
                      <a href="/forgot-password" style={{ fontWeight: 600 }}>request a new one</a>.
                    </span>
                  }
                  type="error"
                  showIcon
                  style={{ marginBottom: 16 }}
                />
              ) : (
                <Alert
                  message={
                    <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <ClockCircleOutlined style={{ color: timeLeft < 120 ? "#ff4d4f" : "#1677ff" }} />
                      <span>
                        Link expires in{" "}
                        <strong style={{ color: timeLeft < 120 ? "#ff4d4f" : "inherit" }}>
                          {formatTime(timeLeft)}
                        </strong>
                      </span>
                    </span>
                  }
                  description={
                    <ul style={{ margin: 0, paddingLeft: 20, fontSize: 12 }}>
                      <li>At least 8 characters long</li>
                      <li>Contains uppercase letter (A-Z)</li>
                      <li>Contains lowercase letter (a-z)</li>
                      <li>Contains number (0-9)</li>
                      <li>Contains special character (@$!%*?&)</li>
                    </ul>
                  }
                  type="info"
                  showIcon={false}
                  style={{ marginBottom: 16, fontSize: 12 }}
                />
              )}

              <Button
                type="primary"
                htmlType="submit"
                className="login-btn"
                block
                loading={submitting}
                disabled={submitting || isTokenExpired}
                icon={<CheckCircleOutlined />}
              >
                Reset Password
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

export default ResetPassword;

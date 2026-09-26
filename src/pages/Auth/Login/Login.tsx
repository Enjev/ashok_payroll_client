import React, { useRef, useState, useEffect } from "react";
import "./Login.css";
import logoFull from "../../../assets/logo/logo.png";
import logo from "../../../assets/logo/jeevan-tech-logo.svg";
import ashokLogo from "../../../assets/logo/ashok_logo.svg";
import { Form, Input, Button, Typography } from "antd";
import {
  UserOutlined,
  LockOutlined,
  DollarOutlined,
  TeamOutlined,
  BarChartOutlined,
  SafetyCertificateOutlined,
  MailOutlined,
  ArrowLeftOutlined,
  ReloadOutlined,
  ClockCircleOutlined
} from "@ant-design/icons";
import { authService, userService } from "../../../services/api.services";
import { permissionService } from "../../../services/permission.services";
import { useAuth } from "../../../route/AppContext";
import { useNavigate, useLocation } from "react-router-dom";
import toastService from "../../../utils/toastService";
import { usePageTitle } from "../../../hooks/usePageTitle";

const RESEND_COOLDOWN_SECONDS = 180; // 3 minutes cooldown for Resend button

const LoginScreen: React.FC = () => {
  const { login, setPermissions, isLoadingPermissions } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  // Holds the route to navigate to once permissions are confirmed loaded
  const [pendingRedirect, setPendingRedirect] = useState<string | null>(null);
  const [form] = Form.useForm();
  const modalRef = useRef<HTMLElement | null>(null);
  const overlayLogoRef = useRef<HTMLImageElement | null>(null);

  // 2FA state
  const [isOtpStep, setIsOtpStep] = useState(false);
  const [tempToken, setTempToken] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [resendTimer, setResendTimer] = useState<number>(RESEND_COOLDOWN_SECONDS);
  const [canResend, setCanResend] = useState<boolean>(false);
  const [resending, setResending] = useState<boolean>(false);
  // The submit button had no busy state at all, so a slow or failing login looked
  // like the click had simply not registered.
  const [submitting, setSubmitting] = useState(false);

  // Show a targeted message when the user was force-logged-out due to
  // another device starting a new session (SESSION_INVALIDATED flow).
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get("reason") === "session_expired") {
      toastService.warning(
        "You have been logged out because your account was signed in on another device."
      );
      // Clean the URL so refreshing doesn't re-trigger the toast
      window.history.replaceState({}, document.title, "/login");
    }
  }, [location.search]);

  // Resend OTP Countdown Timer (3 minutes cooldown)
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isOtpStep && resendTimer > 0) {
      interval = setInterval(() => {
        setResendTimer((prev) => {
          if (prev <= 1) {
            setCanResend(true);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isOtpStep, resendTimer]);

  // Navigate only after permissions have been fully fetched from backend
  useEffect(() => {
    if (pendingRedirect !== null && !isLoadingPermissions) {
      navigate(pendingRedirect);
      setPendingRedirect(null);
    }
  }, [pendingRedirect, isLoadingPermissions, navigate]);
  usePageTitle("Login");

  const triggerSuccessAnimation = () => {
    const node = modalRef.current;
    if (!node) return;
    node.classList.remove("login-modal--animating");
    // Force reflow so animation restarts even if class was already there
    void node.offsetWidth;
    node.classList.add("login-modal--animating");
    overlayLogoRef.current?.classList.remove("login-logo--active");
    void overlayLogoRef.current?.offsetWidth;
    overlayLogoRef.current?.classList.add("login-logo--active");
    document.body.classList.add("login-success-anim");
    setTimeout(() => {
      node.classList.remove("login-modal--animating");
      document.body.classList.remove("login-success-anim");
    }, 3000);
  };

  const handleFinish = async (values: any) => {
    setSubmitting(true);
    try {
      // Original API call for other users
      const response = await authService.login(values.email, values.password);

      // Handle new response structure: { status, message, data: { accessToken, ... } }
      const accessToken = response?.data?.accessToken;
      const requires2Fa = response?.data?.requires2Fa;
      const tempAuthToken = response?.data?.tempAuthToken;

      if (requires2Fa && tempAuthToken) {
        setTempToken(tempAuthToken);
        setIsOtpStep(true);
        setResendTimer(RESEND_COOLDOWN_SECONDS);
        setCanResend(false);
        toastService.success(response?.message || "OTP sent to your email. Please verify.");
      } else if (accessToken) {
        triggerSuccessAnimation();
        // Store the access token without Bearer prefix (industry standard)
        localStorage.setItem("token", accessToken);

        // Use userInfo from login response directly
        const userInfo = response?.data?.user;
        console.log('User info from login:', userInfo);

        if (userInfo?.username || userInfo?.empNo) {
          const userDetails = {
            user_id: userInfo.userId || userInfo.id,
            org_id: 0,
            first_name: userInfo.username ? userInfo.username.split('@')[0] : values.email.split('@')[0],
            last_name: '',
            email: userInfo.username || values.email,
            empNo: userInfo.empNo,
            employeePhotoId: userInfo.employeePhotoId,
          };
          login(userDetails as any);

        } else {
          // Fallback
          const user = {
            user_id: 0,
            org_id: 0,
            first_name: values.email.split('@')[0],
            last_name: '',
            email: values.email,
            username: values.email,
            empNo: response?.data?.user?.empNo
          };
          login(user as any);
        }

        // Fetch user permissions dynamically from permissionService
        const userId = userInfo?.userId || userInfo?.id;
        let permissions: string[] = [];
        if (userId) {
          try {
            permissions = await permissionService.getUserPermissions(String(userId));
            setPermissions(permissions);
          } catch (err) {
            console.error("Failed to load permissions:", err);
            setPermissions([]);
          }
        } else {
          setPermissions([]);
        }

        toastService.success("Login successful!");
        const hasDashboardViewAll = permissions.includes("DASHBOARD:VIEW_ALL");
        const hasAttendanceAdmin = permissions.includes("ATTENDANCE:ADMIN");
        const hasAttendanceViewAll = permissions.includes("ATTENDANCE:VIEW_ALL");
        const hasAttendanceViewOwn = permissions.includes("ATTENDANCE:VIEW_OWN");
        const hasWorkManagement = permissions.some((p: string) => p.startsWith("WORK_MANAGEMENT:"));
        const hasWorkerPromotion = permissions.some((p: string) => p.startsWith("WORKER_PROMOTION:"));
        const hasPayrollSettings = permissions.includes("PAYROLL_SETTINGS:VIEW_ALL");

        let redirectRoute = "/"; // Default fallback
        if (hasDashboardViewAll) {
          redirectRoute = "/";
        } else if (hasAttendanceAdmin) {
          redirectRoute = "/attendance/register";
        } else if (hasAttendanceViewAll) {
          redirectRoute = "/attendance/register";
        } else if (hasAttendanceViewOwn) {
          redirectRoute = "/attendance";
        } else if (hasWorkManagement) {
          redirectRoute = "/attendance/work-management";
        } else if (hasWorkerPromotion) {
          redirectRoute = "/employee/worker-promotion";
        } else if (hasPayrollSettings) {
          redirectRoute = "/payrollsettings";
        } else {
          redirectRoute = "/unauthorized"; // Fallback if no relevant permissions
        }

        // Wait for permissions to finish loading before navigating
        // (avoids the unauthorized page flash caused by the race condition)
        setTimeout(() => setPendingRedirect(redirectRoute), 3000);
      } else {
        modalRef.current?.classList.remove("login-modal--animating");
        // API responded without an access token (e.g. 200 with status: "error")
        toastService.error(response?.message || "Invalid Credentials. Try again.");
      }
    } catch (error: any) {
      modalRef.current?.classList.remove("login-modal--animating");
      console.error("Login error object:", error);

      // If the error came from the backend API (Axios error), show the requested invalid credentials message
      if (error?.response) {
        const status = error.response.status;
        const serverMessage = error.response.data?.message;

        if (status === 401) {
          // Surface the backend's own message (e.g. "Invalid username or password")
          toastService.error(serverMessage || "Invalid Credentials. Please try again.");
        } else if (serverMessage) {
          toastService.error(serverMessage);
        } else {
          toastService.error(
            `Login failed (HTTP ${status}). Please report this issue.`
          );
        }
      } else if (error?.request) {
        toastService.error("Unable to reach the server. Please check your connection or credentials and try again.");
      } else {
        toastService.error(error?.message || "An unexpected error occurred. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!otpCode || otpCode.length < 6) {
      toastService.warning("Please enter a valid 6-digit OTP.");
      return;
    }

    try {
      const response = await authService.verifyOtp(tempToken, otpCode);
      const accessToken = response?.data?.accessToken;

      if (accessToken) {
        setIsOtpStep(false);
        triggerSuccessAnimation();
        // Store the access token without Bearer prefix (industry standard)
        localStorage.setItem("token", accessToken);

        // Use userInfo from login response directly
        const userInfo = response?.data?.user;

        if (userInfo?.username || userInfo?.empNo) {
          const userDetails = {
            user_id: userInfo.userId || userInfo.id,
            org_id: 0,
            first_name: userInfo.username ? userInfo.username.split('@')[0] : userInfo.email?.split('@')[0] || "",
            last_name: '',
            email: userInfo.username || userInfo.email,
            empNo: userInfo.empNo,
            employeePhotoId: userInfo.employeePhotoId,
          };
          login(userDetails as any);

        }

        // Fetch user permissions dynamically from permissionService
        const userId = userInfo?.userId || userInfo?.id;
        let permissions: string[] = [];
        if (userId) {
          try {
            permissions = await permissionService.getUserPermissions(String(userId));
            setPermissions(permissions);
          } catch (err) {
            console.error("Failed to load permissions:", err);
            setPermissions([]);
          }
        } else {
          setPermissions([]);
        }

        toastService.success("Login successful!");
        const hasDashboardViewAll = permissions.includes("DASHBOARD:VIEW_ALL");
        const hasAttendanceAdmin = permissions.includes("ATTENDANCE:ADMIN");
        const hasAttendanceViewAll = permissions.includes("ATTENDANCE:VIEW_ALL");
        const hasAttendanceViewOwn = permissions.includes("ATTENDANCE:VIEW_OWN");
        const hasWorkManagement = permissions.some((p: string) => p.startsWith("WORK_MANAGEMENT:"));
        const hasWorkerPromotion = permissions.some((p: string) => p.startsWith("WORKER_PROMOTION:"));
        const hasPayrollSettings = permissions.includes("PAYROLL_SETTINGS:VIEW_ALL");

        let redirectRoute = "/"; // Default fallback
        if (hasDashboardViewAll) {
          redirectRoute = "/";
        } else if (hasAttendanceAdmin) {
          redirectRoute = "/attendance/register";
        } else if (hasAttendanceViewAll) {
          redirectRoute = "/attendance/register";
        } else if (hasAttendanceViewOwn) {
          redirectRoute = "/attendance";
        } else if (hasWorkManagement) {
          redirectRoute = "/attendance/work-management";
        } else if (hasWorkerPromotion) {
          redirectRoute = "/employee/worker-promotion";
        } else if (hasPayrollSettings) {
          redirectRoute = "/payrollsettings";
        } else {
          redirectRoute = "/unauthorized";
        }

        setTimeout(() => setPendingRedirect(redirectRoute), 3000);
      } else {
        // API responded without an access token (e.g. 200 with status: "error")
        toastService.error(response?.message || "Invalid OTP. Try again.");
      }
    } catch (error: any) {
      console.error("OTP Verification error:", error);
      const serverMessage = error?.response?.data?.message;
      // Surface the backend's own message (e.g. "Invalid or expired OTP")
      toastService.error(serverMessage || "Invalid OTP. Try again.");
    }
  };

  const formatTimer = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const handleResendOtp = async () => {
    if (!canResend || resending || !tempToken) return;
    setResending(true);
    try {
      const response = await authService.resendOtp(tempToken);
      if (response?.data?.tempAuthToken) {
        setTempToken(response.data.tempAuthToken);
      }
      toastService.success(response?.message || "A new OTP has been sent to your email.");
      setResendTimer(RESEND_COOLDOWN_SECONDS);
      setCanResend(false);
      setOtpCode("");
    } catch (error: any) {
      console.error("Resend OTP error:", error);
      const serverMessage = error?.response?.data?.message;
      if (serverMessage) {
        toastService.error(serverMessage);
      } else {
        toastService.error("Failed to resend OTP. Please try again.");
      }
    } finally {
      setResending(false);
    }
  };

  return (
    <main className="login-page">
      <div className="login-page__backdrop" aria-hidden />
      <section
        className="login-modal"
        role="region"
        aria-label="Payroll login"
        ref={modalRef}
      >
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

        {/* Right Side - Login Form */}
        <div className="login-form-section">
          <div className="form-container">
            <div className="mobile-logo">
              <img src={logo} alt="Payroll" />
            </div>

            <div className="form-header" style={{ textAlign: "center" }}>
              <img
                src={ashokLogo}
                alt="Ashok Textile Mills Pvt Ltd"
                className="form-logo"
              />
              <Typography.Title level={2} style={{ marginBottom: 8, color: "var(--text-primary)", textAlign: "center" }}>
                {isOtpStep ? "Two-Factor Authentication" : "Welcome Back"}
              </Typography.Title>
              <Typography.Text type="secondary" style={{ fontSize: 16, display: "block", textAlign: "center" }}>
                {isOtpStep
                  ? "An OTP has been sent to your registered email address."
                  : "Please log in to your account"}
              </Typography.Text>
            </div>

            {!isOtpStep ? (
              <Form
                form={form}
                layout="vertical"
                onFinish={handleFinish}
                onFinishFailed={() => toastService.warning("Please check the form for errors and try again.")}
                initialValues={{ rememberMe: false }}
                className="login-form"
              >
                <Form.Item
                  name="email"
                  rules={[
                    { required: true, message: "Please enter your username" },
                  ]}
                >
                  <Input
                    size="large"
                    placeholder="Username"
                    autoComplete="username"
                    prefix={<UserOutlined />}
                  />
                </Form.Item>

                <Form.Item
                  name="password"
                  rules={[{ required: true, message: "Please enter your password" }]}
                >
                  <Input.Password
                    size="large"
                    placeholder="Password"
                    autoComplete="current-password"
                    prefix={<LockOutlined />}
                    visibilityToggle={false}
                  />
                </Form.Item>

                <div className="login-form__links">
                  <Button
                    type="link"
                    className="login-form__link"
                    onClick={() => navigate("/forgot-password")}
                    style={{ color: "var(--button-bg)", padding: 0 }}
                  >
                    Forgot Password?
                  </Button>
                </div>

                <Button
                  type="primary"
                  htmlType="submit"
                  className="login-btn"
                  size="large"
                  block
                  loading={submitting}
                >
                  {submitting ? "SIGNING IN..." : "LOG IN"}
                </Button>
              </Form>
            ) : (
              <div className="otp-form-wrapper">
                <div className="otp-info-card">
                  <div className="otp-info-card__icon">
                    <MailOutlined />
                  </div>
                  <div className="otp-info-card__text">
                    We sent a 6-digit verification code to your email. Enter it below to proceed.
                  </div>
                </div>

                <div className="otp-inputs-wrapper" onKeyDown={(e) => { if (e.key === "Enter") handleVerifyOtp(); }}>
                  <Input.OTP
                    length={6}
                    size="large"
                    value={otpCode}
                    onChange={(val) => setOtpCode(val)}
                    autoFocus
                  />
                </div>

                <div className="otp-actions">
                  <Button
                    type="primary"
                    onClick={handleVerifyOtp}
                    className="login-btn"
                    size="large"
                    block
                  >
                    VERIFY OTP
                  </Button>

                  <div className="otp-resend-wrapper" style={{ textAlign: "center", margin: "10px 0 4px" }}>
                    {canResend ? (
                      <Button
                        type="link"
                        icon={<ReloadOutlined />}
                        onClick={handleResendOtp}
                        loading={resending}
                        className="otp-resend-btn"
                        style={{
                          color: "var(--button-bg)",
                          fontWeight: 600,
                          fontSize: 14,
                          padding: 0,
                          height: "auto"
                        }}
                      >
                        {resending ? "Resending..." : "Resend OTP"}
                      </Button>
                    ) : (
                      <Typography.Text type="secondary" style={{ fontSize: 13, display: "inline-flex", alignItems: "center", gap: 6 }}>
                        <ClockCircleOutlined />
                        Resend OTP in <strong style={{ color: "var(--text-primary)" }}>{formatTimer(resendTimer)}</strong>
                      </Typography.Text>
                    )}
                  </div>

                  <Button
                    type="link"
                    icon={<ArrowLeftOutlined />}
                    onClick={() => {
                      setIsOtpStep(false);
                      setOtpCode("");
                      setTempToken("");
                      setResendTimer(RESEND_COOLDOWN_SECONDS);
                      setCanResend(false);
                    }}
                    block
                    style={{ color: "var(--text-secondary)", marginTop: 2 }}
                  >
                    Back to Login
                  </Button>
                </div>
              </div>
            )}

          </div>
        </div>

        <div className="login-modal__veil" aria-hidden="true">
          <div className="login-loader-container">
            <div className="login-loader-spinner"></div>
            <img
              src={logoFull}
              alt="Jeevan Tech logo animation"
              className="login-modal__overlayLogo"
              ref={overlayLogoRef}
            />
          </div>
        </div>
      </section>
      <footer className="login-page__footer">
        <Typography.Text type="secondary">
          © 2026, <a href="https://jeevantech.in/" target="_blank" rel="noopener noreferrer" style={{ color: "inherit", textDecoration: "underline" }}>Jeevan Tech Digital Innovations</a>. All Rights Reserved.
        </Typography.Text>
      </footer>
    </main>
  );
};

export { LoginScreen };
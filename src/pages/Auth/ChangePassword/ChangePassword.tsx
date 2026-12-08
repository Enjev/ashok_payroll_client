import React, { useState } from "react";
import { Form, Input, Button, Typography, Space, Row, Col } from "antd";
import { LockOutlined, ArrowLeftOutlined } from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import { authService } from "../../../services/api.services";
import { passwordRules } from "../../../utils/passwordPolicy";
import toastService from "../../../utils/toastService";
import { useAuth } from "../../../route/AppContext";
import { isSupport } from "../../../utils/account";
import "./ChangePassword.css";

const { Title, Text } = Typography;

const ChangePassword: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);

  const handlePasswordChange = async (values: any) => {
    setLoading(true);
    try {
      await authService.changePassword({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });
      // The server invalidates this user's token on a password change, so the
      // session is already dead: sign out cleanly instead of letting the next
      // click fail with "session expired".
      form.resetFields();
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      localStorage.removeItem("permissions");
      // Full navigation resets the in-memory auth state (AppContext) as well; the
      // login page shows "Password changed. Please sign in again." for this reason.
      window.location.href = "/login?reason=password_changed";
    } catch (error: any) {
      toastService.error(error.message || error || "Failed to change password");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="change-password-page">
      <div className="change-password-header-bar">
        <Space size={12}>
          <Button
            type="text"
            icon={<ArrowLeftOutlined />}
            onClick={() => navigate(isSupport(user) ? "/" : "/profile")}
            className="back-btn"
          />
          <Title level={4} style={{ margin: 0 }}>Change Password</Title>
        </Space>
      </div>

      <div className="change-password-content">
        <div className="form-info">
          <Text type="secondary">Ensure your account is secure by using a strong password. A strong password should contain at least 8 characters, including uppercase, lowercase, numbers, and special characters.</Text>
        </div>

        <Form
          form={form}
          layout="vertical"
          onFinish={handlePasswordChange}
          className="password-form-full"
        >
          <Row gutter={[24, 0]}>
            <Col xs={24} md={12} lg={8}>
              <Form.Item
                name="currentPassword"
                label="Current Password"
                rules={[{ required: true, message: "Please enter current password" }]}
              >
                <Input.Password prefix={<LockOutlined className="input-icon" />} placeholder="Enter current password" />
              </Form.Item>

              <Form.Item
                name="newPassword"
                label="New Password"
                rules={[
                  { required: true, message: "Please enter new password" },
                  ...passwordRules
                ]}
              >
                <Input.Password prefix={<LockOutlined className="input-icon" />} placeholder="Enter new password" />
              </Form.Item>

              <Form.Item
                name="confirmPassword"
                label="Confirm New Password"
                dependencies={["newPassword"]}
                rules={[
                  { required: true, message: "Please confirm new password" },
                  ({ getFieldValue }) => ({
                    validator(_, value) {
                      if (!value || getFieldValue("newPassword") === value) {
                        return Promise.resolve();
                      }
                      return Promise.reject(new Error("The two passwords that you entered do not match!"));
                    },
                  }),
                ]}
              >
                <Input.Password prefix={<LockOutlined className="input-icon" />} placeholder="Confirm new password" />
              </Form.Item>

              <Form.Item style={{ marginTop: 32 }}>
                <Button type="primary" htmlType="submit" loading={loading} size="large" style={{ minWidth: 200 }}>
                  Update Password
                </Button>
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </div>
    </div>
  );
};

export default ChangePassword;


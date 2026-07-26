import React from "react";
import {
  Modal,
  Form,
  Row,
  Col,
  Input,
  Spin,
} from "antd";
import type { FormInstance } from "antd";
import { superAdmin } from "../../../../../services/api.services";

interface ContactInfoModalProps {
  open: boolean;
  onCancel: () => void;
  onOk: () => void;
  saveLoading: boolean;
  dropdownLoading: boolean;
  form: FormInstance;
}

export function ContactInfoModal({
  open,
  onCancel,
  onOk,
  saveLoading,
  dropdownLoading,
  form,
}: ContactInfoModalProps) {
  return (
    <Modal
      title="Edit Contact Information"
      open={open}
      onCancel={onCancel}
      onOk={onOk}
      confirmLoading={saveLoading}
      width={800}
      centered
      destroyOnHidden
      okText="Save Changes"
      styles={{ body: {
        padding: "24px",
        maxHeight: "calc(100vh - 200px)",
        overflowY: "auto",
      } }}
    >
      <Spin spinning={dropdownLoading} tip="Loading options...">
        <Form form={form} layout="vertical">
          <Row gutter={[24, 8]}>
            <Col span={24}>
              <Form.Item
                name="mobileNo"
                label="Mobile Number"
                rules={[
                  { required: true, message: "Mobile number is required" },
                  {
                    pattern: /^[6-9][0-9]{9}$/,
                    message: "Must be a valid 10-digit Indian mobile starting with 6-9",
                  },
                ]}
                style={{ marginBottom: 0 }}
              >
                <Input placeholder="Enter mobile number" maxLength={10} />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item name="resMobileNo" label="Residence Mobile" style={{ marginBottom: 0 }}>
                <Input placeholder="Enter residence mobile (optional)" />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item
                name="emailId"
                label="Email"
                validateTrigger={["onBlur"]}
                rules={[
                  { required: true, type: "email", message: "Please enter a valid email" },
                  {
                    validator: async (_, value) => {
                      if (!value) return Promise.resolve();
                      try {
                        const res = await superAdmin.checkUniqueness({ email: value });
                        if (res && res.data && res.data.emailExists) {
                          return Promise.reject(new Error("Email already registered"));
                        }
                        return Promise.resolve();
                      } catch (error) {
                        console.error("Validation check failed", error);
                        return Promise.resolve();
                      }
                    }
                  }
                ]}
                style={{ marginBottom: 0 }}
              >
                <Input placeholder="Enter email address" />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item name="resEmailId" label="Residence Email" style={{ marginBottom: 0 }}>
                <Input placeholder="Enter residence email (optional)" />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Spin>
    </Modal>
  );
}

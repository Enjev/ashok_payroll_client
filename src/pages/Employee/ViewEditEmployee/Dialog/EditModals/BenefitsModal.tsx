import React from "react";
import {
  Modal,
  Form,
  Row,
  Col,
  Input,
  InputNumber,
  Checkbox,
  Space,
  Spin,
} from "antd";
import type { FormInstance } from "antd";

interface BenefitsModalProps {
  open: boolean;
  onCancel: () => void;
  onOk: () => void;
  saveLoading: boolean;
  dropdownLoading: boolean;
  form: FormInstance;
  initialData?: any;
}

export function BenefitsModal({
  open,
  onCancel,
  onOk,
  saveLoading,
  dropdownLoading,
  form,
  initialData,
}: BenefitsModalProps) {
  return (
    <Modal
      title="Edit Benefits"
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
          <Row gutter={[24, 0]}>
            <Col span={12}>
              <div style={{ marginBottom: 16 }}>
                <Form.Item name="isPf" valuePropName="checked" noStyle>
                  <Checkbox disabled={initialData?.pf === "Yes" || initialData?.pf === true}>PF Eligible</Checkbox>
                </Form.Item>
              </div>
              <Form.Item name="pfNo" label="PF Number">
                <Input placeholder="Enter PF number" disabled={!!initialData?.pfNo} />
              </Form.Item>
              <Form.Item name="uanNo" label="UAN Number">
                <Input placeholder="Enter UAN number" disabled={!!initialData?.uanNo} />
              </Form.Item>
              <div style={{ marginBottom: 16 }}>
                <Form.Item name="isEsi" valuePropName="checked" noStyle>
                  <Checkbox disabled={initialData?.esi === "Yes" || initialData?.esi === true}>ESI Eligible</Checkbox>
                </Form.Item>
              </div>
              <Form.Item name="esiNo" label="ESI Number">
                <Input placeholder="Enter ESI number" disabled={!!initialData?.esiNo} />
              </Form.Item>
              <Form.Item name="uhIdNo" label="UH ID Number">
                <Input placeholder="Enter UH ID number" disabled={!!initialData?.uhIdNo} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="volPfPct" label="Voluntary PF %">
                <InputNumber style={{ width: "100%" }} min={0} max={100} placeholder="0-100" />
              </Form.Item>
              <Space direction="vertical" style={{ width: "100%", marginTop: 8 }}>
                <Form.Item name="isTravel" valuePropName="checked" noStyle>
                  <Checkbox>Travel Allowance</Checkbox>
                </Form.Item>
                <Form.Item name="isFood" valuePropName="checked" noStyle>
                  <Checkbox>Food Allowance</Checkbox>
                </Form.Item>
                <Form.Item name="isResidence" valuePropName="checked" noStyle>
                  <Checkbox>Residence Provided</Checkbox>
                </Form.Item>
              </Space>
            </Col>
          </Row>
        </Form>
      </Spin>
    </Modal>
  );
}

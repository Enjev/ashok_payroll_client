import { previewUploadFile } from "../../utils/previewUploadFile";
import React, { useEffect, useState } from "react";
import { Drawer, Form, InputNumber, Button, Row, Col, Typography, Space, Spin, Select, Input, Upload, Table, Divider } from "antd";
import { UploadOutlined, DeleteOutlined } from "@ant-design/icons";
import { employeeTabsService } from "../../services/api.services";
import toastService from "../../utils/toastService";

const { Title, Text } = Typography;
const { Option } = Select;

interface ReleasePoiDrawerProps {
  visible: boolean;
  onClose: () => void;
  empNo: string;
  fy: string;
}

const ReleasePoiDrawer: React.FC<ReleasePoiDrawerProps> = ({ visible, onClose, empNo, fy }) => {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [poiList, setPoiList] = useState<any[]>([]);
  const [fileList, setFileList] = useState<any[]>([]);

  useEffect(() => {
    if (visible && empNo && fy) {
      fetchPoiList();
      form.resetFields();
      setFileList([]);
    }
  }, [visible, empNo, fy]);

  const fetchPoiList = async () => {
    setLoading(true);
    try {
      const response = await employeeTabsService.getPoi(empNo, fy);
      let listData = response?.data || response || [];
      if (!Array.isArray(listData)) {
        listData = [];
      }
      setPoiList(listData);
    } catch (err: any) {
      toastService.error("Failed to load existing POI documents.");
    } finally {
      setLoading(false);
    }
  };

  const handleUpload = async () => {
    try {
      await form.validateFields();
      if (fileList.length === 0) {
        toastService.warning("Please select a file to upload.");
        return;
      }

      const values = form.getFieldsValue();
      const file = fileList[0].originFileObj;

      setUploading(true);
      await employeeTabsService.uploadPoi(
        empNo,
        fy,
        values.section,
        values.amountClaimed,
        values.remarks || "",
        file
      );

      toastService.success("Document uploaded successfully!");
      form.resetFields();
      setFileList([]);
      fetchPoiList(); // Refresh list
    } catch (err: any) {
      if (!err.errorFields) {
        toastService.error(err || "Failed to upload document");
      }
    } finally {
      setUploading(false);
    }
  };

  const uploadProps = {
    onRemove: () => {
      setFileList([]);
    },
    beforeUpload: (file: any) => {
      setFileList([{ ...file, originFileObj: file }]);
      return false; // Prevent automatic upload
    },
    fileList,
    maxCount: 1,
  };

  const columns = [
    { title: "Section", dataIndex: "section", key: "section" },
    { title: "Amount Claimed", dataIndex: "amountClaimed", key: "amountClaimed", render: (v: number) => `₹${v?.toLocaleString() || 0}` },
    { title: "Remarks", dataIndex: "remarks", key: "remarks" },
    { title: "Status", dataIndex: "status", key: "status" },
  ];

  return (
    <Drawer
      title={`Release Proof Of Investments (FY ${fy})`}
      width={700}
      onClose={onClose}
      open={visible}
      destroyOnHidden
    >
      <Space direction="vertical" size="large" style={{ width: '100%' }}>
        <div>
          <Title level={5}>Upload New Document</Title>
          <Form form={form} layout="vertical">
            <Row gutter={16}>
              <Col span={12}>
                <Form.Item name="section" label="Investment Section" rules={[{ required: true, message: 'Please select a section' }]}>
                  <Select placeholder="Select Section">
                    <Option value="80C">Section 80C</Option>
                    <Option value="80D">Section 80D (Medical)</Option>
                    <Option value="HRA">House Rent Allowance (HRA)</Option>
                    <Option value="Section 24">Home Loan Interest</Option>
                    <Option value="80CCD">NPS (80CCD)</Option>
                    <Option value="Other">Other Deductions</Option>
                  </Select>
                </Form.Item>
              </Col>
              <Col span={12}>
                <Form.Item name="amountClaimed" label="Claimed Amount (₹)" rules={[{ required: true, message: 'Please enter amount' }]}>
                  <InputNumber style={{ width: '100%' }} min={0} />
                </Form.Item>
              </Col>
            </Row>

            <Row gutter={16}>
              <Col span={24}>
                <Form.Item name="remarks" label="Remarks / Description">
                  <Input.TextArea rows={2} placeholder="Brief description of the document" />
                </Form.Item>
              </Col>
            </Row>

            <Row gutter={16}>
              <Col span={16}>
                <Form.Item label="Proof Document" required>
                  <Upload {...uploadProps} onPreview={previewUploadFile}>
                    <Button icon={<UploadOutlined />}>Select File</Button>
                  </Upload>
                  <Text type="secondary" style={{ display: 'block', marginTop: 4, fontSize: 12 }}>Max size 5MB. PDF, JPG, PNG only.</Text>
                </Form.Item>
              </Col>
              <Col span={8} style={{ display: 'flex', alignItems: 'center' }}>
                <Button type="primary" onClick={handleUpload} loading={uploading} style={{ width: '100%' }}>
                  Upload POI
                </Button>
              </Col>
            </Row>
          </Form>
        </div>

        <Divider />

        <div>
          <Title level={5}>Previously Uploaded Documents</Title>
          {loading ? (
             <div style={{ textAlign: "center", padding: "20px" }}><Spin /></div>
          ) : (
            <Table
              dataSource={poiList}
              columns={columns}
              rowKey="id"
              pagination={false}
              size="small"
              bordered
            />
          )}
        </div>
      </Space>
    </Drawer>
  );
};

export default ReleasePoiDrawer;

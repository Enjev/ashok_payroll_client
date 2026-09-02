import React, { useState, useEffect } from 'react';
import { Modal, Form, Input, Select, DatePicker, Upload, Button, message, Spin, Row, Col, Typography } from 'antd';
import { UploadOutlined, PictureOutlined } from '@ant-design/icons';
import { performanceLogService, superAdmin, fileUploadService } from '../../../services/api.services';
import toastService from '../../../utils/toastService';
import RefreshableImg from '../../../components/RefreshableImg';
import dayjs from 'dayjs';
import './LogPerformance.css';

const { Title } = Typography;
const { Option } = Select;
const { TextArea } = Input;

interface AddLogModalProps {
  visible: boolean;
  onCancel: () => void;
  onSuccess: () => void;
  editData?: any;
}

const AddLogModal: React.FC<AddLogModalProps> = ({ visible, onCancel, onSuccess, editData }) => {
  const [form] = Form.useForm();
  const [subordinates, setSubordinates] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [fetchingEmployees, setFetchingEmployees] = useState(false);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      fetchSubordinates();
      if (editData) {
        form.setFieldsValue({
          empNo: editData.empNo,
          logType: editData.logType,
          title: editData.title,
          description: editData.description,
          logDate: editData.logDate ? dayjs(editData.logDate) : null,
        });
        setPhotoPreview(editData.imageUrl || null);
      } else {
        form.resetFields();
        setPhotoFile(null);
        setPhotoPreview(null);
      }
    }
  }, [visible, editData, form]);

  const fetchSubordinates = async () => {
    try {
      setFetchingEmployees(true);
      const res = await superAdmin.getSubordinates();
      if (res?.data) {
        setSubordinates(res.data);
      }
    } catch (error: any) {
      toastService.error(error.toString() || 'Failed to fetch subordinates');
    } finally {
      setFetchingEmployees(false);
    }
  };

  const handlePhotoUpload = (file: File) => {
    const isImage = file.type === 'image/jpeg' || file.type === 'image/png' || file.type === 'image/webp' || file.type === 'image/jpg';
    if (!isImage) {
      toastService.error('You can only upload image files (JPEG, PNG, WEBP)!');
      return false;
    }
    const isLt2M = file.size / 1024 / 1024 < 2;
    if (!isLt2M) {
      toastService.error('Image must be smaller than 2MB!');
      return false;
    }

    setPhotoFile(file);
    const reader = new FileReader();
    reader.onload = (e) => {
      setPhotoPreview(e.target?.result as string);
    };
    reader.readAsDataURL(file);
    
    return false; // Prevent default upload behavior
  };

  const onFinish = async (values: any) => {
    try {
      setLoading(true);
      let uploadedImageUrl = editData?.imageUrl || null;

      if (photoFile) {
        const uploadResponse = await fileUploadService.uploadPhoto(photoFile, 'performance');
        if (uploadResponse?.data?.key) {
          uploadedImageUrl = uploadResponse.data.key;
        }
      }

      const payload = {
        empNo: values.empNo,
        logType: values.logType,
        title: values.title,
        description: values.description,
        logDate: values.logDate ? values.logDate.format('YYYY-MM-DD') : null,
        imageUrl: uploadedImageUrl,
      };

      if (editData?.id) {
        await performanceLogService.updateLog(editData.id, payload);
        toastService.success('Performance log updated successfully');
      } else {
        await performanceLogService.createLog(payload);
        toastService.success('Performance log added successfully');
      }
      onSuccess();
    } catch (error: any) {
      toastService.error(error.toString() || 'Failed to save performance log');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      title={<Title level={4}>{editData ? 'Edit Performance Log' : 'Add Performance Log'}</Title>}
      open={visible}
      onCancel={onCancel}
      footer={null}
      width={700}
      className="add-log-modal"
    >
      <Spin spinning={loading}>
        <Form form={form} layout="vertical" onFinish={onFinish}>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="empNo"
                label="Employee"
                rules={[{ required: true, message: 'Please select an employee' }]}
              >
                <Select
                  showSearch
                  placeholder="Search by ID or Name"
                  loading={fetchingEmployees}
                  filterOption={(input, option) =>
                    (option?.label ?? '').toString().toLowerCase().includes(input.toLowerCase())
                  }
                  options={subordinates.map(emp => ({
                    value: emp.empNo,
                    label: `${emp.empNo} - ${emp.firstName} ${emp.lastName || ''}`
                  }))}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="logType"
                label="Log Type"
                rules={[{ required: true, message: 'Please select log type' }]}
              >
                <Select placeholder="Select Type">
                  <Option value="MERIT">Merit</Option>
                  <Option value="DEMERIT">De-merit</Option>
                </Select>
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="title"
                label="Title"
                rules={[{ required: true, message: 'Please enter a title' }]}
              >
                <Input placeholder="Enter brief title (e.g. Late to work)" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="logDate"
                label="Date of Incident"
                rules={[{ required: true, message: 'Please select a date' }]}
              >
                <DatePicker style={{ width: '100%' }} format="YYYY-MM-DD" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={24}>
              <Form.Item
                name="description"
                label="Description"
                rules={[{ required: true, message: 'Please enter description' }]}
              >
                <TextArea rows={4} placeholder="Enter detailed remarks" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={24}>
              <Form.Item label="Proof / Image (Optional)">
                <Upload
                  accept="image/png, image/jpeg, image/webp"
                  beforeUpload={handlePhotoUpload}
                  showUploadList={false}
                >
                  <Button icon={<UploadOutlined />}>Upload Photo</Button>
                </Upload>
                
                {photoPreview && (
                  <div style={{ marginTop: '16px', position: 'relative', width: 'fit-content' }}>
                    <img
                      src={photoPreview}
                      alt="Proof"
                      style={{ maxWidth: '100%', maxHeight: '200px', objectFit: 'contain', border: '1px solid #d9d9d9', borderRadius: '8px' }}
                    />
                    <Button 
                      type="primary" 
                      danger 
                      size="small" 
                      style={{ position: 'absolute', top: 5, right: 5 }}
                      onClick={(e) => { e.stopPropagation(); setPhotoPreview(null); setPhotoFile(null); }}
                    >
                      X
                    </Button>
                  </div>
                )}
                {editData?.imageUrl && !photoPreview && (
                   <div style={{ marginTop: '16px', position: 'relative', width: 'fit-content' }}>
                   <RefreshableImg
                     src={editData.imageUrl}
                     alt="Proof"
                     style={{ maxWidth: '100%', maxHeight: '200px', objectFit: 'contain', border: '1px solid #d9d9d9', borderRadius: '8px' }}
                   />
                 </div>
                )}
              </Form.Item>
            </Col>
          </Row>

          <Row justify="end">
            <Col>
              <Button onClick={onCancel} style={{ marginRight: 8 }}>
                Cancel
              </Button>
              <Button type="primary" htmlType="submit" loading={loading}>
                {editData ? 'Update Log' : 'Save Log'}
              </Button>
            </Col>
          </Row>
        </Form>
      </Spin>
    </Modal>
  );
};

export default AddLogModal;

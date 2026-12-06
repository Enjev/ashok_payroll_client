import ViewFileButton from "../../../../components/DocumentViewer/ViewFileButton";
import React, { useState, useEffect } from 'react';
import { Modal, Form, Input, Select, DatePicker, Upload, Button, message, Spin, Row, Col, Typography } from 'antd';
import { UploadOutlined, PictureOutlined } from '@ant-design/icons';
import { performanceLogService, superAdmin, fileUploadService } from '../../../../services/api.services';
import toastService from '../../../../utils/toastService';
import RefreshableImg from '../../../../components/RefreshableImg';
import dayjs from 'dayjs';
import '../LogPerformance.css';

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
  const [employees, setEmployees] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [photoUploading, setPhotoUploading] = useState(false);
  const [fetchingEmployees, setFetchingEmployees] = useState(false);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      fetchInitialEmployees();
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

  const fetchInitialEmployees = async () => {
    try {
      setFetchingEmployees(true);
      const res = await superAdmin.searchEmployeesQuick('', null, null, null, 50);
      const searchData = Array.isArray(res?.data) ? res.data : (Array.isArray(res?.data?.content) ? res.data.content : (Array.isArray(res) ? res : []));
      if (searchData.length > 0) {
        setEmployees(searchData);
      }
    } catch (error: any) {
      toastService.error(error.toString() || 'Failed to fetch employees');
    } finally {
      setFetchingEmployees(false);
    }
  };

  const handleEmployeeSearch = async (val: string) => {
    if (!val || val.trim().length < 2) return;
    try {
      setFetchingEmployees(true);
      const res = await superAdmin.searchEmployeesQuick(val.trim(), null, null, null, 50);
      const newEmployees = Array.isArray(res?.data) ? res.data : (Array.isArray(res?.data?.content) ? res.data.content : (Array.isArray(res) ? res : []));
      if (Array.isArray(newEmployees) && newEmployees.length > 0) {
        setEmployees((prev) => {
          const map = new Map<string, any>();
          prev.forEach((e) => {
            const id = e.empNo || e.employeeNo || e.id;
            if (id) map.set(String(id), e);
          });
          newEmployees.forEach((e: any) => {
            const id = e.empNo || e.employeeNo || e.id;
            if (id) map.set(String(id), e);
          });
          return Array.from(map.values());
        });
      }
    } catch {
      // ignore
    } finally {
      setFetchingEmployees(false);
    }
  };

  const handlePhotoUpload = (file: File) => {
    const isImage = file.type.startsWith('image/') ||
      file.type === 'image/jpeg' ||
      file.type === 'image/png' ||
      file.type === 'image/webp' ||
      file.type === 'image/jpg';
    if (!isImage) {
      toastService.error('You can only upload image files (JPEG, PNG, WEBP)!');
      return false;
    }
    const isLt5M = file.size / 1024 / 1024 < 5;
    if (!isLt5M) {
      toastService.error('Image must be smaller than 5MB!');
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
      let uploadedImageUrl: string | null = null;

      if (photoFile) {
        setPhotoUploading(true);
        const uploadResponse = await fileUploadService.uploadPhoto(photoFile, 'performance');
        if (uploadResponse?.data?.key) {
          uploadedImageUrl = uploadResponse.data.key;
        } else if (uploadResponse?.key) {
          uploadedImageUrl = uploadResponse.key;
        }
        setPhotoUploading(false);
      } else if (photoPreview) {
        // Preserved existing image from editData
        uploadedImageUrl = editData?.imageUrl || null;
      } else {
        // Photo was explicitly cleared
        uploadedImageUrl = null;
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
      const errMsg = error?.errmessage || error?.message || error?.response?.data?.errmessage || error?.response?.data?.message || (typeof error === 'string' ? error : 'Failed to save performance log');
      toastService.error(errMsg);
    } finally {
      setPhotoUploading(false);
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
        <Form form={form} layout="vertical" onFinish={onFinish} style={{ overflowX: 'hidden' }}>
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
                  onSearch={handleEmployeeSearch}
                  filterOption={(input, option) =>
                    (option?.label ?? '').toString().toLowerCase().includes(input.toLowerCase())
                  }
                  options={employees.map(emp => {
                    const name = emp.empName || (emp.firstName ? `${emp.firstName} ${emp.lastName || ''}`.trim() : '') || emp.name || '';
                    const empNo = emp.empNo || emp.employeeNo || emp.id;
                    return {
                      value: empNo,
                      label: `${empNo} - ${name}`,
                    };
                  })}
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
                  disabled={loading || photoUploading}
                >
                  <Button icon={<UploadOutlined />} loading={photoUploading}>Upload Photo</Button>
                </Upload>

                {photoPreview && (
                  <div style={{ marginTop: '16px', position: 'relative', width: 'fit-content' }}>
                    <RefreshableImg
                      src={photoPreview}
                      alt="Proof"
                      style={{ maxWidth: '100%', maxHeight: '200px', objectFit: 'contain', border: '1px solid #d9d9d9', borderRadius: '8px' }}
                    />
                    <ViewFileButton
                      file={photoFile}
                      src={photoPreview}
                      name="Proof"
                      style={{ position: 'absolute', bottom: 5, right: 5, background: 'rgba(255,255,255,0.85)' }}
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

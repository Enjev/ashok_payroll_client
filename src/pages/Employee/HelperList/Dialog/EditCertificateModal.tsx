import ViewFileButton from "../../../../components/DocumentViewer/ViewFileButton";
import { previewUploadFile } from "../../../../utils/previewUploadFile";
import React, { useEffect, useState } from "react";
import {
  Modal,
  Form,
  Input,
  DatePicker,
  InputNumber,
  Upload,
  Button,
  Space,
  Tag,
  Alert,
  Divider,
  Typography,
} from "antd";
import {
  UploadOutlined,
  FilePdfOutlined,
  FileImageOutlined,
  DeleteOutlined,
  SafetyCertificateOutlined,
} from "@ant-design/icons";
import dayjs, { Dayjs } from "dayjs";
import { superAdmin } from "../../../../services/api.services";
import toastService from "../../../../utils/toastService";
import { HelperEmployeeRecord } from "../HelperList";

const { Text } = Typography;

interface EditCertificateModalProps {
  open: boolean;
  onCancel: () => void;
  onSuccess: () => void;
  employee: HelperEmployeeRecord | null;
}

export const EditCertificateModal: React.FC<EditCertificateModalProps> = ({
  open,
  onCancel,
  onSuccess,
  employee,
}) => {
  const [form] = Form.useForm();
  const [fileList, setFileList] = useState<any[]>([]);
  const [fileUrl, setFileUrl] = useState<string | undefined>(undefined);
  const [fileName, setFileName] = useState<string | undefined>(undefined);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [computedStatus, setComputedStatus] = useState<"Active" | "Inactive">("Active");

  // Load existing certificate data from employee
  useEffect(() => {
    if (open && employee?.empNo) {
      if (employee.certificateNumber) {
        form.setFieldsValue({
          certificateNumber: employee.certificateNumber,
          certificateDate: employee.certificateDate ? dayjs(employee.certificateDate) : undefined,
          validityDays: employee.certificateValidityDays || 180,
          expiryDate: employee.certificateExpiryDate ? dayjs(employee.certificateExpiryDate) : undefined,
          notes: employee.notes || "",
        });
        setFileUrl(employee.certificateUploadUrl);
        if (employee.certificateUploadUrl) {
          const name = employee.certificateUploadUrl.split("/").pop()?.split("?")[0] || "Certificate File";
          setFileName(name);
          setFileList([
            {
              uid: "-1",
              name: name,
              status: "done",
            },
          ]);
        } else {
          setFileList([]);
          setFileName(undefined);
        }

        const isExpired = employee.certificateExpiryDate
          ? dayjs(employee.certificateExpiryDate).startOf("day").isBefore(dayjs().startOf("day"))
          : false;
        setComputedStatus(isExpired ? "Inactive" : "Active");
      } else {
        // Defaults for a new certificate
        const today = dayjs();
        const defaultValidity = 180;
        const defaultExpiry = today.add(defaultValidity, "day");
        form.setFieldsValue({
          certificateNumber: `CERT-${employee.empNo}-${today.format("YYYY")}`,
          certificateDate: today,
          validityDays: defaultValidity,
          expiryDate: defaultExpiry,
          notes: "",
        });
        setFileList([]);
        setFileUrl(undefined);
        setFileName(undefined);
        setComputedStatus("Active");
      }
    }
  }, [open, employee, form]);

  // Recalculate expiry date when certificate date or validity period changes
  const handleValidityOrDateChange = (date?: Dayjs | null, days?: number | null) => {
    const certDate = date !== undefined ? date : form.getFieldValue("certificateDate");
    const valDays = days !== undefined ? days : form.getFieldValue("validityDays");

    if (certDate && valDays) {
      const calculatedExpiry = dayjs(certDate).add(Number(valDays), "day");
      form.setFieldsValue({ expiryDate: calculatedExpiry });
      const isExpired = calculatedExpiry.startOf("day").isBefore(dayjs().startOf("day"));
      setComputedStatus(isExpired ? "Inactive" : "Active");
    }
  };

  // When expiry date is changed manually, update validityDays & status
  const handleExpiryDateChange = (date: Dayjs | null) => {
    if (date) {
      const certDate = form.getFieldValue("certificateDate");
      if (certDate) {
        const days = date.diff(dayjs(certDate), "day");
        form.setFieldsValue({ validityDays: Math.max(0, days) });
      }
      const isExpired = date.startOf("day").isBefore(dayjs().startOf("day"));
      setComputedStatus(isExpired ? "Inactive" : "Active");
    } else {
      setComputedStatus("Inactive");
    }
  };

  const applyPresetDays = (days: number) => {
    form.setFieldsValue({ validityDays: days });
    handleValidityOrDateChange(undefined, days);
  };

  // Upload file directly to backend storage
  const handleFileChange = async (info: any) => {
    let currentFileList = [...info.fileList].slice(-1);
    setFileList(currentFileList);

    if (currentFileList.length > 0) {
      const file = currentFileList[0].originFileObj || currentFileList[0];
      if (file) {
        setFileName(file.name);
        setUploading(true);
        try {
          const uploadRes = await superAdmin.uploadHelperCertificateFile(file);
          if (uploadRes?.data?.url || uploadRes?.data?.key) {
            setFileUrl(uploadRes.data.url || uploadRes.data.key);
            toastService.success("Certificate file uploaded successfully");
          }
        } catch (uploadErr: any) {
          toastService.error(uploadErr?.message || "Failed to upload certificate file");
        } finally {
          setUploading(false);
        }
      }
    } else {
      setFileName(undefined);
      setFileUrl(undefined);
    }
  };

  const handleRemoveFile = () => {
    setFileList([]);
    setFileName(undefined);
    setFileUrl(undefined);
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      if (!employee?.empNo) return;

      const certDateStr = values.certificateDate ? dayjs(values.certificateDate).format("YYYY-MM-DD") : "";
      const expiryDateStr = values.expiryDate ? dayjs(values.expiryDate).format("YYYY-MM-DD") : "";

      const payload = {
        certificateNumber: values.certificateNumber.trim(),
        certificateUploadUrl: fileUrl || undefined,
        certificateDate: certDateStr,
        certificateValidityDays: Number(values.validityDays) || 0,
        certificateExpiryDate: expiryDateStr,
        notes: values.notes?.trim() || undefined,
      };

      setSaving(true);
      await superAdmin.saveHelperCertificate(employee.empNo, payload);
      toastService.success("Work Certificate saved successfully");
      onSuccess();
      onCancel();
    } catch (err: any) {
      if (err?.errorFields) {
        toastService.error("Please fill in all required fields correctly.");
      } else {
        toastService.error(err?.message || "Failed to save certificate.");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <SafetyCertificateOutlined style={{ color: "#1677ff", fontSize: 20 }} />
          <span>Edit Work Certificate — {employee?.empName} ({employee?.empNo})</span>
        </div>
      }
      open={open}
      onCancel={onCancel}
      width={680}
      centered
      destroyOnHidden
      footer={[
        <Button key="cancel" onClick={onCancel} disabled={saving}>
          Cancel
        </Button>,
        <Button key="save" type="primary" onClick={handleSubmit} loading={saving}>
          Save Certificate
        </Button>,
      ]}
    >
      <div style={{ marginBottom: 16 }}>
        <Alert
          message={
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span>
                Employee: <strong>{employee?.empName}</strong> | Department:{" "}
                <strong>{employee?.department || "-"}</strong>
              </span>
              <span>
                Status Preview:{" "}
                <Tag color={computedStatus === "Active" ? "success" : "error"} style={{ fontWeight: 600 }}>
                  {computedStatus.toUpperCase()}
                </Tag>
              </span>
            </div>
          }
          type={computedStatus === "Active" ? "info" : "warning"}
          showIcon
        />
      </div>

      <Form form={form} layout="vertical">
        {/* Certificate Number */}
        <Form.Item
          name="certificateNumber"
          label="Certificate Number"
          rules={[
            { required: true, message: "Please enter certificate number" },
            { whitespace: true, message: "Certificate number cannot be empty" },
          ]}
        >
          <Input
            placeholder="e.g. CERT-10089-2026"
            prefix={<SafetyCertificateOutlined style={{ color: "#bfbfbf" }} />}
          />
        </Form.Item>

        {/* Certificate Date & Validity Period */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
          <Form.Item
            name="certificateDate"
            label="Certificate Date (Issue Date)"
            rules={[{ required: true, message: "Please select certificate date" }]}
          >
            <DatePicker
              style={{ width: "100%" }}
              format="DD/MM/YYYY"
              onChange={(date) => handleValidityOrDateChange(date, undefined)}
            />
          </Form.Item>

          <Form.Item
            name="validityDays"
            label="Certificate Validity Period (Days)"
            rules={[
              { required: true, message: "Please enter validity days" },
              { type: "number", min: 1, message: "Must be at least 1 day" },
            ]}
            extra={
              <Space direction="horizontal" size={4} style={{ marginTop: 4 }}>
                <Text type="secondary" style={{ fontSize: 11 }}>Presets:</Text>
                <Button size="small" type="dashed" onClick={() => applyPresetDays(30)}>30d</Button>
                <Button size="small" type="dashed" onClick={() => applyPresetDays(90)}>90d</Button>
                <Button size="small" type="dashed" onClick={() => applyPresetDays(180)}>180d</Button>
                <Button size="small" type="dashed" onClick={() => applyPresetDays(365)}>365d</Button>
              </Space>
            }
          >
            <InputNumber
              style={{ width: "100%" }}
              min={1}
              max={3650}
              placeholder="e.g. 180"
              onChange={(days) => handleValidityOrDateChange(undefined, days)}
            />
          </Form.Item>
        </div>

        {/* Certificate Expiry Date */}
        <Form.Item
          name="expiryDate"
          label="Certificate Expiry Date"
          rules={[{ required: true, message: "Please select expiry date" }]}
          extra="Auto-calculated from Certificate Date + Validity Period (Days). Automatically sets status to Active/Inactive."
        >
          <DatePicker
            style={{ width: "100%" }}
            format="DD/MM/YYYY"
            onChange={handleExpiryDateChange}
          />
        </Form.Item>

        <Divider style={{ margin: "16px 0" }} />

        {/* Certificate Upload */}
        <Form.Item label="Certificate Upload">
          <Upload.Dragger
            onPreview={previewUploadFile}
            name="certificateFile"
            multiple={false}
            fileList={fileList}
            beforeUpload={() => false}
            onChange={handleFileChange}
            accept=".pdf,.jpg,.jpeg,.png"
            maxCount={1}
            disabled={uploading}
            style={{ padding: "12px 0" }}
          >
            <p className="ant-upload-drag-icon" style={{ marginBottom: 8 }}>
              <UploadOutlined style={{ fontSize: 28, color: "#1677ff" }} />
            </p>
            <p className="ant-upload-text" style={{ fontSize: 13, fontWeight: 500, margin: 0 }}>
              {uploading ? "Uploading..." : "Click or drag certificate document to upload"}
            </p>
            <p className="ant-upload-hint" style={{ fontSize: 11, color: "#8c8c8c", marginTop: 4 }}>
              Supports PDF, PNG, JPG up to 10MB
            </p>
          </Upload.Dragger>

          {fileName && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "8px 12px",
                background: "#f8fafc",
                borderRadius: 6,
                border: "1px solid #e2e8f0",
                marginTop: 8,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                {fileName.toLowerCase().endsWith(".pdf") ? (
                  <FilePdfOutlined style={{ color: "#ef4444", fontSize: 18 }} />
                ) : (
                  <FileImageOutlined style={{ color: "#3b82f6", fontSize: 18 }} />
                )}
                <div>
                  <div style={{ fontSize: 12, fontWeight: 500 }}>{fileName}</div>
                  {fileUrl && (
                    <div style={{ fontSize: 10, color: "#16a34a" }}>
                      Uploaded successfully
                    </div>
                  )}
                </div>
              </div>
              <ViewFileButton
                file={fileList[0]?.originFileObj}
                src={fileUrl}
                name={fileName}
              />
              <Button
                type="text"
                danger
                size="small"
                icon={<DeleteOutlined />}
                onClick={handleRemoveFile}
              >
                Remove
              </Button>
            </div>
          )}
        </Form.Item>

        {/* Optional Notes */}
        <Form.Item name="notes" label="Remarks / Verification Notes">
          <Input.TextArea rows={2} placeholder="Optional medical officer or factory inspector remarks..." />
        </Form.Item>
      </Form>
    </Modal>
  );
};

export default EditCertificateModal;

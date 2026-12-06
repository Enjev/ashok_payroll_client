import React from "react";
import {
  Modal,
  Descriptions,
  Tag,
  Button,
  Space,
  Empty,
  Card,
  Divider,
  Typography,
} from "antd";
import {
  EditOutlined,
  SafetyCertificateOutlined,
  DownloadOutlined,
  FilePdfOutlined,
  FileImageOutlined,
  CalendarOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  ExclamationCircleOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import { viewStoredDocument } from "../../../../utils/viewStoredDocument";
import { HelperEmployeeRecord } from "../HelperList";

const { Text } = Typography;

interface ViewCertificateModalProps {
  open: boolean;
  onCancel: () => void;
  onOpenEdit: () => void;
  employee: HelperEmployeeRecord | null;
}

export const ViewCertificateModal: React.FC<ViewCertificateModalProps> = ({
  open,
  onCancel,
  onOpenEdit,
  employee,
}) => {
  if (!employee) return null;

  const calculateAge = (dobString?: string): number | null => {
    if (!dobString) return null;
    const bDate = dayjs(dobString);
    if (!bDate.isValid()) return null;
    return dayjs().diff(bDate, "year");
  };

  const age = employee.age ?? calculateAge(employee.dob);

  const getExpiryStatusTag = (status?: string) => {
    if (status === "Active") {
      return { label: "Active", color: "success" as const, icon: <CheckCircleOutlined /> };
    }
    if (status === "Inactive") {
      return { label: "Inactive", color: "error" as const, icon: <CloseCircleOutlined /> };
    }
    return { label: "Not Issued", color: "default" as const, icon: <ExclamationCircleOutlined /> };
  };

  const getRenewalStatusTag = (status?: string) => {
    if (!status || status === "Pending") {
      return { label: "Pending Upload", color: "default" as const };
    }
    if (status === "Renewal Overdue") {
      return { label: "Renewal Overdue", color: "error" as const };
    }
    if (status.includes("Due")) {
      return { label: status, color: "warning" as const };
    }
    return { label: "Up to date", color: "success" as const };
  };

  const calculateRenewalDays = (expiryDate?: string, certNumber?: string): number => {
    if (!expiryDate || !certNumber) return 0;
    const today = dayjs().startOf("day");
    const exp = dayjs(expiryDate).startOf("day");
    const diff = exp.diff(today, "day");
    return diff > 0 ? diff : 0;
  };

  const renewalDays = calculateRenewalDays(employee.certificateExpiryDate, employee.certificateNumber);

  const expiryInfo = getExpiryStatusTag(employee.certificateStatus);
  const renewalInfo = getRenewalStatusTag(employee.certificateRenewalStatus);

  const handleDownload = () => {
    if (!employee.certificateUploadUrl) return;
    viewStoredDocument(employee.certificateUploadUrl, "Certificate");
  };

  const hasCertificate = !!employee.certificateNumber;

  return (
    <Modal
      title={
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <SafetyCertificateOutlined style={{ color: "#1677ff", fontSize: 22 }} />
          <span>Work Certificate Details</span>
        </div>
      }
      open={open}
      onCancel={onCancel}
      width={680}
      centered
      destroyOnHidden
      footer={[
        <Button key="close" onClick={onCancel}>
          Close
        </Button>,
        <Button
          key="edit"
          type="primary"
          icon={<EditOutlined />}
          onClick={() => {
            onCancel();
            onOpenEdit();
          }}
        >
          Edit Certificate Information
        </Button>,
      ]}
    >
      {/* Employee Overview Card */}
      <Card
        size="small"
        style={{
          background: "linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%)",
          borderColor: "#bae6fd",
          marginBottom: 20,
          borderRadius: 8,
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Text strong style={{ fontSize: 16, color: "#0369a1" }}>
                {employee.empName}
              </Text>
              <Tag color="blue">{employee.empNo}</Tag>
              {age !== null && (
                <Tag color="cyan" style={{ fontWeight: 600 }}>
                  {age} Years Old (Adolescent)
                </Tag>
              )}
            </div>
            <div style={{ marginTop: 6, fontSize: 13, color: "#475569" }}>
              Department: <strong>{employee.department || "-"}</strong> &nbsp;|&nbsp;
              Accommodation: <strong>{employee.accommodation || "-"}</strong>
            </div>
            {employee.dob && (
              <div style={{ marginTop: 4, fontSize: 12, color: "#64748b" }}>
                <CalendarOutlined style={{ marginRight: 4 }} />
                DOB: {dayjs(employee.dob).format("DD/MM/YYYY")}
              </div>
            )}
          </div>
          <div>
            <Tag
              color={expiryInfo.color}
              icon={expiryInfo.icon}
              style={{ fontSize: 14, padding: "4px 12px", borderRadius: 16 }}
            >
              {expiryInfo.label}
            </Tag>
          </div>
        </div>
      </Card>

      {/* Certificate Details */}
      {hasCertificate ? (
        <>
          <Descriptions
            bordered
            size="middle"
            column={2}
            title={
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontSize: 14, fontWeight: 600 }}>Fitness / Work Certificate Record</span>
                <Tag color={renewalDays > 30 ? "success" : renewalDays > 0 ? "warning" : "default"}>
                  Renewal Days: {renewalDays}
                </Tag>
              </div>
            }
          >
            <Descriptions.Item label="Certificate Number" span={2}>
              <Text strong copyable={{ text: employee.certificateNumber }}>
                {employee.certificateNumber}
              </Text>
            </Descriptions.Item>

            <Descriptions.Item label="Certificate Date">
              {employee.certificateDate ? dayjs(employee.certificateDate).format("DD/MM/YYYY") : "-"}
            </Descriptions.Item>

            <Descriptions.Item label="Validity Period">
              <strong>{employee.certificateValidityDays || 0}</strong> Days
            </Descriptions.Item>

            <Descriptions.Item label="Expiry Date">
              {employee.certificateExpiryDate ? (
                <span
                  style={{
                    color: employee.certificateStatus === "Active" ? "#16a34a" : "#dc2626",
                    fontWeight: 600,
                  }}
                >
                  {dayjs(employee.certificateExpiryDate).format("DD/MM/YYYY")}
                </span>
              ) : (
                "-"
              )}
            </Descriptions.Item>

            <Descriptions.Item label="Status">
              <Tag
                color={employee.certificateStatus === "Active" ? "success" : "error"}
                style={{ fontWeight: 600 }}
              >
                {(employee.certificateStatus || "Inactive").toUpperCase()}
              </Tag>
            </Descriptions.Item>

            <Descriptions.Item label="Renewal Days" span={2}>
              <span
                style={{
                  fontWeight: 600,
                  color: renewalDays > 30 ? "#16a34a" : renewalDays > 0 ? "#d97706" : "#64748b",
                }}
              >
                {renewalDays} {renewalDays === 1 ? "Day" : "Days"}
              </span>
            </Descriptions.Item>

            {employee.notes && (
              <Descriptions.Item label="Remarks" span={2}>
                {employee.notes}
              </Descriptions.Item>
            )}
          </Descriptions>

          {/* Uploaded Certificate Document */}
          <Divider orientation="left" style={{ fontSize: 13, color: "#64748b", margin: "20px 0 12px" }}>
            Certificate Document
          </Divider>

          {employee.certificateUploadUrl ? (
            <Card
              size="small"
              style={{
                borderRadius: 8,
                border: "1px solid #e2e8f0",
                background: "#f8fafc",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  {employee.certificateUploadUrl.toLowerCase().includes(".pdf") ? (
                    <FilePdfOutlined style={{ fontSize: 26, color: "#ef4444" }} />
                  ) : (
                    <FileImageOutlined style={{ fontSize: 26, color: "#2563eb" }} />
                  )}
                  <div>
                    <Text strong style={{ fontSize: 13 }}>
                      {employee.certificateUploadUrl.split("/").pop()?.split("?")[0] || "Certificate Document"}
                    </Text>
                    <div style={{ fontSize: 11, color: "#64748b" }}>Attached Document</div>
                  </div>
                </div>
                <Space>
                  <Button
                    type="primary"
                    ghost
                    size="small"
                    icon={<DownloadOutlined />}
                    onClick={handleDownload}
                  >
                    View
                  </Button>
                </Space>
              </div>
            </Card>
          ) : (
            <div
              style={{
                padding: "16px",
                background: "#f8fafc",
                borderRadius: 8,
                textAlign: "center",
                color: "#64748b",
                border: "1px dashed #cbd5e1",
              }}
            >
              No certificate document uploaded yet. Click <strong>Edit Certificate Information</strong> to upload.
            </div>
          )}
        </>
      ) : (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description={
            <span>
              No work certificate has been created for this employee yet.
            </span>
          }
        >
          <Button
            type="primary"
            icon={<EditOutlined />}
            onClick={() => {
              onCancel();
              onOpenEdit();
            }}
          >
            Create & Upload Certificate
          </Button>
        </Empty>
      )}
    </Modal>
  );
};

export default ViewCertificateModal;

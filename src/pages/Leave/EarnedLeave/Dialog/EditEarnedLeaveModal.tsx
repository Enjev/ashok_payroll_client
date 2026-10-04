import React, { useEffect, useState } from "react";
import {
  Modal,
  Form,
  InputNumber,
  Row,
  Col,
  Tag,
  Divider,
} from "antd";
import { EditOutlined, UserOutlined } from "@ant-design/icons";
import { leaveService } from "../../../../services/api.services";
import toastService from "../../../../utils/toastService";

interface EditEarnedLeaveModalProps {
  open: boolean;
  record: any | null;
  onCancel: () => void;
  onSuccess: () => void;
}

const EditEarnedLeaveModal: React.FC<EditEarnedLeaveModalProps> = ({
  open,
  record,
  onCancel,
  onSuccess,
}) => {
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open && record) {
      const workingDays = Number(record.totalWorkingDays || 0);
      const remDays = record.remainingDays != null
        ? Number(record.remainingDays)
        : (workingDays > 0 ? Number((workingDays % 20).toFixed(1)) : 0);
      const el = record.elDays != null
        ? Number(record.elDays)
        : Math.floor(workingDays / 20);

      form.setFieldsValue({
        totalWorkingDays: workingDays,
        remainingDays: remDays,
        elDays: el,
      });
    }
  }, [open, record, form]);

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      setSubmitting(true);

      const payload = {
        totalWorkingDays: values.totalWorkingDays,
        remainingDays: values.remainingDays,
        openingRemainingDays: record?.openingRemainingDays || 0,
        elDays: values.elDays,
      };

      const res = await leaveService.updateEarnedLeave(record.id, payload);
      if (res?.status || res?.data) {
        toastService.success("Earned Leave calculation updated successfully");
        onSuccess();
        onCancel();
      } else {
        toastService.error(res?.message || "Failed to update record");
      }
    } catch (err: any) {
      if (err?.errorFields) return; // Antd validation error
      toastService.error(err?.response?.data?.message || err?.message || "Failed to update record");
    } finally {
      setSubmitting(false);
    }
  };

  const handleWorkingDaysChange = (val: number | null) => {
    const working = Number(val || 0);
    const el = Math.floor(working / 20);
    const rem = Number((working % 20).toFixed(1));

    form.setFieldsValue({
      elDays: el,
      remainingDays: rem,
    });
  };

  const handleElDaysChange = (val: number | null) => {
    const working = Number(form.getFieldValue("totalWorkingDays") || 0);
    const el = Number(val || 0);
    const rem = Math.max(0, Number((working - el * 20).toFixed(1)));

    form.setFieldsValue({
      remainingDays: rem,
    });
  };

  return (
    <Modal
      title={
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <EditOutlined style={{ color: "#1677ff", fontSize: 20 }} />
          <span style={{ fontSize: 16, fontWeight: 600, color: "#0f172a" }}>
            Edit Earned Leave Calculation
          </span>
        </div>
      }
      open={open}
      onCancel={onCancel}
      onOk={handleSubmit}
      okText="Save Changes"
      confirmLoading={submitting}
      width={680}
      centered
      destroyOnHidden
    >
      {/* Employee Basic Details Banner (Distinct Visual Card) */}
      {record && (
        <div
          style={{
            margin: "8px 0 20px 0",
            padding: "16px 20px",
            background: "linear-gradient(135deg, #f0fdf4 0%, #f8fafc 100%)",
            border: "1px solid #bbf7d0",
            borderRadius: 10,
            boxShadow: "0 1px 3px rgba(0, 0, 0, 0.04)",
          }}
        >
          {/* Header Row: Avatar + Name + ID + Category */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: 14,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <div
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: "50%",
                  background: "#0284c7",
                  color: "#ffffff",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontWeight: 700,
                  fontSize: 16,
                  boxShadow: "0 2px 5px rgba(2, 132, 199, 0.3)",
                }}
              >
                {record.empName?.charAt(0)?.toUpperCase() || <UserOutlined />}
              </div>
              <div>
                <div style={{ fontSize: 16, fontWeight: 700, color: "#0f172a" }}>
                  {record.empName}
                </div>
                <div style={{ fontSize: 12, color: "#64748b" }}>
                  Employee ID: <span style={{ fontWeight: 600, color: "#0284c7" }}>{record.empNo}</span>
                </div>
              </div>
            </div>

            <Tag
              color={record.category?.toUpperCase()?.includes("STAFF") ? "purple" : "green"}
              style={{
                fontSize: 12,
                padding: "3px 12px",
                borderRadius: 12,
                fontWeight: 600,
                border: "none",
              }}
            >
              {record.category && record.category !== "-" ? record.category : "Worker"}
            </Tag>
          </div>

          {/* 3-Column Info Details */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr 1fr",
              gap: "12px 16px",
              paddingTop: 12,
              borderTop: "1px dashed #cbd5e1",
            }}
          >
            <div>
              <div style={{ fontSize: 11, color: "#64748b", textTransform: "uppercase", fontWeight: 600 }}>
                Department
              </div>
              <div style={{ fontSize: 13, fontWeight: 600, color: "#1e293b", marginTop: 2 }}>
                {record.department || "-"}
              </div>
            </div>
            <div>
              <div style={{ fontSize: 11, color: "#64748b", textTransform: "uppercase", fontWeight: 600 }}>
                Designation
              </div>
              <div style={{ fontSize: 13, fontWeight: 600, color: "#1e293b", marginTop: 2 }}>
                {record.designation || "-"}
              </div>
            </div>
            <div>
              <div style={{ fontSize: 11, color: "#64748b", textTransform: "uppercase", fontWeight: 600 }}>
                Branch
              </div>
              <div style={{ fontSize: 13, fontWeight: 600, color: "#1e293b", marginTop: 2 }}>
                {record.branch || "-"}
              </div>
            </div>
          </div>
        </div>
      )}

      <Divider style={{ margin: "0 0 20px 0" }}>
        <span
          style={{
            fontSize: 12,
            color: "#64748b",
            fontWeight: 600,
            textTransform: "uppercase",
            letterSpacing: "0.05em",
          }}
        >
          Update Opening Values
        </span>
      </Divider>

      {/* Form Input Section */}
      <Form form={form} layout="vertical">
        <Row gutter={16}>
          <Col span={12}>
            <Form.Item
              name="totalWorkingDays"
              label="Opening Total Working Days"
              rules={[{ required: true, message: "Please enter opening total working days" }]}
              tooltip="Total working days ÷ 20 calculates EL Days and Remaining Days"
            >
              <InputNumber
                style={{ width: "100%", borderRadius: 6 }}
                min={0}
                max={366}
                step={0.5}
                onChange={handleWorkingDaysChange}
              />
            </Form.Item>
          </Col>

          <Col span={12}>
            <Form.Item
              name="remainingDays"
              label="Remaining Days"
              tooltip="Total working days ÷ 20 remainder (carried forward as remaining balance)"
            >
              <InputNumber
                style={{ width: "100%", borderRadius: 6 }}
                min={0}
                step={0.5}
              />
            </Form.Item>
          </Col>

          <Col span={24}>
            <Form.Item
              name="elDays"
              label="Opening EL Days"
              rules={[{ required: true, message: "Please enter opening EL days" }]}
              tooltip="Earned Leave Days: Floor(Total working days ÷ 20)"
            >
              <InputNumber
                style={{ width: "100%", borderRadius: 6 }}
                min={0}
                step={1}
                onChange={handleElDaysChange}
              />
            </Form.Item>
          </Col>

          {/* <Col span={24}>
            <div
              style={{
                marginTop: 2,
                marginBottom: 10,
                padding: "10px 14px",
                background: "#f0fdf4",
                border: "1px solid #bbf7d0",
                borderRadius: 8,
                fontSize: 12,
                color: "#166534",
                lineHeight: 1.5,
              }}
            >
              <strong>Calculation Rule:</strong> Total working days ÷ 20 = <strong>EL Days</strong>. Any remaining balance (e.g. <strong>150 days</strong> ÷ 20 = <strong>7 EL Days</strong> with <strong>10 Remaining Days</strong>) will be carried forward as the remaining balance.
            </div>
          </Col> */}
        </Row>
      </Form>
    </Modal>
  );
};

export default EditEarnedLeaveModal;

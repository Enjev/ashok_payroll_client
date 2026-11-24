import React, { useEffect, useState } from "react";
import { Modal, Form, InputNumber, DatePicker, Input, Row, Col, Divider, Typography } from "antd";
import { EditOutlined, UserOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import { leaveService } from "../../../../services/api.services";
import toastService from "../../../../utils/toastService";
import { getErrorMessage } from "../../../../utils/errorMessage";

const { Text } = Typography;

interface EditEarnedLeaveModalProps {
  open: boolean;
  record: any | null;
  onCancel: () => void;
  onSuccess: () => void;
}

/**
 * Opening EL values carried over from the old system, as of the end of a month. From the month
 * after it, EL is calculated here whenever attendance is finalized.
 */
const EditEarnedLeaveModal: React.FC<EditEarnedLeaveModalProps> = ({ open, record, onCancel, onSuccess }) => {
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);
  const [workedDays, setWorkedDays] = useState<number>(0);

  useEffect(() => {
    if (open && record) {
      const worked = Number(record.openingWorkedDays ?? 0);
      setWorkedDays(worked);
      form.setFieldsValue({
        asOfMonth: record.openingAsOfMonth
          ? dayjs(record.openingAsOfMonth + "-01")
          : dayjs().subtract(1, "month"),
        openingWorkedDays: worked,
        openingRemainingDays: Number(record.openingRemainingDays ?? 0),
        openingElBalance: Number(record.openingElBalance ?? 0),
        remarks: undefined,
      });
    }
  }, [open, record, form]);

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      setSubmitting(true);
      const res = await leaveService.saveElOpening(record.empNo, {
        asOfMonth: values.asOfMonth.format("YYYY-MM"),
        openingWorkedDays: values.openingWorkedDays,
        openingRemainingDays: values.openingRemainingDays,
        openingElBalance: values.openingElBalance,
        remarks: values.remarks,
      });
      if (res?.status) {
        toastService.success("Opening EL values saved");
        onSuccess();
        onCancel();
      } else {
        toastService.error(res?.message || "Failed to save opening values");
      }
    } catch (err: any) {
      if (err?.errorFields) return; // antd validation error
      toastService.error(getErrorMessage(err, "Failed to save opening values"));
    } finally {
      setSubmitting(false);
    }
  };

  // Days worked since joining leave a carry of (worked mod 20) when EL has accrued from day one,
  // so suggest it. It stays editable: the old system may differ.
  const handleWorkedChange = (val: number | null) => {
    const worked = Number(val || 0);
    setWorkedDays(worked);
    form.setFieldsValue({ openingRemainingDays: Number((worked % 20).toFixed(2)) });
  };

  return (
    <Modal
      title={
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <EditOutlined style={{ color: "#1677ff", fontSize: 20 }} />
          <span style={{ fontSize: 16, fontWeight: 600, color: "#0f172a" }}>Opening Earned Leave Values</span>
        </div>
      }
      open={open}
      onCancel={onCancel}
      onOk={handleSubmit}
      okText="Save Changes"
      confirmLoading={submitting}
      destroyOnClose
      width={560}
    >
      {record && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
            padding: "10px 14px",
            background: "#f8fafc",
            border: "1px solid #e2e8f0",
            borderRadius: 8,
            marginBottom: 12,
          }}
        >
          <UserOutlined style={{ color: "#64748b" }} />
          <div>
            <div style={{ fontWeight: 600 }}>{record.empName}</div>
            <Text type="secondary" style={{ fontSize: 12 }}>
              Employee ID: {record.empNo}
              {record.dateOfJoining ? ` · Joined ${dayjs(record.dateOfJoining).format("DD MMM YYYY")}` : ""}
            </Text>
          </div>
        </div>
      )}

      <Divider orientation="center" style={{ margin: "12px 0", fontSize: 12, color: "#64748b" }}>
        VALUES FROM THE OLD SYSTEM
      </Divider>

      <Form form={form} layout="vertical">
        <Form.Item
          name="asOfMonth"
          label="Values are as of the end of"
          rules={[{ required: true, message: "Select the cut-over month" }]}
          tooltip="EL is calculated here from the month after this one, once its attendance is finalized."
        >
          <DatePicker picker="month" format="MMM YYYY" style={{ width: "100%" }} allowClear={false} />
        </Form.Item>

        <Row gutter={16}>
          <Col span={12}>
            <Form.Item
              name="openingWorkedDays"
              label="Opening Total Working Days"
              rules={[{ required: true, message: "Required" }]}
              tooltip="All days worked from joining until the cut-over. Employees need 240 to be eligible for EL."
            >
              <InputNumber min={0} step={0.5} precision={2} style={{ width: "100%" }} onChange={handleWorkedChange} />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item
              name="openingRemainingDays"
              label="Remaining Days"
              rules={[
                { required: true, message: "Required" },
                {
                  validator: (_, v) =>
                    v == null || Number(v) < 20
                      ? Promise.resolve()
                      : Promise.reject(new Error("Must be below 20")),
                },
              ]}
              tooltip="The part-way count towards the next EL day (below 20). Suggested from the working days; edit if the old system differs."
            >
              <InputNumber min={0} max={19.99} step={0.5} precision={2} style={{ width: "100%" }} />
            </Form.Item>
          </Col>
        </Row>

        <Form.Item
          name="openingElBalance"
          label="Opening EL Days"
          rules={[{ required: true, message: "Required" }]}
          extra={`Earned since joining: ${Math.floor(workedDays / 20)} day(s). The balance is that minus any EL already taken or paid out.`}
        >
          <InputNumber min={0} step={0.5} precision={2} style={{ width: "100%" }} />
        </Form.Item>

        <Form.Item name="remarks" label="Remarks">
          <Input.TextArea rows={2} maxLength={500} placeholder="Optional" />
        </Form.Item>
      </Form>
    </Modal>
  );
};

export default EditEarnedLeaveModal;

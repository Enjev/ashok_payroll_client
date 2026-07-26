import React, { useEffect, useState } from "react";
import { Col, DatePicker, Form, Input, Modal, Radio, Row } from "antd";
import dayjs from "dayjs";

interface PauseResumeModalProps {
  open: boolean;
  loading?: boolean;
  loanDetails: any;
  onCancel: () => void;
  onSubmit: (payload: any) => Promise<void>;
}

const PauseResumeModal: React.FC<PauseResumeModalProps> = ({
  open,
  loading,
  loanDetails,
  onCancel,
  onSubmit,
}) => {
  const [form] = Form.useForm();
  const pauseOption = Form.useWatch("pauseOption", form);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    if (open) {
      form.resetFields();
      if (loanDetails) {
        setIsPaused(loanDetails.status === "Paused");
        form.setFieldsValue({
          pauseOption: "Immediately",
        });
      }
    }
  }, [loanDetails, form, open]);

  const handleOk = async () => {
    try {
      const values = await form.validateFields();
      const payload = {
        ...values,
        pauseFromMonth: values.pauseFromMonth ? values.pauseFromMonth.format("YYYY-MM") : undefined,
        resumeMonth: values.resumeMonth ? values.resumeMonth.format("YYYY-MM") : undefined,
      };
      await onSubmit(payload);
      form.resetFields();
    } catch (_err) {
      // Form validation error - already shown by antd
    }
  };

  return (
    <Modal
      title={
        <span style={{ fontSize: 18, fontWeight: 600 }}>
          {isPaused ? "Resume Instalment Deduction" : "Pause Instalment Deduction"}
        </span>
      }
      open={open}
      onCancel={onCancel}
      onOk={handleOk}
      confirmLoading={loading}
      okText={isPaused ? "Resume" : "Pause Deduction"}
      width={500}
      destroyOnHidden
    >
      {loanDetails && (
        <div style={{ marginBottom: 20, padding: 12, backgroundColor: "#f5f5f5", borderRadius: 8 }}>
          <div style={{ fontWeight: 500, marginBottom: 4 }}>
            Loan Ref: #{loanDetails.id} ({loanDetails.loanTypeName})
          </div>
          <div style={{ color: "#555" }}>
            Employee: {loanDetails.employeeId} - {loanDetails.employeeName}
          </div>
          <div style={{ color: "#555" }}>
            Current Status:{" "}
            <span style={{ color: isPaused ? "#fa8c16" : "#52c41a", fontWeight: 600 }}>
              {loanDetails.status}
            </span>
          </div>
        </div>
      )}

      <Form form={form} layout="vertical">
        {isPaused ? (
          <Row gutter={[16, 12]}>
            <Col span={24}>
              <Form.Item
                name="resumeOption"
                label="Resume Option"
                rules={[{ required: true }]}
                initialValue="Immediately"
              >
                <Radio.Group style={{ width: "100%" }}>
                  <Radio.Button value="Immediately" style={{ width: "50%", textAlign: "center" }}>
                    Immediately
                  </Radio.Button>
                  <Radio.Button value="Scheduled" style={{ width: "50%", textAlign: "center" }}>
                    Scheduled Month
                  </Radio.Button>
                </Radio.Group>
              </Form.Item>
            </Col>

            <Form.Item noStyle shouldUpdate={(prev, curr) => prev.resumeOption !== curr.resumeOption}>
              {({ getFieldValue }) =>
                getFieldValue("resumeOption") === "Scheduled" ? (
                  <Col span={24}>
                    <Form.Item
                      name="resumeMonth"
                      label="Select Resume Month"
                      rules={[{ required: true, message: "Please select resume month" }]}
                    >
                      <DatePicker picker="month" format="YYYY-MM" style={{ width: "100%" }} />
                    </Form.Item>
                  </Col>
                ) : null
              }
            </Form.Item>
          </Row>
        ) : (
          <Row gutter={[16, 12]}>
            <Col span={24}>
              <Form.Item name="pauseOption" label="Pause Option" rules={[{ required: true }]}>
                <Radio.Group style={{ width: "100%" }}>
                  <Radio.Button value="Immediately" style={{ width: "50%", textAlign: "center" }}>
                    Immediately
                  </Radio.Button>
                  <Radio.Button value="Scheduled" style={{ width: "50%", textAlign: "center" }}>
                    On Scheduled Month
                  </Radio.Button>
                </Radio.Group>
              </Form.Item>
            </Col>

            {pauseOption === "Scheduled" && (
              <Col span={24}>
                <Form.Item
                  name="pauseFromMonth"
                  label="Pause From Month"
                  rules={[{ required: true, message: "Please select start month" }]}
                >
                  <DatePicker picker="month" format="YYYY-MM" style={{ width: "100%" }} />
                </Form.Item>
              </Col>
            )}

            <Col span={24}>
              <Form.Item name="resumeMonth" label="Automatically Resume Month (Optional)">
                <DatePicker picker="month" format="YYYY-MM" style={{ width: "100%" }} />
              </Form.Item>
            </Col>

            <Col span={24}>
              <Form.Item
                name="reason"
                label="Reason for Suspension"
                rules={[{ required: true, message: "Please enter a reason" }]}
              >
                <Input.TextArea rows={3} placeholder="Provide details for pausing the deductions" />
              </Form.Item>
            </Col>
          </Row>
        )}
      </Form>
    </Modal>
  );
};

export default PauseResumeModal;

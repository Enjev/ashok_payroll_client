import React, { useEffect } from "react";
import { Col, DatePicker, Form, Input, InputNumber, Modal, Row, Select } from "antd";
import dayjs from "dayjs";

interface RecordRepaymentModalProps {
  open: boolean;
  loading?: boolean;
  loanDetails: any;
  onCancel: () => void;
  onSubmit: (payload: any) => Promise<void>;
}

const RecordRepaymentModal: React.FC<RecordRepaymentModalProps> = ({
  open,
  loading,
  loanDetails,
  onCancel,
  onSubmit,
}) => {
  const [form] = Form.useForm();

  useEffect(() => {
    if (open) {
      form.resetFields();
    }
  }, [form, open]);

  const handleOk = async () => {
    try {
      const values = await form.validateFields();
      const payload = {
        ...values,
        repaymentDate: values.repaymentDate ? values.repaymentDate.format("YYYY-MM-DD") : undefined,
      };
      await onSubmit(payload);
      form.resetFields();
    } catch (_err) {
      // Form validation error - already shown by antd
    }
  };

  return (
    <Modal
      title={<span style={{ fontSize: 18, fontWeight: 600 }}>Record Manual Repayment</span>}
      open={open}
      onCancel={onCancel}
      onOk={handleOk}
      confirmLoading={loading}
      okText="Record Repayment"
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
            Remaining Balance: <strong style={{ color: "#f5222d" }}>₹{loanDetails.outstandingBalance?.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</strong>
          </div>
        </div>
      )}

      <Form form={form} layout="vertical">
        <Row gutter={[16, 12]}>
          <Col span={24}>
            <Form.Item
              name="repaymentAmount"
              label="Repayment Amount (₹)"
              rules={[
                { required: true, message: "Please enter repayment amount" },
                {
                  validator: (_, value) => {
                    if (value && loanDetails && value > loanDetails.outstandingBalance) {
                      return Promise.reject(new Error("Repayment amount cannot exceed outstanding balance"));
                    }
                    return Promise.resolve();
                  },
                },
              ]}
            >
              <InputNumber min={1} precision={2} style={{ width: "100%" }} placeholder="Amount paid" />
            </Form.Item>
          </Col>

          <Col span={24}>
            <Form.Item
              name="repaymentDate"
              label="Repayment Date"
              rules={[{ required: true, message: "Please select repayment date" }]}
            >
              <DatePicker style={{ width: "100%" }} format="YYYY-MM-DD" />
            </Form.Item>
          </Col>

          <Col span={12}>
            <Form.Item
              name="paymentMode"
              label="Payment Mode"
              rules={[{ required: true, message: "Please select payment mode" }]}
            >
              <Select
                placeholder="Payment Mode"
                options={[
                  { value: "Cash", label: "Cash" },
                  { value: "Cheque", label: "Cheque" },
                  { value: "Bank Transfer", label: "Bank Transfer" },
                  { value: "UPI", label: "UPI" },
                ]}
              />
            </Form.Item>
          </Col>

          <Col span={12}>
            <Form.Item
              name="depositToAccount"
              label="Deposit to Account"
              rules={[{ required: true, message: "Please select deposit account" }]}
            >
              <Select
                placeholder="Select Bank Account"
                options={[
                  { value: "HDFC Bank A/c 2020", label: "HDFC Bank A/c 2020" },
                  { value: "ICICI Bank A/c 1010", label: "ICICI Bank A/c 1010" },
                  { value: "SBI Bank A/c 5050", label: "SBI Bank A/c 5050" },
                  { value: "Cash Drawer", label: "Petty Cash Account" },
                ]}
              />
            </Form.Item>
          </Col>

          <Col span={24}>
            <Form.Item name="referenceNumber" label="Reference Number (Optional)">
              <Input placeholder="Txn ID, Cheque No, etc." />
            </Form.Item>
          </Col>
        </Row>
      </Form>
    </Modal>
  );
};

export default RecordRepaymentModal;

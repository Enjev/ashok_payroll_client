import React, { useEffect, useState } from "react";
import { Modal, Form, Select, Typography, Space, Tag, Alert, Divider, Row, Col, Button, Spin } from "antd";
import {
  BankOutlined,
  DollarCircleOutlined,
  CalendarOutlined,
  TeamOutlined,
  SafetyCertificateOutlined,
  CheckCircleOutlined,
} from "@ant-design/icons";
import { superAdmin } from "../../../../services/api.services";
import { CompanyBankAccountData } from "../../../../types";
import toastService from "../../../../utils/toastService";

const { Text } = Typography;

export interface CompanyDisbursementSelection {
  companyId: number;
  companyName: string;
  companyBankAccountId: number;
  companyBankName: string;
  companyBankAcNo: string;
  companyBankIfsc: string;
}

interface CompanyOption {
  companyId: number;
  companyCode: string;
  companyName: string;
}

interface SavePaymentDistributionModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: (selection: CompanyDisbursementSelection) => Promise<void>;
  loading: boolean;
  selectedCount: number;
  totalAmount: number;
  paidDate?: string;
  earningsType?: string;
  earningPeriod?: string;
}

const SavePaymentDistributionModal: React.FC<SavePaymentDistributionModalProps> = ({
  open,
  onClose,
  onConfirm,
  loading,
  selectedCount,
  totalAmount,
  paidDate,
  earningsType,
  earningPeriod,
}) => {
  const [form] = Form.useForm();
  const [companies, setCompanies] = useState<CompanyOption[]>([]);
  const [loadingCompanies, setLoadingCompanies] = useState(false);

  const [bankAccounts, setBankAccounts] = useState<CompanyBankAccountData[]>([]);
  const [loadingBanks, setLoadingBanks] = useState(false);

  const selectedCompanyId = Form.useWatch("companyId", form);
  const selectedBankAccountId = Form.useWatch("bankAccountId", form);

  // Load Active Companies on Modal Open
  useEffect(() => {
    if (open) {
      form.resetFields();
      setBankAccounts([]);
      fetchCompanies();
    }
  }, [open, form]);

  // Load Active Company Bank Accounts when Company selection changes
  useEffect(() => {
    if (selectedCompanyId) {
      fetchBankAccounts(selectedCompanyId);
      form.setFieldsValue({ bankAccountId: undefined });
    } else {
      setBankAccounts([]);
      form.setFieldsValue({ bankAccountId: undefined });
    }
  }, [selectedCompanyId, form]);

  const fetchCompanies = async () => {
    setLoadingCompanies(true);
    try {
      const response = await superAdmin.getActiveCompanies();
      let companyList: any[] = [];
      if (Array.isArray(response)) {
        companyList = response;
      } else if (response?.data && Array.isArray(response.data)) {
        companyList = response.data;
      } else if (response?.status && Array.isArray(response.data?.content)) {
        companyList = response.data.content;
      }

      const mapped: CompanyOption[] = companyList.map((item: any) => ({
        companyId: item.companyId,
        companyCode: item.companyCode || "",
        companyName: item.companyName || "",
      }));

      setCompanies(mapped);

      // If only 1 company exists, auto-select it for user convenience
      if (mapped.length === 1) {
        form.setFieldsValue({ companyId: mapped[0].companyId });
      }
    } catch (error: any) {
      console.error("Failed to load active companies", error);
      toastService.error("Failed to load companies list");
    } finally {
      setLoadingCompanies(false);
    }
  };

  const fetchBankAccounts = async (companyId: number) => {
    setLoadingBanks(true);
    try {
      const response = await superAdmin.getActiveCompanyBankAccounts(companyId);
      let accountList: CompanyBankAccountData[] = [];
      if (response?.data && Array.isArray(response.data)) {
        accountList = response.data;
      } else if (Array.isArray(response)) {
        accountList = response;
      }

      setBankAccounts(accountList);

      // If only 1 bank account exists for this company, auto-select it
      if (accountList.length === 1 && accountList[0].bankAccountId) {
        form.setFieldsValue({ bankAccountId: accountList[0].bankAccountId });
      }
    } catch (error: any) {
      console.error("Failed to load company bank accounts", error);
      toastService.error("Failed to load company bank accounts");
      setBankAccounts([]);
    } finally {
      setLoadingBanks(false);
    }
  };

  const handleFinish = async (values: { companyId: number; bankAccountId: number }) => {
    const selectedCompany = companies.find((c) => c.companyId === values.companyId);
    const selectedBank = bankAccounts.find((b) => b.bankAccountId === values.bankAccountId);

    if (!selectedCompany) {
      toastService.error("Please select a valid company");
      return;
    }

    if (!selectedBank) {
      toastService.error("Please select a valid company bank account");
      return;
    }

    const payload: CompanyDisbursementSelection = {
      companyId: selectedCompany.companyId,
      companyName: selectedCompany.companyName,
      companyBankAccountId: selectedBank.bankAccountId!,
      companyBankName: selectedBank.bankName,
      companyBankAcNo: selectedBank.accountNumber,
      companyBankIfsc: selectedBank.ifscCode || "",
    };

    await onConfirm(payload);
  };

  const selectedBankDetails = bankAccounts.find((b) => b.bankAccountId === selectedBankAccountId);

  return (
    <Modal
      title={
        <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 16 }}>
          <div
            style={{
              width: 36,
              height: 36,
              borderRadius: "50%",
              backgroundColor: "#e6f4ff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#1677ff",
            }}
          >
            <BankOutlined style={{ fontSize: 18 }} />
          </div>
          <div>
            <div style={{ fontWeight: 600, color: "#0f172a" }}>Select Disbursement Company & Bank</div>
            <div style={{ fontSize: 12, color: "#64748b", fontWeight: 400 }}>
              Specify the paying company and bank account to record in payment distribution
            </div>
          </div>
        </div>
      }
      open={open}
      onCancel={onClose}
      footer={null}
      destroyOnHidden
      width={560}
      centered
    >
      <div style={{ marginTop: 16 }}>
        {/* Payout Summary Card */}
        <div
          style={{
            backgroundColor: "#f8fafc",
            border: "1px solid #e2e8f0",
            borderRadius: 8,
            padding: "14px 18px",
            marginBottom: 20,
          }}
        >
          <Row gutter={[16, 10]} align="middle">
            <Col span={12}>
              <Space size={6}>
                <TeamOutlined style={{ color: "#64748b" }} />
                <Text type="secondary" style={{ fontSize: 12 }}>Selected Records:</Text>
              </Space>
              <div>
                <Tag color="blue" style={{ fontWeight: 600, marginTop: 2, fontSize: 13 }}>
                  {selectedCount} Employee(s)
                </Tag>
              </div>
            </Col>

            <Col span={12}>
              <Space size={6}>
                <DollarCircleOutlined style={{ color: "#16a34a" }} />
                <Text type="secondary" style={{ fontSize: 12 }}>Total Payout Amount:</Text>
              </Space>
              <div>
                <Text strong style={{ fontSize: 16, color: "#16a34a" }}>
                  ₹{Number(totalAmount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                </Text>
              </div>
            </Col>

            <Col span={12}>
              <Space size={6}>
                <CalendarOutlined style={{ color: "#64748b" }} />
                <Text type="secondary" style={{ fontSize: 12 }}>Paid Date:</Text>
              </Space>
              <div style={{ fontWeight: 500, fontSize: 13, color: "#334155" }}>
                {paidDate || "Today"}
              </div>
            </Col>

            <Col span={12}>
              <Space size={6}>
                <SafetyCertificateOutlined style={{ color: "#64748b" }} />
                <Text type="secondary" style={{ fontSize: 12 }}>Earnings:</Text>
              </Space>
              <div style={{ fontWeight: 500, fontSize: 13, color: "#334155" }}>
                {earningsType || "SALARY"} {earningPeriod ? `(${earningPeriod})` : ""}
              </div>
            </Col>
          </Row>
        </div>

        {/* Selection Form */}
        <Form form={form} layout="vertical" onFinish={handleFinish} requiredMark="optional">
          {/* Company Selection */}
          <Form.Item
            name="companyId"
            label={
              <span style={{ fontWeight: 600, color: "#334155" }}>
                Company <span style={{ color: "#ef4444" }}>*</span>
              </span>
            }
            rules={[{ required: true, message: "Please select a company" }]}
          >
            <Select
              placeholder="Select company"
              showSearch
              allowClear
              optionFilterProp="label"
              loading={loadingCompanies}
              disabled={loadingCompanies || loading}
              style={{ width: "100%", height: 38 }}
              options={companies.map((c) => ({
                label: c.companyCode ? `${c.companyName} (${c.companyCode})` : c.companyName,
                value: c.companyId,
              }))}
            />
          </Form.Item>

          {/* Bank Account Selection */}
          <Form.Item
            name="bankAccountId"
            label={
              <span style={{ fontWeight: 600, color: "#334155" }}>
                Bank List <span style={{ color: "#ef4444" }}>*</span>
              </span>
            }
            rules={[{ required: true, message: "Please select a bank account" }]}
          >
            <Select
              placeholder={
                !selectedCompanyId
                  ? "Select Company first"
                  : loadingBanks
                  ? "Loading bank accounts..."
                  : bankAccounts.length === 0
                  ? "No active bank accounts found"
                  : "Select company bank account"
              }
              disabled={!selectedCompanyId || loadingBanks || loading || bankAccounts.length === 0}
              loading={loadingBanks}
              showSearch
              allowClear
              optionFilterProp="filterText"
              style={{ width: "100%", height: 38 }}
              options={bankAccounts.map((acc) => ({
                label: (
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span>
                      <strong style={{ color: "#0f172a" }}>{acc.bankName}</strong> —{" "}
                      <span style={{ fontFamily: "monospace", letterSpacing: 0.5 }}>{acc.accountNumber}</span>
                    </span>
                    <Tag color="blue" style={{ fontSize: 11, marginLeft: 8 }}>
                      {acc.accountType}
                    </Tag>
                  </div>
                ),
                value: acc.bankAccountId,
                filterText: `${acc.bankName} ${acc.accountNumber} ${acc.accountType} ${acc.ifscCode}`,
              }))}
            />
          </Form.Item>

          {/* Alert if selected company has no active bank accounts */}
          {selectedCompanyId && !loadingBanks && bankAccounts.length === 0 && (
            <Alert
              type="warning"
              showIcon
              message="No Active Bank Accounts Found"
              description="The selected company does not have any active bank accounts configured. Please add or activate a bank account for this company in Organization > Company > Bank Account."
              style={{ marginBottom: 16 }}
            />
          )}

          {/* Selected Bank Account Details Card Preview */}
          {selectedBankDetails && (
            <div
              style={{
                backgroundColor: "#f0fdf4",
                border: "1px solid #bbf7d0",
                borderRadius: 8,
                padding: "12px 16px",
                marginBottom: 20,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 6 }}>
                <CheckCircleOutlined style={{ color: "#16a34a" }} />
                <Text strong style={{ color: "#15803d", fontSize: 13 }}>
                  Disbursement Bank Account Verified
                </Text>
              </div>
              <Row gutter={[12, 6]}>
                <Col span={12}>
                  <Text type="secondary" style={{ fontSize: 11 }}>Bank Name:</Text>
                  <div style={{ fontWeight: 600, color: "#1e293b", fontSize: 13 }}>
                    {selectedBankDetails.bankName}
                  </div>
                </Col>
                <Col span={12}>
                  <Text type="secondary" style={{ fontSize: 11 }}>Account Number:</Text>
                  <div style={{ fontWeight: 600, color: "#1e293b", fontSize: 13, fontFamily: "monospace" }}>
                    {selectedBankDetails.accountNumber}
                  </div>
                </Col>
                <Col span={12}>
                  <Text type="secondary" style={{ fontSize: 11 }}>IFSC Code:</Text>
                  <div style={{ fontWeight: 600, color: "#1e293b", fontSize: 12 }}>
                    <Tag>{selectedBankDetails.ifscCode}</Tag>
                  </div>
                </Col>
                <Col span={12}>
                  <Text type="secondary" style={{ fontSize: 11 }}>Account Type:</Text>
                  <div style={{ fontWeight: 500, color: "#1e293b", fontSize: 12 }}>
                    {selectedBankDetails.accountType}
                  </div>
                </Col>
              </Row>
            </div>
          )}

          <Divider style={{ margin: "16px 0" }} />

          {/* Action Footer Buttons */}
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
            <Button onClick={onClose} disabled={loading}>
              Cancel
            </Button>
            <Button
              type="primary"
              htmlType="submit"
              loading={loading}
              disabled={!selectedCompanyId || !selectedBankAccountId || loadingBanks}
              icon={<CheckCircleOutlined />}
              style={{
                fontWeight: 600,
                minWidth: 160,
                boxShadow: "0 2px 8px rgba(22, 119, 255, 0.3)",
              }}
            >
              Save Distribution
            </Button>
          </div>
        </Form>
      </div>
    </Modal>
  );
};

export default SavePaymentDistributionModal;

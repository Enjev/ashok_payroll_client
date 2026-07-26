import React, { useEffect, useState } from "react";
import { Drawer, Form, InputNumber, Button, Row, Col, Typography, Divider, Space, Spin, Alert, Card, Select } from "antd";
import { employeeTabsService } from "../../services/api.services";
import toastService from "../../utils/toastService";
import "./ReleaseItDeclarationDrawer.css";

const { Title, Text } = Typography;

interface ItDeclarationData {
  id?: number;
  section80c: number;
  section80d: number;
  hraRentMonthly: number;
  homeLoanInterest: number;
  nps80ccd: number;
  otherDeductions: number;
  status?: string;
}

interface ReleaseItDeclarationDrawerProps {
  open: boolean;
  onClose: () => void;
  empNo: string;
  fy: string;
}

const ReleaseItDeclarationDrawer: React.FC<ReleaseItDeclarationDrawerProps> = ({ open, onClose, empNo, fy }) => {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [declaration, setDeclaration] = useState<ItDeclarationData | null>(null);
  const [selectedSections, setSelectedSections] = useState<string[]>([]);
  const [dropdownOpen, setDropdownOpen] = useState(false);

  useEffect(() => {
    if (open && empNo && fy) {
      setSelectedSections([]);
      form.resetFields();
      fetchOrCreateDraft();
    }
  }, [open, empNo, fy]);

  const applyDeclarationToForm = (data: ItDeclarationData) => {
    setDeclaration(data);
    form.setFieldsValue({
      section80c: data.section80c || 0,
      section80d: data.section80d || 0,
      hraRentMonthly: data.hraRentMonthly || 0,
      homeLoanInterest: data.homeLoanInterest || 0,
      nps80ccd: data.nps80ccd || 0,
      otherDeductions: data.otherDeductions || 0,
    });

    const sections: string[] = [];
    if (data.section80c > 0) sections.push("80C");
    if (data.section80d > 0) sections.push("80D");
    if (data.hraRentMonthly > 0) sections.push("HRA");
    if (data.homeLoanInterest > 0) sections.push("HomeLoan");
    if (data.nps80ccd > 0) sections.push("NPS");
    if (data.otherDeductions > 0) sections.push("Other");
    setSelectedSections(sections);
  };

  const fetchOrCreateDraft = async () => {
    setLoading(true);
    try {
      const response = await employeeTabsService.getItDeclarations(empNo, fy);
      const data = response?.data || response;
      if (data && typeof data === 'object' && !Array.isArray(data)) {
        applyDeclarationToForm(data as ItDeclarationData);
        return;
      }
    } catch (_err) {
      // Declaration not found - try creating a draft
      try {
        const response = await employeeTabsService.createOrGetDraftItDeclaration(empNo, fy);
        const draft = response?.data || response;
        if (draft && typeof draft === 'object') {
          applyDeclarationToForm(draft as ItDeclarationData);
        }
      } catch (_draftErr) {
        toastService.error("Failed to load IT Declaration draft.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSaveDraft = async () => {
    if (!declaration?.id) return;
    try {
      const values = form.getFieldsValue();
      setSubmitting(true);
      await employeeTabsService.updateItDeclaration(declaration.id, values);
      toastService.success("Draft saved successfully!");
      onClose();
    } catch (_err) {
      toastService.error("Failed to save draft");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async () => {
    if (!declaration?.id) return;
    try {
      await form.validateFields();
      const values = form.getFieldsValue();
      setSubmitting(true);
      // First save the latest draft
      await employeeTabsService.updateItDeclaration(declaration.id, values);
      // Then submit
      await employeeTabsService.submitItDeclaration(declaration.id);
      toastService.success("IT Declaration submitted successfully!");
      onClose();
    } catch (err: unknown) {
      const error = err as { errorFields?: unknown };
      if (!error.errorFields) {
        toastService.error("Failed to submit declaration");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const isReadOnly = Boolean(declaration?.status && declaration.status !== "DRAFT");

  return (
    <Drawer
      title={`Release IT Declaration (FY ${fy})`}
      width={700}
      onClose={onClose}
      open={open}
      destroyOnHidden
      footer={
        <Space className="release-it-drawer-footer">
          <Button onClick={onClose} disabled={submitting}>Cancel</Button>
          {!isReadOnly && (
            <>
              <Button onClick={handleSaveDraft} loading={submitting}>Save as Draft</Button>
              <Button type="primary" onClick={handleSubmit} loading={submitting}>Submit Declaration</Button>
            </>
          )}
        </Space>
      }
    >
      <Spin spinning={loading} size="large">
        <Form form={form} layout="vertical" disabled={isReadOnly}>
          {isReadOnly && (
            <Alert
              message={`This declaration is in ${declaration?.status} status and cannot be edited.`}
              type="info"
              showIcon
              className="release-it-drawer-alert"
            />
          )}

          {!isReadOnly && (
            <div className="release-it-drawer-section-selector">
              <Text strong>Which sections would you like to declare investments for?</Text>
              <Select
                mode="multiple"
                allowClear
                className="release-it-drawer-section-select"
                placeholder="Select sections to declare..."
                value={selectedSections}
                onChange={setSelectedSections}
                open={dropdownOpen}
                onDropdownVisibleChange={(vis: boolean) => setDropdownOpen(vis)}
                dropdownRender={(menu) => (
                  <>
                    {menu}
                    <Divider className="release-it-drawer-dropdown-divider" />
                    <Space className="release-it-drawer-dropdown-actions">
                      <Button size="small" onClick={() => setDropdownOpen(false)}>
                        Cancel
                      </Button>
                      <Button type="primary" size="small" onClick={() => setDropdownOpen(false)}>
                        Confirm
                      </Button>
                    </Space>
                  </>
                )}
              >
                <Select.Option value="80C">Section 80C (Life Ins, PPF, ELSS, etc.)</Select.Option>
                <Select.Option value="80D">Section 80D (Medical Insurance)</Select.Option>
                <Select.Option value="HRA">House Rent Allowance (HRA)</Select.Option>
                <Select.Option value="HomeLoan">Home Loan Interest</Select.Option>
                <Select.Option value="NPS">NPS (Section 80CCD)</Select.Option>
                <Select.Option value="Other">Other Deductions</Select.Option>
              </Select>
            </div>
          )}

          {isReadOnly && selectedSections.length === 0 && (
             <Alert message="No investments were declared for this financial year." type="warning" />
          )}

          {(selectedSections.includes("80C") || isReadOnly) && (
            <Card size="small" title="Section 80C (Life Ins, PPF, ELSS, Tuition fees, etc.)" className={`release-it-drawer-section-card ${selectedSections.includes("80C") ? '' : 'release-it-drawer-section-hidden'}`}>
              <Form.Item name="section80c" label="Declared Amount (₹)" rules={[{ required: true, message: 'Please enter amount' }]}>
                <InputNumber className="release-it-drawer-input" min={0} max={150000} />
              </Form.Item>
              <Text type="secondary" className="release-it-drawer-hint">Maximum limit under Section 80C is ₹1,50,000</Text>
            </Card>
          )}

          {(selectedSections.includes("80D") || isReadOnly) && (
            <Card size="small" title="Section 80D (Medical Insurance)" className={`release-it-drawer-section-card ${selectedSections.includes("80D") ? '' : 'release-it-drawer-section-hidden'}`}>
              <Form.Item name="section80d" label="Declared Amount (₹)" rules={[{ required: true, message: 'Please enter amount' }]}>
                <InputNumber className="release-it-drawer-input" min={0} />
              </Form.Item>
              <Text type="secondary" className="release-it-drawer-hint">Include self, spouse, children, and parents.</Text>
            </Card>
          )}

          <Row gutter={16}>
            <Col span={12}>
              {(selectedSections.includes("HRA") || isReadOnly) && (
                <Card size="small" title="House Rent Allowance (HRA)" className={`release-it-drawer-section-card ${selectedSections.includes("HRA") ? '' : 'release-it-drawer-section-hidden'}`}>
                  <Form.Item name="hraRentMonthly" label="Monthly Rent Paid (₹)" rules={[{ required: true, message: 'Please enter amount' }]}>
                    <InputNumber className="release-it-drawer-input" min={0} />
                  </Form.Item>
                  <Text type="secondary" className="release-it-drawer-hint">Total rent paid per month.</Text>
                </Card>
              )}
            </Col>
            <Col span={12}>
              {(selectedSections.includes("HomeLoan") || isReadOnly) && (
                <Card size="small" title="Home Loan Interest (Section 24)" className={`release-it-drawer-section-card ${selectedSections.includes("HomeLoan") ? '' : 'release-it-drawer-section-hidden'}`}>
                  <Form.Item name="homeLoanInterest" label="Interest Amount (₹)" rules={[{ required: true, message: 'Please enter amount' }]}>
                    <InputNumber className="release-it-drawer-input" min={0} max={200000} />
                  </Form.Item>
                  <Text type="secondary" className="release-it-drawer-hint">Max limit ₹2,00,000.</Text>
                </Card>
              )}
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              {(selectedSections.includes("NPS") || isReadOnly) && (
                <Card size="small" title="NPS (Section 80CCD)" className={`release-it-drawer-section-card ${selectedSections.includes("NPS") ? '' : 'release-it-drawer-section-hidden'}`}>
                  <Form.Item name="nps80ccd" label="Declared Amount (₹)" rules={[{ required: true, message: 'Please enter amount' }]}>
                    <InputNumber className="release-it-drawer-input" min={0} max={50000} />
                  </Form.Item>
                  <Text type="secondary" className="release-it-drawer-hint">Additional max limit ₹50,000.</Text>
                </Card>
              )}
            </Col>
            <Col span={12}>
              {(selectedSections.includes("Other") || isReadOnly) && (
                <Card size="small" title="Other Deductions" className={`release-it-drawer-section-card ${selectedSections.includes("Other") ? '' : 'release-it-drawer-section-hidden'}`}>
                  <Form.Item name="otherDeductions" label="Total Amount (₹)" rules={[{ required: true, message: 'Please enter amount' }]}>
                    <InputNumber className="release-it-drawer-input" min={0} />
                  </Form.Item>
                  <Text type="secondary" className="release-it-drawer-hint">Education loan interest, donations, etc.</Text>
                </Card>
              )}
            </Col>
          </Row>

        </Form>
      </Spin>
    </Drawer>
  );
};

export default ReleaseItDeclarationDrawer;

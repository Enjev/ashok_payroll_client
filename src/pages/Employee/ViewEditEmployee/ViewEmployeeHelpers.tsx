import React, { useState, useEffect } from "react";
import {
  Card,
  Row,
  Col,
  Typography,
  Tooltip,
  Button,
  Flex,
  Spin,
  Select,
  Input,
  Checkbox,
  Divider,
  Form,
  Tag,
} from "antd";
import dayjs from "dayjs";
import { EditOutlined, FilePdfOutlined } from "@ant-design/icons";
import { superAdmin } from "../../../services/api.services";
import { viewStoredDocument } from "../../../utils/viewStoredDocument";

const { Title, Text } = Typography;

// ─── PF / ESI window and read-only flags ──────────────────────────────────

const formatBenefitDate = (iso?: string | null) => {
  if (!iso) return "";
  const d = dayjs(iso);
  return d.isValid() ? d.format("DD MMM YYYY") : "";
};

/** "from 18 Sep 2026", "until 30 Sep 2026", "from X until Y" or "whole period" when neither date is set. */
export const formatBenefitWindow = (from?: string | null, to?: string | null): string => {
  const f = formatBenefitDate(from);
  const t = formatBenefitDate(to);
  if (f && t) return `from ${f} until ${t}`;
  if (f) return `from ${f}`;
  if (t) return `until ${t}`;
  return "whole period";
};

/** Read-only "Active / Not active" tag for the flags that are derived from the real assignments. */
export const ActiveTag = ({ active }: { active: boolean }) => (
  <Tag color={active ? "green" : "default"} style={{ marginInlineEnd: 0 }}>
    {active ? "Active" : "Not active"}
  </Tag>
);

// ─── InfoRow ────────────────────────────────────────────────────────────────

export const InfoRow = ({ label, value }: { label: string; value: any }) => (
    <Row className="info-row" wrap={false} style={{ gap: '2px' }}>
    <Col flex="0 0 104px">
      <Text strong className="info-row-label">{label}</Text>
    </Col>
    <Col flex="auto" style={{ minWidth: 0, wordBreak: 'break-word' }}>
      <Text className="info-row-value">{value !== null && value !== undefined && value !== "" ? value : "-"}</Text>
    </Col>
  </Row>
);

// ─── StatutoryDocRow ────────────────────────────────────────────────────────
// One uploaded statutory PDF (EPF Form 2 / ESIC e-Pehchan): opens in a new tab
// when present, otherwise says plainly that nothing is on file yet.

export const StatutoryDocRow = ({ label, url }: { label: string; url?: string }) => (
  <Row className="info-row" wrap={false} style={{ gap: '2px', alignItems: 'baseline' }}>
    <Col flex="0 0 150px">
      <Text strong className="info-row-label">{label}</Text>
    </Col>
    <Col flex="auto" style={{ minWidth: 0 }}>
      {url ? (
        <Button
          type="link"
          size="small"
          icon={<FilePdfOutlined />}
          style={{ padding: 0, height: 'auto' }}
          onClick={() => viewStoredDocument(url, label)}
        >
          View PDF
        </Button>
      ) : (
        <Text type="secondary" style={{ fontSize: 13 }}>Not uploaded</Text>
      )}
    </Col>
  </Row>
);

// ─── SectionCard ────────────────────────────────────────────────────────────

export interface SectionCardProps {
  title: React.ReactNode;
  children: React.ReactNode;
  extra?: React.ReactNode;
  style?: React.CSSProperties;
}

export const SectionCard = ({ title, children, style, loading }: SectionCardProps & { loading?: boolean }) => (
  <Card
    title={<Text strong className="section-card-title">{title}</Text>}
    className="section-card"
    style={style}
    styles={{ body: { padding: "16px 24px" } }}
  >
    <Spin spinning={loading || false}>
      {children}
    </Spin>
  </Card>
);

// ─── Editable Section Title ─────────────────────────────────────────────────

export interface EditableTitleProps {
  label: string;
  section: string;
  canEdit: boolean;
  onEdit: (s: string) => void;
}

export const EditableTitle = ({
  label,
  section,
  canEdit,
  onEdit,
}: EditableTitleProps) => {
  return (
    <Flex align="center" justify="space-between" className="editable-title-container">
      <Text strong className="editable-title-text">{label}</Text>
      {canEdit && (
        <Tooltip title={`Edit ${label}`}>
          <Button
            type="text"
            size="small"
            icon={<EditOutlined className="edit-title-icon" />}
            onClick={() => onEdit(section)}
          />
        </Tooltip>
      )}
    </Flex>
  );
};

// ─── Address Edit Form Sub-component ────────────────────────────────────────

export const AddressEditForm = ({ form, geoCountries }: any) => {
  // ── Current address geo states ──
  const [currentStates, setCurrentStates] = React.useState<any[]>([]);
  const [currentDistricts, setCurrentDistricts] = React.useState<any[]>([]);
  const [currentStatesLoading, setCurrentStatesLoading] = React.useState(false);
  const [currentDistrictsLoading, setCurrentDistrictsLoading] = React.useState(false);

  // ── Permanent address geo state ──
  const [permStates, setPermStates] = React.useState<any[]>([]);
  const [permDistricts, setPermDistricts] = React.useState<any[]>([]);
  const [permStatesLoading, setPermStatesLoading] = React.useState(false);
  const [permDistrictsLoading, setPermDistrictsLoading] = React.useState(false);

  const nation = Form.useWatch('nation', form);
  const contactState = Form.useWatch('contactState', form);
  const permanentNation = Form.useWatch('permanentNation', form);
  const permanentState = Form.useWatch('permanentState', form);
  const permanentSameAsCurrent = Form.useWatch('permanentSameAsCurrent', form);

  const mapGeoNodes = (res: any): any[] => {
    const raw = res?.data ?? res?.result ?? res ?? [];
    const arr = Array.isArray(raw) ? raw : (Array.isArray(raw?.content) ? raw.content : []);
    return arr.map((n: any) => ({
      id: Number(n.geoId ?? n.id),
      name: n.nodeName ?? n.name,
      parentId: n.parentGeoId ?? n.parentId ?? null,
    }));
  };

  // Fetch states when current country changes or is pre-filled
  React.useEffect(() => {
    if (!nation) { setCurrentStates([]); setCurrentDistricts([]); return; }
    setCurrentStatesLoading(true);
    superAdmin.getGeoTree('STATE', Number(nation))
      .then((res: any) => setCurrentStates(mapGeoNodes(res)))
      .catch(() => setCurrentStates([]))
      .finally(() => setCurrentStatesLoading(false));
  }, [nation]);

  // Fetch districts when current state changes or is pre-filled
  React.useEffect(() => {
    if (!contactState) { setCurrentDistricts([]); return; }
    setCurrentDistrictsLoading(true);
    superAdmin.getGeoTree('DISTRICT', Number(contactState))
      .then((res: any) => setCurrentDistricts(mapGeoNodes(res)))
      .catch(() => setCurrentDistricts([]))
      .finally(() => setCurrentDistrictsLoading(false));
  }, [contactState]);

  // Fetch states when permanent country changes or is pre-filled
  React.useEffect(() => {
    if (!permanentNation) { setPermStates([]); setPermDistricts([]); return; }
    setPermStatesLoading(true);
    superAdmin.getGeoTree('STATE', Number(permanentNation))
      .then((res: any) => setPermStates(mapGeoNodes(res)))
      .catch(() => setPermStates([]))
      .finally(() => setPermStatesLoading(false));
  }, [permanentNation]);

  // Fetch districts when permanent state changes or is pre-filled
  React.useEffect(() => {
    if (!permanentState) { setPermDistricts([]); return; }
    setPermDistrictsLoading(true);
    superAdmin.getGeoTree('DISTRICT', Number(permanentState))
      .then((res: any) => setPermDistricts(mapGeoNodes(res)))
      .catch(() => setPermDistricts([]))
      .finally(() => setPermDistrictsLoading(false));
  }, [permanentState]);

  return (
    <Form form={form} layout="vertical">
      <Title level={5} className="address-section-title">Current Address</Title>
      <Form.Item name="address" label="Street Name / House No" rules={[{ required: true }]}><Input.TextArea rows={2} placeholder="Enter current address" /></Form.Item>
      <Row gutter={[24, 0]}>
        <Col span={6}><Form.Item name="townPostal" label="Town/Postal"><Input placeholder="Pincode" /></Form.Item></Col>
        <Col span={6}>
          <Form.Item name="nation" label="Country" rules={[{ required: true, message: 'Country is required' }]}>
            <Select showSearch placeholder="Select country" filterOption={(i, o) => (o?.label as string)?.toLowerCase().includes(i.toLowerCase())}
              onChange={() => form.resetFields(['contactState', 'district'])}
              options={geoCountries.map((o: any) => ({ value: o.id, label: o.name }))} />
          </Form.Item>
        </Col>
        <Col span={6}>
          <Form.Item name="contactState" label="State" rules={[{ required: true, message: 'State is required' }]}>
            <Select showSearch
              placeholder={nation ? "Select state" : "Select Country first"}
              disabled={!nation}
              loading={currentStatesLoading}
              filterOption={(i, o) => (o?.label as string)?.toLowerCase().includes(i.toLowerCase())}
              onChange={() => form.resetFields(['district'])}
              options={currentStates.map((o: any) => ({ value: o.id, label: o.name }))} />
          </Form.Item>
        </Col>
        <Col span={6}>
          <Form.Item name="district" label="District" rules={[{ required: true, message: 'District is required' }]}>
            <Select showSearch
              placeholder={contactState ? "Select district" : "Select State first"}
              disabled={!contactState}
              loading={currentDistrictsLoading}
              filterOption={(i, o) => (o?.label as string)?.toLowerCase().includes(i.toLowerCase())}
              options={currentDistricts.map((o: any) => ({ value: o.id, label: o.name }))} />
          </Form.Item>
        </Col>
      </Row>

      <Form.Item name="permanentSameAsCurrent" valuePropName="checked" className="permanent-same-checkbox">
        <Checkbox>Permanent Address is same as Current</Checkbox>
      </Form.Item>

      {!permanentSameAsCurrent && (
        <div className="permanent-address-block">
          <Divider />
          <Title level={5} className="address-section-title">Permanent Address</Title>
          <Form.Item name="permanentAddress" label="Street Name / House No" rules={[{ required: true }]}><Input.TextArea rows={2} placeholder="Enter permanent address" /></Form.Item>
          <Row gutter={[24, 0]}>
            <Col span={6}><Form.Item name="permanentTownPostal" label="Town/Postal"><Input placeholder="Pincode" /></Form.Item></Col>
            <Col span={6}>
              <Form.Item name="permanentNation" label="Country" rules={[{ required: true, message: 'Country is required' }]}>
                <Select showSearch placeholder="Select country" filterOption={(i, o) => (o?.label as string)?.toLowerCase().includes(i.toLowerCase())}
                  onChange={() => form.resetFields(['permanentState', 'permanentDistrict'])}
                  options={geoCountries.map((o: any) => ({ value: o.id, label: o.name }))} />
              </Form.Item>
            </Col>
            <Col span={6}>
              <Form.Item name="permanentState" label="State" rules={[{ required: true, message: 'State is required' }]}>
                <Select showSearch
                  placeholder={permanentNation ? "Select state" : "Select Country first"}
                  disabled={!permanentNation}
                  loading={permStatesLoading}
                  filterOption={(i, o) => (o?.label as string)?.toLowerCase().includes(i.toLowerCase())}
                  onChange={() => form.resetFields(['permanentDistrict'])}
                  options={permStates.map((o: any) => ({ value: o.id, label: o.name }))} />
              </Form.Item>
            </Col>
            <Col span={6}>
              <Form.Item name="permanentDistrict" label="District" rules={[{ required: true, message: 'District is required' }]}>
                <Select showSearch
                  placeholder={permanentState ? "Select district" : "Select State first"}
                  disabled={!permanentState}
                  loading={permDistrictsLoading}
                  filterOption={(i, o) => (o?.label as string)?.toLowerCase().includes(i.toLowerCase())}
                  options={permDistricts.map((o: any) => ({ value: o.id, label: o.name }))} />
              </Form.Item>
            </Col>
          </Row>
        </div>
      )}
    </Form>
  );
};
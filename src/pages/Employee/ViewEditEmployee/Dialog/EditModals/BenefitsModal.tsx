import React from "react";
import {
  Modal,
  Form,
  Row,
  Col,
  Input,
  InputNumber,
  Checkbox,
  Space,
  Spin,
  Upload,
  Button,
  Typography,
  Divider,
  Tooltip,
} from "antd";
import {
  UploadOutlined,
  FilePdfOutlined,
  DeleteOutlined,
  EyeOutlined,
} from "@ant-design/icons";
import type { FormInstance } from "antd";
import toastService from "../../../../../utils/toastService";

const { Text } = Typography;

/** A picked-but-not-yet-uploaded file, or an already-stored document URL. */
export interface BenefitDocState {
  file?: File;
  /** Existing presigned URL from the API, present when a document is already on file. */
  url?: string;
  /** Set when the user removes an existing document. */
  cleared?: boolean;
}

export interface BenefitDocs {
  epfForm2?: BenefitDocState;
  esicPehchan?: BenefitDocState;
}

interface BenefitsModalProps {
  open: boolean;
  onCancel: () => void;
  onOk: () => void;
  saveLoading: boolean;
  dropdownLoading: boolean;
  form: FormInstance;
  initialData?: any;
  /** Lifted so the save handler in ViewEmployee can upload the picked PDFs. */
  onBenefitDocsChange?: (docs: BenefitDocs) => void;
}

const MAX_PDF_MB = 5;

export function BenefitsModal({
  open,
  onCancel,
  onOk,
  saveLoading,
  dropdownLoading,
  form,
  initialData,
  onBenefitDocsChange,
}: BenefitsModalProps) {
  const [docs, setDocs] = React.useState<BenefitDocs>({});

  // Watch the eligibility flags — the statutory filing only applies when the
  // matching benefit is enabled, so the upload appears only then.
  const isPf = Form.useWatch("isPf", form);
  const isEsi = Form.useWatch("isEsi", form);

  // Held in a ref so the seeding effect never depends on the callback's identity —
  // an inline arrow from a caller would otherwise re-run the effect every render.
  const notifyRef = React.useRef(onBenefitDocsChange);
  notifyRef.current = onBenefitDocsChange;

  // Seed from whatever is already on file each time the modal opens. Keyed on the two
  // document URLs rather than the whole initialData object, which is rebuilt on every
  // parent render and would otherwise re-seed continuously and discard a picked file.
  const existingEpf = initialData?.epfForm2Doc;
  const existingEsic = initialData?.esicPehchanDoc;
  React.useEffect(() => {
    if (!open) return;
    const seeded: BenefitDocs = {};
    if (existingEpf) seeded.epfForm2 = { url: existingEpf };
    if (existingEsic) seeded.esicPehchan = { url: existingEsic };
    setDocs(seeded);
    notifyRef.current?.(seeded);
  }, [open, existingEpf, existingEsic]);

  const update = (next: BenefitDocs) => {
    setDocs(next);
    notifyRef.current?.(next);
  };

  const pickPdf = (key: keyof BenefitDocs) => (file: File) => {
    if (file.type !== "application/pdf") {
      toastService.error("Only PDF files are accepted for statutory documents");
      return Upload.LIST_IGNORE;
    }
    if (file.size / 1024 / 1024 > MAX_PDF_MB) {
      toastService.error(`File is larger than ${MAX_PDF_MB} MB`);
      return Upload.LIST_IGNORE;
    }
    update({ ...docs, [key]: { file } });
    return false; // hold locally; the save handler performs the upload
  };

  const removeDoc = (key: keyof BenefitDocs) => {
    update({ ...docs, [key]: { cleared: true } });
  };

  const renderDocField = (
    key: keyof BenefitDocs,
    label: string,
    hint: string
  ) => {
    const state = docs[key];
    const hasNew = !!state?.file;
    const hasExisting = !!state?.url && !state?.cleared;

    return (
      <div style={{ marginBottom: 20 }}>
        <div style={{ marginBottom: 6 }}>
          <Text strong style={{ fontSize: 13 }}>{label}</Text>
          <div><Text type="secondary" style={{ fontSize: 12 }}>{hint}</Text></div>
        </div>

        {(hasNew || hasExisting) ? (
          <Space
            style={{
              width: "100%",
              justifyContent: "space-between",
              border: "1px solid #d9d9d9",
              borderRadius: 6,
              padding: "6px 10px",
              background: "#fafafa",
            }}
          >
            <Space size={8}>
              <FilePdfOutlined style={{ color: "#cf1322", fontSize: 16 }} />
              <Text style={{ fontSize: 13 }} ellipsis={{ tooltip: true }}>
                {hasNew ? state!.file!.name : "Document on file"}
              </Text>
              {hasNew && <Text type="secondary" style={{ fontSize: 11 }}>(not saved yet)</Text>}
            </Space>
            <Space size={4}>
              {hasExisting && !hasNew && (
                <Tooltip title="Open PDF">
                  <Button
                    type="text"
                    size="small"
                    icon={<EyeOutlined />}
                    onClick={() => window.open(state!.url, "_blank", "noopener,noreferrer")}
                  />
                </Tooltip>
              )}
              <Tooltip title="Remove">
                <Button
                  type="text"
                  size="small"
                  danger
                  icon={<DeleteOutlined />}
                  onClick={() => removeDoc(key)}
                />
              </Tooltip>
            </Space>
          </Space>
        ) : (
          <Upload
            accept="application/pdf"
            maxCount={1}
            showUploadList={false}
            beforeUpload={pickPdf(key)}
          >
            <Button icon={<UploadOutlined />}>Upload PDF</Button>
          </Upload>
        )}
      </div>
    );
  };

  return (
    <Modal
      title="Edit Benefits"
      open={open}
      onCancel={onCancel}
      onOk={onOk}
      confirmLoading={saveLoading}
      width={800}
      centered
      destroyOnHidden
      okText="Save Changes"
      styles={{ body: {
        padding: "24px",
        maxHeight: "calc(100vh - 200px)",
        overflowY: "auto",
      } }}
    >
      <Spin spinning={dropdownLoading} tip="Loading options...">
        <Form form={form} layout="vertical">
          <Row gutter={[24, 0]}>
            <Col span={12}>
              <div style={{ marginBottom: 16 }}>
                <Form.Item name="isPf" valuePropName="checked" noStyle>
                  <Checkbox>PF Eligible</Checkbox>
                </Form.Item>
              </div>
              <Form.Item name="pfNo" label="PF Number">
                <Input placeholder="Enter PF number" />
              </Form.Item>
              <Form.Item name="uanNo" label="UAN Number">
                <Input placeholder="Enter UAN number" />
              </Form.Item>
              <div style={{ marginBottom: 16 }}>
                <Form.Item name="isEsi" valuePropName="checked" noStyle>
                  <Checkbox>ESI Eligible</Checkbox>
                </Form.Item>
              </div>
              <Form.Item name="esiNo" label="ESI Number">
                <Input placeholder="Enter ESI number" />
              </Form.Item>
              <Form.Item name="uhIdNo" label="UH ID Number">
                <Input placeholder="Enter UH ID number" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="volPfPct" label="Voluntary PF %">
                <InputNumber style={{ width: "100%" }} min={0} max={100} placeholder="0-100" />
              </Form.Item>
              <Space direction="vertical" style={{ width: "100%", marginTop: 8 }}>
                <Form.Item name="isTravel" valuePropName="checked" noStyle>
                  <Checkbox>Travel Allowance</Checkbox>
                </Form.Item>
                <Form.Item name="isFood" valuePropName="checked" noStyle>
                  <Checkbox>Food Allowance</Checkbox>
                </Form.Item>
                <Form.Item name="isResidence" valuePropName="checked" noStyle>
                  <Checkbox>Residence Provided</Checkbox>
                </Form.Item>
              </Space>
            </Col>
          </Row>

          {/* Statutory filings — issued by the government portals, so they are
              uploaded and kept on file for the personal-file report. */}
          {(isPf || isEsi) && (
            <>
              <Divider style={{ margin: "8px 0 20px" }}>
                <Text type="secondary" style={{ fontSize: 12 }}>Statutory Documents</Text>
              </Divider>
              <Row gutter={[24, 0]}>
                {isPf && (
                  <Col span={12}>
                    {renderDocField(
                      "epfForm2",
                      "EPF Form 2 (Revised)",
                      "Nomination & declaration form filed via EPFO"
                    )}
                  </Col>
                )}
                {isEsi && (
                  <Col span={12}>
                    {renderDocField(
                      "esicPehchan",
                      "ESIC e-Pehchan Card",
                      "Card printed from the ESIC portal"
                    )}
                  </Col>
                )}
              </Row>
            </>
          )}
        </Form>
      </Spin>
    </Modal>
  );
}

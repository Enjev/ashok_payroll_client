import { MAX_IMPORT_MB, isWithinMb } from "../../../utils/uploadPolicy";
import React, { useState, useRef } from "react";
import {
  Button,
  Card,
  Steps,
  Table,
  Tag,
  Typography,
  Alert,
  Progress,
  Divider,
  Tooltip,
  Upload,
  Row,
  Col,
  Statistic,
  Modal,
  Space,
  Result,
} from "antd";
import {
  DownloadOutlined,
  UploadOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  FileExcelOutlined,
  WarningOutlined,
  ReloadOutlined,
  ThunderboltOutlined,
  InfoCircleOutlined,
} from "@ant-design/icons";
import { employeeImportService } from "../../../services/api.services";
import toastService from "../../../utils/toastService";

const { Title, Text, Paragraph } = Typography;
const { Step } = Steps;
const { Dragger } = Upload;

interface ImportRow {
  rowNumber: number;
  status: "VALID" | "FAILED" | "SKIPPED_EXISTING" | "CREATED";
  empNo?: string;
  firstName?: string;
  lastName?: string;
  emailId?: string;
  mobileNo?: string;
  dateOfJoining?: string;
  department?: string;
  designation?: string;
  isPf?: string;
  isEsi?: string;
  errors?: string[];
}

interface ImportResult {
  totalRows: number;
  validRows: number;
  failedRows: number;
  skippedRows?: number;
  createdRows?: number;
  confirmationToken?: string;
  rows: ImportRow[];
  message: string;
}

const ExcelImportTab: React.FC = () => {
  const [currentStep, setCurrentStep] = useState(0);
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [downloadingTemplate, setDownloadingTemplate] = useState(false);
  const [downloadingResult, setDownloadingResult] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [confirmModalOpen, setConfirmModalOpen] = useState(false);
  const [importSuccess, setImportSuccess] = useState(false);
  const [confirmResult, setConfirmResult] = useState<ImportResult | null>(null);

  // ─── Download Template ────────────────────────────────────────────────────
  const handleDownloadTemplate = async () => {
    setDownloadingTemplate(true);
    try {
      const blob = await employeeImportService.downloadTemplate();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "employee_import_template.xlsx";
      a.click();
      window.URL.revokeObjectURL(url);
      toastService.success("Template downloaded! Check your Downloads folder.");
    } catch (err: any) {
      toastService.error("Failed to download template.");
    } finally {
      setDownloadingTemplate(false);
    }
  };

  // ─── Validate Upload ──────────────────────────────────────────────────────
  const handleValidate = async () => {
    if (!uploadedFile) {
      toastService.warning("Please upload an Excel file first.");
      return;
    }
    setLoading(true);
    try {
      const result = await employeeImportService.validateImport(uploadedFile);
      setImportResult(result);
      setCurrentStep(2);
    } catch (err: any) {
      toastService.error(err?.toString() || "Validation failed. Please check your file and try again.");
    } finally {
      setLoading(false);
    }
  };

  // ─── Download Result Excel ────────────────────────────────────────────────
  const handleDownloadResultExcel = async () => {
    if (!uploadedFile) return;
    setDownloadingResult(true);
    try {
      const blob = await employeeImportService.downloadResultExcel(uploadedFile);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "employee_import_result.xlsx";
      a.click();
      window.URL.revokeObjectURL(url);
      toastService.success("Result Excel downloaded! RED rows need correction.");
    } catch {
      toastService.error("Failed to download result Excel.");
    } finally {
      setDownloadingResult(false);
    }
  };

  // ─── Confirm Import ───────────────────────────────────────────────────────
  const handleConfirmImport = async () => {
    if (!importResult?.confirmationToken) return;
    setConfirming(true);
    setConfirmModalOpen(false);
    try {
      const result = await employeeImportService.confirmImport(importResult.confirmationToken);
      setConfirmResult(result);
      setImportSuccess((result.createdRows ?? 0) > 0);
      setCurrentStep(3);
      const created = result.createdRows ?? 0;
      const skipped = result.skippedRows ?? 0;
      const failed = result.failedRows ?? 0;
      const summary = `${created} created, ${skipped} skipped (already exist), ${failed} failed.`;
      if (created > 0 && failed === 0) toastService.success(summary);
      else if (created > 0) toastService.warning(summary);
      else toastService.error(summary);
    } catch (err: any) {
      // e.g. "Import session expired, please re-upload the file." - send the user back to upload
      const msg = err?.toString() || "Import failed. Please try again.";
      toastService.error(msg);
      if (/expired|re-upload/i.test(msg)) {
        setImportResult(null);
        setUploadedFile(null);
        setCurrentStep(1);
      }
    } finally {
      setConfirming(false);
    }
  };

  // ─── Reset ────────────────────────────────────────────────────────────────
  const handleReset = () => {
    setCurrentStep(0);
    setUploadedFile(null);
    setImportResult(null);
    setImportSuccess(false);
    setConfirmResult(null);
  };

  // ─── Table Columns ────────────────────────────────────────────────────────
  const resultColumns = [
    {
      title: "Row",
      dataIndex: "rowNumber",
      key: "rowNumber",
      width: 60,
      render: (row: number) => <Text style={{ fontWeight: 600 }}>#{row}</Text>,
    },
    {
      title: "Status",
      dataIndex: "status",
      key: "status",
      width: 100,
      filters: [
        { text: "Valid", value: "VALID" },
        { text: "Failed", value: "FAILED" },
        { text: "Already exists (skipped)", value: "SKIPPED_EXISTING" },
        { text: "Created", value: "CREATED" },
      ],
      onFilter: (value: any, record: ImportRow) => record.status === value,
      render: (status: string) =>
        status === "VALID" || status === "CREATED" ? (
          <Tag icon={<CheckCircleOutlined />} color="success">{status}</Tag>
        ) : status === "SKIPPED_EXISTING" ? (
          <Tag icon={<WarningOutlined />} color="warning">SKIPPED</Tag>
        ) : (
          <Tag icon={<CloseCircleOutlined />} color="error">FAILED</Tag>
        ),
    },
    {
      title: "Employee ID",
      dataIndex: "empNo",
      key: "empNo",
      render: (v: string) => <Text style={{ fontWeight: 500 }}>{v || "—"}</Text>,
    },
    {
      title: "Name",
      key: "name",
      render: (_: any, record: ImportRow) =>
        `${record.firstName || ""} ${record.lastName || ""}`.trim() || "—",
    },
    {
      title: "Email",
      dataIndex: "emailId",
      key: "emailId",
      render: (v: string) => v || "—",
    },
    {
      title: "Mobile",
      dataIndex: "mobileNo",
      key: "mobileNo",
      render: (v: string) => v || "—",
    },
    {
      title: "Department",
      dataIndex: "department",
      key: "department",
      render: (v: string) => v || "—",
    },
    {
      title: "Errors",
      dataIndex: "errors",
      key: "errors",
      render: (errors: string[], record: ImportRow) =>
        errors && errors.length > 0 ? (
          <ul style={{ margin: 0, paddingLeft: 16, color: record.status === "SKIPPED_EXISTING" ? "#ed6c02" : "#d32f2f" }}>
            {errors.map((e, i) => <li key={i} style={{ fontSize: 12 }}>{e}</li>)}
          </ul>
        ) : (
          <Text type="success" style={{ fontSize: 12 }}>
            {record.status === "CREATED" ? "✅ Created as Draft" : "✅ All checks passed"}
          </Text>
        ),
    },
  ];

  const successPercent = importResult
    ? Math.round((importResult.validRows / Math.max(importResult.totalRows, 1)) * 100)
    : 0;

  return (
    <div style={{ padding: "4px 0" }}>

      {/* ── Steps Indicator ────────────────────────────────────────────── */}
      <Steps current={currentStep} style={{ marginBottom: 28 }} size="small">
        <Step title="Download Template" icon={<DownloadOutlined />} />
        <Step title="Upload File" icon={<UploadOutlined />} />
        <Step title="Review Results" icon={<InfoCircleOutlined />} />
        <Step title="Import Done" icon={<CheckCircleOutlined />} />
      </Steps>

      {/* ── Step 0: Download Template ──────────────────────────────────── */}
      {currentStep === 0 && (
        <Card
          variant="borderless"
          style={{ background: "#f8f9fa", borderRadius: 12 }}
        >
          <Row gutter={[24, 24]} align="middle">
            <Col xs={24} md={14}>
              <Title level={4} style={{ margin: 0, color: "#1a237e" }}>
                <FileExcelOutlined style={{ color: "#2e7d32", marginRight: 8 }} />
                Step 1: Download the Import Template
              </Title>
              <Paragraph style={{ marginTop: 12, color: "#555", fontSize: 14 }}>
                Download the official Excel template before filling in employee data.
                It contains:
              </Paragraph>
              <ul style={{ color: "#555", fontSize: 13, lineHeight: "2em" }}>
                <li>🔴 <b>Red columns</b> = Mandatory fields</li>
                <li>🔵 <b>Blue columns</b> = Optional fields</li>
                <li>💬 <b>Hover tooltips</b> on each column showing the exact rule</li>
                <li>📋 <b>Built-in dropdowns</b> for Gender, Marital Status, Account Type, KYC Type</li>
                <li>📄 <b>Sheet 2</b> = Full "Instructions & Rules" reference guide</li>
                <li>🟡 <b>Pre-filled sample row</b> to guide filling (delete before upload)</li>
              </ul>
            </Col>
            <Col xs={24} md={10} style={{ textAlign: "center" }}>
              <div style={{
                background: "#e8f5e9",
                borderRadius: 12,
                padding: "32px 24px",
                border: "2px dashed #4caf50"
              }}>
                <FileExcelOutlined style={{ fontSize: 56, color: "#2e7d32", display: "block", marginBottom: 12 }} />
                <Button
                  type="primary"
                  size="large"
                  icon={<DownloadOutlined />}
                  loading={downloadingTemplate}
                  onClick={handleDownloadTemplate}
                  style={{ background: "#2e7d32", borderColor: "#2e7d32", fontWeight: 600, width: "100%" }}
                >
                  Download Template
                </Button>
                <Text type="secondary" style={{ fontSize: 12, display: "block", marginTop: 8 }}>
                  employee_import_template.xlsx
                </Text>
              </div>
            </Col>
          </Row>
          <Divider />
          <div style={{ textAlign: "right" }}>
            <Button type="primary" onClick={() => setCurrentStep(1)}>
              I've downloaded the template → Proceed to Upload
            </Button>
          </div>
        </Card>
      )}

      {/* ── Step 1: Upload File ────────────────────────────────────────── */}
      {currentStep === 1 && (
        <Card variant="borderless" style={{ background: "#f8f9fa", borderRadius: 12 }}>
          <Title level={4} style={{ color: "#1a237e" }}>
            <UploadOutlined style={{ marginRight: 8 }} />
            Step 2: Upload Your Filled Excel File
          </Title>
          <Alert
            message="Important: Delete the sample row (Row 3) in the template before uploading!"
            type="warning"
            showIcon
            style={{ marginBottom: 20 }}
          />
          <Dragger
            accept=".xlsx"
            multiple={false}
            beforeUpload={(file) => {
              const lowerName = file.name.toLowerCase();
              if (lowerName.endsWith(".xls")) {
                toastService.error("Old Excel (.xls) files are not supported. Please save the file as .xlsx and upload it again.");
                return Upload.LIST_IGNORE;
              }
              if (!lowerName.endsWith(".xlsx")) {
                toastService.error("Please upload an Excel (.xlsx) file.");
                return Upload.LIST_IGNORE;
              }
              if (!isWithinMb(file, MAX_IMPORT_MB)) {
                toastService.error(`File must be smaller than ${MAX_IMPORT_MB}MB.`);
                return Upload.LIST_IGNORE;
              }
              setUploadedFile(file);
              return false; // Prevent auto-upload
            }}
            showUploadList={uploadedFile ? {
              showRemoveIcon: true,
            } : false}
            fileList={uploadedFile ? [{ uid: "1", name: uploadedFile.name, status: "done" }] : []}
            onRemove={() => setUploadedFile(null)}
            style={{ padding: "20px 0" }}
          >
            <p className="ant-upload-drag-icon">
              <FileExcelOutlined style={{ fontSize: 48, color: "#2e7d32" }} />
            </p>
            <p className="ant-upload-text" style={{ fontSize: 16, fontWeight: 600 }}>
              Click or drag your Excel file here
            </p>
            <p className="ant-upload-hint" style={{ color: "#888" }}>
              Supports .xlsx format only · Use the template downloaded in Step 1
            </p>
          </Dragger>

          <Divider />
          <Row justify="space-between">
            <Button onClick={() => setCurrentStep(0)}>← Back</Button>
            <Button
              type="primary"
              size="large"
              icon={<ThunderboltOutlined />}
              disabled={!uploadedFile}
              loading={loading}
              onClick={handleValidate}
              style={{ minWidth: 160, fontWeight: 600 }}
            >
              {loading ? "Validating..." : "Validate File"}
            </Button>
          </Row>
        </Card>
      )}

      {/* ── Step 2: Review Results ─────────────────────────────────────── */}
      {currentStep === 2 && importResult && (
        <div>
          {/* Summary Cards */}
          <Row gutter={[16, 16]} style={{ marginBottom: 20 }}>
            <Col xs={24} sm={6}>
              <Card variant="borderless" style={{ borderRadius: 10, background: "#e3f2fd", textAlign: "center" }}>
                <Statistic title="Total Rows" value={importResult.totalRows} valueStyle={{ color: "#1565c0", fontWeight: 700 }} />
              </Card>
            </Col>
            <Col xs={24} sm={6}>
              <Card variant="borderless" style={{ borderRadius: 10, background: "#e8f5e9", textAlign: "center" }}>
                <Statistic
                  title="✅ Valid Rows"
                  value={importResult.validRows}
                  valueStyle={{ color: "#2e7d32", fontWeight: 700 }}
                  prefix={<CheckCircleOutlined />}
                />
              </Card>
            </Col>
            <Col xs={24} sm={6}>
              <Card variant="borderless" style={{ borderRadius: 10, background: "#fff8e1", textAlign: "center" }}>
                <Statistic
                  title="Already Exist (skipped)"
                  value={importResult.skippedRows ?? 0}
                  valueStyle={{ color: "#ed6c02", fontWeight: 700 }}
                  prefix={<WarningOutlined />}
                />
              </Card>
            </Col>
            <Col xs={24} sm={6}>
              <Card variant="borderless" style={{ borderRadius: 10, background: "#ffebee", textAlign: "center" }}>
                <Statistic
                  title="❌ Failed Rows"
                  value={importResult.failedRows}
                  valueStyle={{ color: "#c62828", fontWeight: 700 }}
                  prefix={<CloseCircleOutlined />}
                />
              </Card>
            </Col>
          </Row>

          {/* Progress Bar */}
          <Card variant="borderless" style={{ borderRadius: 10, marginBottom: 20 }}>
            <Text strong style={{ fontSize: 14 }}>Validation Score</Text>
            <Progress
              percent={successPercent}
              strokeColor={successPercent === 100 ? "#2e7d32" : successPercent > 50 ? "#f57c00" : "#c62828"}
              style={{ marginTop: 8 }}
              format={(p) => `${p}% rows ready`}
            />
            {importResult.failedRows > 0 && (
              <Alert
                message={`${importResult.failedRows} row(s) have errors. Fix them and re-upload, OR proceed to import only the ${importResult.validRows} valid rows.`}
                type="warning"
                showIcon
                style={{ marginTop: 12 }}
              />
            )}
          </Card>

          {/* Action Buttons Row */}
          <Row gutter={[12, 12]} style={{ marginBottom: 20 }}>
            <Col>
              <Button
                icon={<DownloadOutlined />}
                onClick={handleDownloadResultExcel}
                loading={downloadingResult}
              >
                Download Color-Coded Result Excel
              </Button>
            </Col>
            <Col>
              <Button icon={<ReloadOutlined />} onClick={() => setCurrentStep(1)}>
                Re-upload Fixed File
              </Button>
            </Col>
            <Col flex="auto" style={{ textAlign: "right" }}>
              {importResult.validRows > 0 && (
                <Button
                  type="primary"
                  size="large"
                  icon={<CheckCircleOutlined />}
                  onClick={() => setConfirmModalOpen(true)}
                  loading={confirming}
                  style={{ fontWeight: 600, minWidth: 200 }}
                >
                  Confirm Import ({importResult.validRows} Employees)
                </Button>
              )}
            </Col>
          </Row>

          {/* Row-by-Row Table */}
          <Card variant="borderless" style={{ borderRadius: 10 }}>
            <Title level={5} style={{ marginBottom: 12 }}>
              Row-by-Row Validation Report
            </Title>
            <Table
              dataSource={importResult.rows}
              columns={resultColumns}
              rowKey="rowNumber"
              size="small"
              pagination={{ pageSize: 20, showSizeChanger: true }}
              rowClassName={(record) =>
                record.status === "VALID" || record.status === "CREATED" ? "import-row-valid" : "import-row-failed"
              }
              scroll={{ x: 900 }}
            />
          </Card>
        </div>
      )}

      {/* ── Step 3: Import Done ────────────────────────────────────────── */}
      {currentStep === 3 && confirmResult && (
        <Card variant="borderless" style={{ borderRadius: 12, padding: "24px 0" }}>
          <Result
            status={importSuccess ? ((confirmResult.failedRows ?? 0) > 0 ? "warning" : "success") : "error"}
            title={`${confirmResult.createdRows ?? 0} created, ${confirmResult.skippedRows ?? 0} skipped (already exist), ${confirmResult.failedRows ?? 0} failed`}
            subTitle={
              (confirmResult.createdRows ?? 0) > 0
                ? "New employees were saved as Draft. Open each one from the Employee List to complete and activate it."
                : "No employees were created."
            }
            extra={[
              <Button type="primary" key="view" onClick={() => window.location.href = "/employee"}>
                View Employee List
              </Button>,
              <Button key="another" icon={<ReloadOutlined />} onClick={handleReset}>
                Import Another File
              </Button>,
            ]}
          />
          {confirmResult.rows.some((r) => r.status !== "CREATED") && (
            <>
              <Title level={5} style={{ marginBottom: 12 }}>Rows not imported</Title>
              <Table
                dataSource={confirmResult.rows.filter((r) => r.status !== "CREATED")}
                columns={resultColumns}
                rowKey="rowNumber"
                size="small"
                pagination={{ pageSize: 20 }}
                scroll={{ x: 900 }}
              />
            </>
          )}
        </Card>
      )}

      {/* ── Confirm Modal ──────────────────────────────────────────────── */}
      <Modal
        open={confirmModalOpen}
        title={
          <Space>
            <WarningOutlined style={{ color: "#f57c00" }} />
            <span>Confirm Employee Import</span>
          </Space>
        }
        onCancel={() => setConfirmModalOpen(false)}
        footer={[
          <Button key="cancel" onClick={() => setConfirmModalOpen(false)}>
            Cancel
          </Button>,
          <Button
            key="confirm"
            type="primary"
            loading={confirming}
            onClick={handleConfirmImport}
            style={{ background: "#2e7d32", borderColor: "#2e7d32" }}
          >
            Yes, Import {importResult?.validRows} Employees
          </Button>,
        ]}
      >
        <p>
          You are about to create <strong>{importResult?.validRows} employee records</strong> as Draft. Employee IDs that already exist are skipped, and each row is saved on its own, so a failure on one row does not stop the others.
        </p>
        {importResult && importResult.failedRows > 0 && (
          <Alert
            message={`Note: ${importResult.failedRows} failed row(s) will NOT be imported.`}
            type="warning"
            showIcon
            style={{ marginTop: 12 }}
          />
        )}
        <p style={{ marginTop: 12, color: "#888", fontSize: 13 }}>
          Created employees can be removed individually from the Employee List. Are you sure?
        </p>
      </Modal>

      {/* Row highlight styles */}
      <style>{`
        .import-row-valid { background-color: #f1f8e9 !important; }
        .import-row-failed { background-color: #fff5f5 !important; }
        .import-row-valid td { border-bottom: 1px solid #dcedc8 !important; }
        .import-row-failed td { border-bottom: 1px solid #ffcdd2 !important; }
      `}</style>
    </div>
  );
};

export default ExcelImportTab;

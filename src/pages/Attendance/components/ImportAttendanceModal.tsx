import { MAX_IMPORT_MB, isWithinMb } from "../../../utils/uploadPolicy";
import React, { useState } from "react";
import {
    Modal, Upload, Button, Typography, Space, Alert, Table, Tag,
    Flex, Progress, List
} from "antd";
import {
    UploadOutlined, InboxOutlined, CheckCircleOutlined,
    CloseCircleOutlined, FileTextOutlined, FileExcelOutlined,
    DownloadOutlined, InfoCircleOutlined
} from "@ant-design/icons";
import { attendanceService } from "../../../services/api.services";
import toastService from "../../../utils/toastService";

const { Text, Title, Paragraph } = Typography;
const { Dragger } = Upload;

interface ImportResult {
    totalRows: number;
    successCount: number;
    errorCount: number;
    errors: string[];
    reprocessedCount: number;
}

interface Props {
    open: boolean;
    onClose: () => void;
    onImportComplete: () => void;
}

const ImportAttendanceModal: React.FC<Props> = ({ open, onClose, onImportComplete }) => {
    const [file, setFile] = useState<File | null>(null);
    const [importing, setImporting] = useState(false);
    const [result, setResult] = useState<ImportResult | null>(null);

    const handleReset = () => {
        setFile(null);
        setResult(null);
        setImporting(false);
    };

    const handleClose = () => {
        handleReset();
        onClose();
    };

    const handleFileSelect = (f: File) => {
        const lower = f.name.toLowerCase();
        if (lower.endsWith('.xls')) {
            toastService.error('Old Excel (.xls) files are not supported. Please save the file as .xlsx and upload it again.');
            return;
        }
        if (!['.txt', '.csv', '.xlsx'].some((ext) => lower.endsWith(ext))) {
            toastService.error('Please upload a .txt, .csv or .xlsx file.');
            return;
        }
        if (!isWithinMb(f, MAX_IMPORT_MB)) {
            toastService.error(`File must be smaller than ${MAX_IMPORT_MB}MB.`);
            return;
        }
        setFile(f);
        setResult(null);
    };

    const handleImport = async () => {
        if (!file) return;
        setImporting(true);
        setResult(null);
        try {
            const res = await attendanceService.importAttendance(file);
            const data = res?.data;
            setResult(data || res);
            if (data?.successCount > 0 && data?.errorCount === 0) {
                toastService.success(`Successfully imported ${data.successCount} punch records.`);
                onImportComplete();
            } else if (data?.successCount > 0 && data?.errorCount > 0) {
                toastService.warning(`Imported ${data.successCount} records with ${data.errorCount} errors.`);
                onImportComplete();
            } else {
                toastService.error("Import completed with no successful records.");
            }
        } catch (err: any) {
            if (err?.data && Array.isArray(err.data.errors)) {
                setResult(err.data);
                toastService.error(err.message || "Import failed with errors");
            } else {
                const msg = typeof err === "string" ? err : err?.message || "Import failed";
                toastService.error(msg);
                setResult({ totalRows: 0, successCount: 0, errorCount: 1, errors: [msg], reprocessedCount: 0 });
            }
        } finally {
            setImporting(false);
        }
    };

    const handleDownloadTemplate = async () => {
        try {
            const blob = await attendanceService.downloadTemplate();
            const url = window.URL.createObjectURL(new Blob([blob]));
            const link = document.createElement("a");
            link.href = url;
            link.setAttribute("download", "attendance_import_template.csv");
            document.body.appendChild(link);
            link.click();
            link.parentNode?.removeChild(link);
        } catch (err: any) {
            toastService.error("Failed to download template");
        }
    };

    const isSuccess = result && result.errorCount === 0 && result.successCount > 0;
    const hasPartial = result && result.errorCount > 0 && result.successCount > 0;
    const isFailed = result && result.successCount === 0;

    const resultColumns = [
        { title: "Metric", dataIndex: "metric", key: "metric" },
        { title: "Value", dataIndex: "value", key: "value" },
    ];

    const resultData = result ? [
        { key: '1', metric: "Total Rows Processed", value: result.totalRows },
        { key: '2', metric: "Punch Records Created", value: <Tag color="success">{result.successCount}</Tag> },
        { key: '3', metric: "Errors", value: result.errorCount > 0 ? <Tag color="error">{result.errorCount}</Tag> : <Tag color="default">0</Tag> },
        { key: '4', metric: "Daily Summaries Reprocessed", value: result.reprocessedCount },
    ] : [];

    return (
        <Modal
            title={
                <Space>
                    <UploadOutlined style={{ color: "#1890ff" }} />
                    <span>Import Attendance</span>
                </Space>
            }
            open={open}
            onCancel={handleClose}
            width={640}
            footer={null}
            destroyOnHidden
        >
            {importing ? (
                <div style={{ textAlign: "center", padding: 40 }}>
                    <Progress type="circle" percent={100} />
                    <div style={{ marginTop: 16 }}>
                        <Text>Importing attendance data, please wait...</Text>
                    </div>
                </div>
            ) : !result ? (
                <>
                    <Alert
                        type="info"
                        showIcon
                        icon={<InfoCircleOutlined />}
                        message={
                            <Flex justify="space-between" align="center" style={{ width: '100%' }}>
                                <span>Supported Formats</span>
                                <Button size="small" type="link" icon={<DownloadOutlined />} onClick={handleDownloadTemplate} style={{ padding: 0 }}>
                                    Download Template
                                </Button>
                            </Flex>
                        }
                        description={
                            <div>
                                <Paragraph style={{ marginBottom: 4 }}>
                                    Upload your attendance file below (.txt, .csv, .xlsx, .xls).
                                </Paragraph>
                            </div>
                        }
                        style={{ marginBottom: 20 }}
                    />

                    <Dragger
                        accept=".txt,.csv,.xlsx"
                        maxCount={1}
                        beforeUpload={(f) => { handleFileSelect(f); return false; }}
                        onRemove={() => setFile(null)}
                        showUploadList={false}
                        style={{ marginBottom: 20 }}
                    >
                        <p className="ant-upload-drag-icon">
                            <InboxOutlined />
                        </p>
                        <p className="ant-upload-text">Click or drag a file to this area</p>
                        <p className="ant-upload-hint">
                            Supports .txt, .csv, .xlsx files
                        </p>
                    </Dragger>

                    {file && (
                        <Flex align="center" justify="space-between" style={{
                            background: "#f6ffed", borderRadius: 8, padding: "8px 16px", marginBottom: 20,
                            border: "1px solid #b7eb8f"
                        }}>
                            <Space>
                                <FileTextOutlined style={{ color: "#52c41a", fontSize: 18 }} />
                                <div>
                                    <Text strong>{file.name}</Text>
                                    <Text type="secondary" style={{ fontSize: 12, marginLeft: 8 }}>
                                        ({(file.size / 1024).toFixed(1)} KB)
                                    </Text>
                                </div>
                            </Space>
                            <Button size="small" onClick={() => setFile(null)}>Remove</Button>
                        </Flex>
                    )}

                    <Flex justify="space-between">
                        <Button onClick={handleClose}>Cancel</Button>
                        <Button
                            type="primary"
                            icon={<UploadOutlined />}
                            onClick={handleImport}
                            disabled={!file}
                            loading={importing}
                            size="large"
                        >
                            {importing ? "Importing..." : `Import${file ? ` (${file.name})` : ""}`}
                        </Button>
                    </Flex>
                </>
            ) : (
                <>
                    {isSuccess && (
                                <Alert
                                    type="success"
                                    showIcon
                                    icon={<CheckCircleOutlined />}
                                    message="Import Completed Successfully"
                                    description={`All ${result.successCount} punch records were imported and ${result.reprocessedCount} daily summaries were reprocessed.`}
                                    style={{ marginBottom: 20 }}
                                />
                            )}
                            {hasPartial && (
                                <Alert
                                    type="warning"
                                    showIcon
                                    message="Import Completed With Errors"
                                    description={`${result.successCount} records imported, but ${result.errorCount} rows failed. See details below.`}
                                    style={{ marginBottom: 20 }}
                                />
                            )}
                            {isFailed && (
                                <Alert
                                    type="error"
                                    showIcon
                                    icon={<CloseCircleOutlined />}
                                    message="Import Failed"
                                    description="No records were imported. Please check the file format and try again."
                                    style={{ marginBottom: 20 }}
                                />
                            )}

                            <Table
                                dataSource={resultData}
                                columns={resultColumns}
                                pagination={false}
                                size="small"
                                style={{ marginBottom: 20 }}
                            />

                            {result.errors.length > 0 && (
                                <div style={{ marginBottom: 20 }}>
                                    <Text strong style={{ display: "block", marginBottom: 8 }}>
                                        <CloseCircleOutlined style={{ color: "#ff4d4f", marginRight: 6 }} />
                                        Error Details ({result.errors.length})
                                    </Text>
                                    <div style={{
                                        maxHeight: 200, overflow: "auto",
                                        background: "#fff2f0", borderRadius: 6,
                                        padding: "8px 12px", border: "1px solid #ffccc7"
                                    }}>
                                        {result.errors.map((err, i) => (
                                            <div key={i} style={{ fontSize: 12, padding: "2px 0", color: "#cf1322" }}>
                                                {err}
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            <Flex justify="space-between">
                                <Button onClick={handleClose}>Close</Button>
                                <Button onClick={handleReset} icon={<UploadOutlined />}>
                                    Import Another File
                                </Button>
                            </Flex>
                        </>
            )}
        </Modal>
    );
};

export default ImportAttendanceModal;

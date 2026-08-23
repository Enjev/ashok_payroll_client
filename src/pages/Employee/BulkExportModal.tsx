import React, { useEffect, useRef, useState } from "react";
import {
  Alert,
  Button,
  Checkbox,
  Collapse,
  Flex,
  Modal,
  Progress,
  Radio,
  Select,
  Space,
  Typography,
} from "antd";
import { DownloadOutlined, ExportOutlined } from "@ant-design/icons";
import { superAdmin } from "../../services/api.services";
import toastService from "../../utils/toastService";
import { ExportLang } from "../../utils/employeeProfileLabels";

const { Text } = Typography;

// The backend rejects a run larger than this; we stop collecting empNos shortly
// past the cap so the server can answer with its own message.
export const BULK_EXPORT_MAX = 2000;
const POLL_INTERVAL_MS = 3000;

type BulkExportScope = "selected" | "filtered";

interface BulkExportJob {
  jobId: number;
  status: "RUNNING" | "COMPLETED" | "FAILED";
  total: number;
  ok: number;
  failed: number;
  skipped: number;
  startedAt?: string;
  finishedAt?: string | null;
  remarks?: string | null;
  downloadUrl?: string | null;
}

interface BulkExportModalProps {
  open: boolean;
  onClose: () => void;
  selectedEmpNos: string[];
  filteredTotal: number;
  fetchFilteredEmpNos: () => Promise<string[]>;
}

const BulkExportModal: React.FC<BulkExportModalProps> = ({
  open,
  onClose,
  selectedEmpNos,
  filteredTotal,
  fetchFilteredEmpNos,
}) => {
  const [scope, setScope] = useState<BulkExportScope>("selected");
  const [exportLang, setExportLang] = useState<ExportLang>("ta");
  const [forceRegenerate, setForceRegenerate] = useState(false);
  const [collecting, setCollecting] = useState(false);
  const [starting, setStarting] = useState(false);
  const [job, setJob] = useState<BulkExportJob | null>(null);
  const [downloading, setDownloading] = useState(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopPolling = () => {
    if (pollRef.current !== null) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  };

  // Never leave a timer running behind an unmounted page.
  useEffect(() => stopPolling, []);

  // Closing the modal both stops the poll and resets it back to the form.
  useEffect(() => {
    if (open) {
      setScope(selectedEmpNos.length > 0 ? "selected" : "filtered");
      return;
    }
    stopPolling();
    setJob(null);
    setCollecting(false);
    setStarting(false);
    setDownloading(false);
    setForceRegenerate(false);
  }, [open]);

  const pollStatus = async (jobId: number) => {
    try {
      const result = await superAdmin.getBulkPersonalFileExportStatus(jobId);
      if (!result) return;
      setJob(result as BulkExportJob);
      if (result.status === "COMPLETED" || result.status === "FAILED") {
        stopPolling();
      }
    } catch (error: any) {
      stopPolling();
      toastService.error(typeof error === "string" ? error : "Failed to fetch bulk export progress");
    }
  };

  const handleStart = async () => {
    let empNos = selectedEmpNos;

    if (scope === "filtered") {
      setCollecting(true);
      try {
        empNos = await fetchFilteredEmpNos();
      } catch (error: any) {
        toastService.error(typeof error === "string" ? error : "Failed to collect employees for export");
        return;
      } finally {
        setCollecting(false);
      }
    }

    if (empNos.length === 0) {
      toastService.error("Select at least one employee to export");
      return;
    }

    setStarting(true);
    try {
      const result = await superAdmin.startBulkPersonalFileExport(empNos, exportLang, forceRegenerate);
      if (!result?.jobId) {
        toastService.error("Bulk export could not be started");
        return;
      }
      setJob(result as BulkExportJob);
      if (result.status === "RUNNING") {
        stopPolling();
        pollRef.current = setInterval(() => pollStatus(result.jobId), POLL_INTERVAL_MS);
      }
    } catch (error: any) {
      toastService.error(typeof error === "string" ? error : "Failed to start bulk export");
    } finally {
      setStarting(false);
    }
  };

  // The ZIP is streamed through the API rather than opened from the job's
  // presigned URL: that URL is plain http:// (Chrome blocks an insecure download
  // started from an https:// page) and goes stale 15 minutes after the run ends.
  // The streaming endpoint needs the Bearer token, so the bytes arrive as a blob
  // and are handed to the browser through a throwaway <a download>.
  const handleDownload = async () => {
    if (!job) return;

    setDownloading(true);
    try {
      const response = await superAdmin.downloadBulkPersonalFileExport(job.jobId);
      const disposition = response?.headers?.["content-disposition"] as string | undefined;
      const matched = disposition ? /filename\s*=\s*"?([^";]+)"?/i.exec(disposition) : null;
      const filename = matched?.[1]?.trim() || "PersonalFiles.zip";

      const objectUrl = window.URL.createObjectURL(response.data as Blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(objectUrl);
    } catch (error: any) {
      toastService.error(typeof error === "string" ? error : "Failed to download the export archive");
    } finally {
      setDownloading(false);
    }
  };

  const busy = collecting || starting;
  const scopeCount = scope === "selected" ? selectedEmpNos.length : filteredTotal;
  const done = job !== null && (job.status === "COMPLETED" || job.status === "FAILED");
  const percent = job && job.total > 0 ? Math.round(((job.ok + job.failed) / job.total) * 100) : 0;

  const renderForm = () => (
    <Space direction="vertical" size="large" style={{ width: "100%" }}>
      <div>
        <Text strong style={{ display: "block", marginBottom: 8 }}>Employees to export</Text>
        <Radio.Group value={scope} onChange={(e) => setScope(e.target.value)}>
          <Space direction="vertical">
            <Radio value="selected" disabled={selectedEmpNos.length === 0}>
              Selected employees ({selectedEmpNos.length})
            </Radio>
            <Radio value="filtered">
              All employees matching the current filters ({filteredTotal})
            </Radio>
          </Space>
        </Radio.Group>
      </div>

      <div>
        <Text strong style={{ display: "block", marginBottom: 8 }}>Language</Text>
        <Select
          value={exportLang}
          onChange={(v) => setExportLang(v)}
          options={[
            { value: "ta", label: "English + Tamil" },
            { value: "hi", label: "English + Hindi" },
          ]}
          style={{ width: 200 }}
        />
      </div>

      <div>
        <Checkbox checked={forceRegenerate} onChange={(e) => setForceRegenerate(e.target.checked)}>
          Regenerate even if a report already exists
        </Checkbox>
        <Text type="secondary" style={{ display: "block", marginTop: 4, fontSize: 12 }}>
          Leaving this off reuses reports that were already generated, which is much faster.
        </Text>
      </div>

      {scopeCount > BULK_EXPORT_MAX && (
        <Alert
          type="warning"
          showIcon
          message={`A single run is limited to ${BULK_EXPORT_MAX} employees. Narrow the filters and try again.`}
        />
      )}
    </Space>
  );

  const renderProgress = () => {
    if (!job) return null;

    return (
      <Space direction="vertical" size="middle" style={{ width: "100%" }}>
        <Progress
          percent={percent}
          status={job.status === "FAILED" ? "exception" : job.status === "COMPLETED" ? "success" : "active"}
        />
        <Flex gap="large" wrap="wrap">
          <Text type="secondary">Total: <strong>{job.total}</strong></Text>
          <Text type="success">Generated: <strong>{job.ok}</strong></Text>
          <Text type={job.failed > 0 ? "danger" : "secondary"}>Failed: <strong>{job.failed}</strong></Text>
          <Text type="secondary">Skipped: <strong>{job.skipped}</strong></Text>
        </Flex>

        {job.status === "RUNNING" && (
          <Text type="secondary" style={{ fontSize: 12 }}>
            The export runs on the server. Closing this dialog stops the progress updates but does
            not cancel the run.
          </Text>
        )}

        {job.status === "COMPLETED" && !job.downloadUrl && (
          <Alert type="warning" showIcon message="The run finished but no download link was returned." />
        )}

        {job.status === "FAILED" && (
          <Alert type="error" showIcon message="The bulk export failed." />
        )}

        {job.failed > 0 && job.remarks && (
          <Collapse
            size="small"
            items={[
              {
                key: "remarks",
                label: `Failure details (${job.failed} employee${job.failed === 1 ? "" : "s"})`,
                children: (
                  <div style={{ maxHeight: 220, overflow: "auto" }}>
                    <pre style={{ margin: 0, whiteSpace: "pre-wrap", fontSize: 12 }}>{job.remarks}</pre>
                  </div>
                ),
              },
            ]}
          />
        )}
      </Space>
    );
  };

  const renderFooter = () => {
    if (!job) {
      return (
        <Flex gap={8} justify="flex-end">
          <Button onClick={onClose} disabled={busy}>Cancel</Button>
          <Button
            type="primary"
            icon={<ExportOutlined />}
            loading={busy}
            onClick={handleStart}
            disabled={scopeCount === 0}
          >
            Start Export
          </Button>
        </Flex>
      );
    }

    return (
      <Flex gap={8} justify="flex-end">
        <Button onClick={onClose} disabled={downloading}>Close</Button>
        {job.status === "COMPLETED" && job.downloadUrl && (
          <Button
            type="primary"
            icon={<DownloadOutlined />}
            loading={downloading}
            onClick={handleDownload}
          >
            {downloading ? "Preparing download..." : "Download ZIP"}
          </Button>
        )}
      </Flex>
    );
  };

  return (
    <Modal
      title="Bulk Export Personal Files"
      open={open}
      onCancel={onClose}
      footer={renderFooter()}
      width={640}
      maskClosable={!busy && !downloading}
      closable={!busy && !downloading}
    >
      {job ? renderProgress() : renderForm()}
      {done && job?.status === "COMPLETED" && job.failed === 0 && (
        <div style={{ marginTop: 16 }}>
          <Alert type="success" showIcon message="All reports generated successfully." />
        </div>
      )}
    </Modal>
  );
};

export default BulkExportModal;

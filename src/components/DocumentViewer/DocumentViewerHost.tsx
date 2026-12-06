import React, { useEffect, useMemo, useState } from "react";
import { Alert, Button, Modal, Space } from "antd";
import { DownloadOutlined, PrinterOutlined } from "@ant-design/icons";
import {
  closeDocumentViewer,
  subscribeDocumentViewer,
  ViewerDocument,
} from "../../utils/documentViewerStore";
import { documentKind } from "../../utils/documentKind";
import { printBlob } from "../../utils/printBlob";
import { saveBlob } from "../../utils/downloadBlobResponse";
import toastService from "../../utils/toastService";

/**
 * The app's single document viewer. PDFs render in the browser's own viewer and images are
 * shown directly; Print and Download live in the footer so people look first and choose later.
 * Mounted once in App — open it with viewBlobResponse() or openDocumentViewer().
 */
const DocumentViewerHost: React.FC = () => {
  const [doc, setDoc] = useState<ViewerDocument | null>(null);
  const [printing, setPrinting] = useState(false);

  useEffect(() => subscribeDocumentViewer(setDoc), []);

  const objectUrl = useMemo(() => (doc ? URL.createObjectURL(doc.blob) : null), [doc]);
  useEffect(
    () => () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    },
    [objectUrl]
  );

  if (!doc || !objectUrl) return null;

  const kind = documentKind(doc.blob.type, doc.filename);
  // Some mobile browsers have no inline PDF viewer; an empty frame there looks broken.
  const canShowPdf =
    typeof navigator === "undefined" || (navigator as any).pdfViewerEnabled !== false;

  const handlePrint = async () => {
    setPrinting(true);
    const ok = await printBlob(doc.blob, doc.filename);
    setPrinting(false);
    if (!ok) toastService.error("Could not start printing. Please download the file and print it.");
  };

  return (
    <Modal
      open
      zIndex={2100}
      title={doc.filename}
      width="min(1600px, 97vw)"
      style={{ top: 12 }}
      destroyOnHidden
      maskClosable={false}
      onCancel={closeDocumentViewer}
      styles={{ body: { padding: 0, height: "calc(100dvh - 125px)", overflow: "hidden" } }}
      footer={
        <Space>
          <Button icon={<PrinterOutlined />} loading={printing} onClick={handlePrint}>
            Print
          </Button>
          <Button
            type="primary"
            icon={<DownloadOutlined />}
            onClick={() => saveBlob(doc.blob, doc.filename)}
          >
            Download
          </Button>
          <Button onClick={closeDocumentViewer}>Close</Button>
        </Space>
      }
    >
      {kind === "pdf" && canShowPdf && (
        <iframe
          title={doc.filename}
          // Fit to width and hide the thumbnail sidebar so the page uses the whole viewer.
          src={`${objectUrl}#view=FitH&navpanes=0`}
          style={{ width: "100%", height: "100%", border: 0, display: "block" }}
        />
      )}
      {kind === "pdf" && !canShowPdf && (
        <Alert
          style={{ margin: 16 }}
          type="info"
          showIcon
          message="This browser cannot show PDFs on screen. Use Download to open it."
        />
      )}
      {kind === "image" && (
        <div
          style={{
            width: "100%",
            height: "100%",
            overflow: "auto",
            background: "#f5f5f5",
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "center",
          }}
        >
          <img src={objectUrl} alt={doc.filename} style={{ maxWidth: "100%", height: "auto" }} />
        </div>
      )}
    </Modal>
  );
};

export default DocumentViewerHost;

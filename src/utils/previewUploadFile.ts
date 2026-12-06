import type { UploadFile } from "antd";
import { openDocumentViewer } from "./documentViewerStore";
import { viewStoredDocument } from "./viewStoredDocument";

/**
 * antd <Upload onPreview> handler: opens the chosen file in the in-app viewer. A file just
 * picked is shown from memory; one already saved is fetched through the API.
 */
export const previewUploadFile = async (file: UploadFile): Promise<void> => {
  const local = (file.originFileObj as Blob | undefined) ?? (file instanceof Blob ? (file as Blob) : undefined);
  if (local) {
    openDocumentViewer({ blob: local, filename: file.name || "document" });
    return;
  }
  const stored = file.url || file.thumbUrl;
  if (stored) await viewStoredDocument(stored, file.name);
};

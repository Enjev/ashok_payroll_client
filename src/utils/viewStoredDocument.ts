import { fileUploadService } from "../services/api.services";
import { viewBlobResponse } from "./viewBlobResponse";
import toastService from "./toastService";

const nameFromKey = (value: string): string => {
  const last = value.split("?")[0].split("/").pop() || "";
  try {
    return decodeURIComponent(last) || "document";
  } catch {
    return last || "document";
  }
};

/**
 * Opens a document held in object storage (an uploaded certificate, proof, statutory PDF...)
 * in the in-app viewer. The bytes come through the API rather than the presigned storage URL,
 * which a browser cannot open on this https deployment.
 *
 * @param value the object key or any URL previously issued for it
 * @param title shown as the viewer heading; defaults to the stored file's name
 */
export const viewStoredDocument = async (value?: string | null, title?: string): Promise<void> => {
  if (!value) return;

  // A file picked but not yet uploaded is already local.
  if (value.startsWith("blob:") || value.startsWith("data:")) {
    try {
      const blob = await (await fetch(value)).blob();
      viewBlobResponse({ data: blob }, title || "document");
    } catch {
      toastService.error("Could not open the document");
    }
    return;
  }

  const response = await fileUploadService.fetchAssetBlob(value);
  if (!response) {
    toastService.error("Could not open the document. Please try again.");
    return;
  }
  const stored = nameFromKey(value);
  const hasExtension = /\.[a-z0-9]{2,5}$/i.test(stored);
  viewBlobResponse(response, hasExtension ? stored : title || stored);
};

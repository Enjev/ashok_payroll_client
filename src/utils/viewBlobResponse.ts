import { downloadBlobResponse } from "./downloadBlobResponse";
import { documentKind } from "./documentKind";
import { openDocumentViewer } from "./documentViewerStore";

/**
 * Shows a blob response from the API on screen. Anything a browser can display (PDF, image)
 * opens in the in-app viewer, which offers Print and Download; anything it cannot (Excel, CSV,
 * ZIP) is saved as a file instead, exactly as before.
 *
 * @param response an axios response fetched with responseType "blob"
 * @param fallbackName used when the server sent no content-disposition filename
 */
export const viewBlobResponse = (
  response: { data: unknown; headers?: Record<string, unknown> } | undefined,
  fallbackName: string
): void => {
  if (!response?.data) return;

  const blob = response.data as Blob;
  const disposition = response.headers?.["content-disposition"] as string | undefined;
  const matched = disposition ? /filename\s*=\s*"?([^";]+)"?/i.exec(disposition) : null;
  const filename = matched?.[1]?.trim() || fallbackName;

  if (documentKind(blob.type, filename) === "other") {
    downloadBlobResponse(response, fallbackName);
    return;
  }
  openDocumentViewer({ blob, filename });
};

/**
 * Saves a blob response from the API as a file download.
 *
 * Downloads of stored files go through the API rather than the presigned storage URL:
 * storage is served over plain http while the app runs on https, so an insecure download
 * started from a secure page is blocked outright — the click did nothing at all. Because
 * the streaming endpoints need the Bearer token, the bytes arrive as a blob and have to
 * be handed to the browser through a throwaway <a download> rather than a plain link.
 *
 * @param response an axios response fetched with responseType "blob"
 * @param fallbackName used when the server sent no content-disposition filename
 */
export const downloadBlobResponse = (
  response: { data: unknown; headers?: Record<string, unknown> } | undefined,
  fallbackName: string
): void => {
  if (!response?.data) return;

  const disposition = response.headers?.["content-disposition"] as string | undefined;
  const matched = disposition ? /filename\s*=\s*"?([^";]+)"?/i.exec(disposition) : null;
  const filename = matched?.[1]?.trim() || fallbackName;

  saveBlob(response.data as Blob, filename);
};

/** Hands a blob to the browser as a saved file. */
export const saveBlob = (blob: Blob, filename: string): void => {
  const objectUrl = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.URL.revokeObjectURL(objectUrl);
};

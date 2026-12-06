export type DocumentKind = "pdf" | "image" | "other";

const IMAGE_EXTENSIONS = ["png", "jpg", "jpeg", "gif", "webp", "bmp", "svg"];

const extensionOf = (filename: string): string => {
  const dot = filename.lastIndexOf(".");
  return dot < 0 ? "" : filename.slice(dot + 1).toLowerCase();
};

/**
 * What the browser can show on screen. The blob's own type wins; the filename is the fallback
 * because a stream served as octet-stream carries no useful type.
 */
export const documentKind = (mime: string | undefined, filename: string): DocumentKind => {
  const type = (mime || "").toLowerCase();
  const ext = extensionOf(filename);
  if (type === "application/pdf" || ext === "pdf") return "pdf";
  if (type.startsWith("image/") || IMAGE_EXTENSIONS.includes(ext)) return "image";
  return "other";
};

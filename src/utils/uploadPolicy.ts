/**
 * Upload limits and allowed types, aligned with the API (FileValidationService,
 * multipart settings) and nginx (client_max_body_size 12M).
 *  - documents and images: max 5 MB
 *  - Excel / attendance imports: max 10 MB
 */
export const MAX_IMAGE_DOC_MB = 5;
export const MAX_IMPORT_MB = 10;

/** Images the server accepts (jpg, jpeg, png, webp). */
export const IMAGE_ACCEPT = ".jpg,.jpeg,.png,.webp";
export const IMAGE_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"];

/** Images or PDF (ID proofs, passbooks). */
export const IMAGE_PDF_ACCEPT = ".jpg,.jpeg,.png,.webp,.pdf";
export const IMAGE_PDF_MIME_TYPES = [...IMAGE_MIME_TYPES, "application/pdf"];

export const isWithinMb = (file: { size: number }, mb: number): boolean =>
  file.size <= mb * 1024 * 1024;

const extOf = (name: string): string => {
  const i = name.lastIndexOf(".");
  return i < 0 ? "" : name.slice(i + 1).toLowerCase();
};

export const isAllowedImage = (file: { name: string; type?: string }): boolean =>
  ["jpg", "jpeg", "png", "webp"].includes(extOf(file.name)) &&
  (!file.type || IMAGE_MIME_TYPES.includes(file.type));

export const isAllowedImageOrPdf = (file: { name: string; type?: string }): boolean =>
  isAllowedImage(file) ||
  (extOf(file.name) === "pdf" && (!file.type || file.type === "application/pdf"));

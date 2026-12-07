import { openDocumentViewer } from "./documentViewerStore";

/**
 * Shows a PDF built in the browser with jsPDF in the in-app viewer instead of saving it
 * straight to disk; the viewer offers Print and Download.
 */
export const viewJsPdf = (doc: { output: (type: "blob") => Blob }, filename: string): void => {
  openDocumentViewer({ blob: doc.output("blob"), filename });
};

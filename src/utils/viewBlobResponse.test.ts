import { viewBlobResponse } from "./viewBlobResponse";
import { closeDocumentViewer, subscribeDocumentViewer, ViewerDocument } from "./documentViewerStore";

describe("viewBlobResponse", () => {
  let seen: ViewerDocument | null = null;
  let unsubscribe: () => void;

  beforeEach(() => {
    seen = null;
    unsubscribe = subscribeDocumentViewer((d) => { seen = d; });
  });
  afterEach(() => {
    unsubscribe();
    closeDocumentViewer();
  });

  it("opens a PDF in the viewer, preferring the server's filename", () => {
    const blob = new Blob(["%PDF"], { type: "application/pdf" });
    viewBlobResponse({ data: blob, headers: { "content-disposition": 'attachment; filename="Slip_7.pdf"' } }, "fallback.pdf");
    expect(seen?.filename).toBe("Slip_7.pdf");
    expect(seen?.blob).toBe(blob);
  });

  it("falls back to the given name when the server sent none", () => {
    viewBlobResponse({ data: new Blob(["x"], { type: "application/pdf" }) }, "fallback.pdf");
    expect(seen?.filename).toBe("fallback.pdf");
  });

  it("saves a CSV instead of opening the viewer", () => {
    (window.URL as any).createObjectURL = jest.fn(() => "blob:x");
    (window.URL as any).revokeObjectURL = jest.fn();
    viewBlobResponse({ data: new Blob(["a,b"], { type: "text/csv" }) }, "report.csv");
    expect(seen).toBeNull();
    expect(window.URL.createObjectURL).toHaveBeenCalled();
  });

  it("does nothing without a body", () => {
    viewBlobResponse(undefined, "x.pdf");
    expect(seen).toBeNull();
  });
});

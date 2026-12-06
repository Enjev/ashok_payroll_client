import React from "react";
import { act, render, screen, fireEvent } from "@testing-library/react";
import DocumentViewerHost from "./DocumentViewerHost";
import { openDocumentViewer } from "../../utils/documentViewerStore";

beforeAll(() => {
  // CRA resets jest.fn() implementations between tests, so these are plain functions.
  (window.URL as any).createObjectURL = () => "blob:test";
  (window.URL as any).revokeObjectURL = () => undefined;
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: (q: string) => ({ matches: false, media: q, addListener: () => {}, removeListener: () => {}, addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => false }),
  });
});

describe("DocumentViewerHost", () => {
  it("renders nothing until a document is opened", () => {
    render(<DocumentViewerHost />);
    expect(screen.queryByText("Print")).toBeNull();
  });

  it("shows a PDF with Print and Download, and closes", async () => {
    render(<DocumentViewerHost />);
    act(() => openDocumentViewer({ blob: new Blob(["%PDF"], { type: "application/pdf" }), filename: "Slip.pdf" }));
    expect(await screen.findByText("Slip.pdf")).toBeInTheDocument();
    expect(screen.getByText("Print")).toBeInTheDocument();
    expect(screen.getByText("Download")).toBeInTheDocument();
    expect(document.querySelector("iframe")).not.toBeNull();
    fireEvent.click(screen.getByText("Close"));
    expect(screen.queryByText("Slip.pdf")).toBeNull();
  });

  it("shows an image inline", async () => {
    render(<DocumentViewerHost />);
    act(() => openDocumentViewer({ blob: new Blob(["x"], { type: "image/png" }), filename: "id.png" }));
    expect(await screen.findByAltText("id.png")).toBeInTheDocument();
  });
});

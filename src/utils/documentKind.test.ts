import { documentKind } from "./documentKind";

describe("documentKind", () => {
  it("recognises a PDF by type or by extension", () => {
    expect(documentKind("application/pdf", "x")).toBe("pdf");
    expect(documentKind("application/octet-stream", "Wage-Slip.PDF")).toBe("pdf");
  });

  it("recognises images", () => {
    expect(documentKind("image/png", "x")).toBe("image");
    expect(documentKind("", "photo.jpeg")).toBe("image");
  });

  it("treats spreadsheets and archives as not viewable", () => {
    expect(documentKind("text/csv", "a.csv")).toBe("other");
    expect(documentKind("application/zip", "a.zip")).toBe("other");
  });
});

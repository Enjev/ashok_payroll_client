import { documentKind } from "./documentKind";

/**
 * Prints a blob straight from the page: it is loaded into an off-screen iframe and that
 * iframe is printed, so nothing is saved and no tab is opened. Resolves false when the browser
 * would not print it, so the caller can say so instead of doing nothing.
 */
export const printBlob = (blob: Blob, filename: string): Promise<boolean> =>
  new Promise((resolve) => {
    const kind = documentKind(blob.type, filename);
    if (kind === "other") {
      resolve(false);
      return;
    }

    const objectUrl = URL.createObjectURL(blob);
    const frame = document.createElement("iframe");
    frame.setAttribute("aria-hidden", "true");
    frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;";

    const cleanup = () => {
      // Leave the print dialog time to finish reading the document before it goes away.
      window.setTimeout(() => {
        frame.remove();
        URL.revokeObjectURL(objectUrl);
      }, 60_000);
    };

    frame.onload = () => {
      // The built-in PDF viewer finishes after the frame reports loaded.
      window.setTimeout(
        () => {
          try {
            const target = frame.contentWindow;
            if (!target) throw new Error("no window");
            target.focus();
            target.print();
            resolve(true);
          } catch {
            resolve(false);
          }
          cleanup();
        },
        kind === "pdf" ? 400 : 100
      );
    };

    if (kind === "pdf") {
      frame.src = objectUrl;
    } else {
      frame.srcdoc =
        `<!doctype html><html><head><style>@page{margin:10mm}html,body{margin:0}` +
        `img{max-width:100%;max-height:100vh;display:block;margin:0 auto}</style></head>` +
        `<body><img src="${objectUrl}" alt=""></body></html>`;
    }
    document.body.appendChild(frame);
  });

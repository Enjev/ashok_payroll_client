import type jsPDF from "jspdf";

// Served from public/fonts (see public/fonts/OFL.txt for the font's license).
const REGULAR_URL = "/fonts/NotoSansTamil-Regular.ttf";
const BOLD_URL = "/fonts/NotoSansTamil-Bold.ttf";
export const TAMIL_FONT_FAMILY = "NotoSansTamil";

let cachedFonts: { regular: string; bold: string } | null = null;

const arrayBufferToBase64 = (buffer: ArrayBuffer): string => {
  let binary = "";
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = Array.from(bytes.subarray(i, i + chunkSize));
    binary += String.fromCharCode.apply(null, chunk);
  }
  return btoa(binary);
};

const fetchFontAsBase64 = async (url: string): Promise<string> => {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to load font ${url}`);
  return arrayBufferToBase64(await res.arrayBuffer());
};

/**
 * Loads (and caches) Noto Sans Tamil, then registers it with the given jsPDF
 * document under the family name "NotoSansTamil" for both "normal" and "bold"
 * styles. Needed because jsPDF's built-in fonts don't cover Tamil Unicode glyphs.
 */
export const registerTamilFont = async (doc: jsPDF): Promise<void> => {
  if (!cachedFonts) {
    const [regular, bold] = await Promise.all([
      fetchFontAsBase64(REGULAR_URL),
      fetchFontAsBase64(BOLD_URL),
    ]);
    cachedFonts = { regular, bold };
  }

  doc.addFileToVFS("NotoSansTamil-Regular.ttf", cachedFonts.regular);
  doc.addFont("NotoSansTamil-Regular.ttf", TAMIL_FONT_FAMILY, "normal");
  doc.addFileToVFS("NotoSansTamil-Bold.ttf", cachedFonts.bold);
  doc.addFont("NotoSansTamil-Bold.ttf", TAMIL_FONT_FAMILY, "bold");
};

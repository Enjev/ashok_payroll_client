import { ExportLang } from "./employeeProfileLabels";

// jsPDF has no complex-script text-shaping engine, so asking it to draw Tamil/Hindi
// glyphs directly mis-renders pre-base vowel signs and conjuncts. Instead, each
// translated label is rasterized on an offscreen <canvas> using a browser-loaded
// webfont - canvas fillText goes through the browser's real text-shaping stack, so
// it renders exactly as correctly as the on-screen DOM does. The PNG is then embedded
// into the PDF as an image, positioned under the (real, selectable) English text.

const FONT_SOURCES: Record<ExportLang, { family: string; regular: string; bold: string }> = {
  ta: {
    family: "NotoSansTamilWeb",
    regular: "/fonts/NotoSansTamil-Regular.ttf",
    bold: "/fonts/NotoSansTamil-Bold.ttf",
  },
  hi: {
    family: "NotoSansDevanagariWeb",
    regular: "/fonts/NotoSansDevanagari-Regular.ttf",
    bold: "/fonts/NotoSansDevanagari-Bold.ttf",
  },
};

const loadedFamilies = new Set<string>();

const ensureFontLoaded = async (lang: ExportLang): Promise<string> => {
  const src = FONT_SOURCES[lang];
  if (!loadedFamilies.has(src.family)) {
    const regular = new FontFace(src.family, `url(${src.regular})`, { weight: "400" });
    const bold = new FontFace(src.family, `url(${src.bold})`, { weight: "700" });
    const [loadedRegular, loadedBold] = await Promise.all([regular.load(), bold.load()]);
    (document.fonts as FontFaceSet).add(loadedRegular);
    (document.fonts as FontFaceSet).add(loadedBold);
    loadedFamilies.add(src.family);
  }
  return src.family;
};

const PT_TO_MM = 0.3527778;
const PX_PER_PT = 6; // oversampling factor so small labels stay crisp when embedded

export interface LabelImage {
  dataUrl: string;
  widthMm: number;
  heightMm: number;
}

interface RenderOpts {
  sizePt?: number;
  bold?: boolean;
  color?: string;
}

const cache = new Map<string, LabelImage>();

/** Renders `text` in the given language/style to a PNG, sized for direct use with jsPDF's addImage (mm units). */
export const renderTranslatedLabel = async (text: string, lang: ExportLang, opts: RenderOpts = {}): Promise<LabelImage> => {
  const sizePt = opts.sizePt ?? 9;
  const bold = opts.bold ?? true;
  const color = opts.color ?? "#505050";
  const cacheKey = `${lang}|${sizePt}|${bold}|${color}|${text}`;
  const cached = cache.get(cacheKey);
  if (cached) return cached;

  const family = await ensureFontLoaded(lang);
  const fontPx = sizePt * PX_PER_PT;
  const fontSpec = `${bold ? "700" : "400"} ${fontPx}px "${family}"`;

  const measureCtx = document.createElement("canvas").getContext("2d")!;
  measureCtx.font = fontSpec;
  const metrics = measureCtx.measureText(text);
  const ascent = metrics.actualBoundingBoxAscent || fontPx * 0.85;
  const descent = metrics.actualBoundingBoxDescent || fontPx * 0.3;
  const textWidth = Math.max(1, metrics.width);
  const padding = fontPx * 0.1;

  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(textWidth + padding * 2);
  canvas.height = Math.ceil(ascent + descent + padding * 2);
  const ctx = canvas.getContext("2d")!;
  ctx.font = fontSpec;
  ctx.fillStyle = color;
  ctx.textBaseline = "alphabetic";
  ctx.fillText(text, padding, padding + ascent);

  const mmPerPx = PT_TO_MM / PX_PER_PT;
  const result: LabelImage = {
    dataUrl: canvas.toDataURL("image/png"),
    widthMm: canvas.width * mmPerPx,
    heightMm: canvas.height * mmPerPx,
  };
  cache.set(cacheKey, result);
  return result;
};

/** Renders several labels concurrently and returns them keyed by their original text. */
export const renderTranslatedLabels = async (
  texts: string[],
  lang: ExportLang,
  opts: RenderOpts = {}
): Promise<Map<string, LabelImage>> => {
  const unique = Array.from(new Set(texts));
  const images = await Promise.all(unique.map((t) => renderTranslatedLabel(t, lang, opts)));
  return new Map(unique.map((t, i) => [t, images[i]]));
};

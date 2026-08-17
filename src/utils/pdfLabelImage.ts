import { ExportLang, getTranslation } from "./employeeProfileLabels";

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
  /** If the translated text is wider than this, it's greedily word-wrapped onto multiple lines
   *  instead of overflowing the PDF cell it'll be placed in. */
  maxWidthMm?: number;
}

const cache = new Map<string, LabelImage>();

/** Greedily wraps `text` on spaces so no line exceeds maxWidthPx. A single word wider than
 *  maxWidthPx is kept on its own line rather than dropped or split mid-word. */
const wrapToWidth = (ctx: CanvasRenderingContext2D, text: string, maxWidthPx: number): string[] => {
  const words = text.split(" ");
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (!current || ctx.measureText(candidate).width <= maxWidthPx) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
};

/**
 * Looks up the Tamil/Hindi translation for the English label `textEn` and renders it to a PNG,
 * sized for direct use with jsPDF's addImage (mm units). Returns undefined if no translation is
 * registered for that label - callers should skip drawing anything in that case (not fall back to
 * re-rendering the English text, which would just duplicate the real English text already drawn).
 */
export const renderTranslatedLabel = async (
  textEn: string,
  lang: ExportLang,
  opts: RenderOpts = {}
): Promise<LabelImage | undefined> => {
  const translated = getTranslation(textEn, lang);
  if (!translated) return undefined;

  const sizePt = opts.sizePt ?? 9;
  const bold = opts.bold ?? true;
  const color = opts.color ?? "#505050";
  const cacheKey = `${lang}|${sizePt}|${bold}|${color}|${opts.maxWidthMm ?? "auto"}|${translated}`;
  const cached = cache.get(cacheKey);
  if (cached) return cached;

  const family = await ensureFontLoaded(lang);
  const fontPx = sizePt * PX_PER_PT;
  const fontSpec = `${bold ? "700" : "400"} ${fontPx}px "${family}"`;

  const measureCtx = document.createElement("canvas").getContext("2d")!;
  measureCtx.font = fontSpec;

  const mmPerPx = PT_TO_MM / PX_PER_PT;
  const maxWidthPx = opts.maxWidthMm != null ? opts.maxWidthMm / mmPerPx : Infinity;
  const fullWidth = measureCtx.measureText(translated).width;
  const lines = fullWidth <= maxWidthPx ? [translated] : wrapToWidth(measureCtx, translated, maxWidthPx);

  const lineMetrics = lines.map((l) => measureCtx.measureText(l));
  const ascent = Math.max(...lineMetrics.map((m) => m.actualBoundingBoxAscent || fontPx * 0.85));
  const descent = Math.max(...lineMetrics.map((m) => m.actualBoundingBoxDescent || fontPx * 0.3));
  const lineHeight = ascent + descent;
  const lineGapPx = fontPx * 0.15;
  const maxLineWidth = Math.max(1, ...lineMetrics.map((m) => m.width));
  const padding = fontPx * 0.1;

  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(maxLineWidth + padding * 2);
  canvas.height = Math.ceil(lines.length * lineHeight + (lines.length - 1) * lineGapPx + padding * 2);
  const ctx = canvas.getContext("2d")!;
  ctx.font = fontSpec;
  ctx.fillStyle = color;
  ctx.textBaseline = "alphabetic";
  lines.forEach((line, i) => {
    ctx.fillText(line, padding, padding + ascent + i * (lineHeight + lineGapPx));
  });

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
  const result = new Map<string, LabelImage>();
  unique.forEach((t, i) => {
    const img = images[i];
    if (img) result.set(t, img);
  });
  return result;
};

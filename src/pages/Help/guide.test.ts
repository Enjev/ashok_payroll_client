import fs from "fs";
import path from "path";
import { extractHeadings, slugify } from "../../components/help/markdownUtils";

const docsDir = path.join(__dirname, "..", "..", "..", "public", "docs");
const manifest: { slug: string; title: string; summary: string; file: string }[] =
  JSON.parse(fs.readFileSync(path.join(docsDir, "manifest.json"), "utf8"));

const routeSource = fs.readFileSync(path.join(__dirname, "..", "..", "route", "app.route.tsx"), "utf8");
const routes = new Set(Array.from(routeSource.matchAll(/path:\s*"([^"]+)"/g)).map((m) => m[1]));
const slugs = new Set(manifest.map((t) => t.slug));

describe("in-app guide", () => {
  it("lists only files that exist, once each", () => {
    expect(new Set(slugs).size).toBe(manifest.length);
    const missing = manifest.filter((t) => !fs.existsSync(path.join(docsDir, t.file))).map((t) => t.file);
    expect(missing).toEqual([]);
  });

  it("has a manifest entry for every guide file", () => {
    const files = fs.readdirSync(docsDir).filter((f) => f.endsWith(".md"));
    const listed = new Set(manifest.map((t) => t.file));
    expect(files.filter((f) => !listed.has(f))).toEqual([]);
  });

  it("only links to pages and topics that exist", () => {
    const dead: string[] = [];
    manifest.forEach((t) => {
      const text = fs.readFileSync(path.join(docsDir, t.file), "utf8");
      Array.from(text.matchAll(/\]\((\/[^)]*)\)/g)).forEach((m) => {
        const target = m[1].replace(/^\//, "");
        const ok = target.startsWith("help/") ? slugs.has(target.slice(5)) : routes.has(target);
        if (!ok) dead.push(`${t.file}: ${m[1]}`);
      });
    });
    expect(dead).toEqual([]);
  });

  it("builds an outline from headings", () => {
    const outline = extractHeadings("# Title\n\n## First part\ntext\n### Detail\n");
    expect(outline).toEqual([
      { level: 2, text: "First part", id: "first-part" },
      { level: 3, text: "Detail", id: "detail" },
    ]);
    expect(slugify("Clear & revert (recommended)")).toBe("clear-revert-recommended");
  });
});

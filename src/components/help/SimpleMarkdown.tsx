import React from "react";
import { Link } from "react-router-dom";
import { Alert, Typography } from "antd";
import { slugify } from "./markdownUtils";

const { Title, Paragraph, Text } = Typography;

/**
 * A small markdown renderer for the in-app guide. It builds React elements directly (nothing is ever
 * injected as raw HTML), so a guide file cannot run script.
 *
 * Supported: # ## ### headings, paragraphs, - / 1. lists, > notes, | tables |, ``` code ```, --- rules,
 * and inline **bold**, *italic*, `code` and [links](/page). A link starting with "/" opens inside the app.
 */

const INLINE = /(\*\*[^*]+\*\*|\*[^*\s][^*]*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g;

export const renderInline = (text: string, keyPrefix = "i"): React.ReactNode[] =>
  text.split(INLINE).filter((p) => p !== "").map((part, i) => {
    const key = `${keyPrefix}-${i}`;
    if (part.startsWith("**") && part.endsWith("**")) return <strong key={key}>{part.slice(2, -2)}</strong>;
    if (part.startsWith("`") && part.endsWith("`")) return <Text code key={key}>{part.slice(1, -1)}</Text>;
    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) return <em key={key}>{part.slice(1, -1)}</em>;
    const link = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (link) {
      const [, label, href] = link;
      if (href.startsWith("/")) return <Link key={key} to={href}>{label}</Link>;
      if (/^https?:\/\//.test(href)) return <a key={key} href={href} target="_blank" rel="noreferrer">{label}</a>;
      return <span key={key}>{label}</span>;
    }
    return <React.Fragment key={key}>{part}</React.Fragment>;
  });

const splitRow = (line: string) =>
  line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());

export { extractHeadings, slugify } from "./markdownUtils";
export type { Heading } from "./markdownUtils";

const SimpleMarkdown: React.FC<{ source: string }> = ({ source }) => {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const out: React.ReactNode[] = [];
  let i = 0;
  let k = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (line.trim() === "") { i++; continue; }

    if (line.startsWith("```")) {
      const code: string[] = [];
      i++;
      while (i < lines.length && !lines[i].startsWith("```")) { code.push(lines[i]); i++; }
      i++;
      out.push(
        <pre key={k++} style={{ background: "#f5f5f5", padding: 12, borderRadius: 6, overflowX: "auto", fontSize: 13 }}>
          {code.join("\n")}
        </pre>,
      );
      continue;
    }

    const h = line.match(/^(#{1,3})\s+(.*)$/);
    if (h) {
      const level = h[1].length as 1 | 2 | 3;
      out.push(
        <Title key={k++} level={(level + 1) as 2 | 3 | 4} id={slugify(h[2])} style={{ marginTop: level === 1 ? 0 : 24 }}>
          {renderInline(h[2], `h${k}`)}
        </Title>,
      );
      i++;
      continue;
    }

    if (/^---+\s*$/.test(line)) { out.push(<hr key={k++} style={{ border: 0, borderTop: "1px solid #eee", margin: "20px 0" }} />); i++; continue; }

    if (line.startsWith(">")) {
      const quote: string[] = [];
      while (i < lines.length && lines[i].startsWith(">")) { quote.push(lines[i].replace(/^>\s?/, "")); i++; }
      out.push(<Alert key={k++} type="info" showIcon style={{ margin: "12px 0" }} message={renderInline(quote.join(" "), `q${k}`)} />);
      continue;
    }

    if (line.trim().startsWith("|") && i + 1 < lines.length && /^\s*\|?\s*:?-{2,}/.test(lines[i + 1])) {
      const head = splitRow(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) { rows.push(splitRow(lines[i])); i++; }
      out.push(
        <div key={k++} style={{ overflowX: "auto", margin: "12px 0" }}>
          <table style={{ borderCollapse: "collapse", width: "100%", fontSize: 14 }}>
            <thead>
              <tr>{head.map((c, ci) => (
                <th key={ci} style={{ textAlign: "left", padding: "8px 10px", background: "#fafafa", border: "1px solid #eee" }}>{renderInline(c, `th${ci}`)}</th>
              ))}</tr>
            </thead>
            <tbody>
              {rows.map((r, ri) => (
                <tr key={ri}>{r.map((c, ci) => (
                  <td key={ci} style={{ padding: "8px 10px", border: "1px solid #eee", verticalAlign: "top" }}>{renderInline(c, `td${ri}-${ci}`)}</td>
                ))}</tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }

    const listMatch = line.match(/^(\s*)([-*]|\d+\.)\s+(.*)$/);
    if (listMatch) {
      const ordered = /\d+\./.test(listMatch[2]);
      const items: string[] = [];
      while (i < lines.length) {
        const m = lines[i].match(/^(\s*)([-*]|\d+\.)\s+(.*)$/);
        if (m) { items.push(m[3]); i++; }
        else if (/^\s{2,}\S/.test(lines[i]) && items.length) { items[items.length - 1] += " " + lines[i].trim(); i++; }
        else break;
      }
      const children = items.map((t, ii) => <li key={ii} style={{ marginBottom: 4 }}>{renderInline(t, `li${k}-${ii}`)}</li>);
      out.push(ordered
        ? <ol key={k++} style={{ paddingLeft: 22, margin: "8px 0" }}>{children}</ol>
        : <ul key={k++} style={{ paddingLeft: 22, margin: "8px 0" }}>{children}</ul>);
      continue;
    }

    const para: string[] = [];
    while (i < lines.length && lines[i].trim() !== "" && !/^(#{1,3}\s|>|```|---+\s*$|\s*([-*]|\d+\.)\s)/.test(lines[i])
           && !lines[i].trim().startsWith("|")) {
      para.push(lines[i].trim()); i++;
    }
    if (para.length === 0) { i++; continue; }
    out.push(<Paragraph key={k++}>{renderInline(para.join(" "), `p${k}`)}</Paragraph>);
  }

  return <div>{out}</div>;
};

export default SimpleMarkdown;

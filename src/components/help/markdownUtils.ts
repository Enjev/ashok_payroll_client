export const slugify = (text: string) =>
  text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

export interface Heading { level: number; text: string; id: string }

export const extractHeadings = (source: string): Heading[] =>
  source.split("\n").map((l) => l.match(/^(#{2,3})\s+(.*)$/)).filter((m): m is RegExpMatchArray => !!m)
    .map((m) => ({ level: m[1].length, text: m[2].trim(), id: slugify(m[2]) }));

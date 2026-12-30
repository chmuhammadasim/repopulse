import { promises as fs } from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { DOCS, DOC_SECTIONS, getDocMeta, type DocMeta } from "@/lib/docs-meta";

export { DOCS, DOC_SECTIONS, getDocMeta };
export type { DocMeta };

const DOCS_DIR = path.join(process.cwd(), "content", "docs");

export async function loadDoc(slug: string): Promise<{ meta: DocMeta; content: string } | null> {
  const meta = getDocMeta(slug);
  if (!meta) return null;
  try {
    const raw = await fs.readFile(path.join(DOCS_DIR, `${slug}.mdx`), "utf8");
    const { content } = matter(raw);
    return { meta, content };
  } catch {
    return null;
  }
}

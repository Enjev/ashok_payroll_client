/**
 * Load every page of a paged master endpoint (API caps one page at 200 rows) and return a
 * response in the SAME shape as a single page ({status, data:{content, totalElements...}}), so
 * existing callers keep working. Use for lookup tables that screens need in full (id -> label
 * maps, client-side filtering). For user-facing dropdowns prefer components/PagedSelect.
 */
export const API_PAGE_SIZE = 200;

export async function fetchAllPages(
  fetchPage: (page: number, size: number) => Promise<any>,
  size: number = API_PAGE_SIZE,
  maxPages: number = 50
): Promise<any> {
  const pick = (res: any) => (res?.data && !Array.isArray(res.data) ? res.data : res) || {};
  const first = await fetchPage(0, size);
  const firstBody = pick(first);
  const all: any[] = [...(firstBody.content || [])];
  const total: number = firstBody.totalElements ?? all.length;
  let page = 1;
  while (all.length < total && page < maxPages) {
    const body = pick(await fetchPage(page, size));
    const rows: any[] = body.content || [];
    if (rows.length === 0) break;
    all.push(...rows);
    page += 1;
  }
  const merged = { ...firstBody, content: all, totalElements: Math.max(total, all.length), totalPages: 1 };
  return first?.data && !Array.isArray(first.data) ? { ...first, data: merged } : merged;
}

import { fetchAllPages } from './fetchAllPages';

describe('fetchAllPages', () => {
  const rows = Array.from({ length: 450 }, (_, i) => ({ id: i }));
  const makeFetch = () =>
    jest.fn(async (page: number, size: number) => ({
      status: true,
      data: { content: rows.slice(page * size, page * size + size), totalElements: rows.length },
    }));

  it('collects all pages in the single-page response shape', async () => {
    const fetchPage = makeFetch();
    const res = await fetchAllPages(fetchPage, 200);
    expect(res.status).toBe(true);
    expect(res.data.content).toHaveLength(450);
    expect(fetchPage).toHaveBeenCalledTimes(3);
  });
});

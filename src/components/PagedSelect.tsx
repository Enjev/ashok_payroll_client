/**
 * PagedSelect - antd Select with server-side search, paging and value hydration.
 *
 * Use it for any dropdown whose master can have more than ~200 rows, or whose saved value may
 * not be in the first page (edit forms must always show the saved label).
 *
 *   <Form.Item name="workGradeId" label="Work grade">
 *     <PagedSelect
 *       fetchPage={async (search, page, size) => {
 *         const r = await superAdmin.searchWorkGrade(search, page, size);
 *         return { items: r?.data?.content ?? [], total: r?.data?.totalElements ?? 0 };
 *       }}
 *       mapOption={(g) => ({ value: g.workGradeId, label: g.grade })}
 *       fetchById={async (id) => (await superAdmin.getWorkGradeById(id))?.data}
 *     />
 *   </Form.Item>
 *
 * - fetchPage(search, page, size): page is 0-based; returns the page items and the total count.
 * - mapOption(item): maps one item to { value, label }.
 * - fetchById(id): used to hydrate the CURRENT value(s) that are not in the loaded pages.
 * - Pages of `pageSize` (default 50) load on open, on scroll to the bottom, or via the
 *   "Load more" footer button. Options are de-duplicated by value. Search is debounced.
 * - Works as a Form.Item child (value/onChange) in single or mode="multiple".
 * Extra props are passed to antd Select.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button, Select, Spin } from 'antd';
import type { SelectProps } from 'antd';

export interface PagedResult<T> {
  items: T[];
  total: number;
}

export interface PagedSelectOption {
  value: string | number;
  label: React.ReactNode;
}

export interface PagedSelectProps<T = any>
  extends Omit<SelectProps<any>, 'options' | 'filterOption' | 'onSearch' | 'showSearch' | 'loading'> {
  fetchPage: (search: string, page: number, size: number) => Promise<PagedResult<T>>;
  mapOption: (item: T) => PagedSelectOption;
  fetchById?: (id: any) => Promise<T | null | undefined>;
  pageSize?: number;
  debounceMs?: number;
}

const toArray = (v: any): any[] =>
  v === undefined || v === null || v === '' ? [] : Array.isArray(v) ? v : [v];

function PagedSelect<T = any>({
  fetchPage,
  mapOption,
  fetchById,
  pageSize = 50,
  debounceMs = 300,
  value,
  onOpenChange,
  ...rest
}: PagedSelectProps<T>) {
  const [options, setOptions] = useState<PagedSelectOption[]>([]);
  const [hydrated, setHydrated] = useState<Record<string, PagedSelectOption>>({});
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [opened, setOpened] = useState(false);

  const pageRef = useRef(0); // last loaded page
  const loadingRef = useRef(false);
  const requestRef = useRef(0); // guards against stale responses
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hydratingRef = useRef<Set<string>>(new Set());

  // keep latest callbacks without retriggering effects
  const fetchPageRef = useRef(fetchPage);
  const mapOptionRef = useRef(mapOption);
  const fetchByIdRef = useRef(fetchById);
  fetchPageRef.current = fetchPage;
  mapOptionRef.current = mapOption;
  fetchByIdRef.current = fetchById;

  const hasMore = options.length < total;

  const load = useCallback(
    async (term: string, page: number) => {
      const reqId = ++requestRef.current;
      loadingRef.current = true;
      setLoading(true);
      try {
        const res = await fetchPageRef.current(term, page, pageSize);
        if (reqId !== requestRef.current) return;
        const mapped = (res.items || []).map((it) => mapOptionRef.current(it));
        pageRef.current = page;
        setTotal(res.total ?? 0);
        setOptions((prev) => {
          const base = page === 0 ? [] : prev;
          const seen = new Set(base.map((o) => String(o.value)));
          const merged = [...base];
          for (const o of mapped) {
            const k = String(o.value);
            if (!seen.has(k)) {
              seen.add(k);
              merged.push(o);
            }
          }
          return merged;
        });
      } catch {
        // keep what is loaded; the user can retry with Load more
      } finally {
        if (reqId === requestRef.current) {
          loadingRef.current = false;
          setLoading(false);
        }
      }
    },
    [pageSize]
  );

  const loadNext = useCallback(() => {
    if (loadingRef.current || options.length >= total) return;
    void load(search, pageRef.current + 1);
  }, [load, options.length, total, search]);

  // first page: on first open and whenever the (debounced) search term changes while open
  useEffect(() => {
    if (!opened) return;
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => void load(search, 0), search ? debounceMs : 0);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [opened, search, debounceMs, load]);

  // hydrate selected values that are not in the loaded pages
  const valueKey = JSON.stringify(toArray(value));
  useEffect(() => {
    const getById = fetchByIdRef.current;
    if (!getById) return;
    const known = new Set(options.map((o) => String(o.value)));
    toArray(value).forEach((id) => {
      const k = String(id);
      if (known.has(k) || hydrated[k] || hydratingRef.current.has(k)) return;
      hydratingRef.current.add(k);
      getById(id)
        .then((item) => {
          if (item) {
            const opt = mapOptionRef.current(item);
            setHydrated((h) => ({ ...h, [k]: opt }));
          }
        })
        .catch(() => undefined)
        .finally(() => hydratingRef.current.delete(k));
    });
  }, [valueKey, options]);

  const merged = useMemo(() => {
    const seen = new Set(options.map((o) => String(o.value)));
    const extra = toArray(value)
      .map((v) => hydrated[String(v)])
      .filter((o): o is PagedSelectOption => !!o && !seen.has(String(o.value)));
    return [...options, ...extra];
  }, [options, hydrated, value]);

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const t = e.currentTarget;
    if (t.scrollTop + t.clientHeight >= t.scrollHeight - 24) loadNext();
  };

  return (
    <Select
      {...rest}
      value={value}
      showSearch
      filterOption={false}
      options={merged}
      loading={loading}
      searchValue={search}
      onSearch={(v) => setSearch(v)}
      onOpenChange={(open) => {
        setOpened(open);
        if (!open && search) setSearch('');
        onOpenChange?.(open);
      }}
      onPopupScroll={handleScroll}
      popupRender={(menu) => (
        <>
          {menu}
          {(hasMore || loading) && (
            <div
              style={{ padding: '4px 8px', textAlign: 'center', borderTop: '1px solid #f0f0f0' }}
              onMouseDown={(e) => e.preventDefault()}
            >
              {loading ? (
                <Spin size="small" data-testid="paged-select-loading" />
              ) : (
                <Button type="link" size="small" onClick={loadNext}>
                  Load more
                </Button>
              )}
            </div>
          )}
        </>
      )}
    />
  );
}

export default PagedSelect;

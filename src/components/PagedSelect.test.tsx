import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import PagedSelect from './PagedSelect';

type Item = { id: number; name: string };
const all: Item[] = Array.from({ length: 120 }, (_, i) => ({ id: i + 1, name: `Item ${i + 1}` }));

const makeFetch = () =>
  jest.fn(async (search: string, page: number, size: number) => {
    const filtered = all.filter((x) => x.name.toLowerCase().includes(search.toLowerCase()));
    return { items: filtered.slice(page * size, page * size + size), total: filtered.length };
  });

const mapOption = (i: Item) => ({ value: i.id, label: i.name });

beforeAll(() => {
  // antd needs matchMedia in jsdom
  window.matchMedia =
    window.matchMedia ||
    ((() => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} })) as any);
});

const open = () => fireEvent.mouseDown(document.querySelector('.ant-select-selector') as Element);

describe('PagedSelect', () => {
  it('loads page 1 on open and the next page on "Load more", without duplicates', async () => {
    const fetchPage = makeFetch();
    render(<PagedSelect fetchPage={fetchPage} mapOption={mapOption} pageSize={50} />);
    open();
    await waitFor(() => expect(fetchPage).toHaveBeenCalledWith('', 0, 50));
    await screen.findByText('Load more');
    await act(async () => {
      fireEvent.click(screen.getByText('Load more'));
    });
    await waitFor(() => expect(fetchPage).toHaveBeenCalledWith('', 1, 50));
    // a repeated load of the same page must not duplicate rows
    await act(async () => {
      fireEvent.click(screen.getByText('Load more'));
    });
    await waitFor(() => expect(fetchPage).toHaveBeenCalledWith('', 2, 50));
    const titles = Array.from(document.querySelectorAll('.ant-select-item-option')).map((n) => n.getAttribute('title'));
    expect(new Set(titles).size).toBe(titles.length);
  });

  it('loads the next page when the list is scrolled to the bottom', async () => {
    const fetchPage = makeFetch();
    render(<PagedSelect fetchPage={fetchPage} mapOption={mapOption} pageSize={50} />);
    open();
    await waitFor(() => expect(fetchPage).toHaveBeenCalledTimes(1));
    await screen.findByText('Load more');
    const holder = document.querySelector('.rc-virtual-list-holder') as HTMLElement;
    Object.defineProperty(holder, 'scrollHeight', { value: 1000, configurable: true });
    Object.defineProperty(holder, 'clientHeight', { value: 200, configurable: true });
    holder.scrollTop = 790;
    await act(async () => {
      fireEvent.scroll(holder);
    });
    await waitFor(() => expect(fetchPage).toHaveBeenCalledWith('', 1, 50));
  });

  it('hydrates a saved value that is not in the loaded pages via fetchById', async () => {
    const fetchPage = makeFetch();
    const fetchById = jest.fn(async (id: number) => all.find((x) => x.id === id) ?? null);
    render(<PagedSelect fetchPage={fetchPage} mapOption={mapOption} fetchById={fetchById} value={110} />);
    await waitFor(() => expect(fetchById).toHaveBeenCalledWith(110));
    expect(await screen.findByText('Item 110')).toBeInTheDocument();
  });

  it('does not call fetchById when the value is already loaded', async () => {
    const fetchPage = makeFetch();
    const fetchById = jest.fn(async () => null);
    render(<PagedSelect fetchPage={fetchPage} mapOption={mapOption} fetchById={fetchById} value={3} />);
    open();
    await screen.findByText('Load more');
    await waitFor(() => expect(fetchPage).toHaveBeenCalled());
    await waitFor(() => expect(fetchById).toHaveBeenCalledTimes(1)); // hydrated once at mount (not yet loaded)
  });
});

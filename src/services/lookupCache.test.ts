import { cachedLookup, clearLookupCache } from "./lookupCache";

describe("cachedLookup", () => {
  beforeEach(() => {
    clearLookupCache();
    jest.useRealTimers();
  });

  it("loads once for repeated and concurrent calls with the same key", async () => {
    const load = jest.fn().mockResolvedValue({ data: [{ id: 1 }] });
    await Promise.all([cachedLookup("k", load), cachedLookup("k", load)]);
    await cachedLookup("k", load);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("keeps different keys apart", async () => {
    const a = jest.fn().mockResolvedValue("a");
    const b = jest.fn().mockResolvedValue("b");
    expect(await cachedLookup("DIV", a)).toBe("a");
    expect(await cachedLookup("DEPT", b)).toBe("b");
  });

  it("hands each caller its own copy, so one screen's mutation does not leak into the next", async () => {
    const load = jest.fn().mockResolvedValue({ data: [{ id: 1 }] });
    const first = await cachedLookup<any>("k", load);
    first.data.push({ id: 99 });
    const second = await cachedLookup<any>("k", load);
    expect(second.data).toEqual([{ id: 1 }]);
  });

  it("does not cache a failure", async () => {
    const load = jest.fn().mockRejectedValueOnce("boom").mockResolvedValueOnce("ok");
    await expect(cachedLookup("k", load)).rejects.toBe("boom");
    expect(await cachedLookup("k", load)).toBe("ok");
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("reloads after the TTL and after clearLookupCache", async () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date("2026-10-08T10:00:00Z"));
    const load = jest.fn().mockResolvedValue("v");
    await cachedLookup("k", load);

    jest.setSystemTime(new Date("2026-10-08T10:04:59Z"));
    await cachedLookup("k", load);
    expect(load).toHaveBeenCalledTimes(1);

    jest.setSystemTime(new Date("2026-10-08T10:05:01Z"));
    await cachedLookup("k", load);
    expect(load).toHaveBeenCalledTimes(2);

    clearLookupCache();
    await cachedLookup("k", load);
    expect(load).toHaveBeenCalledTimes(3);
  });
});

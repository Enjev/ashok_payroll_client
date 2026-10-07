/**
 * Short-lived, in-memory cache for master-data lookups (branches, salary categories, common
 * lookups such as DIV / DEPT / DESG / GENDER).
 *
 * About ten screens load the same seven filter lists on mount, so moving between them refetched
 * identical data every time. These lists change rarely and are the same for every user, so a
 * few minutes of reuse is safe.
 *
 * - The in-flight promise is cached, not just the result, so two components asking at once share
 *   one request.
 * - A failed request is evicted immediately, so an error is never served from the cache.
 * - Every hit returns a fresh copy: callers are free to sort, push an "All" option onto, or
 *   otherwise mutate what they get without corrupting the next screen's list.
 * - api.client clears the cache after any successful write under `master/`, and logout clears it,
 *   so an edit made in the masters screens shows up on the next load rather than after the TTL.
 */
const TTL_MS = 5 * 60 * 1000;

type Entry = { expiresAt: number; promise: Promise<any> };

const entries = new Map<string, Entry>();

const copy = <T>(value: T): T =>
  value === undefined || value === null ? value : JSON.parse(JSON.stringify(value));

export const cachedLookup = async <T>(key: string, load: () => Promise<T>): Promise<T> => {
  const now = Date.now();
  let entry = entries.get(key);
  if (!entry || entry.expiresAt <= now) {
    const promise = load();
    entry = { expiresAt: now + TTL_MS, promise };
    entries.set(key, entry);
    promise.catch(() => {
      if (entries.get(key)?.promise === promise) entries.delete(key);
    });
  }
  return copy(await entry.promise);
};

export const clearLookupCache = () => {
  entries.clear();
};

/**
 * Money for display: Indian digit grouping and always two decimals (e.g. 1,23,456.50).
 * Empty or non-numeric input gives the fallback instead of "NaN".
 */
export const formatMoney = (value: unknown, fallback = "-"): string => {
  if (value === null || value === undefined || value === "") return fallback;
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

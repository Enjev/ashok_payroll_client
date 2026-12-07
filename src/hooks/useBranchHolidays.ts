import { useCallback, useRef, useState } from "react";
import dayjs from "dayjs";
import { leaveService } from "../services/api.services";

/**
 * Looks up the holiday calendar per branch and year (cached), so screens can offer the
 * "Holiday" and "Holiday Worked" statuses only on dates that are on the holiday calendar.
 */
export const useBranchHolidays = () => {
  const [cache, setCache] = useState<Record<string, Set<string>>>({});
  const requested = useRef<Set<string>>(new Set());

  const keyOf = (branchId: number, year: number) => `${branchId}-${year}`;

  const ensure = useCallback(async (branchId?: number | null, date?: string | null) => {
    if (!branchId || !date) return;
    const year = dayjs(date).year();
    const key = keyOf(branchId, year);
    if (requested.current.has(key)) return;
    requested.current.add(key);
    try {
      const resp = await leaveService.getHolidaysByBranchAndYear(branchId, year);
      const rows: any[] = Array.isArray(resp?.data) ? resp.data : Array.isArray(resp) ? resp : [];
      const dates = new Set(
        rows.filter((h) => h.isActive !== false).map((h) => String(h.holidayDate).slice(0, 10))
      );
      setCache((c) => ({ ...c, [key]: dates }));
    } catch {
      requested.current.delete(key); // allow a retry next time
    }
  }, []);

  const isHoliday = (branchId?: number | null, date?: string | null) => {
    if (!branchId || !date) return false;
    return cache[keyOf(branchId, dayjs(date).year())]?.has(String(date).slice(0, 10)) ?? false;
  };

  return { ensure, isHoliday };
};

export const HOLIDAY_STATUSES = ["HOLIDAY", "HOLIDAY_WORKED"];

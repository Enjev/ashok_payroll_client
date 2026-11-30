import { useEffect, useState } from "react";
import { payrollProcessService, ProcessConfig } from "../services/payrollProcess.service";

let cached: ProcessConfig | null = null;
let inflight: Promise<ProcessConfig | null> | null = null;

const load = (): Promise<ProcessConfig | null> => {
  if (cached) return Promise.resolve(cached);
  if (!inflight) {
    inflight = payrollProcessService
      .getConfig()
      .then((r) => (cached = r.data))
      .catch(() => null)
      .finally(() => { inflight = null; });
  }
  return inflight;
};

/**
 * Server-side switches for the guided payroll process (which months it governs, whether the old
 * stand-alone pages are shown in the menu). Null until loaded, or if the call fails.
 */
export const usePayrollProcessConfig = (): ProcessConfig | null => {
  const [config, setConfig] = useState<ProcessConfig | null>(cached);
  useEffect(() => {
    let alive = true;
    load().then((c) => { if (alive && c) setConfig(c); });
    return () => { alive = false; };
  }, []);
  return config;
};

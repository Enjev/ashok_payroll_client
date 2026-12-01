import { useCallback, useEffect, useRef } from "react";
import type { FormInstance } from "antd";

export interface AutoSelectField {
  /** The Form.Item name. */
  name: string;
  /** What the dropdown currently offers. */
  options: { value: any }[];
  /** A multi-select: the value is a list, so the single choice is set as [choice]. */
  multiple?: boolean;
}

/**
 * Picks the only choice for a dropdown, so nobody has to select something that has no alternative.
 *
 * Costs nothing extra: it uses the options the page already has (no request) and only does work when
 * the offered options change. It never overrides a value the person already chose, and it does not
 * fight them if they clear a field afterwards. Dependent dropdowns cascade on their own, because a
 * newly chosen value changes the next dropdown's options. Call the returned function after a Reset.
 */
export function useAutoSelectSingle(form: FormInstance, fields: AutoSelectField[], enabled = true): () => void {
  const ref = useRef(fields);
  ref.current = fields;

  const apply = useCallback(() => {
    ref.current.forEach((f) => {
      if (f.options.length !== 1) return;
      const current = form.getFieldValue(f.name);
      const empty = current == null || (Array.isArray(current) && current.length === 0);
      if (empty) form.setFieldValue(f.name, f.multiple ? [f.options[0].value] : f.options[0].value);
    });
  }, [form]);

  const signature = fields.map((f) => `${f.name}:${f.options.length === 1 ? String(f.options[0].value) : f.options.length}`).join("|");
  // `enabled` lets a form that is not mounted yet (for example inside a closed modal) wait its turn.
  useEffect(() => { if (enabled) apply(); }, [signature, apply, enabled]);

  return apply;
}

export interface AutoSelectStateField {
  value: any;
  options: { value: any }[];
  set: (v: any) => void;
}

/** The same rule for pages that keep each filter in its own state instead of an antd Form. */
export function useAutoSelectSingleState(fields: AutoSelectStateField[]): void {
  const ref = useRef(fields);
  ref.current = fields;
  const signature = fields.map((f) => (f.options.length === 1 ? String(f.options[0].value) : String(f.options.length))
    + (f.value == null ? "-" : "+")).join("|");
  useEffect(() => {
    ref.current.forEach((f) => {
      if (f.options.length === 1 && f.value == null) f.set(f.options[0].value);
    });
  }, [signature]);
}

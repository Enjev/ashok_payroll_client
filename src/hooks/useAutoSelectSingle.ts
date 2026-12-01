import { useCallback, useEffect, useRef } from "react";
import type { FormInstance } from "antd";

export interface AutoSelectField {
  /** The Form.Item name. */
  name: string;
  /** What the dropdown currently offers. */
  options: { value: any }[];
}

/**
 * Picks the only choice for a dropdown, so nobody has to select something that has no alternative.
 *
 * Costs nothing extra: it uses the options the page already has (no request) and only does work when
 * the offered options change. It never overrides a value the person already chose, and it does not
 * fight them if they clear a field afterwards. Dependent dropdowns cascade on their own, because a
 * newly chosen value changes the next dropdown's options. Call the returned function after a Reset.
 */
export function useAutoSelectSingle(form: FormInstance, fields: AutoSelectField[]): () => void {
  const ref = useRef(fields);
  ref.current = fields;

  const apply = useCallback(() => {
    ref.current.forEach((f) => {
      if (f.options.length === 1 && form.getFieldValue(f.name) == null) {
        form.setFieldValue(f.name, f.options[0].value);
      }
    });
  }, [form]);

  const signature = fields.map((f) => `${f.name}:${f.options.length === 1 ? String(f.options[0].value) : f.options.length}`).join("|");
  useEffect(() => { apply(); }, [signature, apply]);

  return apply;
}

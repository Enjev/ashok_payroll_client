import React from 'react';
import { InputNumber, Select, Space } from 'antd';

export type RangeOperator = 'lte' | 'gte' | 'between';

export interface RangeValue {
  operator: RangeOperator;
  from?: number | null;
  to?: number | null;
}

const has = (v?: number | null): v is number => v !== null && v !== undefined;

/** Inclusive limits for the server; both undefined when nothing was entered. */
export const rangeLimits = (value?: RangeValue): { min?: number; max?: number } => {
  if (!value || !has(value.from)) return {};
  switch (value.operator) {
    case 'gte': return { min: value.from };
    case 'between': return has(value.to) ? { min: value.from, max: value.to } : {};
    default: return { max: value.from };
  }
};

/** What is wrong with the entry, or null. An empty filter is fine: it simply does not apply. */
export const rangeError = (label: string, value?: RangeValue): string | null => {
  if (value?.operator !== 'between' || (!has(value.from) && !has(value.to))) return null;
  if (!has(value.from) || !has(value.to)) return `${label}: enter both values for Between.`;
  return value.from > value.to ? `${label}: the first value cannot be more than the second.` : null;
};

const OPERATORS = [
  { value: 'lte', label: '≤ At most' },
  { value: 'gte', label: '≥ At least' },
  { value: 'between', label: 'Between' },
];

/** A condition (at most, at least, between) with its value; works as a Form.Item control. */
const RangeFilter: React.FC<{
  id?: string;
  value?: RangeValue;
  onChange?: (v: RangeValue) => void;
  step?: number;
  onPressEnter?: () => void;
}> = ({ id, value, onChange, step = 1, onPressEnter }) => {
  const current: RangeValue = value ?? { operator: 'lte' };
  const set = (patch: Partial<RangeValue>) => onChange?.({ ...current, ...patch });
  const between = current.operator === 'between';
  return (
    <Space.Compact style={{ width: '100%' }}>
      <Select
        aria-label="Condition"
        options={OPERATORS}
        value={current.operator}
        popupMatchSelectWidth={false}
        style={{ width: 115, flex: 'none' }}
        onChange={(operator) => set({ operator, to: undefined })}
      />
      <InputNumber id={id} min={0} step={step} placeholder={between ? 'From' : 'Value'} style={{ width: '100%' }}
        value={current.from} onChange={(from) => set({ from })} onPressEnter={onPressEnter} />
      {between && (
        <InputNumber aria-label="To" min={0} step={step} placeholder="To" style={{ width: '100%' }}
          value={current.to} onChange={(to) => set({ to })} onPressEnter={onPressEnter} />
      )}
    </Space.Compact>
  );
};

export default RangeFilter;

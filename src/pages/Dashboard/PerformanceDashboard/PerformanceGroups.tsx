import React from "react";
import { Collapse, Flex, Tag } from "antd";

/** Totals the API computes for a group, and for the whole report. */
export interface ApiStats {
  total: number;
  better: number;
  good: number;
  bad: number;
  highCapacity: number;
  equalCapacity: number;
  lowCapacity: number;
  avgEfficiency: number | null;
}

/** One node of the report tree. The innermost groups carry the employee rows; the others carry children. */
export interface ApiGroup<T, S = ApiStats> {
  key: string;
  level: "DIVISION" | "DEPARTMENT" | "SHIFT" | "GRADE" | "MACHINE" | "CATEGORY" | "EMPLOYEE";
  label: string;
  stats: S;
  children?: ApiGroup<T, S>[] | null;
  rows?: T[] | null;
}

export interface GroupedResult<T, S = ApiStats> {
  summary: S;
  groups: ApiGroup<T, S>[];
}

export const EMPTY_STATS: ApiStats = {
  total: 0, better: 0, good: 0, bad: 0, highCapacity: 0, equalCapacity: 0, lowCapacity: 0, avgEfficiency: null,
};

export const EMPTY_RESULT = <T,>(): GroupedResult<T> => ({ summary: EMPTY_STATS, groups: [] });

const LEVEL_TITLE: Record<ApiGroup<unknown>["level"], string> = {
  DIVISION: "Division",
  DEPARTMENT: "Department",
  SHIFT: "Shift",
  GRADE: "Grade",
  MACHINE: "Machine",
  CATEGORY: "Salary Category",
  EMPLOYEE: "Employee",
};

export const levelTitle = (level: ApiGroup<unknown>["level"]) => LEVEL_TITLE[level] || level;

/** The employee rows of every group, in the order the API sent them. */
export const flattenRows = <T, S = ApiStats>(groups: ApiGroup<T, S>[]): T[] => {
  const out: T[] = [];
  const walk = (nodes: ApiGroup<T, S>[]) =>
    nodes.forEach((n) => {
      if (n.children && n.children.length) walk(n.children);
      else if (n.rows) out.push(...n.rows);
    });
  walk(groups);
  return out;
};

/** Keys of every group that has children, for "Expand all". */
export const collectGroupKeys = <T, S = ApiStats>(groups: ApiGroup<T, S>[]): string[] => {
  const keys: string[] = [];
  const walk = (nodes: ApiGroup<T, S>[]) =>
    nodes.forEach((n) => {
      keys.push(n.key);
      if (n.children) walk(n.children);
    });
  walk(groups);
  return keys;
};

interface GroupedViewProps<T, S> {
  groups: ApiGroup<T, S>[];
  expandedKeys: string[];
  onExpandedChange: (keys: string[]) => void;
  /** The employee table under a shift. */
  renderLeaf: (rows: T[]) => React.ReactNode;
  /** Names the High / Equal / Low counts in each header: "Load" for machines, "Teams" for tasks. */
  capacityLabel?: string;
  /** Draws a group's totals when they are not the performance ones. */
  renderStats?: (stats: S) => React.ReactNode;
}

/**
 * Nested collapsible groups. Every header carries that group's own totals, which the API computed,
 * so a division can be read without opening it.
 */
export function GroupedView<T, S = ApiStats>({ groups, expandedKeys, onExpandedChange, renderLeaf, capacityLabel = "Load", renderStats }: GroupedViewProps<T, S>) {
  const label = (node: ApiGroup<T, S>, depth: number) => {
    const s = node.stats as unknown as ApiStats;
    const top = depth === 0;
    return (
      <Flex align="center" gap={8} wrap="wrap">
        <span style={{ fontSize: 11, color: "#8c8c8c", textTransform: "uppercase", letterSpacing: 0.3 }}>{levelTitle(node.level)}</span>
        <span style={{ fontWeight: top ? 700 : 600, fontSize: top ? 15 : 14 }}>{node.label}</span>
        <Tag style={{ margin: 0 }}>
          {s.total} {s.total === 1 ? "employee" : "employees"}
        </Tag>
        {renderStats ? renderStats(node.stats) : <>
        {s.better > 0 && <Tag color="success" style={{ margin: 0 }}>Better {s.better}</Tag>}
        {s.good > 0 && <Tag color="processing" style={{ margin: 0 }}>Good {s.good}</Tag>}
        {s.bad > 0 && <Tag color="error" style={{ margin: 0 }}>Bad {s.bad}</Tag>}
        {s.avgEfficiency != null && <Tag style={{ margin: 0 }}>Avg efficiency {s.avgEfficiency}%</Tag>}
        {(s.highCapacity > 0 || s.equalCapacity > 0 || s.lowCapacity > 0) && (
          <span style={{ fontSize: 12, color: "#595959" }}>
            {capacityLabel}:{" "}
            <span style={{ color: "#389e0d" }}>High {s.highCapacity}</span> ·{" "}
            <span>Equal {s.equalCapacity}</span> ·{" "}
            <span style={{ color: "#cf1322" }}>Low {s.lowCapacity}</span>
          </span>
        )}
        </>}
      </Flex>
    );
  };

  const render = (nodes: ApiGroup<T, S>[], depth: number): React.ReactNode => {
    const levelKeys = new Set(nodes.map((n) => n.key));
    return (
      <Collapse
        size="small"
        bordered={depth === 0}
        className={`perf-group perf-group-l${depth}`}
        activeKey={expandedKeys.filter((k) => levelKeys.has(k))}
        onChange={(keys) => {
          const open = Array.isArray(keys) ? keys : [keys];
          onExpandedChange([...expandedKeys.filter((k) => !levelKeys.has(k)), ...open.map(String)]);
        }}
        items={nodes.map((node) => ({
          key: node.key,
          label: label(node, depth),
          children: node.children && node.children.length ? render(node.children, depth + 1) : renderLeaf(node.rows || []),
        }))}
      />
    );
  };

  return <>{render(groups, 0)}</>;
}

import React from "react";
import { Collapse, Flex, Tag } from "antd";

/** One level of the grouping hierarchy (outermost first), e.g. Division, Salary Category, Department, Shift. */
export interface GroupLevel<T> {
  title: string;
  value: (row: T) => string;
}

export interface GroupNode<T> {
  key: string;
  label: string;
  rows: T[];
  children?: GroupNode<T>[];
}

/** Rows must already be sorted by the same levels; insertion order is then the display order. */
export const buildGroupTree = <T,>(rows: T[], levels: GroupLevel<T>[], level = 0, parentKey = ""): GroupNode<T>[] => {
  if (level >= levels.length) return [];
  const buckets = new Map<string, T[]>();
  rows.forEach((r) => {
    const label = levels[level].value(r);
    if (!buckets.has(label)) buckets.set(label, []);
    buckets.get(label)!.push(r);
  });
  return Array.from(buckets.entries()).map(([label, bucket]) => {
    const key = `${parentKey}/${label}`;
    return {
      key,
      label,
      rows: bucket,
      children: level + 1 < levels.length ? buildGroupTree(bucket, levels, level + 1, key) : undefined,
    };
  });
};

/** Sorts by every level in turn, then by the tie-break. */
export const sortByLevels = <T,>(rows: T[], levels: GroupLevel<T>[], tieBreak: (a: T, b: T) => number): T[] =>
  [...rows].sort((a, b) => {
    for (const level of levels) {
      const c = level.value(a).localeCompare(level.value(b));
      if (c !== 0) return c;
    }
    return tieBreak(a, b);
  });

/** Keys of every group that has children, for "Expand all". */
export const collectGroupKeys = <T,>(tree: GroupNode<T>[]): string[] => {
  const keys: string[] = [];
  const walk = (nodes: GroupNode<T>[]) =>
    nodes.forEach((n) => {
      if (n.children) {
        keys.push(n.key);
        walk(n.children);
      }
    });
  walk(tree);
  return keys;
};

interface GroupedViewProps<T> {
  tree: GroupNode<T>[];
  levels: GroupLevel<T>[];
  expandedKeys: string[];
  onExpandedChange: (keys: string[]) => void;
  /** The employee table under the innermost group. */
  renderLeaf: (rows: T[]) => React.ReactNode;
  /** Bad / Good / Better of a row, for the counts in each header. */
  performanceOf: (row: T) => string | null | undefined;
}

/** Nested collapsible groups: each header shows the headcount and the Better / Good / Bad split. */
export function GroupedView<T>({ tree, levels, expandedKeys, onExpandedChange, renderLeaf, performanceOf }: GroupedViewProps<T>) {
  const label = (node: GroupNode<T>, level: number) => {
    const count = (band: string) => node.rows.filter((r) => performanceOf(r) === band).length;
    const better = count("Better");
    const good = count("Good");
    const bad = count("Bad");
    return (
      <Flex align="center" gap={8} wrap="wrap">
        <span style={{ fontSize: 11, color: "#8c8c8c", textTransform: "uppercase", letterSpacing: 0.3 }}>{levels[level].title}</span>
        <span style={{ fontWeight: level === 0 ? 700 : 600, fontSize: level === 0 ? 15 : 14 }}>{node.label}</span>
        <Tag style={{ margin: 0 }}>
          {node.rows.length} {node.rows.length === 1 ? "employee" : "employees"}
        </Tag>
        {better > 0 && <Tag color="success" style={{ margin: 0 }}>Better {better}</Tag>}
        {good > 0 && <Tag color="processing" style={{ margin: 0 }}>Good {good}</Tag>}
        {bad > 0 && <Tag color="error" style={{ margin: 0 }}>Bad {bad}</Tag>}
      </Flex>
    );
  };

  const render = (nodes: GroupNode<T>[], level: number): React.ReactNode => {
    const levelKeys = new Set(nodes.map((n) => n.key));
    return (
      <Collapse
        size="small"
        bordered={level === 0}
        className={`perf-group perf-group-l${level}`}
        activeKey={expandedKeys.filter((k) => levelKeys.has(k))}
        onChange={(keys) => {
          const open = Array.isArray(keys) ? keys : [keys];
          onExpandedChange([...expandedKeys.filter((k) => !levelKeys.has(k)), ...open.map(String)]);
        }}
        items={nodes.map((node) => ({
          key: node.key,
          label: label(node, level),
          children: node.children ? render(node.children, level + 1) : renderLeaf(node.rows),
        }))}
      />
    );
  };

  return <>{render(tree, 0)}</>;
}

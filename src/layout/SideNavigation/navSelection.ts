/**
 * Which menu entry belongs to the page being viewed.
 *
 * Most pages sit under their menu entry's address (/employee/view/12 is under /employee). The ones
 * listed here are reached from a different entry than their address suggests.
 */
const OWNERS: Array<[RegExp, string]> = [
  [/^\/dashboard\//, "/"],
  [/^\/(hr-overview|performance-dashboard|leave\/report|permission\/report|overtime\/report|salary\/abstract)$/, "/reports"],
  [/^\/(leave\/settings|permission\/settings|salary\/calculation-settings|attendance\/devices)$/, "/payrollsettings"],
  [/^\/attendance\/unregistered-punches$/, "/superadmin/website-settings"],
  [/^\/superadmin\//, "/superadmin/website-settings"],
  [/^\/attendance\/details\//, "/attendance/register"],
  [/^\/leave\/balances$/, "/leave/apply"],
  [/^\/worker-promotion$/, "/employee/worker-promotion"],
  [/^\/work-management$/, "/attendance/work-management"],
];

export interface NavEntry {
  key: string;
  children?: Array<{ key: string }>;
}

export interface NavSelection {
  /** Menu entry to highlight, if the user's menu has one for this page. */
  selected?: string;
  /** Section holding that entry, which should be open. */
  parent?: string;
}

export const navSelection = (pathname: string, items: NavEntry[]): NavSelection => {
  // The router ignores case and a trailing slash, so the highlight must too.
  const path = pathname.toLowerCase().replace(/(.)\/+$/, "$1");

  const entries = items.flatMap((item) =>
    item.children
      ? item.children.map((child) => ({ key: child.key, parent: item.key as string | undefined }))
      : [{ key: item.key, parent: undefined as string | undefined }]
  );
  const find = (key: string) => entries.find((e) => e.key === key);

  const owner = OWNERS.find(([pattern]) => pattern.test(path))?.[1];
  const match =
    find(path) ??
    (owner ? find(owner) : undefined) ??
    // Otherwise the closest entry above this address.
    entries
      .filter((e) => e.key !== "/" && path.startsWith(`${e.key}/`))
      .sort((a, b) => b.key.length - a.key.length)[0];

  return match ? { selected: match.key, parent: match.parent } : {};
};

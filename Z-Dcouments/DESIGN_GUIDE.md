# JTDI Payroll design guide

This is the rulebook for every screen in the JTDI Payroll web app. It applies to new pages, changes to existing pages, and code written by AI assistants. **"Must" means must:** a pull request that breaks a rule is sent back, and the rules marked 🔒 fail the PR check automatically (`npm run lint:design`).

If a rule is in your way, change this guide in the same pull request and say why. Don't work around it in code.

---

## 1. Principles

1. **One look, set in one place.** Every colour, font, radius, shadow, duration and size comes from `src/theme/tokens.ts`. Changing the look is a one-line edit there, never a search-and-replace.
2. **Calm, Apple-like surfaces.** Use neutral backgrounds (`#f5f5f7` page, white cards), hairline borders and soft shadows. The accent colour is for the one thing that matters on the screen (the primary action, the selected item), not for decoration.
3. **Data starts high.** The top of a page is one header and at most one toolbar row. The table, chart or form starts right after. Any free space carries information (counts, totals, the period), never padding or a second row of buttons.
4. **Nothing jumps.** The first frame must already be in the final layout. No content popping in, no toolbars wrapping and then un-wrapping, no tables collapsing while loading.
5. **It works in light, dark and any accent.** The viewer can switch mode and accent from the top bar at any time. Anything hard-coded breaks this.
6. **Indian context.** Use rupees (₹), Indian digit grouping (1,23,456.00) and Indian date order. The organisation name comes from the Company master.

---

## 2. Tokens: colour, type, shape, motion

`src/theme/tokens.ts` is the only file that declares visual values. `ThemeContext` writes them as CSS variables on `<html>` and feeds the same values to antd.

| Need | Use |
|---|---|
| Text | `var(--c-text)`, `--c-text-2`, `--c-text-3` (secondary), `--c-text-4` (hint), `--c-text-disabled`, `--c-text-on-accent` |
| Backgrounds | `--c-bg` (page), `--c-surface` (cards), `--c-surface-2` (table header, hover), `--c-surface-3` (fills), `--c-glass` (top bar) |
| Lines | `--c-border`, `--c-border-strong`, `--c-divider` |
| Accent | `--c-accent` (+ `-hover`, `-active`, `-soft`, `-ring`). The default is JTDI teal `#007b88`; viewers may choose another accent. |
| Status | `--c-success`, `--c-warning`, `--c-error`, `--c-info`, each with `-soft` |
| Hues | `--c-red`, `orange`, `yellow`, `green`, `teal`, `cyan`, `blue`, `indigo`, `purple`, `pink`, `brown`, each with `-soft` (background) and `-dark` (text on that background) |
| Shape | `--radius-sm/md/lg/xl` (8 / 10 / 14 / 20 px), `--shadow-sm/md/lg` |
| Type | `var(--font-sans)` (SF first, bundled Inter fallback), `var(--font-mono)` |
| Motion | `var(--ease)`, `--dur-fast` / `--dur-med` / `--dur-slow` (120 / 200 / 320 ms) |
| Sizes | `--header-h` (56px), `--sider-w`, `--sider-w-collapsed`, `--page-pad-x`, `--page-pad-y` |

Rules:

- 🔒 **Never hard-code a colour or font stack** (`#hex`, `rgb()`, `rgba()`, `hsl()`, `font-family: Arial…`) anywhere under `src/` except `src/theme`. This applies to CSS, inline `style={{}}` and props alike.
- 🔒 **Don't use the old variable names** (`--primary-color`, `--button-bg`, `--text-secondary` and the rest of `legacyVars`). They exist only so the old global `index.css` keeps working.
- A status pill is the `-soft` background with the `-dark` text of the same hue: `<span className="tag-soft green">Approved</span>`, or `src/components/SoftTag`.
- antd tokens need real values, not `var()` strings. Add them to `makeAntdTheme` / `antdComponents` in `tokens.ts`; never pass a theme object to a `ConfigProvider` inside a page.
- Canvas code (charts, PDF colours) cannot read CSS variables. Use `cv("--c-blue")`, which reads the live value, so it follows dark mode and the accent.
- Animate with the motion tokens only. Animate `opacity` and `transform`, never `height`, `width`, `top` or `left`. Everything in `src/styles/motion.css` switches off under the OS "reduce motion" setting; new animations must do the same.

**Dark mode and accent:** these are per-browser choices (`src/theme/appearance.ts`). If a spot doesn't follow them, it has a hard-coded value: fix the value, don't add a dark-mode override.

---

## 3. CSS

Page stylesheets are not isolated. Once a page has been opened, its CSS applies to the whole app for the rest of the session.

- 🔒 **Scope every page rule under the page's root class.** Write `.payroll-runs-page .ant-table td { … }`, never `.ant-table td { … }`, `table { … }` or `h1 { … }` at the top level of a page CSS file (inside `@media` blocks too).
- Modals, drawers, popovers and dropdowns render outside the page. Give them a `className`, `rootClassName` or `popupClassName` and scope to that.
- Shared components use prefixed class names: `app-shell-*`, `app-page-header*`, `app-filter-bar*`, `app-summary-strip*`, `app-tile*`, `app-chart-*`. Page CSS must never style these classes.
- Name page classes after the page (`.leave-balance-page`), not generic words (`.container`, `.card`, `.filter-card`, `.header`). Generic names collide.
- Don't use `!important` to beat another page's CSS; scope that CSS instead. Use it only to override antd's own inline styles, with a comment saying so.
- Global styles live only in `src/index.css` (legacy) and `src/styles/*.css`. New global rules go in `src/styles/`, with a comment explaining why they must be global.

---

## 4. Layout and responsiveness

The shell (`src/layout/Layout`) has three parts:
- a fixed 56px frosted top bar;
- a fixed sidebar (248px, or 72px collapsed);
- a content area that scrolls **under** the top bar, so the bar's blur shows the content behind it.

- Pages render inside the content area. Never set `position: fixed`, `100vh` heights or `margin-top: 56px` on page content to make room for the bar; the shell already does this.
- 🔒 **Sticky elements stick at `HEADER_HEIGHT`** from `theme/tokens.ts`, not at 0, or they slide under the bar: `sticky={{ offsetHeader: HEADER_HEIGHT, getContainer: () => document.querySelector(".main-content-area") }}`.
- 🔒 **Use `useScreens()` from `src/hooks/useScreens` for phone versus desktop.** Never use antd's `Grid.useBreakpoint()`: it is empty on the first render, so the page paints its phone layout for one frame and then jumps. The breakpoints are the same as antd's: `md` (≥768px) is "desktop", so `const isMobile = !useScreens().md`.
- Prefer CSS (grid, flex-wrap, `@media`) over JavaScript for layout. Use `useScreens()` only when the markup itself changes (cards instead of a table, a drawer instead of a popover).
- Every page must work at 390px wide: no horizontal page scroll, 12–16px side padding, and tables scroll inside their own box.

---

## 5. Page header: `PageHeader`

Every page, including dashboards, wizards, detail pages and settings pages, starts with `src/components/PageHeader`. It shows the **bold title with the breadcrumb under it** on the left and the actions on the right, in one band of about 64px.

| Prop | Use |
|---|---|
| `title` | The page title. It is also the last breadcrumb. |
| `trail` / `crumbs` / `breadcrumbs` | The breadcrumb after the home icon. `trail` takes strings or `{ title, to }`. |
| `primary` | **The one** main action (Add employee, Run payroll). |
| `more` | Every other action (import, export, bulk actions) in a "More" menu. Falsy items are skipped, so permission checks can be written inline. |
| `extra` | Controls that must stay visible (a period picker, a view switch). Not buttons. |
| `subtitle`, `icon` | Muted text after the title (a wizard step), or an icon before it. |
| `showBack`, `backTo`, `onBack` | Back buttons are **off** app-wide by product decision. Only pass `showBack` when the product owner asks for it on that page. |

- 🔒 **Breadcrumbs come only from `PageHeader`.** Never place an antd `<Breadcrumb>` yourself.
- **One primary action.** A row of three or more buttons is never acceptable; put the rest in `more`.
- No second header row, no description paragraph under the title, and no banner above the data. If the page needs context, use `subtitle` or a `SummaryStrip`.
- Set the browser tab title with `usePageTitle("…")`, using the same text as the header.

---

## 6. Icons

- Use `@ant-design/icons`, outlined style, in the theme colour (`currentColor`). Don't mix in icon sets from other libraries, emoji or PNG icons.
- 🔒 **Money is shown with the rupee icon, `RupeeOutlined` from `src/components/Icons`.** Never use `DollarOutlined`, `DollarCircleOutlined`, `EuroOutlined` or `PoundOutlined`.
- An icon you need that antd doesn't have goes in `src/components/Icons`, drawn as a 1024 SVG with antd's ring and stroke weight. Its file comment says what it replaces.
- An icon-only button needs an `aria-label` or a `Tooltip`.

---

## 7. Charts

- 🔒 **Import charts from `src/components/Charts`** (`Pie`, `Column`, `Bar`, `Line`), never from `@ant-design/plots` directly. The wrapper loads the plotting library only when a chart appears.
- Colours come from `src/theme/chartTheme.ts`:
  - `colorScale()` for categories;
  - `statusColorScale()` for status splits;
  - `singleColor()` for one series;
  - `chartAxis` for axes.

  In plots v2 they go through the `scale` / `axis` props (the old `color={[...]}` prop is ignored).
- Re-key a chart on `useTheme().version` so it redraws when the mode or accent changes.
- Put the number or chart that drives decisions top-left. No decorative charts.

---

## 8. Feedback: toasts, confirmations, loading, empty states

- 🔒 **Toasts go only through `src/utils/toastService.ts`.** Don't use antd `message` or `notification`.
- Error text comes from `getErrorMessage(err, "fallback")` in `src/utils/errorMessage.ts`, never from a raw `err.toString()`.
- Confirmations use `App.useApp().modal.confirm` or `Popconfirm`, never `window.confirm` (four old uses remain; replace them when you touch those files). The confirm button says what it does ("Delete branch", not "OK").
- Loading:
  - A page waiting for its code shows `PageLoader`.
  - A table waiting for data keeps its height and shows antd's spinner over it.
  - Never swap a page for a different loading layout and back.
- Empty states name the filters that caused them ("No payroll runs for October 2026 in Chennai"), not just "No data".

---

## 9. Loading and data

- Every route is lazy: `lazyPage(() => import("…"), "Name")` in `src/route/app.route.tsx`. Pages are preloaded in idle time after login, so navigation doesn't wait for a download.
- 🔒 **`jspdf`, `jspdf-autotable`, `exceljs` and `xlsx` are loaded only on export**, through `loadPdf()` / `loadExcel()` in `src/utils/exportLibs.ts`. Never import them at the top of a file.
- **Lookup lists** (departments, designations, divisions, branches, shifts, salary categories, common lookups, the company) go through `cachedGet` in `src/services/lookupCache.ts`:
  - fetched once per full page load;
  - cleared on login, on logout and on any write to `master/...`.

  Never fetch a lookup list inside a page's own effect on every visit.
- Lists that need every row use `fetchAllPages()` in `src/utils/fetchAllPages.ts`. Don't use a giant `size=` parameter.
- Stored photos and documents are shown with `RefreshableImg` / `RefreshableAvatar`, which load them through the API. App images (placeholders, logos) use root-relative paths (`/images/user-profile.png`) and load directly.
- Every asset in `public/` or `src/assets/` must be used. Delete one when its last use goes.

---

## 10. Content: names, money, numbers, dates, words

- 🔒 **No hard-coded organisation names.**
  - PDFs, payslips and headings get the name from `getCompanyName()` in `src/utils/companyName.ts`, which reads Master Setting → Company.
  - Example data in code uses neutral names ("Example Pvt Ltd").
- **Money:**
  - Show amounts with `formatMoney()` (Indian grouping, 2 decimals: `1,23,456.50`) and right-align them in tables.
  - Put the ₹ sign or the word "INR" in the column header, not on every cell.
- **Numbers and counts** use `toLocaleString("en-IN")` and tabular figures (`font-variant-numeric: tabular-nums`) wherever they line up in columns.
- **Dates:**
  - On screen, use `DD MMM YYYY` (`11 Oct 2026`).
  - For months, use `MMM YYYY`.
  - For date-times, use `DATETIME_12` from `src/utils/timeFormat.ts`.
  - Send `YYYY-MM-DD` to the API. `DD/MM/YYYY` appears only where a form requires it.
- **Times** use the 12-hour constants in `src/utils/timeFormat.ts` (`hh:mm A`); the API's wire format is `HH:mm:ss`.
- **Words:**
  - Use Title Case for page titles, menu items, tabs and buttons, as the app already does ("Add Branch", "New Payroll Run").
  - Use sentence case for descriptions, help text, field labels and messages.
  - Never use ALL CAPS, except the small uppercase section labels the shared components draw.
  - Name the action on buttons ("Apply Leave", not "Submit" or "OK"), and keep labels short.

---

## 11. List pages: filters, chips, summary, tables

The toolbar under the header is `src/components/FilterBar`:

```
[Active|Inactive]  [ Search… ]  [quick] [quick]  [Filters ③]                 [Table|Cards]
 Branch: Chennai ✕   Gender: Female ✕   Clear all                      Showing 12 of 48
```

| Prop | Use |
|---|---|
| `leading` | Left-most control, usually a `Segmented` tab switch |
| `search` | `{ value, onChange, onSubmit, placeholder, width }` |
| `quick` | The two or three filters people use every time |
| `more` | Every other filter, in the "Filters" popover, built with `FilterField` |
| `active` | Applied filters as removable chips (`chipLabel` builds the text) |
| `onApply`, `onReset`, `loading`, `applyInline` | Popover buttons, or inline Apply/Reset for pages that apply on click |
| `extra`, `caption` | Right-hand controls (view switch) and the count text ("Showing 12 of 48 runs") |

- **Every applied filter is a chip.** Removing a chip refetches at once with the remaining filters.
- Switching a tab keeps the other filters. Pass every filter into the fetch.
- Filters that must be set before anything can load (a month, a branch) stay visible in `quick` or `extra`, never hidden in the popover.
- `SummaryStrip` (`src/components/SummaryStrip`) shows three to five numbers for the current filter above the table. A number can be clickable, applying its filter and showing its chip.
- **Tables:**
  - right-align numbers;
  - show status as soft pills;
  - use compact rows;
  - add more useful columns rather than wider margins;
  - keep pagination text in the form "1–10 of 48 runs".
- Reference implementation: `src/pages/Employee/Employee.tsx`.

---

## 12. Overview pages: `NavTiles`

Pages that only link to other pages (Reports, Salary, Master Setting, Website Settings) use `src/components/NavTiles`:
- each tile has an icon in a hue tint, a title and a full one-line description;
- tiles can be grouped into labelled `sections`;
- a tile shows only when its page would open for the viewer (check with `accessForPath` / `satisfiesAccess`).

Don't build a new card grid for this.

---

## 13. Forms and dialogs

- Forms use antd `Form` with `layout="vertical"` (as all 123 forms do), two columns on desktop and one on phones. Put required fields first and mark them with `rules`, not with an asterisk you draw yourself.
- Validation messages say what to do ("Enter a date of joining"), not what's wrong ("Invalid").
- Modals that hold a form use `destroyOnHidden` (antd 5.25+; older code says `destroyOnClose`) so they reopen clean, and a `className` for any styling (see §3). Size them to their content and keep them under 92vw on phones. The primary button is on the right and named for its action.
- Wizards use `PageHeader` with `subtitle` for the step, and antd `Steps`.

---

## 14. Checklist and enforcement

Before you open a pull request:

- [ ] `npm run lint:design`: 0 offences (runs the colour check and the rules marked 🔒)
- [ ] `npx tsc --noEmit` and `npx vitest run` pass
- [ ] The page uses `PageHeader` with one `primary`; everything else is in `more`
- [ ] List pages use `FilterBar` with a chip for every applied filter, plus a count caption or `SummaryStrip`
- [ ] The page CSS is scoped under the page's root class
- [ ] It looks right in **dark mode** and with a **non-teal accent** (top bar → palette)
- [ ] It looks right at **390px** wide; there's no jump on first paint
- [ ] Money uses ₹ and `formatMoney`, and dates use `DD MMM YYYY`
- [ ] No unused imports, assets or files are left behind

The rules marked 🔒 are checked by `scripts/check-colors.mjs` and `scripts/check-design.mjs`. Both run in the **Design rules** step of `.github/workflows/pr-checks.yml`, so a pull request that breaks them fails. The rest are checked in review.

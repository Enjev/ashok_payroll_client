# Audit Fixes — payroll-client (Frontend)

**Scope:** React / TypeScript codebase  
**Project:** `payroll-client`

---

## Task 1 — Remove Duplicate `<ToastContainer>` (Critical)

**Files edited (7):**
- `src/pages/Salary/Salary/SalaryIncrement/AddSalaryIncrement.tsx`
- `src/pages/Salary/Salary/SalaryApproval/SalaryAssignmentApprovals.tsx`
- `src/pages/Salary/Salary/CreateSalaryAssignment/AddSalaryAssignment.tsx`
- `src/pages/Salary/AllowanceAndDeductions/AssignAllowanceAndDeduction/AssignAllowanceAndDeduction.tsx`
- `src/pages/Salary/AllowanceAndDeductions/AllowanceAndDeduction.tsx`
- `src/pages/Salary/Salary/ViewSalaryAssignment/SalaryAssignment.tsx`
- `src/pages/Employee/ViewEditEmployee/ViewEmployee.tsx`

**Change:** Removed `import { ToastContainer }` and `<ToastContainer />` from each file. Global instance in `App.tsx` is sufficient.

---

## Task 7 — Remove All `console.log` / `console.error` Calls (High)

**Files edited (11):**
- `pages/Permission/PermissionHistory/PermissionHistory.tsx` — 2 removed
- `pages/PayrollSettings/Variable/Variable.tsx` — 1 removed
- `pages/PayrollSettings/Universities/University/Dialog/AddEditUniversities.tsx` — 3 removed
- `pages/PayrollSettings/SalaryCategory/Dialogs/EditSalaryCategoryModal.tsx` — 3 removed
- `pages/PayrollSettings/SalaryCategory/Dialogs/AddSalaryCategoryModal.tsx` — 3 removed
- `pages/Profile/Profile.tsx` — 1 removed
- `pages/PayrollSettings/Universities/University/Universities.tsx` — 1 removed
- `pages/PayrollSettings/Universities/EducationalInstitution/EducationalInstitution.tsx` — 2 removed
- `pages/PayrollSettings/Universities/EducationalInstitution/Dialog/AddEditInstitution.tsx` — 3 removed
- `pages/PayrollSettings/SalaryCategory/SalaryCategory.tsx` — 2 removed
- `pages/Permission/PermissionApproval/PermissionApprovals.tsx` — 6 removed

---

## Task 8 — Fix Inline CSS Violations (High)

**Files edited / created:**

| File | Change |
|------|--------|
| `route/PermissionRoute.tsx` | Replaced `style={{...}}` props with `className` |
| `route/PermissionRoute.css` | **Created** — `.permission-route-loading`, `.permission-route-error` |
| `pages/Shift/Shift.tsx` | All inline styles extracted to CSS classes |
| `pages/Shift/ShiftRoster.tsx` | All inline styles extracted to CSS classes |
| `pages/Shift/Shift.css` | **Created** — shared utility classes for both Shift components |
| `layout/Layout/Layout.tsx` | Removed `styles={{ body: { padding: 0 }, header: { display: "none" } }}` from both `<Drawer>` instances |
| `layout/Layout/Layout.css` | Added `.mobile-nav-drawer .ant-drawer-body` and `.mobile-nav-drawer .ant-drawer-header` overrides |

---

## Task 9 — Remove Unused Destructure in PermissionRoute (High)

**File:** `route/PermissionRoute.tsx`

**Change:** Removed unused `permissions` from `usePermissions()` destructure.

---

## Task 10 — Resolve Duplicate Route (High)

**File:** `route/app.route.tsx`

**Change:** Removed duplicate `salary/allowance-deduction/assign-employees` route entry.

---

## Task 11 — Fix AppContext.tsx Issues (Medium)

**File:** `route/AppContext.tsx`

**Changes:**
- `catch (error: any)` → `catch (error: unknown)` with `const msg = error instanceof Error ? error.message : String(error)`
- `useEffect` using `localStorage.getItem("user") + JSON.parse` replaced with direct `user` state reference (dependency changed to `[user]`)
- Added `setPermissionsError(null)` and `setIsLoadingPermissions(false)` to the `logout` function

---

## Task 12 — Fix PermissionService Export Pattern (Medium)

**File:** `services/permission.services.ts`

**Changes:**
- Replaced `export class PermissionService` with `export const permissionService = { ... }` (plain object)
- Changed import from `"./api.services"` → `"./api.client"`

---

## Task 13 — Fix api.client.ts Issues (Medium)

**File:** `services/api.client.ts`

**Changes:**
- Added `timeout: 30000` to the Axios instance config
- Fixed comment: `// Clear token` → `// Clear user data`
- Added JSDoc comment to `debounceEmployeeSearch` noting module-level state limitation

---

## Task 18 — Fix ThemeContext No-Op API (Low)

**File:** `src/contexts/ThemeContext.tsx`

**Changes:**
- Removed `isDarkMode: boolean` and `toggleTheme: () => void` from `ThemeContextType`
- Simplified type to `Record<string, never>` (empty context — dark mode not implemented)
- Removed `isDarkMode` variable and no-op `toggleTheme` function from provider
- Updated `<ThemeContext.Provider value={{}}>` (was `value={{ isDarkMode, toggleTheme }}`)

---

## Task 19 — Folder Naming Fixes (Low)

**Renames (git mv):**

| Old Path | New Path |
|----------|----------|
| `src/layout/layout/` | `src/layout/Layout/` |
| `src/layout/sideNavigation/` | `src/layout/SideNavigation/` |
| `src/components/fileDropzone/` | `src/components/FileDropzone/` |
| `src/pages/Auth/ForgetPassword.css` | `src/pages/Auth/ForgotPassword.css` |

**Import updates:**
- `route/app.route.tsx`: `"../layout/layout/Layout"` → `"../layout/Layout/Layout"`
- `layout/Layout/Layout.tsx`: `"../sideNavigation/SideNav"` → `"../SideNavigation/SideNav"`

---

## Task 20 — Fix KycCategory AddKycTypeModal (Low)

**Files edited / created:**

| File | Change |
|------|--------|
| `pages/PayrollSettings/KycCategory/AddKycTypeModal.tsx` | Replaced all `message.error/success` with `toastService.error/success`; added `toastService` import; removed `message` from Ant Design imports; added CSS import |
| `pages/PayrollSettings/KycCategory/AddKycTypeModal.css` | **Created** — `.add-kyc-type-examples` rule |

---

## Task 21 — Fix Layout.tsx Leave Navigation Side Effect (Low)

**File:** `layout/Layout/Layout.tsx`

**Changes:**
- Removed `useEffect` that fired `message.loading` on `/leave/` route changes
- Removed `message` from Ant Design imports
- Removed unused `useLocation` import and `location` variable
- Removed duplicate component definition (stale second copy from prior write corruption)

---

# Earlier Frontend Audit Fixes

## Fix #1 — Console Logging Violations
**Removed** all `console.log`, `console.error`, `console.warn`, and `console.debug` statements across the React/TypeScript codebase.

---

## Fix #2 — Inline CSS Violations in Layout.tsx
**Moved** all inline `style={{}}` definitions from `Layout.tsx` into the component CSS file.

---

## Fix #3 & #4 — Casing Violations
**Renamed** folders and files that violated the casing conventions:
- Components → `PascalCase`
- Services / utilities → `camelCase`
- Folders → `PascalCase` for component domains

---

## Fix #5 — Misplaced Components
**Moved** domain-mismatched components into their correct feature folders under `src/pages/`.

---

## Fix #6 — Split `api.services.tsx`
**Extracted** generic HTTP client logic from `api.services.tsx` into a dedicated `api.client.ts`.
- `api.client.ts` handles Axios instance configuration, interceptors, and base request wrappers.
- `api.services.tsx` retains only service-level API definitions.

---

## Fix #7 — Shared Types Directory
**Created** `src/types/` and migrated reusable TypeScript interfaces used by multiple components/services into shared type files.

---

## Fix #8 — `ReleaseItDeclarationDrawer.tsx` Antipatterns
**Refacted** the drawer component to:
- Remove inline styles
- Replace magic strings with constants
- Simplify state management
- Improve type safety

---

## Fix #9 — `ItApprovals.tsx` Types and Folder Name
**Renamed** the `ItApprovals` folder to match casing conventions.  
**Fixed** TypeScript type issues and removed any inline style violations.

---

## Fix #18 — Decompose `AddEmployee.tsx`
**File:** `src/pages/Employee/AddEmployee/AddEmployee.tsx`

### Before
- ~5,814 lines
- Inline helper functions and types
- Inline CSS throughout
- Console logging for bank/geo debugging

### After
- ~5,683 lines (reduced by ~130 lines, plus extracted utilities)
- Created `employeeFormUtils.ts` with:
  - `extractApiData`
  - `processLookup`
  - `createSearchHandler`
  - `createFilterMemo`
  - `normalizePincode`
  - `BankOption` interface
- Removed **all** `console.log`, `console.error`, `console.warn`
- Migrated **all** inline `style={{}}` blocks to `AddEmployee.css`:
  - `.photo-form-item`
  - `.upload-placeholder-clickable`
  - `.emp-no-input`
  - `.hidden-col`
  - `.date-picker-full`
  - `.not-found-container` / `.not-found-text`
  - `.account-setup-panel` / `.account-setup-*`
  - `.role-assignment-container` / `.role-chip*` / `.role-warning-text`
  - `.password-alert`
  - `.manager-picker-btn` / `.manager-tag*` / `.no-managers-text`
  - `.input-number-full`
  - `.section-title`
  - `.permanent-same-checkbox`
  - `.upload-label-text`
  - `.fitness-input-number`
  - `.header-title-*` / `.header-step-label-*`
  - `.breadcrumb-link`
  - `.step-clickable` / `.step-default`

---

## Fix #19 — Decompose `ViewEmployee.tsx`
**File:** `src/pages/Employee/ViewEditEmployee/ViewEmployee.tsx`

### Before
- 2,413 lines
- Helper components defined inline
- Inline CSS throughout
- Console errors on manager search / export

### After
- 2,196 lines (reduced by ~217 lines, plus extracted helpers)
- Created `ViewEmployeeHelpers.tsx` containing:
  - `InfoRow`
  - `SectionCard`
  - `EditableTitle`
  - `AddressEditForm` (~150 lines)
- Removed **all** inline `style={{}}` blocks:
  - `.info-row*`
  - `.section-card*`
  - `.editable-title-*`
  - `.address-section-title` / `.permanent-same-checkbox` / `.permanent-address-block`
  - `.status-tag` / `.status-control-wrapper` / `.status-select` / `.status-update-btn*` / `.status-saved-*`
  - `.view-employee-container` / `.page-header` / `.header-divider` / `.page-title` / `.more-actions-btn`
  - `.loading-container`
  - `.profile-header-card` / `.profile-avatar` / `.profile-name` / `.profile-emp-no` / `.profile-contact-*`
  - `.profile-info-box*` / `.profile-role-tag` / `.profile-roles-wrapper`
  - `.profile-login-switch*`
  - `.profile-stats-row`
  - `.reporting-manager-*`
  - `.bank-entry*` / `.bank-primary-tag`
  - `.detail-entry*`
  - `.address-display-*`
  - `.tab-content-wrapper`
  - `.password-modal-title`
- Removed **3** `console.error` statements (manager search, institution fetch, PDF export)

---

## Files Created

- `src/pages/Employee/AddEmployee/employeeFormUtils.ts`
- `src/pages/Employee/ViewEditEmployee/ViewEmployeeHelpers.tsx`
- `src/route/PermissionRoute.css`
- `src/pages/Shift/Shift.css`
- `src/pages/PayrollSettings/KycCategory/AddKycTypeModal.css`
- `src/services/api.client.ts`
- `src/types/`

---

## Verification

- **Frontend lint-style scan:** `AddEmployee.tsx` and `ViewEmployee.tsx` now report **0** `style={{}}` inline CSS blocks and **0** `console.*` statements.

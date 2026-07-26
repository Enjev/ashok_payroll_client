# Production-Grade Audit Report: Payroll Workspace

> **Auditor:** Principal Full-Stack Software Architect & QA Specialist
> **Scope:** `payroll-client` (Frontend) + `payroll-api-v1` (Backend API)
> **Standard:** Project `instructions.md` + Elite Production-Grade conventions

---

## 📁 Global Architecture & Workspace Structure

### Current State Analysis
The workspace follows a reasonable monorepo split: `payroll-client` (React/TypeScript SPA) and `payroll-api-v1` (Spring Boot REST API). Overall layering is sound, but several structural violations, misplaced files, naming inconsistencies, and code-quality issues exist that must be resolved before this project qualifies as production-grade.

### Structural Violations

- [ ] **TODO:** Move `src/route/AppContext.tsx` → `src/contexts/AuthContext.tsx`
  *(Reasoning: `AppContext.tsx` is an auth context/provider — it belongs in the `contexts/` folder, not in `route/`. The `route/` folder should only contain routing components like guards and the route tree.)*

- [ ] **TODO:** Move the `useAuth` hook export from `AppContext.tsx` into `src/hooks/useAuth.ts`
  *(Reasoning: Custom hooks must live in `src/hooks/` per `instructions.md` and React naming conventions.)*

- [ ] **TODO:** Rename `src/services/api.services.tsx` → `src/services/api.services.ts`
  *(Reasoning: The file contains zero JSX. Using `.tsx` for a non-JSX file is incorrect and misleads the compiler/IDE.)*

- [ ] **TODO:** Move `src/pages/Employee/AddEmployee/employeeFormUtils.ts` → `src/utils/employeeFormUtils.ts`
  *(Reasoning: Utility functions should not reside inside a page directory. They belong in `src/utils/` for reusability and clean separation of concerns.)*

---

## 💻 Frontend: payroll-client

---

### 🧱 Architecture & Folder Structure

- [ ] **TODO:** Rename folder `src/layout/layout/` → `src/layout/Layout/`
  *(Reasoning: Per `instructions.md`, PascalCase is required for component folders that contain a single main component. `Layout.tsx` is a component; its folder must be `Layout/`.)*

- [ ] **TODO:** Rename folder `src/layout/sideNavigation/` → `src/layout/SideNavigation/`
  *(Reasoning: Same rule. `SideNav.tsx` is a PascalCase-named component; its parent folder must follow PascalCase.)*

- [ ] **TODO:** Rename folder `src/components/fileDropzone/` → `src/components/FileDropzone/`
  *(Reasoning: `FileDropzone.tsx` is a component; per `instructions.md` the folder must be PascalCase.)*

- [ ] **TODO:** Move `src/pages/PayrollSettings/KycCategory/AddKycTypeModal.tsx` → `src/pages/PayrollSettings/KycCategory/Dialog/AddKycTypeModal.tsx`
  *(Reasoning: All modals/dialogs in `PayrollSettings` live inside a `Dialog/` sub-folder; this file at the root of `KycCategory/` breaks the established pattern.)*

- [ ] **TODO:** Rename `src/pages/Auth/ForgetPassword.css` → `src/pages/Auth/ForgotPassword.css`
  *(Reasoning: The component file is `ForgotPassword.tsx`; its CSS file is misspelled as `ForgetPassword.css`. File names must match their component exactly.)*

- [ ] **TODO:** Create `src/pages/Employee/Promotion/Promotion.css` — co-located CSS file is missing.
  *(Reasoning: Every page component must have a co-located CSS file per project convention.)*

- [ ] **TODO:** Create `src/pages/Salary/Salary/SalaryAudit/SalaryAuditLogs.css` — co-located CSS file is missing.

- [ ] **TODO:** Evaluate moving `src/pages/Shift/` under `src/pages/PayrollSettings/Shift/` since `payrollsettings/shift` is the actual route URL and shift management is logically part of payroll settings.

- [ ] **TODO:** Consolidate `PayrollSettings/JobTypeListing/Dialogs/AddJobTypeModal.tsx` and `EditJobTypeModal.tsx` into a single `AddEditJobTypeModal.tsx` (using `mode: 'add' | 'edit'` prop), consistent with the `AddEdit*` naming convention used everywhere else in the project.

---

### 🧩 Components & Dialogues

#### `src/route/AppContext.tsx` — Auth Context

- [ ] **TODO:** Rename and move to `src/contexts/AuthContext.tsx` (see global structural violations above).
- [ ] **TODO:** Replace all `catch (error: any)` with `catch (error: unknown)` and narrow the type explicitly. `any` circumvents TypeScript safety.
- [ ] **TODO:** The `useEffect` on line 127 reads `localStorage.getItem("user")` directly while `user` state is already available in scope — refactor to use `user` from state as the source of truth, eliminating the redundant `JSON.parse` call.
- [ ] **TODO:** The `logout` function does not reset `permissionsError` or `isLoadingPermissions` — add `setPermissionsError(null)` and `setIsLoadingPermissions(false)` to the `logout` function body for a clean state reset.

#### `src/route/PermissionRoute.tsx`

- [ ] **TODO:** Remove the inline `style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '200px' }}` on the loading `<div>` (lines 28–33). Create a `.permission-route-loading` class in a dedicated `PermissionRoute.css` file.
  *(Direct violation of `instructions.md` — no inline CSS.)*
- [ ] **TODO:** Remove the inline `style={{ margin: '20px' }}` on the `<Alert>` (line 46) and replace with a CSS class.
- [ ] **TODO:** Remove the unused `permissions` destructure from `usePermissions()` — it is destructured but never referenced in this component.

#### `src/route/app.route.tsx`

- [ ] **TODO:** Routes `salary/allowance-deduction/add-assign` (line 442) and `salary/allowance-deduction/assign-employees` (line 451) both render `<AssignAllowanceAndDeduction />` with identical props. Deduplicate — if they serve different purposes, render different components; if truly identical, remove the duplicate route definition.

#### `src/pages/Employee/AddEmployee/AddEmployee.tsx` — 5,680 Lines

- [ ] **TODO:** **CRITICAL — DECOMPOSE THIS FILE.** At 5,680 lines, this is a Single Responsibility Principle violation. Extract each form step into a dedicated sub-component:
  - `AddEmployee/steps/Step1BasicInfo.tsx`
  - `AddEmployee/steps/Step2FitnessHealth.tsx`
  - `AddEmployee/steps/Step3JobInformation.tsx`
  - `AddEmployee/steps/Step4Education.tsx`
  - `AddEmployee/steps/Step5Experience.tsx`
  - `AddEmployee/steps/Step6BenefitDetail.tsx`
  - `AddEmployee/steps/Step7ContactInformation.tsx`
  - `AddEmployee/steps/Step8KycBankFamily.tsx`
  - Keep `AddEmployee.tsx` as the orchestrator (stepper + form state + submit logic only — target < 400 lines).
- [ ] **TODO:** Extract the `EmployeeFormData` interface to `src/types/employee.types.ts` — it is a domain type, not a component-local concern.
- [ ] **TODO:** Remove the `Input as AntInput` alias import (line 24) — `Input` is already imported directly in the same import block. This is a redundant duplicate import alias.

#### `src/pages/Employee/ViewEditEmployee/ViewEmployee.tsx` — 2,195 Lines

- [ ] **TODO:** **CRITICAL — DECOMPOSE THIS FILE.** Extract:
  - PDF generation logic (`jsPDF` / `autoTable`) → `src/utils/employeePdfExport.ts`
  - Employee status dropdown → `EmployeeStatusDropdown.tsx` sub-component
  - Consolidate the 11+ individual modal open/close boolean states into a single `useEmployeeEditModals.ts` custom hook with `openModal: ModalKey | null` state.
- [ ] **TODO:** Remove the local `<ToastContainer>` import and usage (lines 62, 2184). A global `<ToastContainer>` already exists in `App.tsx` — having duplicates causes doubled toast notifications.

#### `src/pages/Employee/ViewEditEmployee/ViewEmployeeHelpers.tsx`

- [ ] **TODO:** Rename from `ViewEmployeeHelpers.tsx` to `ViewEmployeeComponents.tsx`, or extract each exported component (`InfoRow`, `SectionCard`, `EditableTitle`, `AddressEditForm`) into individual files under `ViewEditEmployee/components/`.
  *(Reasoning: "Helpers" is an inappropriate name for a file exporting React components. Components require PascalCase file naming.)*

#### `src/pages/Attendance/AttendanceRegister.tsx` — 993 Lines

- [ ] **TODO:** Extract the `getDateRange` helper function (lines 66–100) to `src/utils/dateUtils.ts`.
- [ ] **TODO:** Extract the PDF export logic into `src/utils/attendancePdfExport.ts`.
- [ ] **TODO:** Extract the Excel export logic (`ExcelJS`) into `src/utils/attendanceExcelExport.ts`.
- [ ] **TODO:** Extract the filter controls into a separate `AttendanceFilterBar.tsx` sub-component inside `Attendance/components/`.

#### `src/pages/Attendance/ManualPunchAdmin.tsx` — 943 Lines

- [ ] **TODO:** Extract the punch confirmation modal into a dedicated `PunchConfirmModal.tsx` inside `Attendance/components/`.
- [ ] **TODO:** Extract the conflict modal into `PunchConflictModal.tsx` inside `Attendance/components/`.
- [ ] **TODO:** Replace `pendingValues: any` (line 73) and `conflictData: any` (line 78) with proper TypeScript interfaces.

#### `src/pages/Attendance/components/AttendanceHeader.tsx` — 636 Lines

- [ ] **TODO:** This 636-line "sub-component" is itself too large. Extract the date-mode selector and filter bar into smaller self-contained components.

#### `src/pages/Leave/LeaveApprovals/LeaveApprovals.tsx` — 1,161 Lines

- [ ] **TODO:** Break this down:
  - Extract the approval action modal into `LeaveApprovalActionModal.tsx`
  - Extract the table column definitions into `leaveApprovalColumns.ts`
  - Extract the filter bar into `LeaveApprovalFilterBar.tsx`

#### `src/pages/Leave/LeaveReport/LeaveReport.tsx` — 1,069 Lines

- [ ] **TODO:** Extract PDF/Excel export utilities to `src/utils/leaveReportExport.ts`.
- [ ] **TODO:** Extract the filter bar into `LeaveReportFilterBar.tsx`.

#### `src/pages/Overtime/OvertimeReport/OvertimeReport.tsx` — 1,012 Lines

- [ ] **TODO:** Extract PDF/Excel export utilities to `src/utils/overtimeReportExport.ts`.
- [ ] **TODO:** Extract the filter bar into `OvertimeReportFilterBar.tsx`.

#### `src/pages/PayrollSettings/KycCategory/AddKycTypeModal.tsx`

- [ ] **TODO:** This component uses Ant Design's `message.error` / `message.success` (lines 37, 50) while the rest of the project uses `toastService`. Standardize all user feedback to use `toastService`.
- [ ] **TODO:** The `<div className="add-kyc-type-examples">` (line 99) references a CSS class with no associated CSS file — create `AddKycTypeModal.css` and define the class there.
- [ ] **TODO:** Move this file to `KycCategory/Dialog/AddKycTypeModal.tsx` (see folder structure section).

#### `src/pages/Salary/` — Duplicate `<ToastContainer>` Instances

- [ ] **TODO:** Remove `<ToastContainer />` from each of these files (a global instance exists in `App.tsx`):
  - `Salary/Salary/SalaryIncrement/AddSalaryIncrement.tsx`
  - `Salary/Salary/SalaryApproval/SalaryAssignmentApprovals.tsx`
  - `Salary/Salary/CreateSalaryAssignment/AddSalaryAssignment.tsx`
  - `Salary/AllowanceAndDeductions/AssignAllowanceAndDeduction/AssignAllowanceAndDeduction.tsx`
  - `Salary/AllowanceAndDeductions/AllowanceAndDeduction.tsx`
  - `Salary/Salary/ViewSalaryAssignment/SalaryAssignment.tsx`
  - `Employee/ViewEditEmployee/ViewEmployee.tsx`

#### `src/pages/Shift/Shift.tsx` and `src/pages/Shift/ShiftRoster.tsx`

- [ ] **TODO:** Both files contain extensive inline `style` props throughout their JSX (padding, margin, textAlign, color, cursor, flexbox layout, etc.). Extract ALL inline styles to co-located CSS files (`Shift.css`, `ShiftRoster.css`).
  *(Direct violation of `instructions.md` — "Do not write any inline CSS.")*

#### `src/layout/layout/Layout.tsx`

- [ ] **TODO:** The `useEffect` that fires `message.loading` on every `/leave/` route navigation (lines 30–45) couples the global `Layout` to Leave module business logic. Move this logic into the Leave pages themselves or extract into a `useNavigationFeedback` hook.
- [ ] **TODO:** The `Drawer` component uses `styles={{ body: { padding: 0 }, header: { display: "none" } }}` as inline object styles — replace with CSS class overrides to comply with `instructions.md`.

#### `src/contexts/ThemeContext.tsx`

- [ ] **TODO:** The `toggleTheme` is a no-op and `isDarkMode` is hardcoded to `false`. Either remove the dark-mode API entirely (simplify the context) or implement dark mode properly. Exposing a non-functional public API is misleading.
- [ ] **TODO:** The `useEffect` that manually sets 20+ CSS custom properties via `document.documentElement.style.setProperty` should be replaced with Ant Design's `ConfigProvider` `theme` token system — the idiomatic approach for Ant Design theming.

---

### ⚙️ Services & API Integration

#### `src/services/permission.services.ts`

- [ ] **TODO:** `PermissionService` is defined as a class with a `static` method, then re-exported as `export const permissionService = PermissionService` (the class itself, not an instance). This is deceptive — callers expect an object instance but get the class constructor. Refactor to a plain exported service object:
  ```ts
  export const permissionService = {
    getUserPermissions: async (userId: string): Promise<string[]> => { ... }
  };
  ```
- [ ] **TODO:** Line 1 imports `api` from `"./api.services"` (the 3,171-line file). Change to `import { api } from "./api.client"` to avoid loading the entire service barrel.

#### `src/services/api.services.tsx` — 3,171 Lines

- [ ] **TODO:** **CRITICAL — SPLIT BY DOMAIN.** This is a monolithic service barrel — a critical anti-pattern. Decompose:
  - `src/services/auth.service.ts`
  - `src/services/employee.service.ts`
  - `src/services/attendance.service.ts`
  - `src/services/leave.service.ts`
  - `src/services/salary.service.ts`
  - `src/services/masterData.service.ts`
  - `src/services/overtime.service.ts`
  - `src/services/permissionApi.service.ts`
  - Keep `api.client.ts` as the Axios base instance (already done ✓).
- [ ] **TODO:** Rename the `superAdmin` service object — it contains general-purpose API calls (employee search, shift fetch, promotions, master data) that are not super-admin exclusive. Rename to the actual domain (e.g., `employeeService`, `masterService`).
- [ ] **TODO:** Replace all `error: any` typed catch blocks with `error: unknown` + proper type narrowing across the entire file.

#### `src/services/api.client.ts`

- [ ] **TODO:** The module-level `employeeSearchTimeout` and `employeeSearchAbortController` mutable variables (lines 10–11) are global state. If multiple components use employee search simultaneously, they will interfere with each other. Move to a `useEmployeeSearch` hook using `useRef` to scope state per component.
- [ ] **TODO:** The `401` interceptor redirects with `window.location.href = "/login"` causing a full page reload. Integrate with React Router's `navigate` or emit a custom event that the `AuthProvider` listens to for a SPA-safe redirect.
- [ ] **TODO:** Add a `timeout` property to the Axios instance (e.g., `timeout: 30000`) to prevent hanging requests in poor network conditions.
- [ ] **TODO:** Comment on line 131 says `// Clear token` for both `localStorage.removeItem("token")` and `localStorage.removeItem("user")` — fix the second comment to say `// Clear user data`.

#### Console Logging Violations (per `instructions.md`)

- [ ] **TODO:** Remove all `console.log` / `console.error` calls. Confirmed violations in:
  - `pages/Permission/PermissionHistory/PermissionHistory.tsx` (`console.error` ×2)
  - `pages/PayrollSettings/Variable/Variable.tsx` (`console.error`)
  - `pages/PayrollSettings/Universities/University/Dialog/AddEditUniversities.tsx` (`console.log` ×3 — debug logs left in)
  - `pages/PayrollSettings/SalaryCategory/Dialogs/EditSalaryCategoryModal.tsx` (`console.error` ×3)
  - `pages/PayrollSettings/SalaryCategory/Dialogs/AddSalaryCategoryModal.tsx` (`console.error`)
  - `pages/Profile/Profile.tsx` (`console.error`)
  - `pages/PayrollSettings/Universities/University/Universities.tsx` (`console.error`)
  - `pages/PayrollSettings/Universities/EducationalInstitution/EducationalInstitution.tsx` (`console.log`, `console.error`)
  - `pages/PayrollSettings/Universities/EducationalInstitution/Dialog/AddEditInstitution.tsx` (`console.log` ×3 — debug logs left in)
  - `pages/PayrollSettings/SalaryCategory/SalaryCategory.tsx` (`console.error` ×2)
  - `pages/Permission/PermissionApproval/PermissionApprovals.tsx` (`console.error` ×6)

---

## ⚙️ Backend: payroll-api-v1

---

### 📂 Folder Structure & Layer Separation

- [ ] **TODO:** `EmployeeController` directly injects `AuthUserRepository` (line 58) — a repository — into a controller. All data access must go through a service layer. Extract the principal → empNo resolution logic in `getMySubordinates` into `EmployeeService` or a dedicated `AuthResolverService`.

- [ ] **TODO:** Fix `MasterDataController` line 34:
  ```java
  private final com.jeevantech.payroll.service.BankService bankService;
  ```
  The fully-qualified class name in a field declaration signals a missing import. Add the proper `import` statement and use the short class name.

- [ ] **TODO:** Resolve the inconsistent interface+impl pattern:
  - Only `PromotionService` and `SalaryCalculationService` use an interface+impl split.
  - All other services are concrete classes with no interface.
  - Either introduce interfaces uniformly for all services, OR remove the `service/impl/` sub-package and merge `PromotionServiceImpl` → `PromotionService` / `SalaryCalculationServiceImpl` → `SalaryCalculationService` to match the dominant pattern.

---

### 🚀 Controller & Routing Layer

#### `controller/EmployeeController.java`

- [ ] **TODO:** The `@PreAuthorize` on `getMySubordinates` (line 388) mixes authority strings from different modules and includes the non-standard `APPROVE_PERMISSION` (compare: the standard form is `PERMISSION:APPROVE`). Audit and standardize all authority strings to `DOMAIN:ACTION` format, and remove the legacy `APPROVE_PERMISSION` string.
- [ ] **TODO:** The `searchEmployees` endpoint (lines 282–297) builds a raw `HashMap` response inside the controller. Extract this into the service layer or a reusable `PagedResponse<T>` DTO to eliminate boilerplate.

#### `controller/MasterDataController.java` — 615 Lines (God Controller)

- [ ] **TODO:** `GET /api/v1/master/common-lookup/search` uses non-standard authority strings `VIEW_MASTERS` and `MANAGE_MASTERS` (line 48) — inconsistent with the `MASTER:VIEW_ALL`, `MASTER:CREATE` pattern used on adjacent endpoints. Fix to:
  ```java
  @PreAuthorize("hasAnyAuthority('MASTER:VIEW_ALL', 'MASTER:CREATE', 'MASTER:UPDATE', 'MASTER:DELETE')")
  ```
- [ ] **TODO:** **Split this God Controller.** At 615 lines it handles divisions, departments, designations, geo-trees, edu-trees, bank branches, shift masters, and more. Decompose:
  - `MasterLookupController.java` — common lookup CRUD + search
  - `GeoTreeController.java` — geographic tree endpoints
  - `EduTreeController.java` — educational institution tree
  - All other already-separated controllers (`MasterBranchController`, `MasterCompanyController`) show the correct pattern to follow.

#### `controller/PromotionController.java`

- [ ] **TODO:** `@PreAuthorize("hasAuthority('EMPLOYEE:EDIT')")` (line 27) — `EMPLOYEE:EDIT` is non-standard. The project uses `EMPLOYEE:UPDATE` everywhere else. Fix to `hasAuthority('EMPLOYEE:UPDATE')`.
- [ ] **TODO:** `@PreAuthorize("hasAuthority('EMPLOYEE:VIEW_ALL') or hasAuthority('EMPLOYEE:VIEW')")` (line 35) — `EMPLOYEE:VIEW` does not follow the `DOMAIN:ACTION_QUALIFIER` format. Standardize to `EMPLOYEE:VIEW_OWN`.

---

### 🧠 Service & Business Logic Layer

#### `service/EmployeeService.java` — 1,499 Lines

- [ ] **TODO:** Even though this service delegates to specialized sub-services, 1,499 lines is too large. Extract:
  - `EmployeeQueryService.java` — all search/filter/list query methods
  - `EmployeeAccessService.java` — user account access management methods
  - Keep `EmployeeService` as a thin facade for create/update/delete orchestration.

#### `service/impl/PromotionServiceImpl.java`

- [ ] **TODO:** Lines 44 and 47 throw raw `RuntimeException`:
  ```java
  throw new RuntimeException("Employee not found: " + request.getEmpNo());
  throw new RuntimeException("Job detail not found for employee");
  ```
  Replace with the existing domain exceptions: `EmployeeNotFoundException` and `ResourceNotFoundException`. Raw `RuntimeException` bypasses `GlobalExceptionHandler`'s proper HTTP status mapping.
- [ ] **TODO:** Lines 63, 69, 75 use the `orElse(null)` pattern when fetching lookup entities. A null silently corrupts the entity if an invalid lookup ID is provided. Replace with:
  ```java
  .orElseThrow(() -> new ResourceNotFoundException("Lookup", "id", id))
  ```

#### `service/MasterDataService.java`

- [ ] **TODO:** Line 69 uses a magic `true` default:
  ```java
  lookup.setIsActive(request.getIsActive() != null ? request.getIsActive() : true);
  ```
  Introduce a named constant `private static final Boolean DEFAULT_ACTIVE_STATUS = Boolean.TRUE` or validate with `@NotNull` on the DTO request field.

#### `service/LeaveRequestService.java` — 620 Lines

- [ ] **TODO:** Verify that leave balance calculation/accrual, approval workflow logic, and leave request CRUD are not all mixed in a single class. If so, extract `LeaveCalculationService.java` and `LeaveApprovalService.java`.

#### `service/salary/AllowanceDeductionService.java` — 489 Lines

- [ ] **TODO:** Audit for N+1 query patterns — bulk operations must use batch repository methods or a single `IN` clause query rather than looping over individual `findById` calls.

#### `service/AttendanceService.java` — 543 Lines

- [ ] **TODO:** Review all collection-fetching methods for N+1 query issues. Ensure `@EntityGraph` or `JOIN FETCH` in JPQL is used wherever related entities (employee, shift) are accessed on attendance records.

---

### 🔐 Security Layer

#### `config/SecurityConfig.java`

- [ ] **TODO:** CSRF is disabled globally with no explanatory comment. Add a comment justifying this decision:
  ```java
  // CSRF disabled: stateless JWT API — no session cookies are used
  .csrf(AbstractHttpConfigurer::disable)
  ```
- [ ] **TODO:** `securedEnabled = true` on `@EnableMethodSecurity` (line 32) enables the `@Secured` annotation but the codebase exclusively uses `@PreAuthorize`. Remove `securedEnabled = true` to reduce the annotation surface area and eliminate potential confusion.
- [ ] **TODO:** Ensure the `CORS_ALLOWED_ORIGINS` environment variable is explicitly set in all deployment environments. The localhost fallback is fine for development, but a missing production value would expose the API to unintended origins. Document the required env var in `SECRETS_STRUCTURE.md`.

---

### 📋 Exception Handling

#### `exception/GlobalExceptionHandler.java`

- [ ] **TODO:** No catch-all `@ExceptionHandler(Exception.class)` exists. Unhandled exceptions will return Spring's default 500 response which may include a stack trace in the body. Add a generic fallback handler that logs the full exception internally but returns a safe, generic message to the client:
  ```java
  @ExceptionHandler(Exception.class)
  public ResponseEntity<ErrorResponse> handleGenericException(Exception ex, HttpServletRequest request) {
      log.error("Unhandled exception at {}: {}", request.getRequestURI(), ex.getMessage(), ex);
      ErrorResponse error = ErrorResponse.builder()
          .status("error")
          .message("An unexpected error occurred. Please try again later.")
          .timestamp(LocalDateTime.now())
          .path(request.getRequestURI())
          .build();
      return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(error);
  }
  ```

---

### 🗄️ Repository Layer

#### General Repository Hygiene

- [ ] **TODO:** `repository/tams/EmpLeaveRequestRepository.java` (312 lines) and `EmpOvertimeRepository.java` (111 lines) are large for Spring Data JPA repositories. Audit for:
  - Duplicate queries that could be unified
  - Overly complex native queries that could be simplified with Spring Data Specifications or QueryDSL

---

### ⚡ Performance & Caching

#### `config/CacheConfig.java` + `service/MasterDataService.java`

- [ ] **TODO:** `@CacheEvict(allEntries = true)` flushes entire caches on any create/update. For high-traffic deployments, implement targeted eviction using cache keys (e.g., by `categoryCode`) instead of blanket `allEntries = true`.

#### Pagination Response Duplication

- [ ] **TODO:** Multiple controllers manually build a `HashMap<String, Object>` with `content`, `totalElements`, `totalPages`, `currentPage`, `pageSize` keys. This pattern is copy-pasted across at least 6 controllers. Extract into a reusable generic DTO:
  ```java
  public class PagedResponse<T> {
      private List<T> content;
      private long totalElements;
      private int totalPages;
      private int currentPage;
      private int pageSize;
      // constructor from Page<T>
  }
  ```

---

## 🔑 Priority Summary

| Priority | Area | Item |
|----------|------|------|
| 🔴 Critical | Frontend | `AddEmployee.tsx` (5,680 lines) — decompose into step sub-components |
| 🔴 Critical | Frontend | `ViewEmployee.tsx` (2,195 lines) — decompose, extract PDF util, consolidate modal state |
| 🔴 Critical | Frontend | `api.services.tsx` (3,171 lines) — split by domain into separate service files |
| 🔴 Critical | Frontend | Duplicate `<ToastContainer>` in 7 files — causes doubled toast notifications |
| 🔴 Critical | Backend | `PromotionServiceImpl` throwing raw `RuntimeException` — bypasses global error handling |
| 🟠 High | Backend | `EmployeeController` injecting `AuthUserRepository` directly — violates layered architecture |
| 🟠 High | Backend | `MasterDataController` (615 lines) — God Controller, must be split |
| 🟠 High | Frontend | All `console.log/error` calls in 11+ files — direct `instructions.md` violation |
| 🟠 High | Frontend | Inline `style={{}}` props in `PermissionRoute`, `Shift`, `ShiftRoster`, `Layout` — `instructions.md` violation |
| 🟠 High | Backend | No generic fallback in `GlobalExceptionHandler` — unhandled exceptions leak stack traces |
| 🟡 Medium | Frontend | `AppContext.tsx` misplaced in `route/` — move to `contexts/AuthContext.tsx` |
| 🟡 Medium | Frontend | `superAdmin` service object has misleading name — rename to actual domain |
| 🟡 Medium | Backend | Non-standard authority strings (`EMPLOYEE:EDIT`, `APPROVE_PERMISSION`, `VIEW_MASTERS`) |
| 🟡 Medium | Backend | Inconsistent interface+impl pattern in service layer |
| 🟡 Medium | Backend | `orElse(null)` in `PromotionServiceImpl` — silent data corruption risk |
| 🟡 Medium | Backend | `PagedResponse` duplication across 6+ controllers |
| 🟢 Low | Frontend | `ThemeContext` no-op API — remove or implement dark mode properly |
| 🟢 Low | Frontend | Folder naming fixes (`layout/layout/`, `sideNavigation/`, `fileDropzone/`) |
| 🟢 Low | Frontend | `ForgetPassword.css` filename typo |
| 🟢 Low | Backend | `securedEnabled = true` on `@EnableMethodSecurity` — remove unused annotation flag |
| 🟢 Low | Backend | Missing CSRF disable comment in `SecurityConfig` |

# Ashok Payroll Client — SonarQube Quality & Test Report

> **Project Key:** `ashok_payroll_client`  
> **Server:** [http://localhost:9000/dashboard?id=ashok_payroll_client](http://localhost:9000/dashboard?id=ashok_payroll_client)  
> **Analysis Date:** August 27, 2026  
> **SonarQube Version:** 10.7.0 Community Edition  

---

## 1. Executive Summary & Quality Gate

| Metric | Result | Status | Rating |
| :--- | :--- | :--- | :---: |
| **Quality Gate** | **PASSED (OK)** | ✅ Passed | — |
| **Reliability Rating** | **D (4.0)** | ⚠️ Action Required | D |
| **Security Rating** | **A (1.0)** | 🛡️ Secure | A |
| **Maintainability Rating** | **A (1.0)** | 🟢 Clean | A |
| **Security Review Rating** | **E (5.0)** | 🔍 Review Needed | E |

---

## 2. Size & Complexity Overview

- **Lines of Code (NCLOC):** `88,932`
  - **TypeScript / React (.tsx, .ts):** `79,664` lines
  - **CSS:** `8,791` lines
  - **XML / Assets:** `477` lines
- **Total Indexed Files:** `410` (224 TypeScript components/hooks, 118 Stylesheets)
- **Cyclomatic Complexity:** `15,128`
- **Cognitive Complexity:** `11,362`
- **Duplicated Lines:** `12.9%` (12,777 lines across 133 files in 1,316 duplicated blocks)
- **Technical Debt:** `8,434 minutes` (~17.5 working days)

---

## 3. Issues Breakdown by Severity & Type

```
Total Issues: 1,760
├── Bugs (290)
│   ├── Blocker: 8
│   ├── Critical: 164
│   └── Major: 118
├── Vulnerabilities: 0
└── Code Smells (1,470)
    ├── Blocker: 0
    ├── Critical: 0
    ├── Major: 578
    ├── Minor: 891
    └── Info: 1
```

---

## 4. Top Critical & Major Bugs (Action Items)

### 🟠 Critical Sorting Bugs (`typescript:S2871`) — 164 Instances

Array `.sort()` is used without an explicit comparator function or with numeric subtraction on string fields, resulting in unexpected lexicographical sorting order.

**Primary Occurrences:**
1. `src/pages/Dashboard/PerformanceDashboard/PerformanceDashboard.tsx` (Lines 385, 763, 772, 850, 926)
   - **Message:** `Provide a compare function that depends on "String.localeCompare", to reliably sort elements alphabetically.`
2. `src/pages/Employee/AddEmployee/AddEmployee.tsx` (Lines 821, 1027)
   - **Message:** `Provide a compare function to avoid sorting elements alphabetically.`
3. Multiple Table Sort Functions across `src/pages/Salary/`, `src/pages/Leave/`, `src/pages/Attendance/`.

**Recommended Fix:**
```typescript
// Before:
list.sort((a, b) => a.name > b.name ? 1 : -1)

// After (Locale-safe & robust):
list.sort((a, b) => (a.name || '').localeCompare(b.name || ''))
```

---

### 🟡 Major Unhandled Promise Returns (`typescript:S6544`) — 118 Instances

`async` / Promise-returning functions are passed to callback props where a synchronous `void` return is expected, leading to unhandled promise rejections.

**Primary Occurrences:**
1. `src/pages/PayrollSettings/GradeMaster/RequiredManPower/RequiredManPower.tsx:238`
2. `src/pages/PayrollSettings/Organization/Company/Company.tsx:345`
3. `src/pages/PayrollSettings/Organization/Branch/Branch.tsx:385`
4. `src/pages/superadmin/Operation/Operation.tsx:294`
5. `src/pages/Salary/Salary/Payslips.tsx:238`
6. `src/pages/PayrollSettings/General/Division/Division.tsx:191`
7. `src/pages/Employee/Employee.tsx:672`

**Recommended Fix:**
```typescript
// Wrap async handlers in void void-call or catch:
onClick={() => { void handleSubmit(); }}
```

---

### 🔴 Malformed XML Asset (`xml:S1778`)

- **File:** `src/assets/logo/Jeevan Tech Noml WF.xml:3`
- **Issue:** Leading invalid characters before `<?xml` declaration.

---

## 5. Security Hotspots (6)

| Risk | File & Line | Description |
| :--- | :--- | :--- |
| 🟡 **MEDIUM** | `src/pages/PayrollSettings/Organization/Branch/Dialog/AddEditBranch.tsx:47` | Regex vulnerable to polynomial backtracking (ReDoS). |
| 🟡 **MEDIUM** | `src/pages/PayrollSettings/Organization/Company/Dialog/AddEditCompany.tsx:55` | Regex vulnerable to polynomial backtracking (ReDoS). |
| 🟡 **MEDIUM** | `src/pages/Dashboard/HrOverview/HrOverview.tsx:605` | Pseudorandom `Math.random()` used for key/ID generation — replace with `crypto.randomUUID()`. |
| 🟡 **MEDIUM** | `src/pages/Employee/Employee.tsx:872` | `Math.random()` used for temporary key generation. |
| 🟡 **MEDIUM** | `src/pages/PayrollSettings/GradeMaster/RequiredManPower/RequiredManPower.tsx:295` | `Math.random()` used for temporary key generation. |
| 🟡 **MEDIUM** | `src/pages/superadmin/RolePermission1/RolePermission.tsx:173` | `Math.random()` used for temporary key generation. |

---

## 6. Code Duplication Findings

- **Duplication Rate:** `12.9%` (Target standard: < 5%)
- **Duplicated Lines:** `12,777` lines
- **Heaviest Areas of Duplication:**
  - Form validation schemas in `src/pages/Employee/AddEmployee/` and `src/pages/Employee/ViewEditEmployee/Dialog/`
  - Table CRUD modals in `src/pages/PayrollSettings/` (Company, Branch, Division, Department, Designation dialogs share ~60% identical boilerplate)
  - Custom Excel/PDF export logic across report pages

---

## 7. Recommended Next Steps

1. **Fix Table `.sort()` comparators** across Performance Dashboard and Employee pages to prevent subtle UI ordering bugs.
2. **Handle async callbacks** in form submission handlers (`void` wrap or proper `.catch()`).
3. **Replace `Math.random()` with `crypto.randomUUID()`** for unique client keys.
4. **Refactor duplicate modal dialogs** in `PayrollSettings` into reusable modal components.
5. **Review Hotspots** in SonarQube UI: [http://localhost:9000/security_hotspots?id=ashok_payroll_client](http://localhost:9000/security_hotspots?id=ashok_payroll_client).

# Salary Module — UI Integration Guide

> **Version:** 1.1  
> **Last Updated:** March 27, 2026  
> **Target Audience:** Frontend/UI Developers & AI Assistants

This guide provides everything you need to integrate the new Salary APIs into the frontend. The backend is fully implemented and ready for consumption.

---

## 📑 Table of Contents

1. [Core Concepts & Rule Changes](#1-core-concepts--rule-changes) (includes conflicts with employee/job flows)
2. [Employee Profile Integration](#2-employee-profile-integration)
3. [Salary Assignment (The Contract)](#3-salary-assignment-the-contract)
4. [Salary Revisions (Hikes & Promotions)](#4-salary-revisions-hikes--promotions)
5. [Adjustments & Loans](#5-adjustments--loans)
6. [IT Declarations & POI](#6-it-declarations--poi)
7. [Payslips & YTD](#7-payslips--ytd)
8. [API Response Formats](#8-api-response-formats)

---

## 1. Core Concepts & Rule Changes

### ⚠️ CRITICAL: Salary must go through Assignment (once the module is in use)

**Canonical source of truth:** `emp_salary_assignment` (+ breakup lines). The employee job record still stores `ctc`, `basic_salary`, and `salary_category_fk`, but those fields are **derived**: the salary service updates them when an assignment is saved. They are **not** independent inputs after someone has an open assignment.

| What you want to change | Where it must happen |
|-------------------------|----------------------|
| CTC / annual package | **Salary Assignment** (new contract) or **Salary Revision** (hike / promotion — creates a new assignment) |
| Salary category (template) | Same as above — **not** via employee job detail alone when locked |
| Basic (and other components) | **Breakup lines** on the assignment (job `basic_salary` is synced from a breakup line whose variable name contains `"basic"`, case-insensitive) |
| One-off bonus / deduction | **Adjustments** API (not the base salary assignment) |
| Administrative correction to salary | **New assignment** (no revision row). Revisions are **only** for hikes / increments / promotion-linked events |

### The Standard API Wrapper
All endpoints return the standard `ApiResponse<T>` wrapper:
```json
{
  "status": "success",
  "message": "Optional message",
  "data": { ... },
  "timestamp": "2026-03-27T10:00:00"
}
```
*Note: The examples below show the `data` payload for brevity.*

### Authentication

All `/api/v1/salary/**` routes require a **Bearer JWT** (same as the rest of the authenticated API). There is no separate salary token.

### Conflicts with existing employee / job flows

This subsection states **exactly** what clashes with older UI assumptions so you can avoid silent bugs.

### Exact employee APIs (where job / salary fields live)

There is **no** separate `.../job-detail` endpoint. Job information (including salary) is embedded in the employee payload under **`jobDetail`**, typed as `JobDetailDTO`.

| Method | Path | Notes |
|--------|------|--------|
| `POST` | `/api/v1/employees` | Full create; `jobDetail` required (`ValidationGroups.FullSave`). Permission: `EMPLOYEE:CREATE`. |
| `PUT` | `/api/v1/employees/{empNo}` | Full update; same body shape as create. Permission: `EMPLOYEE:UPDATE`. |
| `POST` | `/api/v1/employees/draft` | Draft save; relaxed required fields. Permission: `EMPLOYEE:CREATE`. |

Salary-related fields on **`jobDetail`** (when present):

- `ctc` (maps to `emp_job_detail.ctc`)
- `basicSalary` (maps to `emp_job_detail.basic_salary`)
- `salaryCategoryId` (maps to `emp_job_detail.salary_category_fk` → `master_salary_category`)

All other job fields (branch, department, designation, reporting managers, etc.) are **unchanged** by the salary lock and continue to save normally.

### What the backend does today

On **`PUT /api/v1/employees/{empNo}`** (and the same `jobDetail` object on create/draft), the service may still **receive**:

- `jobDetail.ctc`, `jobDetail.basicSalary`, `jobDetail.salaryCategoryId`

**If the employee has an open salary assignment** (`GET /api/v1/salary/assignment/{empNo}/current` returns 200):

- The server **silently ignores** `ctc`, `basicSalary`, and `salaryCategoryId` on job detail save. There is **no error** — the request still succeeds for other fields.
- **UI responsibility:** Do not show editable salary/category fields in Add/Edit Employee (or show them read-only with copy: “Managed in Salary module”) when an open assignment exists. Rely on `GET .../assignment/{empNo}/current` (or a 404 if none yet) to decide.

**If the employee has no open assignment** (e.g. legacy employee, not yet “migrated” in the salary UI):

- Job detail salary fields **still apply** as before. HR can keep using the old form until they create the first formal assignment in the Salary module (forward-only migration; no bulk backfill).

### Summary checklist for UI

1. **Detect lock:** `GET /api/v1/salary/assignment/{empNo}/current` → 200 means **locked** for job-detail salary edits; 404 means **legacy path still allowed**.
2. **Route users:** Compensation changes → **Assignment** or **Revision** screens, not employee job form.
3. **Expect sync:** After assignment save, job detail `ctc` / category / basic may update — refresh employee payload if you show those anywhere outside Salary.

### Optional: IT declaration read-only path

- **GET** `/api/v1/salary/it-declaration?empNo={empNo}&fy=2025-2026` returns an existing declaration (404 if missing).
- **POST** `/api/v1/salary/it-declaration?empNo=...&fy=...` creates a **DRAFT** if missing (idempotent “open form” helper). Use whichever fits your navigation (list vs wizard).

---

## 2. Employee Profile Integration

### Row-Menu Actions
In the Employee List or Employee Profile view, you should add new actions (gated by RBAC permissions):

1. **Salary Details** → Navigates to `/salary/assignment?empNo={empNo}`
2. **Payslips** → Navigates to `/salary/payslips?empNo={empNo}`
3. **Loans** → Navigates to `/salary/loans?empNo={empNo}`

---

## 3. Salary Assignment (The Contract)

The Salary Assignment is the canonical source of truth for what an employee earns from a specific date.

### 3.1 List assignments (admin / filters)

**GET** `/api/v1/salary/assignment?empNo={optional}&status={optional}&page=0&size=20`

Returns a paginated `data` object with `content`, `totalElements`, etc. Use for roster or HR dashboards.

### 3.2 Fetch Current Assignment
**GET** `/api/v1/salary/assignment/{empNo}/current`

Use this to populate the main salary view for an employee. **404** if no active assignment (employee still on legacy job-detail-only salary).

### 3.3 Fetch Assignment History
**GET** `/api/v1/salary/assignment/{empNo}/history`

Returns an array of assignments sorted by `effectiveDate` descending. Useful for timeline views.

### 3.4 Create New Assignment
**POST** `/api/v1/salary/assignment`

**Payload:**
```json
{
  "empNo": "EMP001",
  "salaryCategoryId": 1,
  "effectiveDate": "2026-04-01",
  "ctcAnnual": 1200000.00,
  "grossMonthly": 100000.00,
  "netMonthly": 95000.00,
  "breakups": [
    {
      "variableId": 1,
      "lineType": "EARNING",
      "amount": 50000.00
    },
    {
      "variableId": 2,
      "lineType": "DEDUCTION",
      "amount": 5000.00
    }
  ]
}
```
*Note: `lineType` must be strictly `"EARNING"` or `"DEDUCTION"`. The backend validates this against the master variable type.*

### 3.5 Update open assignment

**PUT** `/api/v1/salary/assignment/{id}`

Only allowed while the assignment is the **current open** row (`effectiveTo` is null). Closed history rows cannot be edited.

### 3.6 Approve assignment (maker–checker hook)

**PUT** `/api/v1/salary/assignment/{id}/approve`

Use if your process separates draft vs approved; the backend records approver context when available.

---

## 4. Salary Revisions (Hikes & Promotions)

Revisions are used **only** for business events like hikes or promotions. Creating a revision automatically closes the current assignment and creates a new one with proportionally scaled breakups.

### 4.1 Fetch Revision History
**GET** `/api/v1/salary/revision/{empNo}`

### 4.2 Create Revision
**POST** `/api/v1/salary/revision`

**Payload:**
```json
{
  "empNo": "EMP001",
  "revisionDate": "2026-04-01",
  "payoutMonth": "2026-04",
  "revisedMonthlyCtc": 110000.00,
  "remarks": "Annual increment 10%"
}
```
*Note: The backend automatically calculates the `hikePct`, `previousMonthlyCtc`, and scales the existing salary breakups to match the new `revisedMonthlyCtc`. You do not need to send the full breakup array here.*

---

## 5. Adjustments & Loans

### 5.1 Ad-Hoc Adjustments (Incentives/Deductions)
Used for one-off bonuses, penalties, or arrears.

- **List:** `GET /api/v1/salary/adjustments?empNo={empNo}&payMonth=2026-04` (Paginated)
- **Create:** `POST /api/v1/salary/adjustments`
  ```json
  {
    "empNo": "EMP001",
    "variableId": 5,
    "amount": 5000.00,
    "effectiveDate": "2026-04-15",
    "payMonth": "2026-04",
    "remarks": "Project completion bonus"
  }
  ```

### 5.2 Loans & Advances
Creating a loan automatically generates the monthly EMI repayment schedule.

- **List:** `GET /api/v1/salary/loans?empNo={empNo}` (Paginated)
- **Create:** `POST /api/v1/salary/loans`
  ```json
  {
    "empNo": "EMP001",
    "loanTypeLookupId": 10,
    "branchId": 1,
    "principal": 50000.00,
    "sanctionedDate": "2026-04-01",
    "totalInstallments": 10,
    "emiAmount": 5000.00,
    "interestRate": 0,
    "firstPayMonth": "2026-04",
    "remarks": "Medical emergency"
  }
  ```
- **View Schedule:** `GET /api/v1/salary/loans/{id}/schedule`
  Returns the auto-generated list of `EmpLoanRepayment` rows.

---

## 6. IT Declarations & POI

Financial years must always be passed in the format `YYYY-YYYY` (e.g., `"2025-2026"`).

### 6.1 IT Declaration
- **Get/Initialize:** `POST /api/v1/salary/it-declaration?empNo={empNo}&fy=2025-2026`
  *UI Tip: Always use this POST endpoint to load the form. If a declaration doesn't exist, it creates a blank DRAFT and returns it. If it exists, it just returns it.*
- **Update Draft:** `PUT /api/v1/salary/it-declaration/{id}`
  ```json
  {
    "section80c": 150000,
    "section80cDetail": {
      "lic": 50000,
      "ppf": 100000
    },
    "hraRentMonthly": 15000,
    "landlordPan": "ABCDE1234F"
  }
  ```
- **Workflow:** `PUT .../{id}/submit`, `PUT .../{id}/approve`, `PUT .../{id}/reject` (requires `{"remarks": "..."}`)

### 6.2 Proof of Investment (POI) Uploads
- **List:** `GET /api/v1/salary/poi?empNo={empNo}&fy=2025-2026`
- **Upload:** `POST /api/v1/salary/poi` (Content-Type: `multipart/form-data`)
  - Form fields: `empNo`, `fy`, `section`, `docTypeLookupId`, `declarationId`, `amountClaimed`, `remarks`, `file`
- **Workflow:** `PUT .../{id}/verify`, `PUT .../{id}/reject`

---

## 7. Payslips & YTD

### 7.1 Manual Payslips
*Note: Auto-generation is deferred. Phase 1 relies on manual entry.*

- **List:** `GET /api/v1/salary/payslips?empNo={empNo}`
- **Get Detail:** `GET /api/v1/salary/payslips/{empNo}/{month}` (Month format: `YYYY-MM`)
- **Create:** `POST /api/v1/salary/payslips`
  ```json
  {
    "empNo": "EMP001",
    "payMonth": "2026-04",
    "header": {
      "workingDays": 30,
      "lopDays": 0,
      "paidDays": 30,
      "grossEarnings": 100000,
      "totalDeductions": 5000,
      "netPay": 95000
    },
    "lines": [
      { "variableId": 1, "variableName": "Basic", "lineType": "EARNING", "amount": 50000 },
      { "variableId": 2, "variableName": "PF", "lineType": "DEDUCTION", "amount": 5000 }
    ]
  }
  ```

### 7.2 YTD (Year-To-Date)
Aggregates data dynamically from published payslips for the given Financial Year.

- **Get YTD:** `GET /api/v1/salary/ytd?empNo={empNo}&fy=2025-2026`
  Returns `grossYtd`, `deductionsYtd`, `netYtd`, `pfEmployeeYtd`, and `payslipCount`.

---

## 8. API Response Formats

### Pagination
List endpoints (like `/assignment`, `/adjustments`, `/loans`, `/payslips`) return a paginated structure inside the `data` object:
```json
{
  "content": [ ... array of items ... ],
  "totalElements": 42,
  "totalPages": 3,
  "currentPage": 0,
  "pageSize": 20
}
```
*UI Tip: Pass `?page=0&size=20` as query parameters to control pagination.*

### Lookup Dependencies
Several endpoints require IDs from the `master_common_lookup` table. Ensure your lookup service fetches these categories:
- `LOAN_TYPE` (for creating loans)
- `POI_DOC_TYPE` (for uploading POI)

### RBAC Permissions
If a user's UI actions fail with a 403 Forbidden, ensure they have the correct RBAC role. The new entities are:
`SALARY_ASSIGNMENT`, `SALARY_REVISION`, `SALARY_ADJUSTMENT`, `LOAN`, `PAYSLIP`, `IT_DECLARATION`, `POI`, `IT_STATEMENT`, `YTD_REPORT`.

**Note:** Some older controllers use `@PreAuthorize`; many salary routes rely on **authenticated JWT only** until method-level security is enabled globally. Do not assume every salary button maps 1:1 to an enforced permission in all environments — still align UI visibility with the matrix in `SALARY_IMPLEMENTATION.md` §7.3 for a consistent product.

### Deferred / placeholder endpoints (do not wire as primary flows yet)

| Area | Status |
|------|--------|
| Bulk payslip **generate** | Deferred (no calculation engine) |
| Payslip **PDF** download by id | Not implemented as binary stream in this phase |
| YTD / IT **export** (xlsx/pdf) | JSON placeholders or messages only |
| IT statement / Form 16 **PDF** | Deferred |

### Is this guide “enough”?

It is **sufficient to build the main screens** (assignment, revision, adjustments, loans, IT/POI, manual payslip, YTD). Add your own **field-level validation** (required breakups, min amounts) and **empty states** (no assignment → prompt “Assign salary” + explain legacy job detail still applies until then).

---

## Quick reference: New vs updated behavior

| Topic | New | Updated / conflicting |
|-------|-----|------------------------|
| Salary module APIs | All `/api/v1/salary/**` | — |
| Where CTC/category/basic are edited | Assignment (+ revision for hikes) | Employee job detail **ignored** when open assignment exists |
| Job detail API | Unchanged contract | **Silent ignore** of salary fields when locked |
| Source of truth | `emp_salary_assignment` | Job detail salary fields are **denormalized** copies |

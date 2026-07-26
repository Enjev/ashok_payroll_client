# Salary Adjustment Page — Integration & Logic Guide

> **Status:** Draft / Proposed  
> **Last Updated:** April 11, 2026  
> **Primary Goal:** Document the new Salary Adjustment page featuring both Single and Bulk upload capabilities.

---

## 📑 Overview

The **Salary Adjustment** page allows HR/Payroll admins to manage ad-hoc incentives, bonuses, deductions, and penalties. Unlike "Salary Assignment" (which is periodic/recurring), Adjustments are typically **one-off events** tied to a specific **Pay Month**.

### Navigation Location
- **Main Menu:** Salary
- **Sub-Page:** Adjustments (e.g., `/salary/adjustments`)

---

## 1. UI Components & Features

The page should consist of the following main sections:

### 1.1 Filter & Summary Bar
- **Pay Month Filter:** (Default: Current month) Select YYYY-MM to view adjustment roster for that payroll cycle.
- **Search:** Search by Employee Name or ID.
- **Summary Cards:** 
  - **Total Incentives:** Sum of all active "Earning" adjustments for the selected month.
  - **Total Deductions:** Sum of all active "Deduction" adjustments for the selected month.

### 1.2 Action Buttons
- **(+) Add Adjustment:** Opens a modal for single employee adjustment.
- **(↑) Bulk Upload:** Opens the Excel/CSV upload dialog.
- **(↓) Download Template:** Downloads a pre-formatted Excel template for bulk entry.

### 1.3 Adjustments Roster (Table)
| Employee | Variable | Type | Amount | Effective Date | Remarks | Actions |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| EMP001 - John Doe | Project Bonus | Incentive | 5,000.00 | 15-Apr-2026 | Project Alpha completion | [Edit] [Delete] |
| EMP002 - Jane Smith | Penalty | Deduction | 500.00 | 10-Apr-2026 | Late laptop return | [Edit] [Delete] |

---

## 2. Integration Logic (API)

### 2.1 Single Employee Adjustment
**Endpoint:** `POST /api/v1/salary/adjustments`

**Corrected Data Format:**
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
> [!IMPORTANT]
> **Mistake Correction:** The original guide may have implied `payMonth` is optional. For payroll processing, `payMonth` is **mandatory** (format: `YYYY-MM`). The `effectiveDate` is for audit/context, but `payMonth` determines which payslip the adjustment appears on.

### 2.2 Bulk Upload Logic
**Endpoint:** `POST /api/v1/salary/adjustments/bulk` (Proposed)

**Payload:** `multipart/form-data` with `file` (xlsx/csv).

**Excel Template Structure:**
| emp_no | variable_id | amount | effective_date | pay_month | remarks |
| :--- | :--- | :--- | :--- | :--- | :--- |
| EMP001 | 5 | 5000 | 2026-04-15 | 2026-04 | Bonus |
| EMP042 | 12 | 1000 | 2026-04-10 | 2026-04 | Reimbursement |

**Validation Rules:**
1. **Employee Validation:** All `emp_no` must exist in `emp_master`.
2. **Variable Validation:** `variable_id` must exist and be active in `master_variable`.
3. **Month Lock:** If the payroll for the specified `payMonth` is already "Locked" or "Published", the upload should be rejected.

---

## 3. Data Dictionary for UI

| Field | UI Component | Source / Options | Validation |
| :--- | :--- | :--- | :--- |
| **Employee** | Search/Select | `/api/v1/employees/search` | Required |
| **Adjustment Type** | Dropdown | `/api/v1/salary-variables` (filtered by active) | Required |
| **Amount** | Number Input | - | Min 0.01, Required |
| **Effective Date** | Date Picker | - | Required |
| **Pay Month** | Month Picker | - | Format: YYYY-MM, Required |
| **Remarks** | Text Area | - | Max 500 chars |

---

## 4. Key Logic Notes

- **One-off Nature:** Adjustments are NOT recurring. If a user wants a recurring deduction (like a loan EMI), they should use the **Loans** module.
- **Taxation:** All adjustments are considered "Other Earnings" or "Other Deductions" and will be included in the Gross/Net calculation for the respective Pay Month.
- **Deactivation:** Adjustments can be soft-deleted (`isActive = false`) if created in error, provided the payroll is not yet processed.

---

## 5. Summary of API Methods

| Method | Path | Description |
| :--- | :--- | :--- |
| `GET` | `/api/v1/salary/adjustments` | Fetch adjustments (filter by `empNo`, `payMonth`) |
| `POST` | `/api/v1/salary/adjustments` | Create single adjustment |
| `PUT` | `/api/v1/salary/adjustments/{id}` | Edit an existing adjustment (Amount, Date, Remarks only) |
| `DELETE` | `/api/v1/salary/adjustments/{id}` | Deactivate an adjustment |
| `POST` | `/api/v1/salary/adjustments/bulk` | (Future) Upload multiple adjustments via Excel |

---

## 6. API Analysis (Inventory & Gaps)

### 6.1 ✅ Existing (Ready to Use)
- **`GET /api/v1/salary/adjustments`**: Fetches filtered adjustments. Essential for the roster.
- **`POST /api/v1/salary/adjustments`**: Single record creation. Essential for the manual "Add" flow.
- **`PUT /api/v1/salary/adjustments/{id}`**: Updates amount/remarks. Essential for corrections.
- **`DELETE /api/v1/salary/adjustments/{id}`**: Soft-deletes records. Essential for cleanup.

### 6.2 ❌ Missing (Needed for Page Completion)
1. **`POST /api/v1/salary/adjustments/bulk`**: **CRITICAL**. Currently, there is no backend endpoint to swallow an Excel/CSV file and process multiple employee adjustments at once.
2. **`GET /api/v1/salary/adjustments/template`**: **HIGH**. Required so users can download a standard file with correct `variableId` references before uploading.
3. **`GET /api/v1/salary/adjustments/stats`**: **MEDIUM**. A summary endpoint to return `totalIncentive` and `totalDeduction` for a given `payMonth` (avoiding client-side math on large datasets).
4. **`GET /api/v1/common-lookup?category=ADJUSTMENT_TYPE`**: (Or equivalent) API to fetch which master variables are valid for ad-hoc adjustments (e.g., filtering out base salary variables like PF or HRA).

### 6.3 ⚠️ Unwanted / Redundant / Mistaken Logic
1. **Loose JSON Body**: The current `POST /api/v1/salary/adjustments` uses a generic `Map<String, Object>` in the controller. This should be refactored to a `SalaryAdjustmentRequestDTO` for better validation and API documentation (Swagger).
2. **`effectiveDate` vs `payMonth` Overlap**: In the initial guides, there was confusion between these two. 
   - **Unwanted Logic:** Allowing an adjustment to be created *without* a `payMonth`. 
   - **Correct Logic:** `payMonth` is the strictly required driver for payroll; `effectiveDate` should be treated as metadata only.
3. **Ghost Edits**: The `PUT` method currently allows updating `amount` but not the `variableId`. If a user selected "Bonus" instead of "Arrears" by mistake, they must delete and recreate. This is acceptable for integrity but should be clearly messaged.

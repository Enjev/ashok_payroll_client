# Payroll Salary Module — Implementation Plan

## What Already Exists

| Module | Status | Location |
|--------|--------|----------|
| Variable (salary components) | ✅ Done | `PayrollSettings/Variable` |
| Salary Category (template/structure) | ✅ Done | `PayrollSettings/SalaryCategory` |
| Salary Category assignment on employee | ✅ Done | `AddEmployeeModal` L2118, `EditEmployeeModal` |
| Salary search/list page | 🔁 Replace | `pages/Salary/salary.tsx` — dummy page, to be fully rebuilt |

> **Note:** Salary Calculation engine (PF, ESI, TDS, professional tax slabs) is **deferred** — must follow Indian statutory structure (Indian Income Tax slabs, 12% PF, ESI 0.75%/3.25%, state-wise Prof Tax). Implement after all data-entry modules are done.

---

## Modules To Build

---

### 1. Employee Salary Assignment (`/salary/assignment`)

**Purpose:** Auto-populate CTC breakup from the salary category already linked to the employee. Admin can override individual component amounts before saving.

---

#### What already exists in the backend

| Entity | Field | Meaning |
|--------|-------|---------|
| `EmpJobDetail` | `salary_category_fk` | Category assigned at hire/edit |
| `EmpJobDetail` | `ctc` | Annual CTC stored on the job record |
| `EmpJobDetail` | `basic_salary` | Basic salary stored on the job record |
| `MasterSalaryCategory` | `salaryStructures` | List of variable + value rows for this category |
| `MasterSalaryStructure` | `variable_id`, `value` | Variable FK + amount/percentage stored |
| `MasterVariable` | `type` | 0=Salary, 1=Incentive, 2=Deduction |

> **Gap to fix in `MasterSalaryStructure`:** `value` field has no `value_type` flag to distinguish FLAT amount from PERCENTAGE of CTC/Basic. Add `value_type` column (0=FLAT, 1=% of CTC, 2=% of Basic) before implementing auto-split.

---

#### Auto-population Flow

```
Employee selected
    ↓
API fetches EmpJobDetail → reads salary_category_fk + ctc
    ↓
API fetches MasterSalaryCategory.salaryStructures[]
    ↓
For each structure row:
    if value_type = FLAT        → amount = value
    if value_type = % of CTC   → amount = (value / 100) × (ctc / 12)
    if value_type = % of Basic → amount = (value / 100) × basic_salary
    ↓
Return pre-filled breakup to frontend
    ↓
Admin reviews / adjusts individual amounts
    ↓
Save → EMP_SALARY_ASSIGNMENT + EMP_SALARY_BREAKUP
```

---

#### UI Behaviour

```
Step 1 — Select Employee (search by emp no / name)
         ↳ Auto-fills: Salary Category (readonly), Current CTC, Basic
         
Step 2 — Effective Date (datepicker)

Step 3 — Breakup table (auto-populated, editable):
  Variable Name        | Type    | Value Type  | Amount (₹/month) [editable]
  ─────────────────────|─────────|─────────────|──────────────────────────
  BASIC                | Salary  | % of Basic  | ₹ XX,XXX
  HRA                  | Salary  | % of Basic  | ₹ XX,XXX
  CONVEYANCE ALLOWANCE | Salary  | FLAT        | ₹ 1,600
  MEDICAL REIMB.       | Salary  | FLAT        | ₹ 1,250
  SPECIAL ALLOWANCE    | Salary  | % of CTC    | ₹ XX,XXX
  PF (Employee)        | Deduct  | % of Basic  | ₹ 1,800
  ─────────────────────|─────────|─────────────|──────────────────────────
  Gross Monthly                               | ₹ XX,XXX  (auto-sum Salary)
  Total Deductions                            | ₹ XX,XXX  (auto-sum Deduct)
  Net Monthly                                 | ₹ XX,XXX  (Gross - Deductions)
```

---

#### DB Schema

**`MASTER_SALARY_STRUCTURE` — add one column:**
```
value_type   int   ← 0=FLAT, 1=% of CTC, 2=% of Basic  (default 0)
```

**`EMP_SALARY_ASSIGNMENT`**
```
id, emp_no (FK), salary_category_id (FK), effective_date,
ctc_annual, ctc_monthly, basic_monthly, gross_monthly, net_monthly,
status (ACTIVE/REVISED), created_by, created_at, updated_by, updated_at
```

**`EMP_SALARY_BREAKUP`**
```
id, assignment_id (FK), variable_id (FK), variable_name,
value_type, computed_amount, override_amount,
effective_amount (= override_amount ?? computed_amount),
line_type (EARN/DED),
sort_order
```

---

#### APIs

```
GET    /api/v1/salary/assignment?empNo=&page=&size=
GET    /api/v1/salary/assignment/{empNo}/current
GET    /api/v1/salary/assignment/preview?empNo=     ← auto-populate preview (no save)
POST   /api/v1/salary/assignment                    ← save confirmed breakup
PUT    /api/v1/salary/assignment/{id}               ← edit/override amounts
GET    /api/v1/salary/assignment/{empNo}/history    ← all past assignments
```

> **Preview endpoint** returns the computed breakup for review without persisting — frontend calls this on employee select before the admin confirms.

---

### 2. Salary Revision / Increment & Promotion (`/salary/revision`)

**Purpose:** Per-employee CTC revision history with timeline chart. Accessed from employee profile or admin list.

**UI Layout (from reference screenshot):**
```
┌─ Summary card ────────────────────────────────────────────┐
│  Duration since last revision: X year Y days              │
│  ┌─ Last Revision Period ─┐  ┌─ Last Revision % ─────┐   │
│  │  2025-07-01            │  │  +8%                   │   │
│  └───────────────────────┘  └───────────────────────┘    │
└────────────────────────────────────────────────────────────┘

CTC Revision Timeline [line chart — date vs monthly CTC ₹]

CTC Revision Details [table]
  Last Revision Date | Payout Month | Revised Monthly CTC ₹
  | Previous Monthly CTC ₹ | Duration between revisions
  | Revision Difference Amount ₹ | Percentage (+X%)
```

**Fields (Add/Edit modal):**
```
Revision Date, Payout Month, Revised Monthly CTC,
Previous Monthly CTC (auto-filled from current), Remarks
```

**DB Table: `EMP_SALARY_REVISION`**
```
id, emp_no, revision_date, payout_month,
revised_monthly_ctc, previous_monthly_ctc, hike_pct (computed),
remarks, created_by, created_at
```

**APIs:**
```
GET    /api/v1/salary/revision/{empNo}           ← full history + summary
POST   /api/v1/salary/revision
PUT    /api/v1/salary/revision/{id}
DELETE /api/v1/salary/revision/{id}
```

---

### 3. Incentive & Deduction (`/salary/adjustments`)

**Purpose:** Bulk or individual incentive/deduction entry filtered by org hierarchy. Applied to a specific effective date.

**UI Layout (from reference screenshot):**

**Filter Bar (Row 1):** Category | Division | Department | Gender
**Filter Bar (Row 2):** Designation | Salary Type | Residency | Emp.No.
**Entry Row:** Variable Type | Variable Name | Amount | Date (datepicker)
**[Submit] button**

**Grid columns:** ☐ | Emp.No. | Name | Date | Amount | Variable Type | Variable Name

**DB Table: `EMP_INCENTIVE_DEDN` (matches HR.xlsx schema)**
```
ID       int
Empid    int          ← emp_no FK
Vtypeid  int          ← variable type (Incentive=1 / Deduction=2)
Varid    int          ← variable_id FK
Amt      decimal(9,1)
Edate    datetime     ← effective date
CBY      int          ← created_by
Cdate    datetime
MBY      int          ← modified_by
Mdate    datetime
nAct     int          ← status (1=Active, 0=Inactive)
```

**APIs:**
```
GET    /api/v1/salary/adjustments?category=&division=&dept=&gender=&designation=&salaryType=&residency=&empNo=&page=
POST   /api/v1/salary/adjustments          ← single or bulk array
PUT    /api/v1/salary/adjustments/{id}
DELETE /api/v1/salary/adjustments/{id}
```

---

### 4. Loans & Advances (`/salary/loans`)

**Purpose:** Track employee loans with EMI deduction schedule.

**Fields:**
```
Employee, Loan Type (Advance / Personal Loan / Vehicle Loan)
Principal Amount, Sanctioned Date, Total Installments
Monthly EMI (auto = principal / installments), Interest Rate (optional)
Disbursed Date, Status (Active / Closed / Foreclosed)
```

**DB Table: `EMP_LOAN`**
```
id, emp_no, loan_type, principal, sanctioned_date,
total_installments, emi_amount, interest_rate,
disbursed_date, outstanding_balance, status, created_by, created_at
```

**DB Table: `EMP_LOAN_REPAYMENT`**
```
id, loan_id, pay_month, emi_amount, principal_paid, interest_paid,
outstanding_after, status (PENDING/DEDUCTED)
```

**APIs:**
```
GET    /api/v1/salary/loans?empNo=&status=&page=
POST   /api/v1/salary/loans
PUT    /api/v1/salary/loans/{id}
GET    /api/v1/salary/loans/{id}/schedule
PUT    /api/v1/salary/loans/{id}/close
```

---

### 5. IT Declaration (`/salary/it-declaration`)

**Purpose:** Employee submits investment declarations to reduce TDS.

**Fields:**
```
Financial Year, Employee
80C: LIC, PPF, ELSS, Home Loan Principal, Tuition Fees  (max ₹1.5L)
80D: Health Insurance (self / parents)
HRA: Rent paid/month, Landlord PAN
Home Loan Interest (Sec 24b)
NPS (80CCD), Others
Total Declared, Max Exemption, Taxable Income (computed display)
Declaration Status: DRAFT / SUBMITTED / APPROVED / REJECTED
```

**DB Table: `EMP_IT_DECLARATION`**
```
id, emp_no, financial_year, section_80c, section_80d,
hra_rent_monthly, landlord_pan, home_loan_interest,
nps_80ccd, other_deductions, total_declared,
status, submitted_at, approved_by, approved_at
```

**APIs:**
```
GET    /api/v1/salary/it-declaration?empNo=&fy=
POST   /api/v1/salary/it-declaration
PUT    /api/v1/salary/it-declaration/{id}
PUT    /api/v1/salary/it-declaration/{id}/submit
PUT    /api/v1/salary/it-declaration/{id}/approve   ← Payroll Admin only
```

---

### 6. Proof of Investment (`/salary/poi`)

**Purpose:** Upload documents to support IT declaration claims.

**Fields:**
```
Employee, Financial Year, Declaration Section
Document Type (LIC receipt, PPF passbook, Rent receipt, etc.)
Amount Claimed, File Upload (PDF/JPG), Remarks
Status: PENDING / VERIFIED / REJECTED
```

**DB Table: `EMP_POI`**
```
id, emp_no, financial_year, declaration_id (FK nullable),
section, doc_type, amount_claimed,
file_url (GCS path), remarks, status,
verified_by, verified_at, created_at
```

**APIs:**
```
GET    /api/v1/salary/poi?empNo=&fy=
POST   /api/v1/salary/poi          (multipart/form-data)
PUT    /api/v1/salary/poi/{id}/verify
PUT    /api/v1/salary/poi/{id}/reject
```

---

### 7. Payslips (`/salary/payslips`)

**Purpose:** View monthly payslip per employee. Generate is admin-only; employees view published slips.

**UI Layout (from reference screenshot):**
```
Tabs: [Payslip] [Reimb. Payslip]
                                    [⬇ Download]  [Month selector ▼]

┌─ Earnings ──────────────────┐  ┌─ Deductions ─────────────────┐  ┌─ Employee Details ──────────────┐
│                  Amount (₹) │  │                  Amount (₹)  │  │  Employee No    Name            │
│ BASIC                       │  │ PF               1,800.00    │  │  Bank           Bank Account No │
│ HRA                         │  │                              │  │  Joining Date   PF No           │
│ CONVEYANCE ALLOWANCE 1,600  │  │                              │  ├─────────────────────────────────┤
│ MEDICAL REIMB.       1,250  │  │                              │  │  Net Pay for [Month]            │
│ SPECIAL ALLOWANCE           │  │                              │  │  ₹ XX,XXX                       │
│ Total                       │  │ Total                        │  │  Rupees ... Only                │
└─────────────────────────────┘  └──────────────────────────────┘  └─────────────────────────────────┘
```

**DB Table: `EMP_PAYSLIP`**
```
id, emp_no, pay_month, working_days, lop_days, paid_days,
gross_earnings, total_deductions, net_pay,
tds_deducted, pf_employee, esi_employee,
pdf_url (GCS), status (DRAFT/PUBLISHED/LOCKED),
generated_at, published_by
```

**DB Table: `EMP_PAYSLIP_LINE`**
```
id, payslip_id, variable_id, variable_name,
line_type (EARN/DED), amount
```

> **Salary Calculation is deferred** — payslip generation requires the Indian statutory engine (PF, ESI, Prof Tax, TDS slabs). Store manually entered amounts until engine is ready.

**APIs:**
```
GET    /api/v1/salary/payslips?empNo=&month=&page=
GET    /api/v1/salary/payslips/{empNo}/{month}
POST   /api/v1/salary/payslips/generate     ← Payroll Admin, bulk (deferred)
GET    /api/v1/salary/payslips/{id}/pdf
PUT    /api/v1/salary/payslips/{id}/publish
```

---

### 8. YTD Reports (`/salary/ytd`)

**Purpose:** Year-to-date month-wise statement for a financial year (Apr–Mar).

**UI Layout (from reference screenshot):**
```
Tabs: [YTD Statement] [PF YTD Statement]
                                    [⬇ Download]  [Apr YYYY - Mar YYYY ▼]

YTD Summary table:
  Item | Total ₹ | Apr | May | Jun | Jul | Aug | Sep | Oct | Nov | Dec | Jan | Feb | Mar

▼ Income
    Basic
    HRA
    Conveyance Allowance
    Medical Reimbursement
    Special Allowance
    Gross

▼ Deduction
    PF
    Prof Tax
    Total Deductions

▼ Days
    Emp Effective Workdays
    Days In Month

▼ Net Pay
```

> No separate table — derived from `EMP_PAYSLIP` + `EMP_PAYSLIP_LINE`.

**APIs:**
```
GET  /api/v1/salary/ytd?empNo=&fy=
GET  /api/v1/salary/ytd/pf?empNo=&fy=                  ← PF YTD tab
GET  /api/v1/salary/ytd/export?empNo=&fy=&format=xlsx|pdf
GET  /api/v1/salary/ytd/summary?fy=                     ← all employees (Admin)
```

---

### 9. IT Statement (`/salary/it-statement`)

**Purpose:** Form 16 / IT computation statement for tax filing.

**Fields (computed, read-only):**
```
Financial Year, Employee, PAN
Gross Salary (from YTD), Standard Deduction (₹50,000)
Exemptions: HRA, LTA
Deductions: 80C, 80D, NPS, Home Loan Interest
Taxable Income, Tax Slab breakup
TDS Deducted (from payslips), Balance Tax / Refund
Download as Form 16 PDF
```

> No separate table — derived from `EMP_IT_DECLARATION` + `EMP_PAYSLIP`.
> **Tax slab computation is deferred** pending Indian tax structure implementation.

**APIs:**
```
GET  /api/v1/salary/it-statement?empNo=&fy=
GET  /api/v1/salary/it-statement/pdf?empNo=&fy=        ← Form 16
GET  /api/v1/salary/it-statement/summary?fy=            ← bulk (Admin)
```

---

## Frontend Page Structure

```
src/pages/Salary/
  Assignment/
    SalaryAssignment.tsx
    dialogs/AssignSalaryModal.tsx
  Revision/
    SalaryRevision.tsx
    dialogs/RevisionModal.tsx
  Adjustments/
    SalaryAdjustments.tsx
    dialogs/AdjustmentModal.tsx
  Loans/
    Loans.tsx
    dialogs/LoanModal.tsx
    dialogs/RepaymentScheduleModal.tsx
  Payslips/
    Payslips.tsx
    dialogs/ViewPayslipModal.tsx
  YTD/
    YTDReport.tsx
  ITDeclaration/
    ITDeclaration.tsx
    dialogs/ITDeclarationModal.tsx
  POI/
    ProofOfInvestment.tsx
    dialogs/POIUploadModal.tsx
  ITStatement/
    ITStatement.tsx
```

---

## Permission Entities (RBAC)

| Entity | Operations |
|--------|-----------|
| `SALARY_ASSIGNMENT` | VIEW, CREATE, EDIT |
| `SALARY_REVISION` | VIEW, CREATE, APPROVE |
| `SALARY_ADJUSTMENT` | VIEW, CREATE, EDIT, DELETE |
| `LOAN` | VIEW, CREATE, EDIT, CLOSE |
| `PAYSLIP` | VIEW_OWN, VIEW_ALL, GENERATE, PUBLISH |
| `IT_DECLARATION` | VIEW_OWN, VIEW_ALL, SUBMIT, APPROVE |
| `POI` | VIEW_OWN, VIEW_ALL, UPLOAD, VERIFY |
| `IT_STATEMENT` | VIEW_OWN, VIEW_ALL, EXPORT |
| `YTD_REPORT` | VIEW_OWN, VIEW_ALL, EXPORT |

> Employees see only their own records via `VIEW_OWN`. Payroll Admin + HR Admin use `VIEW_ALL`.
> Employee list row menu should show **Salary**, **Payslip**, **Loans** actions gated by these permissions.

---

## Global Payroll Verification (One-Time Check)

### Current Status vs Global Payroll Baseline

| Area | Status | Notes |
|------|--------|-------|
| Core earnings/deductions data model | ✅ Ready | Covered by assignment, breakup, adjustment, payslip line tables |
| Employee self-service + admin override | ✅ Ready | VIEW_OWN and VIEW_ALL model is defined |
| Payslip and YTD reporting layout | ✅ Ready | UI structure aligns with payroll statement expectations |
| India payroll calculation engine | ⏸ Deferred | Correctly deferred pending statutory implementation |
| Multi-country compliance rules | ❌ Missing | No country-specific rule engine/versioning yet |
| Multi-currency payroll support | ❌ Missing | Currency code and FX conversion model not defined |
| Legal entity and country tax IDs | ⚠ Partial | Needs legal_entity_id, country_code, tax_registration fields |
| Payroll calendar + cut-off controls | ❌ Missing | Need pay_group, payroll_cycle, lock_date, processing_status |
| Retro pay and off-cycle payroll | ❌ Missing | Need explicit retro adjustments and off-cycle run APIs |
| Approval workflow + maker-checker | ⚠ Partial | Approve exists for some modules, not full run-level workflow |
| Audit/compliance traceability | ⚠ Partial | Created/updated exists, but no payroll-run audit trail table |
| Data privacy and retention controls | ❌ Missing | Need retention policy, masking, and document purge rules |

### Required Additions for Global-Ready Design

1. Add payroll run tables: PAYROLL_RUN, PAYROLL_RUN_EMPLOYEE, PAYROLL_RUN_AUDIT.
2. Add legal entity fields: legal_entity_id, country_code, currency_code on salary and payslip records.
3. Add payroll calendar config: pay_group, cycle_type, period_start, period_end, cut_off_date, lock_date.
4. Add retro/off-cycle support: adjustment_reason, source_period, off_cycle_flag.
5. Add compliance versioning: rule_set_code, rule_version, effective_from, effective_to.
6. Add maker-checker at payroll run level: DRAFT -> REVIEWED -> APPROVED -> PUBLISHED.
7. Add security controls: PII masking in API responses and retention/purge schedule for proofs/docs.

### Verification Result

Current MD is strong for India-first payroll module planning and matches provided UI references.
For global payroll implementation, complete the seven additions above before payroll processing goes live.

---

## Build Order (Suggested)

1. **DB migrations** — 8 new tables (Assignment, Breakup, Revision, Adjustment, Loan, Repayment, IT Declaration, POI, Payslip, Payslip Line)
2. **API** — Assignment → Adjustment → Loans → Payslip Generate → YTD → IT Declaration → POI → IT Statement
3. **Frontend** — Assignment → Revision → Adjustments → Loans → Payslips → YTD → IT Declaration → POI → IT Statement
4. **Employee list menu** — Add Salary / Payslip / Loan shortcut actions
5. **RBAC** — Register new permission entities in `populate_entity_operations.sql`

# Bank, cash, ESI and PF files

[Payroll Documents](/reports/payroll-documents) produces the files for a pay month after payroll is published. You can also open it from step 11 or 12 of a [Payroll Process](/salary/process) batch.

## The files

| Document | Formats | Who is in it |
|---|---|---|
| Bank NEFT | PDF, Excel | Employees paid into other banks |
| Bank Transfer | PDF, Excel | Employees paid into the company's own bank |
| Cash Payment | PDF, Excel | Employees with pay due but no usable primary bank account, with a signature column |
| ESI Upload | PDF, Excel | Employees with ESI deducted |
| PF Upload (ECR) | PDF, Excel | Employees with PF deducted |
| PF & ESI Abstract | PDF | Totals to be remitted |

The company's own bank is the bank of the company account whose purpose mentions salary. If no account is marked, Indian Bank is used.

## Who is paid in cash

Salary goes only to an employee's **primary** bank account. An employee is on the cash list when:

- they have no bank account;
- no account is marked primary; or
- the primary account is in-operative, or has no account number or IFSC code.

Another account on the same employee is not used in place of the primary one. NEFT, Transfer and Cash together hold every employee who has pay due.

## Steps

1. Choose the **pay month**. Choose a **payroll batch** or **branch** if you want only part of it.
2. Check **Salary days**. It starts at 26. Paid days are capped at this number, and PF NCP days are salary days minus paid days.
3. Open the **Check these** tab. It lists anyone left out: no UAN, no ESI number, or nothing to pay. Check the **Cash** tab too: if someone should be paid by bank, add or fix their primary account. Fix the employee record and press Refresh.
4. Download each file.

## Before publishing

Switch on **Include unpublished** to check figures early. Those files are marked SAMPLE and must not be sent to the bank or uploaded.

## ESI reason codes

| Code | Meaning |
|---|---|
| 0 | Normal |
| 2 | Left during the month (last working day shown) |
| 4 | Wages above the ESI ceiling |

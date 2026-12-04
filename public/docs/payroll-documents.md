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

## Marking salary as paid

1. Choose **Paying from**, the company account the money leaves. It also decides who is in Transfer, so choose it **before** downloading the bank files.
2. Send the files to the bank and pay the cash list.
3. Press **Mark as paid**, set the paid date, and tick NEFT, Transfer and Cash as they are paid. Cash can be marked later.

This saves each payment in [Payment Distribution](/salary/payment-distribution) with the amount, date, payment type, company account and employee account. Nobody is recorded twice. The **Paid** tab shows the totals for each company account and every payment.

Once recorded, the month keeps showing the accounts that were paid, even if an employee changes bank later. Payments saved from Payment Distribution also appear on the Paid tab, without a payment type.

To correct a record, delete it under History in Payment Distribution and mark it again.

## Before publishing

Switch on **Include unpublished** to check figures early. Those files are marked SAMPLE and must not be sent to the bank or uploaded.

## ESI reason codes

| Code | Meaning |
|---|---|
| 0 | Normal |
| 2 | Left during the month (last working day shown) |
| 4 | Wages above the ESI ceiling |

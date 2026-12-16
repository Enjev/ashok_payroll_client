# Loans and advances

[Loans](/salary/loans) records money lent to an employee and takes it back from salary, one instalment a month. Step 7 of a [Payroll Process](/help/payroll-process) batch shows the instalments that fall due.

## Recording a loan

Open [Record Loan](/salary/loans/record) and fill in:

| Field | Notes |
|---|---|
| Employee, Loan type, Disbursement date | The loan type comes from the list under [Loan Types](/salary/loans/types). |
| Paid through account | The account the money was paid from. |
| Reason | Required. It is kept with the loan. |
| Loan amount | The principal. |
| Interest rate (%) | Per year. Use 0 for an interest-free loan. |
| Repayment start month | The first month an instalment comes out of salary. |
| Monthly instalment | Cannot be more than the loan amount. |
| Exempt perquisite calculation | **Exempted** or **Taxable**. It decides whether the interest benefit counts for tax. |

When you save, the whole schedule is built at once: one instalment per month from the start month, for as many months as it takes to cover the amount (loan amount divided by instalment, rounded up).

### How interest is split

Interest is charged each month on what is still owed, at the yearly rate divided by 12. The rest of the instalment reduces the balance. So the interest part falls and the balance part grows over the months. Open **Repayment Schedule & History** on a loan to see each month's instalment, principal, interest and balance after.

## How salary takes the instalment

- Payroll deducts the instalment for the **pay month being paid**, as a line called "Loan EMI - (loan type)" on the payslip.
- Publishing the payslips marks that instalment **paid** and lowers the balance. The loan closes after its last instalment.
- Reverting the payroll run puts the instalment back to pending and restores the balance.
- Only the current month's instalment is taken. An older instalment still pending from an earlier month is **not** added in. Settle it with a manual payment.

Check the instalments in step 7 before you run payroll. A loan that is **closed** or **repaid** takes nothing.

## Paying outside salary

Use **Record Manual Payment** on a loan that is still open. Choose the type:

| Type | What happens |
|---|---|
| **Pre-payment** | Pays the next pending instalment early. |
| **Part payment** | Pays a lump sum off the balance. Choose how to recalculate: **Reduce tenure** keeps the instalment and ends sooner, or **Reduce EMI** keeps the months and lowers the instalment. The pending instalments are rebuilt. |
| **Full closure** | Pays off the whole balance and cancels the pending instalments. |

A reference or reason is required. A part payment that covers the whole balance closes the loan.

## Closing a loan

**Close Loan** marks it closed with no payment recorded. The remaining instalments will no longer come out of salary. Use it only when the balance is dealt with some other way, for example written off. For money actually received, use a manual payment instead.

## Loan types

[Loan Types](/salary/loans/types) holds the list shown in Record Loan, such as salary advance. Add, edit or delete types there. Do not delete a type that existing loans use.

## Common questions

| Question | Answer |
|---|---|
| The instalment is missing from the payslip. | Check the loan is **active**, and that the instalment for that **pay month** is still pending in the schedule. |
| An old instalment never came out. | Only the current month is deducted. Record a manual payment for the old one. |
| I need to change the instalment. | There is no edit. Record a part payment with **Reduce EMI**, or close the loan and record a new one. |
| Someone left owing a loan. | Use **Full closure** if they pay the balance. Otherwise close the loan and handle the balance outside payroll. |

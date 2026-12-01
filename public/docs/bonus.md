# Bonus

Bonus is separate from salary and from EL. It is set up in **Bonus Master** and calculated on [Bonus](/salary/bonus).

## Setting up the Bonus Master

In [Bonus Master](/payrollsettings/bonus-master), add a row for each combination of:

- branch,
- salary category,
- from month and to month (the bonus period),
- bonus percentage,
- ex-gratia percentage.

## How the amount is worked out

Bonus is calculated from the earnings in **published** payroll runs for the months of the bonus period. A month with no published run adds nothing. Choose **Sync & Recalculate** to refresh the amounts after more months are published.

## Paying

1. Open [Bonus](/salary/bonus), review the amounts, and mark the payout for the employees you select.
2. Record the actual payment in [Payment Distribution](/salary/payment-distribution) under Bonus.

Rules:

- Payout is refused for an employee with no bonus amount.
- A bonus already marked paid cannot be paid again.
- A bonus already recorded in Payment Distribution cannot be reset here. Delete the payment record first.
- Status can only be Pending, Calculated or Paid.
- Every payout, reset and status change is logged with who did it.

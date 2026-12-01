# Finalize and revert attendance

## Finalizing

Finalizing locks a month's attendance for an employee. Do it from step 3 of a Payroll Process batch, or from [Monthly Summary](/attendance/monthly-summary).

An employee whose summary is stale, or who has an open decision, cannot be finalized. The page lists who and why.

## What needs finalized attendance

These cannot be created until attendance is finalized:

- overtime pay,
- allowances and deductions for the month,
- earned leave grants,
- a payroll run.

## Changing finalized attendance

You have to take back what was built on it first. Two ways:

### Clear and revert (recommended)

On the **Finalize attendance** step of a batch, press **Clear and revert**. For the employees in the batch it:

1. removes the overtime pay calculated for the month,
2. removes the month's allowance and deduction lines,
3. cancels the month's EL grant,
4. reverts the attendance to draft.

Then correct the attendance, sync, finalize again, and prepare the pay items again.

> **A payroll run is never cleared for you.** If an employee is in a run, revert or discard the run first (see [Payroll Process](/help/payroll-process)), then use Clear and revert.

### Remove things by hand

Reverting a single employee from [Monthly Summary](/attendance/monthly-summary) works only when nothing is built on that month. If something is, the message lists exactly what to remove and where.

## Things Clear and revert will refuse

- An employee already in a payroll run.
- An EL grant that has already been paid.

# Attendance and corrections

Attendance comes from the punch devices. Each day becomes a daily record, and the daily records add up to a **monthly summary** for each employee.

## Correcting a day

- Use [Attendance Correction](/attendance/decide) to review and decide days that need a decision, such as missing punches.
- Use [Manual Attendance](/attendance/manual-punch) to ask for a day to be recorded by hand. A manual entry does **not** become attendance until someone else approves it in [Manual Punch Approvals](/attendance/manual-punch/approvals).
- Punches from devices that are not mapped to an employee appear as unregistered punches. Map them to the right employee or ignore them.

> A manual entry never applies directly. You cannot approve a manual entry that you raised yourself.

## When the summary is out of date

Any change to a day marks that month's summary as **stale**. A stale summary cannot be finalized until it is synced again. Sync from the [Monthly Summary](/attendance/monthly-summary) page, or from step 2 of a Payroll Process batch.

## Locked days

A day cannot be changed when:

- the month's attendance is **finalized** for that employee, or
- the employee is in a **payroll run** for that month.

You will see a message saying which one. Finalized attendance can be reverted. A payroll run must be reverted or discarded first.

## Before you finalize

Clear anything waiting: pending corrections, pending manual entries, pending overtime and pending leave. The readiness check in [Payroll Process](/salary/process) lists each one and links to the page that fixes it.

The check also warns when an employee **worked a week off or a holiday**. These warnings do not block the batch. Open the employee's attendance calendar from the warning and confirm the days are right. A wrong punch can be fixed with a correction before you finalize.

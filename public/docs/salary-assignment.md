# Salary assignment and increments

An employee's pay comes from their **salary assignment**: a salary category (the pay structure) plus an amount for each pay component, from an **effective from** date. Payroll reads the assignment in force for the month.

Every new assignment and every increment must be **approved by someone else** before it counts.

## The life of an assignment

1. Someone with permission **creates** it. It waits as **Pending**.
2. An approver **approves** it, and it becomes **Active**. The earlier active assignment ends the day before the new one starts. Or the approver **rejects** it with a reason, and it stays on record as **Rejected**.
3. While it is still pending, anyone with delete permission can **withdraw** it from [Salary Assignment](/salary/assignment).

Only one assignment is active for an employee at a time. You cannot change an approved assignment. Raise a new one with a later date.

## Creating assignments

Open [Add Salary Assignment](/salary/assignment/add).

1. Choose **Branch**, **Category** and **Effective date**. All three are required before you can list employees. Division, department, designation, gender, accommodation and search narrow the list.
2. Tick the employees to include. You can raise many at once.
3. Enter the amount for each pay component. For most categories a switch lets you enter **with percentage** or **without percentage**. Worker categories use flat amounts.
4. Submit. The assignments go to approval.

Things that stop an employee from being submitted:

- **No reporting manager.** The row is greyed out with a hint. Assign a manager on the employee first.
- **No active work grade.** Assign a grade first.
- **Total is zero.** Every amount must be above zero and the total must be more than zero.
- **Date clash.** The effective date cannot match another salary of the employee, or fall inside an existing period.

## Increments

Open [Salary Increment](/salary/assignment/increment) to give a raise to a group.

1. Choose **Branch**, **Current category** and **Effective from date**. All three are required.
2. The list shows each employee's **current salary**, the **increment** and the **new salary**. Edit the increment in percentage or amount.
3. Submit. Each increment becomes a new pending assignment.

An increment needs an **active** assignment to build on. An employee without one cannot be given a revision. The effective date must be **after** the current assignment's start date.

## Approving

Approvers open [Assignment Approvals](/salary/assignment/approvals). Each row shows the employee, the new total and the effective date, with **View details**, **Approve** and **Reject**.

- **Reject** needs a reason, which is kept on the assignment.
- Approval is refused if the effective date is on or before the current active assignment's start, or equals another salary of the employee. Reject it and raise a new one with a better date.
- Approvals are recorded under the signed-in person.

## Looking back

- [Salary Assignment](/salary/assignment) lists assignments with status **Active**, **Pending**, **Rejected** or **Inactive**, and the details of each.
- [Salary Audit](/salary/assignment/audit) shows every revision of an employee's assignments over time: what changed and who approved it.

## Before payroll

Salary assignments must be **approved** before an employee can be paid. A pending or rejected assignment does not count, and the payroll run refuses an employee whose salary is not finalized. See [Messages and what to do](/help/troubleshooting) for the exact wording.

An effective date in the middle of a month is possible, so check the Salary preview in [Payroll Process](/help/payroll-process) when an assignment starts or changes during the month.

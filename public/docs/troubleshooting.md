# Messages and what to do

| Message says | It means | What to do |
|---|---|---|
| "Finalize attendance for ... before working on ..." | Attendance is not finalized for that employee. | Finalize it in [Payroll Process](/salary/process) step 3. |
| "Attendance for ... is finalized for employee ..." | The day is locked. | Use **Clear and revert**, change the attendance, finalize again. |
| "... is in a payroll run for this month" | Salary was worked out on this attendance. | Revert or discard the run first. |
| "Cannot revert attendance ...: payroll items were built on it" | Overtime pay, allowances or an EL grant exist. | Use **Clear and revert**, or remove the listed items. |
| "Salary is not finalized for ..." | The employee's salary assignment is not approved. | Approve it in [Assignment Approvals](/salary/assignment/approvals). |
| "You can only approve or reject overtime as yourself." | The approver must be the signed-in person. | Sign in as the approver. |
| "An employee cannot approve ... their own overtime" | Self-approval is not allowed. | Ask another approver. |
| "You raised this ..., so it must be approved by someone else." | The person who raises cannot approve. | Ask another approver. |
| "The person who created PayrollRun ... cannot also approve it" | Two people must handle a run. | Ask a different approver. |
| "Took n of n week off(s), worked on ..." or "Worked on n holiday(s): ..." | A readiness warning: the employee has attendance on a week off or holiday. It does not block the batch. | Open the attendance calendar from the warning. Correct a wrong punch, or carry on if the work is real. |
| "Not eligible yet: n of 240 worked days" | The employee has not reached EL eligibility. | Nothing to do until they do. |
| "Already in a payroll run for ..." | The month is locked for them. | Revert or discard the run. |
| "There is no bonus amount to pay for ..." | No published payroll for the bonus period yet. | Publish the months, then Sync & Recalculate. |
| "Cannot change ... : already in a payroll run" | Pay items are frozen once a run exists. | Discard or revert the run, change, run again. |

If the message is not here, note the reference code shown with it and give it to your administrator.

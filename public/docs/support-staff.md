# Support staff guide

For our support team. Support logins belong to the vendor, not to a company employee, so they have no employee record. There is no profile, payslip or leave of your own, and you cannot raise or approve anything as an employee.

## Two levels of access

| Level | What it can do |
|---|---|
| **Full** | Everything, including payroll and approvals, [Change History](/superadmin/change-history) and [Support Accounts](/superadmin/support-accounts). |
| **Restricted** | Only what its permission set allows. The set is edited from Role Permissions and is not shown to client admins. Salary and changes are off unless someone turns them on. |

The level is set when the account is created. An account cannot change its own level.

## Signing in

1. Sign in with your username (or email) and password.
2. A one-time code is sent to the email on your account. Enter it to finish.
3. A new account or a reset password is temporary. You must set your own before doing anything else.

Too many wrong codes lock the account for a while. Another person with access can release it from [Locked Sign-ins](/superadmin/locked-sign-ins).

## Support Accounts (full support only)

Open [Support Accounts](/superadmin/support-accounts) from Website Settings. Client admins cannot see this page or these accounts.

- **Add account**: username, full name, email, access level and a temporary password. Sign-in codes go to this email, so check it.
- **Edit**: change name, email or level.
- **Reset password**: sets a new temporary password for that person.
- **Switch off**: signs the person out at once and stops them signing in. Do this when someone leaves. You cannot switch off your own account.

Keep one account per person. Never share a login.

## Change History

[Change History](/superadmin/change-history) records every change and every sign-in, with who made it. It is open to full support and to the company's main admin. Entries cannot be edited or removed.

Work done by support shows a purple **Support** tag, so the company can always see what we changed.

### Finding an entry

Use the filters together:

- **Dates**: the last 7 days by default. Widen it for older changes.
- **Username** and **Made by** (Support or Employees).
- **Action**: Added, Changed, Deleted, sign-ins, failed sign-ins and sign-outs.
- **Area**: the kind of record, such as attendance or salary assignment.
- **Record**: one specific record, for example `emp_no=1001`.

Open a row to see each field **before and after**, the page that made the change and the address it came from.

If more than 10,000 entries match, narrow the dates or filters to reach older ones.

## Locked Sign-ins

[Locked Sign-ins](/superadmin/locked-sign-ins) lists accounts blocked after too many wrong one-time codes, and until when. **Unlock** lets that person sign in again. Confirm who is asking before you unlock.

## Working in a client's payroll

- Everything you do is recorded under your own name. Approvals are recorded under the signed-in person only.
- A batch run or approved by one person cannot be approved by the same person, support included.
- Before changing attendance or pay, read [Finalize and revert](/help/finalize-and-revert). Locked months and payroll runs refuse changes.
- Do not change anything you were not asked to. Check Change History afterwards to confirm exactly what changed.

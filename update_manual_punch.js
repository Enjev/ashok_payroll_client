const fs = require('fs');
const file = 'd:/payroll/ashok_payroll_client/src/pages/Attendance/ManualPunchAdmin.tsx';
let content = fs.readFileSync(file, 'utf8');

// 1. imports
content = content.replace(
  'import { attendanceService, superAdmin } from "../../services/api.services";',
  'import { attendanceService, superAdmin, overtimeService } from "../../services/api.services";'
);

// 2. TIMED_STATUSES
content = content.replace(
  'const TIMED_STATUSES = ["PRESENT", "HALF_DAY", "HALF_DAY_LEAVE", "HALF_DAY_ON_DUTY",\r\n                        "ON_DUTY", "HOLIDAY_WORKED"];',
  'const TIMED_STATUSES = ["PRESENT", "HALF_DAY", "HALF_DAY_LEAVE", "HALF_DAY_ON_DUTY",\r\n                        "ON_DUTY", "HOLIDAY_WORKED", "OVERTIME"];'
);

// fallbacks in case of \n vs \r\n
content = content.replace(
  'const TIMED_STATUSES = ["PRESENT", "HALF_DAY", "HALF_DAY_LEAVE", "HALF_DAY_ON_DUTY",\n                        "ON_DUTY", "HOLIDAY_WORKED"];',
  'const TIMED_STATUSES = ["PRESENT", "HALF_DAY", "HALF_DAY_LEAVE", "HALF_DAY_ON_DUTY",\n                        "ON_DUTY", "HOLIDAY_WORKED", "OVERTIME"];'
);

// 3. hasOvertime watch
content = content.replace(
  /const hasOvertime = Form\.useWatch\("hasOvertime", form\);\s*const hasPermission = Form\.useWatch\("hasPermission", form\);/,
  'const hasPermission = Form.useWatch("hasPermission", form);'
);

// 4. Overtime mins validation logic
content = content.replace(
  /if \(values\.hasOvertime && \(!values\.overtimeMins \|\| values\.overtimeMins < 60\)\) \{[\s\S]*?return;\s*\}/,
  `if (values.status === "OVERTIME" && (!values.inTime || !values.outTime)) {
                toastService.error("From Time and To Time are required for Overtime");
                return;
            }`
);

// 5. handleConfirm submit logic
content = content.replace(
  /const payload: any = \{[\s\S]*?branchId: 1\s*\};\s*const res = await attendanceService\.createManualPunchRequest\(payload\);[\s\S]*?if \(isWorker \|\| !cat\) \{[\s\S]*?await openAssignMachineModal\(selectedEmployee\.empNo, punchDate\);\s*\}/,
  `if (pendingValues.status === "OVERTIME") {
                const overtimeData = {
                    empNo: selectedEmployee.empNo,
                    overtimeDate: punchDate,
                    otStartTime: pendingValues.inTime?.format("HH:mm:ss"),
                    otEndTime: pendingValues.outTime?.format("HH:mm:ss"),
                    otRateMultiplier: 1.0,
                    comments: pendingValues.remarks,
                };
                await overtimeService.createOvertimeRequest(overtimeData);
                toastService.success(\`Overtime request submitted for \${selectedEmployee.empName}\`);
                
                setConfirmVisible(false);
                await loadPunchLog(selectedEmployee.empNo, pendingValues.punchDate);
            } else {
                const payload: any = {
                    empNo: selectedEmployee.empNo,
                    attendDate: punchDate,
                    status: pendingValues.status,
                    inTime: TIMED_STATUSES.includes(pendingValues.status) ? pendingValues.inTime?.format("HH:mm:ss") : undefined,
                    outTime: TIMED_STATUSES.includes(pendingValues.status) ? pendingValues.outTime?.format("HH:mm:ss") : undefined,
                    ...(pendingValues.shiftId ? { shiftId: pendingValues.shiftId } : {}),
                    permissionMins: pendingValues.hasPermission ? parseInt(pendingValues.permissionMins, 10) : undefined,
                    onDutyMins: pendingValues.hasOnDuty ? parseInt(pendingValues.onDutyMins, 10) : undefined,
                    remarks: pendingValues.remarks,
                    branchId: 1
                };

                const res = await attendanceService.createManualPunchRequest(payload);
                const created: ManualPunchRequest | undefined = res?.data;
                if (created) setRecentRequests((prev) => [created, ...prev]);
                toastService.success(\`Submitted for approval — \${selectedEmployee.empName}'s attendance will be recorded once approved\`);

                setConfirmVisible(false);
                await loadPunchLog(selectedEmployee.empNo, pendingValues.punchDate);

                const cat = (selectedEmployee.categoryName || '').trim().toUpperCase();
                const isWorker = cat === 'WORKER' || cat.includes('WORKER');
                if (isWorker || !cat) {
                    await openAssignMachineModal(selectedEmployee.empNo, punchDate);
                }
            }`
);

// 6. Form clear hasOvertime: false
content = content.replace(/hasOvertime: false,\s*overtimeMins: undefined,/g, '');

// 7. Dialog summary row for overtime
content = content.replace(/\.\.\.\(pendingValues\.hasOvertime \? \[\{ label: "Overtime", value: `\$\{pendingValues\.overtimeMins\} mins` \}\] : \[\]\),\s*/g, '');

// 8. Dropdown options
content = content.replace(
  /\{ value: "ON_DUTY", label: "On Duty \(Full Day\)" \},\s*\]\}/,
  '{ value: "ON_DUTY", label: "On Duty (Full Day)" },\n                                                { value: "OVERTIME", label: "Overtime" },\n                                            ]}'
);

// 9. From Time label updates
content = content.replace(
  /name="inTime"\s*label="IN Time"\s*rules=\{\[\{ required: true, message: "Select IN time" \}\]\}/,
  'name="inTime"\n                                            label={attendanceStatus === "OVERTIME" ? "From Time" : "IN Time"}\n                                            rules={[{ required: true, message: attendanceStatus === "OVERTIME" ? "Select From time" : "Select IN time" }]}'
);
content = content.replace(
  /name="outTime"\s*label="OUT Time"\s*rules=\{\[\{ required: true, message: "Select OUT time" \}\]\}/,
  'name="outTime"\n                                            label={attendanceStatus === "OVERTIME" ? "To Time" : "OUT Time"}\n                                            rules={[{ required: true, message: attendanceStatus === "OVERTIME" ? "Select To time" : "Select OUT time" }]}'
);

// 10. Checkboxes rendering logic
content = content.replace(
  /\{TIMED_STATUSES\.includes\(attendanceStatus\) && \([\s\S]*?<Form\.Item name="hasOvertime" valuePropName="checked">[\s\S]*?<Checkbox>Add Overtime<\/Checkbox>[\s\S]*?<\/Form\.Item>[\s\S]*?\{hasOvertime && \([\s\S]*?<Form\.Item name="overtimeMins" rules=\{\[\{ required: true, message: "Required" \}\]\}>[\s\S]*?<Input type="number" min=\{60\} addonAfter="mins" placeholder="e\.g\. 60" \/>[\s\S]*?<\/Form\.Item>[\s\S]*?\}\)[\s\S]*?<\/Col>[\s\S]*?<Col span=\{8\}>/m,
  `{TIMED_STATUSES.includes(attendanceStatus) && attendanceStatus !== "OVERTIME" && (
                                <Row gutter={16}>
                                    <Col span={12}>`
);

content = content.replace(
  /<Col span=\{8\}>\s*<Form\.Item name="hasOnDuty" valuePropName="checked">/,
  '<Col span={12}>\n                                        <Form.Item name="hasOnDuty" valuePropName="checked">'
);

fs.writeFileSync(file, content);
console.log('done');

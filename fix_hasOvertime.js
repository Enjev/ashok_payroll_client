const fs = require('fs');
const file = 'd:/payroll/ashok_payroll_client/src/pages/Attendance/ManualPunchAdmin.tsx';
let lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
const startIndex = lines.findIndex(l => l.includes('{TIMED_STATUSES.includes(attendanceStatus) && ('));

// We have TWO {TIMED_STATUSES.includes(attendanceStatus) && (
// The first one is for IN/OUT time. The second one is for the checkboxes!
// Let's find the second one.
const secondIndex = lines.findIndex((l, index) => index > startIndex && l.includes('{TIMED_STATUSES.includes(attendanceStatus) && ('));

if (secondIndex !== -1) {
    // The line has {TIMED_STATUSES.includes(attendanceStatus) && (
    lines[secondIndex] = lines[secondIndex].replace('{TIMED_STATUSES.includes(attendanceStatus) && (', '{TIMED_STATUSES.includes(attendanceStatus) && attendanceStatus !== "OVERTIME" && (');
    // Lines from secondIndex + 2 to secondIndex + 11 are the hasOvertime checkbox and its input. Let's find exactly the range:
    // 1021:                                     <Col span={8}>
    // 1022:                                         <Form.Item name="hasOvertime" valuePropName="checked">
    // ...
    // 1029:                                         )}
    // 1030:                                     </Col>
    
    let hasOvertimeColStart = -1;
    let hasOvertimeColEnd = -1;
    
    for (let i = secondIndex; i < lines.length; i++) {
        if (lines[i].includes('name="hasOvertime"')) {
            hasOvertimeColStart = i - 1; // The <Col span={8}>
            break;
        }
    }
    
    if (hasOvertimeColStart !== -1) {
        for (let i = hasOvertimeColStart + 1; i < lines.length; i++) {
            if (lines[i].includes('</Col>')) {
                hasOvertimeColEnd = i;
                break;
            }
        }
    }
    
    if (hasOvertimeColStart !== -1 && hasOvertimeColEnd !== -1) {
        lines.splice(hasOvertimeColStart, hasOvertimeColEnd - hasOvertimeColStart + 1);
    }
    
    // now we also replace `<Col span={8}>` with `<Col span={12}>` for the remaining checkboxes
    for (let i = secondIndex; i < secondIndex + 30; i++) {
        if (lines[i] && lines[i].includes('<Col span={8}>')) {
            lines[i] = lines[i].replace('<Col span={8}>', '<Col span={12}>');
        }
    }
}

fs.writeFileSync(file, lines.join('\r\n'));
console.log("Fixed hasOvertime rendering block");

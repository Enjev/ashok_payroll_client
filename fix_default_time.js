const fs = require('fs');
const file = 'd:/payroll/ashok_payroll_client/src/pages/Attendance/ManualPunchAdmin.tsx';
let content = fs.readFileSync(file, 'utf8');

content = content.replace(/inTime: dayjs\(\)\.hour\(9\)\.minute\(0\),/g, 'inTime: undefined,');
content = content.replace(/outTime: dayjs\(\)\.hour\(18\)\.minute\(0\),/g, 'outTime: undefined,');

fs.writeFileSync(file, content);
console.log('done');

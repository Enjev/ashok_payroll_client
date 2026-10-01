const fs = require('fs');
const file = 'd:/payroll/ashok_payroll_client/src/pages/ReportsOverview/WorkValidationReport/WorkValidationReport.tsx';
let content = fs.readFileSync(file, 'utf8');

content = content.replace(
    /Object\.entries\(groupedData\)\.forEach\(\(\[groupName, groupRecords\]: \[string, any\[\]\], index\) => \{/g,
    '(Object.entries(groupedData) as [string, any[]][]).forEach(([groupName, groupRecords], index) => {'
);

fs.writeFileSync(file, content);
console.log('done');

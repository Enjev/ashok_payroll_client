const fs = require('fs');
const file = 'd:/payroll/ashok_payroll_client/src/pages/ReportsOverview/WorkValidationReport/WorkValidationReport.tsx';
let content = fs.readFileSync(file, 'utf8');

// replace: Object.entries(groupedData).forEach(([groupName, groupRecords], index) => {
// with:    Object.entries(groupedData).forEach(([groupName, groupRecords]: [string, any], index) => {
content = content.replace(
    /Object\.entries\(groupedData\)\.forEach\(\(\[groupName, groupRecords\], index\) => \{/g,
    'Object.entries(groupedData).forEach(([groupName, groupRecords]: [string, any[]], index) => {'
);

fs.writeFileSync(file, content);
console.log('done');

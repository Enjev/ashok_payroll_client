const fs = require('fs');
const file = 'd:/payroll/ashok_payroll_client/src/pages/Attendance/ManualPunchAdmin.tsx';
let content = fs.readFileSync(file, 'utf8');

const regex = /\.\.\.\(TIMED_STATUSES\.includes\(pendingValues\.status\) \? \[\{[\s\S]*?key: "time",[\s\S]*?label: "In \/ Out",[\s\S]*?children: \([\s\S]*?<span>[\s\S]*?\{fmt12\(dayState\?\.firstInTime\)\|\|"---"\} - \{fmt12\(dayState\?\.lastOutTime\)\|\|"---"\}[\s\S]*?\{" ➔ "\}[\s\S]*?<Text strong>[\s\S]*?\{pendingValues\.inTime\?\.format\("hh:mm A"\)\|\|"---"\} - \{pendingValues\.outTime\?\.format\("hh:mm A"\)\|\|"---"\}[\s\S]*?<\/Text>[\s\S]*?<\/span>[\s\S]*?\),[\s\S]*?\}\] : \[\]\),/;

const newStr = `...(TIMED_STATUSES.includes(pendingValues.status) && pendingValues.status !== "OVERTIME" ? [{
                                      key: "time",
                                      label: "In / Out",
                                      children: (
                                          <span>
                                              {fmt12(dayState?.firstInTime) || "---"} - {fmt12(dayState?.lastOutTime) || "---"}
                                              {" ➔ "}
                                              <Text strong>
                                                  {pendingValues.inTime?.format("hh:mm A") || "---"} - {pendingValues.outTime?.format("hh:mm A") || "---"}
                                              </Text>
                                          </span>
                                      ),
                                  }] : []),
                                  ...(pendingValues.status === "OVERTIME" ? [{
                                      key: "overtime",
                                      label: "Overtime",
                                      children: (
                                          <Text strong>
                                              {pendingValues.otInTime?.format("hh:mm A") || "---"} - {pendingValues.otOutTime?.format("hh:mm A") || "---"}
                                          </Text>
                                      ),
                                  }] : []),`;


content = content.replace(regex, newStr);

// To be safe, if regex doesn't match:
if(content.indexOf('key: "overtime"') === -1) {
    const backupRegex = /\.\.\.\(TIMED_STATUSES\.includes\(pendingValues\.status\) \? \[\{\s*key: "time",\s*label: "In \/ Out",[\s\S]*?\}\] : \[\]\),/m;
    content = content.replace(backupRegex, newStr);
}

fs.writeFileSync(file, content);
console.log("done");

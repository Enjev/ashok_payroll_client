const fs = require('fs');
const file = 'd:/payroll/ashok_payroll_client/src/pages/Attendance/ManualPunchAdmin.tsx';
let content = fs.readFileSync(file, 'utf8');

// 1. Update the submit validation
content = content.replace(
    /if \(values\.status === "OVERTIME" && \(\!values\.inTime \|\| \!values\.outTime\)\) \{/,
    'if (values.status === "OVERTIME" && (!values.otInTime || !values.otOutTime)) {'
);

// 2. Update the payload mapping
content = content.replace(
    /otStartTime: pendingValues\.inTime\?\.format\("HH:mm:ss"\),\r\n                    otEndTime: pendingValues\.outTime\?\.format\("HH:mm:ss"\),/,
    'otStartTime: pendingValues.otInTime?.format("HH:mm:ss"),\r\n                    otEndTime: pendingValues.otOutTime?.format("HH:mm:ss"),'
);
// Also in case of \n instead of \r\n
content = content.replace(
    /otStartTime: pendingValues\.inTime\?\.format\("HH:mm:ss"\),\n                    otEndTime: pendingValues\.outTime\?\.format\("HH:mm:ss"\),/,
    'otStartTime: pendingValues.otInTime?.format("HH:mm:ss"),\n                    otEndTime: pendingValues.otOutTime?.format("HH:mm:ss"),'
);

// 3. Form fields reset
content = content.replace(
    /outTime: undefined,\r\n                hasPermission: false,/,
    'outTime: undefined,\r\n                otInTime: undefined,\r\n                otOutTime: undefined,\r\n                hasPermission: false,'
);
content = content.replace(
    /outTime: undefined,\n                hasPermission: false,/,
    'outTime: undefined,\n                otInTime: undefined,\n                otOutTime: undefined,\n                hasPermission: false,'
);

// 4. Update the JSX rendering
// Find the chunk that renders the inTime and outTime
const jsxChunk = `{TIMED_STATUSES.includes(attendanceStatus) && (
                                <Row gutter={16}>
                                    <Col span={12}>
                                        <Form.Item
                                            name="inTime"
                                            label={attendanceStatus === "OVERTIME" ? "From Time" : "IN Time"}
                                            rules={[{ required: true, message: attendanceStatus === "OVERTIME" ? "Select From time" : "Select IN time" }]}
                                        >
                                            <TimePicker
                                                style={{ width: "100%" }}
                                                format="hh:mm A"
                                                use12Hours
                                                allowClear={false}
                                            />
                                        </Form.Item>
                                    </Col>
                                    <Col span={12}>
                                        <Form.Item
                                            name="outTime"
                                            label={attendanceStatus === "OVERTIME" ? "To Time" : "OUT Time"}
                                            rules={[{ required: true, message: attendanceStatus === "OVERTIME" ? "Select To time" : "Select OUT time" }]}
                                        >
                                            <TimePicker
                                                style={{ width: "100%" }}
                                                format="hh:mm A"
                                                use12Hours
                                                allowClear={false}
                                            />
                                        </Form.Item>
                                    </Col>
                                </Row>
                            )}`;

const newJsxChunk = `{TIMED_STATUSES.includes(attendanceStatus) && attendanceStatus !== "OVERTIME" && (
                                <Row gutter={16}>
                                    <Col span={12}>
                                        <Form.Item
                                            name="inTime"
                                            label="IN Time"
                                            rules={[{ required: true, message: "Select IN time" }]}
                                        >
                                            <TimePicker
                                                style={{ width: "100%" }}
                                                format="hh:mm A"
                                                use12Hours
                                                allowClear={false}
                                            />
                                        </Form.Item>
                                    </Col>
                                    <Col span={12}>
                                        <Form.Item
                                            name="outTime"
                                            label="OUT Time"
                                            rules={[{ required: true, message: "Select OUT time" }]}
                                        >
                                            <TimePicker
                                                style={{ width: "100%" }}
                                                format="hh:mm A"
                                                use12Hours
                                                allowClear={false}
                                            />
                                        </Form.Item>
                                    </Col>
                                </Row>
                            )}

                            {attendanceStatus === "OVERTIME" && (
                                <Row gutter={16}>
                                    <Col span={12}>
                                        <Form.Item
                                            name="otInTime"
                                            label="From Time"
                                            rules={[{ required: true, message: "Select From time" }]}
                                        >
                                            <TimePicker
                                                style={{ width: "100%" }}
                                                format="hh:mm A"
                                                use12Hours
                                                allowClear={false}
                                            />
                                        </Form.Item>
                                    </Col>
                                    <Col span={12}>
                                        <Form.Item
                                            name="otOutTime"
                                            label="To Time"
                                            rules={[{ required: true, message: "Select To time" }]}
                                        >
                                            <TimePicker
                                                style={{ width: "100%" }}
                                                format="hh:mm A"
                                                use12Hours
                                                allowClear={false}
                                            />
                                        </Form.Item>
                                    </Col>
                                </Row>
                            )}`;

// Since the spacing might have \r\n or \n, let's normalize it to replace
const normalizedContent = content.replace(/\r\n/g, '\n');
const normalizedJsxChunk = jsxChunk.replace(/\r\n/g, '\n');
let replacedContent = normalizedContent.replace(normalizedJsxChunk, newJsxChunk);

// If the string replace didn't work (due to exact spaces), we can use regex
if (replacedContent === normalizedContent) {
    const jsxRegex = /\{TIMED_STATUSES\.includes\(attendanceStatus\) && \([\s\S]*?name="inTime"[\s\S]*?name="outTime"[\s\S]*?<\/Row>\s*\)\}/;
    replacedContent = replacedContent.replace(jsxRegex, newJsxChunk);
}

fs.writeFileSync(file, replacedContent);
console.log('done');

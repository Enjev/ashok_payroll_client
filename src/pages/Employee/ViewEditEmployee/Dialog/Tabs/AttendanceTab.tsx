import React from "react";
import EmployeeAttendanceDetails from "../../../../Attendance/EmployeeAttendanceDetails";

interface AttendanceTabProps {
  empNo: string;
  empName?: string;
}

const AttendanceTab: React.FC<AttendanceTabProps> = ({ empNo, empName }) => {
  return <EmployeeAttendanceDetails empNo={empNo} empName={empName} isTab={true} />;
};

export default AttendanceTab;

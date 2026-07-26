# 📋 Salary Assignment Feature - Backend Integration Request

Hey team! 👋 

We've completed the frontend for the **New Salary Assignment** feature with dynamic salary category support. Here's what we need from the backend to make this work smoothly.

---

## 🎯 Feature Overview

**What's New:**
- Employees can now be assigned salaries based on dynamic **Salary Categories**
- Each category has unique salary variables (e.g., Basic Pay, HRA, Bonus, etc.) with percentages
- Per-employee base salary input with **automatic calculation** of all category variables
- Bulk assignment support (can assign multiple employees in one operation)

**Key Requirement:**
- Salary Category **MUST** be selected first (mandatory filter)
- Only that category's unique variables are shown/calculated
- No hardcoded variable columns

---

## 📤 Request Payload Structure

### Endpoint
```
POST /api/v1/salary/assignment
```

### Request Body (Per Employee)

```json
{
  "empNo": "JTD003",
  "basicSalary": 50000,
  "categoryId": 1,
  "variableAssignments": [
    {
      "variableId": 101,
      "variableName": "Basic Pay",
      "calculatedAmount": 20000
    },
    {
      "variableId": 102,
      "variableName": "HRA",
      "calculatedAmount": 10000
    },
    {
      "variableId": 103,
      "variableName": "Bonus",
      "calculatedAmount": 2500
    }
  ]
}
```

### Field Descriptions

| Field | Type | Description | Example |
|-------|------|-------------|---------|
| `empNo` | String | Employee unique identifier | "JTD003" |
| `basicSalary` | Number | Base salary entered by user (not percentage) | 50000 |
| `categoryId` | Number | Salary category ID selected from filter | 1 |
| `variableAssignments` | Array | List of salary variables with calculated amounts | [...] |
| `variableAssignments[].variableId` | Number | Unique ID of the variable (from Salary Category master) | 101 |
| `variableAssignments[].variableName` | String | Display name of the variable | "Basic Pay" |
| `variableAssignments[].calculatedAmount` | Number | Auto-calculated amount: (basicSalary × percentage / 100) | 20000 |

### Calculation Logic (Frontend - Already Done)
```javascript
calculatedAmount = (basicSalary * variablePercentage) / 100
// Rounded to 2 decimal places
// Example: (50000 * 40 / 100) = 20000
```

---

## 🔧 Expected Backend Service Logic

### POST /salary/assignment

**What the backend should do:**

1. **Validation**
   - ✅ Verify `empNo` exists and is active
   - ✅ Verify `categoryId` exists and is active
   - ✅ Verify `basicSalary > 0`
   - ✅ Verify all `variableAssignments` have valid `variableId` from that category

2. **Create Assignment Record**
   - Insert into `SALARY_ASSIGNMENT` table with:
     - `empNo`, `basicSalary`, `categoryId`
     - `status` = "ACTIVE" (default)
     - `effectiveFromDate` = Current date (or let frontend pass it)
     - `createdBy` = Current user
     - `createdAt` = System timestamp

3. **Create Variable Assignments**
   - For each item in `variableAssignments`, insert into `SALARY_ASSIGNMENT_VARIABLE` with:
     - `salaryAssignmentId` (FK to SALARY_ASSIGNMENT)
     - `variableId`, `variableName`, `calculatedAmount`
     - `createdAt` = System timestamp

4. **Audit Trail (Optional but Recommended)**
   - Log the assignment creation in audit table
   - Include: employee, category, basic salary, all variables, who created it, when

5. **Response**
   ```json
   {
     "status": true,
     "message": "Salary assignment created successfully",
     "data": {
       "assignmentId": 12345,
       "empNo": "JTD003",
       "categoryId": 1,
       "basicSalary": 50000,
       "totalAssignedAmount": 32500
     }
   }
   ```

---

## 🗄️ Database Schema Required

### Table 1: SALARY_ASSIGNMENT

```sql
CREATE TABLE SALARY_ASSIGNMENT (
  id INT PRIMARY KEY AUTO_INCREMENT,
  empNo VARCHAR(50) NOT NULL,
  categoryId INT NOT NULL,
  basicSalary DECIMAL(12, 2) NOT NULL,
  totalAmount DECIMAL(12, 2),
  status VARCHAR(20) DEFAULT 'ACTIVE', -- ACTIVE, INACTIVE, ARCHIVED
  effectiveFromDate DATE,
  effectiveToDate DATE NULL,
  createdBy INT,
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updatedBy INT NULL,
  updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  
  FOREIGN KEY (empNo) REFERENCES EMPLOYEE(empNo),
  FOREIGN KEY (categoryId) REFERENCES SALARY_CATEGORY(id),
  INDEX idx_empNo (empNo),
  INDEX idx_categoryId (categoryId),
  UNIQUE KEY unique_emp_category (empNo, categoryId, effectiveFromDate)
);
```

### Table 2: SALARY_ASSIGNMENT_VARIABLE

```sql
CREATE TABLE SALARY_ASSIGNMENT_VARIABLE (
  id INT PRIMARY KEY AUTO_INCREMENT,
  salaryAssignmentId INT NOT NULL,
  variableId INT NOT NULL,
  variableName VARCHAR(100),
  percentage DECIMAL(5, 2),
  calculatedAmount DECIMAL(12, 2) NOT NULL,
  createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  
  FOREIGN KEY (salaryAssignmentId) REFERENCES SALARY_ASSIGNMENT(id) ON DELETE CASCADE,
  FOREIGN KEY (variableId) REFERENCES SALARY_VARIABLE(id),
  INDEX idx_salaryAssignmentId (salaryAssignmentId),
  INDEX idx_variableId (variableId)
);
```

### Important Notes

- ✅ **Composite Unique Key** on `(empNo, categoryId, effectiveFromDate)` to prevent duplicate active assignments
- ✅ **Cascade Delete** on `SALARY_ASSIGNMENT_VARIABLE` so deleting an assignment removes all its variables
- ✅ **Status Field** for soft deletes or deactivation
- ✅ **Audit Fields** (createdBy, createdAt, updatedBy, updatedAt) for tracking changes

---

## 📝 Bulk Assignment Flow

**Multiple employees can be assigned in parallel:**

1. Frontend sends **multiple POST requests** (one per selected employee)
2. Each request is independent with its own payload
3. Backend processes each concurrently
4. All must succeed; if any fails, frontend shows error for that employee

Example:
```
POST /api/v1/salary/assignment (Employee 1) 
POST /api/v1/salary/assignment (Employee 2)
POST /api/v1/salary/assignment (Employee 3)
→ All 3 run in parallel via Promise.all()
```

---

## 🔗 Related Endpoints Already Implemented

Make sure these are working and returning the correct data:

```
GET /api/v1/master/salary-category/{id}
```
**Should return:**
```json
{
  "id": 1,
  "categoryName": "Fulltime",
  "salaryStructure": [
    {
      "id": 101,
      "variableName": "Basic Pay",
      "percentage": 40,
      ...
    },
    {
      "id": 102,
      "variableName": "HRA",
      "percentage": 20,
      ...
    }
  ],
  ...
}
```

---

## ✅ Acceptance Criteria

- [ ] Backend accepts POST with payloads matching the structure above
- [ ] Validates all required fields
- [ ] Creates records in both SALARY_ASSIGNMENT and SALARY_ASSIGNMENT_VARIABLE tables
- [ ] Returns success response with assignment details
- [ ] Handles bulk operations correctly
- [ ] Returns appropriate error messages for validation failures
- [ ] Audit trail is logged
- [ ] Query `/salary/assignment` works to retrieve assignments

---

## 🚀 Next Steps

1. **Backend team**: Create the endpoints and DB schema as described
2. **Testing**: We'll test with various categories and employee combinations
3. **Edge cases**: Handle scenarios like duplicate assignments, category changes, etc.

---

**Questions?** Let's sync up! 💬

---

**Created:** May 26, 2026  
**Feature:** Dynamic Salary Category Assignment with Auto-Calculation  
**Frontend Status:** ✅ Complete & Ready for Integration  

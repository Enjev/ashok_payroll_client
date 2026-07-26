# NammaTeam - User Roles and Access Management System

**Document Version:** 1.0
**Date:** August 5, 2025
**Application:** NammaTeam HRM Application
**Author:** Development Team

---

## Table of Contents

1. [Executive Summary](#executive-summary)
2. [System Roles Overview](#system-roles-overview)
3. [Detailed Access Matrix](#detailed-access-matrix)
4. [API Documentation](#api-documentation)
5. [Database Schema](#database-schema)
6. [Implementation Guidelines](#implementation-guidelines)
7. [Security Framework](#security-framework)
8. [Maintenance Procedures](#maintenance-procedures)

---

## Executive Summary

This document provides comprehensive documentation for the user roles and access management system in NammaTeam HRM application. The system implements Role-Based Access Control (RBAC) with hierarchical permissions, scope-based access, and dynamic role management capabilities.

### Key Features:

- **12 distinct user roles** covering all organizational levels
- **156 granular permissions** across 8 major modules
- **Dynamic role assignment** with temporal controls
- **Comprehensive audit trail** for compliance
- **API-first approach** for scalable integration

---

## System Roles Overview

### Role Hierarchy Structure

```
Super Admin (SA) 
└── System User (SU)

Org Admin (OA)
├── HR Admin (HRA)
├── Payroll Admin (PA)
├── L&D Admin (LDA)
├── Recruitment Admin (RA)
└── System Admin (SYS)

Manager Roles
├── Department Manager (DM)
├── Team Lead (TL)
└── Project Manager (PM)

Employee Roles
├── Regular Employee (EMP)
├── Contract Employee (CEMP)
└── Probation Employee (PEMP)

Special Roles
├── Finance Officer (FO)
├── Compliance Officer (CO)
└── Guest/Viewer (GUEST)
```

### Role Definitions

#### **Super Admin (SA)**

- **Description:** Complete system access with all administrative privileges
- **Level:** 0 (Highest of all)
- **User Count:** n users maximum
- **Key Responsibilities:**
  - System configuration and maintenance
  - Role and permission management
  - Security oversight
  - System backup and recovery

#### **System User (SU)**

- **Description:** Complete system access with view only privilege
- **Level:** 0 (Highest of all)
- **User Count:** n users maximum
- **Key Responsibilities:**
  - System configuration and maintenance
  - If Org Admin Added he can be a System Admin for Production Support
  - Security oversight
  - System backup and recovery

#### **Org Admin (OA) (Org Owner)**

- **Description:** Complete system access with all administrative privileges
- **Level:** 1 (Highest)
- **User Count:** 1 users maximum
- **Key Responsibilities:**
  - System configuration and maintenance
  - User Role management
  - Security oversight
  - System backup and recovery

#### **HR Admin (HRA)**

- **Description:** Human Resources administration with employee lifecycle management
- **Level:** 2
- **User Count:** 5-10 users
- **Key Responsibilities:**
  - Employee onboarding and management
  - Attendance and leave administration
  - Performance management oversight
  - Recruitment coordination

#### **Payroll Admin (PA)**

- **Description:** Payroll processing and financial administration
- **Level:** 2
- **User Count:** 2-5 users
- **Key Responsibilities:**
  - Monthly salary processing
  - Tax calculations and compliance
  - Reimbursement processing
  - Financial reporting

#### **Department Manager (DM)**

- **Description:** Departmental oversight with team management capabilities
- **Level:** 3
- **User Count:** 15-25 users
- **Key Responsibilities:**
  - Team performance management
  - Leave approvals
  - Budget oversight
  - Departmental reporting

#### **Regular Employee (EMP)**

- **Description:** Standard employee with self-service capabilities
- **Level:** 5
- **User Count:** 400-500 users
- **Key Responsibilities:**
  - Personal profile management
  - Leave applications
  - Time tracking
  - Self-service requests

---

## Detailed Access Matrix

### Module-Based Access Control

| **Module/Feature** | **Super Admin** | **HR Admin** | **Payroll Admin** | **Manager** | **Employee** | **Guest** |
| ------------------------ | --------------------- | ------------------ | ----------------------- | ----------------- | ------------------ | --------------- |

#### **Employee Management Module**

| Feature               | SA      | HRA     | PA      | MGR          | EMP                | GUEST           |
| --------------------- | ------- | ------- | ------- | ------------ | ------------------ | --------------- |
| Employee Registration | ✅ Full | ✅ Full | ❌      | ✅ View Team | ❌                 | ❌              |
| Employee Profiles     | ✅ Full | ✅ Full | ✅ View | ✅ View Team | ✅ View Own        | ✅ View Limited |
| Employee Directory    | ✅ Full | ✅ Full | ✅ View | ✅ View      | ❌                 | ❌              |
| Bulk Operations       | ✅      | ✅      | ❌      | ❌           | ❌                 | ❌              |
| Profile Updates       | ✅ Any  | ✅ Any  | ❌      | ✅ Team      | ✅ Own (Add Only) | ❌              |
| Document Management   | ✅ All  | ✅ All  | ✅ View | ✅ Team      | ✅ Own (Add Only)  | ❌              |

#### **Attendance & Time Management Module**

| Feature            | SA        | HRA         | PA      | MGR        | EMP        | GUEST   |
| ------------------ | --------- | ----------- | ------- | ---------- | ---------- | ------- |
| Clock In/Out       | ✅        | ✅ Override | ❌      | ✅ Own     | ✅ Own     | ❌      |
| Attendance Reports | ✅ Full   | ✅ Full     | ✅ View | ✅ Team    | ✅ Own     | ❌      |
| Leave Management   | ✅ Full   | ✅ Full     | ❌      | ✅ Approve | ✅ Apply   | ❌      |
| Shift Management   | ✅        | ✅          | ❌      | ✅ Team    | ❌         | ❌      |
| Overtime Approval  | ✅        | ✅          | ❌      | ✅ Team    | ✅ Request | ❌      |
| Holiday Calendar   | ✅ Manage | ✅ Manage   | ✅ View | ✅ View    | ✅ View    | ✅ View |

#### **Payroll Management Module**

| Feature           | SA          | HRA         | PA           | MGR                | EMP             | GUEST |
| ----------------- | ----------- | ----------- | ------------ | ------------------ | --------------- | ----- |
| Salary Processing | ✅          | ❌          | ✅ Full      | ❌                 | ❌              | ❌    |
| Payslips          | ✅ View All | ✅ View All | ✅ Full      | ✅ Team            | ✅ Own          | ❌    |
| Tax Management    | ✅          | ❌          | ✅ Full      | ❌                 | ✅ Own          | ❌    |
| Reimbursements    | ✅ Approve  | ✅ View     | ✅ Process   | ✅ Approve/Forward | ✅ Apply/Delete | ❌    |
| Salary Structure  | ✅ Define   | ✅ View     | ✅ Implement | ✅ View Team       | ✅ View Own     | ❌    |
| Bonus Processing  | ✅          | ❌          | ✅           | ✅ Recommend       | ❌              | ❌    |

#### **Performance Management Module**

| Feature             | SA           | HRA           | PA | MGR          | EMP            | GUEST |
| ------------------- | ------------ | ------------- | -- | ------------ | -------------- | ----- |
| Goals & KPIs        | ✅ Full      | ✅ View       | ❌ | ✅ Team      | ✅ Own         | ❌    |
| Performance Reviews | ✅ Full      | ✅ Manage     | ❌ | ✅ Conduct   | ✅ Participate | ❌    |
| 360 Feedback        | ✅ Configure | ✅ Manage     | ❌ | ✅ Give/View | ✅ Give/View   | ❌    |
| Career Planning     | ✅ View All  | ✅ Facilitate | ❌ | ✅ Guide     | ✅ Own         | ❌    |
| Performance Reports | ✅ All       | ✅ All        | ❌ | ✅ Team      | ✅ Own         | ❌    |

#### **Recruitment & Talent Acquisition Module**

| Feature              | SA | HRA     | PA | MGR            | EMP | GUEST |
| -------------------- | -- | ------- | -- | -------------- | --- | ----- |
| Job Postings         | ✅ | ✅      | ❌ | ✅ Request     | ❌  | ❌    |
| Candidate Management | ✅ | ✅ Full | ❌ | ✅ Interview   | ❌  | ❌    |
| Interview Scheduling | ✅ | ✅      | ❌ | ✅ Participate | ❌  | ❌    |
| Offer Management     | ✅ | ✅      | ❌ | ✅ Input       | ❌  | ❌    |
| Onboarding Pipeline  | ✅ | ✅      | ❌ | ✅ Handover    | ❌  | ❌    |

#### **Learning & Development Module**

| Feature             | SA          | HRA       | PA | MGR          | EMP       | GUEST |
| ------------------- | ----------- | --------- | -- | ------------ | --------- | ----- |
| Training Management | ✅          | ✅        | ❌ | ✅ Nominate  | ✅ Enroll | ❌    |
| Skill Assessment    | ✅          | ✅        | ❌ | ✅ Team      | ✅ Own    | ❌    |
| Certifications      | ✅ View All | ✅ Verify | ❌ | ✅ Team      | ✅ Own    | ❌    |
| Course Management   | ✅ Create   | ✅ Assign | ❌ | ✅ Recommend | ✅ Take   | ❌    |
| Learning Analytics  | ✅ All      | ✅ All    | ❌ | ✅ Team      | ✅ Own    | ❌    |

#### **Reports & Analytics Module**

| Feature             | SA     | HRA   | PA         | MGR     | EMP    | GUEST |
| ------------------- | ------ | ----- | ---------- | ------- | ------ | ----- |
| HR Dashboard        | ✅     | ✅    | ✅ Limited | ✅ Team | ❌     | ❌    |
| Custom Reports      | ✅     | ✅    | ✅ Payroll | ✅ Team | ❌     | ❌    |
| Compliance Reports  | ✅     | ✅    | ✅         | ❌      | ❌     | ❌    |
| Data Analytics      | ✅     | ✅    | ✅ Limited | ✅ Team | ❌     | ❌    |
| Export Capabilities | ✅ All | ✅ HR | ✅ Payroll | ✅ Team | ✅ Own | ❌    |

#### **System Administration Module**

| Feature                | SA | HRA        | PA | MGR | EMP | GUEST |
| ---------------------- | -- | ---------- | -- | --- | --- | ----- |
| User Management        | ✅ | ✅ Limited | ❌ | ❌  | ❌  | ❌    |
| Role Management        | ✅ | ❌         | ❌ | ❌  | ❌  | ❌    |
| System Settings        | ✅ | ❌         | ❌ | ❌  | ❌  | ❌    |
| Audit Logs             | ✅ | ✅ View    | ❌ | ❌  | ❌  | ❌    |
| Data Backup            | ✅ | ❌         | ❌ | ❌  | ❌  | ❌    |
| Integration Management | ✅ | ❌         | ❌ | ❌  | ❌  | ❌    |

#### Exist

---

## API Documentation

### Core API Endpoints

#### **Role Management APIs**

```
GET    /api/v1/roles                          # List all roles
POST   /api/v1/roles                          # Create new role
GET    /api/v1/roles/{roleId}                 # Get role details
PUT    /api/v1/roles/{roleId}                 # Update role
DELETE /api/v1/roles/{roleId}                 # Delete role
GET    /api/v1/roles/{roleId}/permissions     # Get role permissions
PUT    /api/v1/roles/{roleId}/permissions     # Update role permissions
POST   /api/v1/roles/{roleId}/clone           # Clone existing role
```

#### **Permission Management APIs**

```
GET    /api/v1/permissions                     # List all permissions
GET    /api/v1/permissions/modules             # List permission modules
GET    /api/v1/permissions/groups              # List permission groups
POST   /api/v1/permissions/groups              # Create permission group
GET    /api/v1/permissions/matrix              # Get complete permission matrix
```

#### **User Role Assignment APIs**

```
GET    /api/v1/users/{userId}/roles            # Get user roles
POST   /api/v1/users/{userId}/roles            # Assign role to user
DELETE /api/v1/users/{userId}/roles/{roleId}   # Remove role from user
GET    /api/v1/users/{userId}/permissions      # Get effective permissions
POST   /api/v1/users/bulk-assign-roles         # Bulk role assignment
```

### Sample API Responses

#### **GET /api/v1/roles - List All Roles**

```json
{
  "success": true,
  "data": {
    "roles": [
      {
        "id": "role_001",
        "code": "SA",
        "name": "Super Admin",
        "description": "Full system access with all privileges",
        "level": 1,
        "type": "system",
        "status": "active",
        "userCount": 2,
        "createdAt": "2024-01-01T00:00:00Z",
        "permissions": {
          "count": 156,
          "summary": ["all_access"]
        }
      },
      {
        "id": "role_002",
        "code": "HRA",
        "name": "HR Admin",
        "description": "Human Resources administration access",
        "level": 2,
        "type": "admin",
        "status": "active",
        "userCount": 5,
        "createdAt": "2024-01-01T00:00:00Z",
        "permissions": {
          "count": 89,
          "summary": ["employee_management", "attendance", "performance", "recruitment", "learning"]
        }
      }
    ],
    "pagination": {
      "total": 12,
      "page": 1,
      "perPage": 20
    }
  }
}
```

#### **GET /api/v1/roles//permissions - Detailed Role Permissions**

```json
{
  "success": true,
  "data": {
    "role": {
      "id": "role_002",
      "name": "HR Admin"
    },
    "permissions": [
      {
        "module": "employee_management",
        "moduleName": "Employee Management",
        "permissions": [
          {
            "id": "perm_001",
            "code": "employee.create",
            "name": "Create Employee",
            "description": "Can create new employee records",
            "allowed": true
          },
          {
            "id": "perm_002",
            "code": "employee.read",
            "name": "View Employee",
            "description": "Can view employee details",
            "allowed": true,
            "scope": "all"
          },
          {
            "id": "perm_003",
            "code": "employee.update",
            "name": "Update Employee",
            "description": "Can update employee information",
            "allowed": true,
            "scope": "all"
          },
          {
            "id": "perm_004",
            "code": "employee.delete",
            "name": "Delete Employee",
            "description": "Can delete employee records",
            "allowed": false
          }
        ]
      }
    ]
  }
}
```

#### **GET /api/v1/users//permissions - User Effective Permissions**

```json
{
  "success": true,
  "data": {
    "user": {
      "id": "user_12345",
      "name": "Rajesh Kumar",
      "email": "rajesh.kumar@nammateam.com"
    },
    "roles": [
      {
        "id": "role_004",
        "name": "Department Manager",
        "type": "primary"
      },
      {
        "id": "role_008",
        "name": "Interview Panel",
        "type": "additional"
      }
    ],
    "effectivePermissions": {
      "employee_management": {
        "view": {
          "allowed": true,
          "scope": "department",
          "departments": ["IT", "Engineering"]
        },
        "create": {
          "allowed": false
        },
        "update": {
          "allowed": true,
          "scope": "reportees"
        }
      },
      "leave_management": {
        "approve": {
          "allowed": true,
          "scope": "reportees",
          "maxDays": 10
        },
        "apply": {
          "allowed": true,
          "scope": "self"
        }
      }
    },
    "dataAccess": {
      "employeeIds": ["emp_001", "emp_002", "emp_003"],
      "departmentIds": ["dept_it", "dept_eng"],
      "locationIds": ["loc_chennai"]
    }
  }
}
```

---

## Database Schema

### Core Tables Structure

#### **1. Roles Table**

```sql
CREATE TABLE roles (
    id VARCHAR(50) PRIMARY KEY,
    code VARCHAR(20) UNIQUE NOT NULL,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    type ENUM('system', 'admin', 'manager', 'user', 'custom') NOT NULL,
    level INT NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    is_system BOOLEAN DEFAULT FALSE,
    created_by VARCHAR(50),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_type (type),
    INDEX idx_level (level)
);
```

#### **2. Permissions Table**

```sql
CREATE TABLE permissions (
    id VARCHAR(50) PRIMARY KEY,
    code VARCHAR(100) UNIQUE NOT NULL,
    name VARCHAR(200) NOT NULL,
    description TEXT,
    module VARCHAR(50) NOT NULL,
    action VARCHAR(50) NOT NULL,
    resource VARCHAR(50) NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_module (module),
    INDEX idx_resource_action (resource, action)
);
```

#### **3. Role Permissions Mapping**

```sql
CREATE TABLE role_permissions (
    id VARCHAR(50) PRIMARY KEY,
    role_id VARCHAR(50) NOT NULL,
    permission_id VARCHAR(50) NOT NULL,
    scope ENUM('all', 'department', 'team', 'reportees', 'self') DEFAULT 'self',
    conditions JSON,
    granted_by VARCHAR(50),
    granted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY unique_role_permission (role_id, permission_id),
    FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE,
    FOREIGN KEY (permission_id) REFERENCES permissions(id) ON DELETE CASCADE,
    INDEX idx_role (role_id)
);
```

#### **4. User Roles Mapping**

```sql
CREATE TABLE user_roles (
    id VARCHAR(50) PRIMARY KEY,
    user_id VARCHAR(50) NOT NULL,
    role_id VARCHAR(50) NOT NULL,
    type ENUM('primary', 'additional', 'temporary') DEFAULT 'primary',
    scope_type ENUM('global', 'department', 'location', 'custom') DEFAULT 'global',
    scope_values JSON,
    valid_from TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    valid_to TIMESTAMP NULL,
    assigned_by VARCHAR(50),
    assigned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY unique_user_role (user_id, role_id, type),
    FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE,
    INDEX idx_user (user_id),
    INDEX idx_valid_dates (valid_from, valid_to)
);
```

#### **5. Permission Audit Log**

```sql
CREATE TABLE permission_audit_log (
    id VARCHAR(50) PRIMARY KEY,
    entity_type ENUM('role', 'user', 'permission') NOT NULL,
    entity_id VARCHAR(50) NOT NULL,
    action ENUM('create', 'update', 'delete', 'assign', 'revoke') NOT NULL,
    changes JSON,
    performed_by VARCHAR(50) NOT NULL,
    performed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    ip_address VARCHAR(45),
    user_agent TEXT,
    INDEX idx_entity (entity_type, entity_id),
    INDEX idx_performed_at (performed_at)
);
```

---

## Implementation Guidelines

### **1. Hierarchical Permission Inheritance**

```javascript
// Roles inherit permissions from parent roles
const roleHierarchy = {
  'super_admin': {
    inherits: [],
    level: 1
  },
  'hr_admin': {
    inherits: ['employee'],
    level: 2
  },
  'manager': {
    inherits: ['employee'],
    level: 3
  },
  'employee': {
    inherits: ['guest'],
    level: 4
  }
};
```

### **2. Scope-Based Access Control**

```javascript
// Define different scopes for permissions
const scopes = {
  'all': 'Access to all records',
  'department': 'Access to department records only',
  'team': 'Access to team records only',
  'reportees': 'Access to direct reports only',
  'self': 'Access to own records only'
};
```

### **3. Permission Checking Service**

```javascript
class PermissionService {
  /**
   * Check if user has permission
   * @param {string} userId - User ID
   * @param {string} permission - Permission code
   * @param {object} context - Additional context
   * @returns {Promise<boolean>}
   */
  async hasPermission(userId, permission, context = {}) {
    try {
      const response = await api.post('/api/v1/access/check', {
        userId,
        permission,
        resource: context.resource,
        resourceId: context.resourceId,
        action: context.action
      });
  
      return response.data.allowed;
    } catch (error) {
      console.error('Permission check failed:', error);
      return false;
    }
  }

  /**
   * Get user's effective permissions
   * @param {string} userId - User ID
   * @returns {Promise<object>}
   */
  async getUserPermissions(userId) {
    const cacheKey = `permissions_${userId}`;
    const cached = cache.get(cacheKey);
  
    if (cached) return cached;
  
    const response = await api.get(`/api/v1/users/${userId}/permissions`);
    const permissions = response.data.effectivePermissions;
  
    // Cache for 5 minutes
    cache.set(cacheKey, permissions, 300);
  
    return permissions;
  }
}
```

---

## Security Framework

### **1. Security Principles**

#### **Principle of Least Privilege**

- Users are granted only the minimum permissions necessary
- Default to deny access unless explicitly granted
- Regular permission audits and cleanup

#### **Defense in Depth**

- Multiple layers of security checks
- API-level, service-level, and UI-level validation
- Input sanitization and validation

#### **Zero Trust Architecture**

- Verify every request regardless of source
- Continuous authentication and authorization
- Monitor and log all access attempts

### **2. Authentication & Authorization Flow**

```
1. User Login → JWT Token Generation
2. Token Validation → Role Retrieval
3. Permission Lookup → Scope Validation
4. Resource Access → Audit Logging
```

### **3. Security Controls**

#### **Access Controls**

- Multi-factor authentication for admin roles
- Session timeout and management
- IP-based access restrictions
- Device-based authentication

#### **Data Protection**

- Encryption at rest and in transit
- PII data masking
- Secure data transmission
- Regular security assessments

#### **Monitoring & Compliance**

- Real-time security monitoring
- Automated threat detection
- Compliance reporting
- Incident response procedures

---

## Maintenance Procedures

### **1. Regular Maintenance Tasks**

#### **Daily Tasks**

- Monitor system performance
- Review security logs
- Check authentication failures
- Validate backup completion

#### **Weekly Tasks**

- Permission audit review
- User access review
- Performance optimization
- Security patch assessment

#### **Monthly Tasks**

- Comprehensive security audit
- Permission cleanup
- Role effectiveness review
- Documentation updates

#### **Quarterly Tasks**

- Full security assessment
- Compliance review
- Disaster recovery testing
- Permission matrix review

### **2. Role Management Procedures**

#### **Adding New Roles**

1. Business requirement analysis
2. Permission mapping
3. Security review and approval
4. Implementation and testing
5. Documentation update
6. User training

#### **Modifying Existing Roles**

1. Change request evaluation
2. Impact analysis
3. Security assessment
4. Implementation planning
5. Change implementation
6. Post-implementation review

#### **Removing Roles**

1. Usage analysis
2. User migration planning
3. Data preservation
4. Role deactivation
5. Cleanup procedures
6. Documentation update

### **3. Emergency Procedures**

#### **Security Breach Response**

1. Immediate access revocation
2. Incident containment
3. Forensic analysis
4. System recovery
5. Security enhancement
6. Stakeholder communication

#### **System Recovery**

1. Backup restoration
2. Permission validation
3. System integrity check
4. User access verification
5. Full system testing
6. Go-live approval

---

## Appendices

### **Appendix A: Permission Codes Reference**

| Code                | Module              | Description                 |
| ------------------- | ------------------- | --------------------------- |
| employee.create     | Employee Management | Create new employee records |
| employee.read       | Employee Management | View employee information   |
| employee.update     | Employee Management | Update employee details     |
| employee.delete     | Employee Management | Delete employee records     |
| attendance.mark     | Attendance          | Mark attendance             |
| attendance.override | Attendance          | Override attendance records |
| leave.apply         | Leave Management    | Apply for leave             |
| leave.approve       | Leave Management    | Approve leave requests      |
| payroll.process     | Payroll             | Process monthly payroll     |
| payroll.view        | Payroll             | View payroll information    |

### **Appendix B: Scope Definitions**

| Scope      | Description                       | Example Use Case                  |
| ---------- | --------------------------------- | --------------------------------- |
| all        | Access to all organizational data | Super Admin viewing all employees |
| department | Access to departmental data       | HR Admin managing IT department   |
| team       | Access to team-specific data      | Team Lead viewing team members    |
| reportees  | Access to direct reports          | Manager approving team leave      |
| self       | Access to personal data only      | Employee viewing own payslip      |

### **Appendix C: Compliance Requirements**

#### **Data Protection Compliance**

- GDPR compliance for EU operations
- SOX compliance for financial data
- Local data protection laws
- Industry-specific regulations

#### **Audit Requirements**

- All permission changes logged
- User access regularly reviewed
- Compliance reports generated
- External audit preparation

---

**Document Control:**

- **Version:** 1.0
- **Last Updated:** August 5, 2025
- **Next Review:** November 5, 2025
- **Approved By:** Development Team Lead
- **Classification:** Internal Use Only
  NammaTeam_User_Roles_Access_Management.md
  Zoomed into item.

# NammaTeam - User Roles and Access Management System

**Document Version:** 1.0
**Date:** August 5, 2025
**Application:** NammaTeam HRM Application
**Author:** Development Team

---

## Table of Contents

1. [Executive Summary](#executive-summary)
2. [System Roles Overview](#system-roles-overview)
3. [Detailed Access Matrix](#detailed-access-matrix)
4. [API Documentation](#api-documentation)
5. [Database Schema](#database-schema)
6. [Implementation Guidelines](#implementation-guidelines)
7. [Security Framework](#security-framework)
8. [Maintenance Procedures](#maintenance-procedures)

---

## Executive Summary

This document provides comprehensive documentation for the user roles and access management system in NammaTeam HRM application. The system implements Role-Based Access Control (RBAC) with hierarchical permissions, scope-based access, and dynamic role management capabilities.

### Key Features:

- **12 distinct user roles** covering all organizational levels
- **156 granular permissions** across 8 major modules
- **Dynamic role assignment** with temporal controls
- **Comprehensive audit trail** for compliance
- **API-first approach** for scalable integration

---

## System Roles Overview

### Role Hierarchy Structure

```
Super Admin (SA)
├── HR Admin (HRA)
├── Payroll Admin (PA)
├── L&D Admin (LDA)
├── Recruitment Admin (RA)
└── System Admin (SYS)

Manager Roles
├── Department Manager (DM)
├── Team Lead (TL)
└── Project Manager (PM)

Employee Roles
├── Regular Employee (EMP)
├── Contract Employee (CEMP)
└── Probation Employee (PEMP)

Special Roles
├── Finance Officer (FO)
├── Compliance Officer (CO)
└── Guest/Viewer (GUEST)
```

### Role Definitions

#### **Super Admin (SA)**

- **Description:** Complete system access with all administrative privileges
- **Level:** 1 (Highest)
- **User Count:** 2-3 users maximum
- **Key Responsibilities:**
  - System configuration and maintenance
  - Role and permission management
  - Security oversight
  - System backup and recovery

#### **HR Admin (HRA)**

- **Description:** Human Resources administration with employee lifecycle management
- **Level:** 2
- **User Count:** 5-10 users
- **Key Responsibilities:**
  - Employee onboarding and management
  - Attendance and leave administration
  - Performance management oversight
  - Recruitment coordination

#### **Payroll Admin (PA)**

- **Description:** Payroll processing and financial administration
- **Level:** 2
- **User Count:** 2-5 users
- **Key Responsibilities:**
  - Monthly salary processing
  - Tax calculations and compliance
  - Reimbursement processing
  - Financial reporting

#### **Department Manager (DM)**

- **Description:** Departmental oversight with team management capabilities
- **Level:** 3
- **User Count:** 15-25 users
- **Key Responsibilities:**
  - Team performance management
  - Leave approvals
  - Budget oversight
  - Departmental reporting

#### **Regular Employee (EMP)**

- **Description:** Standard employee with self-service capabilities
- **Level:** 5
- **User Count:** 400-500 users
- **Key Responsibilities:**
  - Personal profile management
  - Leave applications
  - Time tracking
  - Self-service requests

---

## Detailed Access Matrix

### Module-Based Access Control

| **Module/Feature** | **Super Admin** | **HR Admin** | **Payroll Admin** | **Manager** | **Employee** | **Guest** |
| ------------------------ | --------------------- | ------------------ | ----------------------- | ----------------- | ------------------ | --------------- |

#### **Employee Management Module**

| Feature               | SA      | HRA     | PA      | MGR          | EMP         | GUEST           |
| --------------------- | ------- | ------- | ------- | ------------ | ----------- | --------------- |
| Employee Registration | ✅ Full | ✅ Full | ❌      | ✅ View Team | ❌          | ❌              |
| Employee Profiles     | ✅ Full | ✅ Full | ✅ View | ✅ View Team | ✅ View Own | ✅ View Limited |
| Employee Directory    | ✅ Full | ✅ Full | ✅ View | ✅ View      | ✅ View     | ✅ View         |
| Bulk Operations       | ✅      | ✅      | ❌      | ❌           | ❌          | ❌              |
| Profile Updates       | ✅ Any  | ✅ Any  | ❌      | ✅ Team      | ✅ Own      | ❌              |
| Document Management   | ✅ All  | ✅ All  | ✅ View | ✅ Team      | ✅ Own      | ❌              |

#### **Attendance & Time Management Module**

| Feature            | SA        | HRA         | PA      | MGR        | EMP        | GUEST   |
| ------------------ | --------- | ----------- | ------- | ---------- | ---------- | ------- |
| Clock In/Out       | ✅        | ✅ Override | ❌      | ✅ Own     | ✅ Own     | ❌      |
| Attendance Reports | ✅ Full   | ✅ Full     | ✅ View | ✅ Team    | ✅ Own     | ❌      |
| Leave Management   | ✅ Full   | ✅ Full     | ❌      | ✅ Approve | ✅ Apply   | ❌      |
| Shift Management   | ✅        | ✅          | ❌      | ✅ Team    | ❌         | ❌      |
| Overtime Approval  | ✅        | ✅          | ❌      | ✅ Team    | ✅ Request | ❌      |
| Holiday Calendar   | ✅ Manage | ✅ Manage   | ✅ View | ✅ View    | ✅ View    | ✅ View |

#### **Payroll Management Module**

| Feature           | SA          | HRA         | PA           | MGR          | EMP         | GUEST |
| ----------------- | ----------- | ----------- | ------------ | ------------ | ----------- | ----- |
| Salary Processing | ✅          | ❌          | ✅ Full      | ❌           | ❌          | ❌    |
| Payslips          | ✅ View All | ✅ View All | ✅ Full      | ✅ Team      | ✅ Own      | ❌    |
| Tax Management    | ✅          | ❌          | ✅ Full      | ❌           | ✅ Own      | ❌    |
| Reimbursements    | ✅ Approve  | ✅ View     | ✅ Process   | ✅ Approve   | ✅ Apply    | ❌    |
| Salary Structure  | ✅ Define   | ✅ View     | ✅ Implement | ✅ View Team | ✅ View Own | ❌    |
| Bonus Processing  | ✅          | ❌          | ✅           | ✅ Recommend | ❌          | ❌    |

#### **Performance Management Module**

| Feature             | SA           | HRA           | PA | MGR          | EMP            | GUEST |
| ------------------- | ------------ | ------------- | -- | ------------ | -------------- | ----- |
| Goals & KPIs        | ✅ Full      | ✅ View       | ❌ | ✅ Team      | ✅ Own         | ❌    |
| Performance Reviews | ✅ Full      | ✅ Manage     | ❌ | ✅ Conduct   | ✅ Participate | ❌    |
| 360 Feedback        | ✅ Configure | ✅ Manage     | ❌ | ✅ Give/View | ✅ Give/View   | ❌    |
| Career Planning     | ✅ View All  | ✅ Facilitate | ❌ | ✅ Guide     | ✅ Own         | ❌    |
| Performance Reports | ✅ All       | ✅ All        | ❌ | ✅ Team      | ✅ Own         | ❌    |

#### **Recruitment & Talent Acquisition Module**

| Feature              | SA | HRA     | PA | MGR            | EMP | GUEST |
| -------------------- | -- | ------- | -- | -------------- | --- | ----- |
| Job Postings         | ✅ | ✅      | ❌ | ✅ Request     | ❌  | ❌    |
| Candidate Management | ✅ | ✅ Full | ❌ | ✅ Interview   | ❌  | ❌    |
| Interview Scheduling | ✅ | ✅      | ❌ | ✅ Participate | ❌  | ❌    |
| Offer Management     | ✅ | ✅      | ❌ | ✅ Input       | ❌  | ❌    |
| Onboarding Pipeline  | ✅ | ✅      | ❌ | ✅ Handover    | ❌  | ❌    |

#### **Learning & Development Module**

| Feature             | SA          | HRA       | PA | MGR          | EMP       | GUEST |
| ------------------- | ----------- | --------- | -- | ------------ | --------- | ----- |
| Training Management | ✅          | ✅        | ❌ | ✅ Nominate  | ✅ Enroll | ❌    |
| Skill Assessment    | ✅          | ✅        | ❌ | ✅ Team      | ✅ Own    | ❌    |
| Certifications      | ✅ View All | ✅ Verify | ❌ | ✅ Team      | ✅ Own    | ❌    |
| Course Management   | ✅ Create   | ✅ Assign | ❌ | ✅ Recommend | ✅ Take   | ❌    |
| Learning Analytics  | ✅ All      | ✅ All    | ❌ | ✅ Team      | ✅ Own    | ❌    |

#### **Reports & Analytics Module**

| Feature             | SA     | HRA   | PA         | MGR     | EMP    | GUEST |
| ------------------- | ------ | ----- | ---------- | ------- | ------ | ----- |
| HR Dashboard        | ✅     | ✅    | ✅ Limited | ✅ Team | ❌     | ❌    |
| Custom Reports      | ✅     | ✅    | ✅ Payroll | ✅ Team | ❌     | ❌    |
| Compliance Reports  | ✅     | ✅    | ✅         | ❌      | ❌     | ❌    |
| Data Analytics      | ✅     | ✅    | ✅ Limited | ✅ Team | ❌     | ❌    |
| Export Capabilities | ✅ All | ✅ HR | ✅ Payroll | ✅ Team | ✅ Own | ❌    |

#### **System Administration Module**

| Feature                | SA | HRA        | PA | MGR | EMP | GUEST |
| ---------------------- | -- | ---------- | -- | --- | --- | ----- |
| User Management        | ✅ | ✅ Limited | ❌ | ❌  | ❌  | ❌    |
| Role Management        | ✅ | ❌         | ❌ | ❌  | ❌  | ❌    |
| System Settings        | ✅ | ❌         | ❌ | ❌  | ❌  | ❌    |
| Audit Logs             | ✅ | ✅ View    | ❌ | ❌  | ❌  | ❌    |
| Data Backup            | ✅ | ❌         | ❌ | ❌  | ❌  | ❌    |
| Integration Management | ✅ | ❌         | ❌ | ❌  | ❌  | ❌    |

---

## API Documentation

### Core API Endpoints

#### **Role Management APIs**

```
GET    /api/v1/roles                          # List all roles
POST   /api/v1/roles                          # Create new role
GET    /api/v1/roles/{roleId}                 # Get role details
PUT    /api/v1/roles/{roleId}                 # Update role
DELETE /api/v1/roles/{roleId}                 # Delete role
GET    /api/v1/roles/{roleId}/permissions     # Get role permissions
PUT    /api/v1/roles/{roleId}/permissions     # Update role permissions
POST   /api/v1/roles/{roleId}/clone           # Clone existing role
```

#### **Permission Management APIs**

```
GET    /api/v1/permissions                     # List all permissions
GET    /api/v1/permissions/modules             # List permission modules
GET    /api/v1/permissions/groups              # List permission groups
POST   /api/v1/permissions/groups              # Create permission group
GET    /api/v1/permissions/matrix              # Get complete permission matrix
```

#### **User Role Assignment APIs**

```
GET    /api/v1/users/{userId}/roles            # Get user roles
POST   /api/v1/users/{userId}/roles            # Assign role to user
DELETE /api/v1/users/{userId}/roles/{roleId}   # Remove role from user
GET    /api/v1/users/{userId}/permissions      # Get effective permissions
POST   /api/v1/users/bulk-assign-roles         # Bulk role assignment
```

### Sample API Responses

#### **GET /api/v1/roles - List All Roles**

```json
{
  "success": true,
  "data": {
    "roles": [
      {
        "id": "role_001",
        "code": "SA",
        "name": "Super Admin",
        "description": "Full system access with all privileges",
        "level": 1,
        "type": "system",
        "status": "active",
        "userCount": 2,
        "createdAt": "2024-01-01T00:00:00Z",
        "permissions": {
          "count": 156,
          "summary": ["all_access"]
        }
      },
      {
        "id": "role_002",
        "code": "HRA",
        "name": "HR Admin",
        "description": "Human Resources administration access",
        "level": 2,
        "type": "admin",
        "status": "active",
        "userCount": 5,
        "createdAt": "2024-01-01T00:00:00Z",
        "permissions": {
          "count": 89,
          "summary": ["employee_management", "attendance", "performance", "recruitment", "learning"]
        }
      }
    ],
    "pagination": {
      "total": 12,
      "page": 1,
      "perPage": 20
    }
  }
}
```

#### **GET /api/v1/roles//permissions - Detailed Role Permissions**

```json
{
  "success": true,
  "data": {
    "role": {
      "id": "role_002",
      "name": "HR Admin"
    },
    "permissions": [
      {
        "module": "employee_management",
        "moduleName": "Employee Management",
        "permissions": [
          {
            "id": "perm_001",
            "code": "employee.create",
            "name": "Create Employee",
            "description": "Can create new employee records",
            "allowed": true
          },
          {
            "id": "perm_002",
            "code": "employee.read",
            "name": "View Employee",
            "description": "Can view employee details",
            "allowed": true,
            "scope": "all"
          },
          {
            "id": "perm_003",
            "code": "employee.update",
            "name": "Update Employee",
            "description": "Can update employee information",
            "allowed": true,
            "scope": "all"
          },
          {
            "id": "perm_004",
            "code": "employee.delete",
            "name": "Delete Employee",
            "description": "Can delete employee records",
            "allowed": false
          }
        ]
      }
    ]
  }
}
```

#### **GET /api/v1/users//permissions - User Effective Permissions**

```json
{
  "success": true,
  "data": {
    "user": {
      "id": "user_12345",
      "name": "Rajesh Kumar",
      "email": "rajesh.kumar@nammateam.com"
    },
    "roles": [
      {
        "id": "role_004",
        "name": "Department Manager",
        "type": "primary"
      },
      {
        "id": "role_008",
        "name": "Interview Panel",
        "type": "additional"
      }
    ],
    "effectivePermissions": {
      "employee_management": {
        "view": {
          "allowed": true,
          "scope": "department",
          "departments": ["IT", "Engineering"]
        },
        "create": {
          "allowed": false
        },
        "update": {
          "allowed": true,
          "scope": "reportees"
        }
      },
      "leave_management": {
        "approve": {
          "allowed": true,
          "scope": "reportees",
          "maxDays": 10
        },
        "apply": {
          "allowed": true,
          "scope": "self"
        }
      }
    },
    "dataAccess": {
      "employeeIds": ["emp_001", "emp_002", "emp_003"],
      "departmentIds": ["dept_it", "dept_eng"],
      "locationIds": ["loc_chennai"]
    }
  }
}
```

---

## Database Schema

### Core Tables Structure

#### **1. Roles Table**

```sql
CREATE TABLE roles (
    id VARCHAR(50) PRIMARY KEY,
    code VARCHAR(20) UNIQUE NOT NULL,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    type ENUM('system', 'admin', 'manager', 'user', 'custom') NOT NULL,
    level INT NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    is_system BOOLEAN DEFAULT FALSE,
    created_by VARCHAR(50),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_type (type),
    INDEX idx_level (level)
);
```

#### **2. Permissions Table**

```sql
CREATE TABLE permissions (
    id VARCHAR(50) PRIMARY KEY,
    code VARCHAR(100) UNIQUE NOT NULL,
    name VARCHAR(200) NOT NULL,
    description TEXT,
    module VARCHAR(50) NOT NULL,
    action VARCHAR(50) NOT NULL,
    resource VARCHAR(50) NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_module (module),
    INDEX idx_resource_action (resource, action)
);
```

#### **3. Role Permissions Mapping**

```sql
CREATE TABLE role_permissions (
    id VARCHAR(50) PRIMARY KEY,
    role_id VARCHAR(50) NOT NULL,
    permission_id VARCHAR(50) NOT NULL,
    scope ENUM('all', 'department', 'team', 'reportees', 'self') DEFAULT 'self',
    conditions JSON,
    granted_by VARCHAR(50),
    granted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY unique_role_permission (role_id, permission_id),
    FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE,
    FOREIGN KEY (permission_id) REFERENCES permissions(id) ON DELETE CASCADE,
    INDEX idx_role (role_id)
);
```

#### **4. User Roles Mapping**

```sql
CREATE TABLE user_roles (
    id VARCHAR(50) PRIMARY KEY,
    user_id VARCHAR(50) NOT NULL,
    role_id VARCHAR(50) NOT NULL,
    type ENUM('primary', 'additional', 'temporary') DEFAULT 'primary',
    scope_type ENUM('global', 'department', 'location', 'custom') DEFAULT 'global',
    scope_values JSON,
    valid_from TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    valid_to TIMESTAMP NULL,
    assigned_by VARCHAR(50),
    assigned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY unique_user_role (user_id, role_id, type),
    FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE,
    INDEX idx_user (user_id),
    INDEX idx_valid_dates (valid_from, valid_to)
);
```

#### **5. Permission Audit Log**

```sql
CREATE TABLE permission_audit_log (
    id VARCHAR(50) PRIMARY KEY,
    entity_type ENUM('role', 'user', 'permission') NOT NULL,
    entity_id VARCHAR(50) NOT NULL,
    action ENUM('create', 'update', 'delete', 'assign', 'revoke') NOT NULL,
    changes JSON,
    performed_by VARCHAR(50) NOT NULL,
    performed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    ip_address VARCHAR(45),
    user_agent TEXT,
    INDEX idx_entity (entity_type, entity_id),
    INDEX idx_performed_at (performed_at)
);
```

---

## Implementation Guidelines

### **1. Hierarchical Permission Inheritance**

```javascript
// Roles inherit permissions from parent roles
const roleHierarchy = {
  'super_admin': {
    inherits: [],
    level: 1
  },
  'hr_admin': {
    inherits: ['employee'],
    level: 2
  },
  'manager': {
    inherits: ['employee'],
    level: 3
  },
  'employee': {
    inherits: ['guest'],
    level: 4
  }
};
```

### **2. Scope-Based Access Control**

```javascript
// Define different scopes for permissions
const scopes = {
  'all': 'Access to all records',
  'department': 'Access to department records only',
  'team': 'Access to team records only',
  'reportees': 'Access to direct reports only',
  'self': 'Access to own records only'
};
```

### **3. Permission Checking Service**

```javascript
class PermissionService {
  /**
   * Check if user has permission
   * @param {string} userId - User ID
   * @param {string} permission - Permission code
   * @param {object} context - Additional context
   * @returns {Promise<boolean>}
   */
  async hasPermission(userId, permission, context = {}) {
    try {
      const response = await api.post('/api/v1/access/check', {
        userId,
        permission,
        resource: context.resource,
        resourceId: context.resourceId,
        action: context.action
      });
  
      return response.data.allowed;
    } catch (error) {
      console.error('Permission check failed:', error);
      return false;
    }
  }

  /**
   * Get user's effective permissions
   * @param {string} userId - User ID
   * @returns {Promise<object>}
   */
  async getUserPermissions(userId) {
    const cacheKey = `permissions_${userId}`;
    const cached = cache.get(cacheKey);
  
    if (cached) return cached;
  
    const response = await api.get(`/api/v1/users/${userId}/permissions`);
    const permissions = response.data.effectivePermissions;
  
    // Cache for 5 minutes
    cache.set(cacheKey, permissions, 300);
  
    return permissions;
  }
}
```

---

## Security Framework

### **1. Security Principles**

#### **Principle of Least Privilege**

- Users are granted only the minimum permissions necessary
- Default to deny access unless explicitly granted
- Regular permission audits and cleanup

#### **Defense in Depth**

- Multiple layers of security checks
- API-level, service-level, and UI-level validation
- Input sanitization and validation

#### **Zero Trust Architecture**

- Verify every request regardless of source
- Continuous authentication and authorization
- Monitor and log all access attempts

### **2. Authentication & Authorization Flow**

```
1. User Login → JWT Token Generation
2. Token Validation → Role Retrieval
3. Permission Lookup → Scope Validation
4. Resource Access → Audit Logging
```

### **3. Security Controls**

#### **Access Controls**

- Multi-factor authentication for admin roles
- Session timeout and management
- IP-based access restrictions
- Device-based authentication

#### **Data Protection**

- Encryption at rest and in transit
- PII data masking
- Secure data transmission
- Regular security assessments

#### **Monitoring & Compliance**

- Real-time security monitoring
- Automated threat detection
- Compliance reporting
- Incident response procedures

---

## Maintenance Procedures

### **1. Regular Maintenance Tasks**

#### **Daily Tasks**

- Monitor system performance
- Review security logs
- Check authentication failures
- Validate backup completion

#### **Weekly Tasks**

- Permission audit review
- User access review
- Performance optimization
- Security patch assessment

#### **Monthly Tasks**

- Comprehensive security audit
- Permission cleanup
- Role effectiveness review
- Documentation updates

#### **Quarterly Tasks**

- Full security assessment
- Compliance review
- Disaster recovery testing
- Permission matrix review

### **2. Role Management Procedures**

#### **Adding New Roles**

1. Business requirement analysis
2. Permission mapping
3. Security review and approval
4. Implementation and testing
5. Documentation update
6. User training

#### **Modifying Existing Roles**

1. Change request evaluation
2. Impact analysis
3. Security assessment
4. Implementation planning
5. Change implementation
6. Post-implementation review

#### **Removing Roles**

1. Usage analysis
2. User migration planning
3. Data preservation
4. Role deactivation
5. Cleanup procedures
6. Documentation update

### **3. Emergency Procedures**

#### **Security Breach Response**

1. Immediate access revocation
2. Incident containment
3. Forensic analysis
4. System recovery
5. Security enhancement
6. Stakeholder communication

#### **System Recovery**

1. Backup restoration
2. Permission validation
3. System integrity check
4. User access verification
5. Full system testing
6. Go-live approval

---

## Appendices

### **Appendix A: Permission Codes Reference**

| Code                | Module              | Description                 |
| ------------------- | ------------------- | --------------------------- |
| employee.create     | Employee Management | Create new employee records |
| employee.read       | Employee Management | View employee information   |
| employee.update     | Employee Management | Update employee details     |
| employee.delete     | Employee Management | Delete employee records     |
| attendance.mark     | Attendance          | Mark attendance             |
| attendance.override | Attendance          | Override attendance records |
| leave.apply         | Leave Management    | Apply for leave             |
| leave.approve       | Leave Management    | Approve leave requests      |
| payroll.process     | Payroll             | Process monthly payroll     |
| payroll.view        | Payroll             | View payroll information    |

### **Appendix B: Scope Definitions**

| Scope      | Description                       | Example Use Case                  |
| ---------- | --------------------------------- | --------------------------------- |
| all        | Access to all organizational data | Super Admin viewing all employees |
| department | Access to departmental data       | HR Admin managing IT department   |
| team       | Access to team-specific data      | Team Lead viewing team members    |
| reportees  | Access to direct reports          | Manager approving team leave      |
| self       | Access to personal data only      | Employee viewing own payslip      |

### **Appendix C: Compliance Requirements**

#### **Data Protection Compliance**

- GDPR compliance for EU operations
- SOX compliance for financial data
- Local data protection laws
- Industry-specific regulations

#### **Audit Requirements**

- All permission changes logged
- User access regularly reviewed
- Compliance reports generated
- External audit preparation

---

**Document Control:**

- **Version:** 1.0
- **Last Updated:** August 5, 2025
- **Next Review:** November 5, 2025
- **Approved By:** Development Team Lead
- **Classification:** Internal Use Only
  NammaTeam_User_Roles_Access_Management.md
  Zoomed into item.

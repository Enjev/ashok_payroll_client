# Payroll Management System - API Documentation

## Base Configuration

**Base URL:** `http://localhost:8080`

**Content-Type:** `application/json`

**Accept:** `application/json`

**Important Note:** All API endpoints use **POST** method for consistency, except where explicitly stated otherwise (GET endpoints).

## Authentication

All protected endpoints require an Authorization header with Bearer token:

```
Authorization: Bearer {token}
```

**Note:** 
- Token should be obtained from the login endpoint and stored in `localStorage` with key `"token"`
- The frontend automatically adds the `Bearer` prefix via Axios interceptor
- On 401 response, token is automatically cleared and user is redirected to login

## Error Handling

### HTTP Status Codes
- `200` - Success
- `401` - Unauthorized (token expired/invalid)
- `400` - Bad Request
- `500` - Internal Server Error

### Error Response Format
```json
{
  "status": false,
  "errmessage": "Error description",
  "data": null
}
```

### Success Response Format
```json
{
  "status": true,
  "message": "Success message",
  "data": {
    // Response data
  }
}
```

---

## Authentication Endpoints

### 1. Login
**Endpoint:** `POST /api/auth/login`

**Description:** Authenticate user with username (email) and password

**Request Body:**
```json
{
  "username": "user@example.com",
  "password": "password123"
}
```

**Success Response:**
```json
{
  "accessToken": "jwt_token_here"
}
```

**Note:** After successful login, the frontend:
1. Stores `accessToken` in localStorage as `"token"`
2. Calls `/api/auth/me` to fetch user profile and permissions
3. Sets user context and permissions

**Error Response:**
```json
{
  "status": false,
  "message": "Invalid credentials"
}
```

### 2. Get User Profile
**Endpoint:** `GET /api/auth/me`

**Description:** Fetch logged-in user's profile details and permissions

**Headers:**
```
Authorization: Bearer {token}
```

**Success Response:**
```json
{
  "username": "john.doe",
  "email": "user@example.com",
  "permissions": [
    "employee-pg::read",
    "employee-pg::create",
    "role-mws-pg::read"
  ]
}
```

**Error Response:**
```json
{
  "status": false,
  "message": "Failed to fetch user profile"
}
```

### 3. Forgot Password
**Endpoint:** `POST /api/auth/forgot-password`

**Description:** Request password reset link via email/SMS

**Request Body:**
```json
{
  "identifier": "user@example.com"
}
```

**Success Response:**
```json
{
  "status": true,
  "message": "Password reset link sent successfully"
}
```

---

## User Management Endpoints

### 4. Get Main Navigation Access
**Endpoint:** `POST /api/getMainNavAccess`

**Description:** Get user's navigation menu access permissions

**Headers:**
```
Authorization: Bearer {token}
```

**Request Body:**
```json
{}
```

**Success Response:**
```json
{
  "status": true,
  "data": {
    "menuItems": [
      {
        "id": 1,
        "name": "Dashboard",
        "path": "/dashboard",
        "icon": "dashboard",
        "hasAccess": true
      },
      {
        "id": 2,
        "name": "Super Admin",
        "path": "/superadmin",
        "icon": "admin",
        "hasAccess": true,
        "children": [
          {
            "id": 3,
            "name": "Roles",
            "path": "/superadmin/roles",
            "hasAccess": true
          }
        ]
      }
    ]
  }
}
```

---

## Permission Management Endpoints

### 5. Get User Permissions
**Endpoint:** `POST /api/v1/getPermission`

**Description:** Get all permissions for a user or check specific permission

**Headers:**
```
Authorization: Bearer {token}
```

**Request Body (Get All Permissions):**
```json
{
  "action": "getUserPermissions",
  "userId": "123"
}
```

**Success Response:**
```json
{
  "status": true,
  "data": [
    "employee-pg::read",
    "employee-pg::create",
    "role-mws-pg::read"
  ]
}
```

**Request Body (Check Permission):**
```json
{
  "action": "checkPermission",
  "userId": "123",
  "permission": "employee-pg::read"
}
```

**Success Response:**
```json
{
  "status": true,
  "data": {
    "hasPermission": true,
    "permission": "employee-pg::read"
  }
}
```

---

## Super Admin Endpoints

### Role Management

### 6. Get All Roles (with Pagination)
**Endpoint:** `POST /api/v1/getAllRoles`

**Description:** Fetch all roles with server-side pagination

**Headers:**
```
Authorization: Bearer {token}
```

**Request Body:**
```json
{
  "gridProperties": {
    "pageNumber": 1,
    "pageSize": 10
  }
}
```

**Success Response:**
```json
{
  "status": true,
  "message": "Roles fetched successfully",
  "data": {
    "result": [
      {
        "id": 1,
        "name": "Administrator",
        "status": true,
        "createdAt": "2024-01-01T00:00:00Z",
        "updatedAt": "2024-01-01T00:00:00Z"
      }
    ],
    "pageData": {
      "pageNumber": 1,
      "pageSize": 10,
      "total": 25,
      "totalPages": 3
    }
  }
}
```

### 7. Insert New Role
**Endpoint:** `POST /api/v1/insertRole`

**Description:** Create a new role

**Headers:**
```
Authorization: Bearer {token}
```

**Request Body:**
```json
{
  "name": "New Role Name",
  "status": true
}
```

**Success Response:**
```json
{
  "status": true,
  "message": "Role created successfully",
  "data": {
    "id": 3,
    "name": "New Role Name",
    "status": true
  }
}
```

### 8. Update Role
**Endpoint:** `POST /api/v1/updateRole`

**Description:** Update an existing role

**Headers:**
```
Authorization: Bearer {token}
```

**Request Body:**
```json
{
  "id": 1,
  "name": "Updated Role Name",
  "status": false
}
```

**Success Response:**
```json
{
  "status": true,
  "message": "Role updated successfully",
  "data": {
    "id": 1,
    "name": "Updated Role Name",
    "status": false
  }
}
```

### 9. Delete Role
**Endpoint:** `POST /api/v1/deleteRole`

**Description:** Delete a role

**Headers:**
```
Authorization: Bearer {token}
```

**Request Body:**
```json
{
  "id": 1
}
```

**Success Response:**
```json
{
  "status": true,
  "message": "Role deleted successfully"
}
```

### Entity Operations Management

### 10. Get All Entity Operations
**Endpoint:** `POST /api/v1/getAllEntityOperations`

**Description:** Fetch all entity operations with pagination

**Headers:**
```
Authorization: Bearer {token}
```

**Request Body:**
```json
{
  "gridProperties": {
    "pageNumber": 1,
    "pageSize": 10
  }
}
```

### 11. Insert Entity Operation
**Endpoint:** `POST /api/v1/insertEntityOperation`

**Description:** Create a new entity operation

**Headers:**
```
Authorization: Bearer {token}
```

**Request Body:**
```json
{
  "entityId": 1,
  "operationId": 2
}
```

### 12. Delete Entity Operation
**Endpoint:** `POST /api/v1/deleteEntityOperation`

**Description:** Delete an entity operation

**Headers:**
```
Authorization: Bearer {token}
```

**Request Body:**
```json
{
  "id": 1
}
```

### Operations Management

### 13. Get All Operations
**Endpoint:** `POST /api/v1/getAllOperation`

**Description:** Fetch all operations with pagination

**Headers:**
```
Authorization: Bearer {token}
```

**Request Body:**
```json
{
  "gridProperties": {
    "pageNumber": 1,
    "pageSize": 10
  }
}
```

### 14. Insert Operation
**Endpoint:** `POST /api/v1/insertOperation`

**Description:** Create a new operation

**Headers:**
```
Authorization: Bearer {token}
```

**Request Body:**
```json
{
  "name": "read",
  "description": "Read operation"
}
```

### 15. Update Operation
**Endpoint:** `POST /api/v1/updateOperation`

**Description:** Update an existing operation

**Headers:**
```
Authorization: Bearer {token}
```

**Request Body:**
```json
{
  "id": 1,
  "name": "read",
  "description": "Updated description"
}
```

### 16. Delete Operation
**Endpoint:** `POST /api/v1/deleteOperation`

**Description:** Delete an operation

**Headers:**
```
Authorization: Bearer {token}
```

**Request Body:**
```json
{
  "operationId": 1
}
```

### Entities Management

### 17. Get All Entities
**Endpoint:** `POST /api/v1/getallEntity`

**Description:** Fetch all entities with pagination

**Headers:**
```
Authorization: Bearer {token}
```

**Request Body:**
```json
{
  "gridProperties": {
    "pageNumber": 1,
    "pageSize": 10
  }
}
```

### 18. Insert Entity
**Endpoint:** `POST /api/v1/insertEntity`

**Description:** Create a new entity

**Headers:**
```
Authorization: Bearer {token}
```

**Request Body:**
```json
{
  "name": "Employee",
  "description": "Employee entity"
}
```

### 19. Update Entity
**Endpoint:** `POST /api/v1/updateEntity`

**Description:** Update an existing entity

**Headers:**
```
Authorization: Bearer {token}
```

**Request Body:**
```json
{
  "id": 1,
  "name": "Employee",
  "description": "Updated description"
}
```

### 20. Delete Entity
**Endpoint:** `POST /api/v1/deleteEntity`

**Description:** Delete an entity

**Headers:**
```
Authorization: Bearer {token}
```

**Request Body:**
```json
{
  "id": 1
}
```

### Access Roles Management

### 21. Get All Access Roles
**Endpoint:** `POST /api/v1/getAllAccessRoles`

**Description:** Fetch all access roles with pagination

**Headers:**
```
Authorization: Bearer {token}
```

**Request Body:**
```json
{
  "gridProperties": {
    "pageNumber": 1,
    "pageSize": 10
  }
}
```

### 22. Insert Access Role
**Endpoint:** `POST /api/v1/insertAccessRole`

**Description:** Create a new access role

**Headers:**
```
Authorization: Bearer {token}
```

**Request Body:**
```json
{
  "name": "Access Role Name",
  "description": "Description"
}
```

### 23. Update Access Role
**Endpoint:** `POST /api/v1/updateAccessRole`

**Description:** Update an existing access role

**Headers:**
```
Authorization: Bearer {token}
```

**Request Body:**
```json
{
  "id": 1,
  "name": "Updated Access Role",
  "description": "Updated description"
}
```

### 24. Delete Access Role
**Endpoint:** `POST /api/v1/deleteAccessRole`

**Description:** Delete an access role

**Headers:**
```
Authorization: Bearer {token}
```

**Request Body:**
```json
{
  "accessRoleId": 1
}
```

### Role Permissions Management

### 25. Get All Role Permissions
**Endpoint:** `POST /api/v1/getAllRolesPermissions`

**Description:** Fetch all role permissions with pagination

**Headers:**
```
Authorization: Bearer {token}
```

**Request Body:**
```json
{
  "gridProperties": {
    "pageNumber": 1,
    "pageSize": 10
  }
}
```

### 26. Update Role Permission
**Endpoint:** `POST /api/v1/updateRolePermission`

**Description:** Update permissions for a role

**Headers:**
```
Authorization: Bearer {token}
```

**Request Body:**
```json
{
  "roleId": 1,
  "permissions": [
    {
      "entityId": 1,
      "operationId": 1,
      "hasAccess": true
    }
  ]
}
```

---

## Employee Management Endpoints

### 27. Get All Employees
**Endpoint:** `POST /api/v1/getAllEmployees`

**Description:** Fetch all employees with pagination

**Headers:**
```
Authorization: Bearer {token}
```

**Request Body:**
```json
{
  "gridProperties": {
    "pageNumber": 1,
    "pageSize": 10
  }
}
```

### 28. Get Employee By ID
**Endpoint:** `POST /api/v1/getEmployeeById`

**Description:** Fetch employee details by ID

**Headers:**
```
Authorization: Bearer {token}
```

**Request Body:**
```json
{
  "employeeId": 1
}
```

### 29. Insert Employee
**Endpoint:** `POST /api/v1/insertEmployee`

**Description:** Create a new employee

**Headers:**
```
Authorization: Bearer {token}
```

**Request Body:**
```json
{
  "firstName": "John",
  "lastName": "Doe",
  "email": "john.doe@example.com",
  "departmentId": 1,
  "designationId": 2,
  // ... other employee fields
}
```

### 30. Update Employee
**Endpoint:** `POST /api/v1/updateEmployee`

**Description:** Update an existing employee

**Headers:**
```
Authorization: Bearer {token}
```

**Request Body:**
```json
{
  "id": 1,
  "firstName": "John",
  "lastName": "Doe Updated",
  // ... other employee fields
}
```

---

## Master Data Endpoints

### 31. Get Master Data
**Endpoint:** `POST /api/v1/masterData/{type}`

**Description:** Fetch master data by type

**Headers:**
```
Authorization: Bearer {token}
```

**Request Body:**
```json
{}
```

**Example:**
```
POST /api/v1/masterData/departments
POST /api/v1/masterData/designations
```

### 32. Get Departments
**Endpoint:** `POST /api/v1/departments`

**Description:** Fetch all departments

**Headers:**
```
Authorization: Bearer {token}
```

**Request Body:**
```json
{}
```

### 33. Search Departments
**Endpoint:** `POST /api/v1/departments/search`

**Description:** Search departments by term

**Headers:**
```
Authorization: Bearer {token}
```

**Request Body:**
```json
{
  "search": {
    "searchTerm": "IT"
  }
}
```

### 34. Get Designations
**Endpoint:** `POST /api/v1/designations`

**Description:** Fetch all designations

**Headers:**
```
Authorization: Bearer {token}
```

**Request Body:**
```json
{}
```

### 35. Search Designations
**Endpoint:** `POST /api/v1/designations/search`

**Description:** Search designations by term

**Headers:**
```
Authorization: Bearer {token}
```

**Request Body:**
```json
{
  "search": {
    "searchTerm": "Manager"
  }
}
```

### 36. Get Divisions
**Endpoint:** `POST /api/v1/divisions`

**Description:** Fetch all divisions

**Headers:**
```
Authorization: Bearer {token}
```

**Request Body:**
```json
{}
```

### 37. Get Blood Groups
**Endpoint:** `POST /api/v1/bloodgroup`

**Description:** Fetch all blood groups

**Headers:**
```
Authorization: Bearer {token}
```

**Request Body:**
```json
{}
```

### 38. Get Special Skills
**Endpoint:** `POST /api/v1/skills`

**Description:** Fetch all special skills

**Headers:**
```
Authorization: Bearer {token}
```

**Request Body:**
```json
{}
```

### 39. Search Special Skills
**Endpoint:** `POST /api/v1/skills/search`

**Description:** Search special skills by term

**Headers:**
```
Authorization: Bearer {token}
```

**Request Body:**
```json
{
  "search": {
    "searchTerm": "Java"
  }
}
```

### 40. Get Banks
**Endpoint:** `POST /api/v1/banks`

**Description:** Fetch all banks

**Headers:**
```
Authorization: Bearer {token}
```

**Request Body:**
```json
{}
```

### 41. Get KYC Types
**Endpoint:** `POST /api/v1/kycTypes`

**Description:** Fetch all KYC types

**Headers:**
```
Authorization: Bearer {token}
```

**Request Body:**
```json
{}
```

---

## Payroll Management Endpoints

### Variables Management

### 42. Get All Variables
**Endpoint:** `POST /api/v1/getAllVariables`

**Description:** Fetch all payroll variables with pagination

**Headers:**
```
Authorization: Bearer {token}
```

**Request Body:**
```json
{
  "gridProperties": {
    "pageNumber": 1,
    "pageSize": 10
  }
}
```

### 43. Insert Variable
**Endpoint:** `POST /api/v1/insertVariable`

**Description:** Create a new payroll variable

**Headers:**
```
Authorization: Bearer {token}
```

**Request Body:**
```json
{
  "name": "Basic Salary",
  "type": "earning",
  "categoryId": 1
}
```

### 44. Update Variable
**Endpoint:** `POST /api/v1/updateVariable`

**Description:** Update an existing payroll variable

**Headers:**
```
Authorization: Bearer {token}
```

**Request Body:**
```json
{
  "id": 1,
  "name": "Updated Variable Name",
  "type": "deduction"
}
```

### Categories Management

### 45. Get All Categories
**Endpoint:** `POST /api/v1/getAllCategories`

**Description:** Fetch all categories with pagination

**Headers:**
```
Authorization: Bearer {token}
```

**Request Body:**
```json
{
  "gridProperties": {
    "pageNumber": 1,
    "pageSize": 10
  }
}
```

### 46. Insert Category
**Endpoint:** `POST /api/v1/insertCategory`

**Description:** Create a new category

**Headers:**
```
Authorization: Bearer {token}
```

**Request Body:**
```json
{
  "name": "Earnings",
  "description": "Earning categories"
}
```

### 47. Update Category
**Endpoint:** `POST /api/v1/updateCategory`

**Description:** Update an existing category

**Headers:**
```
Authorization: Bearer {token}
```

**Request Body:**
```json
{
  "id": 1,
  "name": "Updated Category",
  "description": "Updated description"
}
```

### Shift Management

### 48. Get All Shifts
**Endpoint:** `POST /api/v1/getAllShifts`

**Description:** Fetch all shifts with pagination

**Headers:**
```
Authorization: Bearer {token}
```

**Request Body:**
```json
{
  "gridProperties": {
    "pageNumber": 1,
    "pageSize": 10
  }
}
```

### 49. Insert Shift
**Endpoint:** `POST /api/v1/insertShift`

**Description:** Create a new shift

**Headers:**
```
Authorization: Bearer {token}
```

**Request Body:**
```json
{
  "name": "Morning Shift",
  "startTime": "09:00",
  "endTime": "17:00"
}
```

### 50. Update Shift
**Endpoint:** `POST /api/v1/updateShift`

**Description:** Update an existing shift

**Headers:**
```
Authorization: Bearer {token}
```

**Request Body:**
```json
{
  "id": 1,
  "name": "Updated Shift",
  "startTime": "08:00",
  "endTime": "16:00"
}
```

### Salary Management

### 51. Get All Salary
**Endpoint:** `POST /api/v1/getAllSalary`

**Description:** Fetch all salary records with pagination

**Headers:**
```
Authorization: Bearer {token}
```

**Request Body:**
```json
{
  "gridProperties": {
    "pageNumber": 1,
    "pageSize": 10
  }
}
```

---

## File Upload Endpoints

### 52. Upload Photo
**Endpoint:** `POST /api/v1/uploadPhoto`

**Description:** Upload a photo file (employee photo, ID proof, etc.)

**Headers:**
```
Authorization: Bearer {token}
```

**Note:** Content-Type is automatically set to `multipart/form-data` by the browser when using FormData.

**Request Body (FormData):**
```
photo: File
type: "employee" | "idProof"
[metadata fields]: string (optional)
```

**Success Response:**
```json
{
  "status": true,
  "message": "Photo uploaded successfully",
  "data": {
    "photoId": "123",
    "url": "https://example.com/photos/123.jpg"
  }
}
```

### 53. Upload File
**Endpoint:** `POST /api/v1/uploadFile`

**Description:** Upload any file (generic file upload endpoint)

**Headers:**
```
Authorization: Bearer {token}
```

**Note:** Content-Type is automatically set to `multipart/form-data` by the browser when using FormData.

**Request Body (FormData):**
```
file: File
fileType: string
[metadata fields]: string (optional)
```

**Success Response:**
```json
{
  "status": true,
  "message": "File uploaded successfully",
  "data": {
    "fileId": "456",
    "url": "https://example.com/files/456.pdf"
  }
}
```

---

## Data Models

### User Model
```json
{
  "username": "string",
  "email": "string",
  "permissions": ["string"]
}
```

### Role Model
```json
{
  "id": "number",
  "name": "string",
  "status": "boolean",
  "createdAt": "string (ISO 8601)",
  "updatedAt": "string (ISO 8601)"
}
```

### Pagination Model
```json
{
  "pageNumber": "number",
  "pageSize": "number",
  "total": "number",
  "totalPages": "number"
}
```

### Grid Properties Model
```json
{
  "pageNumber": "number (minimum: 1)",
  "pageSize": "number (minimum: 1, maximum: 100)"
}
```

### Permission String Format
Permissions follow the pattern: `{module}::{action}`

**Examples:**
- `employee-pg::read`
- `employee-pg::create`
- `role-mws-pg::read`
- `entity-mws-pg::urlaccess`

---

## Frontend Implementation Notes

### Token Management
- Token is stored in `localStorage` with key `"token"`
- Token is automatically attached to all requests via Axios interceptor with `Bearer` prefix
- On 401 response, token is cleared and user is redirected to login
- Both `token` and `user` are cleared from localStorage on logout

### Request Interceptor
The frontend automatically:
- Adds `Authorization: Bearer {token}` header to all requests if token exists
- Handles FormData requests by removing Content-Type header (browser sets it automatically with boundary)

### Response Interceptor
The frontend automatically handles:
- 401 Unauthorized responses (clears token, redirects to login)
- Displays error/success messages using toast notifications
- Parses response data consistently

### Pagination Implementation
- Frontend sends `gridProperties` object with `pageNumber` and `pageSize`
- Backend responds with `result` array and `pageData` object
- Frontend updates both data state and pagination state

### Error Handling
- All API errors are caught and displayed via toast notifications
- Frontend expects consistent response format with `status`, `message`, and `errmessage` fields
- Network errors are handled gracefully with user-friendly messages

### File Upload Handling
- FormData is used for file uploads
- Content-Type header is automatically removed to let browser set it with boundary
- Supports metadata fields for additional file information

---

## Sample API Calls

### Login Example:
```bash
curl -X POST http://localhost:8080/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"dmy@jeevantech.in","password":"test123"}'
```

### Get User Profile Example:
```bash
curl -X GET http://localhost:8080/api/auth/me \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer your_token_here"
```

### Get Roles Example:
```bash
curl -X POST http://localhost:8080/api/v1/getAllRoles \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer your_token_here" \
  -d '{"gridProperties":{"pageNumber":1,"pageSize":10}}'
```

### Upload Photo Example:
```bash
curl -X POST http://localhost:8080/api/v1/uploadPhoto \
  -H "Authorization: Bearer your_token_here" \
  -F "photo=@/path/to/photo.jpg" \
  -F "type=employee"
```

---

## API Flow Summary

### Authentication Flow:
1. User submits login credentials → `POST /api/auth/login`
2. Backend returns `accessToken`
3. Frontend stores token in localStorage
4. Frontend calls `GET /api/auth/me` to get user profile and permissions
5. Frontend sets user context and permissions
6. All subsequent requests include `Authorization: Bearer {token}` header

### Permission Check Flow:
1. Frontend calls `POST /api/v1/getPermission` with action `getUserPermissions`
2. Backend returns array of permission strings
3. Frontend checks permissions before rendering UI elements or allowing actions
4. Route protection uses `POST /api/v1/getPermission` with action `checkPermission` for real-time validation

### Data Fetching Flow:
1. Frontend sends POST request with `gridProperties` for pagination
2. Backend returns `result` array and `pageData` object
3. Frontend updates data and pagination state

---

## Implementation Requirements

### Required Features:
1. **JWT Authentication**: Implement proper JWT token generation and validation
2. **Role-based Access Control**: Ensure users can only access authorized endpoints
3. **Server-side Pagination**: Implement efficient pagination for large datasets
4. **Input Validation**: Validate all request data according to specified rules
5. **Error Handling**: Return consistent error responses with proper HTTP status codes
6. **Database Integration**: Persist data with proper relationships and constraints
7. **File Upload**: Support multipart/form-data for file uploads
8. **Permission System**: Implement dynamic permission checking based on roles

### Database Schema Suggestions:

#### Users Table
```sql
CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  username VARCHAR(255) UNIQUE NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

#### Roles Table
```sql
CREATE TABLE roles (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) UNIQUE NOT NULL,
  status BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

#### Permissions Table
```sql
CREATE TABLE permissions (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id),
  permission_string VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

---

## Contact Information

**Frontend Developer:** Ebi Samuel  
**Project:** Payroll Management System  
**Date:** January 2025

For any questions or clarifications about the API requirements, please contact the development team:
- Mr. Ebi Samuel - 231cs012@drngpasc.ac.in
- Mr. VishnuRaj MK - vishnuraj@gmail.com

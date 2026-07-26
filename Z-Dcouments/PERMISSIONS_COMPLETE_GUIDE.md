# Payroll Client - Complete Permissions Documentation

## 📋 Overview

This document provides a comprehensive overview of all permissions used in the payroll-client application. Permissions follow the format: `{module}::{action}`

---

## 🔑 Permission Action Types

The following action types are available in the system:

| Action | Description | Usage |
|--------|-------------|-------|
| `read` | View/list data | Used in all modules to control viewing access |
| `create` | Add new records | Used to control form access and add buttons |
| `update` | Edit existing records | Used to control edit buttons and form access |
| `delete` | Remove records | Used to control delete buttons |
| `urlaccess` | Access route/page | Used in PermissionRoute components to protect routes |
| `export` | Export data | Defined but not currently used in code |
| `import` | Import data | Defined but not currently used in code |
| `approve` | Approve records | Defined but not currently used in code |

---

## 📦 Permission Modules

### Active Modules (Currently Used)

#### 1. Employee Management (`employee-pg`)
- **Route**: `/Employee`
- **Component**: `src/pages/Employee/Employee.tsx`
- **Permissions Used**:
  - `employee-pg::read` - View employee list, details, and search
  - `employee-pg::create` - Open add employee modal, create new employees
  - `employee-pg::update` - Open edit modal, update employee records
  - `employee-pg::delete` - Available but not explicitly checked in code

#### 2. Roles (`role-mws-pg`)
- **Route**: `/superadmin/roles`
- **Component**: `src/pages/superadmin/Roles/Roles.tsx`
- **Permissions Used**:
  - `role-mws-pg::read` - View roles list, fetch roles data
  - `role-mws-pg::create` - Open add role modal, create new roles
  - `role-mws-pg::update` - Open edit modal, update role records
  - `role-mws-pg::delete` - Delete role records
  - `role-mws-pg::urlaccess` - Route protection (commented out in routes)

#### 3. Entity (`entity-mws-pg`)
- **Route**: `/superadmin/entity`
- **Component**: `src/pages/superadmin/Entity/Entity.tsx`
- **Permissions Used**:
  - `entity-mws-pg::read` - View entities list
  - `entity-mws-pg::create` - Create new entities
  - `entity-mws-pg::update` - Edit existing entities
  - `entity-mws-pg::delete` - Delete entities
  - `entity-mws-pg::urlaccess` - Route protection (active)

#### 4. Operation (`operation-mws-pg`)
- **Route**: `/superadmin/operation`
- **Component**: `src/pages/superadmin/Operation/Operation.tsx`
- **Permissions Used**:
  - `operation-mws-pg::read` - View operations list
  - `operation-mws-pg::create` - Create new operations
  - `operation-mws-pg::update` - Edit existing operations
  - `operation-mws-pg::delete` - Delete operations
  - `operation-mws-pg::urlaccess` - Route protection (active)

#### 5. Entity and Operation (`entityOperation-mws-pg`)
- **Route**: `/superadmin/entity-and-operation`
- **Component**: `src/pages/superadmin/EntityAndOperation/EntityAndOperation.tsx`
- **Permissions Used**:
  - `entityOperation-mws-pg::read` - View entity-operation mappings
  - `entityOperation-mws-pg::create` - Create new mappings
  - `entityOperation-mws-pg::delete` - Delete mappings
  - `entityOperation-mws-pg::urlaccess` - Route protection (active)

#### 6. Access Roles (`accessRoles-mws-pg`)
- **Route**: `/superadmin/access-roles`
- **Component**: `src/pages/superadmin/AccessRoles/AccessRoles.tsx`
- **Permissions Used**:
  - `accessRoles-mws-pg::read` - View access roles list
  - `accessRoles-mws-pg::create` - Create new access roles
  - `accessRoles-mws-pg::update` - Edit existing access roles
  - `accessRoles-mws-pg::delete` - Delete access roles
  - `accessRoles-mws-pg::urlaccess` - Route protection (active)

#### 7. Website Settings (`website-settings-pg`)
- **Route**: `/superadmin/website-settings`
- **Component**: `src/pages/superadmin/WebsiteSettings/WebsiteSettings.tsx`
- **Permissions Used**:
  - `website-settings-pg::urlaccess` - Route protection (active)

### Defined but Not Currently Used Modules

These modules are defined in the TypeScript types but not actively used in the codebase:

- `employee` (vs `employee-pg` which is used)
- `role` (vs `role-mws-pg` which is used)
- `user`
- `dashboard`
- `admin`
- `report`
- `salary`
- `leave`

---

## 🔐 Permission Implementation

### How Permissions Work

1. **API Fetch**: Permissions are fetched from `/api/v1/getPermission` endpoint
2. **Storage**: Permissions are stored in React state via `usePermissions` hook
3. **Checking**: Use `hasPermission(permissionString)` to check access
4. **Route Protection**: `PermissionRoute` component wraps protected routes
5. **Component Protection**: Conditional rendering based on permission checks

### Permission Hook Usage

```typescript
import { usePermissions } from '../hooks/Permission';

const { hasPermission, isLoading, permissions } = usePermissions();

// Check permission
if (hasPermission('employee-pg::read')) {
  // Show content
}
```

### Route Protection

```tsx
<Route
  path="/superadmin/entity"
  element={
    <PermissionRoute permission="entity-mws-pg::urlaccess">
      <Entity />
    </PermissionRoute>
  }
/>
```

### Component-Level Protection

```tsx
{hasPermission('employee-pg::create') && (
  <Button onClick={handleAdd}>Add Employee</Button>
)}
```

---

## 📊 Complete Permission Matrix

| Module | Read | Create | Update | Delete | URL Access | Export | Import | Approve |
|--------|------|--------|--------|--------|------------|--------|--------|---------|
| employee-pg | ✅ | ✅ | ✅ | ⚠️ | ✅ | ❌ | ❌ | ❌ |
| role-mws-pg | ✅ | ✅ | ✅ | ✅ | ⚠️ | ❌ | ❌ | ❌ |
| entity-mws-pg | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ |
| operation-mws-pg | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ |
| entityOperation-mws-pg | ✅ | ✅ | ⚠️ | ✅ | ✅ | ❌ | ❌ | ❌ |
| accessRoles-mws-pg | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ |
| website-settings-pg | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ✅ | ❌ | ❌ | ❌ |

**Legend:**
- ✅ = Actively used in code
- ⚠️ = Available but not explicitly checked
- ❌ = Not used

---

## 🔍 Permission String Format

All permissions follow the pattern: `{module}::{action}`

**Examples:**
- `employee-pg::read`
- `role-mws-pg::create`
- `entity-mws-pg::urlaccess`

---

## 📝 API Endpoints

### Get User Permissions
- **Endpoint**: `POST /api/v1/getPermission`
- **Request Body**:
```json
{
  "action": "getUserPermissions",
  "userId": 123
}
```
- **Response**:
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

### Check Permission
- **Endpoint**: `POST /api/v1/getPermission`
- **Request Body**:
```json
{
  "action": "checkPermission",
  "userId": 123,
  "permission": "employee-pg::read"
}
```

---

## 🛠️ Files Reference

### Core Permission Files
- `src/hooks/Permission.ts` - Permission hook and types
- `src/services/permission.services.ts` - Permission API service
- `src/route/PermissionRoute.tsx` - Route protection component
- `src/route/app.route.tsx` - Route definitions with permissions

### Module Files Using Permissions
- `src/pages/Employee/Employee.tsx`
- `src/pages/superadmin/Roles/Roles.tsx`
- `src/pages/superadmin/Entity/Entity.tsx`
- `src/pages/superadmin/Operation/Operation.tsx`
- `src/pages/superadmin/EntityAndOperation/EntityAndOperation.tsx`
- `src/pages/superadmin/AccessRoles/AccessRoles.tsx`
- `src/pages/superadmin/WebsiteSettings/WebsiteSettings.tsx`

---

## 📋 Summary Statistics

- **Total Permission Actions**: 8 types
- **Active Modules**: 7 modules
- **Total Permission Strings**: ~35 unique permissions
- **Route-Protected Pages**: 6 pages
- **Component-Level Checks**: 50+ instances

---

## 🔄 Permission Flow

1. User logs in → Receives JWT token
2. App loads → `usePermissions` hook fetches permissions from API
3. Permissions stored → In React state (refreshed on each page load)
4. Route access → `PermissionRoute` checks `urlaccess` permission
5. Component rendering → `hasPermission()` checks control UI elements
6. API calls → User ID included in permission requests

---

## ⚠️ Important Notes

1. **Permission Format**: Always use `module::action` format (double colon separator)
2. **Case Sensitive**: Permission strings are case-sensitive
3. **No Caching**: Permissions are fetched fresh on each page load
4. **Error Handling**: Failed permission fetch results in empty permissions array (deny access)
5. **Route Protection**: Some routes use `PermissionRoute`, others use `ProtectedRoute` (auth only)

---

## 📅 Last Updated

Document generated: $(date)
Codebase Version: Current as of latest scan

---

## 📞 Support

For questions about permissions:
- Check `src/hooks/Permission.ts` for implementation details
- Review `src/route/app.route.tsx` for route-level permissions
- See individual page components for component-level permissions


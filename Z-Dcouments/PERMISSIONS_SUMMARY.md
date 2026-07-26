# Payroll Client Permissions - Quick Reference

## 📊 Permission Summary Table (Excel-Ready)

Copy the table below into Excel:

| Module | Module Code | Read | Create | Update | Delete | URL Access | Total Active |
|--------|-------------|------|--------|--------|--------|------------|--------------|
| Employee Management | employee-pg | ✅ | ✅ | ✅ | ⚠️ | ⚠️ | 3 |
| Roles | role-mws-pg | ✅ | ✅ | ✅ | ✅ | ⚠️ | 4 |
| Entity | entity-mws-pg | ✅ | ✅ | ✅ | ✅ | ✅ | 5 |
| Operation | operation-mws-pg | ✅ | ✅ | ✅ | ✅ | ✅ | 5 |
| Entity and Operation | entityOperation-mws-pg | ✅ | ✅ | ⚠️ | ✅ | ✅ | 4 |
| Access Roles | accessRoles-mws-pg | ✅ | ✅ | ✅ | ✅ | ✅ | 5 |
| Website Settings | website-settings-pg | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ✅ | 1 |

**Total Active Permissions: 27**

---

## 📝 Complete Permission List (For Excel Import)

### All Available Permissions

1. employee-pg::read
2. employee-pg::create
3. employee-pg::update
4. employee-pg::delete
5. employee-pg::urlaccess
6. role-mws-pg::read
7. role-mws-pg::create
8. role-mws-pg::update
9. role-mws-pg::delete
10. role-mws-pg::urlaccess
11. entity-mws-pg::read
12. entity-mws-pg::create
13. entity-mws-pg::update
14. entity-mws-pg::delete
15. entity-mws-pg::urlaccess
16. operation-mws-pg::read
17. operation-mws-pg::create
18. operation-mws-pg::update
19. operation-mws-pg::delete
20. operation-mws-pg::urlaccess
21. entityOperation-mws-pg::read
22. entityOperation-mws-pg::create
23. entityOperation-mws-pg::update
24. entityOperation-mws-pg::delete
25. entityOperation-mws-pg::urlaccess
26. accessRoles-mws-pg::read
27. accessRoles-mws-pg::create
28. accessRoles-mws-pg::update
29. accessRoles-mws-pg::delete
30. accessRoles-mws-pg::urlaccess
31. website-settings-pg::read
32. website-settings-pg::create
33. website-settings-pg::update
34. website-settings-pg::delete
35. website-settings-pg::urlaccess

---

## 🎯 Permission Action Types

| Action | Count | Description |
|--------|-------|-------------|
| read | 7 | View/list data |
| create | 7 | Add new records |
| update | 7 | Edit existing records |
| delete | 7 | Remove records |
| urlaccess | 7 | Access routes/pages |

**Total: 35 permission strings**

---

## 📍 Route Protection Status

| Route | Protected By | Permission Required |
|-------|--------------|---------------------|
| /Employee | ProtectedRoute | None (auth only) |
| /superadmin/entity | PermissionRoute | entity-mws-pg::urlaccess |
| /superadmin/operation | PermissionRoute | operation-mws-pg::urlaccess |
| /superadmin/entity-and-operation | PermissionRoute | entityOperation-mws-pg::urlaccess |
| /superadmin/access-roles | PermissionRoute | accessRoles-mws-pg::urlaccess |
| /superadmin/website-settings | PermissionRoute | website-settings-pg::urlaccess |
| /superadmin/roles | ProtectedRoute | None (auth only, commented out) |

---

## 🔧 Implementation Details

### Permission Format
- Pattern: `{module}::{action}`
- Separator: Double colon (`::`)
- Case-sensitive: Yes

### API Endpoint
- **URL**: `POST /api/v1/getPermission`
- **Request**: `{ action: "getUserPermissions", userId: number }`
- **Response**: `{ status: boolean, data: string[] }`

### Hook Usage
```typescript
const { hasPermission } = usePermissions();
hasPermission('employee-pg::read') // returns boolean
```

---

## 📂 File Locations

### Core Files
- `src/hooks/Permission.ts` - Permission hook
- `src/services/permission.services.ts` - API service
- `src/route/PermissionRoute.tsx` - Route guard
- `src/route/app.route.tsx` - Routes

### Module Files
- `src/pages/Employee/Employee.tsx`
- `src/pages/superadmin/Roles/Roles.tsx`
- `src/pages/superadmin/Entity/Entity.tsx`
- `src/pages/superadmin/Operation/Operation.tsx`
- `src/pages/superadmin/EntityAndOperation/EntityAndOperation.tsx`
- `src/pages/superadmin/AccessRoles/AccessRoles.tsx`
- `src/pages/superadmin/WebsiteSettings/WebsiteSettings.tsx`

---

## ✅ Excel Import Instructions

1. **CSV Format**: Use `PERMISSIONS_DOCUMENTATION.csv`
2. **TSV Format**: Use `PERMISSIONS_EXCEL_READY.tsv`
3. **Open in Excel**: File → Open → Select file → Choose delimiter (comma or tab)

---

Generated: $(date)


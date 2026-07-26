# Project Instruction Violations Report

This document lists all detected violations of the project instructions as described in `.copilot/instructions.md` for the payroll-client project. Please review and address these issues to ensure full compliance.

---

## 1. Inline CSS Detected

- **File:** `src/components/FileDropzone.tsx`
  - **Details:** Uses inline styles via the `sx` prop from MUI (`Box` component) and direct style objects. Example:
    ```tsx
    <Box {...getRootProps()} sx={{ border: "2px dashed #ddd", ... }}>
    ```
  - **Instruction Violated:** All styles must be in separate CSS files. No inline CSS allowed.

- **File:** `src/pages/dashboard/Dashboard.tsx`
  - **Details:** Uses inline styles via the `sx` prop from MUI (`Card` component) and direct style objects. Example:
    ```tsx
    <Card sx={{ height: "100%", cursor: "pointer", ... }}>
    ```
  - **Instruction Violated:** All styles must be in separate CSS files. No inline CSS allowed.

- **File:** `src/pages/Shift/Shift.tsx`, `src/pages/superadmin/EntityAndOperation/EntityAndOperation.tsx`
  - **Details:** Uses inline style objects in Ant Design components (e.g., `style={{ marginBottom: "4px", flexDirection: "row" }}` in `<Flex>`).
  - **Instruction Violated:** All styles must be in separate CSS files. No inline CSS allowed.

---

## 2. Non-Ant Design Components Used

- **File:** `src/components/FileDropzone.tsx`
  - **Details:** Uses MUI components (`Box`, `Typography`) and `react-dropzone` instead of Ant Design equivalents.
  - **Instruction Violated:** Always use Ant Design (antd) components whenever possible instead of creating custom HTML elements or components.

- **File:** `src/pages/dashboard/Dashboard.tsx`
  - **Details:** Uses MUI components (`Grid`, `Card`) instead of Ant Design equivalents (`Row`, `Col`, `Card`).
  - **Instruction Violated:** Always use Ant Design (antd) components whenever possible instead of creating custom HTML elements or components.

---

## 3. CSS Class Naming Violations

- **File:** `src/index.css`, `src/pages/dashboard/Dashboard.tsx`
  - **Details:** Some CSS class names do not follow kebab-case or BEM conventions (e.g., `.dashboard-header-paper`, `.dashboard-title`).
  - **Instruction Violated:** Use kebab-case for CSS class names and BEM or CSS Modules for scoped styles.

---

## 4. Folder Naming Violations

- **Folder:** `src/layout/Header/`
  - **Details:** Folder name uses PascalCase (`Header`) instead of lowercase or camelCase as per folder naming guidelines for layout folders.
  - **Instruction Violated:** Use lowercase for layout folders (e.g., `header/`).

---

## 5. Extra Features/Modifications

- **File:** `src/pages/superadmin/AccessRoles/AccessRoles.tsx`
  - **Details:** Contains a mock implementation of `usePermissions` hook not requested by the user.
  - **Instruction Violated:** Only make the specific changes requested by the user. Do not add extra features or modifications unless explicitly asked.

---

## 6. Missing Ant Design Usage

- **File:** `src/components/FileDropzone.tsx`, `src/pages/dashboard/Dashboard.tsx`
  - **Details:** Custom file dropzone and dashboard grid/card implementations do not use Ant Design equivalents.
  - **Instruction Violated:** Use Ant Design components for all UI elements (e.g., `Upload`, `Card`, `Row`, `Col`).

---

## 7. General Naming Convention Violations

- **File:** `src/pages/dashboard/Dashboard.tsx`
  - **Details:** Some class names and folder names do not follow kebab-case or PascalCase conventions as required.
  - **Instruction Violated:** Follow PascalCase for component/file names, kebab-case for CSS class names, and lowercase for utility/feature folders.

---

## 8. Use of MUI (Material-UI)

- **Files:** `src/components/FileDropzone.tsx`, `src/pages/dashboard/Dashboard.tsx`
  - **Details:** MUI components are used instead of Ant Design components throughout these files.
  - **Instruction Violated:** Only use Ant Design components for UI.

---

## 9. Inline Event Handler Functions

- **Files:** Multiple files (e.g., `src/pages/Shift/Shift.tsx`, `src/pages/superadmin/EntityAndOperation/EntityAndOperation.tsx`)
  - **Details:** Event handler functions are sometimes defined inline within JSX instead of using camelCase handler functions starting with `handle` or `on`.
  - **Instruction Violated:** Event handler functions should be named using camelCase and begin with `handle` or `on`.

---

## 10. Miscellaneous

- **File:** `src/pages/superadmin/AccessRoles/AccessRoles.tsx`
  - **Details:** ESLint is disabled at the top of some files (e.g., `/* eslint-disable */` in `Employee.tsx`).
  - **Instruction Violated:** No explicit instruction, but disabling linting may hide other violations.

---

## Summary

- Inline CSS and non-Ant Design components are the most common violations.
- MUI (Material-UI) usage is present in several files and should be replaced with Ant Design equivalents.
- Folder and class naming conventions are not consistently followed.
- Some files contain extra features or modifications not requested by the user.

**Please address these violations to ensure the project adheres to the provided instructions.**

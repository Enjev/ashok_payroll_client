# Project Instructions

## General Guidelines
- Do not write any inline CSS. All styles must be in separate CSS files.
- Only make the specific changes requested by the user. Do not add extra features or modifications unless explicitly asked.
- Always use Ant Design (antd) components whenever possible instead of creating custom HTML elements or components.
- Do not use any console logging (console.log, console.warn, console.error, console.info, console.debug) anywhere in the codebase.

## React Naming Conventions

### 1. Component Names
- **PascalCase (UpperCamelCase)**: React components should be named using PascalCase to distinguish them from regular HTML elements.
- **File Names**: The filenames for React components should also follow PascalCase.

Example:
```jsx
function UserProfile() {
  return <div>User Profile</div>;
}
// File: UserProfile.js
```

### 2. JSX Element Names
- **Lowercase**: JSX element names (like `<div>`, `<p>`, `<header>`) are written in lowercase. If you use uppercase, React interprets it as a custom component.

Example:
```jsx
const element = <div>Hello World</div>;
```

### 3. Props and State Variables
- **camelCase**: Props and state variables should be named using camelCase (lowercase first letter).

Example:
```jsx
function UserCard({ userName, userAge }) {
  return <div>{userName} is {userAge} years old.</div>;
}
```

### 4. Event Handlers
- **camelCase**: Event handler functions in React should be named using camelCase and should begin with `handle` or `on`.

Example:
```jsx
function Button() {
  const handleClick = () => {
    console.log('Button clicked!');
  };
  return <button onClick={handleClick}>Click Me</button>;
}
```

### 5. State Setters
- **set[Name]**: For setting state variables, use the `set` prefix followed by the state variable name in camelCase.

Example:
```jsx
const [userName, setUserName] = useState('John');
```

### 6. Constants
- **UPPERCASE**: Constants and variables that are not meant to be modified should be written in UPPERCASE.

Example:
```jsx
const API_URL = 'https://api.example.com';
```

### 7. Hooks Naming
- **use[HookName]**: Custom hooks should start with `use` followed by a descriptive name in camelCase.

Example:
```jsx
function useAuth() {
  // Custom hook logic
}
```

### 8. File Structure Naming
- **Component files**: The names of component files should match the component name in PascalCase.
  - Example: `UserCard.js` for a component named `UserCard`
- **Container files**: If the file is a "container" that uses state and logic, add `.container` suffix.
  - Example: `UserCard.container.js`

### 9. CSS/Styling
- **BEM (Block Element Modifier)** or **CSS Modules**: Use BEM naming convention or CSS Modules for scoped styles.
- **kebab-case for CSS class names**

Example (BEM):
```css
.button { ... }
.button--primary { ... }
.button__icon { ... }
```

Example (CSS Modules):
```jsx
import styles from './Button.module.css';
<button className={styles.button}>Click</button>;
```

### 10. Context Providers
- **[ContextName]Provider**: When defining context providers, use the `[ContextName]Provider` naming convention.

Example:
```jsx
const AuthContext = React.createContext();
function AuthProvider({ children }) {
  return (
    <AuthContext.Provider value={/* some value */}>
      {children}
    </AuthContext.Provider>
  );
}
```

### 11. Class Names
- **camelCase** for JavaScript variables (including React components)
- **kebab-case** for CSS class names

Example:
```jsx
<div className="user-card">User Info</div>
```

### 12. Folder Structure Naming
- **Pages/Components**: Folder names should follow **camelCase** or **kebab-case** consistently
- **Feature-based folders**: Use descriptive names that represent the feature or domain
- **Component folders**: Should match the component name in PascalCase if they contain a single main component

Examples:
```
src/
  components/          (lowercase)
    Button/           (PascalCase for component folder)
      Button.tsx
      Button.css
    common/           (lowercase for utility folders)
  pages/              (lowercase)
    Auth/             (PascalCase for component folder)
    Dashboard/        (PascalCase for component folder)
    Home/             (PascalCase for component folder)
    NotFound/         (PascalCase for component folder)
    superadmin/       lowercase (feature folder containing multiple components)
      Roles/          (PascalCase for component folder)
        Roles.tsx
        Roles.css
  layout/             (lowercase)
    header/           (lowercase)
    sideNavigation/   (camelCase)
  services/           (lowercase)
  utils/              (lowercase)
  hooks/              (lowercase)
  contexts/           (lowercase)
```

**Folder Naming Guidelines:**
- Use **lowercase** for utility folders (`utils`, `services`, `hooks`, `contexts`)
- Use **lowercase** for feature-based folders that contain multiple components (`superadmin`, `admin`)
- Use **PascalCase** for folders that contain a single main component with the same name
- **ALL page component folders should use PascalCase** (`Auth/`, `Dashboard/`, `Home/`, `NotFound/`)
- Be consistent throughout the project - pick one convention and stick to it

## Component Usage
- **Tables**: Use `Table` component from antd instead of HTML tables
- **Buttons**: Use `Button` component from antd instead of HTML buttons
- **Cards**: Use `Card` component from antd instead of custom div cards
- **Forms**: Use `Form`, `Input`, `Select` and other form components from antd
- **Icons**: Use icons from `@ant-design/icons` package
- **Layout**: Use `Layout`, `Row`, `Col` components from antd for layouts
- **Navigation**: Use `Menu`, `Breadcrumb` components from antd
- **Feedback**: Use `Modal`, `Message`, `Notification` components from antd

## Code Changes
- When modifying existing code, only change what is specifically requested
- Preserve existing functionality and styling unless told to modify it
- Import necessary Ant Design components at the top of files
- Follow Ant Design's component API and best practices

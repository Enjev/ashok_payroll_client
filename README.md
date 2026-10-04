# ERP Payroll Client

A comprehensive Payroll system built with React and TypeScript. This application manages various business functions including payroll, HR, finance, and more.

## 🚀 Quick Start

### Prerequisites
- Node.js 22 (the Docker build uses node:22.16.0-alpine)
- npm or yarn

### Installation & Development

```bash
# Install dependencies
npm install

# Start development server
npm start
```

Open [http://localhost:3000](http://localhost:3000) to view the application.

### Production Build

```bash
# Create production build
npm run build

# Serve locally (optional)
npx serve -s build
```

## 📋 Available Scripts

### `npm start`
Runs the app in development mode with hot reloading.

### `npm test`
Launches the test runner in interactive watch mode.

### `npm run build`
Builds the app for production to the `build` folder with optimized bundles.

### `npm run eject`
⚠️ **One-way operation** - Ejects from Create React App for full configuration control.

## 🏗️ Architecture

### Tech Stack
- **React 19.1.1** with TypeScript 5.9 (^5.9.3)
- **Material-UI v6.5.0** + Ant Design v5.26.7
- **React Router DOM v7.8.0** for navigation
- **React Hook Form v7.62.0** for form management
- **AG Grid v34.1.1** for data tables
- **Axios v1.11.0** for API communication

### Project Structure
```
src/
├── components/     # Reusable UI components
├── pages/         # Page-level components
├── route/         # Routing & authentication
├── services/      # API services
├── utils/         # Utility functions
└── assets/        # Static resources
```

## 🎯 Key Features

### Business Modules
- **📊 Dashboard** - Main navigation and overview
- **🛒 Purchase** - Procurement management
- **💰 Sales** - Sales tracking and CRM
- **👥 Human Resources** - Employee and payroll management
- **💼 Finance & Accounts** - Financial management
- **🍽️ Canteen** - Food service management
- **🚛 Transport** - Vehicle and logistics
- **📋 Contract & RMC Bills** - Specialized billing

### Technical Features
- **🔐 Authentication** - Role-based access control
- **📱 Responsive Design** - Mobile-friendly interface
- **🔔 Real-time Notifications** - Toast-based feedback
- **📤 File Upload** - Drag-and-drop file handling
- **📊 Data Grids** - Advanced table functionality
- **🎨 Modern UI** - Material Design components

## 🔒 Security

- All business routes are protected with authentication
- Input validation using Yup schemas
- XSS protection via React's automatic escaping
- Secure API communication with error handling

## 📈 Performance

- **Bundle Size**: ~560KB (optimized for production)
- **Code Splitting**: Route-based lazy loading ready
- **Caching**: Browser caching for static assets
- **Optimization**: Production builds are minimized and optimized

## 🛠️ Development Guidelines

### Code Style
- **TypeScript**: Strict typing for all components
- **Components**: Functional components with hooks
- **Forms**: React Hook Form with Yup validation
- **State**: Context API for global state, useState for local

### Import Organization
```typescript
// 1. React & Third-party
import React, { useState } from 'react';
import { Button } from '@mui/material';

// 2. Local components & services
import { WarningDialog } from '../../components';
import { ApiService } from '../../services/api.services';
```

### Component Pattern
```typescript
interface Props {
  id: string;
  title: string;
}

const MyComponent: React.FC<Props> = ({ id, title }) => {
  return <div>{title}</div>;
};

export default MyComponent;
```

## 🔧 Configuration

### Environment Variables
Create `.env.local` for local development:
```
REACT_APP_API_BASE_URL=http://localhost:3001/api
REACT_APP_ENVIRONMENT=development
```

### Deployment
The application can be deployed to any static hosting service:
- **Netlify** - Connect GitHub repo for auto-deployment
- **Vercel** - Zero-config deployment
- **AWS S3** - Static website hosting
- **nginx** - Traditional web server setup

## 📝 Recent Updates (August 2025)

- ✅ Updated to React 19.1.1 (latest stable)
- ✅ Modernized all dependencies
- ✅ Reduced security vulnerabilities by 77%
- ✅ Migrated to TypeScript-only codebase
- ✅ Created modern Dashboard component
- ✅ Improved component organization
- ✅ Enhanced development experience

## 🤝 Contributing

1. **Follow TypeScript patterns** - All new code must be TypeScript
2. **Use existing components** - Check `/src/components` before creating new ones
3. **Test your changes** - Run `npm run build` to verify
4. **Update documentation** - Keep README and instructions current

## 📚 Additional Resources

- **GitHub Copilot Instructions**: See `COPILOT_INSTRUCTIONS.md` for AI assistant guidelines
- **Material-UI Docs**: https://mui.com/
- **React Hook Form**: https://react-hook-form.com/
- **AG Grid Documentation**: https://www.ag-grid.com/react-data-grid/

## 🆘 Troubleshooting

### Common Issues

**Build Errors**: 
```bash
# Clear cache and reinstall
rm -rf node_modules package-lock.json
npm install
```

**TypeScript Errors**:
- Check import paths are correct
- Ensure all components have proper typing
- Verify exports match imports

**Security Warnings**:
- Current: 3 moderate vulnerabilities (development only)
- These don't affect production builds
- Related to webpack-dev-server in react-scripts

---

For detailed development guidelines and patterns, see [COPILOT_INSTRUCTIONS.md](./COPILOT_INSTRUCTIONS.md).

### `npm run build`

Builds the app for production to the `build` folder.\
It correctly bundles React in production mode and optimizes the build for the best performance.

The build is minified and the filenames include the hashes.\
Your app is ready to be deployed!

See the section about [deployment](https://facebook.github.io/create-react-app/docs/deployment) for more information.

### `npm run eject`

**Note: this is a one-way operation. Once you `eject`, you can’t go back!**

If you aren’t satisfied with the build tool and configuration choices, you can `eject` at any time. This command will remove the single build dependency from your project.

Instead, it will copy all the configuration files and the transitive dependencies (webpack, Babel, ESLint, etc) right into your project so you have full control over them. All of the commands except `eject` will still work, but they will point to the copied scripts so you can tweak them. At this point you’re on your own.

You don’t have to ever use `eject`. The curated feature set is suitable for small and middle deployments, and you shouldn’t feel obligated to use this feature. However we understand that this tool wouldn’t be useful if you couldn’t customize it when you are ready for it.

## Learn More

You can learn more in the [Create React App documentation](https://facebook.github.io/create-react-app/docs/getting-started).

To learn React, check out the [React documentation](https://reactjs.org/).

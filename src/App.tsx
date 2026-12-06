import React from 'react';
import { AppRoutes } from './route/app.route';
import { AuthProvider } from './route/AppContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { NotificationProvider } from './contexts/NotificationContext';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import DocumentViewerHost from './components/DocumentViewer/DocumentViewerHost';
import { ApprovalBadgeProvider } from './contexts/ApprovalBadgeContext';

const App: React.FC = () => {
  return (
    <ThemeProvider>
      <AuthProvider>
        <NotificationProvider>
          <ApprovalBadgeProvider>
            <AppRoutes />
            <DocumentViewerHost />
            <ToastContainer
              position="top-right"
              autoClose={3000}
              hideProgressBar={false}
              closeOnClick
              pauseOnHover
              draggable
              theme="colored"
            />
          </ApprovalBadgeProvider>
        </NotificationProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;

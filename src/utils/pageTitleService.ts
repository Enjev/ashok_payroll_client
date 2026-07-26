// Page Title Service - Manages dynamic page titles across the application
// Similar pattern to toastService.ts for consistency

const APP_NAME = "JTDI - Payroll";

/**
 * Sets the document title with the app name
 * @param pageTitle - The specific page title (e.g., "Dashboard", "Employees")
 */
const setTitle = (pageTitle: string) => {
    document.title = `${pageTitle} | ${APP_NAME}`;
};

/**
 * Sets only the app name as the title
 */
const setDefaultTitle = () => {
    document.title = APP_NAME;
};

/**
 * Gets the current app name
 */
const getAppName = (): string => {
    return APP_NAME;
};

// Export page title service
const pageTitleService = {
    setTitle,
    setDefaultTitle,
    getAppName,
};

export default pageTitleService;

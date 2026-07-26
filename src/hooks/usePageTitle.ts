import { useEffect } from "react";
import pageTitleService from "../utils/pageTitleService";

/**
 * Custom hook to set the page title
 * @param title - The page title to set (without the app name suffix)
 * 
 * @example
 * usePageTitle("Dashboard"); // Sets title to "Dashboard | JTDI - Payroll"
 */
export const usePageTitle = (title: string) => {
    useEffect(() => {
        pageTitleService.setTitle(title);

        // Cleanup: reset to default title when component unmounts
        return () => {
            pageTitleService.setDefaultTitle();
        };
    }, [title]);
};

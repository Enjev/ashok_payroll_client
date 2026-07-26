import React, { createContext, useContext, useEffect, ReactNode } from "react";
import { ConfigProvider } from "antd";

// ThemeContext is intentionally minimal — dark mode is not implemented.
// Consumers should use Ant Design's ConfigProvider tokens via useTheme() for
// any theme-aware values that may be needed in the future.
type ThemeContextType = Record<string, never>;

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used within ThemeProvider");
  }
  return context;
};

interface ThemeProviderProps {
  children: ReactNode;
}

export const ThemeProvider: React.FC<ThemeProviderProps> = ({ children }) => {
  useEffect(() => {
    // Set CSS custom properties for the light theme
    const root = document.documentElement;

    // Background colors
    root.style.setProperty("--bg-primary", "#ffffff");
    root.style.setProperty("--bg-secondary", "#f8fafc");
    root.style.setProperty("--bg-tertiary", "#f1f5f9");

    // Text colors
    root.style.setProperty("--text-primary", "#1e293b");
    root.style.setProperty("--text-secondary", "#64748b");
    root.style.setProperty("--text-tertiary", "#94a3b8");

    // Border colors
    root.style.setProperty("--border-color", "#e2e8f0");
    root.style.setProperty("--border-secondary", "#f1f5f9");

    // Accent colors
    root.style.setProperty("--accent-primary", "#2563eb");
    root.style.setProperty("--accent-secondary", "#3b82f6");

    // System colors
    root.style.setProperty("--success-color", "#059669");
    root.style.setProperty("--warning-color", "#d97706");
    root.style.setProperty("--error-color", "#dc2626");
    root.style.setProperty("--info-color", "#2563eb");

    // Shadow colors
    root.style.setProperty("--shadow", "rgba(0, 0, 0, 0.1)");
    root.style.setProperty("--shadow-strong", "rgba(0, 0, 0, 0.15)");

    // Transitions
    root.style.setProperty("--theme-transition", "all 0.3s ease");

    // Login page specific variables
    root.style.setProperty("--primary-color", "#ffffff");
    root.style.setProperty("--secondary-color", "#64748b");
    root.style.setProperty("--charcoal-grey", "#374151");
    root.style.setProperty("--button-bg", "#2563eb");
    root.style.setProperty("--button-hover", "#1d4ed8");

    // Spacing variables
    root.style.setProperty("--space-small", "8px");
    root.style.setProperty("--space-medium", "16px");
    root.style.setProperty("--space-large", "24px");

    // Font weight variables
    root.style.setProperty("--fw-regular", "400");
    root.style.setProperty("--fw-semibold", "600");

    // Font size variables
    root.style.setProperty("--paragraph", "14px");
    root.style.setProperty("--paragraph-small", "12px");
    root.style.setProperty("--heading-h6", "16px");

    // Set data attribute for theme
    document.documentElement.setAttribute("data-theme", "light");
  }, []);

  return (
    <ThemeContext.Provider value={{}}>
      <ConfigProvider
        theme={{
          token: {
            colorPrimary: "#2563eb",
            colorPrimaryHover: "#1d4ed8",
            borderRadius: 8,
            colorBgContainer: "#ffffff",
            colorBgElevated: "#ffffff",
            colorBgLayout: "#f8fafc",
            colorBorder: "#e2e8f0",
            colorBorderSecondary: "#f1f5f9",
            colorText: "#1e293b",
            colorTextSecondary: "#64748b",
            colorTextTertiary: "#94a3b8",
            colorSuccess: "#059669",
            colorWarning: "#d97706",
            colorError: "#dc2626",
            colorInfo: "#2563eb",
            fontFamily:
              '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
            fontSize: 14,
            fontSizeHeading1: 32,
            fontSizeHeading2: 24,
            fontSizeHeading3: 20,
            fontSizeHeading4: 16,
            fontSizeHeading5: 14,
            fontSizeLG: 16,
            fontSizeSM: 12,
            fontSizeXL: 20,
            lineHeight: 1.5,
            lineHeightHeading1: 1.2,
            lineHeightHeading2: 1.3,
            lineHeightHeading3: 1.4,
            boxShadow: "0 1px 3px rgba(0, 0, 0, 0.1)",
            boxShadowSecondary: "0 1px 2px rgba(0, 0, 0, 0.05)",
          },
        }}
      >
        {children}
      </ConfigProvider>
    </ThemeContext.Provider>
  );
};

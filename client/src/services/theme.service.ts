/**
 * Theme Service
 *
 * Phase 8: Theme management service
 * Provides theme switching and persistence utilities
 *
 * TODO: Add system theme detection
 * TODO: Implement theme customization
 */

const THEME_KEY = "clockee-theme";

export type Theme = "light" | "dark" | "system";

export interface ThemeConfig {
  theme: Theme;
  isDark: boolean;
  toggle: () => void;
  setTheme: (theme: Theme) => void;
}

/**
 * Get current theme from localStorage
 */
function getStoredTheme(): Theme {
  if (typeof window === "undefined") return "system";
  const stored = localStorage.getItem(THEME_KEY);
  return (stored as Theme) || "system";
}

/**
 * Store theme preference
 */
function storeTheme(theme: Theme): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(THEME_KEY, theme);
}

/**
 * Check if system prefers dark mode
 */
function systemPrefersDark(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

/**
 * Apply theme to document
 */
function applyTheme(theme: Theme): void {
  if (typeof document === "undefined") return;

  const root = document.documentElement;
  const isDark =
    theme === "dark" || (theme === "system" && systemPrefersDark());

  if (isDark) {
    root.classList.add("dark");
  } else {
    root.classList.remove("dark");
  }
}

/**
 * Get current theme configuration
 *
 * @returns Theme configuration object
 */
export function getThemeConfig(): ThemeConfig {
  const theme = getStoredTheme();
  const isDark =
    theme === "dark" || (theme === "system" && systemPrefersDark());

  const toggle = () => {
    const newTheme: Theme = isDark ? "light" : "dark";
    storeTheme(newTheme);
    applyTheme(newTheme);
  };

  const setTheme = (newTheme: Theme) => {
    storeTheme(newTheme);
    applyTheme(newTheme);
  };

  return {
    theme,
    isDark,
    toggle,
    setTheme,
  };
}

/**
 * Initialize theme on app start
 * Should be called once during app initialization
 */
export function initializeTheme(): void {
  const theme = getStoredTheme();
  applyTheme(theme);

  // Listen for system theme changes
  if (typeof window !== "undefined") {
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    mediaQuery.addEventListener("change", () => {
      const currentTheme = getStoredTheme();
      if (currentTheme === "system") {
        applyTheme("system");
      }
    });
  }
}

/**
 * Theme service singleton
 * TODO: Replace with proper service class when needed
 */
export const themeService = {
  getThemeConfig,
  initializeTheme,
  getStoredTheme,
  storeTheme,
  systemPrefersDark,
  applyTheme,
};

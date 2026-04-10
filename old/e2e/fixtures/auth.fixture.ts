/**
 * Authentication Test Fixture
 * 
 * Provides authentication helpers for E2E tests.
 */

import { test as base, expect } from '@playwright/test';

type AuthFixture = {
  /** Login as a test user */
  loginAs: (email: string, password?: string) => Promise<void>;
  /** Logout current user */
  logout: () => Promise<void>;
  /** Get current user info */
  getCurrentUser: () => Promise<{ email: string; name: string } | null>;
};

/**
 * Extend Playwright test with auth fixtures
 */
export const test = base.extend<AuthFixture>({
  loginAs: async ({ page }, use) => {
    const loginAs = async (email: string, password: string = 'Test1234!') => {
      // Navigate to sign-in page
      await page.goto('/sign-in');
      
      // Fill credentials
      await page.fill('[name="email"]', email);
      await page.fill('[name="password"]', password);
      
      // Submit form
      await page.click('button[type="submit"]');
      
      // Wait for redirect to organizations page
      await page.waitForURL(/\/organizations/, { timeout: 10000 });
      
      // Verify successful login
      await expect(page.locator('[data-testid="org-list"]')).toBeVisible();
    };
    
    await use(loginAs);
  },
  
  logout: async ({ page }, use) => {
    const logout = async () => {
      // Open user menu
      await page.click('[data-testid="user-menu"]');
      
      // Click sign out
      await page.click('[data-testid="sign-out"]');
      
      // Wait for redirect to sign-in
      await page.waitForURL('/sign-in');
      
      // Verify logged out
      await expect(page.locator('[name="email"]')).toBeVisible();
    };
    
    await use(logout);
  },
  
  getCurrentUser: async ({ page }, use) => {
    const getCurrentUser = async () => {
      // Try to get user info from header
      try {
        const userMenu = await page.locator('[data-testid="user-menu"]');
        if (await userMenu.isVisible()) {
          const text = await userMenu.textContent();
          const [name, email] = text.split('\n');
          return { name: name?.trim() || '', email: email?.trim() || '' };
        }
      } catch {
        return null;
      }
      return null;
    };
    
    await use(getCurrentUser);
  },
});

export { expect };

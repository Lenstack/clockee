/**
 * Organization Test Fixture
 * 
 * Provides organization helpers for E2E tests.
 */

import { test as base, expect } from '@playwright/test';

type OrgFixture = {
  /** Create a new organization */
  createOrg: (name: string) => Promise<string>;
  /** Switch to an organization */
  switchToOrg: (orgName: string) => Promise<void>;
  /** Get current organization name */
  getCurrentOrg: () => Promise<string | null>;
  /** Delete an organization */
  deleteOrg: (orgName: string) => Promise<void>;
};

/**
 * Extend Playwright test with organization fixtures
 */
export const test = base.extend<OrgFixture>({
  createOrg: async ({ page }, use) => {
    const createOrg = async (name: string) => {
      // Navigate to organizations page
      await page.goto('/organizations');
      
      // Click create organization button
      await page.click('[data-testid="create-org"]');
      
      // Fill organization name
      await page.fill('[name="orgName"]', name);
      
      // Submit form
      await page.click('button[type="submit"]');
      
      // Wait for success message
      await page.waitForSelector('[data-testid="org-created"]', { timeout: 5000 });
      
      // Extract and return org ID from URL
      const url = page.url();
      const orgId = url.match(/\/([^/]+)\/dashboard/)?.[1] || '';
      
      return orgId;
    };
    
    await use(createOrg);
  },
  
  switchToOrg: async ({ page }, use) => {
    const switchToOrg = async (orgName: string) => {
      // Click org switcher
      await page.click('[data-testid="org-switcher"]');
      
      // Wait for dropdown
      await page.waitForSelector('[data-testid="org-list"]', { timeout: 3000 });
      
      // Click organization
      await page.click(`[data-testid="org-${orgName}"]`);
      
      // Wait for navigation
      await page.waitForURL(/\/dashboard/, { timeout: 10000 });
      
      // Verify switched
      const currentOrg = await page.locator('[data-testid="current-org"]').textContent();
      expect(currentOrg?.toLowerCase()).toContain(orgName.toLowerCase());
    };
    
    await use(switchToOrg);
  },
  
  getCurrentOrg: async ({ page }, use) => {
    const getCurrentOrg = async () => {
      try {
        const orgElement = page.locator('[data-testid="current-org"]');
        if (await orgElement.isVisible()) {
          return await orgElement.textContent();
        }
      } catch {
        return null;
      }
      return null;
    };
    
    await use(getCurrentOrg);
  },
  
  deleteOrg: async ({ page }, use) => {
    const deleteOrg = async (orgName: string) => {
      // Navigate to settings
      await page.goto(`/organizations`);
      
      // Find organization
      const orgCard = page.locator(`[data-testid="org-card-${orgName}"]`);
      
      if (await orgCard.isVisible()) {
        // Open menu
        await orgCard.click('[data-testid="org-menu"]');
        
        // Click delete
        await page.click('[data-testid="delete-org"]');
        
        // Confirm deletion
        await page.fill('[name="confirmName"]', orgName);
        await page.click('[data-testid="confirm-delete"]');
        
        // Wait for deletion
        await page.waitForSelector(`[data-testid="org-card-${orgName}"]`, { 
          state: 'detached',
          timeout: 5000 
        });
      }
    };
    
    await use(deleteOrg);
  },
});

export { expect };

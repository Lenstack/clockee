/**
 * Combined E2E Test Fixture
 * 
 * Combines all fixtures (auth, org, subscription) for use in tests.
 */

import { test as base, expect } from '@playwright/test';

type AuthFixture = {
  loginAs: (email: string, password?: string) => Promise<void>;
  logout: () => Promise<void>;
  getCurrentUser: () => Promise<{ email: string; name: string } | null>;
};

type OrgFixture = {
  createOrg: (name: string) => Promise<string>;
  switchToOrg: (orgName: string) => Promise<void>;
  getCurrentOrg: () => Promise<string | null>;
  deleteOrg: (orgName: string) => Promise<void>;
};

type SubscriptionFixture = {
  getCurrentPlan: () => Promise<string>;
  upgradePlan: (planName: 'free' | 'basic' | 'pro' | 'enterprise') => Promise<void>;
  canAccessFeature: (feature: string) => Promise<boolean>;
  getUsage: () => Promise<{ credits: number; users: number; apiCalls: number }>;
};

/**
 * Extended test with all fixtures
 */
export const test = base.extend<AuthFixture & OrgFixture & SubscriptionFixture>({
  // Auth fixtures
  loginAs: async ({ page }, use) => {
    const loginAs = async (email: string, password: string = 'Test1234!') => {
      await page.goto('/sign-in');
      await page.fill('[name="email"]', email);
      await page.fill('[name="password"]', password);
      await page.click('button[type="submit"]');
      await page.waitForURL(/\/organizations/, { timeout: 10000 });
      await expect(page.locator('[data-testid="org-list"]')).toBeVisible();
    };
    await use(loginAs);
  },
  
  logout: async ({ page }, use) => {
    const logout = async () => {
      await page.click('[data-testid="user-menu"]');
      await page.click('[data-testid="sign-out"]');
      await page.waitForURL('/sign-in');
    };
    await use(logout);
  },
  
  getCurrentUser: async ({ page }, use) => {
    const getCurrentUser = async () => {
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
  
  // Organization fixtures
  createOrg: async ({ page }, use) => {
    const createOrg = async (name: string) => {
      await page.goto('/organizations');
      await page.click('[data-testid="create-org"]');
      await page.fill('[name="orgName"]', name);
      await page.click('button[type="submit"]');
      await page.waitForTimeout(2000);
      const url = page.url();
      const orgId = url.match(/\/([^/]+)\/dashboard/)?.[1] || '';
      return orgId;
    };
    await use(createOrg);
  },
  
  switchToOrg: async ({ page }, use) => {
    const switchToOrg = async (orgName: string) => {
      await page.click('[data-testid="org-switcher"]');
      await page.waitForSelector('[data-testid="org-list"]', { timeout: 3000 });
      await page.click(`[data-testid="org-${orgName}"]`);
      await page.waitForURL(/\/dashboard/, { timeout: 10000 });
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
      await page.goto('/organizations');
      const orgCard = page.locator(`[data-testid="org-card-${orgName}"]`);
      if (await orgCard.isVisible()) {
        await orgCard.click('[data-testid="org-menu"]');
        await page.click('[data-testid="delete-org"]');
        await page.fill('[name="confirmName"]', orgName);
        await page.click('[data-testid="confirm-delete"]');
        await page.waitForTimeout(2000);
      }
    };
    await use(deleteOrg);
  },
  
  // Subscription fixtures
  getCurrentPlan: async ({ page }, use) => {
    const getCurrentPlan = async () => {
      await page.goto('/settings/billing');
      await page.waitForSelector('[data-testid="current-plan"]', { timeout: 5000 });
      const planElement = page.locator('[data-testid="current-plan-badge"]');
      return (await planElement.textContent())?.toLowerCase() || 'free';
    };
    await use(getCurrentPlan);
  },
  
  upgradePlan: async ({ page }, use) => {
    const upgradePlan = async (planName: 'free' | 'basic' | 'pro' | 'enterprise') => {
      await page.goto('/settings/billing');
      await page.waitForSelector('[data-testid="plan-cards"]', { timeout: 5000 });
      const planCard = page.locator(`[data-testid="plan-${planName}"]`);
      const upgradeButton = planCard.locator('[data-testid="upgrade-button"]');
      await upgradeButton.click();
      await page.waitForSelector('[data-testid="upgrade-modal"]', { timeout: 3000 });
      const confirmButton = page.locator('[data-testid="confirm-upgrade"]');
      await confirmButton.click();
      await page.waitForSelector('[data-testid="upgrade-success"]', { timeout: 10000 });
    };
    await use(upgradePlan);
  },
  
  canAccessFeature: async ({ page }, use) => {
    const canAccessFeature = async (feature: string) => {
      await page.goto(`/dashboard/${feature}`);
      await page.waitForLoadState('networkidle');
      const url = page.url();
      if (url.includes('/billing') || url.includes('/upgrade')) {
        return false;
      }
      const lockedElement = page.locator('[data-testid="feature-locked"]');
      if (await lockedElement.isVisible()) {
        return false;
      }
      return true;
    };
    await use(canAccessFeature);
  },
  
  getUsage: async ({ page }, use) => {
    const getUsage = async () => {
      await page.goto('/settings/billing');
      await page.waitForSelector('[data-testid="usage-meters"]', { timeout: 5000 });
      
      const creditsElement = page.locator('[data-testid="usage-credits"]');
      const usersElement = page.locator('[data-testid="usage-users"]');
      const apiCallsElement = page.locator('[data-testid="usage-api-calls"]');
      
      const creditsText = await creditsElement.textContent();
      const usersText = await usersElement.textContent();
      const apiCallsText = await apiCallsElement.textContent();
      
      return {
        credits: parseInt(creditsText?.match(/\d+/)?.[0] || '0'),
        users: parseInt(usersText?.match(/\d+/)?.[0] || '0'),
        apiCalls: parseInt(apiCallsText?.match(/\d+/)?.[0] || '0'),
      };
    };
    await use(getUsage);
  },
});

export { expect };

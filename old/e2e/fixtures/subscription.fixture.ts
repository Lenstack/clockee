/**
 * Subscription Test Fixture
 * 
 * Provides subscription helpers for E2E tests.
 */

import { test as base, expect } from '@playwright/test';

type SubscriptionFixture = {
  /** Get current plan name */
  getCurrentPlan: () => Promise<string>;
  /** Upgrade to a plan */
  upgradePlan: (planName: 'free' | 'basic' | 'pro' | 'enterprise') => Promise<void>;
  /** Check if feature is accessible */
  canAccessFeature: (feature: string) => Promise<boolean>;
  /** Get usage metrics */
  getUsage: () => Promise<{ credits: number; users: number; apiCalls: number }>;
};

/**
 * Extend Playwright test with subscription fixtures
 */
export const test = base.extend<SubscriptionFixture>({
  getCurrentPlan: async ({ page }, use) => {
    const getCurrentPlan = async () => {
      await page.goto('/settings/billing');
      
      // Wait for billing page to load
      await page.waitForSelector('[data-testid="current-plan"]', { timeout: 5000 });
      
      // Get plan name
      const planElement = page.locator('[data-testid="current-plan-badge"]');
      return (await planElement.textContent())?.toLowerCase() || 'free';
    };
    
    await use(getCurrentPlan);
  },
  
  upgradePlan: async ({ page }, use) => {
    const upgradePlan = async (planName: 'free' | 'basic' | 'pro' | 'enterprise') => {
      await page.goto('/settings/billing');
      
      // Wait for plans to load
      await page.waitForSelector('[data-testid="plan-cards"]', { timeout: 5000 });
      
      // Find and click upgrade button for selected plan
      const planCard = page.locator(`[data-testid="plan-${planName}"]`);
      const upgradeButton = planCard.locator('[data-testid="upgrade-button"]');
      
      await upgradeButton.click();
      
      // Wait for upgrade modal
      await page.waitForSelector('[data-testid="upgrade-modal"]', { timeout: 3000 });
      
      // Confirm upgrade
      const confirmButton = page.locator('[data-testid="confirm-upgrade"]');
      await confirmButton.click();
      
      // Wait for success message
      await page.waitForSelector('[data-testid="upgrade-success"]', { timeout: 10000 });
    };
    
    await use(upgradePlan);
  },
  
  canAccessFeature: async ({ page }, use) => {
    const canAccessFeature = async (feature: string) => {
      // Navigate to feature page
      await page.goto(`/dashboard/${feature}`);
      
      // Wait for page to load or redirect
      await page.waitForLoadState('networkidle');
      
      // Check if redirected to billing (feature blocked)
      const url = page.url();
      if (url.includes('/billing') || url.includes('/upgrade')) {
        return false;
      }
      
      // Check if locked overlay is present
      const lockedElement = page.locator('[data-testid="feature-locked"]');
      if (await lockedElement.isVisible()) {
        return false;
      }
      
      // Feature is accessible
      return true;
    };
    
    await use(canAccessFeature);
  },
  
  getUsage: async ({ page }, use) => {
    const getUsage = async () => {
      await page.goto('/settings/billing');
      
      // Wait for usage meters
      await page.waitForSelector('[data-testid="usage-meters"]', { timeout: 5000 });
      
      // Extract usage metrics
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

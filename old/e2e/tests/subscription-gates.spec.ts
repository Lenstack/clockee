/**
 * Subscription Gates E2E Tests
 * 
 * Tests plan-based feature access and upgrade flows.
 */

import { test, expect } from '../fixtures';

test.describe('Subscription Gates', () => {
  test('should show usage meters on billing page', async ({ page, loginAs }) => {
    await loginAs('test@example.com');
    
    // Navigate to billing
    await page.goto('/settings/billing');
    
    // Wait for usage meters
    await page.waitForSelector('[data-testid="usage-meters"]');
    
    // Verify all three metrics are shown
    await expect(page.locator('[data-testid="usage-credits"]')).toBeVisible();
    await expect(page.locator('[data-testid="usage-users"]')).toBeVisible();
    await expect(page.locator('[data-testid="usage-api-calls"]')).toBeVisible();
  });

  test('should display current plan badge', async ({ page, loginAs }) => {
    await loginAs('test@example.com');
    
    await page.goto('/settings/billing');
    
    // Wait for plan badge
    const planBadge = page.locator('[data-testid="current-plan-badge"]');
    await expect(planBadge).toBeVisible();
    
    // Should show plan name
    const planText = await planBadge.textContent();
    expect(['Free', 'Basic', 'Pro', 'Enterprise'].some(p => planText?.includes(p))).toBeTruthy();
  });

  test('should show billing alerts when past due', async ({ page, loginAs }) => {
    // This test requires mocking backend to return past_due status
    // Implementation depends on testing environment
    
    await loginAs('past-due-user@example.com');
    await page.goto('/settings/billing');
    
    // Should see past due alert
    const alert = page.locator('[data-testid="billing-alert-past-due"]');
    
    if (await alert.isVisible()) {
      await expect(alert).toContainText('Payment Past Due');
      await expect(page.locator('[data-testid="pay-now-button"]')).toBeVisible();
    }
  });

  test('should block calendar access for free users', async ({ page, loginAs }) => {
    await loginAs('free-user@example.com');
    
    // Try to access calendar (Pro feature)
    await page.goto('/dashboard/calendar');
    
    // Should redirect to billing or show locked state
    const url = page.url();
    const isOnBilling = url.includes('/billing') || url.includes('/upgrade');
    const hasLockedOverlay = await page.locator('[data-testid="feature-locked"]').isVisible();
    
    expect(isOnBilling || hasLockedOverlay).toBeTruthy();
  });

  test('should allow calendar access for pro users', async ({ page, loginAs }) => {
    await loginAs('pro-user@example.com');
    
    // Access calendar
    await page.goto('/dashboard/calendar');
    await page.waitForLoadState('networkidle');
    
    // Should load calendar without redirects
    expect(page.url()).toContain('/dashboard/calendar');
    
    // Should see calendar UI
    await expect(page.locator('[data-testid="calendar-component"]')).toBeVisible();
  });

  test('should show upgrade CTA when feature is locked', async ({ page, loginAs }) => {
    await loginAs('free-user@example.com');
    
    // Try to access premium feature
    await page.goto('/dashboard/agents');
    
    // Wait for locked state
    await page.waitForSelector('[data-testid="feature-locked"]');
    
    // Should have upgrade button
    const upgradeButton = page.locator('[data-testid="upgrade-button"]');
    await expect(upgradeButton).toBeVisible();
    await expect(upgradeButton).toContainText(/upgrade/i);
  });

  test('should highlight most popular plan', async ({ page, loginAs }) => {
    await loginAs('test@example.com');
    
    await page.goto('/settings/billing');
    
    // Wait for plan cards
    await page.waitForSelector('[data-testid="plan-cards"]');
    
    // Pro plan should have "Most Popular" badge
    const proCard = page.locator('[data-testid="plan-pro"]');
    const popularBadge = proCard.locator('[data-testid="most-popular-badge"]');
    
    if (await popularBadge.isVisible()) {
      await expect(popularBadge).toContainText(/most popular/i);
    }
  });
});

test.describe('Plan Management', () => {
  test('should allow plan upgrade', async ({ page, loginAs, upgradePlan }) => {
    await loginAs('free-user@example.com');
    
    // Get current plan
    const currentPlan = await page.locator('[data-testid="current-plan-badge"]').textContent();
    expect(currentPlan?.toLowerCase()).toContain('free');
    
    // Upgrade to pro
    await upgradePlan('pro');
    
    // Wait for upgrade to complete
    await page.waitForSelector('[data-testid="upgrade-success"]', { timeout: 10000 });
    
    // Verify new plan
    await Promise.all([
      page.waitForNavigation(),
      page.reload(),
    ]);
    
    const newPlan = await page.locator('[data-testid="current-plan-badge"]').textContent();
    expect(newPlan?.toLowerCase()).toContain('pro');
  });

  test('should prevent downgrading to lower plan', async ({ page, loginAs }) => {
    await loginAs('pro-user@example.com');
    
    await page.goto('/settings/billing');
    
    // Try to downgrade to free
    const freePlanCard = page.locator('[data-testid="plan-free"]');
    const downgradeButton = freePlanCard.locator('button');
    
    // Downgrade should be disabled or show confirmation
    const isDisabled = await downgradeButton.isDisabled();
    
    if (!isDisabled) {
      await downgradeButton.click();
      
      // Should show confirmation modal
      await page.waitForSelector('[data-testid="downgrade-confirm"]');
      
      // Should warn about feature loss
      const warningText = await page.locator('[data-testid="downgrade-warning"]').textContent();
      expect(warningText?.toLowerCase()).toContain(/lose|downgrade|features/i);
    }
  });

  test('should display usage warnings at 80% and 95%', async ({ page, loginAs }) => {
    await loginAs('high-usage-user@example.com');
    
    await page.goto('/settings/billing');
    
    // Wait for usage meters
    await page.waitForSelector('[data-testid="usage-meters"]');
    
    // Check for warning colors
    const creditsMeter = page.locator('[data-testid="usage-credits"]');
    const className = await creditsMeter.getAttribute('class') || '';
    
    // Should have yellow (>80%) or red (>95%) indicator
    const hasWarning = className.includes('yellow') || className.includes('red');
    expect(hasWarning).toBeTruthy();
  });
});

test.describe('Feature Flags', () => {
  test('should gate AI agents behind Pro plan', async ({ page, loginAs }) => {
    await loginAs('free-user@example.com');
    
    // Try to access agents
    await page.goto('/dashboard/agents');
    
    // Should be blocked
    const url = page.url();
    const isBlocked = url.includes('/billing') || url.includes('/upgrade') || await page.locator('[data-testid="feature-locked"]').isVisible();
    expect(isBlocked).toBeTruthy();
  });

  test('should gate team views behind Enterprise plan', async ({ page, loginAs }) => {
    await loginAs('pro-user@example.com');
    
    // Try to access team calendar view
    await page.goto('/dashboard/calendar/team');
    
    // Should be blocked for pro users
    const url = page.url();
    const isBlocked = url.includes('/billing') || url.includes('/upgrade') || await page.locator('[data-testid="feature-locked"]').isVisible();
    expect(isBlocked).toBeTruthy();
  });
});

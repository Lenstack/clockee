/**
 * RBAC (Role-Based Access Control) E2E Tests
 * 
 * Tests role-based permissions and access control.
 */

import { test, expect } from '../fixtures/auth.fixture';

test.describe('RBAC - Role-Based Access', () => {
  test('should show different UI for owner vs member', async ({ page, loginAs }) => {
    // Login as owner
    await loginAs('owner@example.com');
    await page.goto('/settings/members');
    
    // Owner should see member management controls
    await expect(page.locator('[data-testid="invite-member"]')).toBeVisible();
    await expect(page.locator('[data-testid="member-actions"]')).toHaveCount({ min: 1 });
    
    // Logout
    await page.click('[data-testid="user-menu"]');
    await page.click('[data-testid="sign-out"]');
    await page.waitForURL(/\/sign-in/);
    
    // Login as member
    await loginAs('member@example.com');
    await page.goto('/settings/members');
    
    // Member should NOT see invite button
    const inviteButton = page.locator('[data-testid="invite-member"]');
    const isVisible = await inviteButton.isVisible();
    expect(isVisible).toBeFalsy();
  });

  test('should restrict billing access to owners only', async ({ page, loginAs }) => {
    // Login as member
    await loginAs('member@example.com');
    
    // Try to access billing directly
    await page.goto('/settings/billing');
    
    // Should be redirected or shown access denied
    const url = page.url();
    const isBlocked = url.includes('/dashboard') || await page.locator('[data-testid="access-denied"]').isVisible();
    expect(isBlocked).toBeTruthy();
    
    // Logout and login as owner
    await page.click('[data-testid="user-menu"]');
    await page.click('[data-testid="sign-out"]');
    await page.waitForURL(/\/sign-in/);
    
    await loginAs('owner@example.com');
    await page.goto('/settings/billing');
    
    // Owner should have access
    expect(page.url()).toContain('/settings/billing');
    await expect(page.locator('[data-testid="billing-content"]')).toBeVisible();
  });

  test('should allow admins to manage members', async ({ page, loginAs }) => {
    await loginAs('admin@example.com');
    await page.goto('/settings/members');
    
    // Admin should see member management
    await expect(page.locator('[data-testid="member-list"]')).toBeVisible();
    
    // Should be able to edit member roles
    const roleDropdowns = page.locator('[data-testid="member-role-dropdown"]');
    expect(await roleDropdowns.count()).toBeGreaterThan(0);
  });

  test('should prevent members from editing roles', async ({ page, loginAs }) => {
    await loginAs('member@example.com');
    await page.goto('/settings/members');
    
    // Members should NOT see role dropdowns
    const roleDropdowns = page.locator('[data-testid="member-role-dropdown"]');
    expect(await roleDropdowns.count()).toBe(0);
  });

  test('should show permission-based buttons', async ({ page, loginAs }) => {
    const permissions = {
      owner: {
        canDelete: true,
        canInvite: true,
        canEditBilling: true,
      },
      admin: {
        canDelete: false,
        canInvite: true,
        canEditBilling: false,
      },
      member: {
        canDelete: false,
        canInvite: false,
        canEditBilling: false,
      },
    };

    for (const [role, expected] of Object.entries(permissions)) {
      await loginAs(`${role}@example.com`);
      await page.goto('/settings/members');
      
      // Check delete buttons
      const deleteButtons = page.locator('[data-testid="delete-member"]');
      if (expected.canDelete) {
        expect(await deleteButtons.count()).toBeGreaterThan(0);
      } else {
        expect(await deleteButtons.count()).toBe(0);
      }
      
      // Check invite button
      const inviteButton = page.locator('[data-testid="invite-member"]');
      if (expected.canInvite) {
        await expect(inviteButton).toBeVisible();
      } else {
        expect(await inviteButton.isVisible()).toBeFalsy();
      }
      
      // Logout for next iteration
      await page.click('[data-testid="user-menu"]');
      await page.click('[data-testid="sign-out"]');
      await page.waitForURL(/\/sign-in/);
    }
  });

  test('should display role badges correctly', async ({ page, loginAs }) => {
    await loginAs('test@example.com');
    await page.goto('/settings/members');
    
    // Wait for member list
    await page.waitForSelector('[data-testid="member-list"]');
    
    // Each member should have role badge
    const roleBadges = page.locator('[data-testid="role-badge"]');
    const count = await roleBadges.count();
    expect(count).toBeGreaterThan(0);
    
    // Verify badge content
    for (let i = 0; i < count; i++) {
      const badge = roleBadges.nth(i);
      const text = await badge.textContent();
      expect(['Owner', 'Admin', 'Member', 'Viewer'].some(r => text?.includes(r))).toBeTruthy();
    }
  });

  test('should redirect to dashboard when accessing restricted settings', async ({ page, loginAs }) => {
    await loginAs('member@example.com');
    
    // Try to access API keys (admin+ feature)
    await page.goto('/settings/api-keys');
    
    // Should redirect to dashboard
    const url = page.url();
    expect(url).toContain('/dashboard');
  });

  test('should show access denied for insufficient permissions', async ({ page, loginAs }) => {
    await loginAs('viewer@example.com');
    
    // Try to access members page
    await page.goto('/settings/members');
    
    // Should see access denied or be redirected
    const hasAccessDenied = await page.locator('[data-testid="access-denied"]').isVisible();
    const isRedirected = page.url().includes('/dashboard');
    
    expect(hasAccessDenied || isRedirected).toBeTruthy();
  });
});

test.describe('Organization Permissions', () => {
  test('should allow creating resources with proper permissions', async ({ page, loginAs }) => {
    await loginAs('admin@example.com');
    await page.goto('/dashboard/contacts');
    
    // Should see create button
    const createButton = page.locator('[data-testid="create-contact"]');
    await expect(createButton).toBeVisible();
  });

  test('should prevent deleting resources without permissions', async ({ page, loginAs }) => {
    await loginAs('viewer@example.com');
    await page.goto('/dashboard/contacts');
    
    // Should NOT see delete buttons
    const deleteButtons = page.locator('[data-testid="delete-contact"]');
    expect(await deleteButtons.count()).toBe(0);
  });

  test('should show edit option only for users with edit permissions', async ({ page, loginAs }) => {
    // Login as member (can view but not edit)
    await loginAs('member@example.com');
    await page.goto('/dashboard/contacts');
    
    const editButtons = page.locator('[data-testid="edit-contact"]');
    const memberCanEdit = await editButtons.count() > 0;
    
    // Logout and login as admin
    await page.click('[data-testid="user-menu"]');
    await page.click('[data-testid="sign-out"]');
    await page.waitForURL('/sign-in');
    
    await loginAs('admin@example.com');
    await page.goto('/dashboard/contacts');
    
    const adminEditButtons = page.locator('[data-testid="edit-contact"]');
    const adminCanEdit = await adminEditButtons.count() > 0;
    
    // Admin should have more edit permissions than member
    expect(adminCanEdit).toBeGreaterThanOrEqual(memberCanEdit ? 1 : 0);
  });
});

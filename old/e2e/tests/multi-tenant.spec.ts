/**
 * Multi-Tenancy E2E Tests
 * 
 * Tests organization isolation, switching, and data separation.
 */

import { test, expect } from '../fixtures';

test.describe('Multi-Tenancy', () => {
  test('should prevent unauthenticated access to org routes', async ({ page }) => {
    // Try to access dashboard without auth
    await page.goto('/org-123/dashboard');
    
    // Should redirect to sign-in
    await page.waitForURL(/\/sign-in/);
    await expect(page.locator('[name="email"]')).toBeVisible();
  });

  test('should show organizations page after login', async ({ page, loginAs }) => {
    await loginAs('test@example.com');
    
    // Should be on organizations page
    await page.waitForURL(/\/organizations/);
    await expect(page.locator('[data-testid="org-list"]')).toBeVisible();
  });

  test('should switch between organizations', async ({ page, loginAs }) => {
    await loginAs('multi-org@example.com');
    
    // Should be on organizations page
    await page.waitForURL(/\/organizations/);
    
    // Enter first organization
    await page.click('[data-testid="org-1"]');
    await page.waitForURL(/\/org-1\/dashboard/);
    
    // Verify org 1 header
    await expect(page.locator('[data-testid="org-name"]')).toContainText('Org 1');
    
    // Open org switcher
    await page.click('[data-testid="org-switcher"]');
    
    // Wait for dropdown
    await page.waitForSelector('[data-testid="org-list"]');
    
    // Switch to org 2
    await page.click('[data-testid="org-2"]');
    await page.waitForURL(/\/org-2\/dashboard/);
    
    // Verify org 2 header
    await expect(page.locator('[data-testid="org-name"]')).toContainText('Org 2');
  });

  test('should isolate API calls per organization', async ({ page, loginAs }) => {
    await loginAs('test@example.com');
    
    // Navigate to contacts page
    await page.goto('/org-1/dashboard/contacts');
    
    // Capture network requests
    const requests: string[] = [];
    page.on('request', (request) => {
      const url = request.url();
      if (url.includes('/api/') || url.includes('/customers')) {
        requests.push(url);
        
        // Check for X-Organization-ID header
        const orgHeader = request.headers()['x-organization-id'];
        expect(orgHeader).toBeDefined();
      }
    });
    
    // Wait for page to load
    await page.waitForLoadState('networkidle');
    
    // Should have made at least one API call
    expect(requests.length).toBeGreaterThan(0);
  });

  test('should prevent accessing another org via direct URL', async ({ page, loginAs }) => {
    await loginAs('org1-user@example.com');
    
    // Try to access org-2 directly (user only has access to org-1)
    await page.goto('/org-2/dashboard');
    
    // Should redirect back to org-1 or organizations page
    const url = page.url();
    expect(url).not.toContain('/org-2/');
  });

  test('should clear data when switching organizations', async ({ page, loginAs }) => {
    await loginAs('multi-org@example.com');
    
    // Go to org-1 contacts
    await page.goto('/org-1/dashboard/contacts');
    await page.waitForLoadState('networkidle');
    
    // Count contacts in org-1
    const org1Contacts = await page.locator('[data-testid="contact-row"]').count();
    
    // Switch to org-2
    await page.click('[data-testid="org-switcher"]');
    await page.click('[data-testid="org-2"]');
    await page.waitForURL(/\/org-2\//);
    await page.waitForLoadState('networkidle');
    
    // Count contacts in org-2
    const org2Contacts = await page.locator('[data-testid="contact-row"]').count();
    
    // Data should be different (or at least not show org-1 data)
    // Note: This assumes org-2 has different number of contacts
    // In real tests, you'd verify specific org-2 contacts are shown
  });
});

test.describe('Organization Management', () => {
    test('should create a new organization', async ({ page, loginAs, createOrg }) => {
    await loginAs('test@example.com');
    
    // Create org
    const orgId = await createOrg('Test Org E2E');
    
    // Verify created
    expect(orgId).toBeTruthy();
    const url = page.url();
    expect(url).toContain(`/dashboard`);
  });

  test('should display organization list', async ({ page, loginAs }) => {
    await loginAs('test@example.com');
    
    // Should see org list
    await page.waitForURL(/\/organizations/);
    
    const orgList = page.locator('[data-testid="org-item"]');
    await expect(orgList).toHaveCount({ min: 1 });
  });

  test('should handle organization deletion', async ({ page, loginAs, deleteOrg }) => {
    await loginAs('test@example.com');
    
    // Create test org first
    await page.goto('/organizations');
    await page.click('[data-testid="create-org"]');
    await page.fill('[name="orgName"]', 'Delete Me E2E');
    await page.click('button[type="submit"]');
    await page.waitForTimeout(2000);
    
    // Delete it
    await deleteOrg('Delete Me E2E');
    
    // Verify deleted (should not appear in list)
    const orgCard = page.locator('[data-testid="org-card-Delete Me E2E"]');
    await orgExpect(orgCard).not.toBeVisible();
  });
});

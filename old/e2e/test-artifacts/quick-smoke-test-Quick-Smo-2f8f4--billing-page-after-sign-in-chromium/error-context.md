# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: quick-smoke-test.spec.ts >> Quick Smoke Test - Real Credentials >> should access billing page after sign in
- Location: e2e/tests/quick-smoke-test.spec.ts:77:3

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: locator('[data-testid="current-plan-badge"]')
Expected: visible
Error: element(s) not found

Call log:
  - Expect "toBeVisible" with timeout 5000ms
  - waiting for locator('[data-testid="current-plan-badge"]')

```

```
Error: apiRequestContext._wrapApiCall: Target page, context or browser has been closed
```
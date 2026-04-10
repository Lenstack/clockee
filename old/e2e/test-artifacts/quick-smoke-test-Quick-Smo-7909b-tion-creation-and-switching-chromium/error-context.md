# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: quick-smoke-test.spec.ts >> Quick Smoke Test - Real Credentials >> should handle multiple organization creation and switching
- Location: e2e/tests/quick-smoke-test.spec.ts:117:3

# Error details

```
Error: page.click: Target page, context or browser has been closed
Call log:
  - waiting for locator('[data-testid="create-org"]')

```

```
Error: apiRequestContext._wrapApiCall: Target page, context or browser has been closed
```
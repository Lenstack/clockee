# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: rbac.spec.ts >> RBAC - Role-Based Access >> should restrict billing access to owners only
- Location: e2e/tests/rbac.spec.ts:34:3

# Error details

```
Error: page.waitForURL: Target page, context or browser has been closed
=========================== logs ===========================
waiting for navigation until "load"
  navigated to "http://localhost:5173/sign-in"
============================================================
```

```
Error: apiRequestContext._wrapApiCall: Target page, context or browser has been closed
```
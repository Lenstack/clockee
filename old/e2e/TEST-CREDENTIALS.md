# Test Credentials

## Production/Staging Test Account

**Email**: `test@hotmail.com`
**Password**: `test123456789*`

### Usage
These credentials are used for E2E testing. Do NOT use in production or share publicly.

### Test Organizations
When using these credentials, test organizations should be created with the following naming convention:
- `Test Org {timestamp}`
- `E2E Test {timestamp}`

### Reset Instructions
If the test account needs to be reset:
1. Sign in with the credentials
2. Navigate to Settings → Members
3. Remove any test users
4. Navigate to Organizations
5. Delete test organizations created during E2E tests

### Security Notes
- Password meets complexity requirements (uppercase, lowercase, number, special character)
- Email should be a monitored test account
- Change password every 90 days for security

---
Last Updated: 2026-04-09
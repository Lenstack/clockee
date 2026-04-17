/**
 * Route Constants
 *
 * PUBLIC_ROUTES        — absolute paths for auth pages
 * PRIVATE_ROUTES       — absolute paths for top-level protected pages
 * SETTINGS_ROUTES      — relative segments for /settings children
 * ACCOUNT_ROUTES       — relative segments for /account children
 * ORGANIZATIONS_ROUTES — relative segments for /organizations children
 *
 * Rule: top-level routes are absolute (/dashboard).
 *       nested child routes are relative (billing, not /billing).
 */

// ---------------------------------------------------------------------------
// Public
// ---------------------------------------------------------------------------

export const PUBLIC_ROUTES = {
  HOME: "/",
  SIGN_IN: "/auth/sign-in",
  SIGN_UP: "/auth/sign-up",
  FORGOT_PASSWORD: "/auth/forgot-password",
  RESET_PASSWORD: "/auth/reset-password",
  MAGIC_LINK: "/auth/magic-link",
  TWO_FACTOR: "/auth/two-factor",
  EMAIL_VERIFICATION: "/auth/email-verification",
  SEND_EMAIL_VERIFICATION: "/auth/send-email-verification",
  SIGN_IN_CALLBACK: "/auth/sign-in/callback/:provider",
} as const;

// ---------------------------------------------------------------------------
// Private — top-level (absolute)
// ---------------------------------------------------------------------------

export const PRIVATE_ROUTES = {
  DASHBOARD: "/dashboard",
  ONBOARDING: "/onboarding",
  SUBSCRIBE: "/subscribe",

  // Organizations
  ORGANIZATIONS: "/organizations",

  // Settings (top-level only — children live in SETTINGS_ROUTES)
  SETTINGS: "/settings",

  // Account (top-level only — children live in ACCOUNT_ROUTES)
  ACCOUNT: "/account",

  // Standalone dashboard pages
  CALENDAR: "/calendar",
  SCHEDULING: "/scheduling",
  CONVERSATIONS: "/conversations",
  AGENTS: "/agents",
  AGENT: "/agents/:agentId",
  CONTACTS: "/contacts",
  PAYMENTS: "/payments",
  REVIEWS: "/reviews",
  STAFF: "/staff",
  WAITLIST: "/waitlist",
  INTEGRATIONS: "/integrations",
  SERVICES: "/services",
  LOCATIONS: "/locations",
  RESOURCES: "/resources",
} as const;

// ---------------------------------------------------------------------------
// Settings children — relative segments (no leading slash)
// Used as: { path: SETTINGS_ROUTES.BILLING, element: <BillingPage /> }
// Full path resolves to: /settings/billing
// ---------------------------------------------------------------------------

export const SETTINGS_ROUTES = {
  GENERAL: "", // index — /settings
  BILLING: "billing",
  BRANDING: "branding",
  WEBHOOKS: "webhooks",
  API_KEYS: "api-keys",
  NOTIFICATIONS: "notifications",
  MEMBERS: "members",
} as const;

// ---------------------------------------------------------------------------
// Account children — relative segments (no leading slash)
// Full path resolves to: /account/profile, /account/security, etc.
// ---------------------------------------------------------------------------

export const ACCOUNT_ROUTES = {
  PROFILE: "profile",
  SECURITY: "security",
  PREFERENCES: "preferences",
  NOTIFICATIONS: "notifications",
  TWO_FACTOR: "security/two-factor",
} as const;

// ---------------------------------------------------------------------------
// Organizations children — relative segments (no leading slash)
// Full path resolves to: /organizations/create
// ---------------------------------------------------------------------------

export const ORGANIZATIONS_ROUTES = {
  CREATE: "create",
} as const;

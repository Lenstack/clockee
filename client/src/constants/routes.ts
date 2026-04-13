/**
 * Route Constants
 *
 * Phase 2: Public and private route paths
 * Used for navigation and auth guard configuration
 *
 * TODO: Sync with backend routing configuration
 */

export const PUBLIC_ROUTES = {
  /** Home page */
  HOME: "/",
  /** Sign in page */
  SIGN_IN: "/auth/sign-in",
  /** Sign up page */
  SIGN_UP: "/auth/sign-up",
  /** Forgot password page */
  FORGOT_PASSWORD: "/auth/forgot-password",
  /** Reset password page */
  RESET_PASSWORD: "/auth/reset-password",
  /** Magic link page */
  MAGIC_LINK: "/auth/magic-link",
  /** Two-factor verification page */
  TWO_FACTOR: "/auth/two-factor",
  /** Email verification page */
  EMAIL_VERIFICATION: "/auth/email-verification",
  /** Sign in callback (for OAuth) */
  SIGN_IN_CALLBACK: "/auth/:provider/callback",
} as const;

export const PRIVATE_ROUTES = {
  /** Organizations list */
  ORGANIZATIONS: "/organizations",
  /** Create organization page */
  CREATE_ORGANIZATION: "/organizations/create",
  /** Dashboard */
  DASHBOARD: "/dashboard",
  /** Settings */
  SETTINGS: "/settings",
  /** Account */
  ACCOUNT: "/account",
  /** Onboarding */
  ONBOARDING: "/onboarding",
  /** Calendar */
  CALENDAR: "/calendar",
  /** Scheduling */
  SCHEDULING: "/scheduling",
  /** Conversations */
  CONVERSATIONS: "/conversations",
  /** Agents */
  AGENTS: "/agents",
  /** Agent detail */
  AGENT: "/agents/:agentId",
  /** Contacts */
  CONTACTS: "/contacts",
  /** Payments */
  PAYMENTS: "/payments",
  /** Reviews */
  REVIEWS: "/reviews",
  /** Staff */
  STAFF: "/staff",
  /** Waitlist */
  WAITLIST: "/waitlist",
  /** Integrations */
  INTEGRATIONS: "/integrations",
  /** Services */
  SERVICES: "/services",
  /** Locations */
  LOCATIONS: "/locations",
  /** Resources */
  RESOURCES: "/resources",
  /** Two-factor (for enabling/disabling) */
  TWO_FACTOR: "/account/security/two-factor",
  /** Subscribe */
  SUBSCRIBE: "/subscribe",
  /** Billing */
  BILLING: "/billing",
  /** Branding */
  BRANDING: "/branding",
  /** Webhooks */
  WEBHOOKS: "/webhooks",
  /** API keys */
  API_KEYS: "/api-keys",
  /** Notifications */
  NOTIFICATIONS: "/notifications",
  /** Members */
  MEMBERS: "/members",
} as const;

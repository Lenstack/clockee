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
  HOME: '/',
  /** Sign in page */
  SIGN_IN: '/auth/sign-in',
  /** Sign up page */
  SIGN_UP: '/auth/sign-up',
  /** Forgot password page */
  FORGOT_PASSWORD: '/auth/forgot-password',
  /** Reset password page */
  RESET_PASSWORD: '/auth/reset-password',
  /** Magic link page */
  MAGIC_LINK: '/auth/magic-link',
  /** Two-factor verification page */
  TWO_FACTOR: '/auth/two-factor',
  /** Email verification page */
  EMAIL_VERIFICATION: '/auth/email-verification',
  /** Sign in callback (for OAuth) */
  SIGN_IN_CALLBACK: '/auth/:provider/callback',
} as const;

export const PRIVATE_ROUTES = {
  /** Organizations list */
  ORGANIZATIONS: '/organizations',
  /** Dashboard */
  DASHBOARD: '/:organization/dashboard',
  /** Settings */
  SETTINGS: '/:organization/settings',
  /** Account */
  ACCOUNT: '/account',
  /** Onboarding */
  ONBOARDING: '/:organization/onboarding',
  /** Calendar */
  CALENDAR: '/:organization/calendar',
  /** Conversations */
  CONVERSATIONS: '/:organization/conversations',
  /** Agents */
  AGENTS: '/:organization/agents',
  /** Agent detail */
  AGENT: '/:organization/agents/:agentId',
  /** Contacts */
  CONTACTS: '/:organization/contacts',
  /** Payments */
  PAYMENTS: '/:organization/payments',
  /** Reviews */
  REVIEWS: '/:organization/reviews',
  /** Staff */
  STAFF: '/:organization/staff',
  /** Waitlist */
  WAITLIST: '/:organization/waitlist',
  /** Integrations */
  INTEGRATIONS: '/:organization/integrations',
  /** Services */
  SERVICES: '/:organization/services',
  /** Locations */
  LOCATIONS: '/:organization/locations',
  /** Two-factor (for enabling/disabling) */
  TWO_FACTOR: '/account/security/two-factor',
  /** Subscribe */
  SUBSCRIBE: '/subscribe',
} as const;

/**
 * Type for public routes
 */
export type PublicRoute = (typeof PUBLIC_ROUTES)[keyof typeof PUBLIC_ROUTES];

/**
 * Type for private routes
 */
export type PrivateRoute = (typeof PRIVATE_ROUTES)[keyof typeof PRIVATE_ROUTES];

/**
 * Check if a route path is public
 * 
 * @param path - Route path to check
 * @returns True if path matches a public route
 */
export function isPublicRoute(path: string): boolean {
  const publicPaths = Object.values(PUBLIC_ROUTES);
  return publicPaths.some((publicPath) => {
    if (publicPath.includes(':')) {
      // Handle dynamic routes like /auth/:provider/callback
      const pattern = publicPath.replace(/:\w+/g, '[^/]+');
      return new RegExp(`^${pattern}$`).test(path);
    }
    return path === publicPath || path.startsWith(`${publicPath}/`);
  });
}

/**
 * Check if a route path is private (requires auth)
 * 
 * @param path - Route path to check
 * @returns True if path matches a private route
 */
export function isPrivateRoute(path: string): boolean {
  const privatePaths = Object.values(PRIVATE_ROUTES);
  return privatePaths.some((privatePath) => {
    if (privatePath.includes(':')) {
      // Handle dynamic routes like /:organization/dashboard
      const pattern = privatePath.replace(/:\w+/g, '[^/]+');
      return new RegExp(`^${pattern}$`).test(path);
    }
    return path === privatePath || path.startsWith(`${privatePath}/`);
  });
}

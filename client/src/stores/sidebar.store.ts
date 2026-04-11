/**
 * Sidebar Store
 *
 * Phase 8: Sidebar state management using Nanostores
 * Tracks sidebar collapsed state with localStorage persistence
 *
 * TODO: Add sidebar width customization
 */

import { persistentAtom } from "@nanostores/persistent";

/**
 * Whether sidebar is collapsed
 * Persisted to localStorage for user preference
 *
 * TODO: Implement responsive behavior (auto-collapse on mobile)
 */
export const $sidebarCollapsed = persistentAtom<boolean>(
  "sidebar-collapsed",
  false,
  {
    encode: JSON.stringify,
    decode: JSON.parse,
  },
);

/**
 * Toggle sidebar collapsed state
 */
export function toggleSidebar() {
  $sidebarCollapsed.set(!$sidebarCollapsed.get());
}

/**
 * Set sidebar collapsed state
 *
 * @param collapsed - Whether sidebar should be collapsed
 */
export function setSidebarCollapsed(collapsed: boolean) {
  $sidebarCollapsed.set(collapsed);
}

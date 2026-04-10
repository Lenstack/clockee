/**
 * Pricing Store
 * 
 * Phase 8: Pricing page state management using Nanostores
 * Tracks pricing-related UI state
 * 
 * TODO: Add pricing tier selection state
 */

import { atom } from "nanostores";

/**
 * Whether pricing section should be shown/highlighted
 * Used for promotional displays
 * 
 * TODO: Implement pricing state management
 */
export const $showPricing = atom<boolean>(false);

/**
 * Show pricing section
 */
export function showPricing() {
  $showPricing.set(true);
}

/**
 * Hide pricing section
 */
export function hidePricing() {
  $showPricing.set(false);
}

/**
 * Toggle pricing visibility
 */
export function togglePricing() {
  $showPricing.set(!$showPricing.get());
}

/**
 * App Logo
 *
 * Application logo component.
 * Phase 1: Placeholder implementation - renders SVG logo
 *
 * TODO: Replace with actual logo asset in production
 */

import { cn } from "@/lib/utils";
import type { SVGAttributes } from "react";

interface AppLogoProps extends SVGAttributes<SVGSVGElement> {
  /** Custom className for the logo container */
  className?: string;
  /** Logo size in pixels (default: 40) */
  size?: number;
}

export const AppLogo = ({ className, size = 40, ...props }: AppLogoProps) => {
  // TODO: Replace with actual SVG or imported logo asset
  // Using placeholder SVG for now
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("h-10 w-fit dark:invert", className)}
      {...props}
    >
      {/* TODO:Replace with Clockee brand logo */}
      <rect
        width="40"
        height="40"
        rx="8"
        fill="currentColor"
        className="text-primary"
      />
      <circle cx="20" cy="20" r="12" fill="white" />
      <path
        d="M20 14V20L24 22"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        className="text-primary"
      />
    </svg>
  );
};

/**
 * App Header
 *
 * Main application header with logo, navigation, and user menu.
 * Phase 1: Placeholder implementation - accepts children for flexible content
 *
 * TODO: Connect to auth store for user menu in Phase 2
 * TODO: Add real nav items from routes config
 */

import { useState, type ReactNode } from "react";
import { Link } from "react-router";
import { Menu, User, X } from "lucide-react";
import { AppLogo } from "@/components/business/app-logo";
import { AppDropdown } from "@/components/business/app-dropdown";
import { ModeToggle } from "@/components/business/mode-toggle";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface NavItem {
  href: string;
  label: string;
}

interface AppHeaderProps {
  /** Navigation items */
  navItems?: NavItem[];
  /** Show notifications icon (placeholder) */
  notifications?: boolean;
  /** Show credits display (placeholder) */
  credits?: boolean;
  /** Children (e.g., OrgSwitcher) */
  children?: ReactNode;
  /** Custom className */
  className?: string;
}

// User is logged in, so default nav items should go to dashboard
const DEFAULT_NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/agents", label: "Agents" },
  { href: "/settings", label: "Settings" },
];

export const AppHeader = ({
  navItems = DEFAULT_NAV_ITEMS,
  notifications,
  credits,
  children,
  className,
}: AppHeaderProps) => {
  const [menuState, setMenuState] = useState(false);

  // User menu items with correct routes
  const userDropdownItems = [
    {
      label: "Account",
      href: "/account/profile",
      icon: <User className="h-4 w-4" />,
    },
    {
      label: "Settings",
      href: "/settings",
      icon: null,
    },
  ];

  return (
    <header
      className={cn(
        "fixed z-50 w-full border-b bg-background/80 backdrop-blur-lg",
        className,
      )}
    >
      <nav data-state={menuState && "active"} className="px-6">
        <div className="relative flex flex-wrap items-center justify-between gap-6 py-3 lg:gap-0 lg:py-4">
          {/* Logo + Mobile Toggle */}
          <div className="flex w-full items-center justify-between gap-12 lg:w-auto">
            <Link
              to="/"
              aria-label="home"
              className="flex items-center space-x-2"
            >
              <AppLogo />
            </Link>

            <button
              onClick={() => setMenuState(!menuState)}
              aria-label={menuState ? "Close Menu" : "Open Menu"}
              className="relative z-20 -m-2.5 -mr-4 block p-2.5 lg:hidden"
            >
              <Menu
                className={cn(
                  "m-auto size-6 duration-200",
                  menuState && "rotate-180 scale-0 opacity-0",
                )}
              />
              <X
                className={cn(
                  "absolute inset-0 m-auto size-6 duration-200",
                  menuState
                    ? "rotate-0 scale-100 opacity-100"
                    : "-rotate-180 scale-0 opacity-0",
                )}
              />
            </button>

            {/* Desktop Nav */}
            <div className="hidden lg:block">
              <ul className="flex gap-8 text-sm">
                {navItems.map((item, index) => (
                  <li key={index}>
                    <Link
                      to={item.href}
                      className="block text-muted-foreground duration-150 hover:text-accent-foreground"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Mobile / Expanded Menu */}
          <div
            data-state={menuState && "active"}
            className={cn(
              "mb-6 hidden w-full flex-wrap items-center justify-end space-y-8 rounded-3xl border p-6 shadow-2xl shadow-zinc-300/20 md:flex-nowrap lg:m-0 lg:flex lg:w-fit lg:gap-6 lg:space-y-0 lg:border-transparent lg:bg-transparent lg:p-0 lg:shadow-none dark:shadow-none",
              menuState && "block",
            )}
          >
            {/* Mobile Nav */}
            <div className="lg:hidden">
              <ul className="space-y-6 text-base">
                {navItems.map((item, index) => (
                  <li key={index}>
                    <Link
                      to={item.href}
                      className="block text-muted-foreground duration-150 hover:text-accent-foreground"
                      onClick={() => setMenuState(false)}
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            {/* User Dropdown + Children (OrgSwitcher) */}
            <div className="flex w-full justify-end gap-4 md:w-fit">
              {children && <div className="flex items-center">{children}</div>}
              {credits && (
                <div className="text-sm text-muted-foreground">
                  {/* TODO: Implement AppCredits component in Phase 7 */}
                  <span>Credits: --</span>
                </div>
              )}
              {notifications && (
                <Button variant="ghost" size="icon" className="relative">
                  {/* TODO: Implement notifications in Phase 7 */}
                  <span className="sr-only">Notifications</span>
                  <div className="h-5 w-5" />
                </Button>
              )}
              <ModeToggle />
              <AppDropdown dropdownItems={userDropdownItems} />
            </div>
          </div>
        </div>
      </nav>
    </header>
  );
};

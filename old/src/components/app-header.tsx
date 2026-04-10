/**
 * App Header
 * 
 * Main application header with logo, navigation, and user menu.
 * Now accepts children for flexible content (e.g., OrgSwitcher).
 */

import Logo from '@/assets/logo.svg';
import { AppDropdown } from '@/components/app-dropdown';
import { AppLogo } from '@/components/app-logo';
import { AppNotifications } from '@/components/app-notifications';
import { ModeToggle } from '@/components/mode-toggle';
import { PUBLIC_ROUTES } from '@/constants/routes';
import { Menu, User, X } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { AppCredits } from './app-credits';

interface AppHeaderProps {
  /** Navigation items */
  navItems?: { href: string; label: string }[];
  /** Show notifications icon */
  notifications?: boolean;
  /** Show credits display */
  credits?: boolean;
  /** Children (e.g., OrgSwitcher) */
  children?: ReactNode;
}

export const AppHeader = ({
  navItems = [],
  notifications,
  credits,
  children,
}: AppHeaderProps) => {
  const [menuState, setMenuState] = useState(false);

  const userDropdownItems = [
    {
      label: 'Account',
      href: '/account',
      icon: <User className="h-4 w-4" />,
    },
  ];

  return (
    <header>
      <nav
        data-state={menuState && 'active'}
        className="fixed z-50 w-full border-b bg-background/80 backdrop-blur-lg"
      >
        <div className="px-6 transition-all duration-300">
          <div className="relative flex flex-wrap items-center justify-between gap-6 py-3 lg:gap-0 lg:py-4">
            {/* Logo + Mobile Toggle */}
            <div className="flex w-full items-center justify-between gap-12 lg:w-auto">
              <Link
                to={PUBLIC_ROUTES.HOME}
                aria-label="home"
                className="flex items-center space-x-2"
              >
                <AppLogo src={Logo} alt="logo" />
              </Link>

              <button
                onClick={() => setMenuState(!menuState)}
                aria-label={menuState ? 'Close Menu' : 'Open Menu'}
                className="relative z-20 -m-2.5 -mr-4 block p-2.5 lg:hidden"
              >
                <Menu className="in-data-[state=active]:rotate-180 in-data-[state=active]:scale-0 in-data-[state=active]:opacity-0 m-auto size-6 duration-200" />
                <X className="in-data-[state=active]:rotate-0 in-data-[state=active]:scale-100 in-data-[state=active]:opacity-100 absolute inset-0 m-auto size-6 -rotate-180 scale-0 opacity-0 duration-200" />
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
            <div className="bg-background in-data-[state=active]:block lg:in-data-[state=active]:flex mb-6 hidden w-full flex-wrap items-center justify-end space-y-8 rounded-3xl border p-6 shadow-2xl shadow-zinc-300/20 md:flex-nowrap lg:m-0 lg:flex lg:w-fit lg:gap-6 lg:space-y-0 lg:border-transparent lg:bg-transparent lg:p-0 lg:shadow-none dark:shadow-none">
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
                {children && (
                  <div className="flex items-center">{children}</div>
                )}
                {credits && <AppCredits />}
                {notifications && <AppNotifications />}
                <ModeToggle />
                <AppDropdown dropdownItems={userDropdownItems} />
              </div>
            </div>
          </div>
        </div>
      </nav>
    </header>
  );
};

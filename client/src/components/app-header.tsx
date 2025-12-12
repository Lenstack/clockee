"use client";

import { Menu, User, X } from "lucide-react";
import Link from "next/link";
import { AppLogo } from "@/components/app-logo";
import { AppDropdown } from "@/components/app-dropdown";

export const AppHeader = ({
  navItems,
  user,
}: {
  navItems?: { href: string; label: string }[];
  user?: { name: string; email: string; image: string };
}) => {
  const userDropdownItems = [
    { label: "Account", href: "/account", icon: <User className="w-4 h-4" /> },
  ];

  return (
    <header className="fixed top-0 left-0 right-0 z-50 bg-background/80 backdrop-blur-lg border-b">
      <div className="px-6 py-4">
        <div className="flex items-center justify-between gap-6">
          {/* Logo */}
          <Link
            href="/"
            aria-label="home"
            className="flex items-center space-x-2"
          >
            <AppLogo
              src="https://html.tailus.io/blocks/customers/column.svg"
              alt="column"
            />
          </Link>

          {/* Mobile menu button */}
          <button className="lg:hidden p-2">
            <Menu className="size-6" />
          </button>

          {/* Desktop nav + user dropdown */}
          <div className="hidden lg:flex items-center gap-6">
            {navItems?.map((item, i) => (
              <Link key={i} href={item.href} className="hover:underline">
                {item.label}
              </Link>
            ))}
            <AppDropdown user={user} dropdownItems={userDropdownItems} />
          </div>
        </div>
      </div>
    </header>
  );
};

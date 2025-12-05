import Link from "next/link";
import { ReactNode } from "react";

interface AppSidebarProps {
  navigationItems: { label: string; href: string; icon?: ReactNode }[];
}

export function AppSidebar({ navigationItems }: AppSidebarProps) {
  return (
    <aside>
      <nav className="flex flex-col gap-6 text-sm pt-32">
        {navigationItems.map((item, index) => {
          return (
            <Link
              href={item.href}
              key={index}
              className="hover:underline block duration-150"
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}

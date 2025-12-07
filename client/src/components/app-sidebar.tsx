"use client";
import Link from "next/link";
import { ReactNode, useState } from "react";

interface AppSidebarProps {
  sidebarItems: { label: string; href: string; icon?: ReactNode }[];
}

export function AppSidebar({ sidebarItems }: AppSidebarProps) {
  const [open, setOpen] = useState(true);
  return (
    <aside className="py-32 w-full border-b bg-background/50 p-4 md:w-64 md:border-r">
      <nav className="flex md:flex-col gap-6 text-sm">
        {sidebarItems.map((item, index) => {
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

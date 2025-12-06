"use client";
import Link from "next/link";
import { ReactNode, useState } from "react";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface AppSidebarProps {
  navigationItems: { label: string; href: string; icon?: ReactNode }[];
}

export function AppSidebar({ navigationItems }: AppSidebarProps) {
  const [open, setOpen] = useState(true);
  return (
    <aside className="py-32 w-full border-b bg-background/50 p-4 md:w-64 md:border-r">
      <Button variant="ghost" size="icon-sm" onClick={() => setOpen(!open)}>
        {open ? (
          <ChevronLeft className="w-6 h-6" />
        ) : (
          <ChevronRight className="w-6 h-6" />
        )}
      </Button>
      <nav className="flex md:flex-col gap-6 text-sm">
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

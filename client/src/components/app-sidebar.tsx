"use client";
import Link from "next/link";
import { ReactNode, useState } from "react";
import { Button } from "@/components/ui/button";
import { ToggleLeft, ToggleRight, Menu, X } from "lucide-react";

interface AppSidebarProps {
  sidebarItems: { label: string; href: string; icon?: ReactNode }[];
}

export function AppSidebar({ sidebarItems }: AppSidebarProps) {
  const [open, setOpen] = useState(true);

  return (
    <aside
      className={`
        bg-background/50 border-r transition-all duration-300 ease-in-out relative

        /* Mobile Styles: Top Bar */
        w-full border-b flex flex-col

        /* Desktop Styles: Left Sidebar */
        md:h-screen md:border-r md:border-b-0 md:flex-col
        ${open ? "md:w-1/6" : "md:w-18"}
      `}
    >
      <div className="flex items-center justify-between p-4 md:hidden">
        <span className="font-bold text-sm">Menu</span>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setOpen(!open)}
          title="Toggle Mobile Menu"
        >
          {open ? <X /> : <Menu />}
        </Button>
      </div>

      <Button
        onClick={() => setOpen(!open)}
        className="absolute -right-3 top-32 z-50 hidden h-6 w-6 rounded-full border shadow-sm md:flex"
        size="icon"
        variant="secondary"
        title={open ? "Collapse Sidebar" : "Expand Sidebar"}
      >
        <span className="text-xs">
          {open ? <ToggleLeft size={14} /> : <ToggleRight size={14} />}
        </span>
      </Button>

      <nav
        className={`
          flex flex-col gap-4 overflow-hidden transition-all duration-300

          /* Mobile: Animate Height/Opacity */
          ${open ? "h-auto opacity-100 p-4 pt-0" : "h-0 opacity-0 p-0 md:h-auto md:opacity-100 md:p-4"}

          /* Desktop: Always visible, just hides text if collapsed */
          md:block md:pt-32
        `}
      >
        {sidebarItems.map((item, index) => (
          <Link
            href={item.href}
            key={index}
            className={`
              flex items-center gap-2 hover:bg-muted rounded-md p-2 transition-colors duration-150
              ${!open ? "md:justify-center" : ""}
            `}
            title={item.label}
          >
            {item.icon ? (
              <span className="shrink-0">{item.icon}</span>
            ) : (
              <div className="h-4 w-4 shrink-0 rounded-full bg-primary/20" />
            )}
            <span
              className={`
                 whitespace-nowrap transition-all duration-300
                 ${open ? "opacity-100 w-auto" : "md:opacity-0 md:w-0 md:hidden"}
              `}
            >
              {item.label}
            </span>
          </Link>
        ))}
      </nav>
    </aside>
  );
}

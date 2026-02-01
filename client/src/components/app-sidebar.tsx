"use client";

import Link from "next/link";
import { ReactNode, useState } from "react";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ToggleLeft, ToggleRight } from "lucide-react";

import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface AppSidebarProps {
  sidebarItems: { label: string; href: string; icon?: ReactNode }[];
}

export function AppSidebar({ sidebarItems }: AppSidebarProps) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  const isLinkActive = (href: string) => {
    if (href === "/") return pathname === href;
    return pathname.endsWith(href);
  };

  return (
    <aside
      className={`
        fixed pt-16 top-0 left-0 z-40 h-screen bg-background/80 backdrop-blur-lg border-r border-border transition-all duration-300
        ${open ? "w-64" : "w-16"}
      `}
    >
      <Button
        onClick={() => setOpen(!open)}
        className="absolute -right-3 top-20 z-50 hidden h-6 w-6 rounded-full border shadow-sm md:flex items-center justify-center"
        size="icon"
        variant="secondary"
        title={open ? "Collapse Sidebar" : "Expand Sidebar"}
      >
        {open ? <ToggleRight size={14} /> : <ToggleLeft size={14} />}
      </Button>

      {/* Wrap in Provider to ensure tooltips work if not wrapped globally */}
      <TooltipProvider delayDuration={0}>
        <nav className="p-4 pt-8 flex flex-col gap-2">
          {sidebarItems.map((item, index) => {
            const isActive = isLinkActive(item.href);

            return (
              <Tooltip key={index}>
                <TooltipTrigger asChild>
                  <Link
                    href={item.href}
                    className={`
                      flex items-center rounded-lg px-3 py-2 transition-all duration-300
                      ${isActive ? "bg-secondary text-primary" : "hover:bg-secondary"}
                      ${open ? "gap-3 justify-start" : "gap-0 justify-center"}
                    `}
                  >
                    {item.icon ? (
                      <span className="shrink-0 flex items-center justify-center">
                        {item.icon}
                      </span>
                    ) : (
                      <div className="h-5 w-5 rounded-full border flex items-center justify-center shrink-0" />
                    )}

                    <span
                      className={`
                        overflow-hidden whitespace-nowrap transition-all duration-300
                        ${open ? "w-full opacity-100 ml-0" : "w-0 opacity-0 ml-0"}
                      `}
                    >
                      {item.label}
                    </span>
                  </Link>
                </TooltipTrigger>

                {/* Only render tooltip content if the sidebar is closed */}
                {!open && (
                  <TooltipContent side="right">
                    <p>{item.label}</p>
                  </TooltipContent>
                )}
              </Tooltip>
            );
          })}
        </nav>
      </TooltipProvider>
    </aside>
  );
}

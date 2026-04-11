/**
 * App Sidebar
 *
 * Collapsible sidebar navigation component.
 * Phase 1: Placeholder implementation - uses local state instead of store
 *
 * TODO: Connect to sidebar.store.ts in Phase 8
 * TODO: Add proper icon mapping from lucide-react
 */

import { useState, type ReactNode } from "react";
import { Link, useLocation } from "react-router";
import { ToggleLeft, ToggleRight } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface SidebarItem {
  label: string;
  href: string;
  icon?: ReactNode | string;
}

interface AppSidebarProps {
  sidebarItems: SidebarItem[];
  /** Custom className */
  className?: string;
}

// Simple icon placeholder component
const IconPlaceholder = ({ icon }: { icon?: ReactNode | string }) => {
  if (typeof icon === "string") {
    // TODO: Map string icon names to lucide-react icons
    return (
      <div className="h-5 w-5 rounded-full border flex items-center justify-center shrink-0" />
    );
  }
  return icon ? (
    <span className="shrink-0 flex items-center justify-center">{icon}</span>
  ) : null;
};

export function AppSidebar({ sidebarItems, className }: AppSidebarProps) {
  // TODO: Replace with $sidebar from sidebar.store.ts in Phase 8
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const location = useLocation();

  const isLinkActive = (href: string) => {
    if (href === "/") return location.pathname === href;
    return location.pathname.endsWith(href);
  };

  return (
    <TooltipProvider>
      <aside
        className={cn(
          "fixed left-0 top-0 z-40 h-screen border-r border-border bg-background/80 backdrop-blur-lg pt-16 transition-all duration-300",
          isSidebarOpen ? "w-64" : "w-16",
          className,
        )}
      >
        <Button
          onClick={() => setIsSidebarOpen(!isSidebarOpen)}
          className="absolute -right-3 top-20 z-50 hidden h-6 w-6 rounded-full border shadow-sm md:flex items-center justify-center"
          size="icon"
          variant="secondary"
          title={isSidebarOpen ? "Collapse Sidebar" : "Expand Sidebar"}
        >
          {isSidebarOpen ? <ToggleRight size={14} /> : <ToggleLeft size={14} />}
        </Button>

        <nav className="flex flex-col gap-2 p-4 pt-8">
          {sidebarItems.map((item, index) => {
            const isActive = isLinkActive(item.href);

            return (
              <Tooltip key={index}>
                <TooltipTrigger>
                  <Link
                    to={item.href}
                    className={cn(
                      "flex items-center rounded-lg px-3 py-2 transition-all duration-300",
                      isActive
                        ? "bg-secondary text-primary"
                        : "hover:bg-secondary",
                      isSidebarOpen
                        ? "gap-3 justify-start"
                        : "gap-0 justify-center",
                    )}
                  >
                    <IconPlaceholder icon={item.icon} />

                    <span
                      className={cn(
                        "overflow-hidden whitespace-nowrap transition-all duration-300",
                        isSidebarOpen
                          ? "w-full opacity-100 ml-0"
                          : "w-0 opacity-0 ml-0",
                      )}
                    >
                      {item.label}
                    </span>
                  </Link>
                </TooltipTrigger>

                {/* Only render tooltip content if the sidebar is closed */}
                {!isSidebarOpen && (
                  <TooltipContent side="right">
                    <p>{item.label}</p>
                  </TooltipContent>
                )}
              </Tooltip>
            );
          })}
        </nav>
      </aside>
    </TooltipProvider>
  );
}

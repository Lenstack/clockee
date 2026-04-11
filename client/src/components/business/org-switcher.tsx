/**
 * Organization Switcher
 *
 * Dropdown component for switching between organizations.
 * Phase 1: Placeholder implementation - uses mock org data from context
 *
 * TODO: Connect to real organizations hook in Phase 6
 * TODO: Implement "Create Organization" modal
 */

import { useState } from "react";
import { ChevronsUpDown, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useCurrentOrg } from "@/contexts/current-org-context";
import { cn } from "@/lib/utils";

export const OrgSwitcher = () => {
  const [open, setOpen] = useState(false);
  const {
    org: currentOrg,
    organizations,
    switchOrg,
    isLoading,
  } = useCurrentOrg();

  // TODO: Replace with real loading state from hook
  if (isLoading) {
    return (
      <div className="flex items-center gap-2">
        <div className="h-5 w-5 animate-pulse rounded bg-muted" />
        <div className="h-4 w-32 animate-pulse rounded bg-muted" />
        <div className="h-4 w-4 animate-pulse rounded bg-muted" />
      </div>
    );
  }

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger>
        <Button variant="ghost" className="w-full justify-between" size="sm">
          <div className="flex items-center gap-2 truncate">
            {currentOrg?.image ? (
              <img
                src={currentOrg.image}
                alt={currentOrg.name || ""}
                className="h-5 w-5 rounded"
              />
            ) : (
              <div className="flex h-5 w-5 items-center justify-center rounded bg-primary/20 text-xs font-medium">
                {currentOrg?.name?.charAt(0).toUpperCase() || "?"}
              </div>
            )}
            <span className="truncate">{currentOrg?.name || "Select Org"}</span>
          </div>
          <ChevronsUpDown className="ml-2 h-4 w-4 opacity-50" />
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="start" className="w-50">
        {organizations.map((org) => (
          <DropdownMenuItem
            key={org.id}
            onClick={() => {
              switchOrg(org.id);
              setOpen(false);
            }}
            className={cn(org.id === currentOrg?.id && "bg-secondary")}
          >
            <div className="flex items-center gap-2">
              {org.image ? (
                <img src={org.image} alt="" className="h-5 w-5 rounded" />
              ) : (
                <div className="flex h-5 w-5 items-center justify-center rounded bg-primary/20 text-xs font-medium">
                  {org.name.charAt(0).toUpperCase()}
                </div>
              )}
              <span className="truncate">{org.name}</span>
            </div>
          </DropdownMenuItem>
        ))}

        <DropdownMenuSeparator />

        <DropdownMenuItem
          onClick={() => {
            // TODO: Open create org modal in Phase 6
            console.log("Create organization clicked (placeholder)");
            setOpen(false);
          }}
        >
          <Plus className="mr-2 h-4 w-4" />
          Create Organization
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

/**
 * Organization Switcher
 * 
 * Dropdown component for switching between organizations.
 * Shows current org and list of available orgs.
 * 
 * Usage:
 *   <OrgSwitcher />
 */

import { useState } from 'react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/skeleton';
import { useCurrentOrg } from '@/contexts/current-org-context';
import { useInfiniteGetOrganizations, useSwitchOrganization } from '@/hooks/use-organizations';
import { ChevronsUpDown, Plus, RefreshCcw } from 'lucide-react';

export const OrgSwitcher = () => {
  const [open, setOpen] = useState(false);
  const { org: currentOrg, isLoading } = useCurrentOrg();
  const { data: orgsData, isFetching } = useInfiniteGetOrganizations(20);
  const { mutate: switchOrg } = useSwitchOrganization();

  const organizations = orgsData?.pages.flatMap((page) => page.items) ?? [];

  if (isLoading) {
    return (
      <div className="flex items-center gap-2">
        <Skeleton className="w-5 h-5 rounded" />
        <Skeleton className="h-4 w-32" />
        <Skeleton className="w-4 h-4" />
      </div>
    );
  }

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          className="w-full justify-between"
          size="sm"
        >
          <div className="flex items-center gap-2 truncate">
            {/* TODO: Fix image property - Organization type may not have image field */}
            {(currentOrg as any)?.image ? (
              <img
                src={(currentOrg as any).image}
                alt={currentOrg?.name || ''}
                className="w-5 h-5 rounded"
              />
            ) : (
              <div className="w-5 h-5 rounded bg-primary/20 flex items-center justify-center text-xs font-medium">
                {currentOrg?.name?.charAt(0).toUpperCase()}
              </div>
            )}
            <span className="truncate">{currentOrg?.name || 'Select Org'}</span>
          </div>
          <ChevronsUpDown className="ml-2 h-4 w-4 opacity-50" />
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="start" className="w-[200px]">
        {organizations.map((org) => (
          <DropdownMenuItem
            key={org.id}
            onClick={() => {
              switchOrg(org.id);
              setOpen(false);
            }}
            className={org.id === currentOrg?.id ? 'bg-secondary' : ''}
          >
            <div className="flex items-center gap-2">
              {/* TODO: Fix image property - Organization type may not have image field */}
              {(org as any).image ? (
                <img src={(org as any).image} alt="" className="w-5 h-5 rounded" />
              ) : (
                <div className="w-5 h-5 rounded bg-primary/20 flex items-center justify-center text-xs font-medium">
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
            // TODO: Open create org modal
            setOpen(false);
          }}
        >
          <Plus className="mr-2 h-4 w-4" />
          Create Organization
        </DropdownMenuItem>

        {isFetching && (
          <div className="flex items-center justify-center p-2 text-xs text-muted-foreground">
            <RefreshCcw className="mr-2 h-3 w-3 animate-spin" />
            Loading...
          </div>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

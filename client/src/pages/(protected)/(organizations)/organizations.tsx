/**
 * Organizations Page
 * 
 * Phase 6: Organizations - List of organizations with create and switch functionality
 * Migrated from old/src/pages/(protected)/(organizations)/organizations.tsx
 * 
 * Features:
 * - Display list of organizations with pagination
 * - Create new organization via CustomSheet
 * - Switch between organizations
 * - Loading skeletons and error states
 * 
 * TODO: Replace mock data with real API calls in Phase 7
 * TODO: Implement infinite scroll pagination
 */

import { AppHeader } from '@/components/business/app-header';
import { CustomSheet } from '@/components/business/custom-sheet';
import { Button } from '@/components/ui/button';
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemTitle,
} from '@/components/ui/item';
import { Skeleton } from '@/components/ui/skeleton';
import { CreateOrganizationForm } from '@/forms/organizations/create-organization-form';
import {
  useInfiniteGetOrganizations,
  useSwitchOrganization,
} from '@/hooks/use-organizations';
import { CircleAlert, Forward, Plus, RefreshCcw } from 'lucide-react';

/**
 * Organizations page component
 * 
 * Displays list of organizations with ability to create and switch
 */
export const OrganizationsPage = () => {
  const {
    data: resOrganizations,
    fetchNextPage: fetchNextPageOrganizations,
    hasNextPage: hasNextPageOrganizations,
    isFetchingNextPage: isFetchingNextPageOrganizations,
    isLoading: isLoadingOrganizations,
    isError: isErrorOrganizations,
  } = useInfiniteGetOrganizations(20);

  const organizations =
    resOrganizations?.pages.flatMap(
      (resOrganization) => resOrganization.items,
    ) ?? [];

  const { mutate: switchOrganization } = useSwitchOrganization();

  /**
   * Render organization item
   */
  const renderOrganizationItem = (organization: {
    id: string;
    name: string;
    slug: string;
  }) => (
    <Item variant="outline" className="border-none" key={organization.id}>
      <ItemContent>
        <ItemTitle>{organization.name}</ItemTitle>
        <ItemDescription>{organization.slug}</ItemDescription>
      </ItemContent>
      <ItemActions>
        <Button
          variant="secondary"
          size="icon-sm"
          onClick={() => switchOrganization(organization.id)}
        >
          <Forward className="h-4 w-4" />
        </Button>
      </ItemActions>
    </Item>
  );

  /**
   * Render loading skeleton
   */
  const renderSkeleton = () => (
    <Item variant="outline" className="border-none">
      <ItemContent className="grid gap-2">
        <Skeleton className="h-4 w-48" />
        <Skeleton className="h-4 w-32" />
      </ItemContent>
    </Item>
  );

  /**
   * Render empty state with create button
   */
  const renderEmpty = () => (
    <Item variant="outline" className="border-none">
      <ItemContent className="flex justify-center items-center">
        <CustomSheet
          title="Create an organization"
          description="Create an organization to manage business operations and team collaboration."
          trigger={
            <Button variant="secondary" size="icon-sm">
              <Plus className="h-4 w-4" />
            </Button>
          }
        >
          <CreateOrganizationForm />
        </CustomSheet>
      </ItemContent>
    </Item>
  );

  /**
   * Render error state
   */
  const renderError = () => (
    <Item variant="outline" className="border-none">
      <ItemContent>
        <ItemTitle>Error loading organizations</ItemTitle>
        <ItemDescription>Please try again later.</ItemDescription>
      </ItemContent>
    </Item>
  );

  return (
    <div>
      <AppHeader />
      <div className="pt-24 flex flex-col gap-4 p-4">
        <div className="grid border *:p-6 sm:grid-cols-2 lg:grid-cols-4">
          {isLoadingOrganizations
            ? renderSkeleton()
            : isErrorOrganizations
              ? renderError()
              : organizations.length === 0
                ? renderEmpty()
                : organizations.map((organization) =>
                    renderOrganizationItem(organization),
                  )}
        </div>
        {hasNextPageOrganizations && (
          <div className="flex justify-center items-center">
            <Button
              onClick={() => fetchNextPageOrganizations()}
              disabled={isFetchingNextPageOrganizations}
              variant="outline"
              size="icon-lg"
              className="rounded-full"
            >
              <RefreshCcw
                className={`w-4 h-4 transition-transform duration-500 ${isFetchingNextPageOrganizations ? 'animate-spin' : ''}`}
              />
            </Button>
          </div>
        )}
      </div>
    </div>
  );
};

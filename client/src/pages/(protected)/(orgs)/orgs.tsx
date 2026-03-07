import { AppHeader } from "@/components/app-header";
import { CustomSheet } from "@/components/custom-sheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import { Skeleton } from "@/components/ui/skeleton";
import { CreateOrganizationForm } from "@/forms/(organizations)/create";
import type { entities } from "@/generated/client";
import {
  useInfiniteGetOrganizations,
  useSwitchOrganization,
} from "@/hooks/use-organizations";
import { CircleAlert, Forward, Plus, RefreshCcw } from "lucide-react";
import { Link } from "react-router";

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

  const { mutateAsync: mutateAsyncSwitchOrganization } =
    useSwitchOrganization();

  const renderCreateOrganizationItem = () => (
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

  const renderOrganizationItem = (organization: entities.Organization) => (
    <Item variant="outline" className="border-none" key={organization.Id}>
      <ItemContent>
        <ItemTitle>{organization.Name}</ItemTitle>
        <ItemDescription>{organization.Slug}</ItemDescription>
      </ItemContent>
      <ItemActions>
        <Badge
          variant={organization.OnboardingCompleted ? "default" : "secondary"}
        >
          {organization.OnboardingCompleted ? "Completed" : "Incomplete"}
        </Badge>
        <Link to={`/${organization.Slug}/dashboard`}>
          <Button
            variant="secondary"
            size="icon-sm"
            onClick={async () =>
              await mutateAsyncSwitchOrganization(organization.Id)
            }
          >
            <Forward className="h-4 w-4" />
          </Button>
        </Link>
      </ItemActions>
    </Item>
  );

  const renderSkeleton = () => (
    <Item variant="outline" className="border-none">
      <ItemMedia>
        <Skeleton className="size-8" />
      </ItemMedia>
      <ItemContent className="grid gap-2">
        <Skeleton className="h-4 w-48" />
        <Skeleton className="h-4 w-32" />
      </ItemContent>
    </Item>
  );

  const renderEmpty = () => (
    <Item variant="outline" className="border-none">
      <ItemMedia variant="icon">
        <CircleAlert className="w-4 h-4" />
      </ItemMedia>
      <ItemContent>
        <ItemTitle>No Organizations Yet</ItemTitle>
        <ItemDescription>
          You haven’t created or joined any organizations yet. Get started by
          creating a new organization or accepting an invitation.
        </ItemDescription>
      </ItemContent>
    </Item>
  );

  const renderError = () => (
    <Item variant="outline" className="border-none">
      <ItemMedia variant="icon">
        <CircleAlert className="w-4 h-4" />
      </ItemMedia>
      <ItemContent>
        <ItemTitle>Error loading items</ItemTitle>
        <ItemDescription>Please try again later.</ItemDescription>
      </ItemContent>
    </Item>
  );

  return (
    <div>
      <AppHeader />
      <div className="pt-24 flex flex-col gap-4 p-4">
        <div className="grid border *:p-6 sm:grid-cols-2 lg:grid-cols-4">
          {!isLoadingOrganizations &&
            !isErrorOrganizations &&
            renderCreateOrganizationItem()}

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
                className={`w-4 h-4 transition-transform duration-500 ${isFetchingNextPageOrganizations ? "animate-spin" : ""}`}
              />
            </Button>
          </div>
        )}
      </div>
    </div>
  );
};

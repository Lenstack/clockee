import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import { Skeleton } from "@/components/ui/skeleton";

import { ServiceDropdown } from "@/containers/services/service-dropdown";
import { useSession } from "@/contexts/session-context";
import { useSearchParam } from "@/hooks/use-search-param";
import { useInfiniteGetServices } from "@/hooks/use-services";

import { MoreHorizontal, RefreshCcw, Search } from "lucide-react";

export const ServicesPage = () => {
  const { currentOrganizationId } = useSession();
  if (!currentOrganizationId) return null;

  const { searchValue, onSearchValueChange, debouncedValue } = useSearchParam({
    paramKey: "search",
  });

  const {
    data: resServices,
    fetchNextPage: fetchNextPageServices,
    hasNextPage: hasNextPageServices,
    isFetchingNextPage: isFetchingNextPageServices,
    isLoading: isLoadingServices,
    isError: isErrorServices,
  } = useInfiniteGetServices(currentOrganizationId, 10, debouncedValue);

  const services = resServices?.pages.flatMap((page) => page.items) ?? [];

  const renderServiceCard = (service: any) => (
    <Card key={service.id} className="shadow-none">
      <CardHeader>
        <div className="space-y-1">
          <CardTitle className="text-base">{service.name}</CardTitle>

          <CardDescription>
            {service.description || "No description"}
          </CardDescription>

          <div className="text-xs text-muted-foreground">
            Duration: {service.duration_minutes} min
          </div>

          <div className="text-xs text-muted-foreground">
            Price{" "}
            {service.price === 0
              ? "Free"
              : `${(service.price / 100).toFixed(2)} ${service.currency}`}
          </div>
        </div>
      </CardHeader>

      <CardFooter className="flex justify-between border-t">
        <Badge variant="secondary" className="capitalize">
          {service.is_active ? "Active" : "Inactive"}
        </Badge>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="secondary" size="icon-sm">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>

          <DropdownMenuContent align="end">
            <DropdownMenuItem>Edit</DropdownMenuItem>
            <DropdownMenuItem>Duplicate</DropdownMenuItem>
            <DropdownMenuItem variant="destructive">Archive</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </CardFooter>
    </Card>
  );

  const renderSkeleton = () => (
    <Card className="shadow-none">
      <CardHeader className="space-y-2">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-4 w-48" />
        <Skeleton className="h-3 w-24" />
      </CardHeader>
    </Card>
  );

  const renderEmpty = () => (
    <Card className="shadow-none">
      <CardHeader>
        <CardTitle>No services</CardTitle>
        <CardDescription>You currently have no services.</CardDescription>
      </CardHeader>
    </Card>
  );

  const renderError = () => (
    <Card className="shadow-none">
      <CardHeader>
        <CardTitle>Error loading services</CardTitle>
        <CardDescription>Please try again later.</CardDescription>
      </CardHeader>
    </Card>
  );

  return (
    <div className="p-4 space-y-4">
      <div className="flex justify-between items-center gap-4">
        <InputGroup>
          <InputGroupInput
            placeholder="Search service..."
            value={searchValue}
            onChange={(e) => onSearchValueChange(e.target.value)}
          />
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
        </InputGroup>

        <ButtonGroup>
          <ServiceDropdown />
        </ButtonGroup>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Total Services</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              {services.length}
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Active</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              {services.filter((s) => s.is_active).length}
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Paid Services</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              {services.filter((s) => s.price > 0).length}
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Avg. Duration</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              {services.length
                ? Math.round(
                    services.reduce((acc, s) => acc + s.duration_minutes, 0) /
                      services.length,
                  )
                : 0}{" "}
              min
            </CardDescription>
          </CardHeader>
        </Card>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
        {isLoadingServices
          ? renderSkeleton()
          : isErrorServices
            ? renderError()
            : services.length === 0
              ? renderEmpty()
              : services.map((service) => renderServiceCard(service))}
      </div>

      {hasNextPageServices && (
        <div className="flex justify-center items-center">
          <Button
            onClick={() => fetchNextPageServices()}
            disabled={isFetchingNextPageServices}
            variant="outline"
            size="icon-lg"
            className="rounded-full"
          >
            <RefreshCcw
              className={`w-4 h-4 transition-transform duration-500 ${
                isFetchingNextPageServices ? "animate-spin" : ""
              }`}
            />
          </Button>
        </div>
      )}
    </div>
  );
};

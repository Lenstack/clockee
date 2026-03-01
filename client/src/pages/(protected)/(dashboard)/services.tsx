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
import { ServiceDropdown } from "@/containers/services/service-dropdown";
import type { entities } from "@/generated/client";
import { createServerApi } from "@/lib/api";
import { MoreHorizontal, Search } from "lucide-react";
import { useEffect, useState } from "react";

export const ServicesPage = () => {
  const [services, setServices] = useState<entities.Service[]>([]);

  const getServices = async () => {
    try {
      const api = await createServerApi("private");
      const { services } = await api.scheduling.GetServices({
        organization_id: "org-1",
      });
      setServices(services);
    } catch (error) {
      console.error("Error fetching services:", error);
    }
  };

  useEffect(() => {
    getServices();
  }, []);

  return (
    <div className="p-4 space-y-4">
      <div className="flex justify-between items-center gap-4">
        <InputGroup>
          <InputGroupInput placeholder="Search service..." />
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
              0
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-sm">Avg. Duration</CardTitle>
            <CardDescription className="text-2xl font-semibold">
              0 min
            </CardDescription>
          </CardHeader>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-2 md:grid-cols-4">
        {services.map((service) => (
          <Card key={service.id} className="shadow-none">
            <CardHeader>
              <div className="space-y-1">
                <CardTitle className="text-base">{service.name}</CardTitle>

                <CardDescription>{service.description}</CardDescription>

                <div className="text-xs text-muted-foreground">
                  Duration: {service.duration} min
                </div>

                <div className="text-xs text-muted-foreground">
                  Price:{" "}
                  {service.price === 0
                    ? "Free"
                    : `${(service.price / 100).toFixed(2)} ${service.currency}`}
                </div>
              </div>
            </CardHeader>

            <CardFooter className="flex justify-between border-t">
              <div className="flex items-center gap-2">
                <Badge variant="secondary" className="capitalize">
                  {service.is_active ? "Active" : "Inactive"}
                </Badge>

                <Badge variant="outline" className="capitalize">
                  {service.location_type ?? "unspecified"}
                </Badge>
              </div>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="secondary" size="icon">
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>

                <DropdownMenuContent align="end">
                  <DropdownMenuItem>Edit</DropdownMenuItem>
                  <DropdownMenuItem>Duplicate</DropdownMenuItem>
                  <DropdownMenuItem variant="destructive">
                    Archive
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </CardFooter>
          </Card>
        ))}
      </div>
    </div>
  );
};

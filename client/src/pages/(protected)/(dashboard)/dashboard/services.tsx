/**
 * Services Page
 *
 * Phase 3: Services management view
 * TODO: Replace with real services data
 */

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Plus, Settings, DollarSign, Clock } from "lucide-react";
import { useServices } from "@/hooks/use-dashboard-stats";
import { ServiceDropdownContainer } from "@/containers/services/service-dropdown-container";

export const ServicesPage = () => {
  const { services, isLoading } = useServices();

  return (
    <div className="p-4 space-y-4">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold">Services</h1>
          <p className="text-sm text-muted-foreground">
            Manage your service offerings
          </p>
        </div>
        <ServiceDropdownContainer />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {isLoading
          ? Array.from({ length: 4 }).map((_, i) => (
              <Card key={i}>
                <CardHeader>
                  <div className="h-4 w-24 bg-muted rounded animate-pulse" />
                </CardHeader>
                <CardContent>
                  <div className="h-3 w-full bg-muted rounded animate-pulse" />
                </CardContent>
              </Card>
            ))
          : services.map((service) => (
              <Card key={service.id}>
                <CardHeader>
                  <div className="flex justify-between items-start">
                    <div>
                      <CardTitle>{service.name}</CardTitle>
                      <CardDescription>{service.description}</CardDescription>
                    </div>
                    <Badge variant={service.isActive ? "default" : "secondary"}>
                      {service.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="flex justify-between items-center mt-4">
                    <div className="flex items-center gap-2">
                      <DollarSign className="h-4 w-4 text-muted-foreground" />
                      <span className="font-medium">
                        ${service.price?.toFixed(2)}
                      </span>
                    </div>
                    {service.duration && (
                      <div className="flex items-center gap-2">
                        <Clock className="h-4 w-4 text-muted-foreground" />
                        <span className="text-sm text-muted-foreground">
                          {service.duration} min
                        </span>
                      </div>
                    )}
                    <Button variant="outline" size="icon">
                      <Settings className="h-4 w-4" />
                    </Button>
                  </div>
                  <p className="text-xs text-muted-foreground mt-2 uppercase">
                    {service.type}
                  </p>
                </CardContent>
              </Card>
            ))}
      </div>
    </div>
  );
};

export default ServicesPage;

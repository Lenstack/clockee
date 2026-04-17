import {
  useOrganizations,
  useSwitchOrganization,
} from "@/hooks/use-organizations";
import type { dto } from "@/generated/client";
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { BadgeCheck, AlertCircle, CheckCircle2 } from "lucide-react";

export const OrganizationsPage = () => {
  const { data, isLoading, isError } = useOrganizations();
  const { mutate: switchOrganization } = useSwitchOrganization();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-muted-foreground">Loading organizations...</p>
      </div>
    );
  }

  if (isError) {
    return null;
  }

  return (
    <div className="p-4 space-y-8">
      <section className="flex justify-between items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold">Your Organizations</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Select an organization to switch or create a new one
          </p>
        </div>
        <div>
          <Button>
            <span className="mr-2">+</span>
            New Organization
          </Button>
        </div>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {data?.organizations.map((org: dto.OrganizationItem) => {
          const isCompleted = org.onboarding_completed ?? false;

          return (
            <Card
              key={org.id}
              className="cursor-pointer hover:bg-muted/30 transition-shadow"
              onClick={() => switchOrganization(org.id)}
            >
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <CardTitle className="text-lg truncate">
                      {org.name}
                    </CardTitle>
                    <CardDescription className="truncate">
                      {org.slug}
                    </CardDescription>
                  </div>
                  {isCompleted ? (
                    <CheckCircle2 className="h-5 w-5 text-green-500 shrink-0" />
                  ) : (
                    <AlertCircle className="h-5 w-5 text-amber-500 shrink-0" />
                  )}
                </div>
              </CardHeader>

              <CardFooter className="border-t pt-3">
                <div className="flex items-center justify-between w-full">
                  <Badge variant={isCompleted ? "default" : "secondary"}>
                    <BadgeCheck className="h-3 w-3 mr-1" />
                    {isCompleted ? "Onboarded" : "Setup Required"}
                  </Badge>
                </div>
              </CardFooter>
            </Card>
          );
        })}
      </section>

      {(!data?.organizations || data.organizations.length === 0) && (
        <Card className="shadow-none">
          <CardHeader className="text-center">
            <div className="flex flex-col items-center py-12">
              <AlertCircle className="h-16 w-16 text-muted-foreground mb-4" />
              <CardTitle className="text-xl mb-2">No organizations</CardTitle>
              <CardDescription className="mb-6">
                You haven't joined any organizations yet. Create your first
                organization to get started.
              </CardDescription>
              <Button>
                <span className="mr-2">+</span>
                Create Organization
              </Button>
            </div>
          </CardHeader>
        </Card>
      )}
    </div>
  );
};
